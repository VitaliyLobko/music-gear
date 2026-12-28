// Розбір запису: які ноти зіграно, чи вчасно, чи дотягнуто бенди. Чисті обчислення, без мікрофона й екрана.
import { tunedDown, voices } from './guitar-sound.js';

const HOP = 0.01;
const median = (a) => { const s = [...a].sort((p, q) => p - q); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : NaN; };
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

/** Розбирати можна лише одноголосне: акорди, глухі удари й власна імпровізація — тільки послухати. */
export const canJudge = (item, cols) => !item.you && !item.ring && cols.every((c) => c.notes.length <= 1 && !c.notes.some((n) => n.dead || n.pm));

/** Ноти, яких чекаємо: час удару й тривалість у секундах, висота в MIDI, номер колонки табу. */
export function expected(cols, drop, at) {
  return voices(cols, drop).flatMap((v) => v.segs.map((s, k) => ({
    i: cols.findIndex((c) => c.t === s.t), beat: s.t, t: at(s.t), dur: at(s.t + s.dur) - at(s.t),
    from: s.from, to: s.to, tech: k ? s.tech : '', bend: s.bend, grace: s.grace, vib: s.vib,
  }))).sort((a, b) => a.t - b.t);
}

/** Удвічі-втричі рідші відліки зі зрізом верху: для висоти струни досить 16 кГц. */
function thin(y, sr) {
  const by = Math.max(1, Math.round(sr / 16000));
  if (by === 1) return { x: y, r: sr };
  const half = 8 * by;
  const fir = Array.from({ length: 2 * half + 1 }, (_, i) => { const k = i - half; const a = Math.PI * k / by * 0.9; return (k ? Math.sin(a) / a : 1) * (0.5 + 0.5 * Math.cos(Math.PI * k / half)); });
  const sum = fir.reduce((a, b) => a + b);
  const x = new Float32Array(Math.floor(y.length / by));
  for (let i = 0; i < x.length; i++) {
    let s = 0;
    for (let k = 0; k < fir.length; k++) s += (y[i * by + k - half] || 0) * fir[k];
    x[i] = s / sum;
  }
  return { x, r: sr / by };
}

/** Висота (MIDI, NaN — не чути або не ясно) і гучність кожні 10 мс: нормована автокореляція, перший високий пік. */
function track(x, r, lo, hi) {
  const min = Math.max(4, Math.floor(r / hz(hi)));
  const max = Math.ceil(r / hz(lo));
  const W = Math.max(320, Math.ceil(max * 1.6));
  const n = Math.floor(x.length / r / HOP);
  const pitch = new Float32Array(n).fill(NaN);
  const loud = new Float32Array(n);
  const c = new Float32Array(max + 2);
  const corr = (from, lag) => { let s = 0; let e = 0; for (let i = 0; i < W; i++) { const p = x[from + i]; const q = x[from + i + lag]; s += p * q; e += p * p + q * q; } return e > 0 ? 2 * s / e : 0; };
  const top = (a, b, d) => { const k = a - 2 * b + d; return k < 0 ? (a - d) / (2 * k) : 0; };
  const begin = (f) => Math.round(f * HOP * r - (W + max) / 2);
  for (let f = 0; f < n; f++) {
    const s = Math.max(0, begin(f));
    let e = 0;
    for (let i = s; i < Math.min(x.length, s + W + max); i++) e += x[i] * x[i];
    loud[f] = Math.sqrt(e / (W + max));
  }
  const sorted = [...loud].sort((a, b) => a - b);
  // Шум кімнати — найтихіші кадри. Коли пауз нема, найтихіше — теж гра, тож поріг не вищий за п'яту частину гучного
  const top98 = sorted[Math.floor(n * 0.98)];
  const gate = Math.max(1e-4, top98 * 0.04, Math.min(sorted[Math.floor(n * 0.05)] * 2, top98 * 0.2));
  for (let f = 0; f < n; f++) {
    const s = begin(f);
    if (loud[f] < gate || s < 0 || s + W + max + 2 >= x.length) continue;
    let best = 0;
    for (let lag = min - 1; lag <= max + 1; lag++) { c[lag] = corr(s, lag); if (lag >= min && lag <= max && c[lag] > best) best = c[lag]; }
    if (best < 0.75) continue;
    let lag = min;
    while (lag <= max && !(c[lag] >= best * 0.93 && c[lag] >= c[lag - 1] && c[lag] >= c[lag + 1])) lag++;
    if (lag > max) continue;
    let period = lag + top(c[lag - 1], c[lag], c[lag + 1]);
    // Високі ноти: період — кілька відліків, тож міряємо кілька періодів одразу
    const many = Math.min(8, Math.floor(max / period));
    if (many > 1) { const m = Math.round(period * many); if (m < max) period = (m + top(c[m - 1], c[m], c[m + 1])) / many; }
    pitch[f] = 69 + 12 * Math.log2(r / period / 440);
  }
  return { pitch, loud, gate, n };
}

