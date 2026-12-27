// «Мої пісні»: що вчу в Ultimate Guitar, на якому темпі й де застряг. Ноти лишаються там, тут — лише посилання.
// Кожна пісня — окремий запис у prefs, тож телефон і комп'ютер зливаються через Диск по одній.
import * as db from './db.js';
import { fieldError, form, h, sheet, toast, toolBtn } from './ui.js';
import { t } from './i18n.js';
import { HEAR } from './marathon.js';
import { lastPlayed, logTempo } from './progress.js';
import { tempoChart } from './progress-view.js';
import { dayOf } from './today.js';

const P = 'song:';
const STATUS = { learn: 'Вчу', want: 'Хочу', play: 'Граю' };
let list = [];

async function load() {
  const { prefs = [] } = await db.loadAll();
  list = prefs.filter((r) => String(r.id).startsWith(P));
}
await load().catch((err) => console.warn(err.message)); // бази немає — без пісень

const reload = () => {
  const was = JSON.stringify(list);
  load().then(() => { if (JSON.stringify(list) !== was) window.dispatchEvent(new Event('mine-change')); }).catch(() => {});
};
window.addEventListener('sync-applied', reload);
window.addEventListener('db-change', reload);

/** Ключ пісні в щоденнику й історії темпу. Не id: повернута після видалення пісня отримує новий id, а історія лишається. */
export const songKey = (s) => `song/${s.key}`;
export const songBy = (key) => list.find((s) => s.key === key) ?? null;

/** Пісня, яку зараз учу; з кількох — та, до якої найдовше не брався. */
export const songNow = () => list.filter((s) => s.status === 'learn')
  .map((s) => [lastPlayed(songKey(s)), s]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1].added - b[1].added))[0]?.[1] ?? null;

const fullName = (s) => [s.artist, s.title].filter(Boolean).join(' ');
/** Свій таб, а без посилання — пошук лише серед офіційних. */
const tabUrl = (s) => s.tab || `https://www.ultimate-guitar.com/search.php?search_type=title&value=${encodeURIComponent(fullName(s))}&type=900`;

/** Кнопка «Таб»; onLeave — людина пішла грати. */
export const tabLink = (s, onLeave) => h('a', { class: 'lr-ug', href: tabUrl(s), target: '_blank', rel: 'noopener', onclick: () => onLeave(s),
  'aria-label': s.tab ? t('Таб: {name}', { name: s.title }) : t('Знайти офіційний таб: {name}', { name: s.title }) }, s.tab ? t('Таб ↗') : t('Знайти ↗'));

