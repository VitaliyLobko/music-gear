// «Порадник»: питання ШІ про звук і техніку. Бот отримує питання й короткий список техніки
// (назва, вид, характеристики — без цін і серійників), відповідь зберігається в базі разом із питанням.
import * as bot from './bot.js';
import { t, plural } from './i18n.js';
import { h, fmt, toast, goTab, icon, confirmSheet, svgClone, closeSheets } from './ui.js';

// Про яку річ питаємо (з картки речі «Спитати ШІ»); живе до відправки чи ✕
let focusId = null;
// Питання, що вже пішло, але відповіді ще немає: показуємо одразу, щоб людина бачила, що його прийнято
let pending = null;
let draft = '';
// Контекст застосунку з останнього малювання — щоб askAbout із картки міг перемалювати вкладку
let last = null;

const EXAMPLES = [
  'Як виставити чистий звук з легким кранчем на моєму підсилювачі?',
  'У якому порядку поставити мої педалі?',
  'Чи вистачить мого блока живлення на всі педалі?',
  'Що докупити для ембієнту, маючи те, що є?',
  'Як часто міняти струни і які взяти до моєї гітари?',
];

/** Техніка для бота: id, назва, вид, характеристики. Ціни, серійники й місця не йдуть. */
export function gearForBot(ctx) {
  return ctx.state().gear.filter(ctx.active).map((g) => ({
    id: g.id, title: ctx.gearTitle(g), cat: ctx.catOf(g.cat).name,
    spec: [ctx.specFull(g), g.brand && !ctx.gearTitle(g).includes(g.brand) ? g.brand : null].filter(Boolean).join(' · '),
  }));
}

/** З картки речі: питання саме про неї. */
export function askAbout(g) {
  focusId = g.id;
  closeSheets();
  if (location.hash === '#ask') last?.render();
  else goTab('#ask');
  requestAnimationFrame(() => document.querySelector('.ask-input')?.focus());
}

async function send(ctx, question) {
  const q = question.trim();
  if (!q || pending) return;
  if (!bot.botConfig()) { ctx.botSheet(() => send(ctx, q)); return; }
  const focus = focusId ? ctx.findGear(focusId) : null;
  const history = [...ctx.state().asks].sort((a, b) => a.created - b.created).slice(-3).map((x) => ({ q: x.q, a: x.a }));
  pending = { q, focusId: focus?.id ?? null, created: Date.now() };
  draft = '';
  ctx.render();
  try {
    const res = await bot.ask({
      question: q, gear: gearForBot(ctx), history,
      focus: focus ? { title: ctx.gearTitle(focus), cat: ctx.catOf(focus.cat).name, spec: ctx.specFull(focus) } : null,
    });
    const rec = { id: ctx.uid(), created: pending.created, date: ctx.today(), q, a: res.answer, gear: res.gear ?? [], focusId: pending.focusId, source: res.source };
    pending = null;
    focusId = null;
    await ctx.save({ asks: { put: [rec] } });
  } catch (err) {
    // Не вдалося — питання повертається в поле, щоб не набирати знову
    draft = q;
    pending = null;
    ctx.render();
    const code = err.message;
    toast(t(code === 'old-bot' ? 'Бот ще не вміє радити — його треба оновити' : ctx.botErrors[code] ?? 'ШІ не відповів — спробуйте ще раз'));
    if (code === 'unauthorized') ctx.botSheet();
  }
}

function bubbleQ(ctx, x) {
  const focus = x.focusId ? ctx.findGear(x.focusId) : null;
  return h('div', { class: 'ask-q' },
    focus ? h('span', { class: 'ask-about' }, t('про «{name}»', { name: ctx.gearTitle(focus) })) : null,
    h('p', {}, x.q));
}

