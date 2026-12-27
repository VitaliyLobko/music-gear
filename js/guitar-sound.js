// Звук уроків: струна за Карплусом — Стронгом, перегруз і «кабінет», ударні й бас. Без аудіофайлів, працює офлайн.
import { TUNING, lengthOf } from './lesson-data.js';
import { amp, strike } from './guitar-amp.js';

const DRIVE = { clean: 1.6, crunch: 5, lead: 13, metal: 20 };
const LEVEL = { clean: 0.62, crunch: 0.42, lead: 0.3, metal: 0.34 };
const KS_SECONDS = 4;

// Гітара, перестроєна нижче: зсув звучання в півтонах. Назви нот, форми й лади лишаються як у звичайному строї
let low = 0;
export const tuneDown = (v) => { low = v; };
export const tunedDown = () => low;

// Два звуки на вибір: новий — guitar-amp.js, старий — тут
let fresh = true;
export const useNewSound = (on) => { fresh = on; };
export const newSound = () => fresh;

export const midi = (n, drop = false) => TUNING[n.s] + n.f - (drop && n.s === 'E' ? 2 : 0);

/** Висота ноти колонки в кінці її звучання (після бенда). */
const bent = (n, drop) => midi(n, drop) + (n.bend ? n.bend - n.f : 0);

/** Ноти, що звучать одним ударом (легато, слайд, відпускання), — один голос із кривою висоти. */
export function voices(cols, drop = false) {
  const out = [];
  const live = {};
  for (const c of cols) {
    for (const [k, n] of c.notes.entries()) {
      const seg = { t: c.t, dur: c.dur, from: (n.pre ? bent(n, drop) : midi(n, drop)) + low, to: bent(n, drop) + low, tech: n.tech, grace: n.grace == null ? 0 : n.grace - n.f, vib: n.vib, bend: Boolean(n.bend) && !n.pre };
      if (n.tech && live[n.s]) { live[n.s].segs.push(seg); continue; }
      live[n.s] = { t: c.t, pm: n.pm, dead: n.dead, segs: [seg], many: c.notes.length, k };
      out.push(live[n.s]);
    }
  }
  return out;
}

/** Висота голосу (MIDI) через sec секунд після удару; at — час долі в секундах. */
export function pitchAt(v, sec, at) {
  const t0 = at(v.t);
  let i = v.segs.length - 1;
  while (i > 0 && at(v.segs[i].t) - t0 > sec) i--;
  const s = v.segs[i];
  const start = at(s.t) - t0;
  const len = at(s.t + s.dur) - t0 - start;
  const x = sec - start;
  const next = v.segs[i + 1];
  const ease = (k) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };
  let m = s.to;
  if (s.bend) m = s.from + (s.to - s.from) * ease(x / Math.min(0.22, len * 0.45));
  else if (s.tech === 'r') { const p = v.segs[i - 1].to; m = p + (s.to - p) * ease(x / Math.min(0.14, len * 0.5)); }
  if (s.grace) m += s.grace * (1 - ease((x - 0.03) / Math.min(0.08, len * 0.3)));
  // Слайд їде наприкінці попередньої ноти, щоб прийти точно на долю
  if (next?.tech === 's') { const g = Math.min(0.09, len * 0.4); m += (next.from - m) * ease((x - (len - g)) / g); }
  const settle = s.bend ? 0.3 : 0.16;
  if (s.vib && x > settle) m += 0.28 * Math.min(1, (x - settle) * 4) * Math.sin((x - settle) * 2 * Math.PI * 5.4);
  return m;
}

