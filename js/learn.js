// Вкладка «Навчання»: соло за боксами, ритм та імпровізація. Приклад видно на грифі й у табі та чути.
import { h, backLayer, chips, scrollRow, selectOptions, selectPicker, toast, segmented } from './ui.js';
import { t } from './i18n.js';
import { BOXES, BOX_GROUPS, STRINGS, RHYTHM, IMPROV, TECH, HOW, ROUTE, RULES, boxItems, boxNotes, boxShift, handOf, KEYS, noteNames, parse, shiftNote, tonicOf } from './lesson-data.js';
import { audio, bandVolume, clock, play, stop, playing, position, ping, midi, swings, tuneDown, tunedDown, useNewSound } from './guitar-sound.js';
import { canJudge, judge } from './listen.js';
import { openMic, share } from './recorder.js';
import * as track from './track.js';
import { readKey, readExample } from './backing.js';
import { mark, question, report } from './take-report.js';
import { askDraft } from './ask.js';
import { HEAR, MARATHON, MARATHON_MORE, METAL } from './marathon.js';
import { lessonCard, lessonNear, lessonRow, svg, termed } from './theory.js';
import { whyOf } from './theory-why.js';
import { earCard } from './ear.js';
import { songBy, songKey, songNow, songSheet, songsCard, tabLink } from './songs.js';
import { autoSteps, ownSteps } from './how-data.js';
import { LESSONS, lessonFor } from './theory-data.js';
import { addMine, dropMine, mine, mineFiles } from './mine.js';
import { bestTempo, daySeconds, isDone, lastPlayed, logPlay, logTempo, markTempo, toggleDone } from './progress.js';
import { climb, progressCard, tempoChart } from './progress-view.js';
import { clockText, compose, dayOf, FREE, SIZES, WARM, weekDays } from './today.js';
import { pin } from './course-notes.js';
import { addFiles, courseScreen, hasVideo, known, open as openCourse, phone, remembered, showModule, watchFiles } from './course.js';

const KEY = 'music-gear:learn';
const VAMP = { blues: ['Am7', 'Dm7', 'Am7', 'Am7'], metal: ['A5', 'F5', 'G5', 'A5'] };

const ui = { part: 'solo', box: 1, group: 'form', key: 'Am', style: 'blues', item: {}, back: 'blues', backForm: 'none', backing: true, backVol: 1, slow: false, click: false, clickForm: true, gap: false, fingers: false, low: false, recOut: 'phones', topic: '', tech: 'bend', how: true, bpm: {} };
try { Object.assign(ui, JSON.parse(localStorage.getItem(KEY)) ?? {}); } catch { /* приватний режим — з початку */ }
if (!KEYS.includes(ui.key)) ui.key = 'Am';
ui.tab ??= mine() ? 'courses' : 'drills';
ui.course ??= 'blues';
ui.theory ??= { id: LESSONS[0].id };
if (ui.part === 'mine') ui.ex ??= true;
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(ui)); } catch { /* не збереглося — не біда */ } };

const READING = [
  ['Знаки в табі', ['Шість ліній — струни, верхня найтонша. Цифра — лад, 0 — відкрита струна, × — глухий удар.',
    'h — хамер: другу ноту б\'є палець лівої руки. p — pull-off: палець зриває струну. Медіатор обидва рази мовчить. T — тепінг: по ладу б\'є палець правої.',
    '/ і \\ — слайд угору і вниз. Маленька цифра перед нотою — звідки в неї заїхати.',
    '7↗9 — бенд: на 7-му ладу тягни струну, доки не зазвучить як 9-й. ↗¼ — ледь-ледь, ↗¾ — трохи не дотягнути до тону. ⇑ — натягни ще до удару. r — відпусти назад.',
    '~ — вібрато. P.M. з пунктиром — глуши струни ребром долоні, доки він тягнеться. Стрілка над нотою — удар медіатором: зафарбована — вниз, контурна — вгору.']],
  ['Ритм', ['Рахуй уголос нижній рядок: «1 і 2 і». Цифра — удар кліка, «і» — рівно посередині між ударами.',
    'Одне ребро під нотами — восьмі, дві на долю. Два ребра — шістнадцяті, чотири на долю: «1 · і ·».',
    '«3» — тріоль: три рівні ноти на долю, «1 · ·». «6» — шість нот на долю.',
    'Паличка без ребра — нота на цілу долю. Лінія — нота тягнеться далі, бліді цифри під нею — долі, які треба дотримати. Бліда цифра без ноти — пауза.']],
  ['Кнопки', ['«Записати» — відлік, один прохід без прикладу, потім можна послухати себе й побачити, де збився час, чи дотягнуто бенди і яке вібрато. Жовта нота в табі — час або висота, червона — не та чи пропущена.',
    'Список «Am» біля номерів боксів — тональність соло. Форми й лики ті самі, лише зсуваються по грифу, і супровід їде за ними.',
    '«Клік» — метроном: удар на кожну долю, перша доля такту вища. Чотири удари перед початком звучать завжди.',
    '«Супровід» — барабани, бас і акорди. Без нього чути, чи рівно граєш ти сам. Його гучність — повзунок під вправою.',
    '«Мінус» — твій трек із папки марафону. «Радимо» враховує ритм, темп і тональність вправи, у «Соло» гриф сам стає в тональність мінуса. Разом із прикладом мінус не грає: у них різний темп.',
    '«Моя черга» — після прикладу стільки ж тиші: повтори сам, і так по колу.',
    '«Темп ×½» — удвічі повільніше. «ціль» під темпом — до якої швидкості дійти, коли виходить чисто.',
    '«На тон нижче» — для гітари, у якої всі струни опущено на тон: D G C F A D. Приклад, супровід і розбір запису звучать нижче, а лади й назви нот на грифі лишаються звичні. Під мінус гриф стає на два лади вище.',
    '«Боком» біля «Стоп» — повернути екран під час гри: таб і гриф більші. ✕ — грати далі вертикально, «Стоп» — зупинити й повернути назад.',
    '«Вийшло на 80?» — натисни, коли зіграв чисто на цьому темпі. Потім додай 5 і знову дійди до «Вийшло». Смужка під темпом показує, скільки лишилося до цілі.',
    '«Твій темп» — історія за днями. Повна точка — вийшло, порожня — лише грав. День рахується, коли вправа звучала понад 20 секунд.',
    '«Ще…» — рідкісні кнопки: «Пальці» й «На тон нижче».',
    '«Пальці» — номери пальців лівої руки: 1 — вказівний, 2 — середній, 3 — безіменний, 4 — мізинець, 0 — відкрита струна. Кілька однакових цифр на одному ладу — баре: притисни їх одним пальцем.']],
];

// Запис себе: rec — іде зараз, take — останній (лише в пам'яті), recOpen — розгорнуто картку запису
let rec = null;
let take = null;
let recOpen = false;
let trackOpen = false; // картка «Мінус»
let more = false; // рідкі кнопки під «Ще»
let peek = false; // телефон, вправа з плану: список вправ розгорнуто

let root = null;
let wrap = null; // курс із відео стоїть поруч з root: вправу перемальовують, а відео має грати далі
let course = null;
let frame = 0;

// Уроки можна додати й зі списку мінусів
watchFiles(() => { if (root && home()) paint(); });

const courseHooks = {
  quiet: () => { track.stop(); if (rec) drop(); if (playing()) stop(); },
  choose: (l, onPick) => track.choose({ module: l.key, onPick }),
  play: (to) => {
    root.hidden = !to;
    if (!to || (to.part === 'mine' && !mine()?.groups.some((g) => g.id === to.topic))) { root.hidden = true; return; }
    goTo(to, false);
  },
  close: () => closeCourse(),
};

function closeCourse() {
  if (!course) return;
  course.close();
  course.el.remove();
  course = null;
  root.hidden = false;
  wrap.classList.remove('in-course');
  Object.assign(ui, { tab: 'courses', ex: false });
  repaint();
}

/** key — відкрити одразу на цьому модулі. */
async function startCourse(how = openCourse, key = '') {
  try { if (!(await how())) return; } catch (err) { console.error(err); toast(t('Папка не відкрилася')); return; }
  stop();
  track.stop();
  closeCourse();
  wrap.classList.add('in-course');
  const found = key && showModule(key);
  course = courseScreen(courseHooks);
  wrap.prepend(course.el);
  window.scrollTo(0, 0);
  if (found) course.el.querySelector('.cr-mod[open]')?.scrollIntoView({ block: 'start' });
  else if (key) toast(t('У твоїй папці немає відео цього модуля'));
}

export function learnScreen() {
  shown = true;
  soonBack();
  if (!root) {
    root = h('div', { class: 'lr' });
    wrap = h('div', { class: 'cr-wrap' }, root);
    paint();
    remembered.then(() => { if (!course) repaint(); });
  }
  return wrap;
}

/** Пішли з вкладки — тиша і звичайний вигляд. */
export function leave() { shown = false; stack.splice(0).forEach((step) => step.undo(true)); flushTime(); drop(); stop(); track.stop(); course?.pause(); if (full) setFull(false); }

// ---------- кнопка «Назад» телефона ----------

let shown = false;
let stack = []; // кроки, що вже мають запис в історії
/** Куди вести «Назад», від найнижчого кроку: план ← вправа ← урок теорії чи гра. */
function backSteps() {
  if (!shown) return [];
  const toPlan = ['ex', () => { track.stop(); set({ ex: false }); window.scrollTo(0, 0); }];
  const toList = ['pick', () => { set({ pick: true }); window.scrollTo(0, 0); }];
  const at = ui.tab === 'theory' ? ui.from : ui;
  const steps = [];
  if (course) steps.push(['course', closeCourse]);
  else if (at?.tab === 'courses' && at.ex) steps.push(toPlan);
  else if (at?.tab === 'drills' && ui.pick === false && !wide.matches) steps.push(toList);
  if (ui.tab === 'theory' && ui.from && !course) steps.push(['lesson', () => { set({ ...ui.from, from: null }); window.scrollTo(0, 0); }]);
  if ((playing() || turning) && !course && (full || turning || document.body.classList.contains('lr-live'))) steps.push(['play', () => { drop(); stop(); }]);
  return steps;
}
function syncBack() {
  const want = backSteps();
  let i = 0;
  while (i < stack.length && i < want.length && stack[i].name === want[i][0]) i++;
  while (stack.length > i) stack.pop().undo();
  for (; i < want.length; i++) {
    const [name, act] = want[i];
    const step = { name };
    step.undo = backLayer(() => { stack = stack.slice(0, stack.indexOf(step)); act(); soonBack(); });
    stack.push(step);
  }
}
/** Після поточного коду: перемальовування посеред гри на мить усе зупиняє. */
const soonBack = () => queueMicrotask(syncBack);
/** Перед переходом в інший розділ; true — в історії були наші записи. */
export function dropBack() {
  const had = stack.length > 0;
  shown = false;
  syncBack();
  return had;
}

// ---------- на весь екран: альбомна орієнтація ----------

let full = false;
const sideways = matchMedia('(orientation: landscape)');
const wide = matchMedia('(min-width: 1000px)');
export const isFull = () => full;
/** Ширина малюнка: в альбомній на весь екран — ширша, тож у рядок табу влазить більше нот. */
const drawWidth = () => ((full ? sideways.matches : wide.matches) ? 560 : 340);

/** Запис перервано вибором іншого прикладу чи виходом: не зберігати. */
function drop() { if (rec) rec.dropped = true; }

/** Режим гри на телефоні: поки звучить, на екрані лише таб, гриф, режими й велика «Стоп». */
let wasAt = 0;
function live(on) {
  soonBack();
  const { classList } = document.body;
  if (on === classList.contains('lr-live')) return;
  if (on) wasAt = window.scrollY;
  classList.toggle('lr-live', on);
  window.scrollTo(0, on ? 0 : wasAt);
}

/** Перемалювати під новий розмір; якщо грало — почати приклад знову. */
function repaint() {
  const on = playing() && !rec;
  drop();
  stop();
  paint();
  if (on) replay();
}

const replay = () => root.querySelector('.lr-play .btn')?.click();

