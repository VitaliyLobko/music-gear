// «Слух»: почути й назвати ноту, інтервал, акорд або недотягнутий бенд. Рівень росте й спадає сам.
import { h, segmented } from './ui.js';
import { t } from './i18n.js';
import { parse } from './lesson-data.js';
import { play, playing, stop } from './guitar-sound.js';

const LAST = 10;
const UP = 8;
const DOWN = 3;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const within = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

/** Баре від ладу f на шостій струні. */
const SHAPE = {
  major: (f) => `E${f} A${f + 2} D${f + 2} G${f + 1} B${f} e${f}`,
  minor: (f) => `E${f} A${f + 2} D${f + 2} G${f} B${f} e${f}`,
  seven: (f) => `E${f} A${f + 2} D${f} G${f + 1} B${f} e${f}`,
  m7: (f) => `E${f} A${f + 2} D${f} G${f} B${f} e${f}`,
  power: (f) => `E${f} A${f + 2} D${f + 2}`,
};
const chordSeq = (id, f) => `${SHAPE[id](f).split(' ').join('+')}/4`;

/** all: [відповідь, назва, пояснення]; levels: що може прозвучати; at: спільна точка питання; seq: звук відповіді від неї. */
export const EAR = {
  note: {
    name: 'Нота', ask: 'Спершу A, потім ще одна нота. Яка?', at: () => 0,
    all: [['C', 'C', 'Мала терція: сум мінору'], ['C#', 'C#', 'Велика терція: світло мажору'], ['D', 'D', 'Кварта: спокійна, але просить руху'], ['Eb', 'E♭', 'Блюзова нота: чіпляє й не дає спокою'],
      ['E', 'E', 'Квінта: порожня й міцна, як пауер-акорд'], ['G', 'G', 'Мала септима: блюзова, тягне далі'], ['A', 'A', 'Октава: той самий дім, вище']],
    levels: [['C', 'E', 'A'], ['C', 'D', 'E', 'G', 'A'], ['C', 'C#', 'D', 'Eb', 'E', 'G', 'A']],
    seq: (id) => `D7/1 ${{ C: 'G5', 'C#': 'G6', D: 'G7', Eb: 'G8', E: 'B5', G: 'B8', A: 'e5' }[id]}/3`,
  },
  interval: {
    name: 'Інтервал', ask: 'Дві ноти, щоразу з іншого місця. Яка між ними відстань?', at: () => within(2, 7),
    all: [['2', 'Секунда', 'Тон: два лади'], ['3', 'Мала терція', 'Три лади: сумно'], ['4', 'Велика терція', 'Чотири лади: світло'], ['5', 'Кварта', 'П\'ять ладів: сусідня струна на тому самому ладу'],
      ['7', 'Квінта', 'Сім ладів: пауер-акорд'], ['10', 'Мала септима', 'Десять ладів: блюзова напруга'], ['12', 'Октава', 'Дванадцять ладів: та сама нота вище']],
    levels: [['3', '7', '12'], ['3', '4', '5', '7', '12'], ['2', '3', '4', '5', '7', '10', '12']],
    seq: (id, at) => `D${at}/1 D${at + Number(id)}/3`,
  },
  chord: {
    name: 'Акорд', ask: 'Який це акорд?', at: () => within(3, 8), ring: true,
    all: [['major', 'Мажор', 'Велика терція: світло'], ['minor', 'Мінор', 'Мала терція: сум'], ['seven', 'Септакорд', 'Мажор із малою септимою: A7, звук блюзу'], ['m7', 'Мінорний септакорд', 'Мінор, але м\'якший: Am7'], ['power', 'Пауер-акорд', 'Без терції: ні світла, ні суму']],
    levels: [['major', 'minor'], ['major', 'minor', 'power'], ['major', 'minor', 'seven', 'm7', 'power']],
    seq: chordSeq,
  },
  bend: {
    name: 'Бенд', ask: 'Спершу ціль, потім бенд. Він дійшов?', at: () => within(0, 4),
    all: [['low', 'Не дійшов', 'Нижче за ціль: тягни далі'], ['ok', 'Точно', 'Бенд злився з ціллю'], ['high', 'Перетягнув', 'Вище за ціль: зупиняйся раніше']],
    levels: [['low', 'ok'], ['low', 'ok', 'high'], ['low', 'ok', 'high']],
    // Перші два рівні — помилка на півтону, третій — на чверть тону
    seq: (id, at, level) => { const off = { low: -1, ok: 0, high: 1 }[id] * (level < 2 ? 1 : 0.5); return `B${10 + at}/2 B${8 + at}b${10 + at + off}/2`; },
  },
};

