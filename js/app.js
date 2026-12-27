// Шмот-н-рол: музична техніка — що є, яка модель, скільки коштувала й де лежить. Каркас — з Fishing Log.
import * as db from './db.js';
import * as sync from './sync.js';
import { presetsBox, presetsInline, knobsFromNote } from './presets.js';
import { firmwareBox, modelsBox } from './device.js';
import * as bot from './bot.js';
import * as nfc from './nfc.js';
import { t, lang, collate, plural, applyStatic } from './i18n.js';
import { prepare as preparePhoto } from './photos.js';
import { h, svgClone, fmt, sheet, refreshSheets, toast, form, chips, confirmSheet, toolBtn, toolIcon, icon, popMenu, goTab, confirmed, fieldError, setUndo, swipeStep, swipeable, pickStrip, closeSheets } from './ui.js';
import { renderAsk, askAbout, gearForBot, boardText } from './ask.js';

// Префікс ключів на пристрої: на vitaliylobko.github.io поруч живуть інші застосунки автора
const P = 'music-gear';
/** «1 позиція / 3 позиції / 5 позицій». */
const itemsText = (n) => `${fmt.num(n)} ${plural(n, [t('позиція'), t('позиції'), t('позицій')])}`;
let state = { places: [], gear: [], wishes: [], asks: [], photos: [], prefs: [] };
let tab = 'gear';
// Звідки відкрили налаштування — туди веде «Назад»
let backTab = 'gear';
let placesBack = 'settings'; // звідки відкрили «Місця»: з налаштувань чи з «Техніки»

const $ = (id) => document.getElementById(id);

// ---------- дрібниці ----------

function today(when = new Date()) {
  const d = new Date(when);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}
const addDays = (date, n) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);
const num = (v) => Number(v) || 0;

function remember(key, value) {
  try { localStorage.setItem(key, value ?? ''); } catch { /* приватний режим */ }
}

function recall(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function btn(label, onclick, kind = '') {
  return h('button', { type: 'button', class: `btn ${kind}`, onclick }, label);
}

function box(title, content, tools = null) {
  return h('fieldset', { class: 'box' }, h('legend', {}, title, tools), content);
}

/** Блок форми, що згортається: у заголовку — підсумок заповненого (оновлюється під час введення). */
function formSection(title, content, summary, open = false) {
  const sum = h('span', { class: 'form-sec-sum' });
  const paint = () => {
    const text = summary();
    sum.textContent = text || t('не заповнено');
    sum.classList.toggle('blank', !text);
  };
  const el = h('details', { class: 'form-sec', open },
    h('summary', {}, h('span', { class: 'form-sec-title' }, title), sum), h('div', { class: 'form-sec-body' }, content));
  el.addEventListener('input', paint);
  el.addEventListener('change', paint);
  paint();
  return el;
}

/**
 * Група, що згортається; розгорнуту пам'ятає між запусками. body-функція будує вміст лише при першому розгортанні;
 * has — id записів усередині: щоб «збережено» підсвітило заголовок згорнутої групи, коли рядків ще немає.
 */
function fold(key, title, body, cls = '', has = null, openByDefault = false) {
  // Ще не розгортали й не згортали — як підказує виклик; далі — як залишила людина
  const stored = recall(`music-gear:open:${key}`);
  const open = stored === null ? openByDefault : stored === '1';
  const lazy = typeof body === 'function';
  let built = !lazy || open;
  const el = h('details', { class: `ex-more ${cls}`.trim(), open, dataset: has?.length ? { has: has.join(' ') } : null },
    h('summary', {}, title), lazy ? (open ? body() : null) : body);
  // Розгорнута від початку група теж шле toggle — його не запам'ятовуємо, інакше «поки мало» стало б назавжди
  let was = open;
  el.addEventListener('toggle', () => {
    if (el.open === was) return;
    was = el.open;
    if (el.open && !built) { built = true; el.append(body()); }
    remember(`music-gear:open:${key}`, el.open ? '1' : '0');
  });
  return el;
}

function empty(title, text, actions = []) {
  return h('div', { class: 'empty' }, h('h3', {}, title), h('p', { class: 'muted' }, text),
    actions.length ? h('div', { class: 'btn-row' }, actions) : null);
}

/** Рядок списку: назва, підпис, праворуч — значення. */
function row(title, sub, right, onclick, { id = null, cls = '', thumb = null } = {}) {
  return h('button', { type: 'button', class: `row ${cls}`, onclick, dataset: id ? { id } : undefined },
    thumb,
    h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, title), sub ? h('span', { class: 'muted small' }, sub) : null),
    right !== null && right !== undefined && right !== '' ? h('span', { class: 'row-qty' }, right) : null);
}

/**
 * Факти картки рядками з розділювачами: [підпис, значення, onclick?]. З onclick — увесь рядок кнопка зі «›»
 * (палець влучає в рядок 44+ px, а не в підкреслене слово); порожні значення пропускаються.
 */
function facts(rows) {
  const list = rows.filter((r) => r && r[1] !== null && r[1] !== undefined && r[1] !== '');
  if (!list.length) return null;
  return h('div', { class: 'facts' }, list.map(([k, v, onclick]) => h(onclick ? 'button' : 'div', { type: onclick ? 'button' : null, class: 'fact', onclick },
    h('span', { class: 'fact-k' }, k), h('span', { class: 'fact-v' }, v), onclick ? h('span', { class: 'fact-go', 'aria-hidden': 'true' }, '›') : null)));
}

function kv(pairs) {
  return h('dl', { class: 'kv' }, pairs.filter((p) => p && p[1] !== null && p[1] !== undefined && p[1] !== '')
    .map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
}

function invalidField(f) {
  const bad = f.invalid();
  if (bad) fieldError(f.inputs[bad.name], t('Заповни поле «{label}»', { label: bad.label }));
  return Boolean(bad);
}

/** Запис у власну історію: дата й текст. */
const logged = (rec, text, date = today(), extra = {}) => ({ ...rec, history: [...(rec.history ?? []), { date, text, ...extra }] });


// ---------- фото ----------

/** Нове фото: запис із мініатюрою + файл. Повертає зміни для db.write і id. */
async function newPhoto(file, owner) {
  const { blob, thumb } = await preparePhoto(file);
  const id = db.uid();
  return { id, photos: { put: [{ id, owner, thumb, created: Date.now() }] }, blobs: { put: [{ id, blob }] } };
}

/** Прибрати фото: запис, файл і копію на Диску. */
function dropPhotos(ids) {
  const list = ids.map(findPhoto).filter(Boolean);
  list.forEach((p) => sync.trashPhoto(p.driveId));
  return list.length ? { photos: { del: list.map((p) => p.id) }, blobs: { del: list.map((p) => p.id) } } : {};
}

/** Мініатюра речі: фото, а без нього — значок її розділу (монограма «ГП» нічого не каже). */
function gearThumb(g) {
  // Значок розділу — лише коли фото немає: розбирати SVG для кожного рядка з фото — зайва робота
  if (findPhoto(g.photoId)) return thumbImg(g.photoId);
  const el = h('span', { class: 'thumb-ico', 'aria-hidden': 'true' });
  el.append(svgClone(`<svg viewBox="0 0 24 24">${GROUP_ICONS[sectionOf(groupOf(g))?.icon] ?? GROUP_ICONS.other}</svg>`));
  return thumbImg(null, el);
}

// Мініатюра зберігається data-URL (~10–20 КБ тексту): у src щоразу копіювався б увесь рядок, тож один раз — blob-адреса
const thumbUrls = new Map();
function thumbUrl(p) {
  const was = thumbUrls.get(p.id);
  if (was?.src === p.thumb) return was.url;
  if (was) URL.revokeObjectURL(was.url);
  const m = /^data:([^;,]+);base64,(.*)$/.exec(p.thumb ?? '');
  if (!m) return p.thumb;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: m[1] }));
  thumbUrls.set(p.id, { src: p.thumb, url });
  return url;
}

// src — лише коли мініатюра підходить до екрана: інакше кожна з сотень у списку одразу починає вантажитись
const thumbWait = new Set();
const thumbIo = 'IntersectionObserver' in window ? new IntersectionObserver((list) => {
  for (const e of list) if (e.isIntersecting) { e.target.src = e.target.dataset.src; thumbIo.unobserve(e.target); thumbWait.delete(e.target); }
}, { rootMargin: '600px 300px' }) : null;
/** Мініатюри, що пішли зі сторінки (перемальовування, закритий аркуш), не показались — перестаємо стежити, щоб не тримати їх у пам'яті. */
function dropGoneThumbs() {
  for (const img of thumbWait) if (!img.isConnected) { thumbIo.unobserve(img); thumbWait.delete(img); }
}

/** Фото майже в пропорції рамки (до ×1.35) — .fill: заповнює її, а не стоїть з полями; видовжене лишається цілим. */
function fitThumb(e) {
  const img = e.target;
  const w = img.clientWidth;
  const hh = img.clientHeight;
  if (!w || !hh || !img.naturalHeight) return;
  const r = (img.naturalWidth / img.naturalHeight) / (w / hh);
  img.classList.toggle('fill', r > 1 / 1.35 && r < 1.35);
}

function thumbImg(photoId, fallback = '') {
  const p = findPhoto(photoId);
  if (!p) return h('span', { class: 'thumb mono', style: '--h: 25' }, fallback);
  if (!thumbIo) return h('img', { class: 'thumb', src: thumbUrl(p), alt: '', decoding: 'async', onload: fitThumb });
  const img = h('img', { class: 'thumb', alt: '', decoding: 'async', onload: fitThumb, dataset: { src: thumbUrl(p) } });
  thumbIo.observe(img);
  thumbWait.add(img);
  return img;
}

/** Фото на весь екран: двома пальцями — збільшити, подвійний тап — 1× / 2.5×, змах убік — сусіднє фото зі списку ids. */
function showPhoto(id, ids = [id]) {
  const list = ids.filter((x) => findPhoto(x));
  let at = Math.max(0, list.indexOf(id));
  if (!list.length) return;
  let url = null;
  const img = h('img', { class: 'photo-full', alt: '', draggable: 'false' });
  const count = h('p', { class: 'muted small photo-count' });
  let z = { s: 1, x: 0, y: 0 };
  const apply = () => { img.style.transform = `translate(${z.x}px, ${z.y}px) scale(${z.s})`; };
  const show = async () => {
    const p = findPhoto(list[at]);
    z = { s: 1, x: 0, y: 0 };
    apply();
    if (url) URL.revokeObjectURL(url);
    url = null;
    img.src = p.thumb;
    count.textContent = list.length > 1 ? `${at + 1} / ${list.length}` : '';
    const blob = await db.getBlob(p.id);
    if (blob && list[at] === p.id) { url = URL.createObjectURL(blob); img.src = url; }
  };
  const pts = new Map();
  let start = null;
  const snap = () => {
    const [a, b] = [...pts.values()];
    start = { ...z, a: { ...a }, dist: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0, n: pts.size };
  };
  const wrap = h('div', {
    class: 'photo-wrap',
    onpointerdown: (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      snap();
      try { wrap.setPointerCapture(e.pointerId); } catch { /* вказівник уже відпущено */ }
    },
    onpointermove: (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...pts.values()];
      if (b && start.dist) z.s = Math.min(5, Math.max(1, start.s * (Math.hypot(a.x - b.x, a.y - b.y) / start.dist)));
      else if (!b && start.s > 1) { z.x = start.x + a.x - start.a.x; z.y = start.y + a.y - start.a.y; }
      apply();
    },
    ondblclick: () => { z = z.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: 0, y: 0 }; apply(); },
  }, img);
  const up = (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    pts.delete(e.pointerId);
    const dx = p.x - start.a.x;
    // Змах одним пальцем без збільшення — до сусіднього фото
    if (e.type === 'pointerup' && start.n === 1 && !pts.size && z.s === 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(p.y - start.a.y)) {
      const next = at + (dx < 0 ? 1 : -1);
      if (next >= 0 && next < list.length) { at = next; show(); }
    }
    if (z.s <= 1) { z = { s: 1, x: 0, y: 0 }; apply(); }
    if (pts.size) snap();
  };
  wrap.addEventListener('pointerup', up);
  wrap.addEventListener('pointercancel', up);
  show();
  sheet(t('Фото'), h('div', { class: 'photo-view' }, wrap, count), { full: true, onClose: () => url && URL.revokeObjectURL(url) });
}



// ---------- дані ----------

// Пошук за id — через Map, що будується раз на завантаження: state після кожного збереження новий, масиви не міняються на місці
const indexes = new WeakMap();
function byId(list) {
  let map = indexes.get(list);
  if (!map) { map = new Map(list.map((x) => [x.id, x])); indexes.set(list, map); }
  return map;
}
const findGear = (id) => (id ? byId(state.gear).get(id) : null);
const findPlace = (id) => (id ? byId(state.places).get(id) : null);
const findPhoto = (id) => (id ? byId(state.photos).get(id) : null);
const prefs = () => byId(state.prefs).get('settings') ?? { id: 'settings' };

async function load() {
  state = await db.loadAll();
}

async function refresh() {
  await load();
  render();
  refreshSheets();
  syncCare();
}

async function save(changes, ids = []) {
  await db.write(changes);
  await refresh();
  confirmed(ids);
}

/** Злити кілька наборів змін для db.write: { store: { put, del } } — списки складаються. */
function joinChanges(...list) {
  const out = {};
  for (const c of list) {
    for (const [store, ops] of Object.entries(c ?? {})) {
      out[store] ??= {};
      for (const [op, arr] of Object.entries(ops)) out[store][op] = [...(out[store][op] ?? []), ...arr];
    }
  }
  return out;
}

// ---------- розділи й види ----------

// Розділ — група в списку; струни, медіатори й кабелі рахуються кількістю, решта — поштучно (у кожної свій серійник)
const GROUPS = [['guitars', 'Гітари'], ['basses', 'Бас-гітари'], ['pedals', 'Педалі й ефекти'], ['amps', 'Підсилювачі'],
  ['cabs', 'Кабінети й колонки'], ['studio', 'Студія й запис'], ['keys', 'Клавішні'], ['drums', 'Ударні'],
  ['cables', 'Кабелі'], ['strings', 'Струни й витратне'], ['acc', 'Аксесуари'], ['other', 'Інше']];
const QTY_GROUPS = ['cables', 'strings'];
const CATS = [
  ['electric', 'Електрогітара', 'guitars'], ['acoustic', 'Акустична гітара', 'guitars'], ['classical', 'Класична гітара', 'guitars'],
  ['ukulele', 'Укулеле', 'guitars'], ['bass', 'Бас-гітара', 'basses'], ['abass', 'Акустичний бас', 'basses'],
  ['drive', 'Овердрайв / дисторшн', 'pedals'], ['fuzz', 'Фуз', 'pedals'], ['boost', 'Бустер / еквалайзер', 'pedals'],
  ['comp', 'Компресор', 'pedals'], ['mod', 'Модуляція: хорус, фейзер, фленжер', 'pedals'], ['delay', 'Дилей', 'pedals'],
  ['reverb', 'Реверб', 'pedals'], ['wah', 'Вау / експрешн', 'pedals'], ['pitch', 'Октавер / піч', 'pedals'],
  ['tunerpedal', 'Тюнер-педаль', 'pedals'], ['looper', 'Лупер', 'pedals'], ['multi', 'Процесор / мультиефект', 'pedals'],
  ['pedal', 'Інша педаль', 'pedals'], ['psu', 'Блок живлення', 'pedals'], ['board', 'Педалборд', 'pedals'],
  ['combo', 'Комбопідсилювач', 'amps'], ['head', 'Голова', 'amps'], ['modeler', 'Моделюючий / цифровий', 'amps'], ['bassamp', 'Басовий підсилювач', 'amps'],
  ['cab', 'Кабінет', 'cabs'], ['pa', 'Активна колонка / PA', 'cabs'], ['monitor', 'Студійний монітор', 'cabs'],
  ['interface', 'Звукова карта', 'studio'], ['mic', 'Мікрофон', 'studio'], ['phones', 'Навушники', 'studio'],
  ['mixer', 'Мікшер', 'studio'], ['studio', 'Інше студійне', 'studio'],
  ['synth', 'Синтезатор / піаніно', 'keys'], ['midi', 'MIDI-контролер', 'keys'],
  ['kit', 'Ударна установка', 'drums'], ['perc', 'Перкусія', 'drums'],
  ['jack', 'Інструментальний кабель', 'cables'], ['patch', 'Патч-кабель', 'cables'], ['xlr', 'Мікрофонний / XLR', 'cables'],
  ['dc', 'Кабель живлення', 'cables'],
  ['set', 'Струни', 'strings'], ['picks', 'Медіатори', 'strings'], ['battery', 'Батарейки', 'strings'], ['care', 'Догляд: мастило, серветки', 'strings'],
  ['tuner', 'Тюнер', 'acc'], ['strap', 'Ремінь', 'acc'], ['capo', 'Каподастр', 'acc'], ['stand', 'Стійка', 'acc'],
  ['case', 'Чохол / кейс', 'acc'], ['slide', 'Слайд', 'acc'], ['tool', 'Інструмент для налаштування', 'acc'], ['accother', 'Інший аксесуар', 'acc'],
  ['other', 'Інше', 'other'],
];
/**
 * Розділи по порядку: вбудовані (GROUPS) і свої. prefs.sections — збережений список { key, name, icon, qty } у порядку показу;
 * вбудований, якого там ще немає (з'явився в новій версії), додається в кінець.
 */
function buildSections() {
  const base = GROUPS.map(([key, name]) => ({ key, name: t(name), icon: key, builtin: true }));
  const own = prefs().sections ?? [];
  const seen = new Set(own.map((x) => x.key));
  return [...own.map((x) => ({ ...(base.find((b) => b.key === x.key) ?? {}), ...x, builtin: base.some((b) => b.key === x.key) })),
    ...base.filter((b) => !seen.has(b.key))];
}
/** Вбудовані види (назву можна змінити — prefs.catNames) + свої. */
const buildCats = () => [...CATS.map(([id, name, group]) => ({ id, name: prefs().catNames?.[id] || t(name), group, builtin: true })),
  ...(prefs().cats ?? [])];

// Розділи й види залежать лише від налаштувань і мови — будуються раз на їх зміну, а не на кожен рядок
let catsMemo = { prefs: null, lang: null };
function catsCache() {
  if (catsMemo.prefs !== state.prefs || catsMemo.lang !== lang()) {
    const secs = buildSections();
    const cats = buildCats();
    // Як find/findIndex: за однакового ключа перемагає перший
    const first = (list, key) => { const m = new Map(); list.forEach((x, i) => { if (!m.has(x[key])) m.set(x[key], [x, i]); }); return m; };
    const secs1 = first(secs, 'key');
    catsMemo = { prefs: state.prefs, lang: lang(), secs, cats, secByKey: new Map([...secs1].map(([k, [x]]) => [k, x])),
      secIndex: new Map([...secs1].map(([k, [, i]]) => [k, i])), catById: new Map([...first(cats, 'id')].map(([k, [x]]) => [k, x])) };
  }
  return catsMemo;
}
/** Розділи по порядку. Копія списку — щоб випадкова зміна масиву не зіпсувала кеш. */
const sections = () => [...catsCache().secs];
const sectionOf = (key) => catsCache().secByKey.get(key) ?? catsCache().secByKey.get('other');
const groupLabel = (g) => sectionOf(g)?.name ?? t('Інше');
const allCats = () => [...catsCache().cats];
const catOf = (id) => catsCache().catById.get(id) ?? { id: 'other', name: t('Інше'), group: 'other' };
const groupOf = (g) => catOf(g.cat).group;
// Кількістю: струни, медіатори, кабелі; свій розділ — якщо так позначено
const qtyCat = (c) => (c.kind ? c.kind === 'qty' : QTY_GROUPS.includes(c.group) || Boolean(sectionOf(c.group)?.qty));
const isQty = (g) => qtyCat(catOf(g.cat));
const UNITS = [['pcs', 'шт'], ['set', 'компл.'], ['pack', 'уп']];
const unitLabel = (g) => t(UNITS.find(([k]) => k === (g.unit || 'pcs'))?.[1] ?? 'шт');
const qtyText = (g) => `${fmt.num(g.qty)} ${unitLabel(g)}`;
/** Закінчується: залишок не більший за поріг «мало» (без порога — коли 0). */
const isLow = (g) => isQty(g) && active(g) && num(g.qty) <= num(g.low);
const catOptions = () => sections().map((x) => ({ group: x.name, options: allCats().filter((c) => c.group === x.key).map((c) => [c.id, c.name]) }));

// lost — і вкрадене: для страховки й заяви однаково треба серійник і чек
const STATUS = { have: 'Є', sold: 'Продано', gift: 'Подаровано', broken: 'Зламано', lost: 'Втрачено / вкрадено' };
const label = (list, k) => (k ? t(list.find(([x]) => x === k)?.[1] ?? '') : '');

const AMP_TYPES = [['', '—'], ['tube', 'Лампа'], ['solid', 'Транзистор'], ['hybrid', 'Гібрид'], ['digital', 'Цифровий / моделювання']];
const POLARITY = [['', '—'], ['neg', 'Центр −'], ['pos', 'Центр +']];
/** Поля характеристик: підпис, підказка, тип; unit — одиниця в підсумку розділу форми, wide — на всю ширину. */
const FIELD_DEFS = {
  body: { label: 'Корпус', placeholder: 'вільха, ясен' },
  neck: { label: 'Гриф', placeholder: 'клен, на болтах' },
  fretboard: { label: 'Накладка', placeholder: 'палісандр, ебен' },
  frets: { label: 'Лади', placeholder: '22 медіум' },
  scale: { label: 'Мензура', placeholder: '25,5"' },
  bridge: { label: 'Бридж', placeholder: 'Tune-o-matic' },
  tuners: { label: 'Кілки', placeholder: 'Gotoh, локові', wide: true },
  pickups: { label: 'Схема', placeholder: 'HH, HSS, SS' },
  pickupNeck: { label: 'Нековий', placeholder: "Seymour Duncan '59", wide: true },
  pickupMid: { label: 'Середній', wide: true },
  pickupBridge: { label: 'Бриджевий', placeholder: 'Seymour Duncan JB', wide: true },
  gauge: { label: 'Калібр', placeholder: '10–46' },
  tuning: { label: 'Стрій', placeholder: 'E standard', list: 'tuning-list' },
  volts: { label: 'Напруга, В', type: 'number', placeholder: '9', unit: 'В' },
  mA: { label: 'Струм, мА', type: 'number', placeholder: '100', unit: 'мА' },
  polarity: { label: 'Полярність', type: 'select', options: POLARITY },
  ampType: { label: 'Тип', type: 'select', options: AMP_TYPES },
  watts: { label: 'Потужність, Вт', type: 'number', unit: 'Вт' },
  ohms: { label: 'Опір, Ом', type: 'number', placeholder: '8', unit: 'Ом' },
  speakers: { label: 'Динаміки', placeholder: '1×12"' },
  cableLen: { label: 'Довжина, м', type: 'number', unit: 'м' },
  plugs: { label: 'Роз’єми', placeholder: 'jack — кутовий jack' },
};
const GUITAR_SECTIONS = [
  ['build', 'Будова', ['body', 'neck', 'fretboard', 'frets', 'scale', 'bridge', 'tuners']],
  ['pickups', 'Звукознімачі', ['pickups', 'pickupNeck', 'pickupMid', 'pickupBridge']],
  ['strings', 'Струни', ['gauge', 'tuning']],
];
/**
 * Характеристики свого розділу, згруповані так, як їх показує форма. Педалі: живлення й струм —
 * без них не порахувати блок живлення. Підсилювачі й колонки: потужність, опір, динаміки.
 */