// Гра горизонтально: кнопка біля «Стоп» повертає екран, «Стоп» — усе назад
let byPlay = false;
let backTo = 0; // прокрутка до повороту
let turning = false;
const upright = () => !wide.matches && !sideways.matches && !full && !course;
const canTurn = () => matchMedia('(pointer: coarse)').matches
  && !!document.documentElement.requestFullscreen && !!screen.orientation?.lock;

async function playTurned() {
  if (turning) return;
  turning = true;
  try {
    audio(); // звук дозволено лише від дотику, а поворот триває довше
    stop(); // приклад почнеться спочатку, коли екран уже повернувся
    await setFull(true);
    byPlay = full;
    if (full && !sideways.matches) await new Promise((done) => { setTimeout(done, 600); sideways.addEventListener('change', done, { once: true }); });
    if (!full) return; // поки повертали, людина вийшла
    if (!sideways.matches) await setFull(false); // телефон не дав повернути — граємо вертикально
    replay();
  } finally { turning = false; soonBack(); }
}

async function setFull(on) {
  if (full === on) return;
  if (on) backTo = window.scrollY;
  full = on;
  if (!on) byPlay = false;
  root.classList.toggle('lr-full', on);
  repaint();
  if (!on) { if (document.body.classList.contains('lr-live')) wasAt = backTo; else window.scrollTo(0, backTo); }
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
sideways.addEventListener('change', () => { if (full) repaint(); else live(playing() && !rec && upright()); });
wide.addEventListener('change', () => { if (root) repaint(); });

// Комп'ютер: пробіл — слухати / стоп, стрілки — сусідній приклад
document.addEventListener('keydown', (e) => {
  if (!root?.isConnected || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('.sheet') || e.target.closest?.('input, textarea, select')) return;
  if (course) { course.key(e); return; }
  if (home()) return;
  if (ui.tab === 'theory') {
    if (e.key === ' ') { e.preventDefault(); if (!e.repeat) root.querySelector('.th-listen .btn').click(); }
    const near = { ArrowRight: 1, ArrowLeft: -1 }[e.key] && lessonNear(ui.theory.id, { ArrowRight: 1, ArrowLeft: -1 }[e.key]);
    if (near) { e.preventDefault(); openLesson(near); }
    return;
  }
  // Пробіл керує тим, що востаннє вмикали: мінусом чи прикладом
  if (e.key === ' ') { e.preventDefault(); if (e.repeat) return; if (track.playing() || (trackOpen && byTrack && !playing())) track.toggle(); else root.querySelector('.lr-play .btn').click(); return; }
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (step && inSession()) { e.preventDefault(); goStage(plan().at + step); return; }
  const list = items();
  const to = step && list[Math.max(0, list.findIndex((x) => x.id === ui.item[slot()])) + step];
  if (to) { e.preventDefault(); set({ item: { ...ui.item, [slot()]: to.id } }); }
});
let byTrack = false;
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

const solo = () => ui.part === 'solo';
const curBox = () => BOXES.find((b) => b.n === ui.box) ?? BOXES[0];
const SETS = { rhythm: RHYTHM, improv: IMPROV, tech: TECH, get mine() { return Object.fromEntries(mine().groups.map((g) => [g.id, g.items])); } };
const STYLES = [['blues', 'Блюз'], ['metal', 'Метал']];
const TOPICS = { rhythm: STYLES, improv: [...STYLES, ['major', 'Мажор'], ['tasks', 'Завдання']], tech: [['bend', 'Бенд'], ['vibrato', 'Вібрато'], ['mute', 'Глушіння'], ['hands', 'Руки'], ['tap', 'Тепінг']], get mine() { return ownGroups().map((g) => [g.id, g.name]); } };
/** Вибрана тема: блюз чи метал спільні для ритму й імпровізації, решта — своя в кожного розділу. */
const topic = () => (ui.part === 'mine' ? (mine().groups.find((g) => g.id === ui.mine) ?? mine().groups[0]).id : ui.part === 'tech' ? ui.tech : (ui.part === 'improv' && ui.topic) || ui.style);
const heavy = () => topic() === 'metal' || (ui.part === 'mine' && mine().groups.find((g) => g.id === topic()).course === 'metal');
const pickTopic = (k) => (ui.part === 'mine' ? { mine: k } : ui.part === 'tech' ? { tech: k } : k === 'blues' || k === 'metal' ? { style: k, topic: '' } : { topic: k });
const items = () => (solo() ? boxItems(curBox(), ui.group, ui.key) : SETS[ui.part][topic()]);
/** Форму, секвенції й переходи вчать рівними нотами: супровід (і свінг) там окремий і типово вимкнений. */
const drill = () => ui.part === 'tech' || (solo() && ['form', 'seqs', 'moves'].includes(ui.group));
const backKey = () => (drill() ? 'backForm' : 'back');
/** Без супроводу такт тримає клік, тож у вправах він типово ввімкнений. */
const clickKey = () => (drill() ? 'clickForm' : 'click');
const slot = () => (solo() ? `${ui.box}-${ui.group}` : `${ui.part}-${topic()}`);
/** Які кроки «Що робити» показати. */
const howKey = () => (solo() ? ui.group : slot());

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
  if (!solo()) {
    const more = ['tech', 'mine'].includes(ui.part) && TOPICS[ui.part][TOPICS[ui.part].findIndex(([k]) => k === topic()) + 1];
    return more ? [t(more[1]), pickTopic(more[0])] : null;
  }
  const group = BOX_GROUPS[BOX_GROUPS.findIndex(([k]) => k === ui.group) + 1];
  if (group) return [t(group[1]), { group: group[0], item: { ...ui.item, [`${ui.box}-${group[0]}`]: undefined } }];
  const box = BOXES[BOXES.indexOf(curBox()) + 1];
  return box ? [t('Бокс {n}', { n: box.n }), { box: box.n, group: 'form' }] : null;
}

let trail = []; // звідки прийшли кнопкою «Далі» в іншу групу чи розділ
const here = (item) => `${slot()}/${item.id}`;
/** Попередній приклад; на початку групи — туди, звідки привело «Далі». */
function prevStep(list, item) {
  const before = list[list.indexOf(item) - 1];
  if (before) return [before.name, { item: { ...ui.item, [slot()]: before.id } }];
  const from = trail.at(-1);
  return from?.to === here(item) ? [from.name, from.change] : null;
}
function stepOn(item, next) {
  const { part, box, group, style, topic: sub, tech, mine: own } = ui;
  const from = { name: item.name, change: { part, box, group, style, topic: sub, tech, mine: own, item: { ...ui.item, [slot()]: item.id } } };
  const old = slot();
  Object.assign(ui, next[1]);
  const now = items();
  if (slot() !== old) trail.push({ ...from, to: here(now.find((x) => x.id === ui.item[slot()]) ?? now[0]) });
  set({});
  window.scrollTo(0, 0);
}

/** Тумблер, як на панелі підсилювача: дотик будь-де перекидає важіль. */
function soundSwitch() {
  const fresh = ui.sound !== 'old';
  return h('button', { type: 'button', class: 'lr-toggle', role: 'switch', 'aria-checked': String(fresh), 'aria-label': t('Живий звук гітари'), onclick: () => {
    set({ sound: fresh ? 'old' : 'new' });
    root.querySelector('.lr-toggle')?.focus({ preventScroll: true, focusVisible: false });
  } },
    h('span', {}, t('Сухий')), h('i', {}, h('b')), h('span', {}, t('Живий')));
}