const cache = new WeakMap();
function pluck(ctx, note) {
  if (!cache.has(ctx)) cache.set(ctx, new Map());
  const map = cache.get(ctx);
  if (map.has(note)) return map.get(note);
  const sr = ctx.sampleRate;
  const f = 440 * 2 ** ((note - 69) / 12);
  const soft = 0.35;
  const n = Math.floor(sr / f - soft);
  const buf = ctx.createBuffer(1, Math.floor(sr * KS_SECONDS), sr);
  const y = buf.getChannelData(0);
  const g = 10 ** (-3 / (f * 7));
  // Сталий «шум» удару: та сама нота щоразу звучить однаково
  let seed = note * 7919;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed / 1073741824) - 1; };
  const pos = Math.max(1, Math.round(n * 0.18));
  const burst = Array.from({ length: n }, rnd);
  let lp = 0;
  let mean = 0;
  for (let i = 0; i < n; i++) { lp += 0.55 * (burst[i] - burst[(i + n - pos) % n] - lp); y[i] = lp * 0.6; mean += y[i] / n; }
  for (let i = 0; i < n; i++) y[i] -= mean;
  for (let i = n; i < y.length; i++) y[i] = g * ((1 - soft) * y[i - n] + soft * (i > n ? y[i - n - 1] : 0));
  const out = { buf, tune: f / (sr / (n + soft)) };
  map.set(note, out);
  return out;
}

function curve(k) {
  const c = new Float32Array(2049);
  for (let i = 0; i < c.length; i++) c[i] = Math.tanh(k * (i / 1024 - 1)) / Math.tanh(k);
  return c;
}

/** Тракт гітари: зріз низу → перегруз → кабінет → трохи дилею для соло. */
export function rig(ctx, tone, out, dry = false) {
  if (fresh) return amp(ctx, tone, out, dry);
  const biquad = (type, frequency, Q = 0.7, gain = 0) => new BiquadFilterNode(ctx, { type, frequency, Q, gain });
  const input = new GainNode(ctx, { gain: 1 });
  const shape = new WaveShaperNode(ctx, { curve: curve(DRIVE[tone]), oversample: '4x' });
  const level = new GainNode(ctx, { gain: LEVEL[tone] });
  const chain = [input, biquad('highpass', tone === 'metal' ? 70 : 100), shape, biquad('highpass', 85), biquad('peaking', tone === 'metal' ? 500 : 900, 0.8, tone === 'metal' ? -4 : 3),
    biquad('peaking', 2400, 0.9, 3), biquad('lowpass', tone === 'clean' ? 5200 : 4300), biquad('lowpass', 5200), level];
  chain.reduce((a, b) => a.connect(b));
  level.connect(out);
  if (tone === 'lead') {
    const delay = new DelayNode(ctx, { delayTime: 0.33 });
    const fb = new GainNode(ctx, { gain: 0.25 });
    const wet = new GainNode(ctx, { gain: 0.16 });
    level.connect(delay).connect(wet).connect(out);
    delay.connect(fb).connect(delay);
  }
  return input;
}

export function playVoice(ctx, input, v, when, at, ring = 0, hand = 0) {
  if (fresh) { strike(ctx, input, v, when, at, ring, pitchAt, hand); return; }
  const last = v.segs[v.segs.length - 1];
  const len = Math.max(0.05, at(last.t + last.dur) - at(v.t), ring);
  const base = Math.round(v.segs[0].from);
  const { buf, tune } = pluck(ctx, base);
  const src = new AudioBufferSourceNode(ctx, { buffer: buf });
  const n = Math.max(2, Math.ceil(len * 120));
  const rates = new Float32Array(n);
  for (let i = 0; i < n; i++) rates[i] = tune * 2 ** ((pitchAt(v, (i / (n - 1)) * len, at) - base) / 12);
  src.playbackRate.setValueCurveAtTime(rates, when, len);
  const gain = new GainNode(ctx, { gain: 0 });
  const peak = 0.8 / Math.sqrt(v.many);
  gain.gain.setValueAtTime(peak, when);
  let stop = when + len;
  if (v.dead || v.pm) {
    const tail = v.dead ? 0.03 : 0.11;
    gain.gain.setTargetAtTime(0, when + 0.012, tail / 2);
    stop = Math.min(stop, when + tail * 4);
    src.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: v.dead ? 900 : 1100 })).connect(gain).connect(input);
  } else {
    gain.gain.setValueAtTime(peak, stop - 0.015);
    gain.gain.linearRampToValueAtTime(0, stop);
    src.connect(gain).connect(input);
  }
  src.start(when);
  src.stop(stop + 0.02);
  src.onended = () => gain.disconnect();
}

