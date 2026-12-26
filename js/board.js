// Педалборд: вид згори, педалі тягаються пальцем, патч-кабелі за порядком сигналу, петля ефектів, живлення.
// Дані — на записі педалборда: rig = [{ id, x, y, rot, loop }] (порядок масиву = порядок сигналу), loopHost, boardSize.
import { h, sheet, toast, fmt, vibrate, form, fieldError, icon, selectPicker } from './ui.js';
import { t } from './i18n.js';
import { OUT_VOLTS, powerPlan } from './power.js';
import { knobRow } from './presets.js';
import { looseWire, routeWires } from './board-wires.js';
import { around, connect } from './board-link.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

export const DEFAULT_SIZE = [50, 30];
const sizeOf = (board) => (Array.isArray(board.boardSize) && board.boardSize[0] > 0 ? board.boardSize : DEFAULT_SIZE);

// Звичний порядок на борді: тюнер, вау, компресор, фуз, перегруз, буст/EQ, преамп, модуляція, дилей, реверб, лупер
const CAT_ORDER = ['tunerpedal', 'wah', 'comp', 'fuzz', 'drive', 'boost', 'pitch', 'pedal', 'multi', 'mod', 'delay', 'reverb', 'looper'];

/** Габарит педалі в см: ширина × довжина (футсвіч до гравця). Приблизно — щоб на схемі міні була меншою за вау. */
export function footprint(g) {
  // Записаний розмір корпусу (з характеристик виробника) — точніший за прикидку
  if (Array.isArray(g.size) && g.size[0] > 0 && g.size[1] > 0) return g.size;
  const name = `${g.brand ?? ''} ${g.model ?? ''} ${g.name ?? ''}`;
  if (/mooer/i.test(name) || (/\bmini\b/i.test(name) && !/big muff/i.test(name))) return [4.2, 9.4];
  if (/\bboss\b/i.test(name)) return [7.3, 12.9];
  if (/\bmxr\b/i.test(name)) return [6.2, 11.1];
  const byCat = { wah: [10.2, 25.4], multi: [22.7, 14.3], looper: [7.3, 12.9] };
  return byCat[g.cat] ?? [7.2, 12.2];
}

// Гнізда в координатах педалі без повороту (0..w × 0..l): вхід справа, вихід зліва, SEND/RETURN — на торці
const JACKS = { in: [1, 0.28, 1, 0], out: [0, 0.28, -1, 0], send: [0.36, 0, 0, -1], ret: [0.64, 0, 0, -1] };

function jackPoint(r, g, jack) {
  const [w, l] = footprint(g);
  const [fx, fy, nx, ny] = JACKS[jack];
  const a = (r.rot ?? 0) * Math.PI / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const px = fx * w - w / 2;
  const py = fy * l - l / 2;
  return { x: r.x + px * c - py * s, y: r.y + px * s + py * c, nx: nx * c - ny * s, ny: nx * s + ny * c };
}

/** Габарит на дошці з урахуванням повороту: [ширина, висота]. */
function boxOf(r, g) {
  const [w, l] = footprint(g);
  return (r.rot ?? 0) % 180 ? [l, w] : [w, l];
}

/**
 * Кабелі за порядком сигналу: гітара → педалі → підсилювач; педалі з позначкою «петля» — між SEND і RETURN педалі-господаря.
 * Без господаря позначка «петля» не діє — педаль іде в основний ланцюжок. Відключені (off) стоять на дошці без кабелів.
 */
export function signalLinks(all, hostId) {
  const rig = all.filter((r) => !r.off);
  const host = rig.some((r) => r.id === hostId) && rig.some((r) => r.loop && r.id !== hostId) ? hostId : null;
  const loop = host ? rig.filter((r) => r.loop && r.id !== host) : [];
  const main = rig.filter((r) => !loop.includes(r));
  const links = [];
  let prev = ['IN'];
  for (const r of main) {
    links.push({ a: prev, b: [r.id, 'in'] });
    if (r.id === host) {
      let p = [r.id, 'send'];
      for (const l of loop) { links.push({ a: p, b: [l.id, 'in'], loop: true }); p = [l.id, 'out']; }
      links.push({ a: p, b: [r.id, 'ret'], loop: true });
    }
    prev = [r.id, 'out'];
  }
  links.push({ a: prev, b: ['AMP'] });
  return { links, host, main, loop };
}

/** Сума струму з відомих педалей; без даних — окремо; що не 9 В і що їсть багато — прапорцями. */
export function powerOf(items, num) {
  const known = items.filter((g) => num(g.mA) > 0);
  return {
    total: known.reduce((sum, g) => sum + num(g.mA), 0),
    known: known.length,
    unknown: items.filter((g) => !(num(g.mA) > 0)),
    odd: items.filter((g) => num(g.volts) > 0 && num(g.volts) !== 9),
    hungry: items.filter((g) => num(g.mA) >= 500),
  };
}

/**
 * Малює дошку: педалі, кабелі, гнізда гітари й підсилювача. interactive — тягати й вибирати.
 * Повертає { el, redraw(rig), pedalEl(id) }.
 */