/** Різкість удару медіатора (0…1) кожні 4 мс: стрибок гучності верхніх частот. */
function attacks(x, r) {
  const hop = 0.004;
  const w = Math.round(0.016 * r);
  const n = Math.floor(x.length / r / hop);
  const e = new Float32Array(n);
  let peak = 0;
  for (let k = 0; k < n; k++) { const s = Math.round(k * hop * r); for (let i = s; i < Math.min(x.length, s + w); i++) { const d = x[i] - (x[i - 1] || 0); e[k] += d * d; } peak = Math.max(peak, e[k]); }
  const floor = peak * 1e-4 + 1e-12;
  const on = new Float32Array(n);
  for (let k = 4; k < n; k++) on[k] = Math.min(1, Math.max(0, 10 * Math.log10((e[k] + floor) / (Math.min(e[k - 4], e[k - 3]) + floor))) / 12);
  return { on, hop, w: 0.016 };
}

/** Затримка «динамік → мікрофон» за чотирма ударами відліку; null — удари не чути (навушники). */
export function clickDelay(y, sr, clicks) {
  const hop = Math.round(sr * 0.002);
  const from = Math.max(0, Math.floor((clicks[0] - 0.05) * sr));
  const n = Math.floor((clicks[3] + 0.6 - clicks[0] + 0.05) * sr / hop);
  const e = new Float32Array(n);
  for (let k = 0; k < n; k++) for (let i = from + k * hop; i < from + (k + 1) * hop; i++) { const d = (y[i] || 0) - (y[i - 1] || 0); e[k] += d * d; }
  const floor = [...e].sort((a, b) => a - b)[Math.floor(n * 0.3)] + 1e-10;
  const rise = (k) => (k < 6 || k + 2 >= n ? 0 : 10 * Math.log10((Math.max(e[k], e[k + 1], e[k + 2]) + floor) / (Math.max(e[k - 2], e[k - 3], e[k - 4], e[k - 5]) + floor)));
  let best = [0, 0];
  for (let lag = 0; lag <= 0.45; lag += 0.002) {
    const score = Math.min(...clicks.map((c) => { const k = Math.round(((c + lag) * sr - from) / hop); return Math.max(rise(k - 1), rise(k), rise(k + 1)); }));
    if (score > best[0] + 0.5) best = [score, lag];
  }
  return best[0] >= 10 ? best[1] + 0.002 : null;
}

/** Найдешевше вирівнювання: який кадр запису якій ноті належить. Ноту можна пропустити. */
function align(notes, tr, on, lag) {
  const last = notes[notes.length - 1];
  const N = Math.min(tr.n, Math.ceil((last.t + last.dur + lag + 0.3) / HOP));
  const M = notes.length + 1;
  const back = Array.from({ length: M }, () => new Uint8Array(N));
  const hit = Float32Array.from({ length: N }, (_, f) => { let m = 0; for (let k = Math.round((f * HOP - 0.008) / on.hop); k <= (f * HOP + 0.006) / on.hop; k++) m = Math.max(m, on.on[k] || 0); return m; });
  const fit = (i, f) => {
    const p = tr.pitch[f];
    if (!i) return Number.isNaN(p) ? 0 : 0.4;
    if (Number.isNaN(p)) return tr.loud[f] < tr.gate ? 0.15 : 0.3;
    const { from, to } = notes[i - 1];
    const lo = Math.min(from, to) - 0.45;
    const hi = Math.max(from, to) + 0.45;
    const off = (q) => Math.max(0, lo - q, q - hi);
    return Math.min(1, off(p), off(p - 12) + 0.25, off(p + 12) + 0.25);
  };
  const enter = (i, f) => Math.abs(f * HOP - notes[i - 1].t - lag) * 15 - (notes[i - 1].tech ? 0.5 : 4) * hit[f];
  let prev = new Float64Array(M).fill(Infinity);
  prev[0] = 0;
  for (let f = 0; f < N; f++) {
    const next = new Float64Array(M);
    for (let i = 0; i < M; i++) {
      let best = prev[i];
      let step = 0;
      if (i && f) { const c = enter(i, f); for (let j = 1; j <= Math.min(4, i); j++) { const v = prev[i - j] + c + (j - 1) * 3; if (v < best) { best = v; step = j; } } }
      next[i] = best + fit(i, f);
      back[i][f] = step;
    }
    prev = next;
  }
  let i = 0;
  for (let k = 1; k < M; k++) if (prev[k] + (M - 1 - k) * 3 < prev[i] + (M - 1 - i) * 3) i = k;
  const cost = prev[i] + (M - 1 - i) * 3;
  const span = notes.map(() => null);
  let end = N;
  for (let f = N - 1; f >= 0 && i; f--) if (back[i][f]) { span[i - 1] = [f, end]; end = f; i -= back[i][f]; }
  return { cost: cost / N, span };
}

