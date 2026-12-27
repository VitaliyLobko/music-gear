// «Новий» звук гітари: жива струна (кожен удар трохи інший), підсилювач у два каскади, кабінет і кімната. Без аудіофайлів.

// Підсилювач за тоном: зріз низу до перегрузу, підйом середини, два каскади, рівень, кімната
const AMP = {
  clean: { cut: 90, mid: 1, k1: 1.1, k2: 0, level: 0.66, room: 0.22, scoop: -3, top: 6000, low: 2, edge: 5 },
  crunch: { cut: 190, mid: 4, k1: 5, k2: 1.8, level: 0.46, room: 0.15, scoop: -3, top: 5400, low: 0, edge: 6 },
  lead: { cut: 170, mid: 5, k1: 8, k2: 3.6, level: 0.35, room: 0.16, scoop: -2, top: 5000, low: 0, edge: 5 },
  metal: { cut: 260, mid: 5, k1: 12, k2: 4.5, level: 0.37, room: 0.06, scoop: -4, top: 5600, low: 0, edge: 7 },
};
const SECONDS = 5;
const VARIANTS = 3;
const KEEP = 48; // стільки нот тримаємо готовими, далі — з початку: пам'ять телефона не безмежна

const random = (seed) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 1073741824 - 1; };

// ---------- струна ----------

const ready = new Map();
/** mute: '' — дзвінка, 'pm' — під долонею, 'x' — глухий удар. */
function string(sr, note, variant, mute) {
  const key = `${sr}:${note}:${variant}:${mute}`;
  if (ready.has(key)) return ready.get(key);
  if (ready.size >= KEEP) ready.clear();
  const f = 440 * 2 ** ((note - 69) / 12);
  const rnd = random((note * 31 + variant) * 7919 + 17);
  // Товсті струни губять верх швидше, тонкі дзвенять
  const soft = mute ? 0.4 : Math.min(0.5, Math.max(0.16, 0.5 - (note - 40) * 0.009));
  const n = Math.floor(sr / f - soft);
  const seconds = mute === 'x' ? 0.2 : mute ? 0.7 : SECONDS;
  const ring = mute === 'x' ? 0.05 : mute ? 0.42 : 9 - Math.min(4, (note - 40) * 0.1);
  const g = 10 ** (-3 / (f * ring));
  const y = new Float32Array(Math.floor(sr * seconds));
  // Струна, відпущена медіатором: дві прямі з кутом у місці удару, плюс шурхіт самого медіатора
  const pos = Math.max(2, Math.round(n * (0.14 + 0.035 * (variant - 1) + 0.008 * rnd())));
  const bright = mute === 'x' ? 0.4 : mute ? 0.6 : 0.7;
  let lp = 0;
  for (let k = 0; k < 2 * n; k++) {
    const i = k % n;
    const shape = i < pos ? 1 - pos / n : -pos / n;
    lp += bright * (shape + (mute === 'x' ? 0.9 : 0.22) * (k < n ? rnd() : 0) - lp);
    y[i] = lp;
  }
  let mean = 0;
  for (let i = 0; i < n; i++) mean += y[i] / n;
  for (let i = 0; i < n; i++) y[i] -= mean;
  for (let i = n; i < y.length; i++) y[i] = g * ((1 - soft) * y[i - n] + soft * (i > n ? y[i - n - 1] : 0));
  // Звукознімач стоїть в одній точці й не чує частини призвуків
  const tap = Math.max(1, Math.round(n * 0.11));
  let peak = 0;
  for (let i = y.length - 1; i >= tap; i--) y[i] -= 0.75 * y[i - tap];
  for (let i = 0; i < y.length; i++) peak = Math.max(peak, Math.abs(y[i]));
  for (let i = 0; i < y.length; i++) y[i] *= 0.85 / peak;
  const buffer = new AudioBuffer({ length: y.length, sampleRate: sr });
  buffer.copyToChannel(y, 0);
  const out = { buffer, tune: f / (sr / (n + soft)) };
  ready.set(key, out);
  return out;
}

/** Сила удару: доля важча за слабку частку, удар угору трохи легший. */
const force = (v) => (Math.abs(v.t % 4) < 1e-6 ? 1 : Math.abs(v.t % 1) < 1e-6 ? 0.94 : 0.84) * (v.up ? 0.92 : 1);

