// Уроки гітари: бокси пентатоніки, лики, вертушки, секвенції, ритм і імпровізація (блюз і метал).
// Один запис прикладу — і табулатура, і підсвітка на грифі, і звук. Формат:
//   «B8b10~/2» — струна, лад, бенд до 10-го, вібрато, 2 долі; h/p/s/r — хамер, пул, слайд, відпускання;
//   «.» — palm mute, «x» — глухий удар, «q» — бенд ще до удару, «+» — разом, «-» — пауза, «@Am7» — акорд, «1t» — третина долі;
//   «A5g7» — короткий заїзд слайдом з 5-го, «b8.5» — підтяжка на чверть тону.
// src: [сторінка, що саме звідти]: all — ноти й ритм, notes — ноти (ритм наш), idea — прийом, form — лади. Без src — вправа, складена для курсу.

export const TUNING = { E: 40, A: 45, D: 50, G: 55, B: 59, e: 64 };
export const STRINGS = ['e', 'B', 'G', 'D', 'A', 'E'];
const LOW_FIRST = ['E', 'A', 'D', 'G', 'B', 'e'];
const T = 1 / 3;

const SHAPES = {
  Am7: ['E5', 'A7', 'D5', 'G5', 'B5', 'e5'],
  Dm7: ['A5', 'D7', 'G5', 'B6', 'e5'],
  F9: ['A8', 'D7', 'G8', 'B8', 'e8'],
  E9: ['A7', 'D6', 'G7', 'B7', 'e7'],
};

const beats = (s) => (s.endsWith('t') ? Number(s.slice(0, -1)) * T : Number(s));

function parsePart(part) {
  const out = [];
  const re = /([hpsrt]?)(?:(\d+)g)?(\d+|x)(?:([bq])(\d+(?:\.5)?))?(~?)(\.?)(?:\/([\d.]+t?))?/y;
  re.lastIndex = 1;
  while (re.lastIndex < part.length) {
    const m = re.exec(part);
    if (!m) throw new Error(`Нота не читається: ${part}`);
    out.push({
      dur: m[8] ? beats(m[8]) : null,
      note: { s: part[0], f: m[3] === 'x' ? 0 : Number(m[3]), dead: m[3] === 'x', tech: m[1], grace: m[2] ? Number(m[2]) : null, bend: m[5] ? Number(m[5]) : null, pre: m[4] === 'q', vib: Boolean(m[6]), pm: Boolean(m[7]) },
    });
  }
  return out;
}

/** Рядок нот → колонки { t, dur, notes }: t і dur — у долях. */
export function parse(seq, d = 0.5) {
  const cols = [];
  let t = 0;
  for (const token of seq.trim().split(/\s+/)) {
    const rest = token.match(/^-(?:\/([\d.]+t?))?$/);
    if (rest) { const dur = rest[1] ? beats(rest[1]) : d; cols.push({ t, dur, notes: [] }); t += dur; continue; }
    const chord = token.match(/^@(\w+?)(?:\/([\d.]+t?))?$/);
    const parts = chord ? SHAPES[chord[1]].map((n) => parsePart(chord[2] ? `${n}/${chord[2]}` : n)) : token.split('+').map(parsePart);
    for (let i = 0; i < parts[0].length; i++) {
      const dur = parts.find((p) => p[i].dur)?.[i].dur ?? d;
      cols.push({ t, dur, notes: parts.map((p) => p[i].note), chord: i === 0 ? chord?.[1] : undefined });
      t += dur;
    }
  }
  return cols;
}

export const lengthOf = (cols) => { const last = cols[cols.length - 1]; return Math.ceil((last.t + last.dur) / 4 - 1e-6) * 4; };

// ---------- звідки приклад ----------

const PAGE = {
  chalk: ['Guitar Chalk', 'https://www.guitarchalk.com/blues-guitar-licks-beginners/'],
  london: ['London Guitar Institute', 'https://www.londonguitarinstitute.co.uk/7-easy-blues-licks-for-beginners/'],
  truefire: ['TrueFire', 'https://truefire.com/learn/pentatonic-scale-chart-for-guitar'],
  bar12: ['12bar.de', 'https://12bar.de/cms/tutorial/blues-licks/'],
  metal: ['Guitar Metal', 'https://www.guitarmetal.com/pentatonic-minor-blues-scale-guitar-lick-2/'],
  rock: ['Fundamental Changes', 'https://www.fundamental-changes.com/creating-memorable-solos-with-fast-rock-licks-on-guitar/'],
  ch1: ['guitar.ch', 'https://www.guitar.ch/en/guitars/licks/pentatonic-blues-licks-1-5.html'],
  ch11: ['guitar.ch', 'https://www.guitar.ch/en/guitars/licks/pentatonic-blues-licks-11-15.html'],
  ch31: ['guitar.ch', 'https://www.guitar.ch/en/guitars/licks/pentatonic-blues-licks-31-35.html'],
  ch21: ['guitar.ch', 'https://www.guitar.ch/en/guitars/licks/pentatonic-blues-licks-21-25.html'],
  ch41: ['guitar.ch', 'https://www.guitar.ch/en/guitars/licks/pentatonic-blues-licks-41-45.html'],
  ch46: ['guitar.ch', 'https://www.guitar.ch/en/guitars/licks/pentatonic-blues-licks-46-50.html'],
  unison: ['Guitar Music Theory', 'https://www.guitarmusictheory.com/lead-guitar-unlocked-chapter-12-two-note-firepower-double-stops-unison-bends/'],
  shift: ['Craig Bassett', 'https://www.craigbassett.co.nz/rock-guitar-lick-15-minor-pentatonic-position-shifting/'],
  bends: ['Guitar Player', 'https://www.guitarplayer.com/technique/string-bending-the-one-hour-workout'],
  onefret: ['Guitar World', 'https://guitarworld.com/lessons/bent-out-shape-improve-your-string-bends-simple-exercise'],
  bendvib: ['Guitar World', 'https://www.guitarworld.com/lessons/tips-precision-string-bending'],
  vibrato: ['Guitar World', 'https://www.guitarworld.com/blogs/bent-out-shape-improve-your-control-over-vibrato'],
  rests: ['Guitar World', 'https://guitarworld.com/lessons/vh1-save-music-importance-rests-and-how-use-fret-hand'],
  frethand: ['MusicRadar', 'https://www.musicradar.com/how-to/how-to-improve-your-fret-hand-muting-on-guitar'],
  major: ['Yamaha', 'https://hub.yamaha.com/guitars/g-how-to/a-guitarists-guide-to-major-and-minor-pentatonic-scales'],
  changes: ['Guitar World', 'https://guitarworld.com/lessons/techniques/how-to-get-out-of-the-pentatonic-rut'],
  mix: ['Premier Guitar', 'https://www.premierguitar.com/articles/25911-blue-horizons-how-to-mix-major-and-minor-pentatonics'],
  limits: ['MusicRadar', 'https://musicradar.com/news/how-to-improvise-guitar-solos'],
  boxes: ['PentatonicBox', 'https://www.pentatonicbox.com/how-to-use-pentatonic-boxes'],
  gallop: ['Guitar World', 'https://www.guitarworld.com/lessons/gallop-rhythms-heavy-metal-guitar-part-1'],
  down: ['Guitar World', 'https://guitarworld.com/lessons/james-hetfield-downpicking'],
  riffs: ['Premier Guitar', 'https://www.premierguitar.com/lessons/rock/master-heavy-metal-rhythms'],
  shuffle: ['Guitar Player', 'https://www.guitarplayer.com/technique/how-to-play-the-blues-chords-patterns-and-fills-for-major-and-minor-blues'],
  answer: ['Acoustic Guitar', 'https://acousticguitar.com/blues-soloing-basics-learn-to-improvise-on-the-12-bar-minor-pentatonic-scale/'],
  aab: ['Premier Guitar', 'https://www.premierguitar.com/lessons/blue-horizons-the-lyric-form'],
  motif: ['Guitar World', 'https://guitarworld.com/lessons/artist-lessons/jared-james-nichols-call-and-response-blues-phrasing'],
  guide: ['Premier Guitar', 'https://www.premierguitar.com/lessons/blues/blues-guitar-playing-the-changes'],
  phrygian: ['Guitar World', 'https://guitarworld.com/lessons/metal-life-how-use-dark-sound-phrygian-mode-s-flatted-intervals'],
  harmonic: ['Guitar World', 'https://www.guitarworld.com/lessons/harmonic-minor-and-beyond-great-scales-heavy-metal-guitar-playing'],
};
const from = (page, how, x) => ({ ...x, src: [...PAGE[page], how] });

// ---------- бокси ----------

const box = (n, frets, fingers, tip) => ({ n, frets, fingers, tip });
/** frets і fingers — від товстої струни до тонкої, по дві ноти на струні (Am). */
export const BOXES = [
  box(1, [[5, 8], [5, 7], [5, 7], [5, 7], [5, 8], [5, 8]], [[1, 4], [1, 3], [1, 3], [1, 3], [1, 4], [1, 4]],
    'Головні точки для соло: бенди {G7→9} і {B8→10}, вібрато на {e5} та {B5}.'),
  box(2, [[8, 10], [7, 10], [7, 10], [7, 9], [8, 10], [8, 10]], [[2, 4], [1, 4], [1, 4], [1, 3], [2, 4], [2, 4]],
    'Наймелодійніший бокс. На {B10} (тоніка) вібрато роби безіменним, трохи зсунувши руку.'),
  box(3, [[10, 12], [10, 12], [10, 12], [9, 12], [10, 13], [10, 12]], [[1, 3], [1, 3], [1, 3], [1, 4], [1, 4], [1, 3]],
    'На третій струні рука з\'їжджає на лад назад, на другій повертається. Без нього не дійти до верхніх боксів.'),
  box(4, [[12, 15], [12, 15], [12, 14], [12, 14], [13, 15], [12, 15]], [[1, 4], [1, 4], [1, 3], [1, 3], [2, 4], [1, 4]],
    'Рука стоїть там, де в іншій тональності був би бокс 1. Не сплутай: орієнтир один — де тоніка ({A12} і {G14}).'),
  box(5, [[15, 17], [15, 17], [14, 17], [14, 17], [15, 17], [15, 17]], [[2, 4], [2, 4], [1, 4], [1, 4], [2, 4], [2, 4]],
    'Верхня тоніка {e17} з вібрато — добра вершина соло. Та сама форма стоїть і одразу під боксом 1.'),
];

/** 12 нот боксу знизу вгору: [струна, лад]. */
export const boxNotes = (b, shift = 0) => LOW_FIRST.flatMap((s, i) => b.frets[i].map((f) => [s, f + shift]));