/** «Поділитися» в Ultimate Guitar дає текст із посиланням усередині. '' — порожньо, null — посилання немає. */
export function linkIn(text) {
  if (!text.trim()) return '';
  return text.match(/https:\/\/[^\s"'<>]+/)?.[0] ?? null;
}

// Підказки назви — пісні з «Послухай»: виконавець і таб підставляються самі
const KNOWN = new Map(Object.values(HEAR).flatMap((m) => Object.values(m).flat()).map(([artist, title, , , tab]) => [`${title} — ${artist}`, { artist, title, tab: tab ? `https://tabs.ultimate-guitar.com/tab/${tab}` : '' }]));

async function write(changes) {
  try { await db.write({ prefs: changes }, { quiet: true }); await load(); return true; } catch { toast(t('Не збереглося')); return false; }
}

export function songSheet(s, onSaved) {
  const f = form([
    { name: 'title', label: t('Пісня'), value: s?.title, required: true, list: 'song-known', placeholder: t('напр. Crossroads') },
    { name: 'artist', label: t('Виконавець'), value: s?.artist },
    { name: 'status', type: 'chips', options: Object.entries(STATUS).map(([k, name]) => [k, t(name)]), value: s?.status ?? 'learn' },
    { name: 'bpm', label: t('Граю на, bpm'), type: 'number', value: s?.bpm, half: true },
    { name: 'goal', label: t('Темп пісні, bpm'), type: 'number', value: s?.goal, half: true },
    { name: 'stuck', label: t('Де застряг'), value: s?.stuck, placeholder: t('напр. друге соло, такт 5') },
    { name: 'tab', label: t('Посилання на таб'), value: s?.tab, placeholder: 'https://', hint: t('Порожньо — кнопка відкриє пошук офіційних табів.') },
  ]);
  f.inputs.title.addEventListener('input', () => {
    const hit = KNOWN.get(f.inputs.title.value);
    if (hit) for (const k of ['title', 'artist', 'tab']) f.inputs[k].value = hit[k];
  });
  const names = h('datalist', { id: 'song-known' }, [...KNOWN.keys()].map((value) => h('option', { value })));
  const past = s ? tempoChart(songKey(s), { bpm: s.bpm ?? 60, goal: s.goal }, 340) : null;
  const save = async () => {
    const v = f.values();
    if (!v.title) { fieldError(f.inputs.title, t('Напиши назву')); return; }
    for (const k of ['bpm', 'goal']) if (v[k] !== null && !(v[k] >= 20 && v[k] <= 400)) { fieldError(f.inputs[k], t('Від 20 до 400')); return; }
    const tab = linkIn(v.tab);
    if (tab === null) { fieldError(f.inputs.tab, t('Тут має бути посилання з https://')); return; }
    const key = s?.key ?? db.uid();
    const rec = { ...(s ?? { id: P + key, key, added: Date.now() }), ...v, tab, bpm: v.bpm && Math.round(v.bpm), goal: v.goal && Math.round(v.goal) };
    if (!await write({ put: [rec] })) return;
    close();
    if (rec.bpm && rec.bpm !== s?.bpm) await logTempo(songKey(rec), dayOf(), rec.bpm).catch((err) => console.warn(err.message));
    onSaved();
  };
  const drop = async () => {
    if (!await write({ del: [s.id] })) return;
    close();
    onSaved();
    toast(t('Пісню прибрано'), { action: t('Повернути'), onAction: async () => { if (await write({ put: [{ ...s, id: P + db.uid() }] })) onSaved(); } });
  };
  const close = sheet(s ? s.title : t('Нова пісня'), h('div', { class: 'sg-form' }, f.el, names, past), {
    tools: s ? [toolBtn('delete', t('Прибрати пісню'), drop, 'danger')] : [],
    actions: [h('button', { type: 'button', class: 'btn', onclick: () => close() }, t('Скасувати')), h('button', { type: 'button', class: 'btn primary', onclick: save }, t('Зберегти'))],
  });
}

function songRow(s, { onLeave, onSaved }) {
  const pace = s.bpm && s.goal ? t('{a} з {b} bpm', { a: s.bpm, b: s.goal }) : s.bpm ? t('{n} bpm', { n: s.bpm }) : '';
  return h('li', {}, h('button', { type: 'button', class: 'sg-main', onclick: () => songSheet(s, onSaved) },
    h('b', {}, s.title), h('span', {}, [s.artist, pace].filter(Boolean).join(' · ') || t('Торкнись, щоб записати темп')),
    s.stuck && s.status === 'learn' ? h('span', { class: 'sg-stuck' }, t('Застряг: {x}', { x: s.stuck })) : null,
    s.bpm && s.goal && s.status === 'learn' ? h('i', { class: 'pg-bar', style: `--part:${Math.min(1, s.bpm / s.goal)}` }) : null), tabLink(s, onLeave));
}

/** Вміст картки: заголовок і список за станом. */
export function songsCard(hooks) {
  const learning = list.filter((s) => s.status === 'learn').length;
  const groups = Object.entries(STATUS).map(([k, name]) => [name, list.filter((s) => s.status === k).sort((a, b) => b.added - a.added)]).filter(([, x]) => x.length);
  return {
    head: [t('Мої пісні'), list.length ? h('small', {}, learning ? t('вчу {n}', { n: learning }) : String(list.length)) : null],
    body: [groups.length ? groups.map(([name, x]) => [h('h4', { class: 'sg-head' }, t(name)), h('ul', { class: 'sg-list' }, x.map((s) => songRow(s, hooks)))])
      : h('p', {}, t('Що вчиш в Ultimate Guitar: темп, де застряг і таб в один дотик. Час над піснею теж іде в тиждень занять.')),
    h('div', { class: 'lr-mod-go' }, h('button', { type: 'button', onclick: () => songSheet(null, hooks.onSaved) }, t('+ Додати пісню')))],
  };
}
