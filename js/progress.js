// Що вже вийшло у «Навчанні». Кожна вправа — окремий запис у prefs: телефон і комп'ютер зливаються через Диск по одній.
import * as db from './db.js';

const P = 'done:';
let done = new Set();

// Дні занять: на кожному пристрої свій запис на день, щоб телефон і комп'ютер не затирали хвилини одне одного
const D = 'day:';
let days = new Map(); // id запису → { sec, keys }

// Темп вправ: запис на вправу й пристрій, days: { дата: [на якому грав, на якому вийшло] }
const T = 'tempo:';
let tempos = new Map();
let device = 'one';
try { device = localStorage.getItem('music-gear:device') ?? Math.random().toString(36).slice(2, 7); localStorage.setItem('music-gear:device', device); } catch { /* приватний режим */ }

async function load() {
  const { prefs = [] } = await db.loadAll();
  const next = prefs.map((r) => String(r.id)).filter((id) => id.startsWith(P)).map((id) => id.slice(P.length));
  const changed = next.length !== done.size || next.some((k) => !done.has(k));
  done = new Set(next);
  days = new Map(prefs.filter((r) => String(r.id).startsWith(D)).map((r) => [r.id, r]));
  tempos = new Map(prefs.filter((r) => String(r.id).startsWith(T)).map((r) => [r.id, r]));
  return changed;
}
await load().catch((err) => console.warn(err.message)); // бази немає — без позначок

const reload = () => load().then((changed) => { if (changed) window.dispatchEvent(new Event('mine-change')); }).catch(() => {});
window.addEventListener('sync-applied', reload);
window.addEventListener('db-change', reload);

export const isDone = (key) => done.has(key);
export async function toggleDone(key) {
  await db.write({ prefs: done.has(key) ? { del: [P + key] } : { put: [{ id: P + key }] } }, { quiet: true });
  await load();
}

/** Скільки секунд грав того дня на всіх пристроях. */
export const daySeconds = (day) => [...days.values()].reduce((sum, r) => sum + (r.id.startsWith(`${D}${day}:`) ? r.sec : 0), 0);
/** Коли вправу востаннє грали в занятті: дата або ''. */
export const lastPlayed = (key) => [...days.values()].reduce((max, r) => { const day = r.id.slice(D.length, D.length + 10); return r.keys.includes(key) && day > max ? day : max; }, '');
export async function logPlay(day, key, sec) {
  const id = `${D}${day}:${device}`;
  const old = days.get(id) ?? { id, sec: 0, keys: [] };
  const next = { ...old, sec: old.sec + Math.round(sec), keys: [...new Set([...old.keys, key])] };
  days.set(id, next);
  await db.write({ prefs: { put: [next] } }, { quiet: true });
}

const keyOf = (id) => id.slice(T.length, id.lastIndexOf(':'));
export const tempoKeys = () => [...new Set([...tempos.keys()].map(keyOf))];
/** Темп за днями з усіх пристроїв: [{ day, played, won }], 0 — не було. */
export function tempoDays(key) {
  const all = {};
  for (const r of tempos.values()) {
    if (keyOf(r.id) !== key) continue;
    for (const [day, [played, won]] of Object.entries(r.days)) {
      const d = all[day] ??= { day, played: 0, won: 0 };
      d.played = Math.max(d.played, played);
      d.won = Math.max(d.won, won);
    }
  }
  return Object.values(all).filter((d) => d.played || d.won).sort((a, b) => (a.day < b.day ? -1 : 1));
}
/** Найвищий темп, на якому вийшло; 0 — темп не записано. */
export const bestTempo = (key) => Math.max(0, ...tempoDays(key).map((d) => d.won));

async function writeTempo(key, day, change) {
  const id = `${T}${key}:${device}`;
  const old = tempos.get(id) ?? { id, days: {} };
  const was = old.days[day] ?? [0, 0];
  const now = change(was);
  if (now[0] === was[0] && now[1] === was[1]) return;
  const next = { ...old, days: { ...old.days, [day]: now } };
  tempos.set(id, next);
  await db.write({ prefs: { put: [next] } }, { quiet: true });
}
export const logTempo = (key, day, bpm) => writeTempo(key, day, ([played, won]) => [Math.max(played, bpm), won]);

/** «Вийшло на цьому темпі». Уже виходить на такому чи вищому — зняти позначку, разом із сьогоднішнім записом. */
export async function markTempo(key, day, bpm) {
  const best = bestTempo(key);
  if (done.has(key) && (!best || bpm <= best)) {
    await writeTempo(key, day, ([played]) => [played, 0]);
    await toggleDone(key);
    return false;
  }
  await writeTempo(key, day, ([played, won]) => [played, Math.max(won, bpm)]);
  if (!done.has(key)) await toggleDone(key);
  return true;
}