/** Вібрато: розмах у центах, хвиль за секунду і нерівність хвиль у відсотках. */
function wobble(p) {
  if (p.length < 35) return null;
  const flat = p.map((v, k) => { const near = p.slice(Math.max(0, k - 16), k + 17); return v - near.reduce((a, b) => a + b) / near.length; }).slice(6, -6);
  const s = [...flat].sort((a, b) => a - b);
  const depth = Math.round((s[Math.floor(s.length * 0.92)] - s[Math.floor(s.length * 0.08)]) * 100);
  const ups = [];
  for (let k = 1; k < flat.length; k++) if (flat[k - 1] < 0 && flat[k] >= 0) ups.push(k - flat[k] / (flat[k] - flat[k - 1]));
  if (depth < 15 || ups.length < 3) return { depth, rate: 0, uneven: 0 };
  const waves = ups.slice(1).map((v, k) => v - ups[k]);
  const mean = waves.reduce((a, b) => a + b) / waves.length;
  return { depth, rate: 1 / (mean * HOP), uneven: Math.round(100 * Math.sqrt(waves.reduce((a, v) => a + (v - mean) ** 2, 0) / waves.length) / mean) };
}

/**
 * y — запис; at(доля) — секунди від першої долі; zero — де в записі перша доля; clicks — удари відліку в секундах запису;
 * until — скільки секунд прикладу записано. Повертає ноти з оцінкою й загальне: зсув, розкид, прискорення, стрій.
 */