const SPEC_SECTIONS = {
  guitars: GUITAR_SECTIONS, basses: GUITAR_SECTIONS,
  pedals: [['power', 'Живлення', ['volts', 'mA', 'polarity']]],
  amps: [['amp', 'Підсилювач', ['ampType', 'watts', 'ohms', 'speakers']]],
  cabs: [['cab', 'Кабінет', ['watts', 'ohms', 'speakers']]],
  cables: [['cable', 'Кабель', ['cableLen', 'plugs']]],
  strings: [['set', 'Комплект', ['gauge']]],
};
const GROUP_FIELDS = Object.fromEntries(Object.entries(SPEC_SECTIONS).map(([k, secs]) => [k, secs.flatMap(([, , names]) => names)]));
const SPEC_FIELDS = Object.keys(FIELD_DEFS);
/** Схема з двох звукознімачів (HH, SS, HS) — середнього нема. */
const twoPickups = (scheme) => /^[a-zа-яі]{2}$/i.test(String(scheme ?? '').trim());
/** Головне про річ одним рядком: «10–46 · E standard», «9 В · 100 мА», «50 Вт · 8 Ом · 1×12"». */
function specLine(g) {
  const gr = groupOf(g);
  if (['guitars', 'basses'].includes(gr)) return [g.pickups, g.gauge, g.tuning].filter(Boolean).join(' · ');
  if (gr === 'pedals') return [num(g.volts) ? `${fmt.num(g.volts)} ${t('В')}` : null, num(g.mA) ? `${fmt.num(g.mA)} ${t('мА')}` : null].filter(Boolean).join(' · ');
  if (['amps', 'cabs'].includes(gr)) return [label(AMP_TYPES, g.ampType), num(g.watts) ? `${fmt.num(g.watts)} ${t('Вт')}` : null, num(g.ohms) ? `${fmt.num(g.ohms)} ${t('Ом')}` : null, g.speakers].filter(Boolean).join(' · ');
  if (gr === 'cables') return [g.plugs, num(g.cableLen) ? `${fmt.num(g.cableLen)} ${t('м')}` : null].filter(Boolean).join(' · ');
  if (gr === 'strings') return g.gauge || '';
  return '';
}

/** Для порадника — повніше: у гітари ще дерево й звукознімачі по позиціях («нек: …, бридж: …»). */
function specFull(g) {
  if (!['guitars', 'basses'].includes(groupOf(g))) return specLine(g);
  const pick = [['нек', g.pickupNeck], ['мідл', g.pickupMid], ['бридж', g.pickupBridge]].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(', ');
  return [g.pickups, pick, [g.body, g.neck, g.fretboard].filter(Boolean).join(' / '), g.gauge, g.tuning,
    g.stringsDate ? `струни від ${g.stringsDate}` : null].filter(Boolean).join(' · ');
}

const active = (g) => (g.status ?? 'have') === 'have';
const gearTitle = (g) => g?.name || [g?.brand, g?.model].filter(Boolean).join(' ') || catOf(g?.cat).name;
/** Скільки коштує річ зараз: ціна × кількість (кількісні) чи просто ціна. */
const worth = (g) => num(g.price) * (isQty(g) ? Math.max(0, num(g.qty)) : 1);
// Скільки річ коштує зараз, $: nowUsd — вживана на ринку, nowNewUsd — нова (якщо ще випускають), nowDate — коли оцінено
const usd = (n) => `$${fmt.num(Math.round(num(n)))}`;
function nowText(g) {
  if (!(num(g.nowUsd) > 0) && !(num(g.nowNewUsd) > 0)) return null;
  return [num(g.nowUsd) > 0 ? `≈ ${usd(g.nowUsd)} ${t('вживана')}` : null, num(g.nowNewUsd) > 0 ? `${t('нова')} ${usd(g.nowNewUsd)}` : null,
    g.nowDate ? t('оцінка {d}', { d: fmt.date(g.nowDate) }) : null].filter(Boolean).join(' · ');
}
// ---------- місця ----------

/** Шлях місця: «Гараж → Шафа → Ящик №2». Захист від петлі — якщо дані зіпсовані синхронізацією. */
function pathOf(id) {
  const names = [];
  const seen = new Set();
  for (let p = findPlace(id); p && !seen.has(p.id); p = findPlace(p.parentId)) {
    seen.add(p.id);
    names.unshift(p.name);
  }
  return names.join(' → ');
}

/** Місце й усе вкладене в нього. */
function subtree(id) {
  const out = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const p of state.places) if (p.parentId && out.has(p.parentId) && !out.has(p.id)) { out.add(p.id); grew = true; }
  }
  return out;
}

const placeOf = (g) => g.placeId ?? null;

/** Підпис «де»: шлях місця. */
const whereText = (g) => (g.placeId ? pathOf(g.placeId) : t('без місця'));

const placeOptions = (exclude = new Set()) => [['', t('— без місця —')],
  ...state.places.filter((p) => !exclude.has(p.id)).map((p) => [p.id, pathOf(p.id)]).sort((a, b) => collate(a[1], b[1]))];

const countIn = (id) => {
  const ids = subtree(id);
  return state.gear.filter((g) => active(g) && ids.has(placeOf(g))).length;
};

// ---------- фото у формі (як у shooting-log) ----------

/**
 * Одне фото до запису: плитка-прев'ю (тап — фото на весь екран, порожня — вибрати), «Знайти фото» —
 * Google Картинки за назвою, «Вставити» — скопійоване зображення; на комп'ютері ще Ctrl+V і перетягування.
 */
function photoPicker(current, { file: preset = null, query = () => '', onSearch = null, long = () => false } = {}) {
  let file = preset;
  let removed = Boolean(preset);
  let url = null;
  const el = h('div', { class: 'photo-pick' });
  const take = (f) => {
    if (!f?.type?.startsWith('image/')) return false;
    file = f;
    removed = false;
    paint();
    return true;
  };
  let toStudio = false; // вибір з галереї саме для студії — одразу після вибору відкрити її
  const input = h('input', {
    type: 'file', accept: 'image/*', hidden: true,
    onchange: (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (take(f) && toStudio) runStudio(f);
      toStudio = false;
    },
    oncancel: () => { toStudio = false; },
  });
  // Звичайний вибір фото не повинен успадкувати прапорець студії від скасованого вибору
  const pickPlain = () => { toStudio = false; input.click(); };
  let studioBusy = false; // подвійний дотик не запускає два вирізання (кожне — з ліміту)
  // «✨ Студія»: модуль вантажиться лише тут; результат стає новим фото форми (запишеться з «Зберегти»)
  async function runStudio(blob) {
    if (studioBusy) return;
    studioBusy = true;
    try {
      const { studioPhoto } = await import('./studio.js');
      const c = await studioPhoto(blob, { long: long(), onError: (err) => toast(err.message) });
      if (!c) return;
      const out = await new Promise((resolve) => { c.toBlob(resolve, 'image/jpeg', 0.9); });
      if (out) take(new File([out], 'studio.jpg', { type: 'image/jpeg' }));
    } finally {
      studioBusy = false;
    }
  }
  const studio = async () => {
    const blob = file ?? (current && !removed ? await db.getBlob(current.id) : null);
    if (blob) { runStudio(blob); return; }
    // Є лише мініатюра (імпорт, копія) — з неї студія вийде мутною: потрібне повне фото
    if (current && !removed) toast(t('Для студії потрібне повне фото — вибери його з галереї'));
    toStudio = true;
    input.click();
  };
  const search = () => {
    const q = query();
    if (!q) { toast(t('Спершу впиши назву')); return; }
    onSearch?.();
    window.open(`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`, '_blank', 'noopener');
  };
  const paste = async () => {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((x) => x.startsWith('image/'));
        if (type) { take(new File([await item.getType(type)], 'clip', { type })); return; }
      }
      // Порада, як скопіювати, — лише коли вставка не вдалася, а не постійним рядком під кнопками
      toast(t('У буфері немає картинки. У Google: довгий тап на картинці → «Копіювати зображення», тоді «Вставити»'));
    } catch {
      toast(t('Браузер не дав прочитати буфер — поділись картинкою в застосунок або збережи її в галерею'));
    }
  };
  // Ctrl+V, поки форма відкрита; закрилась — слухач знімає себе сам
  const onPaste = (e) => {
    if (!el.isConnected) { document.removeEventListener('paste', onPaste); return; }
    const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
    if (f && take(f)) e.preventDefault();
  };
  document.addEventListener('paste', onPaste);
  const view = () => {
    if (file) sheet(t('Фото'), h('img', { class: 'photo-full', src: url, alt: '' }), { full: true });
    else showPhoto(current.id);
  };
  function paint() {
    if (url) URL.revokeObjectURL(url);
    url = file ? URL.createObjectURL(file) : null;
    const src = url ?? (removed ? null : current?.thumb);
    el.replaceChildren(
      h('button', {
        type: 'button', class: `photo-pick-thumb ${src ? '' : 'empty'}`, 'aria-label': t('Фото'),
        onclick: () => (src ? view() : pickPlain()),
        ondragover: (e) => e.preventDefault(),
        ondrop: (e) => { e.preventDefault(); take(e.dataTransfer?.files?.[0]); },
      }, src ? h('img', { src, alt: '' }) : h('span', {}, '+ ', t('Фото'))),
      // Одна кнопка замість п'яти; у меню кожна дія підписана (голі значки доводилось пояснювати)
      h('div', { class: 'photo-pick-acts' },
        btn([icon('camera'), src ? t('Фото') : t('Додати фото'), h('span', { class: 'caret', 'aria-hidden': 'true' }, '▾')], (e) => {
          const r = e.currentTarget.getBoundingClientRect();
          popMenu(r.left, r.bottom + 4, [
            ['spark', t('Студія'), studio],
            ['gallery', t('Галерея'), pickPlain],
            ['search', t('Знайти в Google'), search],
            navigator.clipboard?.read ? ['paste', t('Вставити'), paste] : null,
            src ? ['delete', t('Прибрати'), () => { file = null; removed = true; paint(); }, 'danger'] : null,
          ]);
        }, 'mini with-ico photo-menu-btn')),
      input);
  }
  paint();
  return { el, value: () => ({ file, removed: removed || Boolean(file) }) };
}

// Перед переходом у Google запам'ятовуємо, куди повернути картинку, якою потім поділяться в застосунок
const PHOTO_FOR = 'music-gear:photo-for';

/** Картинка, якою поділились у застосунок: service worker кладе її в кеш, тут — відкрити ту саму форму. */
async function takeSharedImage() {
  const cache = await caches.open('shared-image-music-gear');
  // Поділились посиланням (сторінка магазину) — нова річ, одразу заповнюється з нього
  const shared = await cache.match('shared-link');
  if (shared) {
    await cache.delete('shared-link');
    const url = linkIn(await shared.text());
    if (url) { gearForm(null, { link: url, autoFill: true }); return; }
  }
  const res = await cache.match('shared');
  if (!res) return;
  await cache.delete('shared');
  const blob = await res.blob();
  const file = new File([blob], 'shared', { type: blob.type || 'image/jpeg' });
  let target = null;
  try { target = JSON.parse(recall(PHOTO_FOR) || 'null'); } catch { /* зіпсований запис — як немає */ }
  remember(PHOTO_FOR, '');
  if (!target) { toast(t('Відкрий річ і натисни «Знайти фото» — потім поділись картинкою')); return; }
  const g = findGear(target.gearId);
  gearForm(g, { file, preset: g ? null : target.draft });
  toast(t('Картинку отримано — збережи'));
}

/** Зміни фото речі для db.write: нове — записати, старе — прибрати (з кошиком Диска). */
async function photoChanges(g, change, ownerId) {
  if (!change?.removed) return { changes: {}, photoId: g?.photoId ?? null };
  const old = g?.photoId ? dropPhotos([g.photoId]) : {};
  if (!change.file) return { changes: old, photoId: null };
  const fresh = await newPhoto(change.file, ownerId);
  return { changes: joinChanges(old, { photos: fresh.photos, blobs: fresh.blobs }), photoId: fresh.id };
}

// ---------- техніка ----------

let query = '';
let picking = null; // Set id — режим «Вибрати» для перенесення кількох речей
let secOrder = null; // ключі розділів — режим «Змінити порядок»

// ---------- розділи: як групи в «Заняттях» Хобі-плану ----------

const saveSections = (list) => save({ prefs: { put: [{ ...prefs(), sections: list.map(({ key, name, icon, qty, color }) => ({ key, name, icon, ...(qty ? { qty } : {}), ...(color ? { color } : {}) })) }] } });

/** Позначити вибрану кнопку в групі-перемикачі. */
function markPicked(group, picked) {
  group.querySelectorAll('button').forEach((b) => { const on = b === picked; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
}

/** Значок і колір розділу — згорнутими рядками з поточним значенням, як у Хобі-плані; d змінюється на місці. */
function sectionLook(d) {
  const iconValue = h('span', { class: 'pick-value' });
  const colorValue = h('span', { class: 'pick-value' });
  // Групи з підзаголовками й пошук за назвою; назва групи теж шукається: «табір» показує всю групу
  const groups = ICON_GROUPS.map(([title, keys]) => {
    const el = h('div', { class: 'icon-group' }, h('div', { class: 'field-label' }, t(title)),
      h('div', { class: 'chips icon-pick', role: 'group', 'aria-label': t(title) }, keys.map((k) => {
        const b = h('button', { type: 'button', class: k === d.icon ? 'on' : '', 'aria-pressed': String(k === d.icon), 'aria-label': t(ICON_NAMES[k] ?? k), title: t(ICON_NAMES[k] ?? k),
          onclick: () => { d.icon = k; markPicked(icons, b); paint(); } });
        b.append(svgClone(`<svg viewBox="0 0 24 24" aria-hidden="true">${GROUP_ICONS[k]}</svg>`));
        b.dataset.find = norm(t(ICON_NAMES[k] ?? k));
        return b;
      })));
    el.dataset.find = norm(t(title));
    return el;
  });
  const empty = h('p', { class: 'muted small', hidden: true }, t('Нічого не знайдено'));
  const search = h('input', { type: 'search', class: 'icon-search', placeholder: t('Пошук: човен, ліхтар, щука…'), 'aria-label': t('Пошук значка'), enterkeyhint: 'search', autocomplete: 'off' });
  search.addEventListener('input', () => {
    const q = norm(search.value.trim());
    let shown = 0;
    for (const g of groups) {
      const whole = !q || g.dataset.find.includes(q);
      let inGroup = 0;
      for (const b of g.querySelectorAll('button')) { b.hidden = !(whole || b.dataset.find.includes(q)); if (!b.hidden) inGroup += 1; }
      g.hidden = !inGroup;
      shown += inGroup;
    }
    empty.hidden = shown > 0;
  });
  const icons = h('div', { class: 'icon-groups' }, search, empty, groups);
  // Шторка порівнює .chips за value: без нього зміна лише значка чи кольору не питала «Вийти без збереження?»
  for (const row of icons.querySelectorAll('.chips')) Object.defineProperty(row, 'value', { get: () => d.icon });
  const colors = h('div', { class: 'chips color-pick', role: 'group', 'aria-label': t('Колір') },
    [['', null, 'Без кольору'], ...SECTION_COLORS].map(([k, hex, name]) => {
      const b = h('button', { type: 'button', class: k === (d.color ?? '') ? 'on' : '', 'aria-pressed': String(k === (d.color ?? '')), 'aria-label': t(name), title: t(name),
        onclick: () => { d.color = k || null; markPicked(colors, b); paint(); } });
      if (hex) b.style.setProperty('--c', hex); else b.classList.add('none');
      return b;
    }));
  Object.defineProperty(colors, 'value', { get: () => d.color ?? '' });
  const paint = () => {
    const hex = sectionColor(d.color);
    iconValue.replaceChildren(secIco(d.icon, hex), h('span', {}, t(ICON_NAMES[d.icon] ?? '')));
    colorValue.replaceChildren(hex ? h('span', { class: 'swatch-dot' }) : '', h('span', {}, t(SECTION_COLORS.find(([k]) => k === d.color)?.[2] ?? 'Без кольору')));
    colorValue.style.setProperty('--c', hex ?? 'transparent');
    icons.style.setProperty('--c', hex ?? 'var(--accent-2)');
  };
  paint();
  const row = (title, value, body) => h('details', { class: 'ex-more pick-fold' }, h('summary', {}, h('span', { class: 'pick-title' }, title), value), body);
  return h('div', { class: 'pick-folds' }, row(t('Значок'), iconValue, icons), row(t('Колір'), colorValue, colors));
}

/**
 * «Змінити порядок»: розділи рядками — тягнути за ⋮⋮.
 * «Готово» зберігає, «Скасувати» — як було.
 */
function sectionOrder() {
  const byKey = new Map(sections().map((x) => [x.key, x]));
  const counts = new Map();
  for (const g of state.gear) if (active(g)) counts.set(groupOf(g), (counts.get(groupOf(g)) ?? 0) + 1);
  const list = h('div', { class: 'rows sec-order', role: 'list', 'aria-label': t('Порядок розділів') });
  // Перетягування: рядок їде за пальцем, сусіди міняються місцями, щойно палець перейшов їхню середину
  const drag = (row, e) => {
    e.preventDefault();
    // Слухаємо документ, а не ⋮⋮: перестановка рядка в DOM знімає з нього захоплення вказівника
    row.classList.add('dragging');
    const move = (ev) => {
      for (const other of list.children) {
        if (other === row) continue;
        const r = other.getBoundingClientRect();
        const mid = r.top + r.height / 2;
        const before = other.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_PRECEDING;
        if (before && ev.clientY > mid) { other.after(row); break; }
        if (!before && ev.clientY < mid) { other.before(row); break; }
      }
    };
    const up = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      row.classList.remove('dragging');
      secOrder = [...list.children].map((x) => x.dataset.key);
      draw();
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
  };
  const draw = () => list.replaceChildren(...secOrder.map((key) => {
    const x = byKey.get(key);
    const row = h('div', { class: 'row sec-order-row', role: 'listitem', dataset: { key } });
    const grip = h('button', { type: 'button', class: 'sec-grip', 'aria-label': t('Перетягнути «{name}»', { name: x.name }), onpointerdown: (e) => drag(row, e) }, icon('grip'));
    row.append(grip, sectionHead(x.icon, x.name, counts.get(key) ?? 0, 0, null, sectionColor(x.color)));
    return row;
  }));
  draw();
  const done = async () => {
    const next = secOrder.map((k) => byKey.get(k)).filter(Boolean);
    secOrder = null;
    await saveSections(next);
    toast(t('Порядок збережено'));
  };
  const acts = () => h('div', { class: 'btn-row' }, btn(t('Скасувати'), () => { secOrder = null; render(); }), btn(t('Готово'), done, 'primary'));
  // Смуга не липне: інакше ховається під шапку; «Готово» ще й під списком — щоб не гортати назад
  return h('div', {},
    h('div', { class: 'pick-bar order-bar' }, h('span', {}, t('Тягни розділ за ⋮⋮')), acts()),
    list, acts());
}

/** Розділ: назва, значок, колір, категорії (вбудовані — перейменувати, свої — ще й видалити), свій — видалити весь. */
function sectionForm(x) {
  const isNew = !x;
  const d = x ? { ...x } : { key: `s-${db.uid()}`, name: '', icon: 'star', qty: false };
  const f = form([
    { name: 'name', label: t('Назва'), value: d.name, required: true, placeholder: t('напр. Човен і мотор') },
    ...(d.builtin ? [] : [{ name: 'qty', label: t('Рахувати'), type: 'select', value: d.qty ? '1' : '', options: [['', t('Поштучно')], ['1', t('Кількістю')]] }]),
  ]);
  const look = sectionLook(d);
  const list = sections();
  const cats = allCats().filter((c) => c.group === d.key);
  // Після зміни категорії — те саме вікно зі свіжим списком
  const reopen = () => { close(); sectionForm(sections().find((y) => y.key === d.key)); };
  const catRows = isNew ? null : box(t('Категорії'), h('div', {},
    cats.length ? h('div', { class: 'rows' }, cats.map((c) => h('div', { class: 'row slot' },
      h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, c.name),
        h('span', { class: 'muted small' }, (() => { const n = state.gear.filter((g) => g.cat === c.id).length; return n ? t('речей: {n}', { n }) : t('порожня'); })())),
      toolBtn('edit', t('Перейменувати «{name}»', { name: c.name }), () => catNameForm(c, null, reopen)),
      c.builtin ? null : toolBtn('delete', t('Видалити «{name}»', { name: c.name }), () => dropCat(c, reopen), 'danger')))) : h('p', { class: 'muted small' }, t('Ще немає категорій.')),
    h('div', { class: 'btn-row' }, btn(t('+ Категорія'), () => catNameForm(null, d.key, reopen)))));
  const close = sheet(isNew ? t('Новий розділ') : t('Розділ'), h('div', {},
    f.el, look,
    catRows,
    !isNew && !d.builtin ? h('div', { class: 'btn-row' }, btn(t('Видалити розділ'), () => removeSection(d), 'danger')) : null,
    d.builtin ? h('p', { class: 'muted small' }, t('Вбудований розділ можна перейменувати й переставити, але не видалити: на ньому тримаються поля вудилищ, котушок і шнурів.')) : null), {
    actions: [btn(t('Скасувати'), () => close()), btn(t('Зберегти'), async () => {
      if (invalidField(f)) return;
      const v = f.values();
      const rec = { ...d, name: v.name, qty: d.builtin ? undefined : v.qty === '1', color: d.color || undefined };
      const next = isNew ? [...list, rec] : list.map((y) => (y.key === d.key ? rec : y));
      close();
      await saveSections(next);
      // Новий розділ одразу з категорією тієї ж назви — інакше його не вибрати в картці речі
      if (isNew) { const p = prefs(); await save({ prefs: { put: [{ ...p, cats: [...(p.cats ?? []), { id: `c-${db.uid()}`, name: v.name, group: d.key }] }] } }); }
    }, 'primary')],
  });
}

/** Назва категорії: своя — нова чи перейменувати, вбудована — лише перейменувати (prefs.catNames). */
function catNameForm(c, group = null, onDone = null) {
  const f = form([{ name: 'name', label: t('Назва'), value: c?.name, required: true, placeholder: t('напр. Мормишки') }]);
  const close = sheet(c ? t('Категорія') : t('Нова категорія'), f.el, {
    actions: [btn(t('Скасувати'), () => close()), btn(t('Зберегти'), async () => {
      if (invalidField(f)) return;
      const { name } = f.values();
      const p = prefs();
      close();
      if (!c) await save({ prefs: { put: [{ ...p, cats: [...(p.cats ?? []), { id: `c-${db.uid()}`, name, group }] }] } });
      else if (c.builtin) await save({ prefs: { put: [{ ...p, catNames: { ...(p.catNames ?? {}), [c.id]: name } }] } });
      else await save({ prefs: { put: [{ ...p, cats: (p.cats ?? []).map((x) => (x.id === c.id ? { ...x, name } : x)) }] } });
      onDone?.();
    }, 'primary')],
  });
}

async function dropCat(c, onDone = null) {
  if (state.gear.some((g) => g.cat === c.id)) { toast(t('Цим видом користуються речі — спершу зміни їм вид')); return; }
  const p = prefs();
  await save({ prefs: { put: [{ ...p, cats: (p.cats ?? []).filter((x) => x.id !== c.id) }] } });
  onDone?.();
}

/** Свій розділ видаляється, а його категорії переїжджають в «Інше» — речі нікуди не зникають. */
function removeSection(x) {
  const n = state.gear.filter((g) => groupOf(g) === x.key).length;
  confirmSheet(t('Видалити розділ «{name}»?', { name: x.name }), t('Речей у ньому: {n}. Вони й категорії розділу переїдуть в «Інше».', { n }), t('Видалити'), async () => {
    const p = prefs();
    await save({ prefs: { put: [{ ...p,
      sections: sections().filter((y) => y.key !== x.key).map(({ key, name, icon, qty }) => ({ key, name, icon, ...(qty ? { qty } : {}) })),
      cats: (p.cats ?? []).map((c) => (c.group === x.key ? { ...c, group: 'other' } : c)) }] } });
    document.querySelectorAll('#layer .backdrop').forEach((b) => b.remove());
    toast(t('Розділ «{name}» видалено', { name: x.name }));
  });
}