// ---------- супровід ----------

const ROOT = { C: 36, D: 38, E: 40, F: 41, G: 43, A: 45 };
const KIND = { m7: [0, 3, 7, 10], 9: [0, 4, 10, 14], 7: [0, 4, 7, 10], 5: [0, 7] };

function noise(ctx) {
  if (!noise.buf || noise.sr !== ctx.sampleRate) {
    noise.sr = ctx.sampleRate;
    noise.buf = new AudioBuffer({ length: ctx.sampleRate / 2, sampleRate: ctx.sampleRate });
    const y = noise.buf.getChannelData(0);
    for (let i = 0; i < y.length; i++) y[i] = Math.random() * 2 - 1;
  }
  return new AudioBufferSourceNode(ctx, { buffer: noise.buf });
}

function hit(ctx, out, src, when, level, decay, filter) {
  const g = new GainNode(ctx, { gain: 0 });
  g.gain.setValueAtTime(level, when);
  g.gain.exponentialRampToValueAtTime(0.0005, when + decay);
  (filter ? src.connect(filter) : src).connect(g).connect(out);
  src.start(when);
  src.stop(when + decay + 0.02);
}

export const DRUM = {
  kick(ctx, out, t) {
    const o = new OscillatorNode(ctx, { frequency: 130 });
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.09);
    hit(ctx, out, o, t, 0.75, 0.24);
  },
  snare(ctx, out, t) {
    hit(ctx, out, noise(ctx), t, 0.32, 0.16, new BiquadFilterNode(ctx, { type: 'highpass', frequency: 1400 }));
    hit(ctx, out, new OscillatorNode(ctx, { frequency: 190 }), t, 0.25, 0.09);
  },
  hat(ctx, out, t, level = 0.09) { hit(ctx, out, noise(ctx), t, level, 0.05, new BiquadFilterNode(ctx, { type: 'highpass', frequency: 7500 })); },
  click(ctx, out, t, strong) { hit(ctx, out, new OscillatorNode(ctx, { type: 'square', frequency: strong ? 1500 : 1000 }), t, 0.16, 0.035); },
};

export function tone(ctx, out, note, when, len, type, level, cutoff) {
  const o = new OscillatorNode(ctx, { type, frequency: 440 * 2 ** ((note - 69) / 12) });
  const g = new GainNode(ctx, { gain: 0 });
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(level, when + 0.02);
  g.gain.setValueAtTime(level, when + Math.max(0.03, len - 0.05));
  g.gain.linearRampToValueAtTime(0, when + len);
  o.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: cutoff })).connect(g).connect(out);
  o.start(when);
  o.stop(when + len + 0.02);
}

/** Один такт супроводу: події { b — доля в такті, play(when, секунд на долю) }. */
function backingBar(ctx, out, feel, chord, shift, pad) {
  const root = ROOT[chord[0]] + shift;
  const bass = root > 45 ? root - 12 : root;
  const list = [];
  const add = (b, play) => list.push({ b, play });
  const blues = feel === 'blues';
  const funk = feel === 'funk';
  for (let b = 0; b < 4; b++) {
    add(b, (t) => (b % 2 ? DRUM.snare : DRUM.kick)(ctx, out, t));
    const parts = blues ? [0, 1 / 3, 2 / 3] : [0, 0.5];
    parts.forEach((p, i) => add(b + p, (t) => DRUM.hat(ctx, out, t, i ? 0.05 : 0.09)));
    if (blues) add(b, (t, spb) => tone(ctx, out, bass + [0, 0, 7, 0][b], t, spb * 0.9, 'triangle', 0.3, 600));
    else if (!funk) [0, 0.5].forEach((p) => add(b + p, (t, spb) => tone(ctx, out, bass, t, spb * 0.45, 'sawtooth', 0.17, 420)));
  }
  if (!blues) add(2.5, (t) => DRUM.kick(ctx, out, t));
  // Фанк: рівні восьмі, бас не на кожну долю
  if (funk) for (const [b, k, len] of [[0, 0, 0.9], [1.5, 0, 0.4], [2, 7, 0.45], [3.5, 10, 0.4]]) add(b, (t, spb) => tone(ctx, out, bass + k, t, spb * len, 'triangle', 0.3, 600));
  if ((blues || funk) && pad) for (const k of KIND[chord.slice(1)] ?? KIND[5]) add(0, (t, spb) => tone(ctx, out, root + 12 + k, t, spb * 3.9, 'triangle', 0.05, 1500));
  return list;
}

