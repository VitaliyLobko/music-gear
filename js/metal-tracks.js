// Метал-мінуси, які застосунок грає сам: рифи нижче — наші, звук — той самий синтез, що й у прикладах. Файлів і мережі не треба.
import { midi, newSound, playVoice, rig, tuneDown, tunedDown, voices, DRUM, tone } from './guitar-sound.js';
import { parse } from './lesson-data.js';

const RATE = 44100;
const BARS = 16;
const TIMES = 4; // скільки разів коло вкладено у файл: шов при повторі чути рідше
const x = (s, n) => Array(n).fill(s).join(' ');
const gallop = (c, n) => x(`${c}/.5 ${c} ${c}`, n);
const SNARE = '....x.......x...';

// Рифи в E, крок — шістнадцята. a і b — по 4 такти, коло: a a b a. k, s — бочка й малий по шістнадцятих, у b свої
const SONGS = [
  { id: 'heavy', style: 'Метал · хеві', bpm: 120, keys: ['E', 'A'],
    a: [gallop('E0.', 4), `${gallop('E0.', 2)} E3+A5/1 E5+A7/1`, gallop('E0.', 4), 'A3+D5/2 A5+D7/2'],
    b: [gallop('A3.+D5.', 4), gallop('A5.+D7.', 4), 'E0+A2/4', 'E0+A2/2 E3+A5/1 A5+D7/1'],
    k: ['x.xx..x.x.xx..x.', 'x.xxx.xxx.xxx.xx'], s: [SNARE, SNARE] },
  { id: 'thrash', style: 'Метал · треш', bpm: 160, keys: ['E', 'A'],
    a: [x('E0./.5', 8), `${x('E0./.5', 4)} E3+A5/.5 E0./.5 E2+A4/.5 E0./.5`, x('E0./.5', 8), 'E5+A7/1 E3+A5/1 E0+A2/2'],
    b: ['A3+D5/4', 'A5+D7/4', 'E0+A2/4', 'E0+A2/2 E3+A5/2'],
    k: ['x...x...x...x...', 'xxxxxxxxxxxxxxxx'], s: ['..x...x...x...x.', '........x.......'] },
  { id: 'groove', style: 'Метал · грув', bpm: 90, keys: ['E', 'A', 'D'],
    a: [...Array(3).fill(`E0+A2/.75 E0+A2/.75 E0. E0. ${x('E0.', 4)} E3+A5/1`), 'E0+A2/.75 E0+A2/.75 E0. E0. A5+D7/1 E3+A5/1'],
    b: ['A3+D5/1.5 A3+D5/1.5 A5+D7/1', 'E0+A2/1.5 E0+A2/1.5 E3+A5/1', 'A3+D5/1.5 A3+D5/1.5 A5+D7/1', 'E0+A2/4'],
    k: ['x..x..xxxxxx..x.', 'x.....x.....x.x.'], s: [SNARE, SNARE] },
  { id: 'ballad', style: 'Метал · балада', bpm: 72, keys: ['E', 'A'],
    a: ['E0+A2/4', 'A3+D5/4', 'E3+A5/4', 'A5+D7/4'], b: ['A0+D2/4', 'A3+D5/4', 'E0+A2/4', 'A2+D4/4'],
    k: ['x.......x.x.....', 'x.....x.x.x.....'], s: [SNARE, SNARE] },
  { id: 'dark', style: 'Метал · темний', bpm: 100, keys: ['E', 'A'],
    a: [`${x('E0./.5', 6)} E1+A3/1`, `${x('E0./.5', 6)} E3+A5/.5 E1+A3/.5`, `${x('E0./.5', 6)} E1+A3/1`, 'E1+A3/2 E0+A2/2'],
    b: ['E1+A3/4', 'E0+A2/4', 'E1+A3/4', 'E3+A5/2 E1+A3/2'],
    k: ['x.x.x.x.x.x.x...', 'xx..xx..xx..xx..'], s: [SNARE, '........x.......'] },
];
const UP = { E: 0, A: 5, D: -2 };

function crash(ctx, out, t) {
  const n = ctx.sampleRate * 2;
  const buf = new AudioBuffer({ length: n, sampleRate: ctx.sampleRate });
  const y = buf.getChannelData(0);
  for (let i = 0; i < n; i++) y[i] = (Math.random() * 2 - 1) * Math.exp(-3.2 * i / ctx.sampleRate);
  const src = new AudioBufferSourceNode(ctx, { buffer: buf });
  src.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 4500 })).connect(new GainNode(ctx, { gain: 0.16 })).connect(out);
  src.start(t);
}

