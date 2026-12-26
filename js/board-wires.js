// Прокладка патч-кабелів на схемі: шлях по сітці в обхід корпусів, сусідні кабелі — окремими доріжками.
// Чистий розрахунок без DOM: коробки педалей і гнізда в см → рядки path.

const S = 0.5; // крок сітки, см
const MX = 1.5; // скільки кабель може вийти за край дошки
const MY = 0.7;
const STUB = 1.3; // прямий хід від гнізда — довжина штекера
const TURN = 4;
const UNDER = 30; // під корпусом — лише коли обійти ніяк

/** Мінімальна купа: ключ → стан. */
class Heap {
  constructor() { this.k = []; this.v = []; }

  push(k, v) {
    let i = this.k.length;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.k[p] <= k) break;
      this.k[i] = this.k[p]; this.v[i] = this.v[p];
      i = p;
    }
    this.k[i] = k; this.v[i] = v;
  }

  pop() {
    const top = this.v[0];
    const k = this.k.pop();
    const v = this.v.pop();
    const n = this.k.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && this.k[c + 1] < this.k[c]) c++;
        if (this.k[c] >= k) break;
        this.k[i] = this.k[c]; this.v[i] = this.v[c];
        i = c;
      }
      this.k[i] = k; this.v[i] = v;
    }
    return top;
  }
}

const r2 = (v) => +v.toFixed(2);

/** Вільна дуга між гніздами: для сусідніх педалей і поки педаль тягнуть. */
export function looseWire(p, q) {
  const d = Math.min(8, Math.max(0.6, Math.hypot(q.x - p.x, q.y - p.y) * 0.45));
  return `M${r2(p.x)} ${r2(p.y)} C${r2(p.x + p.nx * d)} ${r2(p.y + p.ny * d)} ${r2(q.x + q.nx * d)} ${r2(q.y + q.ny * d)} ${r2(q.x)} ${r2(q.y)}`;
}

/** Штекери дивляться один в одного впритул — обходити нема чого. */
function facing(p, q) {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const along = dx * p.nx + dy * p.ny;
  return p.nx * q.nx + p.ny * q.ny < -0.5 && along > 0 && along < 2 * STUB + 0.6 && Math.abs(dx * p.ny - dy * p.nx) < 4;
}

