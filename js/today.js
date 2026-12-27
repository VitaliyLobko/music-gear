// «Сьогодні»: коротке заняття з чотирьох етапів. Тут лише вибір вправ і час, екран — у learn.js.

/** Хвилини етапів для заняття на 10, 20 і 30 хвилин. */
export const SIZES = { 10: [2, 4, 2, 2], 20: [4, 8, 5, 3], 30: [5, 12, 8, 5] };

const go = (part, topic, id) => ({ part, topic, id });
export const WARM = {
  blues: [go('tech', 'hands', 't14'), { part: 'solo', box: 1, group: 'form' }, go('tech', 'mute', 't11'), go('tech', 'vibrato', 't6'), go('tech', 'hands', 't16')],
  metal: [go('rhythm', 'metal', 'rm1'), go('tech', 'hands', 't14'), go('rhythm', 'metal', 'rm7'), go('tech', 'mute', 't11'), go('tech', 'hands', 't15')],
};
/** Поки нема чого повторювати — грати своє. */
export const FREE = {
  blues: [go('improv', 'tasks', 'z1'), go('improv', 'tasks', 'z2'), go('improv', 'tasks', 'z4'), go('improv', 'tasks', 'z3')],
  metal: [go('improv', 'metal', 'i1'), go('improv', 'metal', 'i7')],
};

/** Дата за місцевим часом: «2026-12-27». */
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const clockText = (sec) => `${sec < 0 ? '+' : ''}${Math.floor(Math.abs(sec) / 60)}:${String(Math.floor(Math.abs(sec) % 60)).padStart(2, '0')}`;
/** Дні поточного тижня, з понеділка. */
export function weekDays(now = new Date()) {
  return Array.from({ length: 7 }, (_, i) => dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7 + i)));
}

/**
 * Скласти заняття. modules — [[вправа]] за порядком плану; from — на якому модулі людина зараз;
 * warm, free — [вправа]; licksTo(i) — лики, доступні до модуля i. Вправа: { key, to, name }.
 * done(key) — уже виходить; last(key) — коли грав востаннє ('' — ніколи); swap — скільки разів просили іншу.
 */
export function compose({ modules, from, warm, free, licksTo, done, last, swap = [], size = 20 }) {
  const used = new Set();
  const stale = (list) => [...list].sort((a, b) => (last(a.key) < last(b.key) ? -1 : last(a.key) > last(b.key) ? 1 : 0));
  const take = (list, n = 0) => {
    const fresh = list.filter((x) => !used.has(x.key));
    const x = fresh.length ? fresh[n % fresh.length] : list[0];
    used.add(x.key);
    return x;
  };
  const flat = modules.flatMap((list, m) => list.map((x) => ({ ...x, m })));
  const ahead = [...flat.filter((x) => x.m >= from), ...flat.filter((x) => x.m < from)];
  const todo = ahead.filter((x) => !done(x.key));
  const main = take(todo.length ? todo : stale(flat), swap[1]);
  const { m, ...lesson } = main;
  const warmUp = take(stale(warm), swap[0]);
  const licks = stale(licksTo(m));
  const lick = take([...licks.filter((x) => !done(x.key)), ...licks.filter((x) => done(x.key))], swap[2]);
  const known = stale(flat.filter((x) => done(x.key) && !used.has(x.key))).map(({ key, to, name }) => ({ key, to, name }));
  const last4 = known.length ? { kind: 'repeat', ...take(known, swap[3]) } : { kind: 'free', ...take(stale(free), swap[3]) };
  return [{ kind: 'warm', ...warmUp }, { kind: 'main', ...lesson }, { kind: lick.to.part === 'solo' ? 'lick' : 'solo', ...lick }, last4]
    .map((x, i) => ({ ...x, min: SIZES[size][i], left: SIZES[size][i] * 60 }));
}