/** Одне коло рифу → AudioBuffer рівно на BARS тактів: хвіст останньої ноти перенесено на початок, щоб повтор не клацав. */
export async function render(song, shift) {
  const spb = 60 / song.bpm;
  const len = Math.round(BARS * 4 * spb * RATE);
  const at = (b) => b * spb;
  // Рахуємо частинами по 4 такти, усі разом: довгий шматок браузер рахує непропорційно довше, а риф a звучить тричі
  const piece = () => new OfflineAudioContext(2, Math.ceil(len / 4) + RATE, RATE);
  const jobs = []; // { ctx, places: у яких чвертях кола звучить }
  const form = [0, 0, 1, 0];
  [song.a, song.b].forEach((riff, part) => {
    const cols = parse(riff.join(' '), 0.25);
    const places = [0, 1, 2, 3].filter((k) => form[k] === part);
    // Стрій тут уже в тональності мінуса: загальне «на тон нижче» вдруге не застосовуємо
    const was = tunedDown();
    tuneDown(0);
    const list = voices(cols);
    tuneDown(was);
    // Дві ритм-гітари по боках: трохи різні час і висота, інакше це була б одна
    for (const [i, pan, late, off] of [[0, -0.75, 0, -0.04], [1, 0.75, 0.011, 0.05]]) {
      const ctx = piece();
      const side = new StereoPannerNode(ctx, { pan });
      side.connect(new GainNode(ctx, { gain: 0.6 })).connect(ctx.destination);
      const input = rig(ctx, 'metal', side, true);
      for (const v of list) playVoice(ctx, input, { ...v, segs: v.segs.map((s) => ({ ...s, from: s.from + shift + off, to: s.to + shift + off })) }, at(v.t) + late + 0.002, at, 0, i);
      jobs.push({ ctx, places });
    }
    // Бас і барабани — кожна чверть своя: у другій і четвертій наприкінці збивка
    for (const k of places) {
      const ctx = piece();
      const out = new DynamicsCompressorNode(ctx, { threshold: -12, ratio: 4 });
      out.connect(ctx.destination);
      for (const c of cols) if (c.notes.length) tone(ctx, out, Math.min(...c.notes.map((n) => midi(n))) + shift - 12, at(c.t), Math.max(0.08, at(c.dur) * 0.9), 'sawtooth', 0.26, 500);
      crash(ctx, out, 0);
      for (let i = 0; i < 64; i++) {
        const t = at(i / 4);
        if (song.k[part][i % 16] === 'x') DRUM.kick(ctx, out, t);
        if (song.s[part][i % 16] === 'x' || (k % 2 && i > 59)) DRUM.snare(ctx, out, t);
        if (i % 2 === 0) DRUM.hat(ctx, out, t, i % 4 ? 0.05 : 0.1);
      }
      jobs.push({ ctx, places: [k] });
    }
  });
  const got = await Promise.all(jobs.map(({ ctx }) => ctx.startRendering()));
  const loop = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: RATE });
  let peak = 0;
  for (const c of [0, 1]) {
    const to = loop.getChannelData(c);
    got.forEach((g, j) => {
      const from = g.getChannelData(c);
      for (const k of jobs[j].places) { const start = Math.round(k * len / 4); for (let i = 0; i < from.length; i++) to[(start + i) % len] += from[i]; }
    });
    for (const v of to) peak = Math.max(peak, Math.abs(v));
  }
  for (const c of [0, 1]) { const y = loop.getChannelData(c); for (let i = 0; i < len; i++) y[i] *= 0.85 / peak; }
  return loop;
}

function wav(buffer, name) {
  const [l, r] = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const pcm = new Int16Array(l.length * 2);
  for (let i = 0; i < l.length; i++) { pcm[i * 2] = l[i] * 32767; pcm[i * 2 + 1] = r[i] * 32767; }
  const size = pcm.byteLength * TIMES;
  const head = new DataView(new ArrayBuffer(44));
  const text = (at, s) => [...s].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); head.setUint32(4, 36 + size, true); text(8, 'WAVEfmt '); head.setUint32(16, 16, true);
  head.setUint16(20, 1, true); head.setUint16(22, 2, true); head.setUint32(24, RATE, true); head.setUint32(28, RATE * 4, true);
  head.setUint16(32, 4, true); head.setUint16(34, 16, true); text(36, 'data'); head.setUint32(40, size, true);
  return new File([head, ...Array(TIMES).fill(pcm)], `${name}.wav`, { type: 'audio/wav' });
}

let ready = { id: '', file: null }; // останній — щоб повторний вибір не чекав
/** Мінуси як у бібліотеці файлів; гітару опущено — і вони нижчі. */
export const metalTracks = () => SONGS.flatMap((song) => song.keys.map((k) => {
  const shift = UP[k] + tunedDown();
  const id = `metal:${song.id}:${shift}`;
  return { id, built: true, style: song.style, beat: 'metal', key: { root: (shift + 28) % 12, minor: true }, bpm: song.bpm, from: '', modules: [], size: 0,
    file: async () => {
      const now = `${id}:${newSound()}`;
      if (ready.id !== now) ready = { id: now, file: wav(await render(song, shift), song.style) };
      return ready.file;
    } };
}));
