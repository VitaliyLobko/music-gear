// Вкладка «Навчання»: соло за боксами, ритм та імпровізація. Приклад видно на грифі й у табі та чути.
import { h, chips, scrollRow } from './ui.js';
import { t } from './i18n.js';
import { BOXES, BOX_GROUPS, STRINGS, RHYTHM, IMPROV, RULES, SOURCES, boxItems, boxNotes, boxShift, parse } from './lesson-data.js';
import { play, stop, playing, position, ping, midi } from './guitar-sound.js';

const KEY = 'music-gear:learn';
const NAMES = ['C', 'C#', 'D', 'E♭', 'E', 'F', 'F#', 'G', 'G#', 'A', 'B♭', 'B'];
const VAMP = { blues: ['Am7', 'Dm7', 'Am7', 'Am7'], metal: ['A5', 'F5', 'G5', 'A5'] };

const ui = { part: 'solo', box: 1, group: 'licks', key: 'Am', style: 'blues', item: {}, back: 'blues', backing: true, slow: false, click: false, gap: false, fingers: false, bpm: {} };
try { Object.assign(ui, JSON.parse(localStorage.getItem(KEY)) ?? {}); } catch { /* приватний режим — з початку */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(ui)); } catch { /* не збереглося — не біда */ } };

let root = null;
let frame = 0;

export function learnScreen() {
  if (!root) { root = h('div', { class: 'lr' }); paint(); }
  return root;
}

/** Пішли з вкладки — тиша і звичайний вигляд. */
export function leave() { stop(); if (full) setFull(false); }

// ---------- на весь екран: альбомна орієнтація ----------

let full = false;
const sideways = matchMedia('(orientation: landscape)');
const wide = matchMedia('(min-width: 1000px)');
export const isFull = () => full;
/** Ширина малюнка: в альбомній на весь екран — ширша, тож у рядок табу влазить більше нот. */
const drawWidth = () => ((full ? sideways.matches : wide.matches) ? 560 : 340);

/** Перемалювати під новий розмір; якщо грало — почати приклад знову. */
function repaint() {
  const on = playing();
  stop();
  paint();
  if (on) root.querySelector('.lr-play .btn').click();
}