function bubbleA(ctx, x) {
  const refs = (x.gear ?? []).map(ctx.findGear).filter(Boolean);
  return h('div', { class: 'ask-a' },
    h('div', { class: 'ask-a-head' }, icon('spark'), h('span', {}, t('Порадник')), h('small', {}, fmt.date(x.date))),
    h('p', { class: 'pre' }, x.a),
    refs.length ? h('div', { class: 'ask-refs' }, refs.map((g) => h('button', { type: 'button', class: 'ask-ref', onclick: () => ctx.gearDetail(g.id) },
      ctx.gearThumb(g), h('span', {}, ctx.gearTitle(g))))) : null);
}

export function renderAsk(ctx) {
  last = ctx;
  const asks = [...ctx.state().asks].sort((a, b) => a.created - b.created);
  const focus = focusId ? ctx.findGear(focusId) : null;
  const input = h('textarea', {
    class: 'ask-input', rows: 2, placeholder: focus ? t('Що спитати про «{name}»?', { name: ctx.gearTitle(focus) }) : t('Спитайте про звук, педалі, підсилювач…'),
    'aria-label': t('Питання'), enterkeyhint: 'send',
    oninput: (e) => { draft = e.target.value; },
    // Enter — надіслати, як підказує клавіша на телефоні; новий рядок — Shift+Enter
    onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(ctx, input.value); } },
  });
  input.value = draft;
  const sendBtn = h('button', { type: 'button', class: 'ask-send', 'aria-label': t('Надіслати'), disabled: Boolean(pending), onclick: () => send(ctx, input.value) },
    svgClone('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z"/><path d="M11.5 13.5L20 4"/></svg>'));
  const n = ctx.state().gear.filter(ctx.active).length;
  const intro = h('div', { class: 'ask-intro' },
    h('div', { class: 'ask-intro-head' }, h('span', { class: 'ask-badge' }, icon('spark')),
      h('div', {}, h('b', {}, t('Порадник по звуку')),
        h('small', {}, n ? t('Бачить вашу техніку: {items} — без цін і серійників', { items: plural(n, [t('{n} позицію'), t('{n} позиції'), t('{n} позицій')]).replace('{n}', n) }) : t('Додайте техніку — і порадник радитиме під неї')))),
    asks.length || pending ? null : h('div', { class: 'ask-examples' }, EXAMPLES.map((q) => h('button', { type: 'button', class: 'ask-example', onclick: () => { draft = q; send(ctx, q); } }, t(q)))));
  const thread = h('div', { class: 'ask-thread' },
    asks.flatMap((x) => [bubbleQ(ctx, x), bubbleA(ctx, x)]),
    pending ? [bubbleQ(ctx, pending), h('div', { class: 'ask-a thinking', 'aria-live': 'polite' },
      h('div', { class: 'ask-a-head' }, icon('spark'), h('span', {}, t('Порадник думає'))), h('span', { class: 'ask-dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')))] : null);
  const bar = h('div', { class: 'ask-bar' },
    focus ? h('div', { class: 'ask-focus' }, h('span', {}, t('Про: {name}', { name: ctx.gearTitle(focus) })),
      h('button', { type: 'button', 'aria-label': t('Не про цю річ'), onclick: () => { focusId = null; ctx.render(); } }, '✕')) : null,
    h('div', { class: 'ask-row' }, input, sendBtn));
  const clear = asks.length ? h('div', { class: 'btn-row ask-tools' }, h('button', {
    type: 'button', class: 'btn quiet mini', onclick: () => confirmSheet(t('Очистити розмову?'), t('Усі питання й відповіді порадника буде видалено. Техніка лишиться.'), t('Очистити'),
      () => ctx.save({ asks: { del: asks.map((x) => x.id) } })),
  }, t('Очистити розмову'))) : null;
  // Нова відповідь — прокрутити донизу, як у месенджері
  // До самого низу сторінки: поле питання там стоїть на своєму місці, під останньою відповіддю, а не поверх неї
  if (asks.length || pending) requestAnimationFrame(() => window.scrollTo({ top: document.documentElement.scrollHeight }));
  return h('div', { class: 'ask' }, intro, thread, clear, bar);
}