/** Усі 12 мінорних тональностей від A вгору: номер у списку — на скільки ладів зсунуті форми. */
export const KEYS = ['Am', 'B♭m', 'Bm', 'Cm', 'C#m', 'Dm', 'E♭m', 'Em', 'Fm', 'F#m', 'Gm', 'G#m'];
const keyUp = (key) => Math.max(0, KEYS.indexOf(key));
/** Тоніка: 0 — C … 11 — B. */
export const tonicOf = (key) => (9 + keyUp(key)) % 12;
/** Форма боксу: вгору до 17-го ладу, а де не влазить — та сама на 12 ладів нижче. */
export const boxShift = (b, key) => { const up = keyUp(key); return up && Math.max(...b.frets.flat()) + up > 17 ? up - 12 : up; };
/** Приклад стає поруч зі своїм боксом; широкий, що не влазить униз, лишається вгорі (на грифі 22 лади). */
function seqShift(seq, b, key) {
  const up = keyUp(key);
  if (!up) return 0;
  const f = fretsOf(seq);
  const [lo, hi] = [Math.min(...f), Math.max(...f)];
  if (lo + up - 12 < 0) return up;
  if (hi + up > 17) return up - 12;
  const all = b.frets.flat();
  const mid = (Math.min(...all) + Math.max(...all)) / 2 + boxShift(b, key);
  const far = (n) => Math.abs((lo + hi) / 2 + n - mid);
  return far(up) <= far(up - 12) ? up : up - 12;
}