const MODE = {
  half: '<text x="12" y="18">½</text>',
  turn: '<path d="M6 8h12l-3.5-3.5M18 16H6l3.5 3.5"/>',
  click: '<path d="M9 3h6l4 18H5zM12 16l5-9"/>',
  band: '<ellipse cx="12" cy="8" rx="8" ry="3.4"/><path d="M4 8v8c0 1.9 3.6 3.4 8 3.4s8-1.5 8-3.4V8"/>',
  rec: '<circle cx="12" cy="12" r="6" fill="currentColor"/>',
  track: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  rotate: '<rect x="8" y="3" width="8" height="13" rx="2"/><path d="M4 13c0 4 3 7 8 7h6m-3-3 3 3-3 3"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/>',
};
/** Значок над коротким підписом. */
function mode(name, label) {
  const el = h('span', { class: 'lr-ico', 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="0 0 24 24">${MODE[name]}</svg>`;
  return [el, h('span', {}, label)];
}

function keyPicker() {
  const select = h('select', { onchange: () => set({ key: select.value }) }, selectOptions(KEYS.map((k) => [k, k]), ui.key));
  const el = h('div', { class: 'lr-key' }, select);
  selectPicker(select, t('Тональність'));
  return el;
}

// ---------- карта грифа: де лежить вибраний бокс ----------

/** Приклад лежить нижче боксу (нижній бокс 5) — показуємо ту саму форму на октаву нижче; вище — на октаву вище. */
function away(lo, cols) {
  const f = cols.flatMap((c) => c.notes.map((n) => n.f));
  return lo >= 12 && Math.max(...f) < lo ? 12 : Math.min(...f) >= lo + 6 ? -12 : 0;
}
const boxFrets = (b) => { const all = b.frets.flat().map((f) => f + boxShift(b, ui.key)); return [Math.min(...all), Math.max(...all)]; };

/** Увесь гриф у мініатюрі: порожок, струни, мітки. Яскраво — де грається приклад, блідо — та сама форма на 12 ладів вище чи нижче. */
function neckMap(item, cols) {
  const y = (s) => 6 + STRINGS.indexOf(s) * 8;
  const box = curBox();
  const [top] = boxFrets(box);
  const down = away(top, cols);
  // Перехід — дві форми двома кольорами, інакше одна
  const shapes = item.shapes ?? [[box, boxShift(box, ui.key) - down]];
  const spans = shapes.map(([b, n]) => { const f = b.frets.flat(); return [Math.min(...f) + n, Math.max(...f) + n]; });
  const ends = spans.flat();
  const LAST = Math.max(17, ...ends);
  const left = 18;
  const step = (340 - left - 4) / LAST;
  const x = (f) => (f ? left + (f - 0.5) * step : left - 9);
  let body = '';
  const zone = (a, z, cls) => { const x1 = a ? left + (a - 1) * step : 1; return `<rect class="lr-zone${cls}" x="${x1}" y="1" width="${left + z * step - x1}" height="50" rx="6"/>`; };
  if (!item.shapes) for (const d of [-12, 12]) if (spans[0][0] + d >= 0 && spans[0][1] + d <= LAST) body += zone(spans[0][0] + d, spans[0][1] + d, '');
  spans.forEach(([a, z], k) => { body += zone(a, z, k ? ' on b' : ' on'); });
  for (let f = 0; f <= LAST; f++) body += `<line class="${f ? 'lr-fret' : 'lr-nut'}" x1="${left + f * step}" x2="${left + f * step}" y1="6" y2="46"/>`;
  for (const f of [3, 5, 7, 9, 15, 17]) body += `<circle class="lr-inlay" cx="${x(f)}" cy="26" r="2.6"/>`;
  body += `<circle class="lr-inlay" cx="${x(12)}" cy="18" r="2.6"/><circle class="lr-inlay" cx="${x(12)}" cy="34" r="2.6"/>`;
  for (const s of STRINGS) body += `<line class="lr-wire" x1="${left}" x2="336" y1="${y(s)}" y2="${y(s)}"/>`;
  const tonic = tonicOf(ui.key);
  shapes.forEach(([b, n], k) => { for (const [s, f] of boxNotes(b, n)) body += `<circle class="lr-pin${k ? ' b' : ''}${midi({ s, f }) % 12 === tonic ? ' root' : ''}" cx="${x(f)}" cy="${y(s)}" r="3.3"/>`; });
  const marks = [0, 3, 5, 7, 9, 12, 15, 17].filter((f) => ends.every((e) => Math.abs(f - e) > 1));
  for (const f of new Set([...marks, ...ends])) body += `<text class="lr-svg-t${ends.includes(f) ? ' on' : ''}" x="${x(f)}" y="63">${f}</text>`;
  const el = svg(340, 66, body, spans.map(([a, z], k) => t('Бокс {n} на грифі: лади {a}–{b}', { n: shapes[k][0].n, a, b: z })).join(', '));
  // Дотик до грифа — бокс, чия середина найближче
  el.addEventListener('click', (e) => {
    const r = el.getBoundingClientRect();
    const fret = ((e.clientX - r.left) / r.width * 340 - left) / step + 0.5;
    const far = (b) => { const [a, z] = boxFrets(b); return Math.min(...[-12, 0, 12].filter((d) => a + d >= 0 && z + d <= LAST).map((d) => Math.abs((a + z) / 2 + d - fret))); };
    set({ box: [...BOXES].sort((p, q) => far(p) - far(q))[0].n });
  });
  return el;
}

// ---------- гриф ----------

function fretboard(item, cols) {
  const used = new Map();
  const add = (s, f, extra) => { const k = `${s}${f}`; if (!used.has(k)) used.set(k, { s, f, extra }); };
  if (item.shapes) {
    item.shapes.forEach(([b, n], k) => boxNotes(b, n).forEach(([s, f], i) => {
      add(s, f, false);
      const d = used.get(`${s}${f}`);
      const finger = b.fingers.flat()[i];
      d.part = d.part ? 'ab' : 'ab'[k];
      d.finger = d.finger && d.finger !== finger ? `${d.finger}·${finger}` : finger;
    }));
  } else if (solo()) {
    const b = curBox();
    const shape = boxNotes(b, boxShift(b, ui.key));
    // Нижній бокс 5 (зв'язка 5→1) — та сама форма на октаву нижче
    const low = away(Math.min(...shape.map(([, f]) => f)), cols);
    shape.forEach(([s, f], i) => { add(s, f - low, false); used.get(`${s}${f - low}`).finger = b.fingers.flat()[i]; });
  }
  for (const c of cols) for (const n of c.notes) if (!n.dead) add(n.s, n.f, solo());
  // Завдання: крім нот прикладу — форма, у якій людина грає сама
  for (const [s, f] of item.show ?? []) add(s, f, false);
  // Той самий лад у різних акордах беруть різними пальцями — тоді «1·3»
  if (ui.part === 'rhythm') for (const c of cols) handOf(item, c.notes).forEach((finger, k) => {
    const d = used.get(`${c.notes[k].s}${c.notes[k].f}`);
    if (d && finger != null) d.hand = (d.hand ?? new Set()).add(finger);
  });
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
  const y = (s) => 11 + STRINGS.indexOf(s) * 16;
  const tonic = item.key ? readKey(item.key).root : !solo() ? (item.chords[0][0] === 'D' ? 2 : item.chords[0][0] === 'E' ? 4 : 9) : tonicOf(ui.key);
  const names = noteNames(solo() ? ui.key : 'Am');
  let body = '';
  for (let f = first; f <= hi; f++) if ([3, 5, 7, 9, 15, 17, 19, 21].includes(f)) body += `<circle class="lr-inlay" cx="${x(f)}" cy="${y('G') + 8}" r="4"/>`; else if (f === 12) body += `<circle class="lr-inlay" cx="${x(f)}" cy="${y('B') + 8}" r="4"/><circle class="lr-inlay" cx="${x(f)}" cy="${y('D') + 8}" r="4"/>`;
  for (let f = first; f <= hi + 1; f++) body += `<line class="${open && f === 1 ? 'lr-nut' : 'lr-fret'}" x1="${left + (f - first) * step}" x2="${left + (f - first) * step}" y1="11" y2="91"/>`;
  STRINGS.forEach((s, i) => { body += `<line class="lr-wire" x1="${left}" x2="${W - 8}" y1="${y(s)}" y2="${y(s)}" stroke-width="${1 + i * 0.35}"/>`; });
  for (const n of list) {
    const m = midi(n, item.drop);
    const label = !ui.fingers || ['improv', 'tech', 'mine'].includes(ui.part) ? names[m % 12] : solo() ? (n.finger ?? '·') : n.hand ? [...n.hand].sort().join('·') : '·';
    body += `<g class="lr-dot${m % 12 === tonic ? ' root' : ''}${n.extra ? ' extra' : ''}${key.includes(`${n.s}${n.f}`) ? ' key' : ''}${n.part ? ` p-${n.part}` : ''}" data-n="${n.s}${n.f}" data-m="${m}"><circle cx="${x(n.f)}" cy="${y(n.s)}" r="${Math.min(8, step / 2 - 0.5)}"/>${n.part === 'ab' ? `<path d="M${x(n.f)} ${y(n.s) - 8}a8 8 0 0 1 0 16"/>` : ''}<text x="${x(n.f)}" y="${y(n.s) + 4}">${label}</text></g>`;
  }
  // Слайд переходу — стрілка вздовж струни
  const at = jump(item, cols);
  if (at > 0) {
    const [a, b] = [cols[at - 1].notes[0], cols[at].notes[0]];
    const s = Math.sign(b.f - a.f);
    const [x1, x2] = [x(a.f) + s * 9, x(b.f) - s * 10];
    body += `<line class="lr-jump-line" x1="${x1}" x2="${x2 - s * 5}" y1="${y(a.s)}" y2="${y(a.s)}"/><path class="lr-jump-head" d="M${x2} ${y(a.s)}l${-s * 8} -5v10z"/>`;
  }
  for (let f = first; f <= hi; f++) body += `<text class="lr-svg-t" x="${x(f)}" y="110">${f === first ? t('лад {n}', { n: f }) : f}</text>`;
  const el = svg(W, 113, body, t('Ноти на грифі'));
  el.addEventListener('click', (e) => { const m = e.target.closest('[data-m]')?.dataset.m; if (m && !playing()) ping(Number(m)); });
  return el;
}

// ---------- табулатура ----------

/** Колонка, куди приїжджає слайд переходу: до неї — перший бокс, з неї — другий. */
const jump = (item, cols) => (item.way ? cols.findIndex((c) => c.notes[0]?.tech === 's') : -1);

/** Долі прикладу, на яких медіатор іде вгору. */
function upBeats(item, cols) {
  let n = 0;
  return new Set(item.st ? cols.filter((c) => c.notes.some((x) => !x.tech) && strokeUp(item.st, c.t, n++)).map((c) => c.t) : []);
}

/** Напрямок удару: alt — через один, down — лише вниз, g8/g16 — за місцем у долі (на долю завжди вниз). */
function strokeUp(st, t, n) {
  if (st === 'down') return false;
  return Boolean((st === 'alt' ? n : Math.round((t % 1) * (st === 'g8' ? 2 : 4))) % 2);
}

function tabRows(item, cols) {
  const W = drawWidth();
  // Довга нота займає більше місця: під нею рахуються долі, які вона тримає
  const weight = (c) => (c.notes.length ? Math.max(1, ...c.notes.map((n) => 1 + (n.bend ? 0.8 : 0) + (n.vib ? 0.45 : 0) + (n.grace == null ? 0 : 0.8))) : 0.7) + Math.min(1.7, Math.max(0, c.dur - 1) * 0.55);
  const sizeOf = (list) => list.reduce((sum, i) => sum + weight(cols[i]), 0);
  const names = !solo() && new Set(item.chords).size > 1 ? item.chords : null;
  let cap = (W - 32) / 24.4;
  // Рядок рветься на цілій долі, а де над тактами акорди — на такті (якщо такт узагалі влазить)
  const chunks = (every) => {
    const out = [];
    cols.forEach((c, i) => {
      const at = c.t / every;
      if (Math.abs(at - Math.round(at)) < 1e-6 || !out.length) out.push([]);
      out[out.length - 1].push(i);
    });
    return out;
  };
  const byBar = names ? chunks(4) : [];
  const groups = byBar.length && byBar.every((g) => sizeOf(g) <= cap) ? byBar : chunks(1);
  const split = (cap) => {
    const out = [];
    let size = Infinity;
    for (const g of groups) {
      const w = sizeOf(g);
      if (size + w > cap) { out.push([]); size = 0; }
      out[out.length - 1].push(...g);
      size += w;
    }
    return out;
  };
  // Рядків — якнайменше, але приблизно однакових; крок один на всі: рівні ноти й виглядають рівними
  let rows = split(cap);
  for (let next; (next = split(cap -= 0.5)).length === rows.length && Math.max(...next.map(sizeOf)) <= cap;) rows = next;
  const step = Math.min(full && sideways.matches ? 84 : 38, (W - 32) / Math.max(...rows.map(sizeOf)));
  // Короткий приклад — вужчий малюнок: на тій самій ширині екрана цифри стають більші
  const V = full || wide.matches ? W : Math.min(W, Math.max(W * 0.72, Math.max(...rows.map(sizeOf)) * step + 36));
  const low = item.drop ? 'D' : 'E';
  let picks = 0;
  const slide = jump(item, cols);
  const last = {};
  return rows.map((row) => {
    const strokes = item.st && row.some((i) => cols[i].notes.length);
    const pm = row.some((i) => cols[i].notes.some((n) => n.pm));
    const over = names ? 13 : 0;
    // Над верхньою струною буває літера прийому: їй потрібне місце
    const top = (strokes ? 23 : pm ? 22 : row.some((i) => cols[i].notes.some((n) => n.s === 'e' && (n.tech || n.grace != null))) ? 13 : 9) + over;
    const y = (s) => top + STRINGS.indexOf(s) * 12.5;
    const end = 26 + sizeOf(row) * step + 4;
    const places = [];
    let body = STRINGS.map((s) => `<line class="lr-wire" x1="18" x2="${end}" y1="${y(s)}" y2="${y(s)}"/><text class="lr-svg-t" x="8" y="${y(s) + 4}">${s === 'E' ? low : s}</text>`).join('');
    let x = 26;
    for (const i of row) {
      const c = cols[i];
      const w = weight(c) * step;
      const cx = x + step * (c.notes.some((n) => n.grace != null) ? 1.3 : 0.5);
      if (i && Math.abs(c.t / 4 - Math.round(c.t / 4)) < 1e-6) body += `<line class="lr-barline" x1="${x - 1}" x2="${x - 1}" y1="${y('e')}" y2="${y('E')}"/>`;
      if (names && Math.abs(c.t / 4 - Math.round(c.t / 4)) < 1e-6) body += `<text class="lr-chord" x="${x + 2}" y="10">${names[Math.round(c.t / 4) % names.length]}</text>`;
      places.push({ i, c, cx, right: x + w });
      if (i === slide - 1) body += `<rect class="lr-jump" x="${cx - 12}" y="${y(c.notes[0].s) - 9}" width="${step + 24}" height="18" rx="8"/>`;
      const picked = c.notes.some((n) => !n.tech);
      if (strokes && picked) body += pickMark(strokeUp(item.st, c.t, picks), cx, 2 + over, i);
      if (picked) picks++;
      for (const n of c.notes) {
        const text = n.dead ? '×' : `${n.f}`;
        const bw = Math.min(step - 1, text.length * 8 + 3);
        let extra = '';
        if (n.tech) extra += `<text class="tech" x="${x - 0.5}" y="${y(n.s) - 3}">${n.tech === 's' ? (last[n.s] > n.f ? '\\' : '/') : n.tech === 't' ? 'T' : n.tech}</text>`;
        last[n.s] = n.f;
        if (n.grace != null) extra += `<text class="tech" x="${cx - bw / 2 - 1}" y="${y(n.s) - 2}" style="text-anchor:end">${n.grace}${n.grace < n.f ? '/' : '\\'}</text>`;
        const tail = `${n.bend ? `${n.pre ? '⇑' : '↗'}${n.bend % 1 ? (n.bend - n.f > 1 ? '¾' : '¼') : n.bend}` : ''}${n.vib ? '~' : ''}`;
        if (tail) extra += `<text class="tech" x="${cx + bw / 2 + 1}" y="${y(n.s) + 4}" style="text-anchor:start">${tail}</text>`;
        const cover = tail ? tail.length * 7 + 2 : 0;
        body += `<g class="n${slide < 0 ? '' : i < slide ? ' p-a' : ' p-b'}" data-i="${i}"><rect x="${cx - bw / 2}" y="${y(n.s) - 6.5}" width="${bw + cover}" height="13" rx="3"/><text x="${cx}" y="${y(n.s) + 4.5}">${text}</text>${extra}</g>`;
      }
      if (item.you && !c.notes.length && c.dur >= 4) body += `<text class="lr-you" x="${x + w / 2}" y="${y('G') + 10}">${t('ти')}</text>`;
      x += w;
    }
    if (pm) body += muteMarks(places, y('E') + 18);
    const base = y('E') + (pm ? 23 : 9);
    return svg(V, base + 24, body + rhythm(places, base), t('Табулатура'));
  });
}

/** Удар медіатором: вниз — суцільна стрілка, вгору — контурна. */
function pickMark(up, cx, top, i) {
  const p = up ? [[0, 0], [3.7, 5], [1.4, 5], [1.4, 10], [-1.4, 10], [-1.4, 5], [-3.7, 5]] : [[0, 10], [3.7, 5], [1.4, 5], [1.4, 0], [-1.4, 0], [-1.4, 5], [-3.7, 5]];
  return `<polygon class="lr-pk${up ? ' up' : ''}" data-i="${i}" points="${p.map(([x, y]) => `${cx + x},${top + y}`).join(' ')}"/>`;
}

/** Глушіння долонею, як у звичайних табах: «P.M.» і пунктир до останньої приглушеної ноти. */
function muteMarks(places, y) {
  const runs = [];
  let open = false;
  for (const { c, cx } of places) {
    if (!c.notes.length) continue;
    const muted = c.notes.some((n) => n.pm);
    if (muted && open) runs.at(-1).push(cx); else if (muted) runs.push([cx]);
    open = muted;
  }
  return runs.map((r) => {
    const [from, to] = [r[0] + 17, r.at(-1) + 6];
    return `<text class="lr-pm" x="${r[0] - 8}" y="${y}">P.M.</text>${r.length > 1 ? `<path class="lr-pm-line" d="M${from} ${y - 3.5}H${to}"/><path class="lr-pm-end" d="M${to} ${y - 8}v9"/>` : ''}`;
  }).join('');
}

/** Ритм під рядком: палички й ребра, «3» і «6» над групою, лінія — скільки тримати, а внизу лічба «1 і 2 і». */
function rhythm(places, top) {
  const EPS = 1e-6;
  const beat = (c) => Math.floor(c.t + EPS);
  const beams = ({ c }) => (!c.notes.length || c.dur > 0.5 + EPS ? 0 : c.dur < 0.3 ? 2 : 1);
  const odd = ({ c }) => Math.abs(c.dur * 4 - Math.round(c.dur * 4)) > EPS;
  const line = (x1, x2, y) => `<line class="lr-beam" x1="${x1}" x2="${x2}" y1="${y}" y2="${y}"/>`;
  const foot = top + 9.5;
  let out = '';
  places.forEach((p, k) => {
    const { i, c, cx, right } = p;
    const frac = c.t - beat(c);
    const near = (q) => (q && beat(q.c) === beat(c) ? q : null);
    const prev = near(places[k - 1]);
    const next = near(places[k + 1]);
    const own = beams(p);
    if (c.notes.length) out += `<line class="lr-stem" x1="${cx}" x2="${cx}" y1="${top}" y2="${foot + 1}"/>`;
    for (let level = 1; level <= own; level++) {
      const y = foot - (level - 1) * 3.6;
      if (next && beams(next) >= level) out += line(cx, next.cx, y);
      else if (!prev || beams(prev) < level) out += line(cx, cx + (level > 1 && prev && beams(prev) ? -6 : 6), y);
    }
    // Позначка групи — один раз на долю, біля першої такої ноти
    if (odd(p) && !(prev && places.slice(0, k).some((q) => near(q) && odd(q)))) out += `<text class="lr-tuple" x="${next ? (cx + next.cx) / 2 : cx + 9}" y="${top + 4}">${c.dur < 0.3 ? 6 : 3}</text>`;
    if (c.notes.length && c.dur > 1 + EPS) out += `<line class="lr-hold" x1="${cx}" x2="${right - 4}" y1="${foot}" y2="${foot}"/>`;
    const sign = frac < EPS ? (beat(c) % 4) + 1 : Math.abs(frac - 0.5) < EPS ? 'і' : '·';
    out += `<text class="lr-count${c.notes.length ? '' : ' held'}" data-i="${i}" x="${cx}" y="${top + 21}">${sign}</text>`;
    for (let b = beat(c) + 1; b < c.t + c.dur - EPS; b++) out += `<text class="lr-count held" x="${cx + (right - cx) * (b - c.t) / c.dur}" y="${top + 21}">${(b % 4) + 1}</text>`;
  });
  return out;
}

/** Рядок над табом: з якого боксу в який і де саме переїжджає рука. */
function wayLine(item, cols) {
  const at = jump(item, cols);
  const [a, b] = [cols[at - 1].notes[0], cols[at].notes[0]];
  return h('p', { class: 'lr-way' }, h('b', { class: 'p-a' }, t('Бокс {n}', { n: item.way[0] })), ' → ', h('b', { class: 'p-b' }, t('Бокс {n}', { n: item.way[1] })),
    h('span', {}, t('слайд по струні {s}: {a} → {b}', { s: a.s, a: a.f, b: b.f })));
}

/** Звідки приклад: з чийого уроку й що саме, або що це вправа курсу. */
function origin([name, url, how] = []) {
  if (!name) return [t('Вправа, складена для курсу')];
  const link = h('a', { href: url, target: '_blank', rel: 'noopener' }, `${name} ↗`);
  return { all: [t('Ноти й ритм з уроку: '), link], notes: [t('Ноти з уроку: '), link, t(' · ритм доданий нами')],
    idea: [t('Прийом з уроку: '), link, t(' · приклад складено для курсу')], form: [t('Лади боксу звірено: '), link] }[how];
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

/** Кроки до прикладу; згорнув — лишаються згорнутими. */
/** own — кроки саме до цієї вправи; steps — як її вчити взагалі. */
function howTo(steps, own, text) {
  const list = (items) => h('ol', { class: 'lr-list' }, items.map((s) => h('li', {}, text(t(s)))));
  const el = h('details', { class: 'lr-how', open: ui.how }, h('summary', {}, t('Що робити')), list(own?.steps ?? steps),
    own?.slip ? h('p', { class: 'lr-slip' }, h('b', {}, t('Часта помилка.')), ' ', text(t(own.slip))) : null,
    own ? h('details', { class: 'lr-more' }, h('summary', {}, t('Як вчити')), list(steps)) : null);
  el.addEventListener('toggle', () => { ui.how = el.open; keep(); });
  return el;
}

/** Довідка під прикладом: заголовки зі списками. */
const guide = (title, parts) => h('details', { class: 'lr-src' }, h('summary', {}, title),
  parts.flatMap(([name, list]) => [h('h3', {}, t(name)), h('ul', { class: 'lr-list' }, list.map((r) => h('li', {}, t(r))))]));

/** Свої приклади з файлів: додати чи прибрати. Файли складаються: новий не чіпає решти. */
function ownFiles() {
  const input = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    try {
      const got = await addMine(await file.text());
      set({ course: got.groups[0].course });
      toast(t('Додано прикладів: {n}', { n: got.groups.reduce((n, g) => n + g.items.length, 0) }));
    } catch (err) { console.warn(err.message); toast(t('Це не файл із прикладами або він пошкоджений. Нічого не змінено')); }
  } });
  return fold('files', false, t('Мої файли'), [
    mineFiles().map((f) => h('div', { class: 'lr-file' }, h('span', {}, f.title),
      h('button', { type: 'button', class: 'btn mini quiet', 'aria-label': t('Прибрати: {x}', { x: f.title }), onclick: async () => { await dropMine(f); paint(); toast(t('Файл прибрано'), { action: t('Повернути'), onAction: async () => { await addMine(JSON.stringify(f)); paint(); } }); } }, t('Прибрати')))),
    h('p', {}, t('Табулатури з твоїх матеріалів. З увімкненим Google Диском файл сам з\'явиться на інших твоїх пристроях. На сайт він не потрапляє.')),
    h('div', { class: 'lr-mod-go' }, h('button', { type: 'button', onclick: () => input.click() }, t('+ Додати файл')), input)], 'lr-files');
}

// Файли приїхали з Диска: головну курсу перемалювати, відкриту вправу не чіпати, хіба що її розділ зник
window.addEventListener('mine-change', () => {
  if (!root) return;
  if (ui.part === 'mine' && !mine()?.groups.some((g) => g.id === ui.mine)) { stop(); drop(); Object.assign(ui, { part: 'solo', ex: false }); keep(); paint(); } else if (home()) paint();
});

/** Перейти до вправи: з плану курсу чи уроку. */
function goTo({ topic: k, id, ...to }, top = true) {
  Object.assign(ui, to, { ex: true, pick: false });
  peek = false;
  if (k) Object.assign(ui, pickTopic(k));
  set(id ? { item: { ...ui.item, [slot()]: id } } : {});
  if (top) window.scrollTo(0, 0);
}

const COURSES = { blues: ['Блюз', MARATHON], metal: ['Метал', METAL] };
const home = () => ui.tab === 'courses' && !ui.ex;
const ownGroups = () => (mine()?.groups ?? []).filter((g) => g.course === ui.course);

/** Курси — план за модулями, вправи — усе, що є, за розділами. */
const tabs = () => segmented([['theory', t('Теорія')], ['drills', t('Вправи')], ...Object.entries(COURSES).map(([k, [name]]) => [k, t(name)])], ui.tab === 'courses' ? ui.course : ui.tab, (v) => {
  track.stop();
  set(v === 'theory' ? { tab: v, from: null } : v === 'drills' ? { tab: v, ex: false, pick: true, ...(ui.part === 'mine' ? { part: 'solo' } : {}) } : { tab: 'courses', course: v, ex: false });
  window.scrollTo(0, 0);
}, 'lr-tabs');

/** Урок теорії; from — куди повернутися кнопкою «До вправи». */
function openLesson(id, from = ui.from) {
  track.stop();
  set({ tab: 'theory', from, theory: { ...ui.theory, id } });
  window.scrollTo(0, 0);
}
const theoryHooks = {
  get width() { return drawWidth(); },
  keep,
  open: (id) => openLesson(id),
  go: (to) => { Object.assign(ui, { tab: 'drills', from: null }); goTo(to); },
  isDone: (id) => isDone(`theory/${id}`),
  toggleDone: async (id) => { try { await toggleDone(`theory/${id}`); } catch { toast(t('Не збереглося')); } },
};
function theoryScreen() {
  const { from } = ui;
  ui.ear ??= {};
  const ear = earCard(ui.ear, keep);
  const game = fold('ear', false, t('Слух: що звучить?'), ear.body);
  game.addEventListener('toggle', () => { if (!game.open) ear.hush(); });
  return [tabs(), game, h('div', { class: 'lr-pick' },
    from ? h('button', { type: 'button', class: 'btn mini th-back', onclick: () => { set({ ...from, from: null }); window.scrollTo(0, 0); } }, `← ${t('До вправи')}`) : null,
    lessonRow(ui.theory, theoryHooks)), lessonCard(ui.theory, theoryHooks)];
}
const whyButton = (lesson, from) => h('button', { type: 'button', class: 'lr-why', onclick: () => openLesson(lesson.id, from) }, t('Урок: {name}', { name: t(lesson.name) }), ' →');

/** Ключі позначок «вийшло» для всього, куди веде кнопка плану. */
function keysOf({ part, box, group, topic: k, id }) {
  const at = part === 'solo' ? `${box}-${group}` : `${part}-${k}`;
  const ids = id ? [id] : (part === 'solo' ? boxItems(BOXES.find((b) => b.n === box), group, ui.key) : SETS[part][k]).map((x) => x.id);
  return ids.map((x) => `${at}/${x}`);
}
const passed = (keys) => keys.filter(isDone).length;

const videoKey = (m) => (Number(m.n) ? m.n : 'T');

/** Згортна картка. Пам'ятає лише вибір, що відрізняється від початкового стану: поточний модуль далі відкривається сам. */
function fold(id, open, head, body, cls = '') {
  const el = h('details', { class: `lr-mod fold ${cls}`, 'data-fold': id, open: ui.fold?.[id] ?? open }, h('summary', {}, h('h3', {}, head)), body);
  el.addEventListener('toggle', () => {
    const { [id]: _, ...rest } = ui.fold ?? {};
    ui.fold = el.open === open ? rest : { ...rest, [id]: el.open };
    keep();
  });
  return el;
}

/** Пісні до модуля: кожна відкриває сам ролик на YouTube. */
const songLink = ([artist, song, id, note, tab]) => h('div', { class: 'lr-song' },
  h('a', { href: `https://www.youtube.com/watch?v=${id}`, target: '_blank', rel: 'noopener' }, h('b', {}, `▶ ${artist} — «${song}»`), h('span', {}, t(note))),
  tab ? h('a', { class: 'lr-ug', href: `https://tabs.ultimate-guitar.com/tab/${tab}`, target: '_blank', rel: 'noopener', 'aria-label': t('Офіційний таб: {name}', { name: song }) }, t('Таб ↗')) : null);
const hearCard = ([first, ...rest]) => h('div', { class: 'lr-hear' }, h('small', {}, t('Послухай')), songLink(first),
  rest.length ? h('details', { class: 'lr-more' }, h('summary', {}, t('Ще {n}', { n: rest.length })), rest.map(songLink)) : null);

// Час над піснею: пішов у таб — запам'ятали коли, повернувся — питаємо, чи записати
const LONGEST = 3 * 3600; // довше — просто забув закрити
const songHooks = {
  onLeave: (s) => { ui.songAt = { key: s.key }; keep(); },
  onSaved: () => repaint(),
};
function songAway() { if (ui.songAt && !ui.songAt.left) { ui.songAt.left = Date.now(); keep(); } }
function songBack() {
  const at = ui.songAt;
  if (!at?.left || at.sec) return;
  const sec = Math.round((Date.now() - at.left) / 1000);
  if (sec < 60 || sec > LONGEST) delete ui.songAt; else at.sec = sec;
  keep();
  if (!root?.isConnected || !home()) return;
  repaint();
  if (at.sec) window.scrollTo(0, 0); // питання — вгорі сторінки
}
document.addEventListener('visibilitychange', () => (document.hidden ? songAway() : songBack()));
songBack(); // застосунок могли вивантажити, поки людина грала

function songAsk() {
  const at = ui.songAt;
  const s = at?.sec && songBy(at.key);
  if (!s) return null;
  const min = Math.round(at.sec / 60);
  const end = () => { delete ui.songAt; keep(); repaint(); };
  return h('div', { class: 'lr-mod sg-ask', role: 'status' }, h('p', {}, t('Грав «{name}» {n} хв?', { name: s.title, n: min })),
    h('button', { type: 'button', class: 'btn primary', onclick: async () => {
      try { await logPlay(dayOf(new Date(at.left)), songKey(s), at.sec); } catch { toast(t('Не збереглося')); return; }
      end();
      toast(t('Записано: {n} хв', { n: min }), { action: t('Змінити темп'), onAction: () => songSheet(songBy(s.key) ?? s, songHooks.onSaved) });
    } }, t('Записати')),
    h('button', { type: 'button', class: 'btn', onclick: end }, t('Ні')));
}

/** Головна курсу: продовжити, відео, модулі з вправами, свої файли. */
function courseHome() {
  const [, plan] = COURSES[ui.course];
  const link = (text, url) => h('a', { href: url, target: '_blank', rel: 'noopener' }, `${text} ↗`);
  const own = ownGroups();
  /** Кнопка плану: скільки вийшло з кількох вправ, ✓ — усе. */
  const step = (label, to, cls = '') => {
    const keys = keysOf(to);
    const n = passed(keys);
    return h('button', { type: 'button', class: `${cls}${n === keys.length ? ' done' : ''}`, onclick: () => goTo(to) }, label, n === keys.length ? h('small', {}, '✓') : keys.length > 1 ? h('small', {}, n ? `${n}/${keys.length}` : String(keys.length)) : null);
  };
  const ownButton = (g) => step(g.name, { part: 'mine', topic: g.id }, 'own');
  const keysIn = (m) => [...new Set([...own.filter((g) => g.module === m.n).map((g) => ({ part: 'mine', topic: g.id })), ...m.go.map(([, to]) => to)].flatMap(keysOf))];
  const all = [...new Set(plan.flatMap(keysIn))];
  const last = ui.last?.[ui.course];
  const there = last && (last.to.part !== 'mine' || own.some((g) => g.id === last.to.topic));
  const now = plan.find((m) => passed(keysIn(m)) < keysIn(m).length);
  const spare = own.filter((g) => !plan.some((m) => m.n === g.module));
  const songs = songsCard(songHooks);
  return [
    h('div', { class: 'lr-top' }, tabs(),
      there ? h('button', { type: 'button', class: 'btn lr-go-on', onclick: () => goTo(last.to) }, t('Продовжити: {name}', { name: last.name })) : null,
      h('small', {}, t('Вийшло {a} з {b}', { a: passed(all), b: all.length }))),
    songAsk(),
    todayCard(),
    fold('songs', false, songs.head, songs.body, 'sg'),
    progressCard({ open: Boolean(ui.pgOpen), onToggle: (on) => { ui.pgOpen = on; keep(); }, find: findTarget, go: goTo }),
    ui.course === 'blues' && !known() ? fold('video', true, t('Уроки з відео'), [
      h('p', {}, phone() ? t('Папка з уроками на телефоні чи флешці — «Вибрати папку», там потім «Зберегти все». Окремі файли, наприклад із Telegram, — «Додати файли».') : t('Вибери папку з уроками марафону: відео відкриється поруч із вправою.')),
      h('div', { class: 'lr-mod-go' }, h('button', { type: 'button', class: 'own', onclick: () => startCourse() }, t('Вибрати папку')),
        phone() ? h('button', { type: 'button', onclick: () => startCourse(addFiles) }, t('Додати файли')) : null)], 'lr-video') : null,
    h('div', { class: 'lr-plan' }, plan.map((m) => fold(`${ui.course}-${m.n}`, m === now, [h('i', {}, t(m.n)), t(m.name), h('small', {}, `${passed(keysIn(m))}/${keysIn(m).length}`)], [h('p', {}, t(m.gist)), m.more ? h('details', { class: 'lr-more' }, h('summary', {}, t('Докладніше')), [t('Нове'), t('Часта помилка'), t('Іди далі, коли')].map((k, i) => h('p', {}, h('b', {}, i < 2 ? `${k}.` : k), ' ', t(m.more[i])))) : null,
      h('div', { class: 'lr-mod-go' }, ui.course === 'blues' && known() && hasVideo(videoKey(m)) ? h('button', { type: 'button', class: 'video', onclick: () => startCourse(openCourse, videoKey(m)) }, t('▶ Відео')) : null,
        own.filter((g) => g.module === m.n).map(ownButton),
        m.go.map(([label, to]) => step(t(label), to))),
      HEAR[ui.course][m.n] ? hearCard(HEAR[ui.course][m.n]) : null,
      m.why ? whyButton(LESSONS.find((l) => l.id === m.why), null) : null,
      m.url ? link(t('Урок на сайті марафону'), m.url) : null])),
    spare.length ? h('section', { class: 'lr-mod' }, h('h3', {}, t('Ще з твоїх файлів')), h('div', { class: 'lr-mod-go' }, spare.map(ownButton))) : null,
    ui.course === 'blues' && known() ? h('section', { class: 'lr-mod' }, h('h3', {}, t('Усі відео')), h('p', {}, t('Уся папка: пошук, вправи на техніку, твої закладки й нотатки.')),
      h('div', { class: 'lr-mod-go' }, h('button', { type: 'button', class: 'video', onclick: () => startCourse() }, t('▶ Усі відео')))) : null,
    ui.course === 'blues' ? fold('site', false, t('Ще на сайті марафону'), MARATHON_MORE.map(([name, url]) => link(t(name), url))) : null,
    ownFiles()),
  ];
}

// ---------- «Сьогодні»: заняття з чотирьох етапів ----------

const KIND = { warm: 'Розминка', main: 'Головне', lick: 'Лик', solo: 'Соло', repeat: 'Повторення', free: 'Своє' };
let session = null; // план заняття, що йде: екран вправи показує етап і час
let paused = false;
let heard = 0; // секунди, ще не записані в день
let beat = 0;
const inSession = () => Boolean(session) && ui.tab === 'courses' && ui.ex && !course;

/** Сьогоднішнє заняття цього курсу; учорашнє недогране не тягнеться. */
function plan() {
  const day = dayOf();
  // Опівночі заняття не обривається: новий день — коли його вже закрили
  if (ui.today?.day !== day && !session) ui.today = { day };
  ui.today[ui.course] ??= { size: ui.daySize ?? 20, swap: [0, 0, 0, 0], at: 0, spent: 0, stages: null, over: false };
  return ui.today[ui.course];
}

/** Вправи, куди веде кнопка плану: { key, to, name }. */
function targetsOf(to) {
  const { part, box, group, topic: k, id } = to;
  const list = part === 'solo' ? boxItems(BOXES.find((b) => b.n === box), group, ui.key) : SETS[part]?.[k] ?? [];
  const keys = part === 'solo' ? `${box}-${group}` : `${part}-${k}`;
  return list.filter((x) => !id || x.id === id).map((x) => ({ key: `${keys}/${x.id}`, name: x.name, bpm: x.bpm, goal: x.goal, to: part === 'solo' ? { part, box, group, id: x.id } : { part, topic: k, id: x.id } }));
}

function composeToday(p) {
  const [, steps] = COURSES[ui.course];
  const known2 = new Set();
  const modules = steps.map((m) => [...ownGroups().filter((g) => g.module === m.n).map((g) => ({ part: 'mine', topic: g.id })), ...m.go.map(([, to]) => to)]
    .flatMap((to) => (to.part === 'mine' && !mine() ? [] : targetsOf(to))).filter((x) => !known2.has(x.key) && known2.add(x.key)));
  const lastTo = ui.last?.[ui.course]?.to;
  const lastKey = lastTo && (lastTo.part !== 'mine' || mine()) ? targetsOf(lastTo)[0]?.key : '';
  const at = modules.findIndex((list) => list.some((x) => x.key === lastKey));
  // «Теорія» марафону без номера — довідка, з неї не починають
  const from = at >= 0 ? at : steps.findIndex((m) => Number(m.n));
  const licksTo = (i) => {
    const seen = steps.slice(0, i + 1).flatMap((m) => m.go.map(([, to]) => to));
    const boxes = [...new Set([1, ...seen.filter((to) => to.part === 'solo').map((to) => to.box)])];
    const solos = ui.course === 'metal' ? seen.filter((to) => to.part === 'improv').flatMap(targetsOf) : [];
    return [...solos, ...boxes.flatMap((box) => ['licks', 'wheels'].flatMap((group) => targetsOf({ part: 'solo', box, group })))];
  };
  return compose({ modules, from, licksTo, warm: WARM[ui.course].flatMap(targetsOf), free: FREE[ui.course].flatMap(targetsOf), done: isDone, last: lastPlayed, swap: p.swap, size: p.size });
}

/** Вправа за ключем позначки: «1-licks/1.1», «tech-bend/t1». Файл із власними прикладами могли прибрати. */
function findTarget(key) {
  const [at, id] = [key.slice(0, key.indexOf('/')), key.slice(key.indexOf('/') + 1)];
  const [head, tail] = [at.slice(0, at.indexOf('-')), at.slice(at.indexOf('-') + 1)];
  if (head === 'mine' && !mine()) return null;
  return targetsOf(Number(head) ? { part: 'solo', box: Number(head), group: tail, id } : { part: head, topic: tail, id })[0] ?? null;
}
const tempoNow = (x) => Math.round(ui.bpm[x.key.replace('/', '-')] ?? x.bpm);

const sounded = new Map(); // «вправа@темп» → секунди за цей запуск застосунку
/** Темп іде в історію, коли на ньому справді грали, а не лише послухали початок. */
function notePlayed(key, bpm, sec) {
  if (sec <= 0) return;
  const at = `${key}@${bpm}`;
  sounded.set(at, (sounded.get(at) ?? 0) + sec);
  if (sounded.get(at) >= 20) logTempo(key, dayOf(), bpm).catch((err) => console.warn(err.message));
}

/** Зіграні секунди — у щоденник. */
function flushTime() {
  if (!session || heard < 1) return;
  const sec = heard;
  heard = 0;
  logPlay(ui.today.day, session.stages[session.at].key, sec).catch((err) => console.warn(err.message));
  keep();
}

/** М'який дзвін: час етапу вийшов. Гру не обриває. */
function chime() {
  if (rec) return;
  const ctx = audio();
  [[880, 0], [1318.5, 0.18]].forEach(([freq, at]) => {
    const tone = new OscillatorNode(ctx, { frequency: freq });
    const loud = new GainNode(ctx, { gain: 0 });
    const from = ctx.currentTime + 0.05 + at;
    loud.gain.setValueAtTime(0, from);
    loud.gain.linearRampToValueAtTime(0.16, from + 0.01);
    loud.gain.exponentialRampToValueAtTime(0.0005, from + 1.3);
    tone.connect(loud).connect(ctx.destination);
    tone.start(from);
    tone.stop(from + 1.4);
  });
}

function showTime() {
  const x = plan().stages[plan().at];
  root.querySelectorAll('.td-time').forEach((el) => { el.textContent = clockText(x.left); });
  const bar = root.querySelector('.td-bar');
  bar?.classList.toggle('over', x.left <= 0);
  bar?.style.setProperty('--gone', String(Math.min(1, 1 - x.left / (x.min * 60))));
}

let tickAt = 0;
function tick() {
  const now = performance.now();
  const sec = Math.min(2, (now - tickAt) / 1000);
  tickAt = now;
  if (!session) { clearInterval(beat); return; }
  if (!inSession() || paused || document.hidden || !root.isConnected) return;
  const p = plan();
  const x = p.stages[p.at];
  // Відійшов і забув: понад подвійний час етапу не рахується
  if (x.left <= -x.min * 60) return;
  const before = x.left;
  x.left -= sec;
  p.spent += sec;
  heard += sec;
  if (before > 0 && x.left <= 0) { chime(); keep(); }
  if (heard > 30) flushTime();
  showTime();
}

let awake = null;
/** Екран не гасне, поки йде заняття: руки на гітарі. */
function stayAwake(on) {
  if (!on) { awake?.release(); awake = null; return; }
  navigator.wakeLock?.request('screen').then((w) => { if (session) { awake?.release(); awake = w; } else w.release(); }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (document.hidden) flushTime(); else if (session) stayAwake(true); });

function startSession() {
  const p = plan();
  if (!p.stages) p.stages = composeToday(p);
  // Файл із власними прикладами могли прибрати
  if (!p.stages.every((x) => (x.to.part !== 'mine' || mine()) && targetsOf(x.to).length)) Object.assign(p, { stages: composeToday(p), at: 0 });
  audio(); // дзвін дозволено лише після дотику
  session = p;
  paused = false;
  heard = 0;
  tickAt = performance.now();
  clearInterval(beat);
  beat = setInterval(tick, 1000);
  stayAwake(true);
  track.stop();
  goTo(p.stages[p.at].to);
}

/** Інший етап. Звук стихає: спершу подивитися, що грати. За останнім — кінець. */
function goStage(i) {
  const p = plan();
  if (i < 0) return;
  flushTime();
  heard = 0;
  drop();
  stop();
  track.stop();
  if (full) setFull(false);
  if (i >= p.stages.length) {
    p.over = true;
    session = null;
    stayAwake(false);
    set({ ex: false });
    window.scrollTo(0, 0);
    return;
  }
  p.at = i;
  goTo(p.stages[i].to);
}

/** Під назвою вправи: час, пауза, наступний етап. */
function stageBar(stage, goNext) {
  const p = plan();
  const hold = h('button', { type: 'button', class: 'td-hold', 'aria-pressed': String(paused), 'aria-label': t('Пауза заняття'), onclick: () => {
    paused = !paused;
    hold.setAttribute('aria-pressed', String(paused));
    hold.firstChild.textContent = paused ? '▶' : '❚❚';
  } }, h('i', { 'aria-hidden': 'true' }, paused ? '▶' : '❚❚'), h('b', { class: 'td-time' }, clockText(stage.left)));
  return h('div', { class: `td-bar${stage.left <= 0 ? ' over' : ''}`, style: `--gone:${Math.min(1, 1 - stage.left / (stage.min * 60))}` },
    hold,
    h('div', { class: 'td-line', role: 'img', 'aria-label': t('Етап {a} з {b}', { a: p.at + 1, b: p.stages.length }) }, p.stages.map((x, i) => h('span', { class: i < p.at ? 'was' : i === p.at ? 'now' : '', style: `flex-grow:${x.min}` }))),
    h('button', { type: 'button', class: 'td-next', onclick: goNext }, p.at + 1 < p.stages.length ? t('Далі') : t('Готово')));
}

/** Картка на головній курсу: з чого складається заняття і скільки зіграно за тиждень. */
function todayCard() {
  const p = plan();
  const list = p.stages ?? composeToday(p);
  const begun = Boolean(p.stages) && !p.over;
  const week = weekDays();
  const played = week.map(daySeconds);
  const total = Math.round(played.reduce((a, b) => a + b, 0) / 60);
  const change = (to) => { Object.assign(p, to); keep(); repaint(); };
  const again = () => change({ stages: null, at: 0, spent: 0, over: false });
  const open = !ui.dayShut;
  const song = songNow();
  const card = h('details', { class: 'lr-mod fold td', open },
    h('summary', {}, h('h3', {}, p.over ? t('Готово: {n} хв', { n: Math.max(1, Math.round(p.spent / 60)) }) : t('Сьогодні'),
      p.over ? null : h('small', { class: 'td-brief' }, begun ? t('{a} з {b}', { a: p.at + 1, b: list.length }) : t('{n} хв', { n: p.size })),
      h('span', { class: 'td-week', role: 'img', 'aria-label': t('Цього тижня: {n} хв', { n: total }) }, ['П', 'В', 'С', 'Ч', 'П', 'С', 'Н'].map((d, i) => h('i', { class: `${played[i] >= 60 ? 'on' : ''}${week[i] === dayOf() ? ' now' : ''}` }, t(d))), total ? h('small', {}, t('{n} хв', { n: total })) : null))),
    h('ol', { class: 'td-list' }, list.map((x, i) => {
      const was = begun && i < p.at;
      const mark = h('button', { type: 'button', class: `td-mark${isDone(x.key) ? ' on' : ''}`, 'aria-pressed': String(isDone(x.key)), onclick: async () => {
        try { await markTempo(x.key, dayOf(), tempoNow(findTarget(x.key) ?? x)); } catch { toast(t('Не збереглося')); return; }
        repaint();
      } }, t('✓ Вийшло'));
      return h('li', { class: was ? 'was' : begun && i === p.at ? 'now' : '' }, h('span', {}, t('{n} хв', { n: x.min })),
        h('div', {}, h('small', {}, t(KIND[x.kind])), h('b', {}, t(x.name))),
        p.over ? mark : begun ? null : h('button', { type: 'button', class: 'td-swap', 'aria-label': t('Інша вправа: {name}', { name: t(KIND[x.kind]) }), onclick: () => change({ swap: p.swap.map((n, k) => (k === i ? n + 1 : n)) }) }, '↻'));
    })),
    song ? h('div', { class: 'td-song' }, h('div', {}, h('small', {}, t('Пісня')), h('b', {}, song.title)), tabLink(song, songHooks.onLeave)) : null,
    h('div', { class: 'td-go' },
      p.over ? h('button', { type: 'button', class: 'btn', onclick: again }, t('Ще одне заняття'))
        : h('button', { type: 'button', class: 'btn primary', onclick: startSession }, begun ? t('▶ Продовжити · {a} з {b}', { a: p.at + 1, b: list.length }) : t('▶ Почати')),
      begun ? h('button', { type: 'button', class: 'btn', onclick: again }, t('Спочатку')) : null,
      p.stages ? null : segmented(Object.keys(SIZES).map((n) => [n, t('{n} хв', { n })]), String(p.size), (n) => { ui.daySize = Number(n); change({ size: Number(n) }); }, 'td-size')));
  card.addEventListener('toggle', () => { ui.dayShut = !card.open; keep(); });
  return card;
}

/** Що відкрито з плану — щоб повернутися сюди наступного разу. */
function remember(item) {
  const to = solo() ? { part: 'solo', box: ui.box, group: ui.group, key: ui.key, id: item.id } : { part: ui.part, topic: topic(), id: item.id };
  ui.last = { ...ui.last, [ui.course]: { to, name: t(item.name) } };
  keep();
}

// ---------- екран ----------

function paint() {
  soonBack();
  tuneDown(ui.low ? -2 : 0);
  useNewSound(ui.sound !== 'old');
  cancelAnimationFrame(frame);
  if (ui.part === 'mine' && (!mine() || (ui.tab === 'drills' && !course))) { ui.part = 'solo'; ui.ex = false; }
  if (session && (home() || ui.tab === 'drills' || course)) { flushTime(); session = null; stayAwake(false); }
  root.classList.toggle('lr-home', home());
  if (home()) {
    root.replaceChildren(...[...courseHome(), guide(t('З чого почати і що далі'), ROUTE), guide(t('Як читати таб і кнопки'), READING)].filter(Boolean));
    return;
  }
  if (ui.tab === 'theory' && !course) { root.replaceChildren(...theoryScreen()); return; }
  const list = items();
  const item = list.find((x) => x.id === ui.item[slot()]) ?? list[0];
  const cols = parse(item.seq, item.d);
  const bpmKey = `${slot()}-${item.id}`;
  const bpm = ui.bpm[bpmKey] ?? item.bpm;
  const feel = solo() ? (ui[backKey()] === 'none' ? null : ui[backKey()]) : ui.part !== 'tech' && ui.backing ? item.feel ?? (heavy() ? 'metal' : 'blues') : null;
  const tone = item.tone ?? (ui.part === 'rhythm' ? 'metal' : ui.part === 'mine' || (ui.part === 'improv' && topic() !== 'metal') ? 'crunch' : 'lead');

  const btn = h('button', { type: 'button', class: 'btn primary', onclick: toggle }, t('▶ Слухати'));
  const bpmText = h('b', {}, String(Math.round(bpm * (ui.slow ? 0.5 : 1))));
  const again = () => { if (playing()) { stop(); run(); } };
  const changeBpm = (d) => {
    const next = Math.min(220, Math.max(40, (ui.bpm[bpmKey] ?? item.bpm) + d));
    ui.bpm = { ...ui.bpm, [bpmKey]: next };
    keep();
    bpmText.textContent = String(Math.round(next * (ui.slow ? 0.5 : 1)));
    showMark();
    again();
  };
  // Позначка пам'ятає темп: на вищому можна відмітити ще раз
  const current = () => Math.round((ui.bpm[bpmKey] ?? item.bpm) * (ui.slow ? 0.5 : 1));
  const markBtn = h('button', { type: 'button', class: 'btn lr-done', onclick: async () => {
    const bpm1 = current();
    let won = false;
    try { won = await markTempo(here(item), dayOf(), bpm1); } catch { toast(t('Не збереглося')); return; }
    // Лише позначка: перемальовувати картку не можна — обірвало б звук
    showMark();
    showChart();
    itemRow?.children[list.indexOf(item)]?.classList.toggle('done', isDone(here(item)));
    if (won && item.goal > bpm1 && !ui.slow) toast(t('Є на {n}! Далі — {m}', { n: bpm1, m: bpm1 + 5 }), { action: t('Поставити {m}', { m: bpm1 + 5 }), onAction: () => { if (markBtn.isConnected) changeBpm(5); } });
  } });
  const way = item.goal ? h('i', { class: 'pg-bar lr-way-up', 'aria-hidden': 'true' }) : null;
  function showMark() {
    const best = isDone(here(item)) ? bestTempo(here(item)) : 0;
    const on = isDone(here(item)) && (!best || current() <= best);
    markBtn.classList.toggle('on', on);
    markBtn.setAttribute('aria-pressed', String(on));
    markBtn.textContent = on ? (best ? t('✓ Вийшло на {n}', { n: best }) : t('✓ Вийшло')) : best ? t('Вийшло на {n}. Уже й на {m}?', { n: best, m: current() }) : t('Вийшло на {n}?', { n: current() });
    way?.style.setProperty('--part', String(climb(best, item.bpm, item.goal)));
  }
  showMark();
  const chartBox = h('div');
  function showChart() { chartBox.replaceChildren(...[tempoChart(here(item), item, drawWidth())].filter(Boolean)); }
  showChart();
  const recKey = `${bpmKey}-${solo() ? ui.key : ''}${ui.low ? '-low' : ''}`;
  const option = (name, label) => {
    const el = h('button', { type: 'button', 'aria-pressed': String(ui[name]), onclick: () => {
      ui[name] = !ui[name];
      keep();
      if (['fingers', 'backing', 'low'].includes(name)) { const on = playing(); paint(); if (on) replay(); return; }
      el.setAttribute('aria-pressed', String(ui[name]));
      changeBpm(0);
    } }, label);
    return el;
  };

  const neck = fretboard(item, cols);
  const rows = tabRows(item, cols);
  const tab = h('div', { class: 'lr-tab', style: `--row:${Math.max(...rows.map((r) => r.viewBox.baseVal.height / r.viewBox.baseVal.width))}` }, rows);
  // Кілька акордів в одному прикладі: на грифі яскравий лише той, що звучить або вибраний
  const chordal = new Set(item.seq.match(/@\w+/g)).size > 1;
  const focus = (i) => { if (chordal) neck.querySelectorAll('[data-n]').forEach((d) => d.classList.toggle('dim', !cols[i].notes.some((n) => `${n.s}${n.f}` === d.dataset.n))); };
  // Пальці саме того акорду, що звучить або вибраний
  const hand = (i) => {
    if (!ui.fingers || ui.part !== 'rhythm') return;
    handOf(item, cols[i].notes).forEach((finger, k) => {
      const label = neck.querySelector(`[data-n="${cols[i].notes[k].s}${cols[i].notes[k].f}"] text`);
      if (label && finger != null) label.textContent = finger;
    });
  };
  const show = (i) => { focus(i); hand(i); };
  if (chordal) show(0);
  const bars = !item.form && !chordal ? [] : item.chords.map((c, k) => (chordal
    ? h('button', { type: 'button', onclick: () => { if (!playing()) show(cols.findIndex((x) => x.t >= k * 4 - 1e-6)); } }, c) : h('span', {}, c)));

  function toggle() {
    if (playing()) { stop(); if (byPlay) setFull(false); return; }
    run();
  }

  function run(extra = {}, done) {
    course?.pause();
    track.stop();
    byTrack = false;
    const now = (ui.bpm[bpmKey] ?? item.bpm) * (ui.slow ? 0.5 : 1);
    const since = performance.now();
    play({ cols, bpm: now, tone, ups: upBeats(item, cols), drop: item.drop, ring: item.ring, feel, chords: solo() ? VAMP[ui[backKey()]] : item.chords, shift: solo() ? (KEYS.indexOf(ui.key) + 6) % 12 - 6 : 0,
      pad: ui.part !== 'rhythm', vol: ui.backVol, click: ui[clickKey()], gap: ui.gap, ...extra }, (finished) => { notePlayed(here(item), Math.round(now), (performance.now() - since) / 1000 - 240 / now); showChart(); live(false); cancelAnimationFrame(frame); light(-1); btn.textContent = t('▶ Слухати'); done?.(finished); });
    btn.textContent = t('■ Стоп');
    soonBack();
    if (upright()) { live(true); follow(); return; }
    // Гриф сховався під нижнє меню — під'їхати, щоб таб і гриф було видно разом
    const hidden = full ? 0 : neck.getBoundingClientRect().bottom - (document.querySelector('.tabs')?.getBoundingClientRect().top ?? innerHeight);
    if (hidden > 0 && hidden < 200) window.scrollBy({ top: hidden + 6, behavior: 'smooth' });
    follow();
  }

  /** Відлік, потім один прохід без самого прикладу: грає людина. */
  async function record() {
    if (rec) return;
    stop();
    track.stop();
    const mine = { dropped: false };
    rec = mine;
    const sound = audio();
    try {
      mine.mic = await openMic(sound);
    } catch (err) {
      rec = null;
      toast(t({ NotAllowedError: 'Немає доступу до мікрофона — дозволь його в налаштуваннях сайту', NotFoundError: 'Мікрофон не знайдено' }[err.name] ?? 'Мікрофон не відкрився'));
      return;
    }
    if (mine.dropped || !root.isConnected) { mine.mic.cancel(); if (rec === mine) rec = null; return; }
    root.classList.add('lr-rec-on');
    const bpm = (ui.bpm[bpmKey] ?? item.bpm) * (ui.slow ? 0.5 : 1);
    run({ mute: !item.you, quiet: ui.recOut === 'speaker', once: true, gap: false }, async () => {
      root.classList.remove('lr-rec-on');
      const end = sound.currentTime;
      const got = await mine.mic.stop();
      if (rec === mine) rec = null;
      soonBack();
      if (mine.dropped) return;
      const { start, spb, warp, length } = mine.clock;
      const until = Math.min(length * spb, end - start);
      if (until < Math.min(4, length) * spb * 0.9) { toast(t('Запис закороткий — зіграй хоча б такт')); return; }
      const peak = got.y.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      take = { key: recKey, ...got, bpm, zero: start - got.t0, gain: Math.min(20, 0.8 / (peak || 1)), busy: canJudge(item, cols) };
      if (full) await setFull(false); else paint();
      showTake();
      if (!take.busy) return;
      const { y, sr, zero } = take;
      const current = take;
      setTimeout(() => {
        try { current.result = judge({ y, sr, cols, drop: item.drop, at: (b) => warp(b) * spb, zero, clicks: [4, 3, 2, 1].map((b) => zero - b * spb), until });
          // Ритм у файлі приблизний — судити про час нема за чим
          if (item.loose && current.result.ok) { current.result.spread = null; for (const n of current.result.notes) n.off = null; } } catch (err) { console.error(err); }
        current.busy = false;
        if (take === current && !playing()) { paint(); showTake(); } else if (take === current) current.late = true;
      }, 60);
    });
    mine.clock = clock();
    root.querySelector('.lr-card').scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  const showTake = () => root.querySelector('.lr-rec')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

  /** Свій запис: сам або разом із прикладом; затримку телефона вже враховано. */
  function hear(both) {
    stop();
    const buffer = new AudioBuffer({ length: take.y.length, numberOfChannels: 1, sampleRate: take.sr });
    buffer.copyToChannel(take.y, 0);
    run({ bpm: take.bpm, take: { buffer, offset: take.zero + (take.result?.lag ?? 0), gain: take.gain * (both ? 1 : 1.2) }, mute: !both, quiet: true, once: true, lead: 0, gap: false },
      () => { if (take?.late) { take.late = false; paint(); } });
  }

  async function saveTake() {
    await share(take.y, take.sr, take.gain, `${item.id}-${Math.round(take.bpm)}bpm.wav`);
  }

  function recCard() {
    const mine = take?.key === recKey ? take : null;
    const rowsOf = mine?.result ? report(mine.result, cols, noteNames(solo() ? ui.key : 'Am')) : null;
    const fair = canJudge(item, cols);
    if (mine?.result?.ok) for (const n of mine.result.notes) { const m = mark(n); if (m) rows.forEach((r) => r.querySelectorAll(`.n[data-i="${n.i}"]`).forEach((e) => e.classList.add(`took-${m}`))); }
    const title = [solo() ? ui.key : '', item.name, item.sub].filter(Boolean).join(', ');
    return h('div', { class: 'lr-rec' },
      segmented([['phones', t('У навушниках')], ['speaker', t('З динаміка')]], ui.recOut, (recOut) => { ui.recOut = recOut; keep(); paint(); }),
      h('p', { class: 'lr-rec-hint' }, ui.recOut === 'phones' ? t('Чуєш клік і супровід, у запис іде лише гітара. Телефон — біля підсилювача.') : t('Чутно лише відлік, далі тиша: стеж за підсвіткою. Так видно й загальне запізнення.')),
      item.loose ? h('p', { class: 'lr-rec-hint' }, t('Ритм тут приблизний, тож оцінюються лише ноти, бенди й вібрато. Щоб їх упізнати, грай близько до прикладу.')) : null,
      fair ? null : h('p', { class: 'lr-rec-hint' }, t('Тут можна лише послухати себе: акорди, глушіння й власні фрази застосунок не оцінює.')),
      h('button', { type: 'button', class: 'btn lr-rec-go', onclick: record }, mine ? t('● Записати ще раз') : t('● Почати запис')),
      mine ? h('div', { class: 'lr-rec-play' },
        h('button', { type: 'button', class: 'btn', onclick: () => hear(false) }, t('▶ Я')),
        h('button', { type: 'button', class: 'btn', onclick: () => hear(true) }, t('▶ З прикладом')),
        h('button', { type: 'button', class: 'btn', onclick: saveTake }, t('Файл'))) : null,
      mine?.busy ? h('p', { class: 'lr-rec-hint', role: 'status' }, t('Розбираю запис…')) : null,
      rowsOf ? h('div', { class: 'lr-took', role: 'status' }, rowsOf.map(([head, lines]) => [h('b', {}, head), lines.length ? h('ul', { class: 'lr-list' }, lines.map((x) => h('li', {}, x))) : null])) : null,
      mine?.result?.ok ? h('button', { type: 'button', class: 'btn lr-rec-ask', onclick: () => askDraft(question(rowsOf, title)) }, t('Спитати Порадника')) : null,
      h('p', { class: 'muted small' }, t('Запис лише в пам\'яті телефона і зникне, коли закриєш застосунок. Порадникові йдуть тільки цифри.')));
  }

  /** Що на екрані — для порад і підказки, чи збігаються лади з мінусом. */
  function forTrack() {
    const root0 = item.key ? readKey(item.key).root : solo() ? tonicOf(ui.key) : null;
    const about = readExample({ ...item, free: ui.part === 'improv' && topic() === 'tasks' }, ui.part, root0);
    const metal = heavy() || (ui.tab === 'courses' && ui.course === 'metal') || (solo() && ui[backKey()] === 'metal');
    const calm = !metal && drill() || (ui.part === 'improv' && topic() === 'tasks');
    const beat = calm ? 'calm' : item.feel === 'funk' ? 'funk' : ui.part === 'rhythm' && about.quick && topic() !== 'metal' ? 'funk' : metal ? 'straight' : 'shuffle';
    return { id: solo() ? bpmKey : `${ui.part}-${item.id}`, key: ui.key, low: tunedDown(), want: { ...about, root: (about.root + tunedDown() + 12) % 12, feel: beat, bpm, fixed: !solo(), pin: pin(solo() ? bpmKey : `${ui.part}-${item.id}`) },
      move: solo() ? (key) => set({ key }) : null, box: (key) => { ui.tab = 'drills'; goTo({ part: 'solo', key }); } };
  }
  const quietAll = () => { byTrack = true; drop(); if (playing()) stop(); course?.pause(); };

  let lit = -1;
  let shown = rows[0];
  function light(i) {
    if (i === lit) return;
    lit = i;
    root.querySelectorAll('.hit').forEach((e) => e.classList.remove('hit'));
    if (i < 0) { bars.forEach((e) => e.classList.remove('on')); return; }
    if (cols[i].notes.length > 2) focus(i);
    hand(i);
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
    const label = p.count ? String(p.count) : p.yours ? t('■ Твоя черга') : rec ? t('■ Запис іде') : t('■ Стоп');
    if (btn.textContent !== label) btn.textContent = label;
    if (!p.count) {
      let i = -1;
      if (!p.yours) for (let k = 0; k < cols.length && p.warp(cols[k].t) <= p.beat + 1e-6; k++) i = k;
      light(i);
    }
    frame = requestAnimationFrame(follow);
  }

  const bandVol = h('input', { type: 'range', min: 0, max: 1.5, step: 0.05, 'aria-label': t('Гучність супроводу'), oninput: () => { ui.backVol = Number(bandVol.value); bandVolume(ui.backVol); keep(); } });
  bandVol.value = ui.backVol;

  const itemRow = list.length > 1 ? chips(list.map((x) => [x.id, x.name]), item.id, (id) => { peek = false; set({ pick: false, item: { ...ui.item, [slot()]: id } }); if (!wide.matches) window.scrollTo(0, 0); }) : null;
  if (itemRow) {
    itemRow.classList.add('lr-items');
    list.forEach((x, i) => { itemRow.children[i].classList.toggle('done', isDone(`${slot()}/${x.id}`)); const sub = x.sub ?? x.bar; if (sub) itemRow.children[i].append(h('small', {}, sub)); });
    scrollRow(itemRow);
  }
  // Розділів у власному файлі буває багато: тоді ряд гортається вбік, а назви лишаються цілі
  const topics = solo() ? [] : TOPICS[ui.part].map(([k, n]) => [k, t(n)]);
  const topicRow = topics.length > 4 ? chips(topics, topic(), (k) => set(pickTopic(k))) : segmented(topics, topic(), (k) => set(pickTopic(k)));
  if (topics.length > 4) scrollRow(topicRow);
  const noteSeen = new Set();
  const moved = (x) => (solo() ? shiftNote(x, item.n ?? 0, ui.key) : shiftNote(x, 0));
  const written = ownSteps(item.id);
  const own = ui.part === 'mine' ? autoSteps(cols, noteNames('Am'), item.loose) : written && { steps: written.steps.map(moved), slip: moved(written.slip) };
  const b = curBox();
  const stage = inSession() ? plan().stages[plan().at] : null;
  const near = (i) => { const x = plan().stages[i]; return x && [`${t(KIND[x.kind])}: ${t(x.name)}`]; };
  const next = stage ? near(plan().at + 1) ?? [t('Завершити заняття')] : nextStep(list, item);
  const prev = stage ? near(plan().at - 1) : prevStep(list, item);
  const goNext = () => { if (stage) goStage(plan().at + 1); else stepOn(item, next); };
  const planned = ui.tab === 'courses';
  const back = { tab: ui.tab, ex: ui.ex };
  // Поруч із відео урок не відкрити: там лише пояснення
  const toLesson = (id) => { if (course) toast(t('Урок — у вкладці «Теорія»')); else openLesson(id, back); };
  function whyCard() {
    const lesson = lessonFor(ui.part, ui.group, topic(), item.id);
    const root0 = item.key ? readKey(item.key).root : solo() ? tonicOf(ui.key) : 9;
    const lines = whyOf({ part: ui.part, group: ui.group, item, cols, root: root0, key: solo() ? ui.key : 'Am' }).map(moved);
    if (!lines.length && (!lesson || course)) return null;
    const seen = new Set();
    return h('details', { class: 'lr-how lr-because' }, h('summary', {}, t('Чому це працює')),
      lines.map((x) => h('p', {}, termed(t(x), toLesson, seen))),
      lesson && !course ? whyButton(lesson, back) : null);
  }
  if (planned && !course && (!stage || stage.kind === 'main')) remember(item);
  const where = solo() ? `${t('Бокс {n}', { n: b.n })} · ${t(BOX_GROUPS.find(([k]) => k === ui.group)[1])}` : t(TOPICS[ui.part].find(([k]) => k === topic())?.[1] ?? '');
  const rare = [['improv', 'tech', 'mine'].includes(ui.part) ? null : ['fingers', 'Пальці'], ['low', 'На тон нижче']].filter(Boolean);
  const goPrev = () => { if (stage) { goStage(plan().at - 1); return; } if (list[0] === item) trail.pop(); set(prev[1]); window.scrollTo(0, 0); };
  // Телефон: замість вкладок і списків — один рядок. Дотик до назви розгортає вибір
  const small = !wide.matches && !course;
  const shown0 = planned ? peek : ui.pick ?? true;
  root.classList.toggle('lr-ph', small);
  root.classList.toggle('lr-closed', small && !shown0);
  root.classList.toggle('lr-inside', small && planned);
  const arrow = (to, sign, label, go) => h('button', { type: 'button', class: 'lr-turn', disabled: !to, 'aria-label': to ? t(label, { name: t(to[0]) }) : t('Далі немає'), onclick: go }, sign);
  const bar = small ? h('div', { class: 'lr-bar' },
    planned ? h('button', { type: 'button', class: 'lr-turn', 'aria-label': t('До плану: {name}', { name: t(COURSES[ui.course][0]) }), onclick: () => { track.stop(); set({ ex: false }); window.scrollTo(0, 0); } }, '←') : null,
    h('button', { type: 'button', class: 'lr-now', 'aria-expanded': String(shown0), onclick: () => { if (planned) { peek = !peek; repaint(); } else set({ pick: !shown0 }); window.scrollTo(0, 0); } },
      h('b', {}, t(item.name)), h('small', {}, `${where} · ${t('{a} з {b}', { a: list.indexOf(item) + 1, b: list.length })} ${shown0 ? '▴' : '▾'}`)),
    arrow(prev, '‹', 'Назад: {name}', goPrev), arrow(next, '›', 'Далі: {name}', goNext)) : null;
  if (bar && stage) bar.querySelector('.lr-now small').textContent = `${t(KIND[stage.kind])} · ${t('{a} з {b}', { a: plan().at + 1, b: plan().stages.length })} ${shown0 ? '▴' : '▾'}`;
  root.replaceChildren(...[tabs(), bar, stage ? stageBar(stage, goNext) : null, planned ? h('div', { class: 'lr-pick' },
    h('div', { class: 'cr-head' }, h('button', { type: 'button', class: 'btn mini', onclick: () => { track.stop(); set({ ex: false }); window.scrollTo(0, 0); } }, `← ${t(COURSES[ui.course][0])}`), h('h2', {}, where === t(COURSES[ui.course][0]) ? t(item.name) : where)),
    itemRow) : h('div', { class: 'lr-pick' },
    segmented([['solo', t('Соло')], ['tech', t('Прийоми')], ['rhythm', t('Ритм')], ['improv', t('Імпровізація')]], ui.part, (part) => set({ part }), 'lr-parts'),
    solo() ? h('div', { class: 'lr-map' },
      h('div', { class: 'lr-head' }, h('b', {}, t('Бокс')),
        segmented(BOXES.map((x) => [x.n, String(x.n)]), b.n, (box) => set({ box }), 'lr-boxes'),
        keyPicker()),
      neckMap(item, cols)) : topicRow,
    solo() ? segmented(BOX_GROUPS.map(([k, n]) => [k, t(n)]), ui.group, (group) => set({ group }), 'lr-groups') : null,
    itemRow),
    h('div', { class: 'lr-card' },
      h('div', { class: 'lr-help' }, howTo(item.steps ?? HOW[howKey()] ?? HOW.mine, own, (x) => noteText(x, neck, item.drop)), whyCard()),
      item.way ? wayLine(item, cols) : null,
      tab,
      h('div', { class: 'lr-play' }, btn,
        h('div', { class: 'lr-bpm' },
          h('button', { type: 'button', 'aria-label': t('Повільніше'), onclick: () => changeBpm(-5) }, '−'),
          h('div', {}, bpmText, h('small', {}, item.goal ? t('ціль {n}', { n: item.goal }) : 'bpm')),
          h('button', { type: 'button', 'aria-label': t('Швидше'), onclick: () => changeBpm(5) }, '+'), way),
        canTurn() ? h('button', { type: 'button', class: 'lr-rotate', 'aria-label': t('Повернути екран'), onclick: playTurned }, mode('rotate', t('Боком'))) : null),
      neck,
      h('div', { class: 'lr-opts' },
        h('div', { class: 'lr-row lr-modes' }, option('slow', mode('half', t('Темп ×½'))), option('gap', mode('turn', t('Моя черга'))), option(clickKey(), mode('click', t('Клік'))),
          ['solo', 'tech'].includes(ui.part) ? null : option('backing', mode('band', t('Супровід')))),
        h('div', { class: 'lr-row' }, h('button', { type: 'button', 'data-rec': '', 'aria-pressed': String(recOpen), onclick: () => { if (full) { recOpen = true; record(); return; } recOpen = !recOpen; stop(); paint(); if (recOpen) showTake(); } }, mode('rec', t('Записати'))),
        // На весь екран картка схована: там ця кнопка вмикає й зупиняє вибраний мінус
        h('button', { type: 'button', 'data-track': '', 'aria-pressed': String(trackOpen), onclick: () => { if (full && track.loaded()) { track.toggle(); return; } if (full) { setFull(false); trackOpen = true; } else trackOpen = !trackOpen; if (!trackOpen) track.stop(); paint(); if (trackOpen) { track.openTracks(); root.querySelector('.tr')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } } }, mode('track', t('Мінус'))),
        h('button', { type: 'button', class: 'lr-full-on', onclick: () => setFull(true) }, mode('full', t('Екран'))),
          h('button', { type: 'button', 'aria-expanded': String(more), onclick: () => { more = !more; repaint(); } }, mode('more', more ? t('Менше') : t('Ще…')))),
        // Увімкнене видно завжди: інакше незрозуміло, чому гітара звучить нижче
        h('div', { class: 'lr-row' }, rare.filter(([k]) => more || ui[k]).map(([k, name]) => option(k, t(name))))),
      h('div', { class: 'lr-head lr-sound' }, h('span', { class: 'muted small' }, t('Звук гітари')),
        soundSwitch()),
      trackOpen ? track.trackCard(forTrack, quietAll) : null,
      recOpen ? recCard() : null,
      h('button', { type: 'button', class: 'btn lr-full-off', 'aria-label': t('Звичайний вигляд'), onclick: () => setFull(false) }, '✕'),
      bars.length ? h('div', { class: 'lr-form' }, bars) : null,
      swings(feel, cols) ? h('p', { class: 'lr-swing' }, h('b', {}, t('Свінг.')), ' ', t('Під блюз рівні восьмі звучать «довга — коротка».')) : item.feel === 'funk' ? h('p', { class: 'lr-swing' }, h('b', {}, t('Фанк.')), ' ', t('Восьмі рівні, без свінгу: рахуй «1 і 2 і» однаково.')) : null,
      h('p', { class: 'lr-note' }, noteText(t(item.note), neck, item.drop).flatMap((x) => (typeof x === 'string' ? termed(x, toLesson, noteSeen) : x))),
      h('p', { class: 'lr-origin' }, ui.part === 'mine' ? [item.loose ? t('З твого файла · ритм доданий нами, звір на слух') : t('З твого файла'), item.url ? [' · ', h('a', { href: item.url, target: '_blank', rel: 'noopener' }, t('Відео ↗'))] : null] : origin(item.src)),
      solo() ? h('div', { class: 'lr-head', style: 'margin:10px 0 0' }, h('span', { class: 'muted small' }, t('Супровід')),
        segmented([['none', t('Нічого')], ['blues', t('Блюз')], ['metal', t('Метал')]], ui[backKey()], (back) => set({ [backKey()]: back }))) : null,
      feel ? h('label', { class: 'tr-vol lr-vol' }, t('Гучність супроводу'), bandVol) : null,
      markBtn,
      chartBox,
      h('div', { class: 'lr-steps' },
        prev ? h('button', { type: 'button', class: 'btn lr-prev', 'aria-label': t('Назад: {name}', { name: t(prev[0]) }), onclick: goPrev }, '← ', h('span', {}, t(prev[0]))) : null,
        next ? h('button', { type: 'button', class: 'btn lr-next', 'aria-label': t('Далі: {name}', { name: next[0] }), onclick: goNext }, stage ? h('b', { class: 'td-time' }, clockText(stage.left)) : null, h('span', {}, t('Далі: {name}', { name: next[0] })), ' →') : null)),
    ui.part === 'improv' ? h('div', { class: 'lr-rules' }, h('h3', {}, t('Коли граєш своє')), h('ul', { class: 'lr-list' }, RULES[topic()].map((r) => h('li', {}, t(r))))) : null,
    planned ? null : guide(t('З чого почати і що далі'), ROUTE),
    guide(t('Як читати таб і кнопки'), READING),
  ].filter(Boolean));
}
