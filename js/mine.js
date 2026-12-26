// Власні приклади з файла: живуть лише на цьому пристрої, у застосунку й на сайті їх немає
import { parse } from './lesson-data.js';

const KEY = 'music-gear:mine';
const CHORD = /^[A-G][#b♭]?(m|m7|7|9|5)?$/;
const ID = /^[a-z0-9-]{1,24}$/;
const str = (v, max) => { if (typeof v !== 'string' || !v.trim() || v.length > max) throw new Error('text'); return v; };
const num = (v, lo, hi) => { if (typeof v !== 'number' || !(v >= lo && v <= hi)) throw new Error('number'); return v; };
const list = (v, max) => { if (!Array.isArray(v) || !v.length || v.length > max) throw new Error('list'); return v; };
const id = (v) => { if (typeof v !== 'string' || !ID.test(v)) throw new Error('id'); return v; };

function lesson(x) {
  const d = x.d == null ? 0.5 : num(x.d, 0.05, 4);
  const seq = str(x.seq, 6000);
  const notes = parse(seq, d).flatMap((c) => { num(c.dur, 0.01, 64); return c.notes; });
  if (!notes.length || notes.some((n) => !'eBGDAE'.includes(n.s) || n.f > 24 || n.bend > 28)) throw new Error('notes');
  if (x.url != null && !/^https:\/\/[^\s"<>]{1,200}$/.test(x.url)) throw new Error('url');
  return { url: x.url, id: id(x.id), name: str(x.name, 60), seq, d, bpm: num(x.bpm, 40, 220), note: str(x.note, 600), loose: x.loose === true,
    chords: list(x.chords, 64).map((c) => { if (!CHORD.test(c)) throw new Error('chord'); return c; }),
    ...(x.goal == null ? {} : { goal: num(x.goal, 40, 220) }), ...(x.sub == null ? {} : { sub: str(x.sub, 40) }) };
}

// Урок відео: вид, що в ньому головне, вправи, готові куски
const GO = { mine: (g, i) => ({ part: 'mine', topic: g, id: i }), solo: (g, i) => ({ part: 'solo', box: Number(g), group: i }), rhythm: (g, i) => ({ part: 'rhythm', topic: g, id: i }), improv: (g, i) => ({ part: 'improv', topic: g, id: i }), tech: (g, i) => ({ part: 'tech', topic: g, id: i }) };
function lecture(x) {
  const go = (d) => { const m = str(d.to, 60).match(/^(mine|solo|rhythm|improv|tech):([a-z0-9-]+)\/([a-z0-9-]+)$/); if (!m) throw new Error('to'); return { name: str(d.name, 40), to: GO[m[1]](m[2], m[3]) }; };
  if (x.kind != null && !['play', 'watch', 'skip'].includes(x.kind)) throw new Error('kind');
  return { kind: x.kind, pics: x.pics ? list(x.pics, 40).map((p) => str(p, 200).normalize('NFC')) : [], points: x.points ? list(x.points, 20).map((p) => (typeof p === 'string' ? { text: str(p, 300) } : { text: str(p.text, 300), at: num(p.at, 0, 36000) })) : [],
    play: x.play ? list(x.play, 12).map(go) : [], cuts: x.cuts ? list(x.cuts, 40).map((c) => ({ name: str(c.name, 40), a: num(c.a, 0, 36000), b: num(c.b, c.a + 0.4, 36000) })) : [] };
}

const unique = (a) => { if (new Set(a.map((x) => x.id)).size !== a.length) throw new Error('ids'); return a; };

/** Файл → { title, groups: [{ id, name, course, module, items }] }; з чужим чи зіпсованим файлом — помилка. */
function read(f) {
  if (f?.kind !== 'music-gear-lessons' || f.v !== 1) throw new Error('kind');
  const lessons = Object.fromEntries(Object.entries(f.lessons ?? {}).slice(0, 400).map(([k, v]) => [str(k, 40), lecture(v)]));
  // Мінуси: темп, виміряний зі звуку, і позначка, що тональність треба звірити з гітарою
  const tracks = Object.fromEntries(Object.entries(f.tracks ?? {}).slice(0, 300).map(([k, v]) => [str(k, 160).normalize('NFC'), { ...(v.bpm == null ? {} : { bpm: num(v.bpm, 30, 260) }), doubt: v.doubt === true }]));
  return { title: str(f.title, 80), lessons, tracks, groups: unique(list(f.groups, 24).map((g) => ({
    id: id(g.id), name: str(g.name, 24), course: g.course === 'metal' ? 'metal' : 'blues', module: g.module == null ? '' : str(g.module, 8), items: unique(list(g.items, 60).map(lesson)) }))) };
}

let files = []; // як у файлах, без змін
let now = null;
/** Усі файли разом. Однаковий розділ у двох файлах — береться з пізнішого. */
function merge() {
  const all = files.map(read);
  now = all.length ? {
    lessons: Object.assign({}, ...all.map((f) => f.lessons)), tracks: Object.assign({}, ...all.map((f) => f.tracks)),
    groups: [...new Map(all.flatMap((f) => f.groups).map((g) => [g.id, g])).values()],
  } : null;
}
// До 0.1.30 тут лежав один файл, тепер — список
try { files = [JSON.parse(localStorage.getItem(KEY)) ?? []].flat(); merge(); } catch { files = []; /* зіпсоване — ніби й не було */ }

export const mine = () => now;
export const mineFiles = () => files;
export function setFiles(next) {
  if (next.length) localStorage.setItem(KEY, JSON.stringify(next)); else localStorage.removeItem(KEY);
  files = next;
  merge();
}
/** Додати файл; з тією самою назвою — замінити його новішим. Повертає прочитане. */
export function addMine(text) {
  if (text.length > 500000) throw new Error('size');
  const f = JSON.parse(text);
  const got = read(f);
  const at = files.findIndex((x) => x.title === f.title);
  setFiles(at < 0 ? [...files, f] : files.with(at, f));
  return got;
}
