// Що вже вийшло у «Навчанні». Кожна вправа — окремий запис у prefs: телефон і комп'ютер зливаються через Диск по одній.
import * as db from './db.js';

const P = 'done:';
let done = new Set();

async function load() {
  const { prefs = [] } = await db.loadAll();
  const next = prefs.map((r) => String(r.id)).filter((id) => id.startsWith(P)).map((id) => id.slice(P.length));
  const changed = next.length !== done.size || next.some((k) => !done.has(k));
  done = new Set(next);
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
