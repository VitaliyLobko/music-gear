// Розводка живлення педалборда: виходи блока → педалі. Окремо від схеми (board.js вантажиться ліниво),
// бо опис дошки для Порадника теж рахує розводку.

// Напруга виходу блока: «9/12» — перемикач, вихід дає будь-яку з них
export const OUT_VOLTS = ['9', '12', '18', '9/12', '9/18', '9/12/18'];
const voltsOf = (v) => String(v || '9').split('/').map(Number);
// Педаль без записаного струму — рахуємо як звичайну цифрову, щоб не перевантажити вихід
const GUESS_MA = 100;

/**
 * Розводка живлення: виходи блока outs [{ n, mA, v: '9/12' }] → кому який вихід.
 * Не 9 В — на вихід із такою напругою; великі — кожна на свій; дрібні, коли виходів бракує, — разом через розгалужувач,
 * так, щоб жоден вихід не був перевантажений. Педаль, якій замало будь-якого виходу, — на свій адаптер.
 * → { slots: [{ mA, volts, set, items: [g], load }], own: [g] (свій адаптер), short: [g] (не вистачило виходів) }
 */
export function powerPlan(items, outs, num) {
  const slots = (outs ?? []).flatMap((o) => Array.from({ length: Math.max(0, Math.round(num(o.n))) }, () => ({ mA: num(o.mA), volts: voltsOf(o.v), items: [], load: 0 })))
    .filter((s) => s.mA > 0);
  const need = (g) => (num(g.mA) > 0 ? num(g.mA) : GUESS_MA);
  const volt = (g) => (num(g.volts) > 0 ? num(g.volts) : 9);
  const own = [];
  const free = () => slots.filter((s) => !s.items.length);
  // Найменший вільний вихід, що витримає: потужні лишаються тим, кому вони справді треба
  const bestFree = (mA, v) => free().filter((s) => s.mA >= mA && s.volts.includes(v)).sort((a, b) => a.mA - b.mA || a.volts.length - b.volts.length)[0];
  const put = (s, list) => { s.items.push(...list); s.load += list.reduce((x, g) => x + need(g), 0); s.set = list.length ? volt(list[0]) : null; };
  let rest = [...items].sort((a, b) => need(b) - need(a));
  // 1) Не 9 В — свій вихід із потрібною напругою
  for (const g of rest.filter((x) => volt(x) !== 9)) {
    const s = bestFree(need(g), volt(g));
    if (s) put(s, [g]); else own.push(g);
  }
  rest = rest.filter((x) => volt(x) === 9);
  // 2) Кому замало будь-якого 9-вольтового виходу — свій адаптер
  const max9 = Math.max(0, ...free().filter((s) => s.volts.includes(9)).map((s) => s.mA));
  own.push(...rest.filter((g) => need(g) > max9));
  rest = rest.filter((g) => need(g) <= max9);
  // 3) Виходів вистачає — кожній свій; ні — k найдрібніших ділять m виходів, решта по одній
  const tryPlan = (shared) => {
    const groups = [];
    const small = rest.slice(rest.length - shared.count);
    // Дрібні розкладаються на shared.ways груп по черзі від найбільшої — групи виходять рівні за струмом
    for (let i = 0; i < shared.ways; i++) groups.push([]);
    for (const g of small) groups.sort((a, b) => a.reduce((x, y) => x + need(y), 0) - b.reduce((x, y) => x + need(y), 0))[0].push(g);
    const units = [...rest.slice(0, rest.length - shared.count).map((g) => [g]), ...groups.filter((x) => x.length)]
      .sort((a, b) => b.reduce((x, y) => x + need(y), 0) - a.reduce((x, y) => x + need(y), 0));
    const pool = free().filter((s) => s.volts.includes(9)).map((s) => ({ s, used: null }));
    for (const u of units) {
      const mA = u.reduce((x, y) => x + need(y), 0);
      const fit = pool.filter((p) => !p.used && p.s.mA >= mA).sort((a, b) => a.s.mA - b.s.mA)[0];
      if (!fit) return null;
      fit.used = u;
    }
    return pool.filter((p) => p.used);
  };
  const n9 = free().filter((s) => s.volts.includes(9)).length;
  let plan = rest.length <= n9 ? tryPlan({ count: 0, ways: 0 }) : null;
  for (let ways = 1; !plan && ways <= n9 && rest.length > n9; ways++) {
    // ways виходів на розгалужувач: на них іде rest.length − (n9 − ways) найдрібніших
    const count = rest.length - (n9 - ways);
    if (count > rest.length) break;
    plan = tryPlan({ count, ways });
  }
  if (plan) for (const p of plan) put(p.s, p.used);
  else {
    // Запасний хід: від найбільшої — на вихід із найменшим запасом, що ще витримає (дрібні підсаджуються й до потужної)
    for (const g of rest) {
      const s = slots.filter((x) => x.volts.includes(9) && (!x.items.length || x.set === 9) && x.mA - x.load >= need(g))
        .sort((a, b) => (a.mA - a.load) - (b.mA - b.load))[0];
      if (s) { s.items.push(g); s.load += need(g); s.set = 9; }
    }
  }
  const placed = new Set(slots.flatMap((s) => s.items));
  return { slots, own, short: rest.filter((g) => !placed.has(g)) };
}