/** Запис історії: правка дати й тексту, «Видалити»; без i — новий запис. */
function historySheet(g, i = null) {
  const e = i === null ? null : g.history[i];
  const f = form([{ name: 'date', label: t('Дата'), type: 'dmy', value: e?.date ?? today(), required: true },
    { name: 'text', label: t('Запис'), value: e?.text, required: true, placeholder: t('напр. поставив нові струни 10–46, виставив мензуру') }]);
  const put = async (history) => {
    close();
    await save({ gear: { put: [{ ...g, history }] } }, [g.id]);
  };
  const close = sheet(e ? t('Запис історії') : t('Новий запис'), h('div', {}, h('p', { class: 'muted small' }, gearTitle(g)), f.el), {
    tools: e ? [toolBtn('delete', t('Видалити'), () => confirmSheet(t('Видалити запис «{text}»?', { text: e.text }), t('Скасувати не можна.'), t('Видалити'),
      () => put(g.history.filter((_, k) => k !== i))), 'danger')] : [],
    actions: [btn(t('Скасувати'), () => close()), btn(t('Зберегти'), async () => {
      if (invalidField(f)) return;
      const v = f.values();
      if (e) await put(g.history.map((x, k) => (k === i ? { ...x, date: v.date, text: v.text } : x)));
      else await put([...(g.history ?? []), { date: v.date, text: v.text }]);
    }, 'primary')],
  });
}

/** here — список уже всередині місця речі: рядок «де лежить» зайвий. */
function gearRow(g, opts) {
  const here = opts?.here && active(g);
  const qty = isQty(g);
  const title = gearTitle(g);
  // Два рядки: модель і головні цифри, потім де лежить; бренд і модель — лише коли їх немає в назві
  const bm = [g.brand, g.model].filter(Boolean).join(' ');
  const specs = [bm && !norm(title).includes(norm(g.model || g.brand)) ? bm : null, specLine(g), g.color].filter(Boolean).join(' · ');
  const sub = [specs ? h('span', { class: 'row-line' }, specs) : null,
    // Місце — лише задане; у проданого — стан
    here || (active(g) && !g.placeId) ? null : h('span', { class: 'row-line row-place' }, active(g) ? icon('pin') : null, h('span', {}, active(g) ? whereText(g) : t(STATUS[g.status])))];
  const side = qty ? h('span', { class: 'row-side' }, h('b', {}, qtyText(g)))
    : num(g.price) && active(g) ? h('span', { class: 'row-side' }, h('span', { class: 'row-price' }, fmt.money(g.price))) : '';
  const el = row(title, sub.some(Boolean) ? sub : null, side,
    () => {
      if (!picking) { gearDetail(g.id); return; }
      if (!picking.delete(g.id)) picking.add(g.id);
      paintGear();
    }, { id: g.id, cls: [picking?.has(g.id) ? 'picked' : '', active(g) ? '' : 'gone', isLow(g) ? 'low' : ''].join(' '), thumb: gearThumb(g) });
  if (picking) return el;
  // Свайп лише вправо — швидка дія; тап — картка
  const body = h('div', { class: `${el.className} swipe-body`, role: 'button', dataset: { id: g.id } }, ...el.childNodes);
  const quick = quickAction(g);
  return swipeable(h('div', { class: 'gear-card', 'aria-label': gearTitle(g) }, body), {
    onTap: () => gearDetail(g.id),
    onRight: quick.fn, rightLabel: quick.label,
  });
}

/** Швидка дія свайпом вправо: що найчастіше роблять із цією річчю. */
function quickAction(g) {
  if (!active(g)) return { label: t('Повернути'), fn: () => setStatus(g, 'have', t('Повернуто в наявні')) };
  if (isQty(g)) return { label: t('−1 Використав'), fn: () => useOne(g) };
  return { label: t('Перенести'), fn: () => placePicker(t('Куди перенести'), (placeId) => moveGear([g], placeId)) };
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/[’ʼ`']/g, "'");
const haystack = (g) => norm([g.name, g.brand, g.model, g.color, g.serial, g.note, g.shop, catOf(g.cat).name, specFull(g), whereText(g)].join(' '));
const sectionIndex = (key) => catsCache().secIndex.get(key) ?? 999;
const byGroup = (a, b) => sectionIndex(groupOf(a)) - sectionIndex(groupOf(b)) || collate(gearTitle(a), gearTitle(b));

/** Пошук — по речах у наявності; списані видно в своєму розділі. */
function shownGear() {
  const words = norm(query).split(/\s+/).filter(Boolean);
  return state.gear.filter(active).filter((g) => { const hs = haystack(g); return words.every((w) => hs.includes(w)); }).sort(byGroup);
}

/** Значок розділу в плитці; color — розділ свого кольору. */
function secIco(iconKey, color = null) {
  const ico = h('span', { class: color ? 'sec-ico tinted' : 'sec-ico', 'aria-hidden': 'true' });
  ico.append(svgClone(`<svg viewBox="0 0 24 24">${GROUP_ICONS[iconKey] ?? GROUP_ICONS.other}</svg>`));
  if (color) ico.style.setProperty('--c', color);
  return ico;
}

/** Заголовок розділу: значок, назва, під нею — «мало», праворуч — кількість. */
function sectionHead(iconKey, label, n, low = 0, onEdit = null, color = null) {
  // «мало: N» — другим рядком під назвою: поруч з нею стискало назву до «Прима…»
  return h('span', { class: 'sec-head' }, secIco(iconKey, color),
    h('span', { class: 'sec-text' }, h('span', { class: 'sec-name' }, label), low ? h('span', { class: 'sec-low' }, t('мало: {n}', { n: low })) : null),
    h('span', { class: 'sec-count' }, fmt.num(n)),
    // Олівець у заголовку — змінити розділ; розділ при цьому не згортається
    onEdit ? Object.assign(h('button', {
      type: 'button', class: 'icon-btn sec-edit', 'aria-label': t('Змінити розділ «{name}»', { name: label }),
      onclick: (e) => { e.preventDefault(); e.stopPropagation(); onEdit(); },
    }), { innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>' }) : null);
}

let gearList = null;

function paintGear() {
  if (!gearList?.isConnected) return;
  // «+» у режимі порядку лише заважає — ховається, render() поверне
  if (secOrder) { gearList.replaceChildren(sectionOrder()); $('fab').hidden = true; return; }
  const list = shownGear();
  const bar = picking ? h('div', { class: 'pick-bar' },
    h('span', {}, t('Вибрано: {n}', { n: picking.size })),
    h('div', { class: 'btn-row' },
      btn(t('Скасувати'), () => { picking = null; render(); }),
      btn(t('Перенести'), () => {
        if (!picking.size) { toast(t('Познач хоча б одну річ')); return; }
        placePicker(t('Куди перенести'), (placeId) => moveGear([...picking].map(findGear).filter(Boolean), placeId));
      }, 'primary'))) : null;
  // Без пошуку — розділи-картки (згорнуті, стан пам'ятається) і «Списані» наприкінці; пошук і «Вибрати» — плоский список
  const gone = state.gear.filter((g) => !active(g)).sort(byGroup);
  const body = query || picking
    ? (list.length ? h('div', { class: 'rows' }, list.map(gearRow)) : h('p', { class: 'muted' }, t('Нічого не знайдено')))
    : h('div', { class: 'gear-groups' },
      sections().map((x) => {
        const items = list.filter((g) => groupOf(g) === x.key);
        // Порожній свій розділ теж видно — щоб змінити чи видалити
        return items.length || !x.builtin ? fold(`gear-${x.key}`, sectionHead(x.icon, x.name, items.length, items.filter(isLow).length, () => sectionForm(x), sectionColor(x.color)),
          items.length ? () => h('div', { class: 'rows' }, items.map(gearRow))
            : h('p', { class: 'muted small' }, t('Порожній: вид розділу вибирають у картці речі, олівець — змінити розділ.')), '', items.map((g) => g.id),
          // Поки техніки мало, розділ одразу розгорнутий: згортати варто, коли в ньому вже з десяток речей
          items.length > 0 && items.length <= 6) : null;
      }),
      gone.length ? fold('gear-gone', sectionHead('gone', t('Продане й списане'), gone.length), () => h('div', { class: 'rows' }, gone.map(gearRow)), '', gone.map((g) => g.id)) : null,
      h('div', { class: 'btn-row' }, btn([icon('pin'), t('Місця')], () => goTab('#places'), 'quiet with-ico'), btn(t('+ Розділ'), () => sectionForm(null), 'quiet'),
        btn([icon('grip'), t('Змінити порядок')], () => { secOrder = sections().map((x) => x.key); render(); window.scrollTo(0, 0); }, 'quiet with-ico')));
  gearList.replaceChildren(bar ?? '', query || picking ? '' : worthStrip() ?? '', body);
  if (thumbIo) dropGoneThumbs();
}

/** Під пошуком: скільки всього речей і на яку суму — тап веде в «Гроші». */
function worthStrip() {
  const list = state.gear.filter(active);
  const sum = list.reduce((s, g) => s + worth(g), 0);
  if (!sum) return null;
  return h('a', { class: 'worth-strip', href: '#money' },
    h('span', { class: 'ws-k' }, t('Вартість сетапу')), h('b', { class: 'ws-v' }, fmt.money(sum)),
    h('span', { class: 'ws-go', 'aria-hidden': 'true' }, '›'));
}

/** Тап по кольору в картці — усі речі цього кольору в «Техніці». */
function searchFor(text) {
  closeSheets();
  query = text;
  if (location.hash !== '#gear') goTab('#gear'); else render();
}

// Значки розділів і місць (stroke, 24×24)
const GROUP_ICONS = {
  '': '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  basses: '<path d="m12.4 11.6 6.2-6.2"/><path d="M18 3.4 20.6 6"/><path d="M19.2 2.2l2.6 2.6"/><path d="M9.4 9.2c.9-1 2.6-1.1 3.6-.2l2 2c.9 1 .8 2.7-.2 3.6l-1 .8c-.5.4-.7 1-.6 1.6.3 1.9-1 3.8-3 4.2-2.9.5-5.4-2-4.9-4.9.4-2 2.3-3.3 4.2-3 .6.1 1.2-.1 1.6-.6z"/><path d="m6.5 15.5 2 2"/>',
  pedals: '<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="9.5" cy="7" r="1.3"/><circle cx="14.5" cy="7" r="1.3"/><path d="M6 11h12"/><circle cx="12" cy="16" r="2.2"/><path d="M3.5 9v3M20.5 9v3"/>',
  amps: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 8.5h18"/><circle cx="7" cy="6.3" r=".6"/><circle cx="10" cy="6.3" r=".6"/><circle cx="13" cy="6.3" r=".6"/><path d="M15.5 6.3H18"/><circle cx="12" cy="14.3" r="3.6"/><circle cx="12" cy="14.3" r="1"/>',
  cabs: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="12" r="3"/><circle cx="16" cy="12" r="3"/><circle cx="8" cy="12" r=".7"/><circle cx="16" cy="12" r=".7"/>',
  strings: '<path d="M12 21c-3.2-2.4-6-6-6-10.4C6 6.6 8.7 4 12 4s6 2.6 6 6.6C18 15 15.2 18.6 12 21z"/><path d="M10 8.5h4"/>',
  acc: '<path d="M5 20.5c2-5 4-9.6 7-12.5M12 8c3-2.9 5-3.7 7-4.5"/><path d="M4 21.5l2.6-1.2M18 3l2.5-1"/><path d="M9.2 13.5l2.8 1M11 10.4l2.8 1"/>',
  other: '<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>',
  gone: '<circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/>',
  tuner: '<path d="M4 16a8 8 0 0 1 16 0"/><path d="M12 16l3.5-6.5"/><path d="M12 8v1.5M6.3 10.3l1 1M17.7 10.3l-1 1"/><path d="M4 19h16"/>',
  capo: '<path d="M4 10h16v4H4z"/><path d="M6 10V6.5a2.5 2.5 0 0 1 5 0V10"/><path d="M14 14v3.5a2.5 2.5 0 0 0 5 0V14"/>',
  stand: '<path d="M12 3v11"/><path d="M8.5 6.5c0 1.8 1.6 3 3.5 3s3.5-1.2 3.5-3"/><path d="M12 14l-6 7M12 14l6 7M12 14v7"/>',
  case: '<path d="M3.5 13.5c0-3.5 2.3-5.5 5-5.5 1.6 0 2.6.6 3.5 1.4L20.5 4l1 1.5-7.6 6.3c.7 1 1.1 2.1 1.1 3.2 0 3-2.7 5-6.2 5S3.5 17.5 3.5 13.5z"/><path d="M9 11.5v6"/>',
  psu: '<rect x="3" y="7" width="18" height="10" rx="1.5"/><circle cx="7" cy="12" r="1"/><circle cx="10.5" cy="12" r="1"/><circle cx="14" cy="12" r="1"/><path d="M17.5 10.5v3"/><path d="M12 7V4"/>',
  board: '<path d="M2.5 18.5h19l-1.5-9h-16z"/><rect x="5.5" y="11" width="3.5" height="5" rx=".6"/><rect x="10.3" y="11" width="3.5" height="5" rx=".6"/><rect x="15" y="11" width="3.5" height="5" rx=".6"/>',
  // Свої музичні значки — вище; звичайні — з Lucide v0.460.0 (https://lucide.dev).
  // ISC License. Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT).
  // All other copyright (c) for Lucide are held by Lucide Contributors 2022. Permission to use, copy, modify,
  // and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above
  // copyright notice and this permission notice appear in all copies. THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR
  // DISCLAIMS ALL WARRANTIES.
  guitars: '<path d="m11.9 12.1 4.514-4.514"/><path d="M20.1 2.3a1 1 0 0 0-1.4 0l-1.114 1.114A2 2 0 0 0 17 4.828v1.344a2 2 0 0 1-.586 1.414A2 2 0 0 1 17.828 7h1.344a2 2 0 0 0 1.414-.586L21.7 5.3a1 1 0 0 0 0-1.4z"/><path d="m6 16 2 2"/><path d="M8.2 9.9C8.7 8.8 9.8 8 11 8c2.8 0 5 2.2 5 5 0 1.2-.8 2.3-1.9 2.8l-.9.4A2 2 0 0 0 12 18a4 4 0 0 1-4 4c-3.3 0-6-2.7-6-6a4 4 0 0 1 4-4 2 2 0 0 0 1.8-1.2z"/><circle cx="11.5" cy="12.5" r=".5" fill="currentColor"/>',
  studio: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
  keys: '<path d="M18.5 8c-1.4 0-2.6-.8-3.2-2A6.87 6.87 0 0 0 2 9v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-8.5C22 9.6 20.4 8 18.5 8"/><path d="M2 14h20"/><path d="M6 14v4"/><path d="M10 14v4"/><path d="M14 14v4"/><path d="M18 14v4"/>',
  drums: '<path d="m2 2 8 8"/><path d="m22 2-8 8"/><ellipse cx="12" cy="9" rx="10" ry="5"/><path d="M7 13.4v7.9"/><path d="M12 14v8"/><path d="M17 13.4v7.9"/><path d="M2 9v8a10 5 0 0 0 20 0V9"/>',
  cables: '<path d="M17 21v-2a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1"/><path d="M19 15V6.5a1 1 0 0 0-7 0v11a1 1 0 0 1-7 0V9"/><path d="M21 21v-2h-4"/><path d="M3 5h4V3"/><path d="M7 5a1 1 0 0 1 1 1v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1V3"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  music2: '<circle cx="8" cy="18" r="4"/><path d="M12 18V2l7 4"/>',
  vocal: '<path d="m11 7.601-5.994 8.19a1 1 0 0 0 .1 1.298l.817.818a1 1 0 0 0 1.314.087L15.09 12"/><path d="M16.5 21.174C15.5 20.5 14.372 20 13 20c-2.058 0-3.928 2.356-6 2-2.072-.356-2.775-3.369-1.5-4.5"/><circle cx="16" cy="7" r="5"/>',
  phones: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
  speaker: '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M12 6h.01"/><circle cx="12" cy="14" r="4"/><path d="M12 14h.01"/>',
  plug: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
  plugzap: '<path d="M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z"/><path d="m2 22 3-3"/><path d="M7.5 13.5 10 11"/><path d="M10.5 16.5 13 14"/><path d="m18 3-4 4h6l-4 4"/>',
  lines: '<path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/>',
  wave: '<path d="M2 13a2 2 0 0 0 2-2V7a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0V4a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0v-4a2 2 0 0 1 2-2"/>',
  sliders: '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
  keymusic: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h4"/><path d="M14 8h.01"/><path d="M18 8h.01"/><path d="M2 12h20"/><path d="M6 12v4"/><path d="M10 12v4"/><path d="M14 12v4"/><path d="M18 12v4"/>',
  radio: '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/>',
  disc: '<circle cx="12" cy="12" r="10"/><path d="M6 12c0-1.7.7-3.2 1.8-4.2"/><circle cx="12" cy="12" r="2"/><path d="M18 12c0 1.7-.7 3.2-1.8 4.2"/>',
  battery: '<rect width="16" height="10" x="2" y="7" rx="2" ry="2"/><line x1="22" x2="22" y1="11" y2="13"/>',
  briefcase: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
  ruler: '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  package: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/><path d="m7.5 4.27 9 5.15"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  house: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  warehouse: '<path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12"/><path d="M6 14h12"/><rect width="12" height="12" x="6" y="10"/>',
  luggage: '<path d="M6 20a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2"/><path d="M8 18V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v14"/><path d="M10 20h4"/><circle cx="16" cy="20" r="2"/><circle cx="8" cy="20" r="2"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
  tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  waves: '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  cassette: '<rect width="20" height="16" x="2" y="4" rx="2"/><circle cx="8" cy="10" r="2"/><path d="M8 12h8"/><circle cx="16" cy="10" r="2"/><path d="m6 20 .7-2.9A1.4 1.4 0 0 1 8.1 16h7.8a1.4 1.4 0 0 1 1.4 1l.7 3"/>',
  volume: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
  boombox: '<path d="M4 9V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M8 8v1"/><path d="M12 8v1"/><path d="M16 8v1"/><rect width="20" height="12" x="2" y="9" rx="2"/><circle cx="8" cy="15" r="2"/><circle cx="16" cy="15" r="2"/>',
  keyboard: '<path d="M10 8h.01"/><path d="M12 12h.01"/><path d="M14 8h.01"/><path d="M16 12h.01"/><path d="M18 8h.01"/><path d="M6 8h.01"/><path d="M7 16h10"/><path d="M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/>',
  usb: '<circle cx="10" cy="7" r="1"/><circle cx="4" cy="20" r="1"/><path d="M4.7 19.3 19 5"/><path d="m21 3-3 1 2 2Z"/><path d="M9.26 7.68 5 12l2 5"/><path d="m10 14 5 2 3.5-3.5"/><path d="m18 12 1-1 1 1-1 1Z"/>',
  antenna: '<path d="M2 12 7 2"/><path d="m7 12 5-10"/><path d="m12 12 5-10"/><path d="m17 12 5-10"/><path d="M4.5 7h15"/><path d="M12 16v6"/>',
  lamp: '<path d="m14 5-3 3 2 7 8-8-7-2Z"/><path d="m14 5-3 3-3-3 3-3 3 3Z"/><path d="M9.5 6.5 4 12l3 6"/><path d="M3 22v-2c0-1.1.9-2 2-2h4a2 2 0 0 1 2 2v2H3Z"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  drama: '<path d="M10 11h.01"/><path d="M14 6h.01"/><path d="M18 6h.01"/><path d="M6.5 13.1h.01"/><path d="M22 5c0 9-4 12-6 12s-6-3-6-12c0-2 2-3 6-3s6 1 6 3"/><path d="M17.4 9.9c-.8.8-2 .8-2.8 0"/><path d="M10.1 7.1C9 7.2 7.7 7.7 6 8.6c-3.5 2-4.7 3.9-3.7 5.6 4.5 7.8 9.5 8.4 11.2 7.4.9-.5 1.9-2.1 1.9-4.7"/><path d="M9.1 16.5c.3-1.1 1.4-1.7 2.4-1.4"/>',
};
// Значки розділу групами з підзаголовками, як у Хобі-плані; ключі вже збережених розділів не міняти
const ICON_GROUPS = [
  ['Інструменти', ['guitars', 'basses', 'keys', 'keymusic', 'drums', 'music', 'music2']],
  ['Звук', ['pedals', 'board', 'psu', 'amps', 'cabs', 'speaker', 'volume', 'boombox', 'studio', 'vocal', 'phones', 'sliders', 'lines', 'wave', 'radio', 'disc', 'cassette', 'antenna']],
  ['Дроти й живлення', ['cables', 'plug', 'plugzap', 'usb', 'battery', 'zap']],
  ['Аксесуари', ['strings', 'acc', 'tuner', 'capo', 'stand', 'case', 'wrench', 'ruler', 'gauge', 'lamp']],
  ['Зберігання', ['house', 'warehouse', 'archive', 'package', 'luggage', 'briefcase', 'lock', 'key']],
  ['Інше', ['star', 'heart', 'gift', 'tag', 'sparkles', 'flame', 'drama', 'waves', 'keyboard', 'other']],
];
const ICON_NAMES = {
  guitars: 'Гітара', basses: 'Бас-гітара', pedals: 'Педаль', amps: 'Підсилювач', cabs: 'Кабінет', studio: 'Мікрофон', keys: 'Клавішні',
  drums: 'Барабан', cables: 'Кабель', strings: 'Медіатор', acc: 'Струни', other: 'Інше', gone: 'Списане', tuner: 'Тюнер', capo: 'Каподастр',
  stand: 'Стійка', case: 'Кейс', psu: 'Блок живлення', board: 'Педалборд', music: 'Нота', music2: 'Ноти', vocal: 'Вокал',
  phones: 'Навушники', speaker: 'Колонка', plug: 'Вилка', plugzap: 'Живлення', lines: 'Звук', wave: 'Хвиля', sliders: 'Мікшер',
  keymusic: 'Синтезатор', radio: 'Ефір', disc: 'Платівка', battery: 'Батарейка', briefcase: 'Кейс', ruler: 'Лінійка',
  wrench: 'Ключ', package: 'Коробка', archive: 'Шухляда', house: 'Дім', warehouse: 'Склад', luggage: 'Валіза', lock: 'Замок',
  key: 'Ключик', star: 'Зірка', tag: 'Цінник', gift: 'Подарунок', heart: 'Серце', zap: 'Блискавка', gauge: 'Шкала',
  waves: 'Хвилі', cassette: 'Касета', volume: 'Гучність', boombox: 'Магнітофон', keyboard: 'Клавіатура', usb: 'USB',
  antenna: 'Антена', lamp: 'Лампа', sparkles: 'Іскри', flame: 'Вогонь', drama: 'Сцена',
};
// Кольори розділів — веселкою, як у Хобі-плані; середні тони читаються і в темній, і в світлій темі
const SECTION_COLORS = [
  ['red', '#e5534b', 'Червоний'], ['orange', '#ef8a3c', 'Помаранчевий'], ['amber', '#d6a01a', 'Бурштиновий'],
  ['lime', '#86b42c', 'Салатовий'], ['green', '#3fa45b', 'Зелений'], ['teal', '#1aa39a', 'Бірюзовий'],
  ['sky', '#2b9fd8', 'Блакитний'], ['blue', '#4f7fe0', 'Синій'], ['purple', '#9a62d8', 'Фіолетовий'],
  ['pink', '#e05a9a', 'Рожевий'], ['brown', '#a0704f', 'Коричневий'], ['slate', '#7c8a96', 'Сірий'],
];
const sectionColor = (key) => SECTION_COLORS.find(([k]) => k === key)?.[1] ?? null;


function renderGear() {
  const all = state.gear.filter(active);
  $('subtitle').textContent = all.length ? [itemsText(all.length), state.places.length ? t('місць: {m}', { m: state.places.length }) : null].filter(Boolean).join(' · ') : '';
  if (!state.gear.length) {
    return empty(t('Ще немає техніки'), t('Додай першу річ кнопкою «+»: гітару, педаль, комбік. Можна вставити посилання на товар — ШІ заповнить модель, характеристики й ціну.'),
      [btn(t('Додати річ'), () => gearForm(), 'primary add'), state.places.length ? null : btn(t('+ Місце'), () => placeForm(null, { onSaved: () => goTab('#places') }))].filter(Boolean));
  }
  const search = h('input', {
    type: 'search', class: 'gear-search', placeholder: t('Пошук: модель, бренд, серійник, місце…'), 'aria-label': t('Пошук'), enterkeyhint: 'search', autocomplete: 'off',
    oninput: (e) => { query = e.target.value; paintGear(); },
  });
  search.value = query;
  gearList = h('div');
  // Пошук і «Вибрати» — одним рядком угорі; нижче — вартість сетапу, далі розділи
  const top = h('div', { class: 'search-row' }, search,
    picking || !nfc.supported() ? null : toolBtn('nfc', t('Знайти річ за NFC-міткою'), () => nfcStart(true), nfc.active() ? 'nfc-btn on' : 'nfc-btn'),
    picking ? null : btn(t('Вибрати'), () => { picking = new Set(); render(); }, 'quiet mini'));
  const out = h('div', {}, top, gearList);
  queueMicrotask(paintGear);
  return out;
}

/** Перенести речі в місце (null — без місця). */
async function moveGear(list, placeId) {
  const to = placeId ? pathOf(placeId) : t('без місця');
  const put = list.map((g) => logged({ ...g, placeId }, t('Перенесено: {from} → {to}', { from: whereText(g), to })));
  picking = null;
  await save({ gear: { put } }, put.map((g) => g.id));
  toast(t('Перенесено: {n}', { n: put.length }));
}

/** Вибір місця зі списку шляхів. */
function placePicker(title, onPick) {
  const opts = placeOptions();
  const close = sheet(title, h('div', { class: 'rows' }, opts.map(([id, name]) =>
    row(name, null, id ? fmt.num(countIn(id)) : '', () => { close(); onPick(id || null); }))), {
    actions: [btn(t('+ Нове місце'), () => { close(); placeForm(null, { onSaved: (p) => onPick(p.id) }); })],
  });
}

function gearForm(g = null, { preset = null, file = null, onSaved = null, link = '', filled = null, autoFill = false } = {}) {
  const src = g ?? preset ?? {};
  const lastCat = recall(`${P}:last-cat`) || 'electric';
  const specDefs = Object.entries(FIELD_DEFS).map(([name, d]) => ({
    name, label: t(d.label), type: d.type, list: d.list, half: !d.wide,
    placeholder: d.placeholder ? t(d.placeholder) : undefined,
    options: d.options?.map(([k, l]) => [k, k ? t(l) : l]),
    value: src[name] ?? (d.type === 'select' ? '' : undefined),
  }));
  const f = form([
    // Назва з'являється лише там, де вже вписана: картка й так складає її з бренду й моделі
    src.name ? { name: 'name', label: t('Назва'), value: src.name, placeholder: t('необов’язково') } : null,
    { name: 'brand', label: t('Бренд'), value: src.brand, list: 'brand-list', placeholder: 'Boss' },
    { name: 'model', label: t('Модель'), value: src.model, placeholder: 'DS-1' },
    { name: 'cat', label: t('Що це'), type: 'select', options: catOptions(), value: src.cat ?? (g ? 'other' : lastCat), half: true },
    // Місця — в налаштуваннях і не в усіх: без жодного поле «Де лежить» не показуємо
    state.places.length || src.placeId ? { name: 'placeId', label: t('Де лежить'), type: 'select', options: placeOptions(), value: src.placeId ?? (g ? '' : recall(`${P}:last-place`) || ''), half: true } : null,
    { name: 'color', label: t('Колір'), value: src.color, half: true, list: 'color-list' },
    { name: 'serial', label: t('Серійний номер'), value: src.serial, half: true },
    { name: 'qty', label: t('Кількість'), type: 'number', value: src.qty ?? 1, half: true },
    { name: 'unit', label: t('Одиниця'), type: 'select', options: UNITS.map(([k, l]) => [k, t(l)]), value: src.unit ?? 'pcs', half: true },
    { name: 'low', label: t('Поріг «мало»'), type: 'number', value: src.low ?? 0, half: true },
    ...specDefs,
    { name: 'price', label: t('Ціна, грн'), type: 'number', value: src.price, half: true },
    { name: 'buyDate', label: t('Куплено'), type: 'dmy', value: src.buyDate, half: true },
    { name: 'shop', label: t('Де куплено'), value: src.shop, half: true, list: 'shop-list', placeholder: t('магазин, OLX, з рук') },
    { name: 'warranty', label: t('Гарантія до'), type: 'dmy', value: src.warranty, half: true },
    { name: 'link', label: t('Посилання на товар'), value: src.link, placeholder: 'https://' },
    { name: 'note', label: t('Опис і нотатки'), type: 'textarea', rows: 7, value: src.note, placeholder: t('стан, що міняли, як звучить') },
    { name: 'specs', label: t('Характеристики з сайту'), type: 'textarea', rows: 4, value: src.specs, placeholder: t('Скопіюй з сайту виробника чи магазину') },
  ]);
  const field = (name) => f.inputs[name].closest('.field');
  const grid = (...names) => h('div', { class: 'form' }, names.filter((n) => f.inputs[n]).map(field));
  // Підсумок розділу в згорнутому заголовку: заповнені поля через « · », число — з одиницею
  const shown = (name) => {
    const input = f.inputs[name];
    if (field(name).hidden) return '';
    if (input.tagName === 'SELECT') return input.value ? input.selectedOptions[0]?.textContent ?? '' : '';
    const v = input.value.trim();
    const unit = FIELD_DEFS[name]?.unit;
    return v && unit ? `${v} ${t(unit)}` : v;
  };
  const sumOf = (names) => names.map(shown).filter(Boolean).join(' · ');
  const buySum = () => [num(f.inputs.price.value.replace(',', '.')) ? fmt.money(num(f.inputs.price.value.replace(',', '.'))) : '',
    f.inputs.buyDate.value.trim(), f.inputs.shop.value.trim()].filter(Boolean).join(' · ');
  const noteSum = () => f.inputs.note.value.trim().split('\n')[0];
  const lowNote = h('p', { class: 'muted small form-note' }, t('Поріг «мало»: стільки й менше — у «Гроші» → «Докупити»'));
  const qtyBox = box(t('Скільки'), h('div', {}, grid('qty', 'unit', 'low'), lowNote));
  const buySec = formSection(t('Покупка'), grid('price', 'buyDate', 'shop', 'warranty', 'link'), buySum, !g || Boolean(filled));
  // Характеристики — розділами свого виду (у гітари будова, звукознімачі, струни); поле переїжджає в розділ нового виду
  const specHost = h('div', { class: 'form-secs' });
  const fitPickups = () => { field('pickupMid').hidden = twoPickups(f.inputs.pickups.value); };
  f.inputs.pickups.addEventListener('input', fitPickups);
  const fit = () => {
    const c = catOf(f.inputs.cat.value);
    fitPickups();
    specHost.replaceChildren(...(SPEC_SECTIONS[c.group] ?? []).map(([, title, names], i) => formSection(t(title), grid(...names), () => sumOf(names), Boolean(filled) || (!g && i === 0))));
    qtyBox.hidden = !qtyCat(c);
    field('serial').hidden = qtyCat(c);
    field('price').querySelector('.field-label').textContent = qtyCat(c) ? t('Ціна за одиницю, грн') : t('Ціна, грн');
  };
  f.inputs.cat.addEventListener('change', fit);
  fit();
  const used = (k) => [...new Set(state.gear.map((x) => x[k]).filter(Boolean))].sort(collate).map((v) => h('option', { value: v }));
  f.el.append(h('datalist', { id: 'color-list' }, used('color')), h('datalist', { id: 'brand-list' }, used('brand')),
    h('datalist', { id: 'shop-list' }, used('shop')),
    h('datalist', { id: 'tuning-list' }, tuningOptions()));
  const lookup = () => [f.inputs.brand.value, f.inputs.model.value, f.inputs.name?.value ?? ''].map((x) => x.trim()).filter(Boolean)
    .filter((x, i, a) => !a.slice(0, i).some((y) => y.toLowerCase().includes(x.toLowerCase()))).join(' ');
  const pick = photoPicker(findPhoto(g?.photoId), {
    file, query: lookup,
    // Гітара чи бас — довгий предмет: студія нахиляє і телекастер, у якого корпус широкий для розпізнавання за формою
    long: () => isGuitar({ cat: f.inputs.cat.value }),
    onSearch: () => remember(PHOTO_FOR, JSON.stringify({ gearId: g?.id ?? null, draft: g ? null : f.values() })),
  });
  // Опис — згорнуто з першим рядком у заголовку; заповнене ШІ — розгорнуто для перевірки
  const noteBody = h('div', { class: 'form' }, field('note'), field('specs'), h('div', { class: 'specs-find' }, btn([icon('search'), t('Знайти характеристики')], () => {
    const q = lookup();
    if (!q) { toast(t('Спершу впиши назву')); return; }
    window.open(`https://www.google.com/search?q=${encodeURIComponent(`${q} ${t('характеристики')}`)}`, '_blank', 'noopener');
  }, 'mini')));
  const noteSec = formSection(t('Опис'), noteBody, noteSum, Boolean(filled));
  const hero = h('div', { class: 'form-hero' }, pick.el, grid('name', 'brand', 'model'));
  let busy = false; // фото обробляється, форма ще відкрита — другий тап по «Зберегти» не запише вдруге
  const store = async (again) => {
    // Помилка в згорнутому полі — розгорнути, інакше її не видно
    const bad = f.invalid();
    if (bad) f.inputs[bad.name].closest('details')?.setAttribute('open', '');
    if (invalidField(f)) return;
    const v = f.values();
    // Назва необов'язкова: без неї в списку стоять бренд і модель; порожньо все — річ нічим не відрізнити
    if (!v.name && !v.brand && !v.model) { fieldError(f.inputs.brand, t('Впиши бренд або модель')); return; }
    const c = catOf(v.cat);
    const keep = new Set(GROUP_FIELDS[c.group] ?? []);
    // Поле не цього виду: у новій речі — не пишемо, у старій — стираємо (інакше лишилося б з { ...g, ...v })
    for (const n of SPEC_FIELDS) if (!keep.has(n)) { if (g?.[n] != null && g[n] !== '') v[n] = null; else delete v[n]; }
    if (qtyCat(c)) { v.qty = Math.max(0, num(v.qty)); v.low = Math.max(0, num(v.low)); delete v.serial; } else { v.qty = null; delete v.unit; delete v.low; }
    // Перша покупка — для експорту в Марнотрат; після «+ Купив» ціна в картці вже не перша, її не чіпаємо
    if (!g?.buys?.length) v.firstBuy = v.price ? { date: v.buyDate || today(), n: g?.firstBuy?.n ?? (qtyCat(c) ? Math.max(1, num(v.qty)) : 1), price: v.price } : null;
    v.placeId = v.placeId || null;
    const id = g?.id ?? db.uid();
    if (busy) return;
    busy = true;
    let photo;
    // Фото — до закриття: не вдалося обробити, то форма лишається з усім введеним
    try { photo = await photoChanges(g, pick.value(), id); } catch (err) { toast(err.message); return; } finally { busy = false; }
    const { changes, photoId } = photo;
    close();
    let rec = g ? { ...g, ...v, photoId } : { id, created: Date.now(), status: 'have', history: [{ date: v.buyDate || today(), text: v.price ? t('Куплено · {p}', { p: fmt.money(v.price) }) : t('Додано') }], ...v, photoId };
    if (g && v.placeId !== (g.placeId ?? null)) rec = logged(rec, t('Перенесено: {from} → {to}', { from: whereText(g), to: v.placeId ? pathOf(v.placeId) : t('без місця') }));
    await save(joinChanges(changes, { gear: { put: [rec] } }), [rec.id]);
    if (!g) { remember(`${P}:last-cat`, rec.cat); remember(`${P}:last-place`, rec.placeId ?? ''); }
    onSaved?.(rec);
    if (again) gearForm(null, { preset: { cat: rec.cat, placeId: rec.placeId, brand: rec.brand, shop: rec.shop, buyDate: rec.buyDate } });
  };
  // Нова річ — з посилання на магазин: форма відкривається заново вже заповнена; місце й кількість лишаються вибрані
  const linkEl = g ? null : linkFill({
    link, autoFill,
    reopen: (item, shopFile, info) => {
      const cur = f.values();
      const keepCur = Object.fromEntries(['placeId', 'qty', 'unit', 'low', 'buyDate', 'note', 'serial', 'shop'].filter((k) => cur[k] !== '' && cur[k] != null).map((k) => [k, cur[k]]));
      close();
      gearForm(null, { preset: { ...keepCur, ...item, link: info.link || item.link }, file: shopFile ?? pick.value().file ?? null, onSaved, link: info.link, filled: info });
    },
  });
  const filledNote = filled ? h('p', { class: 'filled-note' }, icon('spark'),
    h('span', {}, t('Заповнено зі сторінки магазину — перевір поля перед збереженням.'), filled.note ? ` ${filled.note}` : '')) : null;
  const linkBox = linkEl ? box([icon('spark'), t('Заповнити з посилання')], linkEl) : null;
  linkBox?.classList.add('link-box');
  f.el.hidden = true; // поля розійшлися по блоках — лишились підказки datalist
  const close = sheet(g ? t('Змінити річ') : t('Нова річ'), h('div', { class: 'blocks-form gear-form' },
    linkBox, filledNote, hero, box(t('Основне'), grid('cat', 'placeId', 'color', 'serial')), qtyBox, specHost, buySec, noteSec, f.el), {
    actions: g ? [btn(t('Скасувати'), () => close()), btn(t('Зберегти'), () => store(false), 'primary')]
      : [btn(t('Зберегти й ще'), () => store(true)), btn(t('Зберегти'), () => store(false), 'primary')],
  });
}

