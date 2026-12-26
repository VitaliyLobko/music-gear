// Постійний вхід у Google: ключ Диска живе годину, а новий без вікна Google дає бот — постійний ключ лежить у нього.
// Увійшли один раз на будь-якому пристрої — решта з тим самим ключем бота беруть готове.
import { current } from './bot-key.js';

/** null — бота немає або він цього ще не вміє. */
async function call(body) {
  const cfg = current(0);
  if (!cfg) return null;
  const r = await fetch(`${cfg.url}/api/google`, {
    method: 'POST', headers: { authorization: `Bearer ${cfg.key}`, 'content-type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(10_000),
  });
  return { status: r.status, ...await r.json().catch(() => ({})) };
}

let asking = null;

/** { token, expires, email }; { login: true } — вхід треба почати (startLogin); null — бот не допоможе; збій мережі — помилка. */
export function renew() {
  asking ??= call({}).then((r) => {
    if (r?.token) return { token: r.token, expires: Date.now() + r.expiresIn * 1000, email: r.email };
    if (r?.status === 409) return { login: true };
    if (r?.status >= 500 && r.error !== 'google-setup') throw new Error(`HTTP ${r.status}`);
    return null;
  }).finally(() => { asking = null; });
  return asking;
}

/** Піти на сторінку Google; звідти людина повернеться сюди вже з постійним входом. */
export async function startLogin(email) {
  const r = await call({ back: location.href, email });
  if (!r?.url) throw new Error(r?.error || 'no-bot');
  location.assign(r.url);
}
