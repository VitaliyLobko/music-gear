// Бот Хобі-плану (Cloudflare Worker) як ШІ-помічник: з посилання на товар заповнює картку речі й відповідає в «Пораднику».
// Адреса й ключ — спільні для всіх застосунків автора на пристрої (bot-key.js): вставив в одному — підхоплюють усі.
import * as BK from './bot-key.js';

/** Адреса й ключ, які бот не відкидав; null — не підключено (або ключ уже не приймається — див. keyProblem). */
export const botConfig = () => BK.current(0);
export const keyProblem = () => BK.keyProblem(0);
export const setBot = (url, key) => BK.publish(url, key);

/** Чи живий бот: /api/widget відповідає з CORS і без ключа. */
async function reachable(cfg) {
  try {
    const r = await fetch(`${cfg.url}/api/widget`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(5000) });
    return r.ok;
  } catch {
    return false;
  }
}

/** POST до бота: відповідь як є, помилка — Error з кодом (no-bot, offline, unauthorized, old-bot, fetch, limit…). */
async function post(path, body) {
  const cfg = botConfig();
  if (!cfg) throw new Error('no-bot');
  if (!navigator.onLine) throw new Error('offline');
  let r;
  try {
    r = await fetch(`${cfg.url}${path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${cfg.key}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    // Невідому адресу бот віддає 404 без CORS-заголовка — браузер показує це як збій мережі.
    // Бот на іншій адресі відповідає — отже, він просто старий і цієї адреси ще не знає
    throw new Error(await reachable(cfg) ? 'old-bot' : 'network');
  }
  if (r.ok) { BK.markOk(cfg); return r; }
  const e = await r.json().catch(() => ({}));
  if (r.status === 401) BK.markBad(cfg);
  // Старий бот ще не знає цієї адреси — його треба перезалити
  throw new Error(r.status === 404 ? 'old-bot' : r.status === 401 ? 'unauthorized' : e.error || `HTTP ${r.status}`);
}

/** { url } або { text, url } + категорії → { item, image, note, source }. */
export const gearFromPage = async (body) => (await post('/api/music-from-url', body)).json();

/** Яка модель відповіла: бот присилає source ('claude' — Claude, 'workers-ai' — Llama 3.3 на Cloudflare). */
export const aiName = (source) => ({ claude: 'Claude', 'workers-ai': 'Llama 3.3' })[source] ?? null;

/** Питання порадникові: { question, gear, history, focus? } → { answer, gear: [id], source }. */
export const ask = async (body) => (await post('/api/music-ask', body)).json();

/** Ручки педалі під стиль: { style, knobs, pedal, chain, gear } → { knobs: [[назва, 0..10]], answer, source }. */
export const presetFor = async (body) => (await post('/api/music-preset', body)).json();

/** Звук на всю дошку: { style, pedals: [{ n, title, cat, knobs }], gear, board } → { pedals: [{ n, on, knobs: [[назва, 0..10]], tip }], answer, source }. */
export const boardSound = async (body) => (await post('/api/music-board-sound', body)).json();

/** Строки догляду (струни тощо) — бот у свій день напише в Telegram: { items: [{ id, text, due }] }. */
export const careSync = async (items) => (await post('/api/music-care', { items })).json();

/** Фото товару через бота (магазин не віддасть його застосунку напряму) → File або null. */
export async function gearImage(url) {
  try {
    const blob = await (await post('/api/gear-image', { url })).blob();
    return blob.type.startsWith('image/') ? new File([blob], 'shop', { type: blob.type }) : null;
  } catch {
    return null;
  }
}