// ---------- ШІ-помічник: річ з посилання на магазин ----------

/** Перше посилання з тексту («Поділитися» дає назву й адресу разом); без схеми — https. */
function linkIn(s) {
  const text = String(s ?? '').trim();
  const m = /https?:\/\/[^\s<>"']+/i.exec(text);
  if (m) return m[0];
  return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text) ? `https://${text}` : '';
}

const BOT_ERRORS = {
  offline: 'Немає зв’язку — спробуй, коли з’явиться інтернет',
  network: 'Бот не відповідає — перевір інтернет і спробуй ще раз',
  unauthorized: 'Бот не прийняв ключ — візьми новий командою /key у боті',
  'old-bot': 'Бот ще не вміє працювати з музичною технікою — його треба оновити',
  limit: 'На сьогодні ліміт ШІ вичерпано — завтра знову',
};

/**
 * Посилання на товар + «Заповнити»: бот бере сторінку, ШІ розкладає характеристики по полях, reopen(item, file, info)
 * відкриває форму заново вже заповнену. Магазин не віддав сторінку боту — просимо вставити її текст.
 */
function linkFill({ link = '', autoFill = false, reopen }) {
  const input = h('input', { type: 'url', inputmode: 'url', placeholder: t('Посилання на товар у магазині'), autocomplete: 'off', enterkeyhint: 'go', 'aria-label': t('Посилання на товар') });
  input.value = link;
  const paste = h('textarea', { rows: 5, hidden: true, placeholder: t('Назва, опис і характеристики зі сторінки'), 'aria-label': t('Текст сторінки') });
  const status = h('p', { class: 'muted small link-status', 'aria-live': 'polite' });
  let busy = false;
  const run = async () => {
    if (busy) return;
    const url = linkIn(input.value);
    const text = paste.hidden ? '' : paste.value.trim();
    if (!url && !text) { toast(t('Встав посилання на товар')); input.focus(); return; }
    if (!bot.botConfig()) { botSheet(run); return; }
    busy = true;
    go.disabled = true;
    status.textContent = text ? t('ШІ читає текст…') : t('Бот читає сторінку…');
    try {
      const res = await bot.gearFromPage({ ...(url ? { url } : {}), ...(text ? { text } : {}), cats: allCats().map(({ id, name, group }) => ({ id, name, group })) });
      if (!res.item?.name && !res.item?.brand) { status.textContent = res.note || t('На сторінці не знайшлося товару'); return; }
      status.textContent = res.image ? t('Беру фото…') : '';
      const shopFile = res.image ? await bot.gearImage(res.image) : null;
      const specs = [res.item.specs, url ? `${t('Джерело')}: ${url}` : ''].filter(Boolean).join('\n');
      reopen({ ...res.item, ...(specs ? { specs } : {}) }, shopFile, { link: url, note: res.note, source: res.source });
    } catch (err) {
      const code = err.message;
      if (code === 'fetch' || code === 'empty') {
        paste.hidden = false;
        status.textContent = code === 'fetch'
          ? t('Магазин не віддав сторінку боту. Відкрий її, скопіюй назву й характеристики і встав сюди.')
          : t('Ця сторінка збирається в браузері — боту нічого не видно. Скопіюй з неї назву й характеристики і встав сюди.');
        paste.focus();
      } else {
        status.textContent = t(BOT_ERRORS[code] ?? 'ШІ не впорався — спробуй ще раз');
        if (code === 'unauthorized') botSheet(run);
      }
    } finally {
      busy = false;
      go.disabled = false;
    }
  };
  const go = btn([icon('spark'), t('Заповнити')], run, 'mini primary');
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  if (autoFill && link) queueMicrotask(run);
  return h('div', { class: 'link-fill' },
    h('div', { class: 'link-row' }, icon('link'), input, go),
    paste, status);
}

/** Адреса й ключ бота: ті самі, що в Хобі-плані, «Вазі» чи Марнотраті (на цьому пристрої підхоплюються самі). */
function botSheet(onDone = null) {
  const cur = bot.botConfig();
  const f = form([
    { name: 'url', label: t('Адреса бота'), value: cur?.url ?? '', required: true, placeholder: 'https://….workers.dev' },
    { name: 'key', label: t('Ключ'), value: cur?.key ?? '', required: true, placeholder: t('з команди /key у боті') },
  ]);
  const close = sheet(t('ШІ-помічник'), h('div', {},
    h('p', { class: 'muted small' }, t('Сторінки магазинів читає твій Telegram-бот Хобі-плану, а заповнює поля ШІ. Адреса й ключ — ті самі, що в Хобі-плані, «Вазі» чи Марнотраті; ключ дає команда /key у боті.')),
    f.el), {
    actions: [btn(t('Скасувати'), () => close()), btn(t('Зберегти'), () => {
      if (invalidField(f)) return;
      const v = f.values();
      if (!/^https:\/\/\S+$/.test(v.url.trim())) { fieldError(f.inputs.url, t('Адреса починається з https://')); return; }
      bot.setBot(v.url, v.key);
      close();
      toast(t('Бота підключено'));
      render();
      onDone?.();
    }, 'primary')],
  });
}

function aiRow() {
  const on = Boolean(bot.botConfig());
  const value = on ? t('Підключено') : bot.keyProblem() ? t('Ключ не прийнято') : t('Не підключено');
  return setRow('ai', 'spark', t('ШІ-помічник'), value, [
    h('p', { class: 'muted small' }, t('У новій речі встав посилання на товар у магазині й натисни «Заповнити»: бот прочитає сторінку, ШІ заповнить назву, категорію, характеристики, ціну й фото. Перевір й збережи. Посиланням можна й поділитися в «Шмот-н-рол» з браузера. Той самий бот відповідає у вкладці «Порадник».')),
    h('div', { class: 'btn-row' }, btn(on ? t('Змінити адресу чи ключ') : t('Підключити бота'), () => botSheet(), on ? '' : 'primary'))]);
}

/** Дії картки в «⋯»: перенести, продати, копія, NFC, видалити. */
function gearMenu(g) {
  if (!g) return [];
  return [
    active(g) ? ['move', t('Перенести'), () => placePicker(t('Куди перенести'), (placeId) => moveGear([g], placeId))] : null,
    active(g) ? ['tag', t('Продав / списати'), () => statusSheet(g)] : null,
    ['copy', t('Копіювати'), () => copyGear(g)],
    nfc.supported() ? ['nfc', t('NFC-мітка'), () => nfcWriteSheet(itemUrl(g), gearTitle(g))] : null,
    ['delete', t('Видалити'), () => removeGear(g), 'danger'],
  ];
}

function gearDetail(id) {
  const build = () => { const g = findGear(id); return g ? gearBody(g) : null; };
  sheet(() => gearTitle(findGear(id)), build(), {
    live: build,
    full: true,
    // Рідкісне — у «⋯»: у картці лишаються правка й «Спитати ШІ»
    tools: [toolBtn('more', t('Ще'), (e) => { const r = e.currentTarget.getBoundingClientRect(); popMenu(r.right, r.bottom + 4, gearMenu(findGear(id))); }),
      toolBtn('edit', t('Змінити'), () => gearForm(findGear(id)))],
  });
}

/** Головне про річ — плитками одразу під фото: у гітари струни й стрій, у педалі живлення, у комбіка потужність. */
function specTiles(g) {
  const tile = (name, value, sub = null) => (value ? h('div', { class: 'spec-tile' }, h('small', {}, name), h('b', {}, value), sub ? h('span', {}, sub) : null) : null);
  const gr = groupOf(g);
  const tiles = ['guitars', 'basses'].includes(gr) ? [
    tile(t('Звукознімачі'), g.pickups), tile(t('Мензура'), g.scale), tile(t('Струни'), g.gauge, stringsLate(g) ? h('span', { class: 'warn-text' }, t('пора міняти')) : g.stringsDate ? agoText(g.stringsDate) : null), tile(t('Стрій'), g.tuning),
  ] : gr === 'pedals' ? [
    tile(t('Живлення'), num(g.volts) ? `${fmt.num(g.volts)} ${t('В')}` : null, label(POLARITY, g.polarity) || null),
    tile(t('Струм'), num(g.mA) ? `${fmt.num(g.mA)} ${t('мА')}` : null),
  ] : ['amps', 'cabs'].includes(gr) ? [
    tile(t('Тип'), label(AMP_TYPES, g.ampType) || null), tile(t('Потужність'), num(g.watts) ? `${fmt.num(g.watts)} ${t('Вт')}` : null),
    tile(t('Опір'), num(g.ohms) ? `${fmt.num(g.ohms)} ${t('Ом')}` : null), tile(t('Динаміки'), g.speakers),
  ] : gr === 'cables' ? [
    tile(t('Довжина'), num(g.cableLen) ? `${fmt.num(g.cableLen)} ${t('м')}` : null), tile(t('Роз’єми'), g.plugs),
  ] : gr === 'strings' ? [tile(t('Калібр'), g.gauge)] : [];
  const list = tiles.filter(Boolean);
  return list.length ? h('div', { class: 'spec-tiles' }, list) : null;
}

const isGuitar = (g) => ['guitars', 'basses'].includes(groupOf(g));
/** Місця звукознімачів гітари: при схемі з двох (SS, HH, HS) середнього немає. */
const pickupSlots = (g) => (twoPickups(g.pickups) ? ['pickupNeck', 'pickupBridge'] : ['pickupNeck', 'pickupMid', 'pickupBridge']);
const daysSince = (date) => Math.max(0, Math.round((Date.parse(today()) - Date.parse(date)) / 864e5));
/** «сьогодні» / «74 дні тому» — скільки стоять струни. */
function agoText(date) {
  const d = daysSince(date);
  return d === 0 ? t('сьогодні') : `${fmt.num(d)} ${plural(d, [t('день'), t('дні'), t('днів')])} ${t('тому')}`;
}
/** Підказки строю: поширені й ті, що вже стоять на своїх гітарах. */
const tuningOptions = () => ['E standard', 'Eb standard', 'Drop D', 'Drop C', 'D standard', 'Open G', 'DADGAD', ...state.gear.map((x) => x.tuning).filter(Boolean)]
  .filter((x, i, a) => a.indexOf(x) === i).map((v) => h('option', { value: v }));