// ---------- програвач ----------

let ctx = null;
let master = null;
let band = null; // барабани, бас і акорди — своя гучність
let now = null;

/** Під блюз рівні восьмі звучать «довга — коротка». */
export const swings = (feel, cols) => feel === 'blues' && swingable(cols) && cols.some((c) => c.t % 1 > 0.4);
const swingable = (cols) => cols.every((c) => Math.abs(c.t * 2 - Math.round(c.t * 2)) < 1e-6);
/** Шафл: друга восьма приходить на третю частину тріолі. */
const swung = (b) => { const w = Math.floor(b + 1e-9); const x = b - w; return w + (x < 0.5 ? x * 4 / 3 : 2 / 3 + (x - 0.5) * 2 / 3); };

export const playing = () => Boolean(now);

/** Спільний годинник звуку. Кликати одразу з дотику, до будь-якого очікування: інакше браузер не дасть звуку. */
export function audio() {
  ctx ??= new AudioContext({ latencyHint: 'interactive' });
  ctx.resume();
  return ctx;
}

/** Перша доля й довжина долі того, що грає, — у секундах спільного годинника. */
export const clock = () => now && { start: now.start, spb: now.spb, warp: now.warp, length: now.length };

/**
 * ups — долі, на яких медіатор іде вгору (Set).
 * opts: { cols, bpm, tone, drop, ring, feel: null|'blues'|'funk'|'metal', chords, shift, pad, vol, click, gap }.
 * vol — гучність супроводу (1 — звичайна).
 * mute — без самого прикладу, quiet — без супроводу й кліка, once — один прохід, lead — доль відліку (4),
 * take: { buffer, offset, gain } — власний запис разом із прикладом. onStop(finished) — чи дограло до кінця.
 * gap — після прикладу стільки ж тиші, щоб повторити самому. Викликати з дотику: інакше браузер не дасть звуку.
 */