async function setFull(on) {
  if (full === on) return;
  full = on;
  root.classList.toggle('lr-full', on);
  repaint();
  if (on) {
    try {
      await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
      await screen.orientation?.lock?.('landscape');
    } catch { /* браузер не дає повернути екран сам — людина поверне телефон */ }
  } else {
    try { screen.orientation?.unlock?.(); } catch { /* нема що відпускати */ }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
}
document.addEventListener('fullscreenchange', () => { if (full && !document.fullscreenElement) setFull(false); });
sideways.addEventListener('change', () => { if (full) repaint(); });
wide.addEventListener('change', () => { if (root) repaint(); });

// Комп'ютер: пробіл — слухати / стоп, стрілки — сусідній приклад
document.addEventListener('keydown', (e) => {
  if (!root?.isConnected || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('.sheet') || e.target.closest?.('input, textarea, select')) return;
  if (e.key === ' ') { e.preventDefault(); if (!e.repeat) root.querySelector('.lr-play .btn').click(); return; }
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  const list = items();
  const to = step && list[Math.max(0, list.findIndex((x) => x.id === ui.item[slot()])) + step];
  if (to) { e.preventDefault(); set({ item: { ...ui.item, [slot()]: to.id } }); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

const solo = () => ui.part === 'solo';
const curBox = () => BOXES.find((b) => b.n === ui.box) ?? BOXES[0];
const items = () => (solo() ? boxItems(curBox(), ui.group, ui.key) : (ui.part === 'rhythm' ? RHYTHM : IMPROV)[ui.style]);
const slot = () => (solo() ? `${ui.box}-${ui.group}` : `${ui.part}-${ui.style}`);

/** Новий вибір. Якщо звук ішов — одразу грає нове, щоб не тягнутись до «Слухати» щоразу. */
function set(change) {
  Object.assign(ui, change);
  keep();
  repaint();
}

/** Що грати далі: наступний приклад → наступна група → наступний бокс. */
function nextStep(list, item) {
  const after = list[list.indexOf(item) + 1];
  if (after) return [after.name, { item: { ...ui.item, [slot()]: after.id } }];
  if (!solo()) return null;
  const group = BOX_GROUPS[BOX_GROUPS.findIndex(([k]) => k === ui.group) + 1];
  if (group) return [t(group[1]), { group: group[0], item: { ...ui.item, [`${ui.box}-${group[0]}`]: undefined } }];
  const box = BOXES[BOXES.indexOf(curBox()) + 1];
  return box ? [t('Бокс {n}', { n: box.n }), { box: box.n, group: 'form' }] : null;
}

function segmented(options, value, onPick, cls = '') {
  const el = chips(options, value, onPick);
  el.classList.add('segmented');
  if (cls) el.classList.add(cls);
  return el;
}

function svg(w, height, body, label) {
  const el = h('div');
  el.innerHTML = `<svg viewBox="0 0 ${w} ${height}" role="img" aria-label="${label}">${body}</svg>`;
  return el.firstChild;
}

// ---------- карта грифа: п'ять боксів ----------

function neckMap() {
  const W = 340;
  const x = (f) => 6 + (f / 18) * (W - 12);
  const zones = BOXES.flatMap((b) => {
    const frets = b.frets.flat().map((f) => f + boxShift(b, ui.key));
    const lo = Math.min(...frets);
    const hi = Math.max(...frets);
    const spots = [[lo, hi]];
    if (lo >= 12) spots.push([lo - 12, hi - 12]);
    return spots.map(([a, z]) => ({ b, a, z }));
  });
  // Сусідні бокси перекриваються — лягають через один у два ряди
  zones.sort((p, q) => p.a - q.a);
  const body = zones.map(({ b, a, z }, i) => {
    const y = (i % 2) * 22;
    const on = b.n === ui.box ? ' on' : '';
    return `<g data-box="${b.n}"><rect class="lr-zone${on}" x="${x(a)}" y="${y + 1}" width="${x(z + 1) - x(a) - 2}" height="19" rx="6"/><text class="lr-zone-n${on}" x="${(x(a) + x(z + 1)) / 2}" y="${y + 15}">${b.n}</text></g>`;
  }).join('') + [0, 3, 5, 7, 9, 12, 15, 17].map((f) => `<text class="lr-svg-t" x="${(x(f) + x(f + 1)) / 2}" y="56">${f}</text>`).join('');
  const el = svg(W, 59, body, t('Бокси на грифі'));
  el.addEventListener('click', (e) => { const n = Number(e.target.closest('[data-box]')?.dataset.box); if (n) set({ box: n }); });
  return el;
}

// ---------- гриф ----------

function fretboard(item, cols) {
  const used = new Map();
  const add = (s, f, extra) => { const k = `${s}${f}`; if (!used.has(k)) used.set(k, { s, f, extra }); };
  if (solo()) {
    const b = curBox();
    const shape = boxNotes(b, boxShift(b, ui.key));
    const frets = cols.flatMap((c) => c.notes.map((n) => n.f));
    // Нижній бокс 5 (зв'язка 5→1) — та сама форма на октаву нижче
    const low = b.n === 5 && Math.max(...frets) < Math.min(...shape.map(([, f]) => f)) ? 12 : 0;
    shape.forEach(([s, f], i) => { add(s, f - low, false); used.get(`${s}${f - low}`).finger = b.fingers.flat()[i]; });
  }
  for (const c of cols) for (const n of c.notes) if (!n.dead) add(n.s, n.f, solo());
  const list = [...used.values()];
  const key = solo() && ui.group === 'form' ? spotsOf(item.note) : [];
  let lo = Math.min(...list.map((n) => n.f));
  let hi = Math.max(...list.map((n) => n.f));
  if (lo <= 2) lo = 0;
  while (hi - lo < 4) hi++;
  const open = lo === 0;
  const first = open ? 1 : lo;
  const W = drawWidth();
  const left = open ? 34 : 14;
  const step = (W - left - 8) / (hi - first + 1);
  const x = (f) => (f === 0 ? 20 : left + (f - first + 0.5) * step);
  const y = (s) => 11 + STRINGS.indexOf(s) * 18.5;
  const tonic = !solo() ? (item.chords[0][0] === 'D' ? 2 : item.chords[0][0] === 'E' ? 4 : 9) : ui.key === 'Em' ? 4 : 9;
  let body = '';
  for (let f = first; f <= hi; f++) if ([3, 5, 7, 9, 15, 17].includes(f)) body += `<circle class="lr-inlay" cx="${x(f)}" cy="${y('G') + 9.25}" r="4"/>`; else if (f === 12) body += `<circle class="lr-inlay" cx="${x(f)}" cy="${y('B') + 9.25}" r="4"/><circle class="lr-inlay" cx="${x(f)}" cy="${y('D') + 9.25}" r="4"/>`;
  for (let f = first; f <= hi + 1; f++) body += `<line class="${open && f === 1 ? 'lr-nut' : 'lr-fret'}" x1="${left + (f - first) * step}" x2="${left + (f - first) * step}" y1="11" y2="103.5"/>`;
  STRINGS.forEach((s, i) => { body += `<line class="lr-wire" x1="${left}" x2="${W - 8}" y1="${y(s)}" y2="${y(s)}" stroke-width="${1 + i * 0.35}"/>`; });
  for (const n of list) {
    const m = midi(n, item.drop);
    const label = ui.fingers && solo() ? (n.finger ?? '·') : NAMES[m % 12];
    body += `<g class="lr-dot${m % 12 === tonic ? ' root' : ''}${n.extra ? ' extra' : ''}${key.includes(`${n.s}${n.f}`) ? ' key' : ''}" data-n="${n.s}${n.f}" data-m="${m}"><circle cx="${x(n.f)}" cy="${y(n.s)}" r="${Math.min(9, step / 2 - 0.5)}"/><text x="${x(n.f)}" y="${y(n.s) + 4}">${label}</text></g>`;
  }
  for (let f = first; f <= hi; f++) body += `<text class="lr-svg-t" x="${x(f)}" y="123">${f}</text>`;
  const el = svg(W, 126, body, t('Ноти на грифі'));
  el.addEventListener('click', (e) => { const m = e.target.closest('[data-m]')?.dataset.m; if (m && !playing()) ping(Number(m)); });
  return el;
}

// ---------- табулатура ----------

/** Напрямок удару: alt — через один, down — лише вниз, g8/g16 — за місцем у долі (на долю завжди вниз). */
function stroke(st, t, n) {
  if (st === 'down') return '↓';
  if (st === 'alt') return n % 2 ? '↑' : '↓';
  return Math.round((t % 1) * (st === 'g8' ? 2 : 4)) % 2 ? '↑' : '↓';
}

function tabRows(item, cols) {
  const W = drawWidth();
  const weight = (c) => (c.notes.length ? Math.max(1, ...c.notes.map((n) => 1 + (n.bend ? 0.8 : 0) + (n.vib ? 0.45 : 0))) : 0.7);
  // Рядок рветься лише на цілій долі: так видно, де яка доля
  const groups = [];
  cols.forEach((c, i) => {
    const whole = Math.abs(c.t - Math.round(c.t)) < 1e-6;
    if (whole || !groups.length) groups.push([]);
    groups[groups.length - 1].push(i);
  });
  const rows = [];
  let size = Infinity;
  for (const g of groups) {
    const w = g.reduce((sum, i) => sum + weight(cols[i]), 0);
    if (size + w > (W - 32) / 24.4) { rows.push([]); size = 0; }
    rows[rows.length - 1].push(...g);
    size += w;
  }
  const low = item.drop ? 'D' : 'E';
  let picks = 0;
  return rows.map((row) => {
    const strokes = item.st && row.some((i) => cols[i].notes.length);
    const pm = row.some((i) => cols[i].notes.some((n) => n.pm));
    const top = strokes || pm ? 22 : 9;
    const y = (s) => top + STRINGS.indexOf(s) * 13.5;
    const total = row.reduce((sum, i) => sum + weight(cols[i]), 0);
    const step = Math.min(38, (W - 32) / total);
    const end = 26 + total * step + 4;
    let body = STRINGS.map((s) => `<line class="lr-wire" x1="18" x2="${end}" y1="${y(s)}" y2="${y(s)}"/><text class="lr-svg-t" x="8" y="${y(s) + 4}">${s === 'E' ? low : s}</text>`).join('');
    let x = 26;
    for (const i of row) {
      const c = cols[i];
      const w = weight(c) * step;
      const cx = x + step * 0.5;
      if (i && Math.abs(c.t / 4 - Math.round(c.t / 4)) < 1e-6) body += `<line class="bar" x1="${x - 1}" x2="${x - 1}" y1="${y('e')}" y2="${y('E')}"/>`;
      const picked = c.notes.some((n) => !n.tech);
      if (strokes && picked) body += `<text class="lr-svg-t" x="${cx}" y="11">${stroke(item.st, c.t, picks)}</text>`;
      if (picked) picks++;
      for (const n of c.notes) {
        const text = n.dead ? '×' : `${n.f}`;
        const bw = Math.min(step - 1, text.length * 8 + 3);
        let extra = '';
        if (n.tech) extra += `<text class="tech" x="${x - 0.5}" y="${y(n.s) - 3}">${n.tech === 's' ? '/' : n.tech}</text>`;
        const tail = `${n.bend ? `${n.pre ? '⇑' : '↗'}${n.bend}` : ''}${n.vib ? '~' : ''}`;
        if (tail) extra += `<text class="tech" x="${cx + bw / 2 + 1}" y="${y(n.s) + 4}" style="text-anchor:start">${tail}</text>`;
        const cover = tail ? tail.length * 7 + 2 : 0;
        body += `<g class="n" data-i="${i}"><rect x="${cx - bw / 2}" y="${y(n.s) - 6.5}" width="${bw + cover}" height="13" rx="3"/><text x="${cx}" y="${y(n.s) + 4.5}">${text}</text>${extra}</g>`;
      }
      if (pm && c.notes.some((n) => n.pm)) body += `<text class="lr-svg-t" x="${cx}" y="${y('E') + 15}">·</text>`;
      x += w;
    }
    if (pm) body += `<text class="lr-svg-t" x="8" y="${y('E') + 17}">PM</text>`;
    return svg(W, y('E') + (pm ? 20 : 9), body, t('Табулатура'));
  });
}

// ---------- підказка з плашками ----------

const SPOT = /\{([EADGBe]?)(\d+)(?:→(\d+))?\}/g;
/** Точки грифа з підказки: ключ «B10» — для обведення на грифі у «Формі». */
const spotsOf = (note) => [...note.matchAll(SPOT)].filter((m) => m[1]).map((m) => `${m[1]}${m[2]}`);

/** Текст підказки; {G7→9} — плашка «струна · лад ↗ бенд»: дотик грає ноту й показує її на грифі. */
function noteText(text, neck, drop) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(SPOT)) {
    out.push(text.slice(at, m.index));
    at = m.index + m[0].length;
    const [, s, f, to] = m;
    const inside = [s ? h('i', {}, s) : null, f, to ? h('em', {}, s ? '↗' : '→') : null, to];
    if (!s) { out.push(h('span', { class: 'lr-spot' }, inside)); continue; }
    const label = to ? t('Струна {s}, лад {f}, бенд до {to}', { s, f, to }) : t('Струна {s}, лад {f}', { s, f });
    out.push(h('button', { type: 'button', class: 'lr-spot', 'aria-label': label, title: label, onclick: () => {
      if (playing()) return;
      const m0 = midi({ s, f: Number(f) }, drop);
      ping(m0, to ? m0 + Number(to) - Number(f) : m0);
      const dot = neck.querySelector(`[data-n="${s}${f}"]`);
      dot?.classList.add('hit');
      setTimeout(() => dot?.classList.remove('hit'), 1100);
    } }, inside));
  }
  out.push(text.slice(at));
  return out;
}

// ---------- екран ----------

function paint() {
  cancelAnimationFrame(frame);
  const list = items();
  const item = list.find((x) => x.id === ui.item[slot()]) ?? list[0];
  const cols = parse(item.seq, item.d);
  const bpmKey = `${slot()}-${item.id}`;
  const bpm = ui.bpm[bpmKey] ?? item.bpm;
  const feel = solo() ? (ui.back === 'none' ? null : ui.back) : ui.backing ? ui.style : null;
  const tone = item.tone ?? (ui.part === 'rhythm' ? 'metal' : !solo() && ui.style === 'blues' ? 'crunch' : 'lead');

  const btn = h('button', { type: 'button', class: 'btn primary', onclick: toggle }, t('▶ Слухати'));
  const bpmText = h('b', {}, String(Math.round(bpm * (ui.slow ? 0.5 : 1))));
  const again = () => { if (playing()) { stop(); toggle(); } };
  const changeBpm = (d) => {
    const next = Math.min(220, Math.max(40, (ui.bpm[bpmKey] ?? item.bpm) + d));
    ui.bpm = { ...ui.bpm, [bpmKey]: next };
    keep();
    bpmText.textContent = String(Math.round(next * (ui.slow ? 0.5 : 1)));
    again();
  };
  const option = (name, label) => {
    const el = h('button', { type: 'button', 'aria-pressed': String(ui[name]), onclick: () => {
      ui[name] = !ui[name];
      keep();
      if (name === 'fingers' || name === 'backing') { const on = playing(); paint(); if (on) root.querySelector('.lr-play .btn').click(); return; }
      el.setAttribute('aria-pressed', String(ui[name]));
      changeBpm(0);
    } }, label);
    return el;
  };

  const neck = fretboard(item, cols);
  const rows = tabRows(item, cols);
  const tab = h('div', { class: 'lr-tab', style: `--row:${Math.max(...rows.map((r) => r.viewBox.baseVal.height / r.viewBox.baseVal.width))}` }, rows);
  const bars = item.form ? item.chords.map((c) => h('span', {}, c)) : [];

  function toggle() {
    if (playing()) { stop(); return; }
    const now = (ui.bpm[bpmKey] ?? item.bpm) * (ui.slow ? 0.5 : 1);
    play({ cols, bpm: now, tone, drop: item.drop, ring: item.ring, feel, chords: solo() ? VAMP[ui.back] : item.chords, shift: solo() && ui.key === 'Em' ? -5 : 0,
      pad: ui.part !== 'rhythm', click: ui.click, gap: ui.gap }, () => { cancelAnimationFrame(frame); light(-1); btn.textContent = t('▶ Слухати'); });
    btn.textContent = t('■ Стоп');
    follow();
  }

  let lit = -1;
  let shown = rows[0];
  function light(i) {
    if (i === lit) return;
    lit = i;
    root.querySelectorAll('.hit').forEach((e) => e.classList.remove('hit'));
    if (i < 0) { bars.forEach((e) => e.classList.remove('on')); return; }
    for (const n of cols[i].notes) neck.querySelector(`[data-n="${n.s}${n.f}"]`)?.classList.add('hit');
    for (const r of rows) {
      const marks = r.querySelectorAll(`[data-i="${i}"]`);
      marks.forEach((e) => e.classList.add('hit'));
      // Довгий приклад не влазить на екран — рядок, що грає, під'їжджає сам
      if (marks.length && r !== shown) { shown = r; tab.scrollBy({ top: r.getBoundingClientRect().top - tab.getBoundingClientRect().top, behavior: 'smooth' }); }
    }
    bars.forEach((e, k) => e.classList.toggle('on', k === Math.floor(cols[i].t / 4 + 1e-6)));
  }

  function follow() {
    const p = position();
    if (!p) return;
    const label = p.count ? String(p.count) : p.yours ? t('■ Тепер ви') : t('■ Стоп');
    if (btn.textContent !== label) btn.textContent = label;
    if (!p.count) {
      let i = -1;
      if (!p.yours) for (let k = 0; k < cols.length && p.warp(cols[k].t) <= p.beat + 1e-6; k++) i = k;
      light(i);
    }
    frame = requestAnimationFrame(follow);
  }

  const itemRow = list.length > 1 ? chips(list.map((x) => [x.id, x.name]), item.id, (id) => set({ item: { ...ui.item, [slot()]: id } })) : null;
  if (itemRow) {
    itemRow.classList.add('lr-items');
    list.forEach((x, i) => { const sub = x.sub ?? x.bar; if (sub) itemRow.children[i].append(h('small', {}, sub)); });
    scrollRow(itemRow);
  }
  const b = curBox();
  const next = nextStep(list, item);
  root.replaceChildren(...[h('div', { class: 'lr-pick' },
    segmented([['solo', t('Соло')], ['rhythm', t('Ритм')], ['improv', t('Імпровізація')]], ui.part, (part) => set({ part })),
    solo() ? h('div', { class: 'lr-map' },
      h('div', { class: 'lr-head' }, h('div', {}, h('b', {}, t('Бокс {n}', { n: b.n })), h('span', { class: 'muted small' }, ` · ${t(b.week)}`)),
        segmented([['Am', 'Am'], ['Em', 'Em']], ui.key, (key) => set({ key }))),
      neckMap()) : segmented([['blues', t('Блюз')], ['metal', t('Метал')]], ui.style, (style) => set({ style })),
    solo() ? segmented(BOX_GROUPS.map(([k, n]) => [k, t(n)]), ui.group, (group) => set({ group }), 'lr-groups') : null,
    itemRow),
    h('div', { class: 'lr-card' },
      tab,
      h('div', { class: 'lr-play' }, btn,
        h('div', { class: 'lr-bpm' },
          h('button', { type: 'button', 'aria-label': t('Повільніше'), onclick: () => changeBpm(-5) }, '−'),
          h('div', {}, bpmText, h('small', {}, item.goal ? t('ціль {n}', { n: item.goal }) : 'bpm')),
          h('button', { type: 'button', 'aria-label': t('Швидше'), onclick: () => changeBpm(5) }, '+'))),
      neck,
      h('div', { class: 'lr-opts' },
        option('slow', t('Темп ×½')), option('gap', t('Моя черга')), option('click', t('Клік')),
        solo() ? option('fingers', t('Пальці')) : option('backing', t('Супровід')),
        h('button', { type: 'button', class: 'lr-full-on', onclick: () => setFull(true) }, t('⤢ На весь екран'))),
      h('button', { type: 'button', class: 'btn lr-full-off', 'aria-label': t('Звичайний вигляд'), onclick: () => setFull(false) }, '✕'),
      bars.length ? h('div', { class: 'lr-form' }, bars) : null,
      h('p', { class: 'lr-note' }, noteText(t(item.note), neck, item.drop)),
      item.steps ? h('ol', { class: 'lr-list' }, item.steps.map((s) => h('li', {}, t(s)))) : null,
      solo() ? h('div', { class: 'lr-head', style: 'margin:10px 0 0' }, h('span', { class: 'muted small' }, t('Грає разом')),
        segmented([['none', t('Нічого')], ['blues', t('Блюз')], ['metal', t('Метал')]], ui.back, (back) => set({ back }))) : null,
      next ? h('button', { type: 'button', class: 'btn lr-next', 'aria-label': t('Далі: {name}', { name: next[0] }), onclick: () => { set(next[1]); window.scrollTo(0, 0); } }, h('span', {}, t('Далі: {name}', { name: next[0] })), ' →') : null),
    ui.part === 'improv' ? h('ul', { class: 'lr-list' }, RULES[ui.style].map((r) => h('li', {}, t(r)))) : null,
    solo() ? null : h('details', { class: 'lr-src' }, h('summary', {}, t('Звідки матеріал')),
      SOURCES[ui.part].map(([name, url]) => h('a', { href: url, target: '_blank', rel: 'noopener' }, name))),
  ].filter(Boolean));
}
