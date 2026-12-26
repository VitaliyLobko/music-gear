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
  const re = /([hpsr]?)(?:(\d+)g)?(\d+|x)(?:([bq])(\d+(?:\.5)?))?(~?)(\.?)(?:\/([\d.]+t?))?/y;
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
  ch21: ['guitar.ch', 'https://www.guitar.ch/en/guitars/licks/pentatonic-blues-licks-21-25.html'],
  ch41: ['guitar.ch', 'https://www.guitar.ch/en/guitars/licks/pentatonic-blues-licks-41-45.html'],
  ch46: ['guitar.ch', 'https://www.guitar.ch/en/guitars/licks/pentatonic-blues-licks-46-50.html'],
  unison: ['Guitar Music Theory', 'https://www.guitarmusictheory.com/lead-guitar-unlocked-chapter-12-two-note-firepower-double-stops-unison-bends/'],
  shift: ['Craig Bassett', 'https://www.craigbassett.co.nz/rock-guitar-lick-15-minor-pentatonic-position-shifting/'],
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
    'Верхня тоніка {e17} з вібрато — добра вершина соло. Та сама форма є й на 12 ладів нижче, під боксом 1.'),
];

/** 12 нот боксу знизу вгору: [струна, лад]. */
export const boxNotes = (b, shift = 0) => LOW_FIRST.flatMap((s, i) => b.frets[i].map((f) => [s, f + shift]));

/** Перенос в Em: +7 ладів, а де гриф закінчується — на 5 нижче. */
export const emShift = (maxFret) => (maxFret + 7 <= 17 ? 7 : -5);
export const boxShift = (b, key) => (key === 'Em' ? emShift(Math.max(...b.frets.flat())) : 0);