export function play(opts, onStop) {
  stop();
  audio();
  master = new GainNode(ctx, { gain: 0.8 });
  const comp = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 4 });
  master.connect(comp).connect(ctx.destination);
  band = new GainNode(ctx, { gain: opts.vol ?? 1 });
  band.connect(master);
  const spb = 60 / opts.bpm;
  const warp = swings(opts.feel, opts.cols) ? swung : (b) => b;
  const at = (b) => warp(b) * spb;
  // У новому звуці важкий ритм грають дві гітари, по боках: так його й записують
  const wide = fresh && opts.tone === 'metal';
  const guitars = (wide ? [-0.6, 0.6] : [0]).map((pan, hand) => {
    let out = master;
    if (wide) { out = new StereoPannerNode(ctx, { pan }); out.connect(new GainNode(ctx, { gain: 0.72 })).connect(master); }
    return { late: hand * 0.011, input: rig(ctx, opts.tone, out) };
  });
  const length = lengthOf(opts.cols);
  const cycle = length * (opts.gap ? 2 : 1);
  const lead = opts.lead ?? 4;
  const events = opts.mute ? [] : voices(opts.cols, opts.drop).map((v) => ({ b: warp(v.t), play: (t) => guitars.forEach((g, hand) => playVoice(ctx, g.input, { ...v, up: opts.ups?.has(v.t) }, t + g.late, at, opts.ring ? spb * 0.95 : 0, hand)) }));
  if (opts.click && !opts.quiet) for (let b = 0; b < cycle; b++) events.push({ b, play: (t) => DRUM.click(ctx, master, t, b % 4 === 0) });
  const start = ctx.currentTime + 0.12 + lead * spb;
  const me = { lead, start, spb, length, cycle, warp, onStop, timer: 0, wake: null };
  now = me;
  for (let b = 0; b < lead; b++) DRUM.click(ctx, master, start - (lead - b) * spb, b === 0);
  if (opts.take) {
    const src = new AudioBufferSourceNode(ctx, { buffer: opts.take.buffer });
    src.connect(new GainNode(ctx, { gain: opts.take.gain })).connect(master);
    src.start(start, Math.max(0, opts.take.offset));
    me.src = src;
  }
  let queue = [];
  let turn = 0;
  const fill = () => {
    const bars = cycle / 4;
    const list = events.map((e) => ({ when: start + (turn * cycle + e.b) * spb, play: e.play }));
    if (opts.feel && !opts.quiet) {
      for (let i = 0; i < bars; i++) {
        const chord = opts.chords[(turn * bars + i) % opts.chords.length];
        for (const e of backingBar(ctx, band, opts.feel, chord, (opts.shift ?? 0) + low, opts.pad)) list.push({ when: start + (turn * cycle + i * 4 + e.b) * spb, play: e.play });
      }
    }
    queue.push(...list.sort((a, b) => a.when - b.when));
    turn++;
  };
  const pump = () => {
    const till = ctx.currentTime + 0.25;
    if (opts.once && ctx.currentTime > start + length * spb + 0.6) { stop(true); return; }
    if (opts.once ? !turn : !queue.length || start + turn * cycle * spb < till) fill();
    while (queue.length && queue[0].when < till) { const e = queue.shift(); e.play(Math.max(e.when, ctx.currentTime + 0.005), spb); }
  };
  pump();
  me.timer = setInterval(pump, 60);
  // Руки зайняті гітарою — екран не має гаснути
  navigator.wakeLock?.request('screen').then((w) => { if (now === me) me.wake = w; else w.release(); }).catch(() => {});
}

/** Гучність супроводу просто під час гри. */
export const bandVolume = (v) => band?.gain.setTargetAtTime(v, ctx.currentTime, 0.02);

export function stop(finished = false) {
  if (!now) return;
  const was = now;
  now = null;
  clearInterval(was.timer);
  was.wake?.release().catch(() => {});
  const m = master;
  m.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
  setTimeout(() => { m.disconnect(); was.src?.stop(); }, 120);
  was.onStop?.(finished);
}

/** Де зараз відтворення: { beat } у прикладі; count — відлік до старту; yours — пауза для повторення. */
export function position() {
  if (!now) return null;
  const b = (ctx.currentTime - (ctx.outputLatency || 0) - now.start) / now.spb;
  if (b < 0) return !now.lead ? { beat: 0, warp: now.warp } : { count: Math.min(4, Math.max(1, 5 + Math.floor(b))) };
  const inCycle = b % now.cycle;
  return { beat: inCycle % now.length, yours: inCycle >= now.length, total: b, warp: now.warp };
}

/** Одна нота з грифа; to — куди тягне бенд. */
export function ping(note, to = note) {
  ctx ??= new AudioContext({ latencyHint: 'interactive' });
  ctx.resume();
  const out = new GainNode(ctx, { gain: 0.8 });
  out.connect(ctx.destination);
  const v = { t: 0, many: 1, segs: [{ t: 0, dur: 1, from: note + low, to: to + low, tech: '', bend: to !== note }] };
  playVoice(ctx, rig(ctx, 'crunch', out), v, ctx.currentTime + 0.02, (b) => b * 1.1);
  setTimeout(() => out.disconnect(), 1600);
}