export function shiftSeq(seq, n) {
  return n ? seq.replace(/(\/[\d.]+t?)|(\d+(?:\.5)?)/g, (m, dur, fret) => (dur ? m : String(Number(fret) + n))) : seq;
}
const NOTE = ['C', 'C#', 'D', 'E♭', 'E', 'F', 'F#', 'G', 'G#', 'A', 'B♭', 'B'];
const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** Назви 12 нот, як їх пишуть у цій тональності: у Fm — A♭, у C#m — G#. */
export const noteNames = (key) => (/^(B♭|C|D|E♭|F|G)m$/.test(key) ? FLAT : /#/.test(key) ? SHARP : NOTE);
/** Підказка під тональність: {B10}, {G7→9}, {7→9} — точки грифа (екран малює їх плашками), {n:D→E} — назви нот. */
export const shiftNote = (note, n, key = 'Am') => note.replace(/\{(n:)?([^}]+)\}/g, (m, names, x) => (names
  ? x.replace(/[A-G][#♭]?/g, (k) => noteNames(key)[(NOTE.indexOf(k) + n + 12) % 12]) : `{${x.replace(/\d+/g, (f) => String(Number(f) + n))}}`));
/** Затиснуті лади: вершина бенда — не лад, її палець не торкається. */
const fretsOf = (seq) => [...seq.replace(/\/[\d.]+t?|[bq][\d.]+/g, '').matchAll(/\d+/g)].map(Number);

const join = (list) => list.map(([s, f]) => `${s}${f}`).join(' ');
const windows = (notes, n) => Array.from({ length: notes.length - n + 1 }, (_, i) => notes.slice(i, i + n));

/** Секвенції — правило, а не цифри: той самий рисунок у будь-якому боксі. */
function sequences(up) {
  const down = [...up].reverse();
  const legato = [];
  for (let g = 0; g < 4; g++) for (let k = 0; k < 3; k++) { const i = (g + k) * 2; legato.push(`${down[i][0]}${down[i][1]}p${down[i + 1][1]}`); }
  return [
    { id: 's1', name: 'Трійки вгору', seq: windows(up, 3).map(join).join(' '), d: T, bpm: 60, goal: 80, st: 'alt', note: 'Три ноти вперед, дві назад. Акцент на першій ноті кожної трійки.' },
    { id: 's2', name: 'Трійки вниз', seq: windows(down, 3).map(join).join(' '), d: T, bpm: 60, goal: 80, st: 'alt', note: 'Те саме згори: фраза «падає» до тоніки.' },
    { id: 's3', name: 'Четвірки вгору', seq: windows(up, 4).map(join).join(' '), d: 0.25, bpm: 60, goal: 90, st: 'alt', note: 'Чотири ноти на клік, кожна група починається ударом униз.' },
    { id: 's4', name: 'Четвірки вниз', seq: windows(down, 4).map(join).join(' '), d: 0.25, bpm: 60, goal: 90, st: 'alt', note: 'Звична для металу фраза-спуск. Кожна група починається ударом униз.' },
    { id: 's5', name: 'Через ноту', seq: up.slice(0, -2).map((n, i) => join([n, up[i + 2]])).join(' '), d: 0.5, bpm: 60, goal: 80, st: 'alt', note: 'Ноти не підряд, а через одну: звучить стрибуче, зовсім не як гама.' },
    { id: 's6', name: 'Шістки легато', seq: legato.join(' '), d: 1 / 6, bpm: 50, goal: 80, note: 'Медіатор б\'є лише першу ноту на струні. Нота від pull-off не тихіша за ноту від медіатора.' },
  ];
}

/** Вертушки, що переносяться в будь-який бокс; 4 і 5 тримаються на бенді свого боксу. */
function wheels(b, up) {
  const [Glo, Ghi, Blo, Bhi, elo, ehi] = up.slice(6);
  const rep = (s, n = 4) => Array(n).fill(s).join(' ');
  const list = [
    { id: 'v1', name: 'Трійка e–B', seq: rep(`e${ehi[1]}p${elo[1]} B${Bhi[1]}`), d: T, bpm: 80, goal: 110, st: 'alt', note: 'Рок-вертушка на двох струнах. Удар униз на першій струні, вгору — на другій.' },
    { id: 'v2', name: 'Трійка B–G', seq: rep(`B${Bhi[1]}p${Blo[1]} G${Ghi[1]}`), d: T, bpm: 80, goal: 110, st: 'alt', note: 'На струну нижче — темніше й блюзовіше. Двічі перша вертушка, двічі ця — і вже є рух.' },
    { id: 'v3', name: 'Четвірка з хамером', seq: rep(`e${elo[1]}h${ehi[1]}p${elo[1]} B${Bhi[1]}`), d: 0.25, bpm: 70, goal: 110, st: 'alt', note: 'Медіатор б\'є лише двічі на чотири ноти. Тому її легко розігнати.' },
    { id: 'v6', name: 'Каскад-шістка', seq: rep(`e${ehi[1]}p${elo[1]} B${Bhi[1]}p${Blo[1]} G${Ghi[1]}p${Glo[1]}`), d: 1 / 6, bpm: 50, goal: 80, note: 'Швидкий каскад на три струни. Складне місце — стрибок з третьої струни назад на першу.' },
  ];
  if (b.n === 1) list.splice(3, 0,
    from('chalk', 'all', { id: 'v4', name: 'Бенд по колу', seq: rep('G7b9 B5 B8'), move: true, d: T, bpm: 70, goal: 80, note: '{B5} — та сама нота, що й вершина бенда: перевіряй себе щоразу. Бенд безіменним, відпускай тихо, поки звучить друга струна.' }),
    from('chalk', 'all', { id: 'v7', name: 'Бенд у шістнадцятих', seq: `${rep('G7b9 B5 B8p5', 3)} G7b9 B5 B8b10 -`, move: true, d: 0.25, bpm: 60, goal: 90, note: 'Чотири ноти на долю, тричі те саме, а вчетверте — бенд {B8→10} і пауза. Без вказівного баре на {B5} не встигнеш.' }));
  if (b.n === 2) list.splice(3, 0, { id: 'v5', name: 'Бенд-реліз', seq: rep('B8b10r8 e8'), move: true, d: T, bpm: 60, goal: 80, note: 'Один удар: бенд до тоніки, відпустив, потім перша струна. Звучить як стогін.' },
    from('chalk', 'all', { id: 'v8', name: 'Тріоль із хамером', seq: rep('B8h10 e8'), move: true, d: T, bpm: 80, goal: 120, note: 'Вказівний лежить на {B8} і {e8} разом, хамер безіменним у тоніку {B10}.' }));
  return list;
}

const L = (id, role, name, seq, note) => ({ id, name: `${id} · ${role}`, sub: name, seq, move: true, d: 0.5, bpm: 80, note });
const LICKS = {
  1: [
    from('ch1', 'all', L('1.1', 'Питання', 'Бенд і верхня тоніка', 'G7b9/1t B5/1t e5/1t B8b10~/3', 'Два бенди безіменним, середній і вказівний допомагають штовхати. Перший — у {n:E}, другий — у тоніку {n:A}, і її тримай з вібрато.')),
    from('ch1', 'all', L('1.2', 'Відповідь', 'Згори в тоніку', 'e5/1t B8/1tp5/1t B8b10~/3', 'Кінець той самий, що в 1.1, а початок іде згори. {B8→10} — тоніка {n:A}: три долі рівного вібрато.')),
    from('chalk', 'all', L('1.3', 'Прийом', 'Три бенди підряд', 'e5 B5 e8b10/1 e8b10/1 e8b10 e5~', 'Перші два бенди — на цілу долю, третій удвічі коротший. Кожен має дійти до тієї самої висоти.')),
    from('chalk', 'all', L('1.4', 'Прийом', 'Спуск із pull-off', 'e8p5 B8p5 G7b9/1 G5~/1', 'Медіатор б\'є раз на струну. Після швидких восьмих — дві ноти по цілій долі: не квапся.')),
    from('london', 'all', L('1.5', 'Відповідь', 'Низ із подвійною нотою', 'A5g7/1 D5 D7 G5+B5/1 D7/1', 'Перша нота — слайдом {A5} → {A7}. {G5} і {B5} бери одним пальцем разом.')),
    from('bar12', 'notes', L('1.6', 'Фраза', 'Ціла фраза з відповіддю', 'B5 e8b10/1 e5 B5 B8b10/1 e5 G7b9r7/.25p5/.25 D7 G5 D7~/2', 'Такт питання, такт відповіді. На сторінці вона записана на 12-му ладу.')),
    from('london', 'all', L('1.7', 'Пасаж', 'Спуск через усі струни', 'e8/.25 e5/.25 B8/.25 B5/.25 G7/.25 B8/.25 B5/.25 G7/.25 G5/.25 D7/.25 G7/.25 G5/.25 D7/.25 D5/.25 A7/.25 D7/.25 D5/.25 A7/.25 A5/.25 E8/.25 E5/1 -/2', 'Шістнадцяті: чотири ноти на долю, весь бокс згори донизу з «петлями» назад.')),
  ],
  2: [
    from('ch11', 'all', L('2.1', 'Питання', 'Бенд і спуск із відскоком', 'e10b12/1 e8/.25 B10/.25 G9 B10/1 B8b10/1 B10~/4', 'Бенд {e10→12} безіменним. Далі тоніка {B10} тричі: просто, потім бендом із {B8}, потім довга з вібрато.')),
    from('ch11', 'all', L('2.2', 'Відповідь', 'Спуск на октаву', 'e10b12 e8 B10/.75 G9/.25 B8/.25 B10/.25 D10 D7~/1', 'Починається як 2.1, а падає на октаву нижче — у тоніку {D7}. {B10} тримай трохи довше: у цьому весь ритм фрази.')),
    from('chalk', 'all', L('2.3', 'Відповідь', 'У дусі Б. Б. Кінга', 'e8b8.5 e8b8.5/1 B10 B8 G9/.25p7/.25 B10~/1', 'Дві ледь помітні підтяжки {e8} на чверть тону, спуск — і тоніка {B10} з вібрато. Друга нота триває цілу долю.')),
    from('chalk', 'all', L('2.4', 'Прийом', 'Як слайд-гітара', 'G7g9/1t B8/1t G9/2t B8/1t G9/1t e8b8.5/1 B10~/1', 'Заїдь слайдом у {G9} середнім пальцем, вказівний на {B8}: обидві ноти хай дзвенять разом.')),
    from('london', 'all', L('2.5', 'Зв\'язка 2→1', 'Вийшов і повернувся', 'G7g9/1 B8 G9g7/1 G5 D7/1', 'Слайд угору в бокс 2, слайд униз назад — і тоніка {D7} у боксі 1. {G7} починається між долями й тягнеться через третю.')),
    from('truefire', 'notes', L('2.6', 'Зв\'язка 1→2', 'Підйом із бендом', 'D5 D7 G5 G7/.25s9/.25 B8 B10 B10 e8 e10b12~/4', 'Слайд {7→9} по третій струні переводить у бокс 2, вершина — довгий бенд {e10→12}.')),
  ],
  3: [
    from('ch21', 'all', L('3.1', 'Питання й відповідь', 'Дві тоніки', '-/.5 D10 A12 B10~/2.5 -/.5 D10 A12 A12~/2.5', 'Початок однаковий, кінець різний: спершу верхня тоніка {B10}, потім нижня {A12}. Фраза починається з паузи. На сторінці — лик 21.')),
    from('ch21', 'all', L('3.2', 'Прийом', 'Бенди трійками', 'G12b14/1t B10/1t B10/1t G12b14/1t B10/1t B10/1t G12/1tp9/1t D10/1t A12/1 G12b14/1t B10/1t B10/1t G12b14/1t B10/1t B10/1t G12b14/1t B10/1t B13/1t e10/1', '{B10} — та сама нота, що й вершина бенда {G12→14}: звіряй висоту. Бенд безіменним, {B10} вказівним. На сторінці — лик 25.')),
    from('unison', 'all', L('3.3', 'Прийом', 'Унісон-бенди вгору', 'G7b9+B5/2 G10b12+B8/2 G12b14+B10/4 B11b13+e8/2 B13b15+e10/2 B15b17+e12/4', 'Верхня нота стоїть, нижню підтягуєш до неї, доки не зіллються. Чути «хвилі» — недотягнув. У боксі 3 — {G12} з {B10} і {B13} з {e10}, решта веде по грифу вгору.')),
    from('ch21', 'all', L('3.4', 'Прийом', 'Слайд у тріолях', 'G9g12/1t B10/1t B10/1t G9g12/1t B10/1t B10/1t D10 A12/1.5 G9g12/1t B10/1t B10/1t G9g12/1t B10/1t B10/1t B13 B10/1.5', 'Початок тактів однаковий, кінець різний: спершу нижня тоніка {A12}, потім верхня {B10}. Звідки заїжджати слайдом, в уроці не вказано — тут від {G9}.')),
    from('ch21', 'all', L('3.5', 'Пасаж', 'Угору через усі струни', '-/.25 E12/.25 A10/.25 A12/.25 D10 D10 A12/.25 G12/.25 B10/.25 B13/.25 e12 e12 B10/2 -/2', 'Шістнадцяті й восьмі впереміш: рахуй «1 · і ·». Зупинись на тоніці {B10}. На сторінці — лик 23.')),
  ],
  4: [
    from('ch31', 'all', L('4.1', 'Фраза', 'Одна нота на двох струнах', 'B15b17 e12 e12 B15b17 e12 e12 B15b17 e12 B15b17 e12 B15 B13/.25 G12/.25 G14~/2', 'Бенд {B15→17} і {e12} — та сама нота {n:E}: слухай, чи збігаються. Рахунок по три восьмі ламає рівний такт.')),
    from('ch31', 'all', L('4.2', 'Відповідь', 'Подвійні ноти', 'e12+B13 e12+B13 e12+B13 e12+B13 G14 G12 G14 e12+B13/1.5 e12+B13 G14~/2.5', '{e12} і {B13} бери разом: вказівний і середній. Між ними відповідає тоніка {G14}.')),
    from('truefire', 'notes', L('4.3', 'Прийом', 'Бенд і довгий спуск', 'e15b17/1 e15p12 B13 G14 G12 D14s12~/4', 'Бенд на цілу долю, потім донизу по одній-дві ноти на струні. Закінчення відкрите: проситься відповідь 4.2.')),
    from('ch31', 'all', { ...L('4.4', 'Пасаж', 'Блюзова нота по колу', 'D12h13 G12 D12h13 G12 D12h13 G12 D12 G12 G14/1.25 D12h13 G12 D12h13 G12 D12h13 G12 D13p12 A12~/1.25', '{D13} — {n:E♭}, блюзова нота: її торкаєшся хамером і йдеш далі. Перший такт кінчається на тоніці {G14}, другий — на {A12}, октавою нижче.'), d: 0.25 }),
    from('truefire', 'notes', L('4.5', 'Питання', 'Рівний спуск', 'e12 e15 e12 B15 B13 G14 G12 D14~', 'Вісім рівних восьмих. Остання нота — {n:E}, не тоніка: фраза чекає на продовження.')),
  ],
  5: [
    from('ch41', 'all', L('5.1', 'Фраза', 'Довга нота вгорі', 'D17 G14 B17~/2 B17 B15 G17b18/1 B17 G14~/2.5', 'Вершина — {B17}, дві долі з вібрато. Бенд {G17→18} лише на півтону. В уроці вона в Am біля 2–5-го ладу.')),
    from('ch41', 'all', L('5.2', 'Відповідь', 'Риф унизу', 'A3b4/1 G2+D2 G5+D5/1.5 G2+D2/1 A3b4/1 G2+D2 E5/1.5 -/1', 'Бенд {A3→4} на півтону, далі дві струни одним пальцем. Кінець — низька тоніка {E5} і пауза.')),
    from('ch41', 'all', L('5.3', 'Відповідь', 'Блюзова підтяжка', 'G5b6/1 B5 G5b6/1 B5 G5b6/1 B5 G5 G2 D5 G2~/2', 'Бенд {G5→6} лише на півтону: між мінором і мажором, звідси й блюзовий відтінок. Кінець — тоніка {G2}. На сторінці — лик 42.')),
    from('shift', 'all', { ...L('5.4', 'Зв\'язка 1→5→4', 'Спуск через бокси', 'e8p5 B8 B5 e5 B8 B5 B3 B5p3 G5 G2 B3 G5 G2 G0 G2p0 D2 D0 G0 D2 D0 A3 A0 A3s5 G2 -/1', 'Той самий хід із 8 нот тричі, щоразу боксом нижче. В уроці він у Em від 15-го ладу. В Am починається з 8-го, тому внизу з\'являються відкриті струни.'), d: 0.25 }),
    from('ch46', 'all', L('5.5', 'Прийом', 'Бенд і подвійні ноти', 'G5b7 e5+B5 e5+B5 G5b7 e5+B5 e5+B5 G5b7 e5+B5 G5b7 e5+B5 e5+B5 e3+B3/1 e3+B3 D5/1', 'Рок-н-рольний хід. {e5} і {B5} — одним пальцем, бенд {G5→7} — іншим. Акцент зсувається: група з трьох восьмих у такті на чотири. На сторінці — лик 46.')),
    from('ch46', 'all', L('5.6', 'Відповідь', 'Спуск подвійними нотами', 'e3g5+B3g5 e3g5+B3g5 e3+B3 G5+D5/1 G5+D5 G2+D2/1 e3g5+B3g5 e3+B3 G5+D5 G2+D2/1.5 -/1', 'Уся фраза — по дві сусідні струни одним пальцем. Верхню пару бери слайдом. Кінець — тоніка {G2}. На сторінці — лик 47.')),
  ],
};

/** Перехід: фраза в одному боксі, на 4-й долі слайд, з нового такту — вже в іншому, кінець — тоніка. */
const M = (a, b, seq, note) => ({ id: `m${a}${b}`, name: `${a} → ${b}`, sub: note[0], way: [a, b], seq, d: 0.5, bpm: 70, note: note[1] });
const MOVES = {
  1: [M(1, 2, 'D5 D7 G5 G7 B5 B8 G7s9 B8 B10 e8 e10 B10~/2', ['вгору', 'Безіменний їде по третій струні {7→9}, і вказівний уже стоїть на {B8}.']),
    M(2, 1, 'e10 e8 B10 B8 e8 B8 G9s7 G5 D7 D5 G5 D7~/2', ['вниз', 'Той самий шлях назад: безіменний {9→7}, далі вказівний на {G5}.'])],
  2: [M(2, 3, 'D7 D10 G7 G9 B8 B10 G9s12 B10 B13 e10 e12 B10~/2', ['вгору', 'Довгий слайд {9→12} безіменним. Дивись на лад, куди їдеш, а не на палець.']),
    M(3, 2, 'e12 e10 B13 B10 B13 B10 G12s9 G7 D10 G7 D10 D7~/2', ['вниз', 'Слайд {12→9} безіменним, вказівний лягає на {G7}. Кінець — нижня тоніка {D7}.'])],
  3: [M(3, 4, 'D10 D12 G9 G12 B10 B13 G12s14 B13 B15 e12 B13 G14~/2', ['вгору', 'Слайд {12→14} приводить одразу в тоніку {G14}.']),
    M(4, 3, 'e15 e12 B15 B13 e12 B13 G14s12 G9 D12 D10 D12 A12~/2', ['вниз', 'З тоніки {G14} слайд {14→12}, далі вниз до тоніки {A12}.'])],
  4: [M(4, 5, 'G12 G14 B13 B15 e12 B15 e15s17 e15 B17 B15 G17 G14~/2', ['вгору', 'Слайд {15→17} по першій струні у верхню тоніку {e17}.']),
    M(5, 4, 'G14 G17 B15 B17 e15 B17 e17s15 e12 B15 B13 B15 G14~/2', ['вниз', 'З верхньої тоніки {e17} слайд {17→15}, далі вказівний на {e12}.'])],
  5: [M(5, 1, 'E3 E5 A3 A5 D2 D5 A5s7 D5 D7 G5 G7 D7~/2', ['вгору', 'Нижній бокс 5: слайд {5→7} по п\'ятій струні. Після нього починається бокс 1.']),
    M(1, 5, 'G7 G5 D7 D5 D7 D5 A7s5 A3 E5 E3 A3 E5~/2', ['вниз', 'Слайд {7→5} по п\'ятій струні, кінець — найнижча тоніка {E5}.'])],
};

/** Обидві форми переходу: [бокс, зсув ладів]. Бокс 5 поруч із 1 — той, що на октаву нижче. */
function wayShapes([a, b], key) {
  const pair = [a, b].map((n) => { const x = BOXES[n - 1]; return [x, a + b === 6 && n === 5 ? -12 : 0]; });
  const top = Math.max(...pair.flatMap(([x, low]) => x.frets.flat().map((f) => f + low)));
  const up = keyUp(key);
  const n = up && top + up > 17 ? up - 12 : up;
  return pair.map(([x, low]) => [x, low + n, low]);
}

export const BOX_GROUPS = [['form', 'Форма'], ['licks', 'Лики'], ['wheels', 'Вертушки'], ['seqs', 'Секвенції'], ['moves', 'Перехід']];

// Швидким ликам — повільніший початок: [темп, ціль]; решта починається з 80
const TEMPO = { 1.1: [65, 90], 1.2: [65, 90], 2.1: [65, 90], 2.2: [65, 90], 4.4: [50, 80], 1.4: [70, 100], 1.6: [70, 90], 1.7: [50, 80], 2.3: [65, 90], 2.4: [65, 90], 3.2: [60, 85], 3.4: [70, 100], 3.5: [55, 80], 5.4: [45, 80], 5.5: [70, 100], 5.6: [70, 100] };
for (const x of Object.values(LICKS).flat()) if (TEMPO[x.id]) [x.bpm, x.goal] = TEMPO[x.id];

/** Усе, що грають у боксі, у вибраній тональності. */
export function boxItems(b, group, key) {
  const up = boxNotes(b, boxShift(b, key));
  const place = (x) => {
    if (x.way) {
      const shapes = wayShapes(x.way, key);
      const n = shapes[0][1] - shapes[0][2];
      return { ...x, shapes, n, seq: shiftSeq(x.seq, n), note: shiftNote(x.note, n, key) };
    }
    const n = x.move ? seqShift(x.seq, b, key) : boxShift(b, key);
    return { ...x, n, seq: x.move ? shiftSeq(x.seq, n) : x.seq, note: shiftNote(x.note, n, key) };
  };
  if (group === 'form') {
    return [place({ src: [...PAGE.boxes, 'form'], id: 'form', name: 'Вгору-вниз', seq: join([...up, ...[...up].reverse().slice(1)]), d: 0.5, bpm: 60, goal: 100, st: 'alt', note: b.tip,
      steps: ['Вгору-вниз під клік, один лад — один палець', 'Зупинись на кожній тоніці з вібрато', 'Дві хвилини імпровізації лише в цьому боксі', 'Те саме із заплющеними очима — бокс вивчено'] })];
  }
  const list = { licks: LICKS[b.n], wheels: wheels(b, up), seqs: sequences(up), moves: MOVES[b.n] }[group];
  return list.map(place);
}

// ---------- ритм ----------

/** Пальці лівої руки до SHAPES, у тому ж порядку струн; однакові на одному ладу — баре. */
const CHORD_HAND = { Am7: [1, 3, 1, 1, 1, 1], Dm7: [1, 3, 1, 2, 1], F9: [2, 1, 3, 3, 3], E9: [2, 1, 3, 3, 3] };
/** Пальці для нот одного удару: акорд — за формою, квінта — 1 і 3, відкрита струна — 0, одиночні — з item.hand. */
export function handOf(item, notes) {
  const id = notes.map((n) => `${n.s}${n.f}`).join(' ');
  const chord = Object.keys(SHAPES).find((k) => SHAPES[k].join(' ') === id);
  if (chord) return CHORD_HAND[chord];
  const low = Math.min(...notes.filter((n) => n.f).map((n) => n.f));
  return notes.map((n) => {
    if (n.dead) return null;
    if (!n.f) return 0;
    if (notes.length === 1) return item.hand?.[id] ?? null;
    // Поруч із відкритою струною: 2-й лад — вказівний, 4-й — безіменний
    return notes.some((x) => !x.f) ? (n.f > 2 ? 3 : 1) : n.f === low ? 1 : 3;
  });
}

const gallop = (c, n = 1) => Array(n).fill(`${c}/.5 ${c} ${c}`).join(' ');
const FORM = ['Am7', 'Dm7', 'Am7', 'Am7', 'Dm7', 'Dm7', 'Am7', 'Am7', 'F9', 'E9', 'Am7', 'E9'];

const SHUFFLE = { A: 'A0+D', D: 'D0+G', E: 'E0+A' };
const shuffleBar = (c) => Array(2).fill([2, 4].map((f) => `${SHUFFLE[c]}${f}/2t ${SHUFFLE[c]}${f}/1t`).join(' ')).join(' ');
const MAJOR = ['A7', 'D7', 'A7', 'A7', 'D7', 'D7', 'A7', 'A7', 'E7', 'D7', 'A7', 'E7'];

export const RHYTHM = {
  blues: [
    { id: 'rb1', name: '12 тактів', seq: FORM.map((c) => `@${c}/4`).join(' '), bpm: 55, chords: FORM, tone: 'clean', form: true, note: 'Мінорний блюз в Am. Рахуй такти вголос; серце форми — такти 9–10 (F9 → E9). Загубився — почни квадрат спочатку.' },
    { id: 'rb2', name: 'Арпеджіо', seq: Array(4).fill('A7 D5 G5').join(' '), d: T, bpm: 55, chords: ['Am7'], tone: 'clean', ring: true, hand: { A7: 3, D5: 1, G5: 1 }, note: 'Три ноти на долю, 12/8. Головне — не поспішати між кліками.' },
    { id: 'rb3', name: 'Удари на 2 і 4', seq: Array(2).fill('Ex+Ax+Dx+Gx/1 @Am7/1t -/2t').join(' '), bpm: 60, chords: ['Am7'], tone: 'clean', note: 'На 1 і 3 — глухий шльопок, на 2 і 4 — короткий акорд, одразу погасити лівою.' },
    { id: 'rb4', name: 'F9 → E9', seq: '@F9/4 @E9/4 @Am7/4 @E9/4', bpm: 55, chords: ['F9', 'E9', 'Am7', 'E9'], tone: 'clean', note: 'Та сама форма з\'їжджає на лад. Рука йде на новий акорд до долі, а не на ній.' },
    { id: 'rb5', name: 'Розворот', seq: 'E5/1 E3/1 E1/1 E0/1 @E9/4', bpm: 55, chords: ['Am7', 'E9'], tone: 'clean', hand: { E5: 3, E3: 1, E1: 1 }, note: 'Такти 11–12: бас спускається A–G–F–E і повертає на початок квадрата.' },
    { id: 'rb6', name: 'Шафл', seq: Array(2).fill('A0+D2/2t A0+D2/1t A0+D4/2t A0+D4/1t').join(' '), bpm: 90, chords: ['A7'], tone: 'crunch', st: 'down', note: '«Да-ба, да-ба»: довга й коротка. Чергуються квінта (2-й лад, вказівний) і секста (4-й, безіменний). Усі удари вниз.' },
    { id: 'rb7', name: 'Шафл на 12 тактів', seq: MAJOR.map((c) => shuffleBar(c[0])).join(' '), bpm: 90, goal: 120, chords: MAJOR, tone: 'crunch', st: 'down', form: true, note: 'Мажорний блюз в A. Той самий рисунок переїжджає на інші струни. D на другому такті — «швидка зміна»: в інших піснях там лишається A.' },
    { id: 'rb8', name: 'Фанк-блюз', seq: Array(2).fill('@E9/.5 Ax+Dx+Gx/.25 Ax+Dx+Gx/.25 -/.5 @E9/.25 Ax+Dx+Gx/.25 Ax+Dx+Gx/.5 @E9/.5 -/.25 @E9/.25 @E9/.5').join(' '), bpm: 70, goal: 95, chords: ['E9'], tone: 'clean', feel: 'metal', note: 'Рівні шістнадцяті, без свінгу. Права рука ходить без зупинки, а ліва вирішує: притиснула — акорд, послабила — глухий клац.' },
  ],
  metal: [
    { id: 'rm1', name: 'Даунпікінг', seq: Array(8).fill('E0.+A2.').join(' '), bpm: 100, goal: 140, chords: ['E5'], st: 'down', note: 'Тільки вниз, рух короткий, з кисті. Рука кам\'яніє — мінус 10 bpm.' },
    { id: 'rm2', name: 'Галоп', seq: gallop('E0.', 4), d: 0.25, bpm: 80, goal: 140, chords: ['E5'], st: 'g16', note: '«Та — да-да»: довга й дві короткі. Три рівні ноти — це вже тріоль, а не галоп.' },
    { id: 'rm9', name: 'Зворотний галоп', seq: Array(4).fill('E0. E0. E0./.5').join(' '), d: 0.25, bpm: 75, goal: 130, chords: ['E5'], st: 'g16', note: 'Дві короткі й довга: «да-да — та». Штрих вниз-вгору-вниз, після довгої рука вгору йде повз струну.' },
    { id: 'rm3', name: 'Галоп з акордами', seq: ['E0.+A2.', 'E3.+A5.', 'A3.+D5.', 'A5.+D7.'].map((c) => gallop(c)).join(' '), d: 0.25, bpm: 75, goal: 120, chords: ['E5'], st: 'g16', note: 'E5 – G5 – C5 – D5. Акорд міняється на долю, штрих не ламається.' },
    { id: 'rm4', name: 'PM ↔ відкриті', seq: `${Array(6).fill('E0.+A2.').join(' ')} E3+A5 E3+A5 ${Array(6).fill('E0.+A2.').join(' ')} E5+A7 E5+A7`, bpm: 100, goal: 130, chords: ['E5', 'E5'], st: 'down', note: 'Глухо — і раптом дзвінко. Долоня злітає рівно на двох акордах.' },
    { id: 'rm10', name: 'Акценти 3+3+2', seq: 'E0+A2 E0. E0. E0+A2 E0. E0. E0+A2 E0.', bpm: 100, goal: 140, chords: ['E5'], st: 'down', note: 'Рівні восьмі, але дзвінкі акорди — на 1-й, 4-й і 7-й. Акцент робить долоня, що злітає, а не сильніший удар.' },
    { id: 'rm5', name: 'Чаг у Drop D', seq: `${Array(8).fill('E0.+A0.+D0.').join(' ')} E3+A3+D3/1 E5+A5+D5/1 ${Array(8).fill('E0.+A0.+D0.').join(' ')} E5+A5+D5/1 E3+A3+D3/1`, d: 0.25, bpm: 85, goal: 120, chords: ['D5', 'D5'], drop: true, st: 'g16', note: 'Шоста струна на тон нижче (D), акорди одним пальцем. Глухий чаг і дзвінкі акорди — основа сучасного метал-рифу.' },
    { id: 'rm6', name: 'Педаль', seq: 'E0. E0. D5 E0. E0. D4 E0. D2', bpm: 100, goal: 140, chords: ['E5'], st: 'g8', hand: { D5: 4, D4: 3, D2: 1 }, note: 'Відкрита шоста глухо, зверху ноти мінору дзвінко. Поміняй верхні ноти — і це вже твій риф.' },
    { id: 'rm7', name: 'Хроматика', seq: 'E0. E0. E0. E0. E1+A3 E2+A4 E3+A5/1', bpm: 100, goal: 140, chords: ['E5'], st: 'down', note: 'F5 і F#5 — прохідні: важливо швидко прийти в G5.' },
    { id: 'rm11', name: 'Фригійський E5–F5', seq: 'E0. E0. E0. E0. E1+A3/1 E0+A2/1', bpm: 95, goal: 130, chords: ['E5'], st: 'down', note: 'F — на півтон вище за E. Цей півтон і дає темний, загрозливий звук: два пауер-акорди поруч — уже фригійський лад.' },
    { id: 'rm8', name: 'Риф AAAB', seq: `${Array(3).fill(`${gallop('E0.', 2)} E3+A5/1 E0+A2/1`).join(' ')} A5+D7/2 A5+D7/2`, d: 0.25, bpm: 90, goal: 130, chords: ['E5', 'E5', 'E5', 'D5'], st: 'g16', note: 'Три такти однакові, четвертий інший — найчастіша форма рифу. Склади свій за цією схемою.' },
  ],
};

// ---------- імпровізація ----------

const P = (n, name, bar, seq, chords, note) => ({ id: `b${n}`, name, bar, seq, d: T, bpm: 55, chords, note });
const Q1 = 'G5h7 B5 B8 e5 e8b10~/1.5';
const A1 = 'B8 B5 G7 G5 D7~/2';
const SOLO_BLUES = [
  'B8b10/3t B8b10/2tr8/1t B5 e5~/5t', '-/4', '-/4', 'G5 G7 G8 G7 G5 D7~/7t',
  'e8/1ts10/2t+B8/1ts10/2t e10+B10/2t e8+B8/1t G7~/6t', '-/4', '-/2t B8q10/3tr8/1t B5/1t G7/1t G5/4t', '-/4',
  'B8b10~/6t G8/2t G7/4t', 'e5/2t e4/1t B6/2t B5/1t G7~/6t', 'G5 D7~/2t e8 e5 B8 B5 G7 G5 D7 D6/2t', '@E9/4',
];

const AAB = [
  '-/2t G5/1t G7/2t B5/1t B8/2t B5/1t G7~/3t', 'G5/2t D7~/10t', '-/4', '-/4',
  '-/2t G5/1t G7/2t B5/1t B8/2t B5/1t B6~/3t', 'B5/2t G7~/10t', '-/4', '-/4',
  'B8b10~/4', 'B9~/2 B5/1 G7/1', 'G5/2t D7~/10t', '-/4',
];

export const IMPROV = {
  blues: [
    { id: 'bs', name: 'Соло на 12 тактів', seq: SOLO_BLUES.join(' '), d: T, bpm: 55, chords: FORM, form: true, note: 'Ціле соло з фраз поруч: фраза — пауза — відповідь. Паузи такі самі важливі, як ноти. Вивчив — міняй фрази місцями.' },
    { id: 'ba', name: 'Форма ААВ', seq: AAB.join(' '), d: T, bpm: 55, chords: FORM, form: true, note: 'Рядок — той самий рядок з іншим кінцем — відповідь. Після кожного рядка два такти тиші. Повтор закінчується на F: це терція Dm.' },
    { id: 'bm', name: 'Мотив і зміни', seq: 'G7/1 B5 B8 B5~/2 G7/1 B5 B8 G7~/2 B5/1 B8 e5 B8~/2 G7/1 G5 B5 D7~/2', bpm: 60, chords: ['Am7', 'Dm7', 'Am7', 'Am7'], note: 'Одна ідея, чотири вигляди: ритм той самий, міняються ноти й кінець. Візьми свій лик і зміни його так само тричі.' },
    P(1, 'Плач', 'такт 1', SOLO_BLUES[0], ['Am7'], 'Відкриває квадрат. Бенд у A — головну ноту тональності.'),
    P(2, 'Блюзова нота', 'такти 4 і 8', SOLO_BLUES[3], ['Am7'], 'Прохід через E♭ {G8} і приземлення на A. На E♭ не зупиняйся.'),
    P(10, 'Знизу й згори', '', 'G7/2t G8/1t B5~/3 B5/2t G8/1t G7~/3 G5/2t G7/1t G8/1t G7/1t G5/1t D7~/2 -/4', ['A7', 'D7', 'A7', 'A7'], 'Три дороги через E♭ {G8}: угору в E, униз у D, і вгору-вниз додому. Щоразу вона коротка, а довгою стає сусідня.'),
    P(11, 'Басова барва', '', 'D7/2t D5/1t A7/1t A6/1t A5/1t E8/1 E5~/1', ['A7'], 'Та сама E♭, але внизу {A6}. Звучить важче, ближче до рифу: так починаються багато блюзових вступів.'),
    P(12, 'E♭ у боксі 5', '', 'B15/1t B16/1t B17/1t e15/2t e17/1t e17~/2 e15/2t B17/1t B16/1t B15/1t G17/1t G14~/2', ['A7'], 'Угору до A {e17} і назад до A {G14}. Блюзова нота {B16} стоїть просто між нотами форми, рука не зсувається.'),
    P(3, 'Унісон-бенд', 'такти 1 і 3', 'G7b9+B5/4t G7b9+B5/8t', ['Am7'], 'Коли треба «закричати».'),
    P(4, 'Коробочка B.B.', 'такти 1–2', 'e12/2t e10/1t B13/2t B12b13/2tr12/1t B10~/4t', ['Am7'], 'Тоніка {B10} під вказівним, бенд лише на півтону. Це мінорний варіант: у самого Кінга тут часто є ще F#.'),
    P(5, 'Зітхання', 'після паузи', SOLO_BLUES[6], ['Am7'], 'Пре-бенд: спершу натягни струну беззвучно, потім удар і відпускай.'),
    P(6, 'Подвійні ноти', 'такт 5', SOLO_BLUES[4], ['Dm7'], 'A і D — ноти акорду Dm, тому на такті 5 звучать «вдома».'),
    P(7, 'На F9', 'такт 9', SOLO_BLUES[8], ['F9'], 'Той самий «плач», але над F: A тепер терція акорду.'),
    P(8, 'Спуск на E9', 'такти 10–11', `${SOLO_BLUES[9]} G5/2t D7~/10t`, ['E9', 'Am7'], 'G# і F — гармонічний мінор. G# — терція E9; над Am7 вона б\'ється з нотою G, тож там її не тримай.'),
    P(9, 'Розворот', 'такти 11–12', 'e8 e5 B8 B5 G7 G5 D7 D6/5t @E9/4', ['Am7', 'E9'], 'Остання нота (G#) тягне на E9 і новий квадрат.'),
    { id: 'br', name: 'Тоніки акордів', seq: ['D7', 'G7', 'D7', 'D7', 'G7', 'G7', 'D7', 'D7', 'A8', 'A7', 'D7', 'A7'].map((n) => `${n}~/4`).join(' '), bpm: 55, chords: FORM, form: true, note: 'Перший крок до гри за акордами: на кожен акорд — його тоніка. Далі грай будь-які фрази, але на перший удар акорду приходь сюди.' },
    { id: 'bg', name: 'Провідна лінія', seq: [8, 6, 8, 8, 6, 6, 8, 8, 10, 9, 8, 9].map((f) => `B${f}/4`).join(' '), bpm: 55, chords: FORM, form: true, note: 'По одній ноті на акорд, здебільшого терції й септими. Чути, як міняється гармонія. Це скелет: на нього вішай фрази.' },
    { id: 'bt', name: 'Доріжка 3–5', seq: 'E10 E12 A10 A12 D10 D12s14 G12 G14 B13 B15s17 e15 e17~/1.5', bpm: 60, goal: 90, chords: ['Am7', 'Am7'], note: 'Мінорна пентатоніка від 10-го ладу до 17-го: бокси 3, 4 і 5 одним рухом. Рука переїжджає двічі — слайдами {D12} і {B15}. Вивчив угору — грай так само вниз.' },
  ],
  metal: [
    { id: 'i1', name: 'Питання — відповідь', seq: `${Q1} -/4 ${A1} -/4`, bpm: 90, chords: ['A5', 'F5', 'G5', 'A5'], note: 'Дві прості фрази з боксу 1 і пауза між ними. Дві фрази й тиша — вже соло. Далі: питання в одному боксі, відповідь у сусідньому.' },
    { id: 'i2', name: 'Вхід — вибух — вихід', seq: 'B8b10~/2 e8p5 B8 e8p5 B8 e8p5 B8p5 e5~/8t', d: T, bpm: 90, chords: ['A5', 'F5'], note: 'Довга нота, потім вертушка, потім тоніка з вібрато. Вертушка — не довше двох тактів, одна на коло.' },
    { id: 'i3', name: 'Соло на 4 такти', seq: `${Q1} ${A1} ${Array(4).fill('e8/1tp5/1t B8/1t').join(' ')} e5~/4`, bpm: 90, chords: ['A5', 'F5', 'G5', 'A5'], note: 'Питання, відповідь, вертушка, тоніка. Заміни будь-який такт своїм ликом.' },
    { id: 'i4', name: 'Соло через бокси', seq: `${Q1} e8 e10b12/1r10 e8 B10~/1.5 G14 B13 B15b17~/3 e15 B17 B15 G17 G14~/2`, bpm: 80, chords: ['A5', 'F5', 'G5', 'A5'], note: 'По фразі в боксах 1, 2, 4 і 5. Кожен такт вище — соло росте.' },
    { id: 'i5', name: 'Діагональ', seq: 'E5 E8 A5 A7 D7 D10 G7 G9 B10 B13 e10 e12 e15 e17~/1.5', bpm: 70, chords: ['A5', 'F5'], st: 'alt', note: 'Від 5-го ладу до 17-го однією фразою, по дві струни в боксі. Потім так само вниз.' },
    { id: 'i6', name: 'Педаль в Em', seq: Array(2).fill('e12p0 e10p0 e7p0 e10p0').join(' '), d: 0.25, bpm: 70, goal: 90, chords: ['E5'], note: 'Вертушка 7: відкрита перша струна й Em зверху. Долоня глушить баси, pull-off різкий.' },
    { id: 'i7', name: 'Мінорні ноти', seq: 'B8 B6 B5 G7 G5 G4 G5 D7~/4.5', bpm: 80, chords: ['A5', 'F5'], note: 'До пентатоніки додано F {B6} і B {G4}. Через них проходять, на них не зупиняються — і це вже натуральний мінор, мелодійний метал.' },
    { id: 'i8', name: 'Гармонічний мінор', seq: 'e5/1 B8 B6 B5/1 G7/1 G5/1 G7 B5 B6~/2 e7/1 e4/1 B6 B5 G7/1 G5 B5 e4 e5~/2.5', bpm: 80, chords: ['A5', 'F5', 'E5', 'A5'], note: 'На E5 замість G грай G# {e4}: він за півтон до A і тягне додому. Щойно повернувся Am — знову звичайна G.' },
    { id: 'i10', name: 'Повтор шістками', seq: Array(4).fill('G7s8s7p5 D7 D5').join(' '), d: 1 / 6, bpm: 50, goal: 80, chords: ['A5'], note: 'Шість нот на долю, а медіатор б\'є тричі: по {G7} і двічі по четвертій струні. {G8} — блюзова нота. На сторінці це C#m на 9-му ладу, тут перенесено в Am.' },
    { id: 'i11', name: 'Спуск у E', seq: 'e17p12 B15 e12 B15 B12 B17p12 G15 B12 G15 G12 G15p12 D14 G12 D14 D12 D14p12 A14 D12 A14 A13 A12/.25s10/.25 A12b13/.5tr12/.5tp10/.5t E12~/3', d: 1 / 6, bpm: 45, goal: 75, chords: ['E5', 'E5'], note: 'Метал-пасаж через усі струни в E: на кожній парі струн той самий рисунок із шести нот. Вивчи одну шістку, решта — вона ж нижче. {A13} — блюзова нота.' },
    { id: 'i9', name: 'Фригійський в E', seq: 'e12/1 e13 e12 B15/1 B13 B12 e15/1 e13 e12 e13~/2', bpm: 80, chords: ['E5', 'F5'], note: 'Коли в рифі поруч E5 і F5, грай E мінор, але з F замість F#. На F5 зупиняйся на F.' },
  ],
};

// ---------- мажорна пентатоніка ----------

/** Та сама форма, що бокс 1 мінору, на три лади нижче: ноти A мажорної пентатоніки. */
const MAJOR_SHAPE = LOW_FIRST.flatMap((s, i) => BOXES[0].frets[i].map((f) => [s, f - 3]));
const mj = (id, name, seq, chords, note, bpm = 60) => ({ id, name, seq, d: 0.5, bpm, chords, note });
const A7_IN = 'G5g6 D7/.5 A9/1t A7/1t D7~/7t';
const E7_BAR = 'e7 e4 B5 G4 D6~/2';
const D7_BAR = 'e5 B7 G7 G5 D7~/2';
const E_END = 'G7 G5 D7 D5 A7~/2';
const A_ASK = 'G7b9/1t B5/1t e5/1t B8b10~/3';
const A_ASK2 = 'G7b9/1t B5/1t e5/1t B8/1t B5/1t G7/1t D7~/2';
const A7_HOME = 'B5/1t G5b6/1t D7/1t D4/1t A7/1t D7~/7t';
const ASK = 'G5/2t G7/1t B5/2t G7/1t B8~/2';
IMPROV.major = [
  { ...mj('j1', 'Форма', [...MAJOR_SHAPE.map(([s, f]) => s + f), ...[...MAJOR_SHAPE].reverse().slice(1, 10).map(([s, f]) => s + f)].join(' ') + ' E5~/1.5', ['A7'], 'Рука знає цю форму: це бокс 1, з\'їхавши на три лади вниз. Змінилась лише тоніка — A тепер під мізинцем {E5}, {e5} і під вказівним {G2}.'), src: [...PAGE.major, 'idea'] },
  mj('j2', 'Одна нота вирішує', 'D7/1 G5/1 B5/1 e5/1 D7/1 G6/1 B5/1 e5/1', ['A7'], 'Перший такт — мінор, у ньому C {G5}. Другий — мажор, у ньому C# {G6}. Решта нот та сама: сум і світло міняє один лад.'),
  from('changes', 'all', mj('j3', 'Фраза на A7', A7_IN, ['A7'], 'Слайд {5→6} — з мінорної ноти в мажорну. Це і є головний звук мажорного блюзу. Кінець — тоніка {D7}.')),
  from('changes', 'all', mj('j4', 'Додому на A7', A7_HOME, ['A7'], 'Те саме бендом: {G5→6} лише на півтону. {D4} — F#, шоста: від неї фраза звучить тепло.')),
  from('changes', 'all', mj('j5', 'Фраза на D7', 'B6/1ts7/1t e5/1t B7/1t G7/1t D7/1t G5~/2th7~/1t -/1', ['D7'], 'Ноти самого акорду D7: F# {B7}, A {e5}, D {G7}. Зміна акорду чутна навіть без супроводу.')),
  { ...mj('j6', 'Мажор — мінор — мажор', `${A7_IN} G7b9/1t B5/1t e5/1t B8b10~/3 ${A7_HOME} -/4`, ['A7', 'D7', 'A7', 'A7'], 'Головне правило: на A7 — мажорна, пішли на D7 — мінорна, повернулись — знову мажорна. Останній такт порожній: дай фразі відзвучати.', 55), src: [...PAGE.mix, 'idea'] },
  mj('j7', 'Такти 9–12', `${E7_BAR} ${D7_BAR} ${A7_HOME} ${E_END}`, ['E7', 'D7', 'A7', 'E7'], 'Найнапруженіше місце квадрата. На E7 зіграй G# {e4}: це терція акорду, у мінорній пентатоніці її немає. Далі той самий рисунок під D7, дім на A7 і спуск до E {A7}, який кличе новий квадрат.'),
  { ...mj('j10', 'Одне питання — три кінці', [ASK, 'G7/2t B5/1t G7~/3', ASK, 'B5/2t B8/1t B5~/3', ASK, 'G7/2t G5/1t D7~/3'].join(' '), ['A7'], 'Питання щоразу те саме, а кінець інший: D {G7} лишає двері відчиненими, E {B5} — на півдорозі, A {D7} — удома. Додай свій четвертий.') },
  mj('j11', 'Такти 1–4: початок', 'G5g6/1 B5/2t G6/1t D7~/2 G5/1 G7/2t G5/1t D7~/2 G5g6/1 B5/2t e5/1t B5~/2 G5b6/1 D7~/3', ['A7', 'D7', 'A7', 'A7'], 'Одна думка, а ноти під акорд: на A7 — C# {G6}, на D7 — C {G5}. Соло починається тихо й просто, щоб було куди рости.'),
  mj('j12', 'Такти 5–8: вершина', 'G7b9/1t B5/1t B8/1t e5~/3 e5/2t e8/1t e8b10~/3 e8b10/1 e8/2t e5/1t B8/2t B5/1t G6/1 D7~/4', ['D7', 'D7', 'A7', 'A7'], 'Лінія піднімається до бенда {e8→10} на такті 6, а далі сходить додому. Вершина одна, і до неї йдуть. Разом із «Такти 1–4» і «Такти 9–12» це вже цілий квадрат.'),
  { ...mj('j8', 'Соло на блюз в A', [A_ASK, '-/4', A_ASK2, '-/4', 'e5/1 B7 G7 G5 D7~/1.5', '-/4', A7_IN, '-/4', E7_BAR, D7_BAR, A7_HOME, E_END].join(' '), MAJOR, 'Коротке питання, такт тиші, те саме з іншим кінцем — і так до 9-го такту, де фрази йдуть підряд. Заміни спершу один такт своїм, потім два.'), form: true },
  mj('j9', 'Коробочка в мажорі', 'G11/1t B10/1t B12b14/1t B10~/3 B12b14/1 B12/1t B10/1t G11/1t B10~/2', ['A7', 'A7'], 'Коробочка B.B. Кінга в A: тоніка {B10} під вказівним, F# {G11} струною нижче. Бенд {B12→14} — на цілий тон, до C#: звідси мажорний блиск. На D7 бенд зроби на півтону, до C.'),
  { ...mj('j13', 'Квадрат 1: тихо', ['D7/2t D5/1t D7~/3', '-/4', 'D7/2t D5/1t A7~/3', '-/4', 'D7/2t D5/1t D7~/3', '-/4', 'D7/2t G5/1t G5b6/1 D7~/2', '-/4', 'D6/2t D7/1t D6~/3', 'D4/2t D5/1t D4~/3', 'A7/2t D5/1t D7~/3', '-/2 A7~/2'].join(' '), MAJOR, 'Низькі струни, три ноти й тиша. На такті 9 — G# {D6}, на такті 10 — F# {D4}: терції E7 і D7. Грай так тихо, щоб хотілося прислухатися.'), form: true },
  { ...mj('j14', 'Квадрат 2: щільніше', ['G5g6/2t B5/1t e5~/3', 'e5/2t B7/1t G7~/3', 'G5g6/2t B5/1t e5/2t B5/1t G6~/2', 'G7b9/1t B5/1t e5/1t B8b10~/3', 'e5/2t B8/1t B7/2t G7/1t G5~/2', 'G5/2t G7/1t B5/2t G7/1t D7~/2', A7_IN, '-/2 G7/2t B5/1t B8/2t B5/1t', E7_BAR, D7_BAR, 'G5g6/2t D7/1t A7/2t D5/1t D7~/2', 'G4/2t B5/1t e4~/3'].join(' '), MAJOR, 'Пауз менше, регістр вищий, з\'явилися бенди. Такт 8 без крапки: фраза сама тягне в E7. Останній такт іде вгору і кличе третій квадрат.'), form: true },
  { ...mj('j15', 'Квадрат 3: вершина', ['e8b10/1 e8b10/1 e8/2t e5/1t B8b10~/1', 'e8b10~/3 e8/2t e5/1t', 'e10b12~/3 e8/2t B10/1t', `${Array(3).fill('e8/1tp5/1t B8/1t').join(' ')} e5~/1`, 'B8b10+e5/2t B8b10+e5/1t B8b10+e5/3', 'e5/2t B7/1t G7~/1 -/2', 'e15b17~/3 e15/2t e12/1t', 'e15/2t e12/1t B15/2t B13/1t B10~/2', 'e7/2t e4/1t B5/2t e4/1t e7~/2', 'e5/2t B7/1t G7/2t B7/1t e5~/2', 'e5/2t B5/1t G6/2t B5/1t D7~/2', '@E9/4'].join(' '), MAJOR, 'Верхні струни, повтор, унісон-бенд. Найвища нота — {e15→17} на такті 7, після двох долей тиші: за них рука встигає переїхати. Після неї лише вниз.'), form: true },
];

// ---------- завдання: приклад, а далі граєш сам ----------

const spots = (list) => list.split(' ').map((x) => [x[0], Number(x.slice(1))]);
const box1 = LOW_FIRST.flatMap((s, i) => BOXES[0].frets[i].map((f) => [s, f]));
const free = (n) => Array(n).fill('-/4').join(' ');
const Z1 = 'G7b9/1t B5/1t e5/1t B8b10~/3 e5/1t B8/1tp5/1t B8b10~/3';
const you = (id, name, seq, chords, show, note, x = {}) => ({ id, name, seq, d: 0.5, bpm: 60, chords, show, note, you: true, ...x });
IMPROV.tasks = [
  from('limits', 'all', you('z1', 'Дві ноти', `D7/.75 D7/.25 - D5 D7 - -/1 D5 D5 D5 D5 D5/.25 D5/.25 D5/.25 D5/.25 D5/.25h7/.75 ${free(2)}`, ['A7'], [], 'Лише {D7} і {D5}. Усе решта — ритм: довго, коротко, тихо, голосно, пауза. Нудно стає, коли ритм однаковий, а не коли нот мало. В уроці це в G, тут — в A.')),
  { ...you('z2', 'Одна струна', `B5 B8 B10~/2 -/1 B10s8 B5 B8~/2.5 ${free(2)}`, ['A7'], spots('B3 B5 B8 B10 B13'), 'Лише друга струна, ноти з\'єднуй слайдами. Пальці не можуть бігти по звичних формах — доводиться слухати.'), src: [...PAGE.limits, 'idea'] },
  from('limits', 'all', you('z3', 'Десять нот на чотири такти', `B5~/3 - B6 B8~/3 - G7 G5~/3 - G4/.25 G5/.25 D5/.25 D7~/3.75 ${free(4)}`, ['Am7', 'G5', 'F5', 'Am7'], box1, 'Довга нота з вібрато — і коротка, що веде до наступної. У своїх чотирьох тактах зіграй не більше десяти нот. В уроці це в Cm, тут — в Am.')),
  { ...you('z4', 'Два граєш — два мовчиш', `${Z1} ${free(2)} ${Z1} ${free(2)} B8b10~/4 B5~/4 ${free(2)}`, FORM, box1, 'Два такти чуєш фразу, два — відповідаєш. Візьми з почутого ритм або останню ноту й зміни решту. Потім навпаки: у своїх тактах мовчи, а грай поверх прикладу.', { form: true, bpm: 55 }), src: [...PAGE.answer, 'idea'] },
  you('z5', 'Сам: мінорний блюз', `D7~/4 ${free(11)}`, FORM, box1, 'Приклад дає лише першу ноту, решта квадрата твоя. Дивись на акорди під грифом: на 5-му такті — Dm7, на 9-му — F9, на 10-му — E9. Загубився — стань на {D7} і дочекайся нового квадрата.', { form: true, bpm: 55 }),
  you('z6', 'Сам: мажорний блюз', `G2~/4 ${free(11)}`, MAJOR, MAJOR_SHAPE, 'Те саме, але на грифі мажорна форма. На D7 (такти 2, 5, 6, 10) повертайся в мінорний бокс 1 на 5-му ладу, на A7 — сюди.', { form: true, bpm: 70 }),
  you('z7', 'Склади своє соло', `G7b9/1t B5/1t e5/1t B8~/3 ${free(11)}`, MAJOR, box1, 'Не імпровізація, а твір: квадрат, який зіграєш двічі однаково. Перша фраза коротка, на такті 9 — заготовлена фраза під E7, останній такт спускається до E {A7}.',
    { form: true, bpm: 60, steps: ['Візьми першу фразу з прикладу або будь-який свій лик', 'Такти 9–12 підготуй окремо: зразок — «Мажор» → «Такти 9–12»', 'Додай по фразі з боксу 2 і боксу 3', 'Познач, де соло найвище: ближче до кінця, не на початку', 'Запиши два дублі. Різні — значить, ще не вивчив'] }),
];

// ---------- прийоми ----------

const tq = (id, name, seq, note, x = {}) => ({ id, name, seq, d: 0.5, bpm: 60, chords: ['A5'], note, ...x });
const pulse = (n, d) => Array(n).fill(`G7b7.5/${d}r7/${d}`).join(' ');
export const TECH = {
  bend: [
    from('bends', 'all', tq('t1', 'Півтон, тон, півтора', 'G7/1 G8/1 G7b8/2 G7/1 G9/1 G7b9/2 G7/1 G10/1 G7b10/2', 'Спершу почуй ціль — просто натисни її. Потім повернись на {G7} і дотягни струну до тієї самої висоти. Штовхають три пальці разом, а рух іде від кисті.')),
    from('bends', 'all', tq('t2', 'Натягнув — відпусти', 'B11/1 B10/1 B10q11/1r10/1 B12/1 B10/1 B10q12/1r10/1 B13/1 B10/1 B10q13/1r10/1', 'Струну натягуєш беззвучно, ще до удару: висоту доводиться пам\'ятати рукою. Перші дві ноти такту підказують, куди тягти й куди повертатись.')),
    from('bends', 'all', tq('t3', 'Звірка із сусідньою', 'G3b5/1 B1/1 G5b7/1 B3/1 G7b9/1 B5/1 G8b10/1 B6/1 B6b8/1 e3/1 B8b10/1 e5/1 B10b12/1 e7/1 B11b13/1 e8/1', 'Кожна пара має звучати однаково: бенд, потім та сама нота на сусідній струні. Друга вища — недотягнув, нижча — перетягнув.')),
    from('onefret', 'notes', tq('t4', 'Драбина на одному ладу', 'B15/1 B15b16/1 B15b17/1 B15b18/1 B15b17~/4 B15b17/1 B15b16/1 B15b17/1 B15b16/1 B15~/4', 'Уся фраза на {B15}, міняється лише сила натягу: D, E♭, E, F. Запиши себе на телефон і порівняй із прикладом — вухо під час гри обманює.', { chords: ['D5'] })),
    from('bends', 'all', tq('t5', 'Фраза з трьома бендами', 'e7b8/1 e7 e5 B8b10/2 B5h6 G7b9/2 -/1', 'Перший бенд на півтону, другий і третій — на тон. На різних струнах те саме зусилля дає різну висоту, тому слухай, а не вимірюй.')),
    tq('t13', 'Чверть тону', 'G5/1 G5b5.5/1 D7~/2 B8/1 B8b8.5/1 B5~/2', 'Ледь-ледь: струна зсувається на пару міліметрів, нота стає між мінором і мажором. Тягни повільно й заглуши вгорі, не даючи сповзти назад.', { chords: ['A7'] }),
  ],
  vibrato: [
    { ...tq('t6', 'Хвилі під клік', `${pulse(4, '.5')} ${pulse(8, '.25')} G7~/8`, 'Перший такт — одна хвиля на клік, другий — дві, далі вільно. Удар медіатора потрібен лише на початку такту: решту робить ліва рука. Хвилі мають бути однакові завширшки.'), src: [...PAGE.vibrato, 'idea'] },
    tq('t7', 'Рівна — і жива', 'D7/4 D7~/4 G7/4 G7~/4', 'Та сама нота двічі: без вібрато і з ним. Спершу навчись тримати рівно, тоді вібрато стає вибором, а не тремтінням.'),
    { ...tq('t8', 'Бенд, а зверху вібрато', 'G7b9~/4 B8b10~/4 e8b10~/4 D7~/4', 'Спершу дійди до висоти й затримайся, лише потім хитай. Вібрато на бенді — це трохи відпустити й повернутись, вище цілі не тягни.'), src: [...PAGE.bendvib, 'idea'] },
  ],
  mute: [
    { ...tq('t9', 'Тиша за командою', 'D7 - D7 - D7 - D7 - G5 - G7 - G5 - D7 -', 'Паузу теж грають: послаб палець, але не відривай його від струни. Нота має обірватись рівно на «і».', { bpm: 70, goal: 110 }), src: [...PAGE.rests, 'idea'] },
    { ...tq('t10', 'Нота — глухий удар', 'D7 Dx D7 Dx G5 Gx G5 Gx B5 Bx B8 Bx G7 Gx D7 -', 'На × послаб натиск і вдар ще раз: чути сухий клац без ноти. Дзвенить — палець стоїть над залізним ладом, посунь його або торкнись струни ще одним.', { bpm: 70, goal: 110 }), src: [...PAGE.frethand, 'idea'] },
    tq('t11', 'Через струну', 'D7 B5 D7 B8 G5 e5 G7 e8 B8 D7 B5 D7 G7/1 D7~/1', 'Між нотами щоразу лишається струна, яка любить загудіти. Товсті струни накриває ребро долоні, тонкі — плаский вказівний. Увімкни перегруз: він покаже все зайве.', { goal: 100 }),
    tq('t12', 'Бенд без гулу', 'G7b9/2 -/2 B8b10/2 -/2 e8b10/2 -/2 D7~/4', 'Після бенду — повна тиша дві долі. Струну над тією, що тягнеш, притримує кінчик того самого пальця, товсті — долоня. Спершу заглуши, потім відпускай натяг.'),
  ],
  tap: [
    tq('t17', 'Перший теп', 'e5t12p5t12p5t12p5t12 B5t12p5t12p5t12p5t12', 'T — удар пальцем правої руки по ладу, як хамер. Далі той самий палець зриває струну вниз, і звучить {e5}, яку ліва вже тримає. Медіатор — лише на першій ноті.', { bpm: 60, goal: 110 }),
    tq('t18', 'Теп — зрив — хамер', Array(8).fill('et12p5h8').join(' '), 'Три рівні ноти на долю: права, зрив, мізинець лівої. Разом це акорд Am: E, A, C. Рівність важливіша за швидкість.', { d: T, bpm: 55, goal: 120 }),
    tq('t19', 'Акорди на одній струні', [['12', 5, 8], ['13', 5, 8], ['15', 7, 10], ['12', 5, 8]].map(([a, b, c]) => Array(4).fill(`et${a}p${b}h${c}`).join(' ')).join(' '), 'Am – F – G – Am. У першому такті й другому ліва стоїть на місці, рухається лише права: один лад — і це вже інший акорд.', { d: T, bpm: 55, goal: 110, chords: ['A5', 'F5', 'G5', 'A5'] }),
    tq('t20', 'Через струни', 'et12p8p5t12p8p5 Bt13p8p5t13p8p5 Gt12p7p5t12p7p5 Dt12p7p5t12p7p5 D7~/4 -/4', 'Два кола на струну і вниз на сусідню. Струна, з якої пішов, любить дзвеніти: долоня правої лежить на товстих, вказівний лівої торкається тонших.', { d: T, bpm: 50, goal: 100 }),
    tq('t21', 'Теп зі слайдом', `${Array(2).fill('et12s13s12p5h8p5').join(' ')} ${Array(2).fill('et13s15s13p5h8p5').join(' ')}`, 'Палець правої після удару їде по струні й повертається, не відриваючись, лише тоді зриває. Тисни рівно весь шлях, інакше нота згасне.', { d: T, bpm: 45, goal: 90, chords: ['A5', 'F5'] }),
    tq('t22', 'Соло з тепінгом', `B8b10~/4 ${Array(4).fill('et12p5h8').join(' ')} ${Array(4).fill('et13p5h8').join(' ')} ${Array(2).fill('et17p8h12').join(' ')} e17~/2`, 'Довгий бенд, два такти тепінгу й довга нота вгорі. Тепінг — вибух посередині, а не все соло. {e17} наприкінці вже медіатором.', { d: T, bpm: 55, goal: 110, chords: ['A5', 'A5', 'F5', 'A5'] }),
  ],
  hands: [
    tq('t14', 'Чотири пальці', `${['E', 'A', 'D', 'G', 'B', 'e'].map((s) => `${s}5 ${s}6 ${s}7 ${s}8`).join(' ')} ${['e', 'B', 'G', 'D', 'A', 'E'].map((s) => `${s}8 ${s}7 ${s}6 ${s}5`).join(' ')}`, 'Один палець на лад, медіатор суворо вниз-угору. Слухай, чи удар і палець приходять разом: бруд на швидкості майже завжди звідси.', { d: 0.25, bpm: 50, goal: 100 }),
    tq('t15', 'Пальці врозкид', ['E', 'A', 'D', 'G', 'B', 'e'].map((s) => `${s}5 ${s}7 ${s}6 ${s}8`).join(' '), 'Порядок 1–3–2–4: безіменний і мізинець вчаться рухатись окремо. Пальці, що не грають, тримай над самою струною.', { goal: 110 }),
    tq('t16', 'Легато', `${['G5h7p5h7p5h7p5h7', 'D5h7p5h7p5h7p5h7', 'B5h8p5h8p5h8p5h8'].join(' ')} D7~/4`, 'Медіатор б\'є лише раз на струну, решту роблять пальці. Хамер — молоточком, pull-off — зривом донизу; усі ноти однаково гучні.', { goal: 100 }),
  ],
};

// ---------- що робити з прикладом ----------

/** Кроки до кожного виду вправ; у «Форми» — свої, при самій вправі. */
export const HOW = {
  mine: ['Подивись урок: там чути ритм, якого немає в табі', 'Вивчи фразу під «Темп ×½», зважаючи на бенди', 'Запиши себе: побачиш, чи дотягнуто бенди й чи ті ноти', 'Зміни кінець або ритм — і фраза стане твоєю'],
  licks: ['Послухай двічі й проспівай: на грифі шукатимеш уже знайоме', 'Увімкни «Темп ×½» і грай разом, дивлячись, які ноти світяться', 'Увімкни «Моя черга»: приклад — твоє повторення, поки не вийде тричі поспіль', 'Додавай по 5 bpm до цілі. Дві помилки поспіль — назад на 10', 'Зміни кінець або почни з іншої долі — і лик уже твій'],
  wheels: ['Зіграй одне коло повільно: усі ноти однаково гучні', 'Увімкни «Клік» і «Темп ×½», тримай коло хвилину без зупинки', 'Рука затерпла — стоп, розслаб кисть і зменш темп', 'Додавай по 5 bpm до цілі', 'Закінчи коло довгою нотою з вібрато — вийшла фраза для соло'],
  seqs: ['Це зарядка для пальців, а не музика: 3–5 хвилин на початку заняття', 'Грай під клік, удар медіатора — вниз-угору без пропусків', 'Збився — зупинись і повільно повтори саме те місце', 'Додавай по 5 bpm, коли тричі поспіль чисто'],
  moves: ['Знайди на грифі обидва бокси: вони різного кольору', 'Зіграй лише дві ноти слайда, доки рука не приїжджатиме сама', 'Тепер уся фраза під «Темп ×½»', 'Заміни початок своїм ликом, а слайд лиши'],
  'rhythm-blues': ['Увімкни «Пальці» й постав акорд без звуку, потім грай', 'Рахуй уголос «1 і 2 і» разом із прикладом', 'Увімкни «Клік», вимкни «Супровід» — чути, чи ти рівно', 'Тепер навпаки: лише супровід і ти'],
  'rhythm-metal': ['Глуши ребром долоні біля самого бриджа: звук короткий, але висоту чути', 'Почни з «Темп ×½»: стрілки показують, куди б\'є медіатор', 'Рука стомилась — темп зависокий. Краще хвилина чисто, ніж п\'ять через силу', 'Додавай по 5 bpm до цілі'],
  'improv-blues': ['Послухай під супровід і стеж за акордами: де саме приходить нота', 'Вивчи по одному такту, потім збери докупи', 'Лиши перший такт, а другий зіграй своїм', 'Перейди в «Завдання» й спробуй те саме без підказки'],
  'improv-metal': ['Послухай під супровід і знайди, де фраза дихає', 'Вивчи по одному такту під «Темп ×½»', 'Заміни один такт своїм ликом', 'Коли виходить — грай своє поверх супроводу'],
  'improv-major': ['Спершу «Форма»: знайди всі тоніки A', 'Вивчи фразу під «Темп ×½» і вслухайся в C#', 'Зіграй її після мінорного лика з боксу 1 — почуєш, як світлішає', 'Далі «Завдання» → «Сам: мажорний блюз»'],
  'improv-tasks': ['Натисни «Слухати»: спершу приклад, далі порожні такти — вони твої', 'Приклад іде по колу, тож спроб скільки завгодно', 'Тримайся обмеження: воно й учить', 'Запиши одну спробу на телефон і послухай завтра'],
  'tech-bend': ['П\'ять хвилин на початку заняття, без перегрузу: на чистому звуці чути фальш', 'Слухай ціль, потім тягни. Не влучив — не поправляй, грай ще раз', 'Звірся з тюнером раз на кілька спроб'],
  'tech-vibrato': ['Грай повільно й широко: швидким воно стане саме', 'Веди рухом кисті, палець лише тримає струну', 'Додай вібрато до останньої ноти кожного лика, який уже знаєш'],
  'tech-hands': ['П\'ять хвилин на чистому звуці, під клік', 'Темп — той, на якому чисто три рази поспіль', 'Долоня лежить на товстих струнах, навіть коли граєш на тонких', 'Кисть затерпла — стоп: сила тут не потрібна'],
  'tech-tap': ['Перегруз увімкнути, гучність невелика: тепінг тримається на ньому', 'Медіатор сховай під вказівний і тепай середнім — або навпаки, як зручніше', 'Спершу «Темп ×½»: удар правої має бути такий самий гучний, як хамер лівої', 'Гудить — накрий зайві струни долонею, потім додавай по 5 bpm'],
  'tech-mute': ['Увімкни перегруз, з яким граєш соло: на чистому гул не чути', 'Грай повільно й слухай паузи, а не ноти', 'Почув гул — знайди струну, яка дзвенить, і палець чи долоню, що мала її тримати'],
};

/** Маршрут курсу: що за чим і скільки. */
export const ROUTE = [
  ['З чого почати', ['Соло → бокс 1 → «Форма». Доки пальці не знаходять її без підказки, далі не йди.', 'Два-три лики боксу 1, не всі. Краще один лик у п\'яти варіантах, ніж п\'ять завчених.',
    'Одразу після першого лика — Імпровізація → «Завдання» → «Дві ноти». Чекати, доки вивчиш усе, не треба.', 'Ритм → «12 тактів»: щоб чути, де міняються акорди, під які граєш соло.',
    'Бокс 2 і «Перехід» 1 → 2. Далі так само наступні бокси, а мажор — коли бокс 1 і бокс 2 уже твої.']],
  ['Заняття на 20 хвилин', ['У «Блюзі» й «Металі» його складає і веде за годинником картка «Сьогодні». Якщо хочеш скласти сам — нижче.', '5 хв — «Прийоми»: бенд, вібрато або глушіння, одна вправа.', '5 хв — форма, перехід або секвенція.', '5 хв — один лик чи риф.', '5 хв — «Завдання» або своє під супровід. Це не нагорода наприкінці, а головна частина.']],
];

export const RULES = {
  major: ['На A7 — мажорна, на D7 — мінорна, повернувся на A7 — знову мажорна', 'C# над D7 не тримай: у цьому акорді звучить C', 'Не знаєш, що грати, — тоніка A підходить обом'],
  tasks: ['Почни з паузи, а не з ноти', 'Фразу закінчуй раніше, ніж хочеться', 'Повтори вдале двічі: так слухач його впізнає'],
  blues: ['2 такти граєш — 2 такти мовчиш', 'Такти 1–4 — мотив, 5–8 — він же, змінений під Dm, 9–12 — відповідь', 'На такті 5 приходь на F, на 9 — на A, на 10 — на G#', 'Три квадрати: тихо → щільніше → вершина вгорі й спад'],
  metal: ['Починай з довгої ноти', 'Одна вертушка на коло, не довше двох тактів', 'Кожну фразу закінчуй нотою акорду, що звучить', 'Не більше трьох ликів на коло: паузи теж грають', 'Перегрузу менше, ніж хочеться, а для соло додай середини'],
};

// Приклад наш, а сам прийом описано на сторінці
const IDEAS = { rb6: 'shuffle', rb7: 'shuffle', rb5: 'shuffle', rm1: 'down', rm2: 'gallop', rm9: 'gallop', rm3: 'gallop', rm10: 'riffs', rm11: 'phrygian',
  ba: 'aab', bm: 'motif', br: 'answer', bg: 'guide', i1: 'answer', i8: 'harmonic', i9: 'phrygian' };
for (const x of [RHYTHM, IMPROV].flatMap((p) => [...p.blues, ...p.metal])) if (IDEAS[x.id]) x.src = [...PAGE[IDEAS[x.id]], 'idea'];
for (const [id, page] of [['i10', 'rock'], ['i11', 'metal']]) IMPROV.metal.find((x) => x.id === id).src = [...PAGE[page], 'all'];

// Від простого до складного: спершу опорні ноти й короткі фрази, цілі соло — наприкінці
const ORDER = { blues: 'br b1 b2 b10 b11 b12 b3 b4 b5 b6 b7 b8 b9 bt bm ba bg bs', metal: 'i1 i2 i7 i9 i8 i5 i6 i10 i11 i3 i4' };
for (const [style, ids] of Object.entries(ORDER)) IMPROV[style].sort((a, b) => ids.split(' ').indexOf(a.id) - ids.split(' ').indexOf(b.id));