/** Один голос: v — із voices(), hand — номер руки (друга гітара в металі бере інші варіанти ноти). */
export function strike(ctx, input, v, when, at, ring, pitchAt, hand = 0) {
  const last = v.segs.at(-1);
  const len = Math.max(0.05, at(last.t + last.dur) - at(v.t), ring);
  const base = Math.round(v.segs[0].from);
  const turn = Math.round(v.t * 12) + hand;
  const mute = v.dead ? 'x' : v.pm ? 'pm' : '';
  const { buffer, tune } = string(ctx.sampleRate, base, ((turn * 7 + (turn >> 2)) % VARIANTS + VARIANTS) % VARIANTS, mute);
  const power = force(v);
  // Акорд — це рух медіатора крізь струни, а не всі разом
  const order = v.up ? v.many - 1 - (v.k ?? 0) : v.k ?? 0;
  const from = when + order * (v.many > 3 ? 0.008 : 0.0025);
  const src = new AudioBufferSourceNode(ctx, { buffer });
  const steps = Math.max(2, Math.ceil(len * 120));
  const rates = new Float32Array(steps);
  for (let i = 0; i < steps; i++) {
    const sec = (i / (steps - 1)) * len;
    // Після удару струна на мить натягнута сильніше
    rates[i] = tune * 2 ** ((pitchAt(v, sec, at) - base + 0.07 * power * Math.exp(-sec / 0.05)) / 12);
  }
  src.playbackRate.setValueCurveAtTime(rates, from, len);
  const peak = (0.85 * power) / Math.sqrt(v.many);
  const gain = new GainNode(ctx, { gain: 0 });
  const stop = from + (mute ? Math.min(Math.max(len, 0.12), buffer.duration) : len);
  gain.gain.setValueAtTime(peak * (v.pm ? 0.9 : 1), from);
  gain.gain.setTargetAtTime(0, Math.max(from, stop - 0.012), 0.008);
  // Слабший удар — темніший
  const pick = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: (v.up ? 5200 : 4600) * power ** 2 + 1200, Q: 0.5 });
  src.connect(pick).connect(gain).connect(input);
  src.start(from);
  src.stop(stop + 0.05);
  src.onended = () => gain.disconnect();
  // Хамер, зрив і теп: палець теж ударяє струну
  if (!mute) for (const s of v.segs.slice(1)) if ('hpt'.includes(s.tech) && s.tech) {
    const t = from + at(s.t) - at(v.t);
    const hit = string(ctx.sampleRate, Math.round(s.from), (turn + 1) % VARIANTS, '');
    const tip = new AudioBufferSourceNode(ctx, { buffer: hit.buffer, playbackRate: hit.tune * 2 ** ((s.from - Math.round(s.from)) / 12) });
    const soft = new GainNode(ctx, { gain: 0 });
    const long = Math.min(0.25, Math.max(0.04, at(s.t + s.dur) - at(s.t)));
    soft.gain.setValueAtTime(0, t);
    soft.gain.linearRampToValueAtTime(peak * (s.tech === 't' ? 0.34 : 0.3), t + 0.004);
    soft.gain.setTargetAtTime(0, t + 0.01, long / 4);
    tip.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2600 })).connect(soft).connect(input);
    tip.start(t);
    tip.stop(t + long + 0.05);
    tip.onended = () => soft.disconnect();
  }
}

// ---------- підсилювач ----------

/** Лампа: верх хвилі обмежує раніше за низ — звідси парні призвуки й тепло. */
function tube(k, lean) {
  const c = new Float32Array(4097);
  const zero = Math.tanh(k * lean);
  const top = Math.max(Math.tanh(k * (1 + lean)) - zero, zero - Math.tanh(k * (lean - 1)));
  for (let i = 0; i < c.length; i++) c[i] = (Math.tanh(k * (i / 2048 - 1 + lean)) - zero) / top;
  return c;
}

const rooms = new Map();
/** Невелика кімната: кілька відбиттів і короткий хвіст, різний ліворуч і праворуч. */
function room(sr) {
  if (rooms.has(sr)) return rooms.get(sr);
  const buffer = new AudioBuffer({ length: Math.floor(sr * 0.42), numberOfChannels: 2, sampleRate: sr });
  for (const c of [0, 1]) {
    const rnd = random(991 + c * 613);
    const y = new Float32Array(buffer.length);
    let lp = 0;
    for (let i = Math.floor(sr * 0.012); i < y.length; i++) { lp += 0.3 * (rnd() - lp); y[i] = lp * Math.exp((-i / sr) * 13); }
    for (const [ms, g] of [[9, 0.5], [14, -0.4], [21, 0.32], [31, 0.22]]) y[Math.floor(sr * (ms + c * 1.7) / 1000)] += g;
    buffer.copyToChannel(y, c);
  }
  rooms.set(sr, buffer);
  return buffer;
}

export function amp(ctx, tone, out) {
  // Мінус рахується наперед і цілком: без кімнати він готовий значно швидше, а під барабанами її й не чути
  const live = !(ctx instanceof OfflineAudioContext) || ctx.length < ctx.sampleRate * 15;
  const a = AMP[tone];
  const biquad = (type, frequency, Q = 0.7, gain = 0) => new BiquadFilterNode(ctx, { type, frequency, Q, gain });
  const shaper = (k, lean, oversample) => new WaveShaperNode(ctx, { curve: tube(k, lean), oversample });
  const input = new GainNode(ctx, { gain: 1 });
  const level = new GainNode(ctx, { gain: a.level });
  const chain = [input, biquad('highpass', a.cut), biquad('peaking', 750, 0.6, a.mid), new GainNode(ctx, { gain: 0.6 }), shaper(a.k1, 0.12, a.k2 ? '4x' : '2x'), biquad('highpass', 40)];
  if (a.k2) chain.push(biquad('lowpass', 6500), shaper(a.k2, -0.08, '2x'), biquad('highpass', 40));
  // Кабінет: гуп унизу, провал у середині, «присутність» і крутий спад згори
  chain.push(biquad('highpass', tone === 'metal' ? 100 : 78, 0.8), biquad('peaking', 120, 1, a.low), biquad('peaking', 430, 0.9, a.scoop), biquad('peaking', 2500, 1, a.edge), biquad('peaking', 3700, 2, 2), biquad('lowpass', a.top, 0.9), biquad('lowpass', a.top, 0.6), level);
  chain.reduce((x, y) => x.connect(y));
  level.connect(out);
  if (live) level.connect(new ConvolverNode(ctx, { buffer: room(ctx.sampleRate) })).connect(new GainNode(ctx, { gain: a.room })).connect(out);
  if (tone === 'lead') {
    const delay = new DelayNode(ctx, { delayTime: 0.34 });
    const back = new GainNode(ctx, { gain: 0.24 });
    const echo = new GainNode(ctx, { gain: 0.13 });
    // Луна темніша за саму ноту — не заважає наступним
    level.connect(delay).connect(biquad('lowpass', 2400)).connect(echo).connect(out);
    delay.connect(back).connect(delay);
  }
  return input;
}
