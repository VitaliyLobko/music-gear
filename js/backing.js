// Мінуси: що каже назва файла і який із них пасує до вправи. Самих мінусів у застосунку немає — вони з теки людини
import { KEYS, parse, TUNING } from './lesson-data.js';

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };
export const ROOTS = ['A', 'B♭', 'B', 'C', 'C#', 'D', 'E♭', 'E', 'F', 'F#', 'G', 'G#'];

/** «Am», «Bb», «F#m» → { root: 0…11 від C, minor } або null. */
export function readKey(text = '') {
  const m = text.trim().match(/^([A-H])([#♯b♭]?)(m?)$/);
  return m && { root: (PC[m[1]] + ({ '#': 1, '♯': 1, b: 11, '♭': 11 }[m[2]] ?? 0)) % 12, minor: Boolean(m[3]) };
}
const place = (root) => (root + 3) % 12; // номер у ROOTS і KEYS: там рахунок від A
export const keyName = (k) => ROOTS[place(k.root)] + (k.minor ? 'm' : '');
/** Тональність грифа під мінус: форми боксів мінорні, тож лише від тоніки. */
export const neckKey = (root) => KEYS[place(root)];

// Порядок важить: «мінорний слоу» раніше за «слоу». beat — на що спирається ритм
const STYLES = [
  [/м[иі]нор\S*\s+слоу|minor\s+slow/i, 'Мінорний слоу', 'slow'], [/м[иі]нор\S*\s+блюз.?рок|minor\s+blues.?rock/i, 'Мінорний блюз-рок', 'rock'],
  [/слоу|slow/i, 'Слоу', 'slow'], [/шафф?л|shuffle/i, 'Шафл', 'shuffle'], [/св[иі]нг|swing/i, 'Свінг', 'shuffle'], [/бу[гґ][иі]|boogie/i, 'Буґі', 'shuffle'],
  [/фанк|funk/i, 'Фанк', 'funk'], [/румба|rumba|rhumba/i, 'Румба', 'straight'], [/кантр[иі]|country/i, 'Кантрі', 'country'], [/прям[оиі]й|straight/i, 'Прямий', 'straight'],
  [/рок|rock/i, 'Рок', 'rock'],
];

/** Назва «Стиль - тональність - [темп -] джерело»; чого в назві немає, того не вгадуємо. */
export function readName(file) {
  const id = file.replace(/\.\w+$/, '').normalize('NFC');
  const parts = id.split(/\s+-\s+/);
  const key = readKey(parts[1]);
  const [, name, beat] = STYLES.find(([re]) => re.test(parts[0])) ?? [];
  if (!key) return { id, style: name ?? '', beat: beat ?? '', key: null, bpm: null, from: name && parts.length > 1 ? parts.slice(1).join(' · ') : name ? '' : id, modules: [] };
  const bpm = Number(parts[2]?.match(/^(\d{2,3})(?:\s*bpm)?$/i)?.[1]) || null;
  const from = parts.slice(bpm ? 3 : 2).join(' · ');
  const [, a, b] = from.match(/модул[ьіи]\S*\s+(\d+)(?:\s*[-–]\s*(\d+))?/i) ?? [];
  return { id, style: name ?? parts[0], beat: beat ?? '', key, bpm, from: from.replace(/модули/i, 'модулі'), modules: a ? Array.from({ length: (b ?? a) - a + 1 }, (_, i) => String(Number(a) + i)) : [] };
}

const A = 9;
/**
 * Тональність прикладу. part — розділ «Навчання», root — тоніка грифа в «Соло».
 * Матеріал курсу стоїть у A (фраза на F9 чи D7 — теж частина блюзу в A), крім ритму й вправ на самому E.
 * chord — фраза лише на один акорд, не на тоніку; minorChords — в акордах мала терція.
 */
export function readExample(item, part, root = null) {
  const chords = item.chords ?? [];
  const roots = chords.map((c) => readKey(c.match(/^[A-G][#b♭]?/)[0]).root);
  root ??= !roots.length || roots.includes(A) || part === 'mine' || (part !== 'rhythm' && roots[0] !== 4) ? A : roots[0];
  const cols = parse(item.seq, item.d);
  const heard = cols.flatMap((c) => c.notes).filter((n) => !n.dead).map((n) => (TUNING[n.s] + (n.bend || n.f) - (item.drop && n.s === 'E' ? 2 : 0)) % 12);
  const has = (step) => heard.some((x) => Math.abs(x - (root + step) % 12) < 0.3);
  const home = chords.filter((c, i) => roots[i] === root);
  const quick = cols.filter((c) => c.dur < 0.3).length > cols.length / 4;
  return { root, major: has(4) || ((part === 'rhythm' || item.free) && home.some((c) => /[79]$/.test(c) && !c.includes('m'))),
    minorChords: part === 'rhythm' && home.some((c) => c.includes('m')), chord: part !== 'solo' && roots.length && !home.length ? chords[0] : '', quick };
}

const FIT = {
  shuffle: { shuffle: [3, 'шафл, як у цій вправі'], slow: [2.6, 'повільний, з тріолями'], rock: [1] },
  straight: { metal: [4, 'важкий рівний ритм'], rock: [3, 'рівний ритм, як у цій вправі'], straight: [3, 'рівний ритм, як у цій вправі'], funk: [1] },
  funk: { funk: [3, 'фанк, як у цій вправі'], straight: [1] },
  calm: { slow: [3, 'повільний: є час подумати'], straight: [2, 'рівний ритм'], shuffle: [1] },
};

/**
 * Що радити. want: { root, major, minorChords, feel, bpm, fixed — лади прикладу не рухаються, pin — id закріпленого }.
 * Повертає [{ track, why: [тексти] }], найкращі перші, по одному на стиль. Без тональності чи темпу або коли вони під сумнівом — не радимо.
 */
export function advise(tracks, want) {
  const out = [];
  for (const x of tracks) {
    if (x.id === want.pin) { out.push({ track: x, score: 99, why: ['твій вибір для цієї вправи'] }); continue; }
    if (!x.key || !x.bpm || x.doubt) continue;
    const same = x.key.root === want.root;
    if (want.fixed && !same) continue;
    // Велика терція поверх мінорного мінуса й мінорний акорд поверх мажорного — фальш; кантрі тримається мажорної пентатоніки
    if (want.major ? x.key.minor : x.beat === 'country' || (want.minorChords && !x.key.minor)) continue;
    const [fit = 0, about] = FIT[want.feel][x.beat] ?? [];
    if (!fit) continue;
    const near = Math.abs(Math.log2(x.bpm / want.bpm));
    const half = Math.abs(Math.log2(x.bpm / 2 / want.bpm));
    const why = [about];
    if (same) why.push('та сама тональність');
    if (near < 0.25) why.push('схожий темп'); else if (half < 0.25) why.push('удвічі швидший: рахуй через долю');
    out.push({ track: x, score: fit + (same ? 1.5 : 0) + (near < 0.25 ? 1 : half < 0.25 ? 0.3 : -Math.min(near, half)), why: why.filter(Boolean) });
  }
  const seen = new Set();
  return out.sort((a, b) => b.score - a.score).filter(({ track: { style } }) => !seen.has(style) && seen.add(style)).slice(0, 3);
}