/** Гітара: з чого зроблена, струни й звукознімачі — блоками під кнопками картки; «Поміняв» — тут же, біля даних. */
function guitarBoxes(g) {
  if (!isGuitar(g)) return [];
  const rows = (names) => facts(names.map((n) => [t(FIELD_DEFS[n].label), g[n] || null]));
  const act = (label, fn) => (active(g) ? h('div', { class: 'box-act' }, btn(label, fn, 'quiet mini')) : null);
  const hint = (text) => h('p', { class: 'muted small' }, text);
  const build = rows(['body', 'neck', 'fretboard', 'frets', 'bridge', 'tuners']);
  // Калібр і стрій — у плитках під фото, тут не повторюємо
  const strings = facts([[t('Комплект'), g.stringsSet || null],
    [t('Поставлено'), g.stringsDate ? `${fmt.date(g.stringsDate)} · ${agoText(g.stringsDate)}` : null],
    [t('Наступна заміна'), dueText(g)]]);
  const pick = rows(pickupSlots(g));
  return [
    build ? box(t('Будова'), build) : null,
    box(t('Струни'), h('div', {}, strings ?? hint(t('Ще не записано, які стоять')), act(t('Поміняв струни'), () => stringsSheet(g)))),
    box(t('Звукознімачі'), h('div', {}, pick ?? hint(t('Ще не записано, які стоять')), act(t('Поміняв звукознімач'), () => pickupSheet(g)))),
  ];
}

/**
 * «Поміняв струни»: комплект із запасу (−1 там), калібр і стрій — у картку гітари, дата — для нагадування про заміну.
 * Обидва записи — одним збереженням, зі «Скасувати».
 */
function stringsSheet(g) {
  const sets = state.gear.filter((x) => x.cat === 'set' && active(x) && num(x.qty) > 0).sort((a, b) => collate(gearTitle(a), gearTitle(b)));
  // Той самий калібр, що стоїть, — найімовірніший вибір; інакше перший комплект із запасу
  let setId = (sets.find((x) => x.gauge && x.gauge === g.gauge) ?? sets[0])?.id ?? '';
  const f = form([
    { name: 'set', label: t('Комплект'), value: g.stringsSet, list: 'strings-set-list', placeholder: 'Ernie Ball Regular Slinky' },
    { name: 'gauge', label: t('Калібр'), value: g.gauge, placeholder: '10–46', half: true },
    { name: 'tuning', label: t('Стрій'), value: g.tuning, placeholder: 'E standard', list: 'tuning-list-str', half: true },
    { name: 'date', label: t('Дата'), type: 'dmy', value: today(), required: true, half: true },
    { name: 'every', label: t('Нагадати через, днів'), type: 'number', value: g.stringsEvery ?? STRINGS_EVERY, half: true, hint: t('0 — не нагадувати') },
  ]);
  // Підказки комплекту: що є в запасі й що вже ставили на свої гітари
  const setNames = [...sets.map(gearTitle), ...state.gear.map((x) => x.stringsSet).filter(Boolean)].filter((x, i, a) => a.indexOf(x) === i);
  f.el.append(h('datalist', { id: 'tuning-list-str' }, tuningOptions()), h('datalist', { id: 'strings-set-list' }, setNames.map((v) => h('option', { value: v }))));
  // Комплект із запасу заповнює назву й калібр; «Не з запасу» прибирає лише назву запасу — вписане вручну лишається
  const fillFromSet = () => {
    const s = findGear(setId);
    if (s) { f.inputs.set.value = gearTitle(s); if (s.gauge) f.inputs.gauge.value = s.gauge; } else if (sets.some((x) => gearTitle(x) === f.inputs.set.value)) f.inputs.set.value = '';
  };
  if (setId) fillFromSet();
  const setChips = sets.length
    ? h('div', { class: 'field' }, h('span', { class: 'field-label' }, t('Комплект із запасу')),
      chips([...sets.map((x) => [x.id, `${gearTitle(x)} · ${qtyText(x)}`]), ['', t('Не з запасу')]], setId, (v) => { setId = v; fillFromSet(); }))
    : h('p', { class: 'muted small' }, t('Струн у запасі немає — поміняю без списання. Запас: розділ «Струни й витратне».'));
  const close = sheet(t('Поміняв струни'), h('div', {}, h('p', { class: 'muted small' }, gearTitle(g)), setChips, f.el), {
    actions: [btn(t('Скасувати'), () => close()), btn(t('Зберегти'), async () => {
      if (invalidField(f)) return;
      const v = f.values();
      const set = findGear(setId);
      close();
      const what = [v.set, v.gauge].filter((x, i, a) => x && a.indexOf(x) === i).join(' · ');
      const retuned = v.tuning && v.tuning !== (g.tuning ?? '') ? ` · ${t('стрій')} ${v.tuning}` : '';
      const put = [logged({ ...g, gauge: v.gauge || null, tuning: v.tuning || null, stringsDate: v.date, stringsSet: v.set || null, stringsEvery: Math.max(0, Math.round(num(v.every))) },
        (what ? t('Поміняв струни: {what}', { what }) : t('Поміняв струни')) + retuned, v.date)];
      if (set) put.push(logged({ ...set, qty: num(set.qty) - 1 }, t('Поставлено на «{name}»', { name: gearTitle(g) }), v.date));
      await save({ gear: { put } }, put.map((x) => x.id));
      const back = [{ ...findGear(g.id), gauge: g.gauge ?? null, tuning: g.tuning ?? null, stringsDate: g.stringsDate ?? null, stringsSet: g.stringsSet ?? null, stringsEvery: g.stringsEvery ?? null, history: g.history }];
      if (set) back.push({ ...findGear(set.id), qty: num(set.qty), history: set.history });
      setUndo(t('Поміняв струни'), () => save({ gear: { put: back } }, back.map((x) => x.id)));
      const left = set ? findGear(set.id) : null;
      toast(left ? t('Струни поміняно · у запасі {n}', { n: qtyText(left) }) : t('Струни поміняно'),
        left && isLow(left) ? { action: t('У «Хочу»'), onAction: () => wishFromGear(findGear(set.id)) } : {});
    }, 'primary')],
  });
}

/**
 * «Поміняв звукознімач»: що стоїть на місці — у картку гітари, було → стало — в історію.
 * Поставив свій запасний — запис і в його історії; знятий — за бажанням окремою річчю «в запас».
 */
function pickupSheet(g) {
  const slots = pickupSlots(g);
  let slot = slots.at(-1);
  const own = state.gear.filter((x) => active(x) && !isGuitar(x) && ['other', 'acc'].includes(groupOf(x)));
  const f = form([
    { name: 'value', label: t('Що поставив'), list: 'pickup-own', required: true, placeholder: 'Seymour Duncan SH-1 \u201959' },
    { name: 'date', label: t('Дата'), type: 'dmy', value: today(), required: true },
  ]);
  f.el.append(h('datalist', { id: 'pickup-own' }, own.map((x) => h('option', { value: gearTitle(x) }))));
  const now = h('p', { class: 'muted small' });
  let keep = 'drop';
  const keepRow = h('div', { class: 'field' }, h('span', { class: 'field-label' }, t('Знятий')),
    chips([['drop', t('Не зберігаю')], ['keep', t('У запас окремою річчю')]], keep, (v) => { keep = v; }));
  const paint = () => {
    now.textContent = g[slot] ? t('Зараз стоїть: {v}', { v: g[slot] }) : t('Зараз: не записано');
    keepRow.hidden = !g[slot];
  };
  paint();
  const slotChips = chips(slots.map((n) => [n, t(FIELD_DEFS[n].label)]), slot, (v) => { slot = v; paint(); });
  const close = sheet(t('Поміняв звукознімач'), h('div', {}, h('p', { class: 'muted small' }, gearTitle(g)), slotChips, now, f.el, keepRow), {
    actions: [btn(t('Скасувати'), () => close()), btn(t('Зберегти'), async () => {
      if (invalidField(f)) return;
      const v = f.values();
      const value = v.value.trim();
      const old = g[slot] || '';
      if (value === old) { fieldError(f.inputs.value, t('Це той самий, що й стоїть')); return; }
      close();
      const where = t(FIELD_DEFS[slot].label).toLowerCase();
      const put = [logged({ ...g, [slot]: value }, t('Поміняв звукознімач ({where}): {old} → {value}', { where, old: old || '—', value }), v.date)];
      const spare = own.find((x) => gearTitle(x) === value);
      if (spare) put.push(logged(spare, t('Встановлено на «{name}» ({where})', { name: gearTitle(g), where }), v.date));
      if (old && keep === 'keep') {
        put.push({ id: db.uid(), created: Date.now(), status: 'have', cat: 'other', name: old, placeId: g.placeId ?? null,
          history: [{ date: v.date, text: t('Знято з «{name}» ({where})', { name: gearTitle(g), where }) }] });
      }
      await save({ gear: { put } }, put.map((x) => x.id));
      toast(t('Записано: {where} — {value}', { where, value }));
    }, 'primary')],
  });
}

/** Що потрібно схемі педалборда з застосунку: записи, фото, збереження, картка речі. */
const boardApi = () => ({
  findGear, gearTitle, findPhoto, save, gearDetail, num,
  pedals: () => state.gear.filter((x) => active(x) && groupOf(x) === 'pedals' && !['board', 'psu'].includes(x.cat)),
  psus: () => state.gear.filter((x) => active(x) && x.cat === 'psu'),
  presets: (g) => (hasPresets(g) ? presetsInline(g, presetApi()) : null),
  uid: db.uid, aiName: bot.aiName,
  catName: (g) => catOf(g.cat).name,
  // Назви ручок — із записаного налаштування або рядка «Ручки:» в описі; тюнер і лупер — без ручок
  knobsOf: (g) => (hasPresets(g) ? g.presets?.find((p) => p.knobs?.length)?.knobs.map(([n]) => n) ?? knobsFromNote(g.note) : []),
  boardSound: async (style, pedals) => {
    if (!bot.botConfig()) { botSheet(); throw new Error('no-bot-ui'); }
    // Педалі бот бачить у списку pedals — з техніки лишаємо те, що до й після дошки
    const gear = gearForBot(askCtx).filter((x) => ['guitars', 'basses', 'amps', 'cabs'].includes(groupOf(findGear(x.id))));
    return bot.boardSound({ style, pedals, gear, board: boardText(askCtx) });
  },
  soundError: (code) => t(code === 'old-bot' ? 'Бот ще не вміє підбирати звук на всю дошку — його треба оновити' : BOT_ERRORS[code] ?? 'ШІ не відповів — спробуй ще раз'),
  ask: (b) => askAbout(b, t('Як підключити й скомутувати мій педалборд: порядок, петля ефектів, живлення і які патч-кабелі потрібні?')),
});

const BOARD_PICK = `${P}:board`;
const boardsAll = () => state.gear.filter((x) => active(x) && x.cat === 'board');
// Екран схеми живе між перемальовуваннями: після збереження лише sync(), щоб не губити вибір і прокрутку
let boardMod = null;
let boardLive = null;

/** Вкладка «Педалборд»: схема дошки; кілька дошок — перемикач; немає — що це дає і як почати. */
function renderBoard() {
  const boards = boardsAll();
  if (!boards.length) {
    boardLive = null;
    return h('div', { class: 'pb-tab' },
      h('div', { class: 'empty' },
        h('h3', {}, t('Схема педалборда')),
        h('p', { class: 'muted' }, t('Педалі на дошці, як згори: що влазить, у якому порядку йде звук, скільки патч-кабелів і чи вистачить блока живлення.')),
        h('ul', { class: 'pb-why' },
          h('li', {}, t('Перед покупкою дошки — чи влізе все, що є')),
          h('li', {}, t('«Порадник» бачить порядок і радить, як підключити й скомутувати')),
          h('li', {}, t('Ручки «Під стиль» підбираються з урахуванням сусідніх педалей'))),
        h('div', { class: 'btn-row' }, btn(t('Додати педалборд'), () => gearForm(null, { preset: { cat: 'board' } }), 'primary add'))));
  }
  const cur = boards.find((b) => b.id === recall(BOARD_PICK)) ?? boards[0];
  const host = h('div', { class: 'pb-tab' },
    boards.length > 1 ? chips(boards.map((b) => [b.id, gearTitle(b)]), cur.id, (id) => { remember(BOARD_PICK, id); render(); }) : null);
  const mount = () => {
    if (boardLive?.id !== cur.id || !boardLive.screen.sync()) {
      const rebuild = () => { boardLive = null; if (tab === 'board') render(); };
      boardLive = { id: cur.id, screen: boardMod.boardScreen(cur.id, boardApi(), { rebuild }) };
    }
    host.append(boardLive.screen.el);
  };
  if (boardMod) mount();
  else import('./board.js').then((m) => { boardMod = m; if (host.isConnected) mount(); });
  return host;
}

let learnMod = null;
/** Вкладка «Навчання»: екран живе між render() — синхронізація не збиває вибір і звук. */
function renderLearn() {
  if (learnMod) return learnMod.learnScreen();
  const host = h('div');
  import('./learn.js').then((m) => { learnMod = m; if (host.isConnected) render(); }).catch(() => toast(t('Не вдалося відкрити уроки')));
  return host;
}

/** З картки речі на вкладку схеми — саме цієї дошки. */
function openBoardTab(id) {
  remember(BOARD_PICK, id);
  closeSheets();
  if (location.hash === '#board') render(); else goTab('#board');
}

// ---------- догляд: строк заміни струн, нагадування через бота ----------

const STRINGS_EVERY = 90;
const CARE_SENT = `${P}:care-sent`;

/** Коли міняти струни: дата або null (не записано, коли ставили, чи нагадування вимкнено). */
function stringsDue(g) {
  const every = g.stringsEvery ?? STRINGS_EVERY;
  if (!g.stringsDate || !(every > 0)) return null;
  const d = new Date(`${g.stringsDate}T12:00:00`);
  d.setDate(d.getDate() + every);
  return today(d);
}
const stringsLate = (g) => { const due = stringsDue(g); return Boolean(due) && due <= today(); };

/** «12.03.2027 · через 77 днів» або «пора міняти». */
function dueText(g) {
  const due = stringsDue(g);
  if (!due) return null;
  if (due <= today()) return h('span', { class: 'warn-text' }, t('пора міняти'));
  const d = -daysSince(due);
  return `${fmt.date(due)} · ${t('через')} ${fmt.num(d)} ${plural(d, [t('день'), t('дні'), t('днів')])}`;
}

/** Строки для бота: по одному на гітару, у якої записано, коли ставили струни. */
function careItems() {
  return state.gear.filter((g) => active(g) && isGuitar(g)).map((g) => ({ g, due: stringsDue(g) })).filter((x) => x.due)
    .map(({ g, due }) => ({ id: `str:${g.id}`, due, text: t('{name}: пора міняти струни (стоять з {date})', { name: gearTitle(g), date: fmt.date(g.stringsDate) }) }));
}

let careTimer = 0;
/** Після змін — строки боту, якщо змінились з минулого разу; немає бота чи зв'язку — спробуємо після наступної зміни. */
function syncCare() {
  clearTimeout(careTimer);
  careTimer = setTimeout(async () => {
    if (!bot.botConfig() || !navigator.onLine) return;
    const items = careItems();
    const sig = JSON.stringify(items);
    if (recall(CARE_SENT) === sig) return;
    try {
      await bot.careSync(items);
      remember(CARE_SENT, sig);
    } catch { /* старий бот чи збій — повторимо після наступної зміни */ }
  }, 1500);
}

/** Ланцюжок, у якому стоїть педаль: «TS Mini → OCD → ENGL E530 (у петлі ефектів)…» — для підбору ручок під стиль. */
function chainText(g) {
  const b = state.gear.find((x) => x.cat === 'board' && active(x) && x.rig?.some((r) => r.id === g.id));
  if (!b) return '';
  return b.rig.filter((r) => !r.off).map((r) => {
    const x = findGear(r.id);
    return x ? `${gearTitle(x)}${r.loop && b.loopHost && r.id !== b.loopHost ? ` (${t('у петлі ефектів')})` : ''}` : null;
  }).filter(Boolean).join(' → ');
}

/** Що потрібно налаштуванням ручок із застосунку: збереження й підбір під стиль через бота. */
const presetApi = () => ({
  save, uid: db.uid,
  suggest: async (g, style, knobs) => {
    if (!bot.botConfig()) { botSheet(); throw new Error('no-bot-ui'); }
    return bot.presetFor({ style, knobs, pedal: { title: gearTitle(g), cat: catOf(g.cat).name, spec: specFull(g) }, chain: chainText(g), gear: gearForBot(askCtx), board: boardText(askCtx) });
  },
  errorText: (code) => t(code === 'old-bot' ? 'Бот ще не вміє підбирати ручки — його треба оновити' : BOT_ERRORS[code] ?? 'ШІ не відповів — спробуй ще раз'),
});

/** Налаштування ручок — у педалей і підсилювачів; тюнер, борд і блок живлення ручок для звуку не мають. */
const hasPresets = (g) => ['pedals', 'amps'].includes(groupOf(g)) && !['board', 'psu', 'tunerpedal'].includes(g.cat);

/** Педалборд: схема прямо в картці; модуль схеми вантажиться лише тут. */
function boardBox(g) {
  if (g.cat !== 'board') return null;
  const host = h('div', { class: 'pb-host' });
  import('./board.js').then((m) => host.replaceChildren(m.boardPreview(g, boardApi(), () => openBoardTab(g.id))));
  return box(t('Схема'), host);
}

/** Залишок струн, медіаторів, кабелів: велика цифра, «мало» — і дії з кількістю тут же. */
function stockBox(g) {
  const low = isLow(g);
  return h('div', { class: `stock${low ? ' low' : ''}` },
    h('div', { class: 'stock-head' },
      h('span', { class: 'stock-num' }, fmt.num(g.qty), h('small', {}, unitLabel(g))),
      h('span', { class: 'stock-meta' },
        low ? h('b', { class: 'warn-text' }, t('мало — докупити')) : h('b', {}, t('у наявності')),
        num(g.low) ? h('span', {}, t('поріг «мало» — {n}', { n: fmt.num(g.low) })) : null)),
    h('div', { class: 'btn-row' },
      btn(t('−1 Використав'), () => useOne(g), 'primary'),
      btn(t('+ Купив'), () => buySheet(g)),
      btn(t('Кількість'), () => qtySheet(g))));
}

/** Гарантія: скільки лишилось, або що вже скінчилась. */
function warrantyText(g) {
  if (!g.warranty) return null;
  const days = Math.round((Date.parse(g.warranty) - Date.parse(today())) / 864e5);
  if (days < 0) return h('span', { class: 'muted' }, t('{date} · скінчилась', { date: fmt.date(g.warranty) }));
  return h('span', { class: days <= 30 ? 'warn-text' : '' }, `${fmt.date(g.warranty)} · ${t('ще')} ${fmt.num(days)} ${plural(days, [t('день'), t('дні'), t('днів')])}`);
}

/** Посилання відкривається в новій вкладці: застосунок сам нікуди не ходить. */
const openUrl = (url) => window.open(url, '_blank', 'noopener');

/** Серійник — тапом у буфер: для страховки, заяви чи сервісу вписують по одному символу. */
function copyText(text, done) {
  navigator.clipboard?.writeText(text).then(() => toast(done), () => toast(text));
}

function gearBody(g) {
  const photo = findPhoto(g.photoId);
  const specs = specTiles(g);
  const qty = isQty(g);
  const actions = [
    active(g) ? null : btn(t('Повернути в наявні'), () => setStatus(g, 'have', t('Повернуто в наявні')), 'primary'),
    btn([icon('spark'), t('Спитати ШІ')], () => askAbout(g), 'with-ico'),
  ];
  // Місце — лише коли задане: «без місця» в кожній картці — шум
  const where = active(g) && g.placeId ? [t('Де лежить'), pathOf(g.placeId), () => placeDetail(g.placeId)] : null;
  // Бренд і модель, що вже стоять у назві картки, — не повторювати
  const inTitle = (x) => x && norm(gearTitle(g)).includes(norm(x));
  const bought = [g.buyDate ? fmt.date(g.buyDate) : null, g.shop].filter(Boolean).join(' · ');
  return h('div', { class: 'gear-sheet' },
    h('p', { class: 'gear-kind' }, catOf(g.cat).name),
    // Фото й характеристики поруч на широкому екрані, одне під одним — на телефоні
    photo || specs ? h('div', { class: `gear-hero${photo && specs ? ' two' : ''}` },
      photo ? h('button', { type: 'button', class: 'photo-btn', 'aria-label': t('Фото на весь екран'), onclick: () => showPhoto(photo.id) }, h('img', { class: 'item-photo', src: photo.thumb, alt: '' })) : null,
      specs) : null,
    qty ? stockBox(g) : null,
    facts([
      where,
      [t('Бренд'), inTitle(g.brand) ? null : g.brand], [t('Модель'), inTitle(g.model) ? null : g.model],
      g.serial ? [t('Серійний номер'), h('span', { class: 'mono-text' }, g.serial), () => copyText(g.serial, t('Серійний номер скопійовано'))] : null,
      g.color ? [t('Колір'), g.color, () => searchFor(g.color)] : null,
      [t('Ціна'), num(g.price) ? (qty ? `${fmt.money(g.price)} ${t('за {u}', { u: unitLabel(g) })}` : fmt.money(g.price)) : null],
      [t('Зараз коштує'), nowText(g)],
      [t('Куплено'), bought || null],
      [t('Гарантія до'), warrantyText(g)],
      g.link ? [t('Сторінка товару'), h('span', { class: 'link-text' }, g.link.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]), () => openUrl(g.link)] : null,
      active(g) ? null : [t('Стан'), [t(STATUS[g.status]), g.statusDate ? fmt.date(g.statusDate) : null, g.status === 'sold' && num(g.soldPrice) ? fmt.money(g.soldPrice) : null].filter(Boolean).join(' · ')],
    ]),
    h('div', { class: 'btn-row' }, actions.filter(Boolean)),
    ...guitarBoxes(g),
    boardBox(g),
    ['multi', 'modeler'].includes(g.cat) ? firmwareBox(g, { save, logged, today }, box) : null,
    hasPresets(g) ? presetsBox(g, presetApi(), box) : null,
    ['multi', 'modeler'].includes(g.cat) ? modelsBox(g, box) : null,
    g.note ? box(t('Опис'), h('p', { class: 'pre note-text' }, g.note)) : null,
    g.specs ? fold('gear-specs', t('Характеристики з сайту'), h('p', { class: 'pre small' }, g.specs)) : null,
    fold('gear-history', g.history?.length ? `${t('Історія')} · ${fmt.num(g.history.length)}` : t('Історія'), historyList(g)));
}

/** Історія речі: новіші зверху; тап — правка запису, «+ Запис» — дописати своє (поміняв струни, віддав у сервіс). */
function historyList(g) {
  const list = (g.history ?? []).map((x, i) => ({ x, i })).sort((a, b) => collate(b.x.date, a.x.date) || b.i - a.i);
  return h('div', { class: 'history' },
    list.length ? h('div', { class: 'hist-list' }, list.map(({ x, i }) => h('button', {
      type: 'button', class: 'hist-item', onclick: () => historySheet(g, i),
    }, h('span', { class: 'hist-date' }, fmt.date(x.date)), h('span', { class: 'hist-text' }, x.text)))) : null,
    btn(t('+ Запис'), () => historySheet(g), 'quiet mini'));
}

/** Та сама модель ще раз (друга педаль, інший колір): копія без фото-зв’язку, історії, серійника й кольору. */
async function copyGear(g) {
  const { id, photoId, history, created, updated, status, statusDate, soldPrice, color, serial, buys, firstBuy, stringsDate, stringsSet, rig, loopHost, presets, sounds, ...rest } = g;
  gearForm(null, { preset: rest, file: await photoCopy(photoId) });
}