export function judge({ y, sr, cols, drop, at, zero, clicks, until = Infinity }) {
  const notes = expected(cols, drop, at).filter((n) => n.t + n.dur * 0.5 < until).map((n) => ({ ...n, t: n.t + zero }));
  if (!notes.length) return { ok: false, why: 'short', notes: [] };
  const lag = clicks ? clickDelay(y, sr, clicks) : null;
  // Відлік у розбір не потрапляє: його удари схожі на ноти
  const skip = Math.max(0, Math.floor((zero + (lag ?? 0) - 0.12) * sr));
  const shift = skip / sr;
  for (const n of notes) n.t -= shift;
  const { x, r } = thin(y.subarray(skip), sr);
  const all = notes.flatMap((n) => [n.from, n.to]);
  const tr = track(x, r, Math.min(...all) - 5, Math.max(...all) + 6);
  const on = attacks(x, r);
  let best = null;
  for (const d of lag == null ? Array.from({ length: 12 }, (_, k) => k * 0.04) : [lag]) { const a = align(notes, tr, on, d); if (!best || a.cost < best.cost) best = { ...a, lag: d }; }

  const out = notes.map((n, k) => {
    const res = { i: n.i, beat: n.beat, tech: n.tech, bend: n.bend, want: n.to, state: 'miss' };
    const span = best.span[k];
    if (!span) return res;
    const [a, b] = span;
    // Довга нота може згаснути раніше за свою долю — міряємо, поки звучить. Кілька кадрів після тиші — це вже удар наступної
    let len = Math.min(b - a, Math.round(n.dur / HOP) + 8);
    while (len > 12 && tr.pitch.slice(a + len - 5, a + len).some(Number.isNaN)) len--;
    res.long = len * HOP;
    const from = a + (n.bend || n.tech === 'r' ? Math.round(len * 0.5) : n.grace ? Math.min(10, len >> 1) : Math.min(4, len >> 2));
    const till = a + Math.max(3, Math.round(len * (n.bend || len > 40 ? 0.95 : 0.8)));
    const frames = [...tr.pitch.slice(from, till)];
    const clear = frames.filter((v) => !Number.isNaN(v));
    if (clear.length < Math.max(2, frames.length * 0.3)) { res.state = median(tr.loud.slice(from, till)) < tr.gate ? 'miss' : 'unsure'; return res; }
    // Удар — за різким початком, легато — за зміною висоти
    let start = a * HOP;
    if (!n.tech) { let top = 0.25; for (let q = Math.round((start - 0.06) / on.hop); q <= (start + 0.05) / on.hop; q++) if ((on.on[q] || 0) > top) { top = on.on[q]; start = q * on.hop + on.w * 0.6; } res.sharp = top > 0.25; }
    res.at = start;
    res.dt = start - n.t - best.lag;
    res.heard = median(clear);
    if (n.bend) { const s = [...clear].sort((p, q) => p - q); res.heard = median(s.slice(s.length >> 1)); }
    if (n.vib) res.vib = wobble([...tr.pitch.slice(a + Math.min(35, Math.round(len * 0.35)), a + len - 3)].filter((v) => !Number.isNaN(v)));
    res.state = 'ok';
    return res;
  });

  const fold = (d) => (Math.abs(Math.abs(d) - 12) < 0.6 ? d - 12 * Math.sign(d) : d);
  const plain = out.filter((n) => n.state === 'ok' && !n.bend && Math.abs(fold(n.heard - n.want)) < 0.45);
  // Стрій видно з трьох нот або з однієї довгої: інакше бенд на трохи вищій гітарі здається перетягнутим
  const tune = plain.length >= 3 || plain.some((n) => n.long >= 1) ? median(plain.map((n) => fold(n.heard - n.want))) : 0;
  for (const n of out) if (n.state === 'ok') {
    const d = fold(n.heard - n.want) - tune;
    if (n.bend) { const e = notes[out.indexOf(n)]; if (n.heard - tune < e.from - 0.6 || d > 1.5) n.state = 'wrong'; else n.cents = Math.round(d * 100); } else if (Math.abs(d) > 0.6) n.state = 'wrong';
  }

  // Далі — назви нот, а вони як у звичайному строї
  for (const n of out) { n.want -= tunedDown(); if (n.heard != null) n.heard -= tunedDown(); }

  // Поруч із нерозібраною нотою чужий удар легко прийняти за свій — про час такої мовчимо. І з трьох нот висновку не робимо
  const lone = (k) => [out[k - 1], out[k + 1]].some((x) => x && (x.state === 'unsure' || x.state === 'miss'));
  let timed = out.filter((n, k) => n.state === 'ok' && n.sharp && !lone(k));
  if (timed.length < 4) timed = [];
  const mid = timed.length ? median(timed.map((n) => n.dt)) : 0;
  let slope = 0;
  let steady = 0;
  if (timed.length >= 6) {
    const mt = timed.reduce((s, n) => s + n.at, 0) / timed.length;
    const md = timed.reduce((s, n) => s + n.dt, 0) / timed.length;
    const xx = timed.reduce((s, n) => s + (n.at - mt) ** 2, 0);
    const yy = timed.reduce((s, n) => s + (n.dt - md) ** 2, 0);
    const xy = timed.reduce((s, n) => s + (n.at - mt) * (n.dt - md), 0);
    const total = xy / xx * (timed[timed.length - 1].at - timed[0].at);
    if (Math.abs(total) > 0.07 && Math.abs(xy) / Math.sqrt(xx * yy) > 0.75) { slope = xy / xx; steady = mt; }
    if (slope) for (const n of timed) n.off = Math.round((n.dt - md - slope * (n.at - steady)) * 1000);
  }
  if (!slope) for (const n of timed) n.off = Math.round((n.dt - mid) * 1000);
  const count = (s) => out.filter((n) => n.state === s).length;
  const good = count('ok');
  const sure = good >= out.length * 0.4 && count('unsure') <= out.length * 0.4;
  return {
    ok: sure, why: sure ? '' : Math.max(...tr.loud) < 0.004 ? 'quiet' : 'unclear', notes: out, good, total: out.length,
    lag: lag ?? best.lag, known: lag != null, late: lag == null || !timed.length ? null : Math.round(mid * 1000),
    spread: timed.length ? Math.round(median(timed.map((n) => Math.abs(n.off)))) : null,
    drift: slope ? Math.round(slope * (timed[timed.length - 1].at - timed[0].at) * 1000) : 0, tune: Math.round(tune * 100),
  };
}
