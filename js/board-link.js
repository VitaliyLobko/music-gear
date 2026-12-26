// Кабель руками: людина показує, звідки й куди, а порядок педалей (rig) перебудовується. Без екрана.
// Кінець кабелю: 'IN' — гітара, 'AMP' — підсилювач, 'SEND' і 'RET' — петля педалі-господаря, інакше id педалі.

/** Дві гілки сигналу: основна й петля (якщо є господар і хоч одна педаль у ній). */
export function branches(rig, host) {
  const on = rig.filter((r) => !r.off);
  const live = on.some((r) => r.id === host) && on.some((r) => r.loop && r.id !== host);
  const inside = (r) => live && r.loop && r.id !== host;
  return { main: ['IN', ...on.filter((r) => !inside(r)).map((r) => r.id), 'AMP'], loop: live ? ['SEND', ...on.filter(inside).map((r) => r.id), 'RET'] : null };
}

const lane = (rig, host, end) => { const { main, loop } = branches(rig, host); return main.includes(end) ? main : loop?.includes(end) ? loop : null; };

/** Сусіди педалі за сигналом: [звідки, куди]; без кабелів — ті, між якими вона стала б на своєму місці. */
export function around(rig, host, id) {
  const all = lane(rig.map((r) => (r.id === id ? { ...r, off: false } : r)), host, id);
  const k = all.indexOf(id);
  return [all[k - 1], all[k + 1]];
}

/** Педаль id — одразу після (before = false) або перед кінцем end, у його гілці. */
function put(rig, host, id, end, before) {
  const loop = lane(rig, host, end)?.[0] === 'SEND';
  const rest = rig.filter((r) => r.id !== id);
  const first = rest.findIndex((r) => r.loop && r.id !== host);
  let at = rest.findIndex((r) => r.id === end) + (before ? 0 : 1);
  if (end === 'IN') at = 0;
  if (end === 'SEND') at = Math.max(0, first);
  if (end === 'AMP' || end === 'RET') at = rest.length;
  const { off, loop: was, ...pedal } = rig.find((r) => r.id === id);
  rest.splice(at, 0, loop ? { ...pedal, loop: true } : pedal);
  return rest;
}

/**
 * Кабель від a до b. Повертає { rig } — готовий порядок; { between, skip, move } — між ними стоять педалі, і вибирає людина:
 * skip — вони лишаються без кабелів, move — педаль переїжджає сюди; { why } — так не з'єднати.
 */
export function connect(rig, host, a, b) {
  if (a === b) return { why: 'same' };
  if (a === 'AMP' || a === 'RET' || b === 'IN' || b === 'SEND') return { why: 'end' };
  const plug = (end) => !rig.some((r) => r.id === end);
  if (plug(a) && plug(b) && !(a === 'IN' && b === 'AMP')) return { why: 'end' };
  const from = lane(rig, host, a);
  const to = lane(rig, host, b);
  if (!from && !to) return { why: 'loose' };
  // Господар не може стояти у власній петлі: туди й звідти — лише SEND і RETURN
  if ((b === host && from?.[0] === 'SEND') || (a === host && to?.[0] === 'SEND')) return { why: 'host' };
  if (!from) return { rig: put(rig, host, a, b, true) };
  if (!to) return { rig: put(rig, host, b, a, false) };
  const fixed = plug(b);
  if (from !== to && from[0] !== to[0] && fixed) return { rig: put(rig, host, a, b, true) };
  const [i, j] = [from.indexOf(a), from.indexOf(b)];
  if (j === i + 1) return { rig };
  const move = fixed && plug(a) ? null : fixed ? put(rig, host, a, b, true) : put(rig, host, b, a, false);
  if (j < i) return { rig: move };
  const between = from.slice(i + 1, j);
  // Разом із господарем петлі з ланцюга випала б і петля — такого не пропонуємо
  return { between, move, skip: between.includes(host) ? null : rig.map((r) => (between.includes(r.id) ? { ...r, off: true } : r)) };
}