/** Фото для копії речі: повний файл, а якщо його на пристрої немає — мініатюра. Збережеться окремим фото. */
async function photoCopy(photoId) {
  const p = findPhoto(photoId);
  if (!p) return null;
  try {
    const blob = (await db.getBlob(p.id)) ?? dataUrlBlob(p.thumb);
    return blob ? new File([blob], 'copy', { type: blob.type || 'image/jpeg' }) : null;
  } catch {
    return null;
  }
}

/** data:image/jpeg;base64,… → Blob без fetch: CSP (connect-src) data: не пускає. */
function dataUrlBlob(url) {
  const m = /^data:([^;,]+);base64,(.*)$/.exec(url ?? '');
  if (!m) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: m[1] });
}

async function setStatus(g, status, text, date = today(), extra = {}) {
  await save({ gear: { put: [logged({ ...g, status, statusDate: status === 'have' ? null : date, soldPrice: status === 'sold' ? extra.soldPrice ?? null : null }, text, date)] } }, [g.id]);
}

/** Продав, подарував, зламалось, вкрали: річ лишається в історії й у підсумку «Гроші» (продаж — з ціною). */
function statusSheet(g) {
  let status = 'sold';
  const f = form([
    { name: 'soldPrice', label: t('За скільки продав, грн'), type: 'number', half: true },
    { name: 'date', label: t('Дата'), type: 'dmy', value: today(), required: true, half: true },
    { name: 'note', label: t('Примітка'), placeholder: t('кому, де') },
  ]);
  const priceField = f.inputs.soldPrice.closest('.field');
  const c = chips(Object.entries(STATUS).filter(([k]) => k !== 'have').map(([k, l]) => [k, t(l)]), status, (v) => { status = v; priceField.hidden = v !== 'sold'; });
  const close = sheet(t('Продав / списати'), h('div', {}, h('p', { class: 'muted small' }, gearTitle(g)), c, f.el), {
    actions: [btn(t('Скасувати'), () => close()), btn(t('Зберегти'), () => {
      if (invalidField(f)) return;
      const v = f.values();
      close();
      const price = status === 'sold' && num(v.soldPrice) ? ` · ${fmt.money(v.soldPrice)}` : '';
      setStatus(g, status, [t(STATUS[status]) + price, v.note].filter(Boolean).join(': '), v.date, { soldPrice: num(v.soldPrice) || null });
    }, 'primary')],
  });
}

/** «−1 Використав»: поставив комплект струн, з'їв батарейку — одразу, зі «Скасувати». */
async function useOne(g) {
  if (!(num(g.qty) > 0)) { toast(t('Уже 0 — нічого використовувати')); return; }
  await save({ gear: { put: [logged({ ...g, qty: num(g.qty) - 1 }, t('Використано 1 {u}', { u: unitLabel(g) }))] } }, [g.id]);
  setUndo(t('Використано 1'), () => save({ gear: { put: [{ ...findGear(g.id), qty: num(g.qty), history: g.history }] } }, [g.id]));
  toast(t('Використано 1 · лишилось {n}', { n: qtyText(findGear(g.id)) }), isLow(findGear(g.id)) ? { action: t('У «Хочу»'), onAction: () => wishFromGear(findGear(g.id)) } : {});
}

/** «+ Купив» ще таких самих: кількість росте, ціна й дата — останньої покупки, усе — в історію. */
function buySheet(g, { onSaved = null } = {}) {
  const f = form([
    { name: 'n', label: t('Скільки, {unit}', { unit: unitLabel(g) }), type: 'number', value: 1, required: true, half: true },
    { name: 'price', label: t('Ціна за одиницю, грн'), type: 'number', value: g.price, half: true },
    { name: 'date', label: t('Дата'), type: 'dmy', value: today(), required: true },
  ]);
  const close = sheet(t('+ Купив'), h('div', {}, h('p', { class: 'muted small' }, gearTitle(g)), f.el), {
    actions: [btn(t('Скасувати'), () => close()), btn(t('Зберегти'), async () => {
      if (invalidField(f)) return;
      const v = f.values();
      if (!(v.n > 0)) { fieldError(f.inputs.n, t('Більше нуля')); return; }
      close();
      const price = v.price ?? g.price ?? null;
      const rec = logged({
        ...g, status: 'have', statusDate: null, qty: num(g.qty) + v.n, price, buyDate: v.date,
        buys: [...(g.buys ?? []), { date: v.date, n: v.n, price }],
      }, t('Куплено {n} {unit}', { n: fmt.num(v.n), unit: unitLabel(g) }) + (price ? ` · ${fmt.money(price)}` : ''), v.date);
      await save({ gear: { put: [rec] } }, [g.id]);
      onSaved?.();
    }, 'primary')],
  });
}

function qtySheet(g) {
  const f = form([{ name: 'qty', label: t('Скільки зараз'), type: 'number', value: g.qty, required: true }, { name: 'note', label: t('Примітка') }]);
  const close = sheet(t('Кількість'), f.el, {
    actions: [btn(t('Скасувати'), () => close()), btn(t('Зберегти'), async () => {
      if (invalidField(f)) return;
      const v = f.values();
      if (v.qty < 0) { fieldError(f.inputs.qty, t('Не менше нуля')); return; }
      close();
      await save({ gear: { put: [logged({ ...g, qty: v.qty }, `${fmt.num(g.qty)} → ${fmt.num(v.qty)} ${t('шт')}${v.note ? ` · ${v.note}` : ''}`)] } }, [g.id]);
    }, 'primary')],
  });
}

function removeGear(g) {
  confirmSheet(t('Видалити «{name}»?', { name: gearTitle(g) }), t('Якщо річ продано чи вкрадено — краще «Продав / списати»: вона залишиться в історії й у підсумку. Видалення скасувати не можна.'), t('Видалити'), async () => {
    await save(joinChanges(g.photoId ? dropPhotos([g.photoId]) : {}, { gear: { del: [g.id] } }));
    toast(t('Видалено'));
  });
}

// ---------- місця ----------

// Розгорнуті місця — на пристрої, як розділи «Техніки»; за замовчуванням усе згорнуте
const placeOpenKey = (id) => `music-gear:open:place-${id}`;
const placeIsOpen = (id) => recall(placeOpenKey(id)) === '1';
const hasKids = (id) => state.places.some((x) => x.parentId === id);
const kidsOf = (id) => state.places.filter((p) => (p.parentId ?? null) === id).sort((a, b) => collate(a.name, b.name));
const itemsAt = (id) => state.gear.filter((g) => active(g) && placeOf(g) === id).sort(byGroup);

/** Заголовок місця: значок, назва, скільки речей усередині (з вкладеними) і кнопка картки — наклейка, NFC, змінити. */
function placeHead(p) {
  const head = sectionHead(p.icon || 'package', p.name, countIn(p.id), 0, null, sectionColor(p.color));
  head.dataset.place = p.id;
  head.append(Object.assign(h('button', {
    type: 'button', class: 'icon-btn sec-edit place-head-card', 'aria-label': t('Картка місця «{name}»', { name: p.name }),
    onclick: (e) => { e.preventDefault(); e.stopPropagation(); placeDetail(p.id); },
  }), { innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg>' }));
  return head;
}

/** Місце групою: розгорнули — вкладені місця (так само групами) і речі, що лежать саме тут. */
function placeFold(p, depth = 0) {
  const ids = subtree(p.id);
  const has = state.gear.filter((g) => active(g) && ids.has(placeOf(g))).map((g) => g.id);
  return fold(`place-${p.id}`, placeHead(p), () => {
    const kids = depth < 20 ? kidsOf(p.id) : [];
    const items = itemsAt(p.id);
    return h('div', { class: 'place-inner' },
      p.note ? h('p', { class: 'muted small place-note' }, p.note) : null,
      kids.length ? h('div', { class: 'gear-groups sub-groups' }, kids.map((k) => placeFold(k, depth + 1))) : null,
      items.length ? h('div', { class: 'rows' }, items.map((g) => gearRow(g, { here: true }))) : null,
      kids.length || items.length ? null : h('div', { class: 'place-empty' }, h('span', { class: 'muted small' }, t('Порожньо')),
        btn(t('+ Річ сюди'), () => gearForm(null, { preset: { placeId: p.id } }), 'quiet mini')));
  }, '', has);
}

/** Розгорнути чи згорнути всі місця, де щось є. */
function setPlacesOpen(ids, open) {
  ids.forEach((id) => remember(placeOpenKey(id), open ? '1' : ''));
  render();
}

function renderPlaces() {
  const loose = state.gear.filter((g) => active(g) && !placeOf(g));
  if (!state.places.length) {
    return h('div', {},
      empty(t('Ще немає місць'), t('Місця — це де лежить техніка: «Кімната → Шафа → Кейс», «Репбаза», «Педалборд». Вкладай одне в одне скільки завгодно.'),
        [btn(t('Додати'), () => placeForm(), 'primary add'), importBtn()]));
  }
  const full = state.places.filter((p) => hasKids(p.id) || countIn(p.id)).map((p) => p.id);
  const allOpen = full.length > 0 && full.every(placeIsOpen);
  return h('div', {},
    full.length > 1 ? h('div', { class: 'btn-row tree-tools' }, btn(allOpen ? t('Згорнути все') : t('Розгорнути все'), () => setPlacesOpen(full, !allOpen), 'quiet')) : null,
    h('div', { class: 'gear-groups' }, kidsOf(null).map((p) => placeFold(p)),
      loose.length ? fold('place-none', sectionHead('other', t('Без місця'), loose.length), () => h('div', { class: 'rows' }, loose.sort(byGroup).map((g) => gearRow(g, { here: true }))), '', loose.map((g) => g.id)) : null),
    h('div', { class: 'btn-row' }, btn(t('Друк наклейок'), () => labelsSheet(state.places))));
}

function placeForm(p = null, { parentId = null, onSaved = null } = {}) {
  const f = form([
    { name: 'name', label: t('Назва'), value: p?.name, required: true, placeholder: t('напр. Кейс педалборду') },
    { name: 'parentId', label: t('Усередині'), type: 'select', options: placeOptions(p ? subtree(p.id) : new Set()).map(([id, n]) => [id, id ? n : t('— верхній рівень —')]), value: p?.parentId ?? parentId ?? '' },
    { name: 'note', label: t('Нотатка'), type: 'textarea', rows: 2, value: p?.note },
  ]);
  // Значок і колір — як у розділів техніки; без вибору — коробка
  const d = { icon: p?.icon ?? 'package', color: p?.color ?? null };
  const noteField = f.inputs.note.closest('.field');
  const close = sheet(p ? t('Змінити місце') : t('Нове місце'), h('div', {}, f.el, sectionLook(d), h('div', { class: 'form' }, noteField)), {
    actions: [btn(t('Скасувати'), () => close()), btn(t('Зберегти'), async () => {
      if (invalidField(f)) return;
      const v = f.values();
      const rec = { ...(p ?? { id: db.uid(), created: Date.now() }), ...v, parentId: v.parentId || null, icon: d.icon, color: d.color || null };
      close();
      // Нове вкладене місце має бути видно одразу — розгортаємо гілку з ним
      for (let x = findPlace(rec.parentId), i = 0; x && i < 20; x = findPlace(x.parentId), i += 1) remember(placeOpenKey(x.id), '1');
      await save({ places: { put: [rec] } }, [rec.id]);
      onSaved?.(rec);
    }, 'primary')],
  });
}

function placeDetail(id) {
  const build = () => { const p = findPlace(id); return p ? placeBody(p) : null; };
  sheet(() => findPlace(id)?.name, build(), {
    live: build,
    full: true,
    tools: [toolBtn('qr', t('Наклейка'), () => printLabels([findPlace(id)])),
      nfc.supported() ? toolBtn('nfc', t('NFC-мітка'), () => nfcWriteSheet(placeUrl(findPlace(id)), findPlace(id).name)) : null,
      toolBtn('edit', t('Змінити'), () => placeForm(findPlace(id))),
      toolBtn('delete', t('Видалити'), () => removePlace(findPlace(id)), 'danger')],
  });
}

function placeBody(p) {
  const kids = state.places.filter((x) => x.parentId === p.id).sort((a, b) => collate(a.name, b.name));
  const items = state.gear.filter((g) => active(g) && placeOf(g) === p.id).sort(byGroup);
  return h('div', {},
    facts([p.parentId ? [t('Усередині'), pathOf(p.parentId), () => placeDetail(p.parentId)] : null, [t('Нотатка'), p.note ? h('span', { class: 'pre' }, p.note) : null]]),
    h('div', { class: 'btn-row' },
      btn(t('+ Річ сюди'), () => gearForm(null, { preset: { placeId: p.id } }), 'primary'),
      btn(t('+ Вкладене місце'), () => placeForm(null, { parentId: p.id }))),
    kids.length ? box(t('Усередині'), h('div', { class: 'rows' }, kids.map((k) => row(k.name, k.note || null, fmt.num(countIn(k.id)), () => placeDetail(k.id))))) : null,
    items.length ? box(`${t('Речі')} · ${items.length}`, h('div', { class: 'rows' }, items.map((g) => gearRow(g, { here: true }))))
      : kids.length ? null : h('p', { class: 'muted' }, t('Тут поки порожньо. «+ Річ сюди» — додавати одну за одною, місце підставиться саме.')));
}

/** Видалити місце: вкладені місця й речі переїжджають на рівень вище. */
function removePlace(p) {
  const kids = state.places.filter((x) => x.parentId === p.id);
  const items = state.gear.filter((g) => g.placeId === p.id);
  const up = p.parentId ? pathOf(p.parentId) : t('верхній рівень');
  confirmSheet(t('Видалити «{name}»?', { name: p.name }),
    kids.length || items.length ? t('Усе, що всередині (місць: {k}, речей: {n}), переїде в «{up}».', { k: kids.length, n: items.length, up }) : t('Місце порожнє.'),
    t('Видалити'), async () => {
      await save({
        places: { del: [p.id], put: kids.map((x) => ({ ...x, parentId: p.parentId ?? null })) },
        gear: { put: items.map((g) => logged({ ...g, placeId: p.parentId ?? null }, t('Місце «{name}» видалено', { name: p.name }))) },
      });
      toast(t('Видалено'));
    });
}

// ---------- NFC-мітки ----------

/** Картка речі чи місця з мітки або посилання; запис могли видалити — тоді підказка. */
function openTagged(kind, id) {
  if (kind === 'item') {
    if (findGear(id)) gearDetail(id); else toast(t('Річ з мітки не знайдено — можливо, її видалено'));
  } else if (findPlace(id)) placeDetail(id); else toast(t('Місце з наклейки не знайдено'));
}

/** Дотик мітки, поки застосунок відкритий: посилання «Мого сетапу» — одразу картка. */
function onNfcTag(urls) {
  for (const u of urls) {
    const m = /#(item|place)=([^&]+)$/.exec(u);
    if (m) { openTagged(m[1], decodeURIComponent(m[2])); return; }
  }
  toast(urls.length ? t('Мітка не з «Мого сетапу»') : t('Мітка порожня. Запиши її з картки речі: значок NFC угорі'));
}

/** Значок NFC натискали в цій сесії — після згортання читання відновлюється саме. */
let nfcWanted = false;

/** Слухати мітки; з кнопки — ще й підказати, що робити, і показати, чому не вийшло. */
async function nfcStart(fromButton = false) {
  try {
    await nfc.listen(onNfcTag);
    nfcWanted = true;
    document.querySelectorAll('.nfc-btn').forEach((b) => b.classList.add('on'));
    if (fromButton) toast(t('Піднеси телефон до мітки'));
  } catch (err) {
    nfcWanted = false;
    document.querySelectorAll('.nfc-btn').forEach((b) => b.classList.remove('on'));
    if (fromButton) toast(err.name === 'NotAllowedError' ? t('Дозволь NFC для цього сайту в налаштуваннях Chrome') : t('NFC недоступний: увімкни його в налаштуваннях телефона'));
  }
}

/** Записати на мітку посилання: торкання мітки відкриватиме цю річ чи місце. */
function nfcWriteSheet(url, name) {
  const ctrl = new AbortController();
  const close = sheet(t('NFC-мітка'), h('div', { class: 'nfc-write' },
    h('div', { class: 'nfc-wave', 'aria-hidden': 'true' }, icon('nfc')),
    h('p', {}, t('Приклади мітку до задньої кришки телефона й потримай секунду.')),
    h('p', { class: 'muted small' }, t('На мітку запишеться посилання на «{name}». Далі досить торкнутися її телефоном — відкриється ця картка, навіть коли застосунок закритий. Те, що було на мітці, буде замінено.', { name }))), {
    actions: [btn(t('Скасувати'), () => close())],
    onClose: () => ctrl.abort(),
  });
  nfc.writeUrl(url, ctrl.signal).then(() => {
    close();
    toast(t('Мітку записано: {name}', { name }));
  }).catch((err) => {
    if (err.name === 'AbortError') return;
    close();
    toast(err.name === 'NotAllowedError' ? t('Дозволь NFC для цього сайту в налаштуваннях Chrome')
      : err.name === 'NotSupportedError' ? t('Ця мітка не підходить для запису') : t('Не вдалося записати мітку: {e}', { e: err.message }));
  });
}

// ---------- наклейки з QR ----------

/** Адреса місця для QR: камера телефона відкриє застосунок одразу на цьому місці. */
const placeUrl = (p) => `${location.origin}${location.pathname}#place=${encodeURIComponent(p.id)}`;
/** Адреса речі — для NFC-мітки: телефон відкриє застосунок одразу на картці. */
const itemUrl = (g) => `${location.origin}${location.pathname}#item=${encodeURIComponent(g.id)}`;

function labelsSheet(list) {
  const sorted = [...list].sort((a, b) => collate(pathOf(a.id), pathOf(b.id)));
  const picked = new Set();
  const pick = h('div', { class: 'chips check' }, sorted.map((p) => h('button', {
    type: 'button', onclick: (e) => { if (!picked.delete(p.id)) picked.add(p.id); e.currentTarget.classList.toggle('on', picked.has(p.id)); },
  }, pathOf(p.id))));
  const close = sheet(t('Друк наклейок'), h('div', {},
    h('p', { class: 'muted small' }, t('Наклейка — на ящик чи тубус. QR камерою телефона відкриває місце: видно все, що всередині.')), pick), {
    actions: [btn(t('Скасувати'), () => close()), btn(t('Друкувати'), async () => {
      const list2 = sorted.filter((p) => picked.has(p.id));
      if (!list2.length) { toast(t('Познач хоча б одне місце')); return; }
      close();
      await printLabels(list2);
    }, 'primary')],
  });
}

async function printLabels(places) {
  const { default: qrcode } = await import('./vendor/qrcode.js');
  const qr = (text) => {
    const q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    const el = h('span', { class: 'label-qr' });
    el.innerHTML = q.createSvgTag({ cellSize: 1, margin: 2, scalable: true });
    return el;
  };
  const sheetEl = h('div', { id: 'labels' }, places.map((p) => h('div', { class: 'label' },
    h('span', { class: 'label-text' }, h('b', {}, p.name), p.parentId ? h('span', {}, pathOf(p.parentId)) : null),
    qr(placeUrl(p)))));
  document.getElementById('labels')?.remove();
  document.body.append(sheetEl);
  document.body.classList.add('printing');
  const done = () => { sheetEl.remove(); document.body.classList.remove('printing'); };
  window.addEventListener('afterprint', done, { once: true });
  window.print();
}

// ---------- хочу купити ----------

function wishRow(w) {
  return h('div', { class: 'row slot', dataset: { id: w.id } },
    h('button', { type: 'button', class: 'row-main', onclick: () => wishForm(w) },
      h('span', { class: 'row-title' }, w.name),
      h('span', { class: 'muted small' }, [w.price ? fmt.money(w.price) : null, w.note].filter(Boolean).join(' · '))),
    btn(t('Купив'), () => (findGear(w.gearId) ? buySheet(findGear(w.gearId), { onSaved: () => save({ wishes: { del: [w.id] } }) }) : gearForm(null, {
      preset: { name: w.name, price: w.price, buyDate: today(), link: w.link, note: w.note },
      onSaved: () => save({ wishes: { del: [w.id] } }),
    })), 'quiet'));
}

function wishForm(w = null) {
  const f = form([
    { name: 'name', label: t('Що'), value: w?.name, required: true, placeholder: t('напр. Strymon BigSky') },
    { name: 'link', label: t('Посилання'), value: w?.link, placeholder: 'https://' },
    { name: 'price', label: t('Орієнтовна ціна, грн'), type: 'number', value: w?.price },
    { name: 'note', label: t('Нотатка'), type: 'textarea', rows: 2, value: w?.note, placeholder: t('навіщо, з чим порівнюю') },
  ]);
  const close = sheet(w ? t('Хочу купити') : t('Нове бажання'), f.el, {
    tools: w ? [toolBtn('delete', t('Видалити'), () => confirmSheet(t('Видалити «{name}»?', { name: w.name }), '', t('Видалити'), async () => {
      close();
      await save({ wishes: { del: [w.id] } });
    }), 'danger')] : [],
    actions: [btn(t('Скасувати'), () => close()), btn(t('Зберегти'), async () => {
      if (invalidField(f)) return;
      const rec = { ...(w ?? { id: db.uid(), created: Date.now() }), ...f.values() };
      close();
      await save({ wishes: { put: [rec] } }, [rec.id]);
    }, 'primary')],
  });
}

/** Струни, що закінчуються, — у «Хочу» з останньою ціною. */
function wishFromGear(g) {
  if (!g || state.wishes.some((w) => w.gearId === g.id)) return;
  save({ wishes: { put: [{ id: db.uid(), created: Date.now(), gearId: g.id, price: g.price ?? null, name: [gearTitle(g), specLine(g)].filter(Boolean).join(' · ') }] } });
  toast(t('Додано в «Хочу купити»'));
}

function wishBox() {
  const list = [...state.wishes].sort((a, b) => collate(a.name, b.name));
  const sum = list.reduce((s, w) => s + num(w.price), 0);
  return box([t('Хочу купити'), list.length || null, sum ? fmt.money(sum) : null].filter(Boolean).join(' · '),
    h('div', {}, list.length ? h('div', { class: 'rows' }, list.map(wishRow))
      : h('p', { class: 'muted small' }, t('Що придивилися: назва, посилання, ціна. «Купив» — одразу в техніку.')),
    h('div', { class: 'btn-row' }, btn(t('+ Бажання'), () => wishForm()))));
}

/** Докупити: струни, медіатори, батарейки, яких лишилось не більше порога «мало». */
function restockBox() {
  const list = state.gear.filter(isLow).sort(byGroup);
  if (!list.length) return null;
  const restockRow = (g) => {
    const wished = state.wishes.some((w) => w.gearId === g.id);
    return h('div', { class: 'row slot low', dataset: { id: g.id } },
      h('button', { type: 'button', class: 'row-main', onclick: () => gearDetail(g.id) },
        h('span', { class: 'row-title' }, gearTitle(g)),
        h('span', { class: 'muted small' }, [specLine(g), t('лишилось {n}', { n: qtyText(g) })].filter(Boolean).join(' · '))),
      wished ? h('span', { class: 'wish-mark', title: t('у «Хочу»'), 'aria-label': t('у «Хочу»') }, '✓')
        : h('button', { type: 'button', class: 'icon-btn wish-add', 'aria-label': t('У «Хочу»: {name}', { name: gearTitle(g) }), title: t('У «Хочу»'), onclick: () => wishFromGear(g) }, '＋'));
  };
  return box(`${t('Докупити')} · ${list.length}`, h('div', {}, h('div', { class: 'rows' }, list.map(restockRow)),
    h('p', { class: 'muted small restock-hint' }, t('«＋» праворуч — додати в «Хочу купити», ✓ — уже там.'))));
}

// ---------- гроші ----------

/** Смужка частки: ширина від найбільшого значення в списку. */
const shareBar = (part, max, color = null) => h('span', { class: 'share-bar', style: `--w:${max ? Math.max(2, Math.round((part / max) * 100)) : 0}%${color ? `;--c:${color}` : ''}` });

/** Скільки коштує сетап: зараз по розділах, витрачено й продано за весь час, по роках, найдорожче. */
function moneyBox() {
  const have = state.gear.filter(active);
  const total = have.reduce((s, g) => s + worth(g), 0);
  const bySec = sections().map((sec) => {
    const its = have.filter((g) => groupOf(g) === sec.key);
    return { sec, n: its.length, sum: its.reduce((s, g) => s + worth(g), 0) };
  }).filter((x) => x.sum > 0).sort((a, b) => b.sum - a.sum);
  const spent = purchases().reduce((s, x) => s + x.amount, 0);
  const sold = state.gear.filter((g) => g.status === 'sold').reduce((s, g) => s + num(g.soldPrice), 0);
  const years = new Map();
  for (const x of purchases()) years.set(x.date.slice(0, 4), (years.get(x.date.slice(0, 4)) ?? 0) + x.amount);
  const yearList = [...years].sort((a, b) => collate(b[0], a[0]));
  const maxYear = Math.max(0, ...years.values());
  const top = [...have].filter((g) => worth(g) > 0).sort((a, b) => worth(b) - worth(a)).slice(0, 5);
  const noPrice = have.filter((g) => !num(g.price)).length;
  const valued = have.filter((g) => num(g.nowUsd) > 0);
  const nowSum = valued.reduce((s, g) => s + num(g.nowUsd), 0);
  if (!have.length && !spent) return null;
  // Цін покупки ще немає — головна цифра: скільки сетап коштує зараз; нульові плитки не показуємо
  const byNow = !total && nowSum > 0;
  return h('div', { class: 'money' },
    h('div', { class: 'hero accent money-hero' },
      h('div', { class: 'hero-label' }, t('Вартість сетапу')),
      h('div', { class: 'hero-value' }, byNow ? `≈ ${usd(nowSum)}` : fmt.money(total)),
      h('div', { class: 'hero-sub' }, byNow ? t('{items} — скільки коштує зараз, вживане', { items: itemsText(valued.length) })
        : t('{items} за ціною покупки', { items: itemsText(have.length) }))),
    spent || sold || (nowSum && !byNow) ? h('div', { class: 'money-tiles' },
      spent || sold ? h('div', { class: 'spec-tile' }, h('small', {}, t('Витрачено')), h('b', {}, fmt.money(spent)), h('span', {}, t('усі покупки'))) : null,
      spent || sold ? h('div', { class: 'spec-tile' }, h('small', {}, t('Продано на')), h('b', {}, fmt.money(sold)), h('span', {}, sold ? t('повернулось {p} %', { p: spent ? Math.round((sold / spent) * 100) : 0 }) : t('ще нічого'))) : null,
      nowSum && !byNow ? h('div', { class: 'spec-tile' }, h('small', {}, t('Зараз коштує')), h('b', {}, `≈ ${usd(nowSum)}`), h('span', {}, t('вживане на ринку · {items}', { items: itemsText(valued.length) }))) : null) : null,
    bySec.length ? box(t('По розділах'), h('div', { class: 'share-rows' }, bySec.map(({ sec, n, sum }) => h('div', { class: 'share-row' },
      secIco(sec.icon, sectionColor(sec.color)), h('span', { class: 'share-name' }, sec.name, h('small', {}, ` · ${fmt.num(n)}`)),
      h('b', {}, fmt.money(sum)), shareBar(sum, bySec[0].sum, sectionColor(sec.color)))))) : null,
    yearList.length > 1 ? box(t('Покупки по роках'), h('div', { class: 'share-rows' }, yearList.map(([y, sum]) => h('div', { class: 'share-row' },
      h('span', { class: 'share-name' }, y), h('b', {}, fmt.money(sum)), shareBar(sum, maxYear))))) : null,
    top.length ? box(t('Найдорожче'), h('div', { class: 'rows' }, top.map((g) => row(gearTitle(g), catOf(g.cat).name, fmt.money(worth(g)), () => gearDetail(g.id), { thumb: gearThumb(g) })))) : null,
    noPrice ? h('p', { class: 'muted small' }, byNow
      ? t('Скільки заплатив — не вписано ({n}). Ціну покупки вписують у картці речі → «Змінити» → «Покупка».', { n: fmt.num(noPrice) })
      : t('Без ціни: {n} — їх немає в сумі. Ціну вписують у картці речі → «Змінити» → «Покупка».', { n: fmt.num(noPrice) })) : null);
}

// ---------- свої категорії ----------

function catsRow() {
  const own = prefs().cats ?? [];
  const f = form([
    { name: 'name', label: t('Назва'), required: true, half: true, placeholder: t('напр. Мандоліна') },
    { name: 'group', label: t('Розділ'), type: 'select', half: true, options: sections().map((x) => [x.key, x.name]), value: 'other' },
  ]);
  const drop = (c) => {
    if (state.gear.some((g) => g.cat === c.id)) { toast(t('Цим видом користуються речі — спершу зміни їм вид')); return; }
    save({ prefs: { put: [{ ...prefs(), cats: own.filter((x) => x.id !== c.id) }] } });
  };
  return setRow('cats', 'filter', t('Свої види'), own.length ? fmt.num(own.length) : '', [
    h('p', { class: 'muted small' }, t('Вбудовані види можна перейменувати в картці розділу (олівець у «Техніці»); свої додаються в обраний розділ. Струни, медіатори й кабелі рахуються кількістю.')),
    own.length ? h('div', { class: 'rows' }, own.map((c) => h('div', { class: 'row slot' },
      h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, c.name), h('span', { class: 'muted small' }, groupLabel(c.group))),
      btn(t('Видалити'), () => drop(c), 'quiet')))) : null,
    f.el,
    h('div', { class: 'btn-row' }, btn(t('Додати'), () => {
      if (invalidField(f)) return;
      const v = f.values();
      save({ prefs: { put: [{ ...prefs(), cats: [...own, { id: `c-${db.uid()}`, name: v.name, group: v.group }] }] } });
    }, 'primary'))]);
}

// ---------- налаштування: копія, імпорт, демо ----------

function download(name, content) {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type: 'application/json' }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Файл — через «Поділитися» (на телефоні: Telegram, Диск…), де не вміє — завантаженням; false — скасували. */
async function offerFile(name, content, type, share = true) {
  if (share) {
    const file = new File([content], name, { type });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    }
  }
  download(name, new Blob([content], { type }));
  return true;
}

