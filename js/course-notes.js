// Моє в марафоні: місце, нотатки, закладки, «повернутися». Кожне — окремий запис у prefs,
// тож копія на Диску зливає правки з телефона й комп'ютера по одній, а не урок цілком
import * as db from './db.js';

const KEY = 'music-gear:course'; // місце під час перегляду — тут, щоб не писати в базу щосекунди
const P = 'course:';
// Місце кожен пристрій пише у свій запис: старіше з одного не затре новіше з іншого
const dev = (() => {
  const KEY_DEV = 'music-gear:course-dev';
  try {
    const had = localStorage.getItem(KEY_DEV);
    if (had) return had;
    const id = db.uid().slice(0, 8);
    localStorage.setItem(KEY_DEV, id);
    return id;
  } catch { return 'x'; }
})();
const recs = new Map();
const queue = new Map();
let timer = 0;
let local = { at: null, pos: {} };
const listeners = new Set();

const keepLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(local)); } catch { /* місця нема — збережеться в базі */ } };
/** quiet: без вікна входу Google посеред уроку. */
const write = (changes, now = false) => db.write(changes, { quiet: true, now });

async function read() {
  const { prefs = [] } = await db.loadAll();
  recs.clear();
  for (const r of prefs) if (String(r.id).startsWith(P)) recs.set(r.id, r);
  for (const [id, r] of queue) recs.set(id, r);
}

/** Записати відкладене. now — застосунок ховають: на Диск одразу. */
export async function flush(now = false) {
  clearTimeout(timer);
  const put = [...queue.values()];
  queue.clear();
  if (put.length) await write({ prefs: { put } }, now);
}

function set(id, fields) {
  const rec = { ...recs.get(P + id), ...fields, id: P + id };
  recs.set(rec.id, rec);
  queue.set(rec.id, rec);
  clearTimeout(timer);
  timer = setTimeout(flush, 800);
  return rec;
}

/** Дані 0.1.22 лежали в localStorage одним шматком. Стару копію замінюємо лише після запису в базу. */
async function migrate(old) {
  for (const [lesson, n] of Object.entries(old.notes ?? {})) if (n?.text && !recs.has(`${P}note:${lesson}`)) set(`note:${lesson}`, { lesson, text: n.text });
  for (const [lesson, cuts] of Object.entries(old.cuts ?? {})) for (const c of cuts) set(`mark:${lesson}:${c.a}-${c.b}`, { lesson, a: c.a, b: c.b, text: '' });
  local = { at: old.at ? { lesson: old.at.id, title: old.at.title, when: old.at.when ?? 0 } : null, pos: Object.fromEntries(Object.entries(old.pos ?? {}).map(([k, v]) => [k, [v, old.at?.when ?? 0]])) };
  await flush();
  keepLocal();
}

export const ready = (async () => {
  let old = null;
  try { old = JSON.parse(localStorage.getItem(KEY)); } catch { /* з початку */ }
  await read();
  if (old?.notes || old?.cuts) await migrate(old); else if (old) local = { at: old.at ?? null, pos: old.pos ?? {} };
})().catch((err) => console.warn(err));

/** Прийшли зміни з іншого пристрою. */
export const onRemote = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
window.addEventListener('sync-applied', async (e) => {
  if (!e.detail?.remote) return;
  await read();
  listeners.forEach((fn) => fn());
});

// ---------- місце ----------

/** Найпізніший запис із кількох пристроїв. */
const latest = (prefix) => [...recs.values()].filter((r) => r.id.startsWith(P + prefix)).reduce((x, r) => (!x || r.when > x.when ? r : x), null);

/** Пізніше з двох: тут чи на іншому пристрої. */
export function at() {
  const r = latest('at@');
  return r && r.when > (local.at?.when ?? 0) ? r : local.at;
}

export function pos(lesson) {
  const r = latest(`pos:${lesson}@`);
  const [t = 0, when = 0] = local.pos[lesson] ?? [];
  return r && r.when > when ? r.t : t;
}

export function setPlace(lesson, title, t) {
  const when = Date.now();
  local.at = { lesson, title, when };
  if (t != null) local.pos[lesson] = [t, when];
  keepLocal();
}

/** Місце — у базу: вийшли з уроку, сховали застосунок або довга пауза. */
export function sharePlace(now = false) {
  const a = local.at;
  if (a && a.when > (recs.get(`${P}at@${dev}`)?.when ?? 0)) {
    set(`at@${dev}`, { lesson: a.lesson, title: a.title, when: a.when });
    const [t, when] = local.pos[a.lesson] ?? [];
    if (when) set(`pos:${a.lesson}@${dev}`, { t, when });
  }
  return flush(now);
}

// ---------- нотатки, закладки, «повернутися» ----------

export const note = (lesson) => recs.get(`${P}note:${lesson}`)?.text ?? '';
export const setNote = (lesson, title, text) => set(`note:${lesson}`, { lesson, title, text });

export const again = (lesson) => Boolean(recs.get(`${P}again:${lesson}`)?.on);
export const setAgain = (lesson, title, on) => set(`again:${lesson}`, { lesson, title, on });

/** Закладка {a} або кусок {a, b}; без lesson — усі. */
export const marks = (lesson) => [...recs.values()].filter((r) => r.id.startsWith(`${P}mark:`) && (lesson == null || r.lesson === lesson)).sort((x, y) => x.a - y.a || (x.b ?? 0) - (y.b ?? 0));
export const addMark = (fields) => set(`mark:${db.uid()}`, { text: '', ...fields });
export const editMark = (rec, text) => set(rec.id.slice(P.length), { text });

export async function dropMark(rec) {
  recs.delete(rec.id);
  queue.delete(rec.id);
  await write({ prefs: { del: [rec.id] } });
}
/** Повернути прибране: новий id, бо старий уже з надгробком. */
export const restoreMark = ({ lesson, title, a, b, text }) => addMark({ lesson, title, a, ...(b == null ? {} : { b }), text });

// ---------- мінуси ----------

/** Виправлені людиною тональність і темп мінуса: { key: 'Am', bpm }. */
export const track = (id) => recs.get(`${P}track:${id}`) ?? null;
export const setTrack = (id, fields) => set(`track:${id}`, fields);
/** Мінус, закріплений за вправою. */
export const pin = (exercise) => recs.get(`${P}pin:${exercise}`)?.track ?? '';
export const setPin = (exercise, id) => set(`pin:${exercise}`, { track: id });

/** Усе моє за уроками: [{lesson, title, note, again, marks}]. */
export function everything() {
  const by = new Map();
  for (const r of recs.values()) {
    if (!r.lesson || r.id.startsWith(`${P}at@`)) continue;
    const x = by.get(r.lesson) ?? { lesson: r.lesson, title: '', note: '', again: false, marks: [] };
    by.set(r.lesson, x);
    x.title ||= r.title ?? '';
    if (r.id.startsWith(`${P}note:`)) x.note = r.text.trim();
    else if (r.id.startsWith(`${P}again:`)) x.again = r.on;
    else x.marks.push(r);
  }
  const list = [...by.values()].filter((x) => x.note || x.again || x.marks.length);
  list.forEach((x) => x.marks.sort((p, q) => p.a - q.a));
  // «T/03» — теорія, вона перша
  const key = (id) => id.replace(/^T\//, '0/');
  return list.sort((x, y) => key(x.lesson).localeCompare(key(y.lesson), 'uk', { numeric: true }));
}

document.addEventListener('visibilitychange', () => { if (document.hidden) sharePlace(true).catch(() => {}); });