/** Ламана → path зі скругленими кутами. */
function rounded(pts) {
  let d = `M${r2(pts[0].x)} ${r2(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const la = Math.hypot(a.x - b.x, a.y - b.y);
    const lc = Math.hypot(c.x - b.x, c.y - b.y);
    const r = Math.min(1.5, la / 2, lc / 2);
    if (r < 0.01) continue;
    d += ` L${r2(b.x + (a.x - b.x) / la * r)} ${r2(b.y + (a.y - b.y) / la * r)} Q${r2(b.x)} ${r2(b.y)} ${r2(b.x + (c.x - b.x) / lc * r)} ${r2(b.y + (c.y - b.y) / lc * r)}`;
  }
  const e = pts[pts.length - 1];
  return `${d} L${r2(e.x)} ${r2(e.y)}`;
}

/** Прибирає точки, що лежать на прямій між сусідами. */
const corners = (pts) => pts.filter((p, i) => {
  if (!i || i === pts.length - 1) return true;
  const a = pts[i - 1];
  const b = pts[i + 1];
  return Math.abs((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)) > 1e-6;
});

/**
 * boxes — корпуси [{ x0, y0, x1, y1 }], links — [{ a, b }] з гніздами { x, y, nx, ny } (n — куди дивиться штекер).
 * → [{ d, pts }] у порядку links; pts — вершини ламаної (null для короткої дуги).
 */
export function routeWires({ W, H, boxes, links }) {
  const cols = Math.floor((W + 2 * MX) / S) + 1;
  const rows = Math.floor((H + 2 * MY) / S) + 1;
  const N = cols * rows;
  const X = (c) => (c % cols) * S - MX;
  const Y = (c) => Math.floor(c / cols) * S - MY;
  const cell = (x, y) => Math.min(rows - 1, Math.max(0, Math.round((y + MY) / S))) * cols + Math.min(cols - 1, Math.max(0, Math.round((x + MX) / S)));

  const base = new Float32Array(N);
  const plugs = new Int16Array(N).fill(-1);
  for (let c = 0; c < N; c++) {
    const x = X(c);
    const y = Y(c);
    if (x < 0 || x > W || y < 0 || y > H) base[c] = 0.6;
    for (const b of boxes) {
      const out = Math.max(b.x0 - x, x - b.x1, b.y0 - y, y - b.y1);
      if (out < -0.15) { base[c] = UNDER; break; }
      if (out < 0.5) base[c] = Math.max(base[c], 1);
    }
  }
  const wires = links.map(({ a, b }, i) => ({ i, a, b, short: facing(a, b), from: cell(a.x + a.nx * STUB, a.y + a.ny * STUB), to: cell(b.x + b.nx * STUB, b.y + b.ny * STUB), path: null }));
  // Чужі штекери кабель оминає
  for (const w of wires) for (const e of [w.a, w.b]) for (let t = 0; t <= STUB; t += S) plugs[cell(e.x + e.nx * t, e.y + e.ny * t)] = w.i;

  const use = [new Uint8Array(N), new Uint8Array(N)]; // [горизонтально, вертикально]
  const count = new Uint8Array(N);
  const mark = (path, by) => {
    path.forEach((c, k) => {
      count[c] += by;
      const near = [path[k - 1], path[k + 1]].filter((x) => x !== undefined);
      if (near.some((x) => Math.abs(x - c) === 1)) use[0][c] += by;
      if (near.some((x) => Math.abs(x - c) === cols)) use[1][c] += by;
    });
  };
  const cost = new Float64Array(2 * N);
  const from = new Int32Array(2 * N);
  const find = (w) => {
    cost.fill(Infinity);
    from.fill(-1);
    const heap = new Heap();
    const gx = w.to % cols;
    const gy = Math.floor(w.to / cols);
    const left = (c) => Math.abs((c % cols) - gx) + Math.abs(Math.floor(c / cols) - gy);
    const goalAxis = Math.abs(w.b.nx) > 0.5 ? 0 : 1;
    const start = w.from * 2 + (Math.abs(w.a.nx) > 0.5 ? 0 : 1);
    cost[start] = 0;
    heap.push(left(w.from), start);
    const done = new Uint8Array(2 * N);
    while (heap.k.length) {
      const s = heap.pop();
      if (done[s]) continue;
      done[s] = 1;
      const c = s >> 1;
      const axis = s & 1;
      if (c === w.to && axis === goalAxis) {
        const path = [];
        for (let p = s; p !== -1; p = from[p]) if (path[path.length - 1] !== p >> 1) path.push(p >> 1);
        return path.reverse();
      }
      // Поворот на місці — окремий крок, тож кінець теж приходить уздовж штекера
      const turn = s ^ 1;
      if (cost[s] + TURN < cost[turn]) { cost[turn] = cost[s] + TURN; from[turn] = s; heap.push(cost[turn] + left(c), turn); }
      const col = c % cols;
      const row = Math.floor(c / cols);
      for (const dir of [-1, 1]) {
        if (axis ? row + dir < 0 || row + dir >= rows : col + dir < 0 || col + dir >= cols) continue;
        const n = c + dir * (axis ? cols : 1);
        const side = axis ? 1 : cols;
        const same = use[axis];
        const step = 1 + base[n] + same[n] * 12 + ((same[n - side] ?? 0) + (same[n + side] ?? 0)) * 4 + use[1 - axis][n] * 5
          + (plugs[n] >= 0 && plugs[n] !== w.i ? 8 : 0);
        const next = n * 2 + axis;
        if (cost[s] + step < cost[next]) { cost[next] = cost[s] + step; from[next] = s; heap.push(cost[next] + left(n), next); }
      }
    }
    return null;
  };

  const far = wires.filter((w) => !w.short).sort((p, q) => Math.hypot(p.a.x - p.b.x, p.a.y - p.b.y) - Math.hypot(q.a.x - q.b.x, q.a.y - q.b.y));
  // Другий прохід перекладає кабелі, що перетнулися, уже знаючи решту
  for (let pass = 0; pass < 2; pass++) {
    for (const w of far) {
      if (pass && !w.path?.some((c) => count[c] > 1)) continue;
      if (w.path) mark(w.path, -1);
      w.path = find(w);
      if (w.path) mark(w.path, 1);
    }
  }

  return wires.map((w) => {
    if (!w.path || w.path.length < 2) return { d: looseWire(w.a, w.b), pts: null };
    const p = corners(w.path.map((c) => ({ x: X(c), y: Y(c) })));
    // Крайні відрізки — точно по осі гнізда, а не по сітці
    const snap = (e, one, two) => {
      const k = Math.abs(e.nx) > 0.5 ? 'y' : 'x';
      if (Math.abs(one[k] - two[k]) < 1e-6) two[k] = e[k];
      one[k] = e[k];
    };
    const n = p.length;
    if (n === 2) {
      const k = Math.abs(w.a.nx) > 0.5 ? 'y' : 'x';
      if (p[0][k] === p[1][k] && Math.abs(w.a[k] - w.b[k]) > 0.02) return { d: looseWire(w.a, w.b), pts: [w.a, w.b] };
    }
    snap(w.a, p[0], p[1]);
    snap(w.b, p[n - 1], p[n - 2]);
    const pts = corners([{ x: w.a.x, y: w.a.y }, ...p, { x: w.b.x, y: w.b.y }]);
    return { d: rounded(pts), pts };
  });
}
