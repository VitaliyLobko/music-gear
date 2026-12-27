// Що вже вийшло у «Навчанні». Кожна вправа — окремий запис у prefs: телефон і комп'ютер зливаються через Диск по одній.
import * as db from './db.js';

const P = 'done:';
let done = new Set();

// Дні занять: на кожному пристрої свій запис на день, щоб телефон і комп'ютер не затирали хвилини одне одного
const D = 'day:';
let days = new Map(); // id запису → { sec, keys }
let device = 'one';
try { device = localStorage.getItem('music-gear:device') ?? Math.random().toString(36).slice(2, 7); localStorage.setItem('music-gear:device', device); } catch { /* приватний режим */ }

async function load() {
  const { prefs = [] } = await db.loadAll();
  const next = prefs.map((r) => String(r.id)).filter((id) => id.startsWith(P)).map((id) => id.slice(P.length));
  const changed = next.length !== done.size || next.some((k) => !done.has(k));
  done = new Set(next);
  days = new Map(prefs.filter((r) => String(r.id).startsWith(D)).map((r) => [r.id, r]));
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