const BACKUP_KEY = 'music-gear:backup-at';
const BACKUP_EVERY = 30;

async function exportData(share) {
  const payload = JSON.stringify({ app: 'music-gear', format: 1, exportedAt: new Date().toISOString(), data: state }, null, 1);
  if (await offerFile(`music-gear-${today()}.json`, payload, 'application/json', share)) remember(BACKUP_KEY, today());
}

/** Без Google Диска раз на місяць: дані лише на пристрої — нагадати зберегти копію. */
function backupReminder() {
  const own = db.DATA_STORES.reduce((n, s) => n + state[s].filter((x) => !/^(demo|st)-/.test(String(x.id))).length, 0);
  const last = [recall(BACKUP_KEY), recall('music-gear:backup-reminded')].filter(Boolean).sort().pop();
  if (sync.enabled() || own < 10 || (last && addDays(last, BACKUP_EVERY) > today())) return;
  remember('music-gear:backup-reminded', today());
  toast(t('Дані лише на цьому пристрої — збережи копію'), { action: t('Зберегти'), onAction: () => exportData(true), reminder: true });
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let parsed;
    try { parsed = JSON.parse(reader.result); } catch { toast(t('Файл не схожий на JSON')); return; }
    importParsed(parsed);
  };
  reader.readAsText(file);
}

function importBtn() {
  const input = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: (e) => { if (e.target.files[0]) importData(e.target.files[0]); } });
  return btn(t('Імпорт'), () => input.click());
}

function importChanges(data) {
  const validId = (id) => (typeof id === 'string' && id !== '') || Number.isFinite(id);
  return Object.fromEntries(db.STORES.map((s) => [s, { put: (data[s] ?? []).filter((x) => x && validId(x.id)) }]));
}

const isEmpty = () => !db.DATA_STORES.some((s) => state[s]?.length);

function importParsed(parsed) {
  const data = parsed?.data;
  if (parsed?.app !== 'music-gear' || !data || !db.STORES.every((s) => !data[s] || Array.isArray(data[s]))) {
    toast(t('Це не файл «Мого сетапу»'));
    return;
  }
  const count = db.DATA_STORES.reduce((s, k) => s + (data[k]?.length ?? 0), 0);
  const changes = importChanges(data);
  const merge = async () => { await db.mergeImport(changes); await refresh(); toast(t('Імпортовано')); };
  // база порожня — об'єднувати нічого: без шторки
  if (isEmpty()) { merge(); return; }
  const close = sheet(t('Імпорт'), h('div', {},
    h('p', {}, t('У файлі записів: {n}.', { n: count })),
    h('p', { class: 'muted small' }, t('«Об’єднати» — додасть нові записи й оновить ті, що у файлі новіші. «Замінити все» — спершу видалить поточні дані.')),
    sync.enabled() ? h('p', { class: 'muted small' }, t('Увімкнено синхронізацію: «Замінити все» замінить дані й на Google Диску, і на інших пристроях.')) : null), {
    actions: [
      btn(t('Скасувати'), () => close()),
      btn(t('Об’єднати'), () => { close(); merge(); }),
      btn(t('Замінити все'), () => {
        close();
        confirmSheet(t('Замінити всі дані?'), t('Поточні дані буде видалено. Спершу зроби експорт, якщо вони потрібні.'), t('Замінити'), async () => {
          sync.markRestore(await db.replaceAll(changes));
          await refresh();
          toast(t('Дані замінено'));
        });
      }, 'danger'),
    ],
  });
}

// ---------- синхронізація ----------

function syncTime(ms) {
  if (!ms) return t('ще не було');
  const d = new Date(ms);
  return d.toDateString() === new Date().toDateString()
    ? t('сьогодні о {time}', { time: fmt.time(ms) })
    : `${fmt.date(new Date(ms - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10))} ${fmt.time(ms)}`;
}

function connectGoogle() {
  // Бот уміє постійний вхід, але його ще не було — одразу туди, а не в годинний
  if (sync.status.stay === false) { sync.stayLogin().catch((err) => toast(t('Не вдалося почати вхід: {x}', { x: err.message }))); return; }
  sync.connect().then(() => toast(t('Google Диск підключено'))).catch((err) => toast(err.message));
}

function syncBody() {
  const s = sync.status;
  const panel = h('div', { class: 'set-sub' });
  if (!sync.configured()) {
    panel.append(h('p', { class: 'muted small' }, t('Не налаштовано: у js/config.js не вказано Google Client ID.')));
  } else if (!sync.enabled()) {
    panel.append(
      h('p', { class: 'muted small' }, t('Дані зберігатимуться у файлі music-gear.json на твоєму Google Диску й збігатимуться на телефоні та комп’ютері. Застосунок бачить лише свої файли.')),
      h('div', { class: 'btn-row' }, btn(t('Підключити Google Диск'), connectGoogle, 'primary')));
  } else {
    panel.append(
      kv([[t('Акаунт'), s.email ?? '—'], [t('Остання'), syncTime(s.lastSync)], [t('Вхід'), s.stay ? t('Постійний') : null], [t('Статус'), s.message || null]]),
      ...(s.stay === false ? [h('p', { class: 'muted small' }, t('Увійди ще раз — і Google більше не питатиме щогодини, ні тут, ні на інших твоїх пристроях.'))] : []),
      h('div', { class: 'btn-row' },
        s.stay === false ? btn(t('Увійти назавжди'), connectGoogle, 'primary') : s.state === 'auth' ? btn(t('Увійти в Google'), connectGoogle, 'primary') : btn(t('Синхронізувати'), () => sync.syncNow(), 'primary'),
        btn(t('Вимкнути'), () => confirmSheet(t('Вимкнути синхронізацію?'), t('Дані залишаться і на пристрої, і на Google Диску, просто перестануть обмінюватися.'), t('Вимкнути'), () => sync.disconnect()))));
  }
  return panel;
}

const CHIP = {
  idle: () => `☁ ✓ ${fmt.time(sync.status.lastSync)}`,
  syncing: () => '☁ ',
  offline: () => t('☁ офлайн'),
  auth: () => t('☁ увійти'),
  error: () => t('☁ помилка'),
};

function renderSyncChip(s) {
  const chip = $('sync-chip');
  chip.hidden = !CHIP[s.state];
  if (CHIP[s.state]) {
    chip.textContent = CHIP[s.state]();
    if (s.state === 'syncing') chip.append(h('span', { class: 'sync-dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')));
    chip.className = `sync-chip ${s.state}`;
    chip.title = s.message || t('Синхронізація з Google Диском');
  }
  if (tab === 'settings') render();
}

function onSyncChip() {
  const { state: st, message } = sync.status;
  if (st === 'auth') connectGoogle();
  else if (st === 'offline') toast(t('Немає інтернету — синхронізація відбудеться, коли з’явиться зв’язок'));
  else if (st === 'error') { toast(message || t('Помилка синхронізації')); sync.syncNow(); } else sync.syncNow();
}

// ---------- тема й мова ----------

// Тема: auto — як у системі. Першу розстановку до малювання робить скрипт в index.html.
const THEMES = [['auto', 'Авто'], ['dark', 'Толекс'], ['light', 'Крем'], ['tube', 'Лампа'], ['night', 'Сцена']];
const lightScheme = matchMedia('(prefers-color-scheme: light)');

function themePref() {
  const v = recall('music-gear:theme');
  return THEMES.some(([k]) => k === v) ? v : 'auto';
}

/** Яскравість червоного в нічній темі, 20–100 %. */
function nightLevel() {
  const v = Number(recall('music-gear:night-level'));
  return v >= 20 && v <= 100 ? v : 80;
}

// Фон під картками: темний набір — для «Толексу» й «Лампи» (спільний вибір), світлий — для «Крему», на «Сцені» фону немає
const BACKDROPS = {
  dark: [['tolex', 'Толекс'], ['grille', 'Сітка динаміка'], ['plain', 'Без малюнка']],
  light: [['l-tolex', 'Толекс'], ['l-grille', 'Сітка динаміка'], ['l-plain', 'Без малюнка']],
};
const bgFamily = (theme) => (theme === 'light' ? 'light' : theme === 'dark' || theme === 'tube' ? 'dark' : null);
const BG_KEY = { dark: 'music-gear:bg', light: 'music-gear:bg-light' };

function backdropPref(fam) {
  const list = BACKDROPS[fam];
  if (!list) return null;
  const v = recall(BG_KEY[fam]);
  return list.some(([k]) => k === v) ? v : list[0][0];
}

function applyTheme() {
  const pref = themePref();
  const theme = pref === 'auto' ? (lightScheme.matches ? 'light' : 'dark') : pref;
  document.documentElement.dataset.theme = theme;
  const bg = backdropPref(bgFamily(theme));
  if (bg && !bg.endsWith('plain')) document.documentElement.dataset.bg = bg; else delete document.documentElement.dataset.bg;
  const k = nightLevel() / 100;
  document.querySelector('#night-red feColorMatrix')?.setAttribute('values',
    `${(0.5 * k).toFixed(3)} ${(0.6 * k).toFixed(3)} ${(0.1 * k).toFixed(3)} 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0`);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#141210');
}

lightScheme.addEventListener('change', applyTheme);

// ---------- що нового ----------

const SEEN_KEY = 'music-gear:seen-version';
const allChanges = () => import('./changelog.js').then((m) => m.CHANGES);
const verParts = (v) => String(v).split('.').map(Number);

/** a новіша за b (версії виду 0.1.0). */
function newer(a, b) {
  const [x, y] = [verParts(a), verParts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return false;
}

function changesSheet(list) {
  const close = sheet(t('Що нового'), h('div', {}, list.map((c) => box(`${c.v} · ${fmt.date(c.date)}`,
    h('ul', { class: 'changes' }, (c[lang()] ?? c.uk).map((x) => h('li', {}, x)))))),
  { actions: [btn(t('Зрозуміло'), () => close(), 'primary')] });
}

function showNews() {
  const seen = recall(SEEN_KEY);
  remember(SEEN_KEY, self.APP_VERSION);
  if (!seen || !newer(self.APP_VERSION, seen)) return;
  allChanges().then((all) => {
    const list = all.filter((c) => newer(c.v, seen));
    if (list.length) changesSheet(list);
  }).catch(() => {});
}

async function checkUpdate() {
  if (!('serviceWorker' in navigator)) { toast(t('Оновлення працюють лише через https')); return; }
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) { toast(t('Застосунок ще не встановлено як офлайн-копію')); return; }
  if (!navigator.onLine) { toast(t('Немає зв’язку із сервером')); return; }
  toast(t('Перевіряю оновлення…'));
  try {
    const res = await fetch('./version.js', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(String(res.status));
    await reg.update();
  } catch {
    toast(t('Немає зв’язку із сервером'));
    return;
  }
  if (reg.installing || reg.waiting) toast(t('Є нова версія — натисни «Оновити» вгорі'));
  else toast(t('У тебе найновіша версія'));
}

// ---------- налаштування ----------

const SET_OPEN_KEY = 'music-gear:set-open';

function settingsGroup(title, items) {
  const list = items.filter(Boolean);
  return list.length ? h('fieldset', { class: 'box settings-group' }, h('legend', {}, title), list) : null;
}

/** «Місця» — не в нижньому меню: сюди ведуть цей рядок і кнопка під списком техніки. */
function placesRow() {
  const n = state.places.length;
  return h('div', { class: 'set-row' }, h('button', { type: 'button', class: 'set-head', onclick: () => goTab('#places') },
    toolIcon('pin'), h('span', { class: 'set-title' }, t('Місця зберігання')),
    h('span', { class: 'set-val' }, n ? fmt.num(n) : ''), h('span', { class: 'set-chev', 'aria-hidden': 'true' }, '›')));
}

/** Рядок налаштувань: іконка, назва й поточне значення; тап розгортає керування. Відкритий — один. */
function setRow(key, ico, title, value, body, { tone = '', danger = false } = {}) {
  const open = recall(SET_OPEN_KEY) === key;
  const el = h('div', { class: `set-row${open ? ' open' : ''}${danger ? ' danger' : ''}`, dataset: { key } });
  const head = h('button', {
    type: 'button', class: 'set-head', 'aria-expanded': String(open), onclick: () => {
      const opening = !el.classList.contains('open');
      document.querySelectorAll('.set-row.open').forEach((r) => setOpen(r, false));
      setOpen(el, opening);
      remember(SET_OPEN_KEY, opening ? key : '');
    },
  }, toolIcon(ico), h('span', { class: 'set-title' }, title),
  h('span', { class: `set-val${tone ? ` ${tone}` : ''}` }, value), h('span', { class: 'set-chev', 'aria-hidden': 'true' }, '›'));
  el.append(head, h('div', { class: 'set-body', inert: !open }, h('div', { class: 'set-inner' }, h('div', { class: 'set-pane' }, body))));
  return el;
}

function setOpen(el, open) {
  el.classList.toggle('open', open);
  el.querySelector('.set-head').setAttribute('aria-expanded', String(open));
  el.querySelector('.set-body').inert = !open;
}

function shortWhen(ms) {
  const d = new Date(ms);
  return d.toDateString() === new Date().toDateString() ? fmt.time(ms)
    : fmt.date(new Date(ms - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10));
}

function syncRow() {
  const s = sync.status;
  const on = sync.configured() && sync.enabled();
  const bad = on && (s.state === 'auth' || s.state === 'error');
  const value = !sync.configured() ? t('Не налаштовано') : !on ? t('Вимкнено')
    : s.state === 'auth' ? t('Увійти') : s.state === 'error' ? t('Похибка') : s.state === 'offline' ? t('Офлайн')
      : s.lastSync ? shortWhen(s.lastSync) : t('Ще не було');
  return setRow('sync', 'cloud', t('Google Диск'), value, syncBody(), { tone: bad ? 'bad' : on ? 'ok' : '' });
}

function backupRow() {
  const fileInput = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: (e) => { if (e.target.files[0]) importData(e.target.files[0]); e.target.value = ''; } });
  const last = recall(BACKUP_KEY);
  return setRow('backup', 'save', t('Резервна копія'), last ? fmt.date(last) : t('Ще не було'), [
    h('p', { class: 'muted small' }, sync.enabled()
      ? t('Основна копія — на Google Диску. Файл нижче — додатковий знімок про всяк випадок.')
      : t('Без синхронізації дані зберігаються лише на цьому пристрої. Час від часу зберігай копію — наприклад, «Поділитися» → Google Диск або Telegram «Збережене».')),
    h('p', { class: 'muted small' }, t('У файл копії потрапляють лише мініатюри фото. «Імпорт» приймає й стартовий набір (starter.json).')),
    h('div', { class: 'btn-row' },
      btn(t('Поділитися копією'), () => exportData(true), 'primary'),
      btn(t('Завантажити файл'), () => exportData(false)),
      btn(t('Імпорт'), () => fileInput.click())),
    fileInput]);
}

// ---------- експорт у Марнотрат ----------

const round2 = (n) => Math.round(num(n) * 100) / 100;

/**
 * Покупки: перша (з картки) і кожна «+ Купив» — { id, date, amount, n, g }. id сталі, тож повторний імпорт у Марнотрат не дублює.
 * Речі, заведені до 0.5.0, без firstBuy: ціна × кількість на дату покупки з картки, якщо докупівель ще не було.
 */
function purchases() {
  return state.gear.flatMap((g) => {
    const first = g.firstBuy ?? (!g.buys?.length && g.price && g.buyDate ? { date: g.buyDate, n: isQty(g) ? Math.max(1, num(g.qty)) : 1, price: g.price } : null);
    return [
      ...(first ? [{ id: `${g.id}-0`, date: first.date, n: first.n, amount: round2(num(first.n) * num(first.price)), g }] : []),
      ...(g.buys ?? []).map((b, i) => ({ id: `${g.id}-b${i}`, date: b.date, n: b.n, amount: round2(num(b.n) * num(b.price)), g })),
    ].filter((x) => x.amount > 0 && x.date);
  });
}

/**
 * Копія у форматі Марнотрата для «Резервна копія → Додати до наявних»: { app: 'marnotrat', coins, ops }.
 * Монети зливаються за видом і назвою (наявні «Готівка» й «Музика» беруться ті самі), операції з відомим id пропускаються.
 */
function marnotratFile(list, accName, catName) {
  const coin = (id, kind, name, icon, order) => ({ id, kind, name, icon, currency: 'UAH', budget: 0, start: 0, order, archived: false });
  const acc = coin('music-gear-account', 'account', accName, 'wallet', 0);
  const cat = coin('music-gear-category', 'expense', catName, 'music', 1);
  const ops = list.map((x, i) => ({
    id: `music-gear-${x.id}`, from: acc.id, to: cat.id, amount: x.amount, date: x.date, tags: [],
    comment: `${gearTitle(x.g)}${num(x.n) > 1 ? ` × ${fmt.num(x.n)}` : ''}`.slice(0, 200), created: Date.now() + i,
  }));
  return { app: 'marnotrat', version: `music-gear ${self.APP_VERSION}`, exported: new Date().toISOString(), coins: [acc, cat], ops };
}