function boardView(board, api, { interactive = false, onTap = null, onWire = null, onMove = null, onDrop = null } = {}) {
  const [W, H] = sizeOf(board);
  let rig = board.rig ?? [];
  const stage = h('div', { class: `pb-stage${interactive ? ' live' : ''}`, style: `aspect-ratio:${W} / ${H};--ar:${W / H}` });
  const under = svg('svg', { class: 'pb-cables', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' });
  const over = svg('svg', { class: 'pb-plugs', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' });
  const pedals = h('div', { class: 'pb-pedals' });
  const ends = [h('span', { class: 'pb-end in', title: t('Гітара') }, icon('guitar')), h('span', { class: 'pb-end amp', title: t('Підсилювач') }, icon('amp'))];
  stage.append(under, pedals, over, ...ends);
  // 1 см дошки в пікселях — для товщини рейок, підписів і перерахунку пальця в см
  const unit = () => stage.clientWidth / W;
  new ResizeObserver(() => stage.style.setProperty('--u', `${unit()}px`)).observe(stage);
  const els = new Map();
  const IN = { x: W + 0.2, y: H * 0.3, nx: -1, ny: 0 };
  const AMP = { x: -0.2, y: H * 0.3, nx: 1, ny: 0 };
  ends[0].style.cssText = `left:${(IN.x / W) * 100}%;top:${(IN.y / H) * 100}%`;
  ends[1].style.cssText = `left:${(AMP.x / W) * 100}%;top:${(AMP.y / H) * 100}%`;

  const point = ([id, jack]) => {
    if (id === 'IN') return IN;
    if (id === 'AMP') return AMP;
    const r = rig.find((x) => x.id === id);
    const g = api.findGear(id);
    return r && g ? jackPoint(r, g, jack) : null;
  };
  const place = (el, r, g) => {
    const [w, l] = footprint(g);
    el.style.left = `${((r.x - w / 2) / W) * 100}%`;
    el.style.top = `${((r.y - l / 2) / H) * 100}%`;
    el.style.width = `${(w / W) * 100}%`;
    el.style.height = `${(l / H) * 100}%`;
    el.style.transform = `rotate(${r.rot ?? 0}deg)`;
  };
  let routed = { key: '', wires: [] };
  let selected = null;
  /** Кабелі в обхід корпусів. dragging — id педалі, яку тягнуть: її кабелі йдуть вільною дугою, решта лежить, як лежала. */
  const cables = (dragging = null) => {
    const links = signalLinks(rig, board.loopHost).links
      .map((l) => ({ ...l, from: l.a[0], to: l.b[0], a0: l.a, b0: l.b, a: point(l.a), b: point(l.b) })).filter((l) => l.a && l.b);
    if (!dragging) {
      const boxes = rig.map((r) => { const [w, l] = boxOf(r, api.findGear(r.id)); return { x0: r.x - w / 2, y0: r.y - l / 2, x1: r.x + w / 2, y1: r.y + l / 2 }; });
      const key = JSON.stringify([boxes, links]);
      if (key !== routed.key) routed = { key, wires: routeWires({ W, H, boxes, links }) };
    }
    under.replaceChildren();
    over.replaceChildren();
    links.forEach((link, i) => {
      const loose = dragging && (link.from === dragging || link.to === dragging);
      const d = loose || !routed.wires[i] ? looseWire(link.a, link.b) : routed.wires[i].d;
      const cls = link.loop ? 'loop' : 'main';
      const wire = svg('g', { class: 'pb-link' });
      wire.dataset.from = link.from;
      wire.dataset.to = link.to;
      wire.dataset.wire = `${link.a0.join('.')}>${link.b0.join('.')}`;
      wire.append(svg('path', { d, class: `pb-wire-edge ${cls}` }), svg('path', { d, class: `pb-wire ${cls}` }),
        svg('path', { d, class: `pb-sig ${cls}` }));
      if (onWire) {
        // Широка невидима смуга: по тонкому кабелю пальцем не влучити
        const hit = svg('path', { d, class: 'pb-wire-hit' });
        hit.addEventListener('click', () => onWire({ key: wire.dataset.wire, a: link.a0, b: link.b0, loop: Boolean(link.loop) }));
        wire.append(hit);
      }
      under.append(wire);
      for (const e of [link.a, link.b]) {
        over.append(svg('line', { x1: e.x, y1: e.y, x2: e.x + e.nx * 1.1, y2: e.y + e.ny * 1.1, class: 'pb-plug' }));
      }
    });
    highlight();
  };
  /** Вибраний кабель або кабелі вибраної педалі — яскраві й зверху, решта приглушена. */
  const highlight = () => {
    const match = (el) => Boolean(selected) && (el.dataset.wire === selected || el.dataset.from === selected || el.dataset.to === selected);
    const on = [...under.children].some(match);
    under.classList.toggle('has-sel', on);
    for (const el of [...under.children]) {
      const hot = match(el);
      el.classList.toggle('hot', hot);
      if (hot) under.append(el);
    }
    return on;
  };
  const redraw = (next = rig) => {
    rig = next.filter((r) => api.findGear(r.id));
    const seen = new Set();
    for (const r of rig) {
      const g = api.findGear(r.id);
      seen.add(r.id);
      let el = els.get(r.id);
      if (!el) {
        // Вид згори (вирізка з фото справжньої дошки) — для схеми; ні — фото з картки
        const photo = g.topThumb || api.findPhoto(g.photoId)?.thumb;
        el = h(interactive ? 'button' : 'div', { type: interactive ? 'button' : null, class: 'pb-pedal', dataset: { id: r.id }, 'aria-label': api.gearTitle(g) },
          photo ? h('img', { src: photo, alt: '', draggable: 'false' }) : h('span', { class: 'pb-blank' }, (g.brand ?? '?').slice(0, 3)),
          h('i', { class: 'pb-led' }), h('span', { class: 'pb-name' }, short(g, api)));
        if (interactive) drag(el, r.id);
        els.set(r.id, el);
        pedals.append(el);
      }
      place(el, r, g);
      el.classList.toggle('unplugged', Boolean(r.off));
      el.classList.toggle('in-loop', Boolean(r.loop) && !r.off && board.loopHost && r.id !== board.loopHost);
      el.classList.toggle('host', r.id === board.loopHost);
    }
    for (const [id, el] of els) if (!seen.has(id)) { el.remove(); els.delete(id); }
    cables();
  };

  // Палець тягне педаль; рух менше 6 px — дотик (вибір), два дотики поспіль — поворот
  let lastTap = { id: null, at: 0 };
  function drag(el, id) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      const r = rig.find((x) => x.id === id);
      if (!r) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const u = unit();
      const start = { px: e.clientX, py: e.clientY, x: r.x, y: r.y };
      let moved = false;
      let frame = 0;
      el.classList.add('dragging');
      const move = (ev) => {
        const dx = ev.clientX - start.px;
        const dy = ev.clientY - start.py;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true;
        r.x = Math.min(W, Math.max(0, start.x + dx / u));
        r.y = Math.min(H, Math.max(0, start.y + dy / u));
        place(el, r, api.findGear(id));
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => { cables(id); onMove?.(rig); });
      };
      const up = () => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        el.classList.remove('dragging');
        // Кинута педаль — поверх сусідів: інакше наступний дотик дістанеться тій, на яку її поклали
        if (moved) { cancelAnimationFrame(frame); cables(); el.parentElement?.append(el); onDrop?.(rig, id); return; }
        const now = Date.now();
        const double = lastTap.id === id && now - lastTap.at < 320;
        lastTap = { id, at: now };
        onTap?.(id, double);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  }

  redraw(rig);
  return { el: stage, redraw, size: [W, H], els, setBoard: (b) => { board = b; }, select: (id) => { selected = id; return highlight(); } };
}

/** Вільне місце для нової педалі: рядами згори, справа наліво (сигнал іде від гітари справа); не влізла — пробуємо боком. */
function freeSpot(rig, g, size, api, { rotate = true } = {}) {
  const boxes = rig.map((r) => { const [bw, bh] = boxOf(r, api.findGear(r.id)); return [r.x - bw / 2, r.y - bh / 2, r.x + bw / 2, r.y + bh / 2]; });
  let best = null;
  for (const rot of rotate ? [0, 90] : [0]) {
    const s = spotFor(boxes, boxOf({ rot }, g), size);
    // Вище — краще; на одній висоті — правіше (ближче до гітари). Поворот — лише якщо дає вищу точку
    if (s && (!best || s.y < best.y - 0.01 || (Math.abs(s.y - best.y) <= 0.01 && s.x > best.x + 0.01))) best = { ...s, rot };
  }
  return best;
}

// Проміжки: збоку — під штекери патч-кабелів, спереду-ззаду — менше
const GAP_X = 0.5;
const GAP_Y = 0.25;

/** Найвища, а тоді найправіша точка для корпусу w × l: кандидати — край дошки й краї вже поставлених педалей. */
function spotFor(boxes, [w, l], [W, H]) {
  const xs = [W - w / 2 - GAP_Y, ...boxes.flatMap((b) => [b[0] - GAP_X - w / 2, b[2] + GAP_X + w / 2])];
  const ys = [l / 2 + GAP_Y, ...boxes.map((b) => b[3] + GAP_Y + l / 2)];
  const fits = (x, y) => x - w / 2 >= GAP_Y - 1e-6 && x + w / 2 <= W - GAP_Y + 1e-6 && y + l / 2 <= H - GAP_Y + 1e-6
    && boxes.every((b) => x + w / 2 + GAP_X <= b[0] + 1e-6 || x - w / 2 - GAP_X >= b[2] - 1e-6 || y + l / 2 + GAP_Y <= b[1] + 1e-6 || y - l / 2 - GAP_Y >= b[3] - 1e-6);
  let best = null;
  for (const y of ys) {
    for (const x of xs) {
      if (fits(x, y) && (!best || y < best.y - 0.01 || (Math.abs(y - best.y) <= 0.01 && x > best.x))) best = { x, y };
    }
  }
  return best ? { x: +best.x.toFixed(2), y: +best.y.toFixed(2) } : null;
}

/**
 * Щільна розкладка: кілька порядків (більші спершу, довші, ширші, звичний порядок звуку) — береться той, де влізло
 * найбільше, далі — де менше педалей боком, далі — де зайнята смуга коротша.
 */
function pack(rig, items, size, api) {
  const dims = (g) => footprint(g);
  const orders = [
    (a, b) => dims(b)[0] * dims(b)[1] - dims(a)[0] * dims(a)[1],
    (a, b) => dims(b)[1] - dims(a)[1],
    (a, b) => dims(b)[0] - dims(a)[0],
    null,
  ];
  let best = null;
  const consider = (placed, left) => {
    const turned = placed.filter((r) => (r.rot ?? 0) % 180).length;
    const depth = Math.max(0, ...placed.map((r) => r.y + boxOf(r, api.findGear(r.id))[1] / 2));
    const score = [left.length, turned, depth];
    if (!best || score[0] < best.score[0] || (score[0] === best.score[0] && (score[1] < best.score[1] || (score[1] === best.score[1] && score[2] < best.score[2] - 0.01)))) best = { placed, left, score };
  };
  // Рядами, як на справжній дошці: довші — у задній ряд, кожен ряд справа наліво
  if (!rig.length) {
    const placed = [];
    const left = [];
    let y0 = GAP_Y;
    let rowL = 0;
    let x = size[0] - GAP_Y;
    for (const g of [...items].sort((a, b) => dims(b)[1] - dims(a)[1])) {
      const [w, l] = dims(g);
      if (x - w < GAP_Y - 1e-6) { y0 += rowL + GAP_Y; rowL = 0; x = size[0] - GAP_Y; }
      if (x - w < GAP_Y - 1e-6 || y0 + l > size[1] - GAP_Y + 1e-6) { left.push(g); continue; }
      placed.push({ id: g.id, x: +(x - w / 2).toFixed(2), y: +(y0 + l / 2).toFixed(2), rot: 0 });
      x -= w + 2 * GAP_X;
      rowL = Math.max(rowL, l);
    }
    consider(placed, left);
  }
  for (const cmp of orders) {
    const placed = [...rig];
    let left = [];
    for (const g of cmp ? [...items].sort(cmp) : items) {
      const spot = freeSpot(placed, g, size, api, { rotate: false });
      if (spot) placed.push({ id: g.id, ...spot }); else left.push(g);
    }
    // Боком ставимо лише тих, кому прямо місця не знайшлось
    left = left.filter((g) => {
      const spot = freeSpot(placed, g, size, api);
      if (spot) placed.push({ id: g.id, ...spot });
      return !spot;
    });
    consider(placed, left);
  }
  return best;
}

/** Педалі, що налізають на сусідку чи вилазять за край дошки: Set id. */
function clashes(rig, [W, H], api) {
  const e = 0.2;
  const boxes = rig.map((r) => { const [w, l] = boxOf(r, api.findGear(r.id)); return { id: r.id, x0: r.x - w / 2, x1: r.x + w / 2, y0: r.y - l / 2, y1: r.y + l / 2 }; });
  const bad = new Set();
  for (const a of boxes) {
    if (a.x0 < -e || a.y0 < -e || a.x1 > W + e || a.y1 > H + e) bad.add(a.id);
    for (const b of boxes) if (a !== b && a.x0 < b.x1 - e && b.x0 < a.x1 - e && a.y0 < b.y1 - e && b.y0 < a.y1 - e) bad.add(a.id);
  }
  return bad;
}

/** Коротка назва для чипа й підпису: без дужок, до 16 знаків. */
const short = (g, api) => {
  const name = (g.model || api.gearTitle(g)).replace(/\s*\([^)]*\)/g, '').trim();
  return name.length > 16 ? `${name.slice(0, 15)}…` : name;
};

/** Мініатюра схеми для картки педалборда: та сама дошка без дотиків; тап — відкрити схему. */
export function boardPreview(board, api, onOpen) {
  const view = boardView(board, api);
  return h('button', { type: 'button', class: 'pb-preview', 'aria-label': t('Відкрити схему педалборда'), onclick: onOpen }, view.el,
    (board.rig ?? []).length ? null : h('span', { class: 'pb-empty-note' }, t('Розкладіть педалі на схемі')));
}

/**
 * Екран схеми (вкладка «Педалборд»): що дає схема, дошка, підсумок, порядок сигналу, живлення, лоток.
 * → { el, sync() } — sync перечитує дошку після збереження, не перебудовуючи екран; false — змінився розмір, треба новий екран.
 * rebuild — після «Розмір дошки» на самому екрані.
 */
export function boardScreen(boardId, api, { rebuild = null } = {}) {
  let board = api.findGear(boardId);
  let rig = (board.rig ?? []).filter((r) => api.findGear(r.id)).map((r) => ({ ...r }));
  let selected = null;
  let pick = null; // ведуть кабель: { from, to } — один кінець уже є; ask — що робити з педалями між ними
  let wire = null; // вибраний кабель: { key, a, b, loop }: кінці — [id, гніздо]
  let leftOut = 0;
  const persist = async (patch = {}) => {
    board = { ...api.findGear(boardId), rig: rig.map(({ id, x, y, rot, loop, off }) => ({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: rot ?? 0, ...(loop ? { loop: true } : {}), ...(off ? { off: true } : {}) })), ...patch };
    view.setBoard(board);
    await api.save({ gear: { put: [board] } });
  };
  const view = boardView(board, api, {
    interactive: true,
    onTap: (id, double) => {
      if (pick) { pickEnd(id); return; }
      if (double) { rotate(id); return; }
      selected = selected === id ? null : id;
      paint();
    },
    onWire: (w) => {
      pick = null;
      const same = wire?.key === w.key && !selected;
      selected = null;
      wire = same ? null : w;
      paint();
    },
    onDrop: () => persist(),
  });
  const stageWrap = h('div', { class: 'pb-stage-wrap' }, view.el);
  const strip = h('div', { class: 'pb-chain', role: 'list', 'aria-label': t('Порядок сигналу') });
  const selBar = h('div', { class: 'pb-sel' });
  const intro = h('div', { class: 'pb-intro' });
  const summary = h('div', { class: 'pb-summary' });
  const offRow = h('div', { class: 'pb-offs' });
  const chainCount = h('span', { class: 'pb-card-meta' });
  const chainHead = h('div', { class: 'pb-card-head pb-chain-head' }, h('h3', {}, icon('chain'), t('Порядок звуку')), chainCount,
    h('button', { type: 'button', class: 'pb-link-btn', onclick: () => byLayout() }, t('Як стоять')));
  const chainCard = h('section', { class: 'pb-card pb-order' }, chainHead, strip, h('p', { class: 'pb-card-hint' }, t('Тягніть назву, щоб переставити')));

  // Звук на всю дошку: ШІ каже, які педалі ввімкнути й як поставити ручки. Звуки живуть на записі дошки: sounds = [{ id, name, pedals: { id: { on, knobs, tip } }, note, source }]
  let sound = null;
  let soundBusy = false;
  const soundBox = h('section', { class: 'pb-card pb-snd' });
  const soundInput = h('input', { type: 'text', class: 'pb-snd-input', maxlength: 120, enterkeyhint: 'go', placeholder: t('Стиль чи пісня: блюз, AC/DC — Back in Black…'), 'aria-label': t('Звук на всю дошку') });
  const soundBtn = h('button', { type: 'button', class: 'btn mini with-ico pb-snd-go', onclick: () => pickSound() }, icon('spark'), h('span', {}, t('Підібрати')));
  soundInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); pickSound(); } });
  const sounds = () => board.sounds ?? [];
  const curSound = () => sounds().find((s) => s.id === sound) ?? null;
  const ordered = () => {
    const signal = signalLinks(rig, board.loopHost);
    return { signal, list: signal.main.flatMap((r) => (r.id === signal.host ? [r, ...signal.loop] : [r])) };
  };
  async function pickSound() {
    const style = soundInput.value.trim();
    if (!style) { soundInput.focus(); return; }
    if (soundBusy) return;
    const list = ordered().list.map((r) => api.findGear(r.id)).filter(Boolean);
    soundBusy = true;
    paint();
    try {
      // Педалі нумеруються в порядку сигналу: бот відповідає номерами, назви ручок — лише відомі застосунку
      const res = await api.boardSound(style, list.map((g, i) => ({ n: i + 1, title: api.gearTitle(g), cat: api.catName(g), knobs: api.knobsOf(g) })));
      const pedals = {};
      for (const p of Array.isArray(res?.pedals) ? res.pedals : []) {
        const g = list[p.n - 1];
        if (g) pedals[g.id] = { on: Boolean(p.on), ...(p.knobs?.length ? { knobs: p.knobs } : {}), ...(p.tip ? { tip: p.tip } : {}) };
      }
      if (!Object.keys(pedals).length) throw new Error('ai');
      const s = { id: api.uid(), name: style.slice(0, 40), pedals, note: res.answer ?? '', source: res.source ?? null, created: Date.now() };
      sound = s.id;
      soundInput.value = '';
      await persist({ sounds: [...sounds(), s].slice(-12) });
    } catch (e) {
      if (e.message !== 'no-bot-ui') toast(api.soundError(e.message));
    } finally {
      soundBusy = false;
      paint();
    }
  }
  const removeSound = async (id) => {
    const before = sounds();
    sound = null;
    await persist({ sounds: before.filter((s) => s.id !== id) });
    toast(t('Звук прибрано'), { action: t('Повернути'), onAction: () => { sound = id; persist({ sounds: before }); } });
  };
  const toggleInSound = (id, pedalId) => {
    const next = sounds().map((s) => (s.id !== id ? s : { ...s, pedals: { ...s.pedals, [pedalId]: { ...s.pedals[pedalId], on: !s.pedals[pedalId]?.on } } }));
    persist({ sounds: next });
  };
  const sndClass = (cur, id) => (!cur ? '' : !cur.pedals[id] ? 'snd-none' : cur.pedals[id].on ? 'snd-on' : 'snd-off');
  const soundInfo = (s) => {
    const ids = rig.filter((r) => !r.off).map((r) => r.id);
    const on = ids.filter((id) => s.pedals[id]?.on).length;
    const miss = ids.filter((id) => !s.pedals[id]).map((id) => short(api.findGear(id), api));
    return h('div', { class: 'pb-snd-info' },
      h('p', { class: 'small' }, h('b', {}, t('Увімкнено {n} з {m}', { n: on, m: ids.length })), ' · ', t('дотик до педалі — її ручки'),
        api.aiName(s.source) ? h('span', { class: 'muted' }, ` · ${api.aiName(s.source)}`) : null),
      miss.length ? h('p', { class: 'small muted' }, t('Не підібрано: {list}', { list: miss.join(', ') })) : null,
      s.note ? h('p', { class: 'pb-snd-note small' }, s.note) : null,
      h('div', { class: 'pb-sel-acts' }, h('button', { type: 'button', class: 'btn mini quiet danger', onclick: () => removeSound(s.id) }, t('Прибрати звук'))));
  };
  const soundPedal = (s, g) => {
    const st = s.pedals[g.id];
    return h('div', { class: 'pb-snd-ped' },
      h('span', { class: 'small' }, t('У звуці «{name}»:', { name: s.name }), ' ', h('b', {}, !st ? t('не підібрано') : st.on ? t('увімкнена') : t('вимкнена'))),
      st?.on && st.knobs?.length ? knobRow(st.knobs, 26) : null,
      st?.tip ? h('span', { class: 'muted small' }, st.tip) : null,
      h('button', { type: 'button', class: 'btn mini', onclick: () => toggleInSound(s.id, g.id) }, st?.on ? t('Вимкнути в цьому звуці') : t('Увімкнути в цьому звуці')));
  };
  const power = h('section', { class: 'pb-card pb-power' });
  const tray = h('section', { class: 'pb-card pb-tray' });

  const rotate = (id) => {
    const r = rig.find((x) => x.id === id);
    r.rot = ((r.rot ?? 0) + 90) % 360;
    vibrate();
    view.redraw(rig);
    persist();
  };
  const add = (g) => {
    const spot = freeSpot(rig, g, view.size, api, { rotate: false }) ?? freeSpot(rig, g, view.size, api);
    if (!spot) toast(t('Вільного місця немає — поклав посередині, посуньте або збільште дошку'));
    rig.push({ id: g.id, ...(spot ?? { x: view.size[0] / 2, y: view.size[1] / 2, rot: 0 }) });
    leftOut = Math.max(0, leftOut - 1);
    selected = g.id;
    persist();
    paint();
  };
  const remove = (id) => {
    rig = rig.filter((r) => r.id !== id);
    selected = null;
    persist(board.loopHost === id ? { loopHost: null } : {});
    paint();
  };
  const toggleLoop = (id) => {
    if (!board.loopHost) { toast(t('Спершу виберіть педаль із SEND/RETURN і натисніть «Петля через неї»')); return; }
    const r = rig.find((x) => x.id === id);
    r.loop = !r.loop;
    persist();
    paint();
  };
  const endName = (end) => ({ IN: t('Гітара'), AMP: t('Підсилювач'), SEND: `${hostName()} (SEND)`, RET: `${hostName()} (RETURN)` })[end] ?? short(api.findGear(end), api);
  const hostName = () => { const g = api.findGear(board.loopHost); return g ? short(g, api) : ''; };
  /** Новий порядок кабелів; назад — одним дотиком. */
  const rewire = (next, text) => {
    const was = rig.map((r) => ({ ...r }));
    rig = next.map((r) => ({ ...r }));
    vibrate();
    persist();
    paint();
    toast(text, { action: t('Скасувати'), onAction: () => { rig = was; pick = null; persist(); paint(); } });
  };
  /** Вийняти педаль з ланцюга: її сусіди з'єднуються напряму. */
  const unplug = (id) => {
    const [a, b] = around(rig, board.loopHost, id);
    rewire(rig.map((r) => (r.id === id ? { ...r, off: true } : r)), id === board.loopHost ? t('Петля йшла через цю педаль, тож педалі петлі тепер в основному ланцюжку')
      : t('Тепер {a} → {b}', { a: endName(a), b: endName(b) }));
  };
  const startPick = (ends) => { pick = ends; wire = null; selected = [ends.from, ends.to].find((x) => rig.some((r) => r.id === x)) ?? null; paint(); };
  /** Другий кінець кабелю показано — дотиком до педалі, назви чи кнопки. */
  const pickEnd = (end) => {
    const { from = end, to = end } = pick;
    // З петлі назад у господаря — це RETURN, а від кабелю SEND — у саму петлю
    const res = connect(rig, board.loopHost, from, to);
    if (res.why) {
      if (res.why !== 'same') toast(t({ loose: 'Обидві без кабелів. Спершу підключіть одну до гітари, підсилювача або педалі в ланцюжку', host: 'Ця педаль — господар петлі: оберіть SEND чи RETURN' }[res.why] ?? 'Так не з’єднати'));
      return;
    }
    if (res.between) { pick = { from, to, ask: res }; paint(); return; }
    finish(res.rig, from, to);
  };
  const finish = (next, from, to) => {
    const fresh = pick.fresh;
    // Щойно підключеній педалі можна одразу показати й вихід
    pick = fresh && pick.to === fresh ? { from: fresh, next: true } : null;
    selected = [fresh, to, from].find((x) => rig.some((r) => r.id === x)) ?? null;
    wire = null;
    rewire(next, t('Кабель: {a} → {b}', { a: endName(from), b: endName(to) }));
  };
  /** Вставити педаль у вибраний кабель: вона стає в порядку звуку між його кінцями. */
  const plugInto = (id, { a, b, loop }) => {
    const r = rig.find((x) => x.id === id);
    const rest = rig.filter((x) => x !== r);
    const at = b[1] === 'in' ? rest.findIndex((x) => x.id === b[0]) : a[1] === 'out' ? rest.findIndex((x) => x.id === a[0]) + 1 : rest.length;
    rest.splice(at, 0, r);
    rig = rest;
    r.off = false;
    r.loop = loop;
    selected = id;
    vibrate();
    persist();
    paint();
  };
  const setHost = async (id) => {
    await persist({ loopHost: board.loopHost === id ? null : id });
    if (board.loopHost) toast(t('Тепер позначте педалі «У петлю» — вони стануть між SEND і RETURN'));
    paint();
  };
  /** Як на дошці: сигнал іде справа наліво — порядок за x, окремо для основного ланцюжка й петлі. */
  const byLayout = () => {
    rig.sort((a, b) => b.x - a.x || a.y - b.y);
    persist();
    paint();
    toast(t('Порядок — як стоять на дошці: справа наліво'));
  };
  const byCat = (a, b) => (CAT_ORDER.indexOf(a.cat) + 99) % 99 - (CAT_ORDER.indexOf(b.cat) + 99) % 99;
  /** Нові педалі — у вільні місця; порядок звуку для них — звичний (тюнер, вау, компресор… реверб). */
  const place = (keep, items) => {
    const { placed, left } = pack(keep, items, view.size, api);
    const fresh = placed.slice(keep.length).sort((a, b) => byCat(api.findGear(a.id), api.findGear(b.id)));
    rig = [...keep, ...fresh];
    leftOut = left.length;
  };
  const autoLayout = () => {
    place(rig, api.pedals().filter((g) => !rig.some((r) => r.id === g.id)).sort(byCat));
    afterLayout();
  };
  /** Переукласти все щільно з нуля, з можливістю скасувати. */
  const repackAll = () => {
    const back = rig.map((r) => ({ ...r }));
    const order = rig.map((r) => r.id);
    const items = [...rig.map((r) => api.findGear(r.id)), ...api.pedals().filter((g) => !rig.some((r) => r.id === g.id)).sort(byCat)];
    place([], items);
    // Ті, що вже були на дошці, лишаються в своєму порядку звуку
    rig.sort((a, b) => ((order.indexOf(a.id) + 999) % 999) - ((order.indexOf(b.id) + 999) % 999));
    afterLayout();
    toast(t('Педалі переукладено щільно'), { action: t('Скасувати'), onAction: () => { rig = back; leftOut = 0; persist(); paint(); } });
  };
  const afterLayout = () => {
    persist();
    paint();
    // Кнопка могла бути внизу, під лотком — показуємо, що вийшло
    if (stageWrap.getBoundingClientRect().top < 0) stageWrap.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  const chainChip = (r, signal) => {
    const g = api.findGear(r.id);
    const pic = g.topThumb || api.findPhoto(g.photoId)?.thumb;
    const chip = h('button', {
      type: 'button', class: `pb-chip${signal.loop.includes(r) ? ' loop' : ''}${r.id === signal.host ? ' host' : ''}${r.id === selected ? ' on' : ''} ${sndClass(curSound(), r.id)}`,
      role: 'listitem', dataset: { id: r.id },
      onclick: () => { if (pick) { pickEnd(r.id); return; } selected = selected === r.id ? null : r.id; paint(); },
    }, pic ? h('img', { src: pic, alt: '', draggable: 'false' }) : null, h('span', {}, short(g, api)));
    chip.addEventListener('pointerdown', (e) => chipDrag(chip, e));
    return chip;
  };
  // Ланцюжок перетягується: чип за пальцем, сусід міняється місцями, щойно палець переходить його середину
  const chipDrag = (chip, e) => {
    if (e.pointerType === 'mouse' && e.button) return;
    const start = { x: e.clientX, y: e.clientY };
    let active = false;
    const move = (ev) => {
      if (!active) {
        if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 8) return;
        active = true;
        chip.classList.add('dragging');
      }
      ev.preventDefault();
      const other = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.pb-chip');
      if (!other || other === chip || other.parentElement !== strip) return;
      const r = other.getBoundingClientRect();
      if (ev.clientX < r.left + r.width / 2) other.before(chip); else other.after(chip);
    };
    const up = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      if (!active) return;
      chip.classList.remove('dragging');
      // Відключені лишаються на своїх місцях у порядку, переставляються лише підключені
      const order = [...strip.querySelectorAll('.pb-chip')].map((x) => rig.find((r) => r.id === x.dataset.id));
      rig = rig.map((r) => (r.off ? r : order.shift()));
      // Дотик після перетягування — не вибір
      chip.addEventListener('click', (ev) => ev.stopImmediatePropagation(), { once: true, capture: true });
      persist();
      paint();
    };
    document.addEventListener('pointermove', move, { passive: false });
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
  };

  /** Кінець кабелю словами: гітара, підсилювач або педаль із гніздом SEND/RETURN. */
  const wireEnd = ([id, jack]) => {
    if (id === 'IN') return t('Гітара');
    if (id === 'AMP') return t('Підсилювач');
    const g = api.findGear(id);
    return `${g ? short(g, api) : '?'}${{ send: ' (SEND)', ret: ' (RETURN)' }[jack] ?? ''}`;
  };
  // replaceChildren пише null як текст «null» — порожні місця прибираємо
  const fill = (el, items) => el.replaceChildren(...items.filter(Boolean));
  /** Рядок під дошкою, поки ведуть кабель. */
  const pickBar = () => {
    const btn = (label, onclick, cls = '') => h('button', { type: 'button', class: `btn mini ${cls}`, onclick }, label);
    const cancel = btn(pick.next ? t('Готово') : t('Скасувати'), () => { pick = null; paint(); }, 'quiet');
    if (pick.ask) {
      const { between, skip, move } = pick.ask;
      const { from, to } = pick;
      const moved = to === 'AMP' || to === 'RET' ? from : to;
      return [h('b', { class: 'pb-sel-name' }, `${endName(from)} → ${endName(to)}`),
        h('span', { class: 'muted small' }, t('Між ними зараз: {list}. Що з ними?', { list: between.map(endName).join(', ') })),
        h('div', { class: 'pb-sel-acts' }, skip ? btn(t('Лишити без кабелів'), () => finish(skip, from, to), 'on') : null,
          move ? btn(t('Лишити в ланцюжку, а «{name}» переставити', { name: endName(moved) }), () => finish(move, from, to)) : null, cancel)];
    }
    const id = pick.from ?? pick.to;
    const quick = pick.fresh && pick.to ? around(rig, board.loopHost, id) : null;
    const loopHere = rig.some((r) => r.loop && !r.off) && board.loopHost;
    return [h('b', { class: 'pb-sel-name' }, pick.from ? `${endName(id)} → …` : `… → ${endName(id)}`),
      h('span', { class: 'muted small' }, pick.next ? t('Далі сигнал іде в «{name}». Інакше — торкніться педалі, куди вести', { name: endName(around(rig, board.loopHost, id)[1]) })
        : pick.from ? t('Куди вести кабель? Торкніться педалі на дошці') : t('Звідки вести кабель? Торкніться педалі на дошці')),
      h('div', { class: 'pb-sel-acts' },
        quick ? btn(t('Де була: {a} → {b}', { a: endName(quick[0]), b: endName(quick[1]) }), () => { const back = rig.map((r) => (r.id === id ? { ...r, off: false } : r)); pick = null; rewire(back, t('Знову в ланцюжку')); }, 'on') : null,
        btn([icon(pick.from ? 'amp' : 'guitar'), endName(pick.from ? 'AMP' : 'IN')], () => pickEnd(pick.from ? 'AMP' : 'IN')),
        loopHere && id !== board.loopHost ? btn(endName(pick.from ? 'RET' : 'SEND'), () => pickEnd(pick.from ? 'RET' : 'SEND')) : null, cancel)];
  };
  function paint() {
    if (pick && [pick.from, pick.to].some((x) => x && !/^(IN|AMP|SEND|RET)$/.test(x) && !rig.some((r) => r.id === x))) pick = null;
    view.el.classList.toggle('picking', Boolean(pick) && !pick.ask);
    view.setBoard(board);
    view.redraw(rig);
    if (selected) wire = null;
    // Порядок змінився — такого кабелю вже може не бути
    if (!view.select(selected ?? wire?.key ?? null)) wire = null;
    const cur = curSound();
    view.el.classList.toggle('has-snd', Boolean(cur));
    for (const [id, el] of view.els) {
      el.classList.toggle('on', id === selected);
      for (const c of ['snd-on', 'snd-off', 'snd-none']) el.classList.toggle(c, sndClass(cur, id) === c);
    }
    // Ланцюжок у порядку сигналу: петля — одразу після господаря
    const { signal, list: chain } = ordered();
    strip.replaceChildren(h('span', { class: 'pb-chip-end' }, icon('guitar'), t('Гітара')), ...chain.map((r) => chainChip(r, signal)), h('span', { class: 'pb-chip-end out' }, icon('amp'), t('Підсилювач')));
    chainCount.textContent = [t('{n} на дошці', { n: rig.length }), signal.loop.length ? t('у петлі: {n}', { n: signal.loop.length }) : null].filter(Boolean).join(' · ');
    const unplugged = rig.filter((x) => x.off);
    if (unplugged.length) strip.append(offRow);
    offRow.replaceChildren(h('span', { class: 'muted small' }, t('Без кабелів:')), ...unplugged.map((x) => h('button', {
      type: 'button', class: `pb-off${x.id === selected ? ' on' : ''}`, onclick: () => { if (pick) { pickEnd(x.id); return; } selected = selected === x.id ? null : x.id; paint(); },
    }, short(api.findGear(x.id), api))));

    soundBox.hidden = !rig.length;
    soundBtn.disabled = soundBusy;
    soundBtn.lastChild.textContent = soundBusy ? t('Підбираю…') : t('Підібрати');
    fill(soundBox, rig.length ? [
      h('div', { class: 'pb-card-head' }, h('h3', {}, icon('knobs'), t('Звук на всю дошку')), h('span', { class: 'pb-card-meta' }, t('ШІ поставить ручки'))),
      h('div', { class: 'pb-snd-row' }, soundInput, soundBtn),
      sounds().length ? h('div', { class: 'pb-snd-list' }, sounds().map((s) => h('button', {
        type: 'button', class: `pb-snd-chip${s.id === sound ? ' on' : ''}`, 'aria-pressed': String(s.id === sound),
        onclick: () => { sound = sound === s.id ? null : s.id; paint(); },
      }, s.name))) : null,
      cur ? soundInfo(cur) : null,
    ] : []);

    const sel = selected && api.findGear(selected);
    const r = sel && rig.find((x) => x.id === selected);
    const wireKey = ([id, jack]) => ({ send: 'SEND', ret: 'RET' })[jack] ?? id;
    fill(selBar, (pick ? pickBar() : wire ? [
      h('b', { class: 'pb-sel-name' }, wireEnd(wire.a), ' → ', wireEnd(wire.b)),
      h('div', { class: 'pb-sel-acts' },
        h('button', { type: 'button', class: 'btn mini', onclick: () => startPick({ from: wireKey(wire.a) }) }, icon('jackout'), t('Вести в інше місце')),
        h('button', { type: 'button', class: 'btn mini', onclick: () => startPick({ to: wireKey(wire.b) }) }, icon('jackin'), t('Вести з іншого місця'))),
      h('span', { class: 'muted small' }, t('Або вставити між ними педаль:')),
      h('div', { class: 'pb-sel-acts' }, rig.filter((x) => x.id !== wire.a[0] && x.id !== wire.b[0] && !(wire.loop && x.id === board.loopHost)).sort((x, y) => Boolean(y.off) - Boolean(x.off))
        .map((x) => h('button', { type: 'button', class: `btn mini${x.off ? ' on' : ''}`, onclick: () => plugInto(x.id, wire) }, x.off ? icon('plug') : null, short(api.findGear(x.id), api)))),
    ] : sel ? [
      h('div', { class: 'pb-sel-top' }, h('b', { class: 'pb-sel-name' }, api.gearTitle(sel)), h('button', { type: 'button', class: 'pb-sel-x', 'aria-label': t('Зняти вибір'), onclick: () => { selected = null; paint(); } }, '✕')),
      cur ? soundPedal(cur, sel) : api.presets?.(sel) ?? null,
      h('div', { class: 'pb-sel-acts pb-sel-cables' },
        h('button', { type: 'button', class: `btn mini${r.off ? ' on' : ''}`, onclick: () => (r.off ? startPick({ to: sel.id, fresh: sel.id }) : unplug(sel.id)) }, icon(r.off ? 'plug' : 'unplug'), r.off ? t('Підключити') : t('Відключити')),
        r.off ? null : h('button', { type: 'button', class: 'btn mini', onclick: () => startPick({ to: sel.id }) }, icon('jackin'), t('Вхід: звідки')),
        r.off ? null : h('button', { type: 'button', class: 'btn mini', onclick: () => startPick({ from: sel.id }) }, icon('jackout'), t('Вихід: куди'))),
      h('div', { class: 'pb-sel-acts pb-sel-more' },
        h('button', { type: 'button', class: 'btn mini', onclick: () => rotate(sel.id) }, icon('rotate'), t('Повернути')),
        r.off ? null : board.loopHost !== sel.id ? h('button', { type: 'button', class: `btn mini${r.loop ? ' on' : ''}`, onclick: () => toggleLoop(sel.id) }, icon('loop'), r.loop ? t('З петлі') : t('У петлю')) : null,
        r.off ? null : h('button', { type: 'button', class: 'btn mini', onclick: () => setHost(sel.id) }, icon('host'), board.loopHost === sel.id ? t('Без петлі') : t('Петля через неї')),
        h('button', { type: 'button', class: 'btn mini', onclick: () => api.gearDetail(sel.id) }, icon('note'), t('Картка')),
        h('button', { type: 'button', class: 'btn mini quiet danger', onclick: () => remove(sel.id) }, icon('delete'), t('Прибрати'))),
    ] : rig.length ? [h('span', { class: 'muted small' }, t('Тягніть педалі пальцем. Дотик до педалі або кабелю — що з ними зробити, подвійний — поворот.'))] : []));

    const rest = api.pedals().filter((g) => !rig.some((x) => x.id === g.id));
    // Порожня дошка: що це дає і одна головна кнопка замість смугастого прямокутника
    intro.hidden = rig.length > 0;
    fill(intro, (rig.length ? [] : [
      h('b', {}, t('Ваша дошка, як згори')),
      h('ul', {},
        h('li', {}, t('чи влазять усі педалі на дошку {w} × {l} см', { w: fmt.num(view.size[0]), l: fmt.num(view.size[1]) })),
        h('li', {}, t('порядок звуку від гітари до підсилювача — його бачить «Порадник» і «Під стиль»')),
        h('li', {}, t('скільки треба патч-кабелів і чи вистачить блока живлення'))),
      rest.length ? h('button', { type: 'button', class: 'btn primary', onclick: autoLayout }, t('Розкласти педалі ({n})', { n: rest.length }))
        : h('p', { class: 'muted small' }, t('Педалей у «Техніці» ще немає — додайте їх, і вони з’являться тут')),
      rest.length ? h('p', { class: 'muted small' }, t('Потім посуньте їх пальцем так, як стоять на справжній дошці')) : null,
    ]));

    const items = rig.map((x) => api.findGear(x.id));
    const p = powerOf(items, api.num);
    const psu = api.psus()[0];
    const psuMa = api.num(psu?.mA);
    const over = psuMa > 0 && p.total > psuMa;

    // Підсумок: чотири відповіді, заради яких схема
    summary.hidden = !rig.length;
    if (rig.length) {
      const bad = clashes(rig, view.size, api);
      const area = items.reduce((s, g) => { const [w, l] = footprint(g); return s + w * l; }, 0);
      const pct = Math.round((area / (view.size[0] * view.size[1])) * 100);
      const patch = signal.links.filter((l) => l.a[0] !== 'IN' && l.b[0] !== 'AMP').length;
      const tile = (label, value, sub, cls = '') => h('div', { class: `pb-tile${cls ? ` ${cls}` : ''}` }, h('span', { class: 'pb-tile-l' }, label), h('b', {}, value), sub ? h('span', { class: 'pb-tile-s' }, sub) : null);
      summary.replaceChildren(
        tile(t('Місце'), bad.size ? t('Налазять: {n}', { n: bad.size }) : leftOut ? t('Не влізли: {n}', { n: leftOut }) : t('Влазить ✓'),
          t('зайнято {p}%', { p: pct }), bad.size || leftOut ? 'warn' : 'ok'),
        tile(t('Патч-кабелі'), fmt.num(patch), t('і 2 довгі')),
        tile(t('Живлення'), psuMa > 0 ? `${fmt.num(p.total)} / ${fmt.num(psuMa)} ${t('мА')}` : `${fmt.num(p.total)} ${t('мА')}`,
          over ? t('блока не вистачає') : p.unknown.length ? t('без даних: {n}', { n: p.unknown.length }) : psuMa > 0 ? t('вистачає ✓') : t('струм блока не записано'),
          over ? 'warn' : p.unknown.length || !(psuMa > 0) ? '' : 'ok'));
    }
    chainHead.hidden = !rig.length;
    strip.hidden = !rig.length;
    chainCard.hidden = !rig.length;
    selBar.hidden = !selBar.childElementCount;
    selBar.classList.toggle('active', Boolean(pick || wire || sel));
    tools.querySelectorAll('.pb-when-rig').forEach((b) => { b.hidden = !rig.length; });

    // Струм, якого бракує, — тут же, полем: сума й «вистачає» перераховуються самі
    const maRow = (g, isPsu) => {
      const input = h('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', placeholder: t('мА'), 'aria-label': t('Струм, мА: {name}', { name: api.gearTitle(g) }) });
      input.addEventListener('change', async () => {
        const v = Math.round(api.num(input.value));
        if (!(v > 0)) return;
        await api.save({ gear: { put: [{ ...api.findGear(g.id), mA: v }] } });
      });
      return h('label', { class: 'pb-ma-row' }, h('span', {}, isPsu ? t('{name} — усього', { name: short(g, api) }) : short(g, api)), input);
    };
    const missing = [...(psu && !(psuMa > 0) ? [[psu, true]] : []), ...p.unknown.map((g) => [g, false])];
    power.hidden = !rig.length;
    fill(power, (rig.length ? [
      h('div', { class: `pb-card-head pb-power-head${over ? ' warn' : ''}` },
        h('h3', {}, icon('bolt'), t('Живлення')),
        h('span', { class: 'pb-card-meta' }, psuMa > 0 ? t('{a} з {b} мА блока', { a: fmt.num(p.total), b: fmt.num(psuMa) }) : psu ? t('{a} мА з відомих', { a: fmt.num(p.total) }) : t('блок живлення не записано в «Техніці»'))),
      psuMa > 0 ? h('div', { class: `pb-meter${over ? ' warn' : ''}`, 'aria-hidden': 'true' }, h('i', { style: `width:${Math.min(100, Math.round((p.total / psuMa) * 100))}%` })) : null,
      missing.length ? h('details', { class: 'pb-ma', open: missing.length <= 6 },
        h('summary', { class: 'small' }, t('Не записано струм: {n}', { n: missing.length })),
        h('p', { class: 'pb-card-hint' }, t('Є на наклейці педалі або в інструкції')),
        ...missing.map(([g, isPsu]) => maRow(g, isPsu))) : null,
      // Виходи блока записані — розводка «вихід → педалі»; ні — поле, щоб їх вписати
      ...(psu ? outsBlock(psu, items) : []),
      ...(psu?.outs?.length ? [] : [
        ...p.odd.map((g) => h('p', { class: 'small warn-text' }, t('{name} — {v} В, не 9 В: потрібен свій вихід', { name: g.model || api.gearTitle(g), v: fmt.num(g.volts) }))),
        ...p.hungry.map((g) => h('p', { class: 'small warn-text' }, t('{name} — {mA} мА: на окремий потужний вихід', { name: g.model || api.gearTitle(g), mA: fmt.num(g.mA) })))]),
    ] : []));

    fill(tray, (rest.length && rig.length ? [
      h('div', { class: 'pb-card-head pb-tray-head' }, h('h3', {}, icon('tray'), t('Не на дошці')), h('span', { class: 'pb-card-meta' }, fmt.num(rest.length)),
        h('button', { type: 'button', class: 'pb-link-btn', onclick: autoLayout }, t('Розкласти всі'))),
      leftOut ? h('p', { class: 'pb-left small warn-text' }, t('Не влізли на {w} × {l} см: {n}', { w: fmt.num(view.size[0]), l: fmt.num(view.size[1]), n: leftOut })) : null,
      leftOut ? h('div', { class: 'pb-sel-acts pb-left-acts' },
        h('button', { type: 'button', class: 'btn mini', onclick: repackAll }, icon('pack'), t('Укласти щільніше')),
        h('button', { type: 'button', class: 'btn mini', onclick: sizeSheet }, icon('ruler'), t('Більша дошка'))) : null,
      h('div', { class: 'pb-tray-row' }, rest.map((g) => {
        const thumb = g.topThumb || api.findPhoto(g.photoId)?.thumb;
        return h('button', { type: 'button', class: 'pb-tray-item', onclick: () => add(g), 'aria-label': t('На дошку: {name}', { name: api.gearTitle(g) }) },
          thumb ? h('img', { src: thumb, alt: '' }) : h('span', { class: 'pb-blank' }, (g.brand ?? '?').slice(0, 3)), h('span', {}, short(g, api)));
      })),
    ].filter(Boolean) : []));
  }

  // Виходи блока: розводка «вихід → педалі» або правка просто в панелі (без вікна)
  let outsEdit = false;
  function outsBlock(psu, items) {
    const outs = psu.outs ?? [];
    if (outsEdit || !outs.length) return [outsEditor(psu)];
    const plan = powerPlan(items, outs, api.num);
    // Модель без дужок («Tube Screamer Mini (TSMINI)» → «Tube Screamer Mini»), до 24 знаків — рядок виходу вміщається в один
    const clip = (x) => (x.length > 24 ? `${x.slice(0, 23).trim()}…` : x);
    const name = (g) => `${clip(String(g.model || api.gearTitle(g)).replace(/\s*\([^)]*\)/g, ''))}${api.num(g.mA) > 0 ? '' : ' ?'}`;
    // Вихід із перемикачем — напруга, на яку його поставити, кольором; пояснення — рядком під списком
    const volts = (s) => (s.volts.length > 1 && s.set ? h('b', {}, ` · ${fmt.num(s.set)} ${t('В')}`) : ` · ${s.volts.join('/')} ${t('В')}`);
    const switched = plan.slots.map((s, i) => [s, i + 1]).filter(([s]) => s.volts.length > 1 && s.set);
    const guessed = items.some((g) => !(api.num(g.mA) > 0));
    return [
      h('p', { class: 'pb-outs-head small' }, h('b', {}, t('Хто від якого виходу'))),
      h('ol', { class: 'pb-outs' }, plan.slots.map((s) => h('li', { class: s.load > s.mA ? 'warn' : '' },
        h('span', { class: 'pb-out-l' }, `${fmt.num(s.mA)} ${t('мА')}`, volts(s)),
        h('span', { class: 'pb-out-r' }, s.items.length ? s.items.map(name).join(', ') : h('span', { class: 'muted' }, t('вільний')),
          s.items.length > 1 ? h('small', { class: 'muted' }, ` — ${t('розгалужувачем, {a} з {b} мА', { a: fmt.num(s.load), b: fmt.num(s.mA) })}`) : null)))),
      switched.length ? h('p', { class: 'muted small' }, t('Перемикач напруги: {list}', { list: switched.map(([s, k]) => t('вихід {k} — {v} В', { k, v: fmt.num(s.set) })).join(', ') })) : null,
      plan.own.length ? h('p', { class: 'small warn-text' }, t('Свій адаптер: {list} — жоден вихід блока не тягне', { list: plan.own.map((g) => short(g, api)).join(', ') })) : null,
      plan.short.length ? h('p', { class: 'small warn-text' }, t('Не вистачило виходів: {list} — потрібен ще блок живлення', { list: plan.short.map((g) => short(g, api)).join(', ') })) : null,
      guessed ? h('p', { class: 'muted small' }, t('? — струм не записано, рахую як {n} мА', { n: 100 })) : null,
      h('p', { class: 'muted small' }, outs.map((o) => `${fmt.num(o.n)} × ${fmt.num(o.mA)} ${t('мА')} ${o.v || 9} ${t('В')}`).join(' · '), ' · ',
        h('button', { type: 'button', class: 'linkish', onclick: () => { outsEdit = true; paint(); } }, t('Змінити виходи'))),
    ].filter(Boolean);
  }
  function outsEditor(psu) {
    let rows = (psu.outs?.length ? psu.outs : [{ n: api.num(psu.outputs) || '', mA: '', v: '9' }]).map((x) => ({ ...x }));
    const el = h('div', { class: 'pb-outs-edit' });
    const read = () => { rows = [...el.querySelectorAll('.pb-outs-row')].map((r) => ({ n: r.querySelector('[name=n]').value, mA: r.querySelector('[name=mA]').value, v: r.querySelector('[name=v]').value })); };
    const draw = () => { el.replaceChildren(
      h('b', { class: 'pb-sub' }, t('Виходи блока')),
      h('p', { class: 'pb-card-hint' }, t('Впишіть з інструкції, і педалі розкладуться по виходах. Наприклад, 6 × 100 мА 9 В')),
      ...rows.map((r, i) => h('div', { class: 'pb-outs-row' },
        h('input', { name: 'n', type: 'number', inputmode: 'numeric', min: '1', step: '1', value: r.n ?? '', placeholder: t('скільки'), 'aria-label': t('Скільки таких виходів') }),
        h('span', {}, '×'),
        h('input', { name: 'mA', type: 'number', inputmode: 'numeric', min: '1', step: '1', value: r.mA ?? '', placeholder: t('мА'), 'aria-label': t('Струм виходу, мА') }),
        h('select', { name: 'v', 'aria-label': t('Напруга') }, OUT_VOLTS.map((v) => h('option', { value: v, selected: String(r.v || '9') === v }, `${v} ${t('В')}`))),
        rows.length > 1 ? h('button', { type: 'button', class: 'icon-btn mini', 'aria-label': t('Прибрати рядок'), onclick: () => { read(); rows.splice(i, 1); draw(); } }, '×') : null)),
      h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn mini', onclick: () => { read(); rows.push({ n: '', mA: '', v: '9' }); draw(); } }, t('+ Інші виходи')),
        psu.outs?.length ? h('button', { type: 'button', class: 'btn mini', onclick: () => { outsEdit = false; paint(); } }, t('Скасувати')) : null,
        h('button', { type: 'button', class: 'btn mini primary', onclick: async () => {
          read();
          const outs = rows.map((r) => ({ n: Math.round(api.num(r.n)), mA: Math.round(api.num(r.mA)), v: r.v || '9' })).filter((r) => r.n > 0 && r.mA > 0);
          if (!outs.length) { toast(t('Впишіть, скільки виходів і скільки мА кожен')); return; }
          outsEdit = false;
          await api.save({ gear: { put: [{ ...api.findGear(psu.id), outs, outputs: outs.reduce((s, o) => s + o.n, 0) }] } });
        } }, t('Розкласти'))));
      el.querySelectorAll('select').forEach((s) => selectPicker(s, t('Напруга'), { half: true }));
    };
    draw();
    return el;
  }

  const sizeSheet = () => {
    const [w, l] = view.size;
    const f = form([
      { name: 'w', label: t('Ширина, см'), type: 'number', value: w, required: true, half: true },
      { name: 'l', label: t('Глибина, см'), type: 'number', value: l, required: true, half: true },
    ]);
    const close = sheet(t('Розмір дошки'), f.el, {
      actions: [h('button', { type: 'button', class: 'btn', onclick: () => close() }, t('Скасувати')),
        h('button', { type: 'button', class: 'btn primary', onclick: async () => {
          const v = f.values();
          if (!(v.w >= 20 && v.w <= 200)) { fieldError(f.inputs.w, t('Від 20 до 200')); return; }
          if (!(v.l >= 10 && v.l <= 100)) { fieldError(f.inputs.l, t('Від 10 до 100')); return; }
          close();
          await persist({ boardSize: [v.w, v.l] });
          rebuild?.();
        } }, t('Зберегти'))],
    });
  };

  // На весь екран: уся сторінка в повноекранний режим і альбомна орієнтація (Android); схема — шаром поверх застосунку,
  // тож шторки й тости лишаються видимими. Не вийшло (iPhone, комп'ютер) — просто шар на все вікно.
  let full = false;
  const setFull = async (on) => {
    full = on;
    root.classList.toggle('pb-full', on);
    if (on) {
      try {
        await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
        await screen.orientation?.lock?.('landscape');
      } catch { /* без повного екрана чи повороту — шар у тій орієнтації, що є */ }
    } else {
      try { screen.orientation?.unlock?.(); } catch { /* нема що відпускати */ }
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
  };
  // «Назад» на телефоні виходить із повного екрана — разом із ним і з цього вигляду
  document.addEventListener('fullscreenchange', () => { if (full && !document.fullscreenElement) setFull(false); });
  const exitFull = h('button', { type: 'button', class: 'btn mini pb-full-exit', onclick: () => setFull(false) }, '✕ ', t('Звичайний вигляд'));
  const tools = h('div', { class: 'pb-tools' },
    h('button', { type: 'button', class: 'btn mini quiet', onclick: sizeSheet, 'aria-label': t('Розмір дошки') }, icon('ruler'), `${fmt.num(view.size[0])} × ${fmt.num(view.size[1])} ${t('см')}`),
    h('button', { type: 'button', class: 'btn mini quiet pb-when-rig', onclick: () => setFull(true) }, icon('expand'), t('На весь екран')));
  if (api.ask) chainCard.append(h('button', { type: 'button', class: 'btn mini with-ico pb-ask', onclick: () => api.ask(api.findGear(boardId)) }, icon('spark'), h('span', {}, t('Спитати ШІ про комутацію'))));
  const sync = () => {
    const b = api.findGear(boardId);
    if (!b) return false;
    // Розмір змінили у формі педалборда — сцену треба збудувати заново (це робить той, хто викликав)
    const [w, l] = sizeOf(b);
    if (w !== view.size[0] || l !== view.size[1]) return false;
    board = b;
    rig = (b.rig ?? []).filter((r) => api.findGear(r.id)).map((r) => ({ ...r }));
    if (selected && !rig.some((r) => r.id === selected)) selected = null;
    if (sound && !sounds().some((s) => s.id === sound)) sound = null;
    paint();
    return true;
  };
  paint();
  const root = h('div', { class: 'pb-sheet' }, exitFull, intro, stageWrap, tools, selBar, summary, chainCard, tray, soundBox, power);
  return { el: root, sync };
}

/** Схема окремим вікном (з картки педалборда, якщо вкладки замало). */
export function openBoard(boardId, api) {
  let close = null;
  const open = () => {
    const screen = boardScreen(boardId, api, { rebuild: () => { close(); open(); } });
    close = sheet(t('Схема педалборда'), screen.el, { full: true });
  };
  open();
}