/** Рівень після відповіді: 8 з 10 — вище, 3 і менше — нижче; після зміни лічба з нуля. */
export function grade({ level = 0, last = [] }, ok, levels) {
  const next = [...last, ok ? 1 : 0].slice(-LAST);
  const sum = next.reduce((a, b) => a + b, 0);
  if (next.length < LAST) return { level, last: next };
  if (sum >= UP && level < levels - 1) return { level: level + 1, last: [] };
  if (sum <= DOWN && level > 0) return { level: level - 1, last: [] };
  return { level, last: next };
}

/** Картка. state: { mode, marks: { вид: { level, last } } } — живе в стані екрана. */
export function earCard(state, keep) {
  const body = h('div', { class: 'ear' });
  let q = null;
  const kind = () => EAR[state.mode] ?? EAR.note;
  const mode = () => (EAR[state.mode] ? state.mode : 'note');
  const mark = () => state.marks?.[mode()] ?? { level: 0, last: [] };

  const sound = (id) => play({ cols: parse(kind().seq(id, q.at, q.level)), bpm: 90, tone: 'clean', feel: null, ring: Boolean(kind().ring), once: true, lead: 0 }, () => {});

  function ask() {
    const { level } = mark();
    const list = kind().levels[level];
    // Та сама відповідь двічі поспіль можлива, тричі — ні: інакше здається, що зламалося
    const free = q && q.id === q.before ? list.filter((x) => x !== q.id) : list;
    q = { id: pick(free), before: q?.id, at: kind().at(), level, done: false };
    draw();
    sound(q.id);
  }

  function answer(id) {
    // Після відповіді кнопки просто грають: можна порівняти, як звучить кожна
    if (q.done) { sound(id); return; }
    q.done = true;
    q.said = id;
    const was = mark().level;
    const now = grade(mark(), id === q.id, kind().levels.length);
    q.move = now.level - was;
    state.marks = { ...state.marks, [mode()]: now };
    keep();
    draw();
    if (id !== q.id) sound(q.id);
  }

  function draw() {
    const { level, last } = mark();
    const k = kind();
    const right = q?.done ? k.all.find(([id]) => id === q.id) : null;
    const options = k.all.filter(([id]) => k.levels[q?.level ?? level].includes(id));
    body.replaceChildren(
      segmented(Object.entries(EAR).map(([id, x]) => [id, t(x.name)]), mode(), (v) => { stop(); state.mode = v; q = null; keep(); draw(); }),
      h('p', { class: 'ear-ask' }, t(k.ask)),
      h('div', { class: 'ear-go' },
        q?.done || !q ? h('button', { type: 'button', class: 'btn primary', onclick: ask }, q ? t('Далі →') : t('▶ Почати'))
          : h('button', { type: 'button', class: 'btn', onclick: () => sound(q.id) }, t('↻ Ще раз'))),
      h('div', { class: 'ear-options' }, options.map(([id, name]) => h('button', { type: 'button', disabled: !q, class: q?.done ? (id === q.id ? 'ok' : id === q.said ? 'no' : '') : '', onclick: () => answer(id) }, t(name)))),
      h('p', { class: 'ear-say', role: 'status' }, right ? [h('b', {}, q.said === q.id ? t('Так.') : t('Ні, це {name}.', { name: t(right[1]) })), ' ', t(right[2]), '. ',
        q.move ? t(q.move > 0 ? 'Рівень вище!' : 'Повертаємось на рівень нижче.') : t('Торкнися будь-якої відповіді, щоб порівняти.')] : ''),
      h('small', { class: 'ear-mark' }, `${t('Рівень {a} з {b}', { a: level + 1, b: k.levels.length })}${last.length ? ` · ${t('вгадано {a} з {b}', { a: last.reduce((a, b) => a + b, 0), b: last.length })}` : ''}`));
  }
  draw();
  return { body, hush: () => { if (playing()) stop(); } };
}