function marnotratRow() {
  const f = form([
    { name: 'from', label: t('Від'), type: 'dmy', value: `${today().slice(0, 4)}-01-01`, required: true, half: true },
    { name: 'to', label: t('До'), type: 'dmy', value: today(), required: true, half: true },
    { name: 'acc', label: t('Рахунок у Марнотраті'), value: recall('music-gear:mn-acc') || 'Готівка', required: true, half: true },
    { name: 'cat', label: t('Категорія'), value: recall('music-gear:mn-cat') || 'Музика', required: true, half: true },
  ]);
  return setRow('marnotrat', 'share', t('Експорт у Марнотрат'), '', [
    h('p', { class: 'muted small' }, t('Покупки за період — перша з картки речі й кожна «+ Купив» — витратами з рахунку в категорію. У Марнотраті: Резервна копія → файл → «Додати до наявних»; повторний імпорт не дублює.')),
    f.el,
    h('div', { class: 'btn-row' }, btn(t('Зберегти файл'), async () => {
      if (invalidField(f)) return;
      const v = f.values();
      const list = purchases().filter((x) => x.date >= v.from && x.date <= v.to).sort((a, b) => collate(a.date, b.date));
      if (!list.length) { toast(t('За цей період покупок немає')); return; }
      remember('music-gear:mn-acc', v.acc);
      remember('music-gear:mn-cat', v.cat);
      const file = JSON.stringify(marnotratFile(list, v.acc, v.cat), null, 1);
      if (await offerFile(`marnotrat-music-${v.from}-${v.to}.json`, file, 'application/json')) {
        toast(t('Покупок: {n}, разом {sum}', { n: list.length, sum: fmt.money(list.reduce((s, x) => s + x.amount, 0)) }));
      }
    }, 'primary'))]);
}

function wipeRow() {
  return setRow('wipe', 'delete', t('Видалити дані з пристрою'), '',
    h('div', { class: 'btn-row' }, btn(t('Видалити дані з пристрою'), () => confirmSheet(t('Видалити дані з пристрою?'), sync.enabled()
      ? t('Дані буде видалено з цього пристрою. Копія на Google Диску залишиться й повернеться під час наступної синхронізації — щоб цього не сталося, спершу вимкни синхронізацію.')
      : t('Техніку, місця, бажання, розмови з ШІ й фото буде видалено з цього пристрою. Скасувати не можна.'), t('Видалити'), async () => {
      await db.clearAll();
      await refresh(); toast(t('Дані видалено'));
    }), 'danger')),
    { danger: true });
}

/** Плитка-зразок теми: фон, кнопка акцентом і дві картки; спецрежими — тим самим фільтром, що й уся сторінка. */
function themeSwatch(k) {
  return h('span', { class: 'bg-sw theme-sw', dataset: { th: k }, 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
}

/** Тема — стрічкою плиток-зразків; застосовується, коли стрічка зупинилась, без перемальовування сторінки. */
function themeRow() {
  const night = h('label', { class: 'field night-level', hidden: themePref() !== 'night' }, h('span', {}, t('Яскравість червоного')),
    h('input', { type: 'range', min: '20', max: '100', step: '5', value: String(nightLevel()),
      oninput: (e) => { remember('music-gear:night-level', e.target.value); applyTheme(); } }));
  const strip = pickStrip(THEMES.map(([k, label]) => [k, t(label), themeSwatch(k)]), themePref(), (v) => {
    remember('music-gear:theme', v);
    applyTheme();
    row.querySelector('.set-val').textContent = t(THEMES.find(([k]) => k === v)[1]);
    night.hidden = v !== 'night';
    // Набір фонів залежить від теми (у спецрежимах його немає) — рядок «Фон» міняємо на місці
    const old = document.querySelector('.set-row[data-key="backdrop"]');
    const next = backdropRow();
    if (old && next) old.replaceWith(next);
    else if (old) old.remove();
    else if (next) row.after(next);
  }, { label: t('Тема'), live: false });
  const row = setRow('theme', 'palette', t('Тема'), t(THEMES.find(([k]) => k === themePref())[1]), [strip, night]);
  return row;
}

/** Фон під картками — плитки з самим фоном; гортаєш — фон міняється наживо. Набір — для поточної теми, у спецрежимах немає. */
function backdropRow() {
  const fam = bgFamily(document.documentElement.dataset.theme);
  const list = BACKDROPS[fam];
  if (!list) return null;
  const label = (k) => t(list.find(([x]) => x === k)[1]);
  const strip = pickStrip(list.map(([k, name]) => [k, t(name), h('span', { class: 'bg-sw', dataset: { bg: k }, 'aria-hidden': 'true' })]), backdropPref(fam), (v) => {
    remember(BG_KEY[fam], v);
    applyTheme();
    row.querySelector('.set-val').textContent = label(v);
  }, { label: t('Фон') });
  const row = setRow('backdrop', 'gallery', t('Фон'), label(backdropPref(fam)), [strip]);
  return row;
}

/** Довгий текст під розкриттям. */
const more = (title, node) => h('details', { class: 'ex-more' }, h('summary', {}, title), node);

// Кружка кави в куті портрета котика: пара — два завитки, що здіймаються й тануть
const CUP_SVG = '<svg viewBox="0 0 16 20" aria-hidden="true">'
  + '<path class="st" d="M6 8.5c-2-2 2-3 0-6"/><path class="st" d="M10 8.5c-2-2 2-3 0-6"/>'
  + '<path d="M3 10h9v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#f4f1ea" stroke="#3a2a1c"/>'
  + '<path d="M12 11.5h1.2a2 2 0 0 1 0 4H12" fill="none" stroke="#3a2a1c"/><ellipse cx="7.5" cy="10.4" rx="4" ry=".9" fill="#6b3f1f"/></svg>';

// Аватар автора кліпає: шар поверх фото (координати фото 233×233). Контур — білки очей, обведені з самого фото,
// тож повіки не заходять на обведення. Верхня повіка з опуклою кромкою опускається, нижня трохи підіймається
// назустріч; зімкнуті — на нижній третині ока, кромка лишається лінією вій. Праве око перше: ліве його перекриває.
const AVATAR_EYES = [
  { d: 'M114 63L114 65L117 71L117 78L121 78L122 77L126 77L127 76L132 76L135 79L137 79L139 77L140 72L141 71L141 68L140 67L140 64L135 59L131 57L122 57L118 59Z', box: [114, 57, 142, 80] },
  { d: 'M99 60L98 61L94 61L87 67L85 71L85 79L87 83L90 86L94 88L102 89L110 86L115 79L115 69L109 62Z', box: [85, 60, 116, 90] },
];
const AVATAR_SVG = '<svg viewBox="0 0 233 233" aria-hidden="true"><defs>'
  + AVATAR_EYES.map(({ d }, i) => `<clipPath id="av-eye${i}"><path d="${d}"/></clipPath>`).join('')
  + '</defs>'
  + AVATAR_EYES.map(({ box: [x0, y0, x1, y1] }, i) => {
    const h = y1 - y0, e = y0 + h * 0.6, k = h * 0.26, cx = (x0 + x1) / 2, l = x0 - 3, r = x1 + 3;
    const edge = `M${l} ${e}Q${cx} ${e + k} ${r} ${e}`;
    return `<g clip-path="url(#av-eye${i})" fill="#fcd901">`
      + `<path class="av-lid low" style="--o:${(y1 - e + 3).toFixed(1)}px" d="${edge}V${y1 + 3}H${l}Z"/>`
      + `<g class="av-lid" style="--o:-${(e + k - y0 + 3).toFixed(1)}px"><path d="M${l} ${y0 - 3}H${r}V${e}Q${cx} ${e + k} ${l} ${e}Z"/>`
      + `<path d="${edge}" fill="none" stroke="#1d1d1d" stroke-width="2.6" stroke-linecap="round"/></g></g>`;
  }).join('')
  + '</svg>';

/** Тап по аватару — кліпнути одразу, не чекаючи свого часу. */
function avatarHi(e) {
  const el = e.currentTarget;
  el.classList.remove('hi');
  void el.offsetWidth;
  el.classList.add('hi');
  clearTimeout(el.hiTimer);
  el.hiTimer = setTimeout(() => el.classList.remove('hi'), 600);
}

/** «Про застосунок» — як у Shooter’s Log: аватар автора, що кліпає, «На каву автору», як почати й де дані. */
function aboutPanel() {
  const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
  return h('section', { class: 'panel about' },
    h('div', { class: 'about-head' },
      h('button', { type: 'button', class: 'about-avatar', 'aria-label': t('Автор — тапни, щоб кліпнув'), onclick: avatarHi },
        h('img', { src: './icons/author.jpg', alt: '', width: 64, height: 64, loading: 'lazy' }),
        Object.assign(h('span', { class: 'av-live' }), { innerHTML: AVATAR_SVG })),
      h('div', {}, h('h3', {}, 'Шмот-н-рол'),
        h('p', { class: 'muted small' }, t('Версія {v} · збірка {b}', { v: self.APP_VERSION, b: self.APP_BUILD ?? '—' })))),
    h('p', { class: 'muted small about-desc' }, t('Музична техніка: що є, яка модель, скільки коштувала й де лежить. Гітари, педалі, підсилювачі, студія — з фото, серійниками й чеками. ШІ-порадник знає твій сетап. Працює без інтернету: усе зберігається на пристрої.')),
    h('div', { class: 'btn-row' }, btn(t('Перевірити оновлення'), () => checkUpdate()), btn(t('Що нового'), () => allChanges().then(changesSheet))),
    // Банка Монобанку — звичайне посилання, без сторонніх скриптів: CSP і обіцянка «дані нікуди не йдуть» лишаються
    h('a', { class: 'donate-card', href: 'https://send.monobank.ua/jar/XJKDMyVfW', target: '_blank', rel: 'noopener' },
      h('span', { class: 'donate-art' },
        h('span', { class: 'donate-cat' }, h('img', { src: './icons/cat-portrait.png', alt: '', width: 50, height: 50 }),
          Object.assign(h('span', { class: 'donate-cup' }), { innerHTML: CUP_SVG })),
        h('span', { class: 'donate-plate', 'aria-hidden': 'true' }, 'mono')),
      h('span', { class: 'donate-text' }, h('b', {}, t('На каву автору')), h('small', {}, t('Безкоштовно й без реклами — тримається на твоїй підтримці'))),
      h('span', { class: 'donate-go', 'aria-hidden': 'true' }, '→')),
    more(t('Встановлення на телефон'), h('div', { class: 'muted small' },
      h('p', {}, t('Chrome → меню ⋮ → «Додати на головний екран» / «Установити застосунок». Після встановлення працює без інтернету, а в «Поділитися» з’явиться «Шмот-н-рол» — так зручно передавати посилання на товар чи фото.')),
      h('p', {}, t('iPhone: Safari → «Поділитися» → «На початковий екран». Відкривай застосунок із цієї іконки, а не з вкладки Safari — інакше Safari може стерти дані сайту, якщо тиждень не заходити.')))),
    more(t('Де мої дані'), h('div', { class: 'muted small' },
      h('p', {}, t('Записи й фото лежать у браузері на цьому пристрої. Сервера застосунок не має, автор не отримує ні даних, ні статистики.')),
      h('p', {}, t('ШІ-порадник і «Заповнити з посилання» працюють через твого власного Telegram-бота Хобі-плану: йому йде питання й короткий список техніки (назви й характеристики, без цін і серійників). Google Диск під’єднується за бажанням: копія лягає у твій Диск, застосунок бачить лише свої файли.')),
      h('p', {}, t('Резервна копія — ⚙ → «Резервна копія». Вона ж переносить дані на інший пристрій через «Імпорт».')))),
    more(t('З чого почати'), h('ol', { class: 'ex-rules' },
      h('li', {}, t('«Техніка» → «Місця» → «+»: кімната, шафа, кейс, педалборд — вкладай одне в одне.')),
      h('li', {}, t('«Техніка» → «+»: встав посилання на товар і натисни «Заповнити» — модель, характеристики, ціна й фото підставляться самі. Перевір й допиши серійник.')),
      h('li', {}, t('Струнам і медіаторам постав поріг «мало» — що закінчується, з’явиться в «Гроші» → «Докупити».')),
      h('li', {}, t('«Порадник»: спитай про звук, порядок педалей, що купити далі — ШІ бачить, що у тебе є.')),
      h('li', {}, t('«Техніка» → «Місця» → «Друк наклейок»: QR на кейс відкриває його вміст камерою телефона.')),
      nfc.supported() ? h('li', {}, t('NFC-мітка: у картці речі значок NFC записує на мітку посилання. Торкнулися мітки телефоном — відкрилася ця річ.')) : null)),
    h('nav', { class: 'about-links' },
      link('https://github.com/VitaliyLobko/music-gear/issues/new', t('Повідомити про помилку')),
      link('https://github.com/VitaliyLobko/music-gear', t('Код')),
      link('https://github.com/VitaliyLobko/music-gear/blob/main/LICENSE', t('Ліцензія MIT'))));
}

/** Гроші: вартість сетапу, «Хочу купити», «Докупити», експорт покупок у Марнотрат. */
function renderMoney() {
  const m = moneyBox();
  return h('div', { class: 'settings' },
    m ?? h('p', { class: 'muted small' }, t('Тут з’явиться, скільки коштує сетап, — щойно в техніки буде ціна.')),
    wishBox(),
    restockBox(),
    settingsGroup(t('Витрати'), [marnotratRow()]));
}

function renderSettings() {
  // «Про застосунок» з версією — згори, як у Shooter’s Log; далі те, по що заходять (копія, синхронізація, види)
  return h('div', { class: 'settings' },
    settingsGroup(t('Дані'), [syncRow(), backupRow(), wipeRow()]),
    settingsGroup(t('Техніка'), [placesRow(), catsRow(), aiRow()]),
    settingsGroup(t('Вигляд'), [themeRow(), backdropRow()].filter(Boolean)),
    settingsGroup(t('Про застосунок'), [aboutPanel()]));
}

// ---------- навігація ----------

// Що «Порадник» бере із застосунку: стан, назви й види техніки, запис, картка речі
const askCtx = {
  state: () => state, active, gearTitle, catOf, specFull, findGear, gearThumb, gearDetail, botSheet,
  botErrors: BOT_ERRORS, uid: () => db.uid(), today: () => today(), save: (changes) => save(changes), render: () => render(),
};

const VIEWS = {
  gear: { title: 'Техніка', render: renderGear, fab: () => gearForm() },
  places: { title: 'Місця', render: renderPlaces, fab: () => placeForm() },
  money: { title: 'Гроші', render: renderMoney, fab: () => wishForm() },
  board: { title: 'Педалборд', render: renderBoard },
  learn: { title: 'Навчання', render: renderLearn },
  ask: { title: 'Порадник', render: () => renderAsk(askCtx) },
  settings: { title: 'Налаштування', render: renderSettings },
};

function render() {
  const view = VIEWS[tab];
  if (tab !== 'learn') learnMod?.leave();
  // Повний екран вмикають схема педалборда й уроки; пішли з вкладки — повертаємо звичайний вигляд
  if (tab !== 'board' && !(tab === 'learn' && learnMod?.isFull()) && document.fullscreenElement) {
    try { screen.orientation?.unlock?.(); } catch { /* нема що відпускати */ }
    document.exitFullscreen().catch(() => {});
  }
  $('title').textContent = t(view.title);
  $('subtitle').textContent = '';
  // Той самий екран не виймати зі сторінки: відео стало б на паузу, а поле загубило б курсор
  const screen = view.render();
  if (screen !== $('view').firstChild) $('view').replaceChildren(screen);
  if (thumbIo) dropGoneThumbs();
  $('fab').hidden = !view.fab || Boolean($('view').querySelector('.empty .btn.add'));
  $('fab').classList.remove('away');
  document.body.dataset.tab = tab;
  document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('active', a.dataset.tab === (tab === 'places' && placesBack === 'gear' ? 'gear' : tab)));
  // Налаштування — не в нижньому меню, а шестернею вгорі (як у Shooter's Log); у них — «Назад» туди, звідки прийшли
  const gearBtn = $('settings-btn');
  // «Місця» відкривають із налаштувань або з «Техніки» — «Назад» веде туди ж
  const inSettings = tab === 'settings' || (tab === 'places' && placesBack === 'settings');
  gearBtn.classList.toggle('active', inSettings);
  if (tab === 'settings' && !gearBtn.dataset.on) {
    gearBtn.classList.remove('play');
    requestAnimationFrame(() => requestAnimationFrame(() => gearBtn.classList.add('play')));
  }
  gearBtn.dataset.on = tab === 'settings' ? '1' : '';
  $('back-btn').hidden = !inSettings && tab !== 'places';
  $('back-btn').href = tab === 'places' ? `#${placesBack}` : `#${backTab}`;
}

function route() {
  // QR з наклейки: #place=<id> — картка місця з усім, що всередині; адреса стає звичайною вкладкою
  const place = location.hash.match(/^#place=(.+)$/)?.[1];
  if (place) {
    history.replaceState(null, '', '#places');
    tab = 'places';
    render();
    const p = findPlace(decodeURIComponent(place));
    if (p) placeDetail(p.id); else toast(t('Місце з наклейки не знайдено'));
    return;
  }
  // NFC-мітка на речі: #item=<id> — картка речі поверх «Техніки»
  const item = location.hash.match(/^#item=(.+)$/)?.[1];
  if (item) {
    history.replaceState(null, '', '#gear');
    tab = 'gear';
    render();
    openTagged('item', decodeURIComponent(item));
    return;
  }
  const next = location.hash.slice(1);
  const to = VIEWS[next] ? next : 'gear';
  if (to === 'settings' && !['settings', 'places'].includes(tab) && VIEWS[tab]) backTab = tab;
  if (to === 'places' && tab !== 'places') placesBack = tab === 'gear' ? 'gear' : 'settings';
  tab = to;
  render();
  window.scrollTo(0, 0);
}

// ?go=… в адресі: shared — картинка, якою поділились у застосунок («Поділитися» → «Шмот-н-рол»)
const SHORTCUTS = {
  shared: () => takeSharedImage().catch((err) => toast(err.message)),
};

/** Дія з ?go=…, а сам параметр прибираємо — оновлення сторінки не повторить її. */
function runShortcut() {
  const go = new URLSearchParams(location.search).get('go');
  if (!go) return;
  history.replaceState(history.state, '', location.pathname + location.hash);
  SHORTCUTS[go]?.();
}

function registerWorker() {
  if (!('serviceWorker' in navigator)) return;
  // Локальна розробка: без worker і його кешу, щоб правки видно було одразу; офлайн перевіряти з ?sw
  if (['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) && !new URLSearchParams(location.search).has('sw')) {
    navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()));
    caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
    return;
  }
  const offer = (worker) => {
    $('update').hidden = false;
    $('update-btn').onclick = () => worker.postMessage('skipWaiting');
  };
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
      });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    reg.update().catch(() => {});
  }).catch((err) => console.warn('SW registration failed', err));
  // Перший візит: worker щойно взяв сторінку під контроль — це не оновлення, перезавантажувати нічого
  let controlled = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!controlled) { controlled = true; return; }
    if (reloading) return;
    reloading = true;
    location.reload();
  });
}

applyStatic();
applyTheme();
$('fab').addEventListener('click', () => VIEWS[tab].fab?.());
let fabY = window.scrollY;
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  const end = y + innerHeight >= document.documentElement.scrollHeight - 40;
  if (Math.abs(y - fabY) < 12 && !end) return;
  $('fab').classList.toggle('away', y > fabY && y > 80 && !end);
  fabY = y;
}, { passive: true });
$('sync-chip').addEventListener('click', onSyncChip);
window.addEventListener('hashchange', route);
// «Навчання» тримає в історії свої кроки: перед переходом їх прибирають, інакше «Назад» вів би через них
document.addEventListener('click', (e) => {
  const link = e.target.closest?.('a[href^="#"]');
  if (!link || e.defaultPrevented || tab !== 'learn' || link.hash === location.hash || !learnMod?.dropBack()) return;
  e.preventDefault();
  goTab(link.hash);
});

/** Права кнопка миші на рядку списку: ті самі дії, що в картці, без її відкриття. */
function rowMenu(el) {
  const place = el.closest('[data-place]')?.dataset.place;
  const id = place ?? el.closest('.view [data-id]')?.dataset.id;
  if (!id) return null;
  const g = place ? null : findGear(id);
  if (g) {
    return [
      ['note', t('Відкрити'), () => gearDetail(g.id)],
      ['edit', t('Змінити'), () => gearForm(g)],
      ['copy', t('Копіювати'), () => copyGear(g)],
      active(g) ? ['move', t('Перенести'), () => placePicker(t('Куди перенести'), (placeId) => moveGear([g], placeId))] : null,
      ['spark', t('Спитати ШІ'), () => askAbout(g)],
      active(g) ? ['tag', t('Продав / списати'), () => statusSheet(g)] : ['undo', t('Повернути в наявні'), () => setStatus(g, 'have', t('Повернуто в наявні'))],
      ['delete', t('Видалити'), () => removeGear(g), 'danger'],
    ];
  }
  const p = findPlace(id);
  if (p) {
    return [
      ['note', t('Відкрити'), () => placeDetail(p.id)],
      ['edit', t('Змінити'), () => placeForm(p)],
      ['stock', t('+ Річ сюди'), () => gearForm(null, { preset: { placeId: p.id } })],
      ['qr', t('Наклейка'), () => printLabels([p])],
      ['delete', t('Видалити'), () => removePlace(p), 'danger'],
    ];
  }
  return null;
}
// Лише з мишею: на телефоні довге натискання лишається за свайпом і виділенням
document.addEventListener('contextmenu', (e) => {
  if (!matchMedia('(hover: hover)').matches || e.target.closest('input, textarea, .sheet')) return;
  const items = rowMenu(e.target);
  if (!items) return;
  e.preventDefault();
  popMenu(e.clientX, e.clientY, items);
});
swipeStep(document.querySelector('.tabs'), (dir) => {
  const links = [...document.querySelectorAll('.tabs a')];
  const next = links[links.findIndex((a) => a.classList.contains('active')) + dir];
  if (next) goTab(next.getAttribute('href'));
  return Boolean(next);
});
if (window.visualViewport) {
  const placeTabs = () => {
    const vv = window.visualViewport;
    const gap = Math.round(document.documentElement.clientHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty('--vv-gap', `${gap > 0 && gap < 120 ? gap : 0}px`);
  };
  window.visualViewport.addEventListener('resize', placeTabs);
  window.visualViewport.addEventListener('scroll', placeTabs);
  placeTabs();
}
window.addEventListener('sync-applied', refresh);
window.addEventListener('unhandledrejection', (e) => {
  const err = e.reason;
  if (err?.name === 'AbortError') return;
  console.error(err);
  toast(err?.name === 'QuotaExceededError'
    ? t('Не збереглося: на пристрої скінчилося місце')
    : t('Помилка: {msg}', { msg: err?.message || String(err) }), { timeout: 9000 });
});
window.addEventListener('db-blocked', () => toast(t('Закрий інші вкладки застосунку — база оновлюється')));
registerWorker();
navigator.storage?.persist?.().catch(() => {});
try {
  await load();
} catch (err) {
  window.removeEventListener('hashchange', route);
  $('fab').hidden = true;
  $('view').replaceChildren(h('div', { class: 'empty' },
    h('h3', {}, t('Не вдалося відкрити дані на пристрої')),
    h('p', { class: 'muted' }, err?.message || String(err)),
    btn(t('Спробувати ще раз'), () => location.reload(), 'primary')));
  throw err;
}
route();
runShortcut();
showNews();
setTimeout(backupReminder, 1500);
sync.onStatus(renderSyncChip);
// Увійшли в Google в іншому застосунку автора (Shooter's Log, «Вага»…) — Диск тут підключається сам
const googleFromOtherApp = () => {
  if (sync.autoConnect()) { toast(t('Google Диск підключено — вхід з іншого твого застосунку')); sync.syncNow(); }
};
googleFromOtherApp();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') googleFromOtherApp(); });
// NFC: читання вмикає лише значок — сам scan() при вимкненому NFC показує вікно Chrome.
// Згорнули — читання зупиняється; повернулися — відновлюється, якщо значок уже натискали
if (nfc.supported()) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') nfc.stop(); else if (nfcWanted) nfcStart();
  });
}
sync.preload();
sync.syncNow();