export function shiftSeq(seq, n) {
  return n ? seq.replace(/(\/[\d.]+t?)|(\d+(?:\.5)?)/g, (m, dur, fret) => (dur ? m : String(Number(fret) + n))) : seq;
}
const NOTE = ['C', 'C#', 'D', 'E♭', 'E', 'F', 'F#', 'G', 'G#', 'A', 'B♭', 'B'];
/** Підказка під тональність: {B10}, {G7→9}, {7→9} — точки грифа (екран малює їх плашками), {n:D→E} — назви нот. */
export const shiftNote = (note, n) => note.replace(/\{(n:)?([^}]+)\}/g, (m, names, x) => (names
  ? x.replace(/[A-G]#?/g, (k) => NOTE[(NOTE.indexOf(k) + n + 12) % 12]) : `{${x.replace(/\d+/g, (f) => String(Number(f) + n))}}`));
/** Найвищий затиснутий лад: вершина бенда — не лад, її палець не торкається. */
const maxFret = (seq) => Math.max(...[...seq.replace(/\/[\d.]+t?|[bq][\d.]+/g, '').matchAll(/\d+/g)].map(Number));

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
    L('1.1', 'Питання', 'Підйом із бендом', 'G5h7 B5 B8 e5 e8b10~/1.5', 'Бенд безіменним, середній і вказівний допомагають. Фраза повисає й просить відповіді.'),
    L('1.2', 'Відповідь', 'Спуск на тоніку', 'B8 B5 G7 G5 D7~/2', 'Відповідає на 1.1 майже під будь-який фон. Вібрато на {D7}.'),
    from('chalk', 'all', L('1.3', 'Прийом', 'Три бенди підряд', 'e5 B5 e8b10/1 e8b10/1 e8b10 e5~', 'Перші два бенди — на цілу долю, третій удвічі коротший. Кожен має дійти до тієї самої висоти.')),
    from('chalk', 'all', L('1.4', 'Прийом', 'Спуск із pull-off', 'e8p5 B8p5 G7b9/1 G5~/1', 'Медіатор б\'є раз на струну. Після швидких восьмих — дві ноти по цілій долі: не квапся.')),
    from('london', 'all', L('1.5', 'Відповідь', 'Низ із подвійною нотою', 'A5g7/1 D5 D7 G5+B5/1 D7/1', 'Перша нота — слайдом {A5} → {A7}. {G5} і {B5} бери одним пальцем разом.')),
    from('bar12', 'notes', L('1.6', 'Фраза', 'Ціла фраза з відповіддю', 'B5 e8b10/1 e5 B5 B8b10/1 e5 G7b9r7/.25p5/.25 D7 G5 D7~/2', 'Такт питання, такт відповіді. На сторінці вона записана на 12-му ладу.')),
    from('london', 'all', L('1.7', 'Пасаж', 'Спуск через усі струни', 'e8/.25 e5/.25 B8/.25 B5/.25 G7/.25 B8/.25 B5/.25 G7/.25 G5/.25 D7/.25 G7/.25 G5/.25 D7/.25 D5/.25 A7/.25 D7/.25 D5/.25 A7/.25 A5/.25 E8/.25 E5/1 -/2', 'Шістнадцяті: чотири ноти на долю, весь бокс згори донизу з «петлями» назад.')),
  ],
  2: [
    L('2.1', 'Питання', 'Бенд у квінту', 'B8 B10 e8 e10b12~/2.5', 'Бенд {n:D→E} безіменним і тримати: звучить відкрито.'),
    L('2.2', 'Відповідь', 'Повернення на тоніку', 'e8 e10b12/1r10 e8 B10~/1.5', 'Той самий бенд, відпустив і приземлився на тоніку.'),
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
    L('4.1', 'Питання', 'Бенд у квінту', 'G14 B13 B15b17~/3', 'Безіменним, рука трохи зсувається вгору.'),
    L('4.2', 'Відповідь', 'Спуск на тоніку', 'e15 e12 B15 B13 G14~/2', 'Тоніка — на третій струні.'),
    from('truefire', 'notes', L('4.3', 'Прийом', 'Бенд і довгий спуск', 'e15b17/1 e15p12 B13 G14 G12 D14s12~/4', 'Бенд на цілу долю, потім донизу по одній-дві ноти на струні. Закінчення відкрите: проситься відповідь 4.2.')),
    L('4.4', 'Зв\'язка 3→4', 'Слайд по G', 'G12s14 B13 B15 B13 G14~/1.5', 'Слайд одразу в тоніку, похитався і повернувся.'),
    from('truefire', 'notes', L('4.5', 'Питання', 'Рівний спуск', 'e12 e15 e12 B15 B13 G14 G12 D14~', 'Вісім рівних восьмих. Остання нота — {n:E}, не тоніка: фраза чекає на продовження.')),
  ],
  5: [
    from('ch41', 'all', L('5.1', 'Фраза', 'Довга нота вгорі', 'D17 G14 B17~/2 B17 B15 G17b18/1 B17 G14~/2.5', 'Вершина — {B17}, дві долі з вібрато. Бенд {G17→18} лише на півтону. В уроці — октавою нижче.')),
    from('ch41', 'all', L('5.2', 'Відповідь', 'Риф унизу', 'A3b4/1 G2+D2 G5+D5/1.5 G2+D2/1 A3b4/1 G2+D2 E5/1.5 -/1', 'Бенд {A3→4} на півтону, далі дві струни одним пальцем. Кінець — низька тоніка {E5} і пауза.')),
    from('ch41', 'all', L('5.3', 'Відповідь', 'Блюзова підтяжка', 'G5b6/1 B5 G5b6/1 B5 G5b6/1 B5 G5 G2 D5 G2~/2', 'Бенд {G5→6} лише на півтону: між мінором і мажором, звідси й блюзовий відтінок. Кінець — тоніка {G2}. На сторінці — лик 42.')),
    from('shift', 'all', { ...L('5.4', 'Зв\'язка 1→5→4', 'Спуск через бокси', 'e8p5 B8 B5 e5 B8 B5 B3 B5p3 G5 G2 B3 G5 G2 G0 G2p0 D2 D0 G0 D2 D0 A3 A0 A3s5 G2 -/1', 'Той самий хід із 8 нот тричі, щоразу боксом нижче. В уроці він у Em від 15-го ладу — перемкни на Em. В Am усе на 7 ладів нижче, з відкритими струнами.'), d: 0.25 }),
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
  return pair.map(([x, low]) => [x, low + (key === 'Em' ? emShift(top) : 0), low]);
}

export const BOX_GROUPS = [['form', 'Форма'], ['licks', 'Лики'], ['wheels', 'Вертушки'], ['seqs', 'Секвенції'], ['moves', 'Перехід']];

// Швидким ликам — повільніший початок: [темп, ціль]; решта починається з 80
const TEMPO = { 1.4: [70, 100], 1.6: [70, 90], 1.7: [50, 80], 2.3: [65, 90], 2.4: [65, 90], 3.2: [60, 85], 3.4: [70, 100], 3.5: [55, 80], 5.4: [45, 80], 5.5: [70, 100], 5.6: [70, 100] };
for (const x of Object.values(LICKS).flat()) if (TEMPO[x.id]) [x.bpm, x.goal] = TEMPO[x.id];

/** Усе, що грають у боксі, у вибраній тональності. */
export function boxItems(b, group, key) {
  const up = boxNotes(b, boxShift(b, key));
  const place = (x) => {
    if (x.way) {
      const shapes = wayShapes(x.way, key);
      const n = shapes[0][1] - shapes[0][2];
      return { ...x, shapes, seq: shiftSeq(x.seq, n), note: shiftNote(x.note, n) };
    }
    const n = key !== 'Em' ? 0 : x.move ? emShift(maxFret(x.seq)) : boxShift(b, key);
    return { ...x, seq: x.move ? shiftSeq(x.seq, n) : x.seq, note: shiftNote(x.note, n) };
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
    P(3, 'Унісон-бенд', 'такти 1 і 3', 'G7b9+B5/4t G7b9+B5/8t', ['Am7'], 'Коли треба «закричати».'),
    P(4, 'Коробочка B.B.', 'такти 1–2', 'e12/2t e10/1t B13/2t B12b13/2tr12/1t B10~/4t', ['Am7'], 'Тоніка {B10} під вказівним, бенд лише на півтону. Це мінорний варіант: у самого Кінга тут часто є ще F#.'),
    P(5, 'Зітхання', 'після паузи', SOLO_BLUES[6], ['Am7'], 'Пре-бенд: спершу натягни струну беззвучно, потім удар і відпускай.'),
    P(6, 'Подвійні ноти', 'такт 5', SOLO_BLUES[4], ['Dm7'], 'A і D — ноти акорду Dm, тому на такті 5 звучать «вдома».'),
    P(7, 'На F9', 'такт 9', SOLO_BLUES[8], ['F9'], 'Той самий «плач», але над F: A тепер терція акорду.'),
    P(8, 'Спуск на E9', 'такти 10–11', `${SOLO_BLUES[9]} G5/2t D7~/10t`, ['E9', 'Am7'], 'G# і F — гармонічний мінор. G# — терція E9; над Am7 вона б\'ється з нотою G, тож там її не тримай.'),
    P(9, 'Розворот', 'такти 11–12', 'e8 e5 B8 B5 G7 G5 D7 D6/5t @E9/4', ['Am7', 'E9'], 'Остання нота (G#) тягне на E9 і новий квадрат.'),
    { id: 'br', name: 'Тоніки акордів', seq: ['D7', 'G7', 'D7', 'D7', 'G7', 'G7', 'D7', 'D7', 'A8', 'A7', 'D7', 'A7'].map((n) => `${n}~/4`).join(' '), bpm: 55, chords: FORM, form: true, note: 'Перший крок до гри за акордами: на кожен акорд — його тоніка. Далі грай будь-які фрази, але на перший удар акорду приходь сюди.' },
    { id: 'bg', name: 'Провідна лінія', seq: [8, 6, 8, 8, 6, 6, 8, 8, 10, 9, 8, 9].map((f) => `B${f}/4`).join(' '), bpm: 55, chords: FORM, form: true, note: 'По одній ноті на акорд, здебільшого терції й септими. Чути, як міняється гармонія. Це скелет: на нього вішай фрази.' },
  ],
  metal: [
    { id: 'i1', name: 'Питання — відповідь', seq: `${Q1} -/4 ${A1} -/4`, bpm: 90, chords: ['A5', 'F5', 'G5', 'A5'], note: 'Лики 1.1 і 1.2 з паузою між ними. Два лики й тиша — вже соло. Далі: питання в одному боксі, відповідь у сусідньому.' },
    { id: 'i2', name: 'Вхід — вибух — вихід', seq: 'B8b10~/2 e8p5 B8 e8p5 B8 e8p5 B8p5 e5~/8t', d: T, bpm: 90, chords: ['A5', 'F5'], note: 'Довга нота, потім вертушка, потім тоніка з вібрато. Вертушка — не довше двох тактів, одна на коло.' },
    { id: 'i3', name: 'Соло на 4 такти', seq: `${Q1} ${A1} ${Array(4).fill('e8/1tp5/1t B8/1t').join(' ')} e5~/4`, bpm: 90, chords: ['A5', 'F5', 'G5', 'A5'], note: 'Питання, відповідь, вертушка, тоніка. Заміни будь-який такт своїм ликом.' },
    { id: 'i4', name: 'Соло через бокси', seq: `${Q1} e8 e10b12/1r10 e8 B10~/1.5 G14 B13 B15b17~/3 e15 B17 B15 G17 G14~/2`, bpm: 80, chords: ['A5', 'F5', 'G5', 'A5'], note: 'Лики 1.1 → 2.2 → 4.1 і спуск у боксі 5. Кожен такт вище — соло росте.' },
    { id: 'i5', name: 'Діагональ', seq: 'E5 E8 A5 A7 D7 D10 G7 G9 B10 B13 e10 e12 e15 e17~/1.5', bpm: 70, chords: ['A5', 'F5'], st: 'alt', note: 'Від 5-го ладу до 17-го однією фразою, по дві струни в боксі. Потім так само вниз.' },
    { id: 'i6', name: 'Педаль в Em', seq: Array(2).fill('e12p0 e10p0 e7p0 e10p0').join(' '), d: 0.25, bpm: 70, goal: 90, chords: ['E5'], note: 'Вертушка 7: відкрита перша струна й Em зверху. Долоня глушить баси, pull-off різкий.' },
    { id: 'i7', name: 'Мінорні ноти', seq: 'B8 B6 B5 G7 G5 G4 G5 D7~/4.5', bpm: 80, chords: ['A5', 'F5'], note: 'До пентатоніки додано F {B6} і B {G4}. Через них проходять, на них не зупиняються — і це вже натуральний мінор, мелодійний метал.' },
    { id: 'i8', name: 'Гармонічний мінор', seq: 'e5/1 B8 B6 B5/1 G7/1 G5/1 G7 B5 B6~/2 e7/1 e4/1 B6 B5 G7/1 G5 B5 e4 e5~/2.5', bpm: 80, chords: ['A5', 'F5', 'E5', 'A5'], note: 'На E5 замість G грай G# {e4}: він за півтон до A і тягне додому. Щойно повернувся Am — знову звичайна G.' },
    { id: 'i10', name: 'Повтор шістками', seq: Array(4).fill('G7s8s7p5 D7 D5').join(' '), d: 1 / 6, bpm: 50, goal: 80, chords: ['A5'], note: 'Шість нот на долю, а медіатор б\'є тричі: по {G7} і двічі по четвертій струні. {G8} — блюзова нота. На сторінці це C#m на 9-му ладу, тут перенесено в Am.' },
    { id: 'i11', name: 'Спуск у E', seq: 'e17p12 B15 e12 B15 B12 B17p12 G15 B12 G15 G12 G15p12 D14 G12 D14 D12 D14p12 A14 D12 A14 A13 A12/.25s10/.25 A12b13/.5tr12/.5tp10/.5t E12~/3', d: 1 / 6, bpm: 45, goal: 75, chords: ['E5', 'E5'], note: 'Метал-пасаж через усі струни в E: на кожній парі струн той самий рисунок із шести нот. Вивчи одну шістку, решта — вона ж нижче. {A13} — блюзова нота.' },
    { id: 'i9', name: 'Фригійський в E', seq: 'e12/1 e13 e12 B15/1 B13 B12 e15/1 e13 e12 e13~/2', bpm: 80, chords: ['E5', 'F5'], note: 'Коли в рифі поруч E5 і F5, грай E мінор, але з F замість F#. На F5 зупиняйся на F.' },
  ],
};

export const RULES = {
  blues: ['2 такти граєш — 2 такти мовчиш', 'Такти 1–4 — мотив, 5–8 — він же, змінений під Dm, 9–12 — відповідь', 'На такті 5 приходь на F, на 9 — на A, на 10 — на G#', 'Три квадрати: тихо → щільніше → вершина вгорі й спад'],
  metal: ['Починай з довгої ноти', 'Одна вертушка на коло, не довше двох тактів', 'Кожну фразу закінчуй нотою акорду, що звучить', 'Не більше трьох ликів на коло: паузи теж грають', 'Перегрузу менше, ніж хочеться, а для соло додай середини'],
};

// Приклад наш, а сам прийом описано на сторінці
const IDEAS = { rb6: 'shuffle', rb7: 'shuffle', rb5: 'shuffle', rm1: 'down', rm2: 'gallop', rm9: 'gallop', rm3: 'gallop', rm10: 'riffs', rm11: 'phrygian',
  ba: 'aab', bm: 'motif', br: 'answer', bg: 'guide', i1: 'answer', i8: 'harmonic', i9: 'phrygian' };
for (const x of [RHYTHM, IMPROV].flatMap((p) => [...p.blues, ...p.metal])) if (IDEAS[x.id]) x.src = [...PAGE[IDEAS[x.id]], 'idea'];
for (const [id, page] of [['i10', 'rock'], ['i11', 'metal']]) IMPROV.metal.find((x) => x.id === id).src = [...PAGE[page], 'all'];

// Від простого до складного: спершу опорні ноти й короткі фрази, цілі соло — наприкінці
const ORDER = { blues: 'br b1 b2 b3 b4 b5 b6 b7 b8 b9 bm ba bg bs', metal: 'i1 i2 i7 i9 i8 i5 i6 i10 i11 i3 i4' };
for (const [style, ids] of Object.entries(ORDER)) IMPROV[style].sort((a, b) => ids.split(' ').indexOf(a.id) - ids.split(' ').indexOf(b.id));
