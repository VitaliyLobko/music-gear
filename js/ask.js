// «Порадник»: питання ШІ про звук і техніку. Бот отримує питання й короткий список техніки
// (назва, вид, характеристики — без цін і серійників), відповідь зберігається в базі разом із питанням.
import * as bot from './bot.js';
import { t, plural } from './i18n.js';
import { h, fmt, toast, goTab, icon, confirmSheet, svgClone, closeSheets } from './ui.js';
import { powerPlan } from './power.js';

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

/**
 * Де педаль на педалборді: «на педалборді №3 з 9, у петлі ефектів». Номер — за ходом сигналу, як у ланцюжку
 * на схемі (петля — одразу після педалі з SEND/RETURN, див. signalLinks у board.js).
 */
function boardSpots(ctx) {
  const spots = new Map();
  for (const b of ctx.state().gear.filter((x) => ctx.active(x) && x.cat === 'board')) {
    const rig = (b.rig ?? []).filter((r) => ctx.findGear(r.id) && !r.off);
    const host = rig.some((r) => r.id === b.loopHost) && rig.some((r) => r.loop && r.id !== b.loopHost) ? b.loopHost : null;
    const loop = host ? rig.filter((r) => r.loop && r.id !== host) : [];
    const order = rig.filter((r) => !loop.includes(r)).flatMap((r) => (r.id === host ? [r, ...loop] : [r]));
    order.forEach((r, i) => spots.set(r.id, t('на педалборді №{n} з {m}', { n: i + 1, m: order.length })
      + (loop.includes(r) ? `, ${t('у петлі ефектів')}` : r.id === host ? `, ${t('петля ефектів через неї')}` : '')));
    const size = Array.isArray(b.boardSize) && b.boardSize[0] > 0 ? t('дошка {w} × {l} см', { w: b.boardSize[0], l: b.boardSize[1] }) : null;
    spots.set(b.id, [size, rig.length ? t('педалей на дошці: {m}', { m: rig.length }) : null].filter(Boolean).join(', ') || null);
  }
  return spots;
}

const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

/**
 * Педалборд для бота одним текстом: порядок сигналу з петлею, блок і його виходи, хто від якого виходу.
 * У списку техніки на це немає місця (бот ріже опис речі), а без цього ШІ не бачить, звідки фон і чи влізе нова педаль.
 */
export function boardText(ctx) {
  const name = (g) => ctx.gearTitle(g);
  const out = [];
  for (const b of ctx.state().gear.filter((x) => ctx.active(x) && x.cat === 'board' && x.rig?.length)) {
    const all = b.rig.filter((r) => ctx.findGear(r.id));
    const rig = all.filter((r) => !r.off);
    const off = all.filter((r) => r.off);
    const host = rig.some((r) => r.id === b.loopHost) && rig.some((r) => r.loop && r.id !== b.loopHost) ? b.loopHost : null;
    const loop = host ? rig.filter((r) => r.loop && r.id !== host) : [];
    const main = rig.filter((r) => !loop.includes(r));
    const size = Array.isArray(b.boardSize) && b.boardSize[0] > 0 ? `, ${b.boardSize[0]} × ${b.boardSize[1]} см` : '';
    out.push(`${t('Педалборд')} «${name(b)}»${size}.`);
    out.push(`${t('Порядок сигналу')}: ${[t('гітара'), ...main.map((r) => name(ctx.findGear(r.id))), t('підсилювач')].join(' → ')}.`);
    if (host) out.push(`${t('Петля ефектів через')} ${name(ctx.findGear(host))}: ${loop.map((r) => name(ctx.findGear(r.id))).join(' → ')}.`);
    if (off.length) out.push(`${t('Стоять на дошці без кабелів')}: ${off.map((r) => name(ctx.findGear(r.id))).join(', ')}.`);
    const items = all.map((r) => ctx.findGear(r.id));
    const total = items.reduce((s, g) => s + num(g.mA), 0);
    const psu = ctx.state().gear.find((x) => ctx.active(x) && x.cat === 'psu');
    if (psu) {
      const outs = psu.outs ?? [];
      out.push(`${t('Блок живлення')}: ${name(psu)}${num(psu.mA) > 0 ? `, ${num(psu.mA)} мА` : ''}`
        + (outs.length ? `, ${t('виходи')}: ${outs.map((o) => `${o.n} × ${o.mA} мА ${o.v || 9} В`).join(', ')}` : '')
        + `. ${t('Педалі разом')}: ${total} мА.`);
      if (outs.length) {
        const plan = powerPlan(items, outs, num);
        out.push(`${t('Розводка')}: ${plan.slots.map((s, i) => `${i + 1}) ${s.mA} мА ${s.set ?? s.volts.join('/')} В — ${s.items.length ? s.items.map(name).join(', ') + (s.items.length > 1 ? ` (${t('розгалужувачем')})` : '') : t('вільний')}`).join('; ')}.`);
        if (plan.own.length) out.push(`${t('Свій адаптер')}: ${plan.own.map(name).join(', ')}.`);
        if (plan.short.length) out.push(`${t('Не вистачило виходів')}: ${plan.short.map(name).join(', ')}.`);
      }
    }
    const unknown = items.filter((g) => !(num(g.mA) > 0));
    if (unknown.length) out.push(`${t('Струм не записано')}: ${unknown.map(name).join(', ')}.`);
  }
  return out.join('\n').slice(0, 2000);
}

/** Техніка для бота: id, назва, вид, характеристики. Ціни, серійники й місця не йдуть. Місце на дошці — першим: бот ріже опис. */
export function gearForBot(ctx) {
  const spots = boardSpots(ctx);
  return ctx.state().gear.filter(ctx.active).map((g) => ({
    id: g.id, title: ctx.gearTitle(g), cat: ctx.catOf(g.cat).name,
    spec: [spots.get(g.id), ctx.specFull(g), g.brand && !ctx.gearTitle(g).includes(g.brand) ? g.brand : null].filter(Boolean).join(' · '),
  }));
}

/** З картки речі: питання саме про неї; question — готове питання в полі (його можна поправити перед відправкою). */
export function askAbout(g, question = '') {
  focusId = g.id;
  if (question) draft = question;
  closeSheets();
  if (location.hash === '#ask') last?.render();
  else goTab('#ask');
  requestAnimationFrame(() => document.querySelector('.ask-input')?.focus());
}

/** Готове питання без речі (розбір гри з «Навчання»): лягає в поле, надсилає людина. */
export function askDraft(question) {
  focusId = null;
  draft = question;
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
      question: q, gear: gearForBot(ctx), history, board: boardText(ctx),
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
    h('div', { class: 'ask-a-head' }, icon('spark'), h('span', {}, t('Порадник')), h('small', {}, [bot.aiName(x.source), fmt.date(x.date)].filter(Boolean).join(' · '))),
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
