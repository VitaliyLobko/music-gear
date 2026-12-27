// Курс із власної папки: відео, повтор куска, мінуси, нотатки. Назви уроків — із самої папки, у застосунку їх нема
import { h, chips, toast, confirmSheet, mode, speedBox } from './ui.js';
import { t } from './i18n.js';
import { addMine, mine } from './mine.js';
import { MARATHON } from './marathon.js';
import * as my from './course-notes.js';
import { isDone, toggleDone } from './progress.js';
import * as sync from './sync.js';
import { keyName, readName } from './backing.js';
import { canStore, remove, room, save, stored, walk } from './course-store.js';

const VIDEO = /\.(mp4|m4v|webm|mov)$/i;
const SOUND = /\.(mp3|m4a|ogg|wav)$/i;
const PIC = /\.(png|jpe?g|webp|gif)$/i;
const JUNK = /\.temp\.|\.part/i;
const seen = (l) => isDone(`video/${l.id}`); // урок пройдено
/** Позначка уроку в списку — значок; слово видно під курсором і в самому уроці. */
const badge = (kind, label) => h('i', { class: `cr-kind ${kind}`, role: 'img', 'aria-label': label, title: label }, mode(kind === 'again' ? 'later' : kind));
const KINDS = { play: 'Грати', watch: 'Подивитись', skip: 'Можна пропустити' };

// ---------- доступ до папки ----------

function shelf(mode, work) {
  return new Promise((done, fail) => {
    const req = indexedDB.open('music-gear-files', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('handles');
    req.onerror = () => fail(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('handles', mode);
      const r = work(tx.objectStore('handles'));
      tx.oncomplete = () => { req.result.close(); done(r?.result); };
      tx.onerror = () => { req.result.close(); fail(tx.error); };
    };
  });
}

let handle = null;
let inFolder = []; // файли з вибраної папки
let inApp = []; // файли у сховищі застосунку
export const known = () => Boolean(handle || lessons.length);
export const remembered = Promise.all([
  shelf('readonly', (s) => s.get('course')).then((x) => { handle = x ?? null; }, () => {}),
  stored().then((x) => { inApp = x; arrange(); }, () => {}),
  my.ready,
]).then(known);

/** Старий спосіб: браузер віддає список файлів, але після перезапуску папку треба вибрати знову. */
const pickOld = () => new Promise((done) => {
  const input = h('input', { type: 'file', multiple: true });
  input.webkitdirectory = true;
  input.onchange = () => done([...input.files].map((f) => { const p = f.webkitRelativePath.split('/'); return { root: p[0], path: p.slice(1, -1), name: f.name, file: async () => f }; }));
  input.oncancel = () => done(null);
  input.click();
});

// ---------- уроки ----------

let lessons = [];
let sounds = [];
let pics = []; // табулатури й схеми картинками
let tracks = null; // бібліотека мінусів; рахується на перший запит
const onFiles = new Set();
const order = (a, b) => a.localeCompare(b, 'uk', { numeric: true });
// Номер модуля; T — теорія, M — мінуси, X — решта (вправи на техніку)
const moduleKey = (dir = '') => dir.match(/^\D*(\d+)/)?.[1] ?? (/теор[иі]/i.test(dir) ? 'T' : /м[иі]нус/i.test(dir) ? 'M' : 'X');
const rank = (l) => ({ T: -1, X: 99, M: 100 }[l.key] ?? Number(l.key));

const place = (f) => [...f.path, f.name].join('/');

/** Скласти уроки з папки й зі сховища; збережений урок береться зі сховища. */
function arrange() {
  const saved = new Set(inApp.map(place));
  const good = [...inApp.map((f) => ({ ...f, saved: true })), ...inFolder.filter((f) => !saved.has(place(f)))].filter((f) => !JUNK.test(f.name));
  lessons = good.filter((f) => VIDEO.test(f.name)).map((f) => {
    const m = f.name.replace(VIDEO, '').match(/^(\d+)\s+(.*)$/);
    const key = moduleKey(f.path[0]);
    return { ...f, key, module: f.path[0] ?? '', section: f.path.slice(1).join(' · '), title: m?.[2] ?? f.name.replace(VIDEO, ''), id: m ? `${key}/${m[1]}` : `${key}/${f.name}`, sort: f.name };
  }).sort((a, b) => rank(a) - rank(b) || order(a.module, b.module) || order(a.sort, b.sort));
  sounds = good.filter((f) => SOUND.test(f.name)).map((f) => ({ ...f, key: moduleKey(f.path[0]) }));
  // Назва картинки — разом із підтеками: на телефоні тек немає, там це частина імені файла
  pics = good.filter((f) => PIC.test(f.name)).map((f) => ({ ...f, key: moduleKey(f.path[0]), id: [...f.path.slice(1), f.name].join(' - ').normalize('NFC') })).sort((a, b) => order(a.id, b.id));
  tracks = null;
  onFiles.forEach((fn) => fn());
}

/** Чи показувати «Відео» в модулі: поки папку не відкрито знову, вміст невідомий — тоді так. */
export const hasVideo = (key) => (lessons.length && (inFolder.length || !handle) ? lessons.some((l) => l.key === key) : known());
/** Показати список на цьому модулі. false — відео модуля немає. */
export function showModule(key) {
  const names = lessons.filter((l) => l.key === key).map((l) => l.module);
  Object.assign(view, { tab: 'all', only: 'all', q: '', y: 0, ...(names.length ? { open: new Set(names) } : {}) });
  return names.length > 0;
}

/** Відеоурок, з якого продовжити: той, де зупинилися, а як його пройдено — наступний. null — нема чого. */
export function resume() {
  const last = my.at();
  if (!last || !known()) return null;
  const i = lessons.findIndex((l) => l.id === last.lesson);
  const over = seen({ id: last.lesson });
  // Папку ще не відкрито — назва наступного уроку невідома
  if (!lessons.length || (i < 0 && !inFolder.length && handle)) return { title: over ? '' : last.title };
  const l = lessons[over && i >= 0 ? i + 1 : i];
  return l ? { title: l.title, lesson: l } : null;
}

/** Змінився набір файлів. Повертає відписку. */
export const watchFiles = (fn) => { onFiles.add(fn); return () => onFiles.delete(fn); };

/** Усі мінуси. Той самий файл лежить і в модулі, і в теці мінусів — лишається той, чия назва каже більше. */
export function library() {
  tracks ??= (async (list) => {
    const read = await Promise.all(list.map(async (s) => ({ ...s, ...readName(s.name), size: s.size ?? (await s.file().then((f) => f.size, () => 0)) })));
    const by = new Map();
    for (const s of read.sort((a, b) => Boolean(b.key) - Boolean(a.key))) if (s.size && !by.has(s.size)) by.set(s.size, s);
    return [...by.values()].sort((a, b) => order(a.id, b.id));
  })(sounds);
  return tracks;
}
/** Дістатися мінусів після перезапуску: папка просить дозвіл, тож кликати з дотику. */
export const reach = async () => sounds.length > 0 || (handle ? openFolder(false) : false);
export const needsFolder = () => !sounds.length && Boolean(handle);

const ONE = /^(модуль|module)\s*\d|теори/i;
/** Табулатури серед файлів — підхопити самому. */
async function takeTabs(files) {
  let some = false;
  for (const f of files.filter((x) => /\.json$/i.test(x.name))) {
    try { await addMine(await (await f.file()).text()); some = true; } catch { /* інший json */ }
  }
  return some;
}

/** Прийняти файли папки. Вибрали одразу папку модуля — вважати її модулем, а не всім курсом. */
async function take(files, root) {
  await takeTabs(files.filter((x) => !x.path.length));
  // Копії для телефона мають номер модуля в назві; тека, у якій вони лежать, лишається своя
  const plain = files.map((f) => { const p = placeLoose(f); return p.path.length ? { ...f, path: f.path.length ? f.path : p.path, name: p.name } : f; });
  const single = ONE.test(root) || /^м[иі]нус/i.test(root);
  inFolder = single ? plain.map((f, i) => ({ ...f, path: files[i].path.length ? [root, ...f.path] : [root] })) : plain;
  arrange();
  return inFolder.some((f) => VIDEO.test(f.name));
}

async function openFolder(fresh) {
  let ok;
  if (!window.showDirectoryPicker) {
    const files = await pickOld();
    if (!files) return false;
    ok = await take(files, files[0]?.root ?? '');
  } else {
    let dir = fresh ? null : handle;
    if (dir && (await dir.requestPermission({ mode: 'read' })) !== 'granted') return false;
    if (!dir) {
      try { dir = await window.showDirectoryPicker({ id: 'course', mode: 'read' }); } catch (err) { if (err.name === 'AbortError') return false; throw err; }
    }
    let files;
    try { files = await walk(dir); } catch (err) {
      if (err.name !== 'NotFoundError') throw err;
      handle = null;
      await shelf('readwrite', (s) => s.delete('course')).catch(() => {});
      toast(t('Папку перейменовано чи видалено. Вибери її ще раз'));
      return false;
    }
    ok = await take(files, dir.name);
    if (ok) { handle = dir; await shelf('readwrite', (s) => s.put(dir, 'course')).catch(() => {}); }
  }
  if (!ok) toast(t('У цій папці немає відео'));
  return ok;
}

// Файли поодинці, без папки: модуль і номер — на початку назви, «М2-11 Урок 7.mp4», теорія — «МТ-03 …», вправи — «МУ-03 …», мінуси — «ММ-03 …»
const LOOSE = /^[МM](\d{1,2}|Т|T|У|М)[-_ ](\d+)[-_ ]+(.*)$/i;
function placeLoose(file) {
  const m = file.name.match(LOOSE);
  if (!m) return { path: [], name: file.name, file: async () => file };
  const about = MARATHON.find((x) => String(x.n).match(/\d+/)?.[0] === m[1]);
  const dir = /\d/.test(m[1]) ? `${t('Модуль {n}', { n: m[1] })}${about ? ` · ${t(about.name)}` : ''}` : { У: t('Вправи на техніку'), М: t('Мінуси для практики') }[m[1].toUpperCase()] ?? t('Теорія музики');
  return { path: [dir], name: VIDEO.test(file.name) ? `${m[2]} ${m[3]}` : m[3], file: async () => file };
}

/** Додати завантажені файли й одразу зберегти: вибір файлів браузер після перезапуску не пам'ятає. */
export async function addFiles() {
  const files = await new Promise((done) => {
    const input = h('input', { type: 'file', multiple: true, onchange: () => done([...input.files]), oncancel: () => done([]) });
    input.click();
  });
  if (!files.length) return false;
  const fresh = files.map(placeLoose);
  const tabs = await takeTabs(fresh);
  const media = fresh.filter((f) => [VIDEO, SOUND, PIC].some((re) => re.test(f.name)));
  if (!media.length) { toast(tabs ? t('Приклади додано') : t('Серед цих файлів немає уроків')); return tabs && known(); }
  const now = new Set(media.map(place));
  inFolder = [...inFolder.filter((f) => !now.has(place(f))), ...media];
  arrange();
  const mineNow = (f) => now.has(place(f));
  const videos = lessons.filter(mineNow);
  keepLessons(videos, videos.length ? t('Уроки') : t('Мінуси'), [...sounds, ...pics].filter(mineNow));
  return true;
}

/** Відкрити уроки. Викликати з дотику: інакше браузер не покаже запит. false — людина передумала. */
export async function open(fresh = false) {
  if (fresh) return openFolder(true);
  if (lessons.length && (inFolder.length || !handle)) return true;
  // Є збережені уроки — папку відкриваємо лише тоді, коли дозвіл уже діє: без зайвих запитань
  if (inApp.length && (await handle.queryPermission({ mode: 'read' })) !== 'granted') return true;
  return (await openFolder(false)) || Boolean(inApp.length);
}

// ---------- збереження в застосунку ----------

let job = null; // копіювання, що йде: {name, bytes, all, ctrl}
let onJob = () => {}; // (закінчилось) => оновити екран
const touch = matchMedia('(pointer: coarse)');
export const phone = () => touch.matches && canStore();
const size = (n) => (n >= 1e9 ? t('{n} ГБ', { n: (n / 1e9).toFixed(1).replace('.', ',') }) : t('{n} МБ', { n: Math.max(1, Math.round(n / 1e6)) }));
const total = (list) => list.reduce((n, f) => n + (f.size ?? 0), 0);

/** Мінуси, які екран показує для уроку: свого модуля, а як нема — найближчого попереднього. */
function backings(l) {
  const near = Math.max(...sounds.map(rank).filter((r) => r <= rank(l)));
  return sounds.filter((s) => rank(s) === near);
}

/** Картинки уроку: ті, що названо в особистому файлі, а решта модуля — окремо. */
function picsOf(l) {
  const all = pics.filter((p) => p.key === l.key);
  const own = info(l).pics ?? [];
  return { own: own.map((id) => all.find((p) => p.id === id)).filter(Boolean), rest: all.filter((p) => !own.includes(p.id)) };
}

export const keepTracks = async () => keepLessons([], t('Мінуси'), (await library()).filter((s) => !s.saved));
/** Прибрати мінуси з застосунку, крім тих, що належать збереженим урокам. */
export async function dropTracks() {
  if (job) { toast(t('Спершу закінчиться попереднє збереження')); return; }
  const needed = new Set(lessons.filter((l) => l.saved).flatMap(backings).map(place));
  try { await remove(inApp.filter((f) => SOUND.test(f.name) && !needed.has(place(f)))); } finally { inApp = await stored().catch(() => []); arrange(); }
}

async function keepLessons(list, name, extra = []) {
  if (job) { toast(t('Спершу закінчиться попереднє збереження')); return; }
  const mine = { name, bytes: 0, all: 0, ctrl: new AbortController() };
  job = mine;
  onJob();
  let lock = null;
  const awake = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then((w) => { if (job === mine) lock = w; else w.release(); }).catch(() => {}); };
  awake();
  document.addEventListener('visibilitychange', awake);
  try {
    const files = [...new Set([...list, ...extra, ...list.flatMap(backings), ...list.flatMap((l) => pics.filter((p) => p.key === l.key))])].filter((f) => !f.saved);
    const sizes = await Promise.all(files.map(async (f) => (await f.file()).size));
    mine.all = sizes.reduce((x, y) => x + y, 0);
    const free = await room();
    if (mine.all > free) { toast(t('Не вміститься: треба {a}, вільно близько {b}', { a: size(mine.all), b: size(free) }), { timeout: 8000 }); return; }
    const safe = await navigator.storage.persist().catch(() => false);
    let drawn = 0;
    await save(files, mine.ctrl.signal, (bytes) => {
      mine.bytes = bytes;
      if (Date.now() - drawn > 250) { drawn = Date.now(); onJob(); }
    });
    toast(safe ? t('Збережено: {name}. Оригінал на телефоні можна видалити', { name }) : t('Збережено: {name}. Оригінал не видаляй: браузер може прибрати збережене, коли бракуватиме місця. Щоб цього не сталося, встанови застосунок на головний екран', { name }), { timeout: 9000 });
  } catch (err) {
    if (err.name === 'AbortError') toast(t('Зупинено. Уроки, що встигли, лишилися'));
    else if (err.name === 'QuotaExceededError') toast(t('Скінчилося місце. Уроки, що встигли, лишилися'), { timeout: 8000 });
    else { console.warn(err); toast(t('Копіювання перервалося. Натисни ще раз — продовжить із того самого уроку'), { timeout: 8000 }); }
  } finally {
    document.removeEventListener('visibilitychange', awake);
    job = null;
    lock?.release();
    inApp = await stored().catch(() => inApp);
    arrange();
    onJob(true);
  }
}

async function dropLessons(list) {
  if (job) { toast(t('Спершу закінчиться попереднє збереження')); return; }
  const gone = new Set(list.map(place));
  const left = lessons.filter((l) => l.saved && !gone.has(place(l)));
  const needed = new Set(left.flatMap(backings).map(place));
  const keys = new Set(left.map((l) => l.key));
  // Бібліотека мінусів уроку не належить: її прибирають окремо, у списку мінусів
  const spare = (f) => (SOUND.test(f.name) ? moduleKey(f.path[0]) !== 'M' && !needed.has(place(f)) : PIC.test(f.name) && !keys.has(moduleKey(f.path[0])));
  try { await remove(inApp.filter((f) => gone.has(place(f)) || spare(f))); } finally {
    inApp = await stored().catch(() => []);
    arrange();
  }
}

const info = (l) => mine()?.lessons?.[l.id] ?? {};
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** Гучність плеєра: якою лишили, такою й відкриється наступний урок. Своя на кожному пристрої. */
function keepVolume(player, name) {
  const key = `music-gear:volume-${name}`;
  try {
    const old = JSON.parse(localStorage.getItem(key));
    if (old) { player.volume = Math.min(1, Math.max(0, Number(old.v) || 0)); player.muted = Boolean(old.off); }
  } catch { /* звичайна гучність */ }
  player.addEventListener('volumechange', () => { try { localStorage.setItem(key, JSON.stringify({ v: player.volume, off: player.muted })); } catch { /* не збереглася — не біда */ } });
}
const view = { tab: 'all', only: 'all', q: '', open: null, y: 0 }; // що й де було відкрито у списку

// ---------- екран ----------

/** hooks: play(spec|null) — показати вправу під уроком; close() — назад; quiet() — зупинити приклад; choose(l, fn) — вибрати мінус. */
export function courseScreen(hooks) {
  const el = h('div', { class: 'cr' });
  let video = null;
  let sound = null;
  let urls = [];
  let cur = null;
  let loop = null;
  let repeat = true; // мінус в уроці грає по колу
  let ask = 0;
  let frame = 0;
  let saved = 0;
  let rest = 0;
  let lastPos = 0;
  let onNews = () => {};
  const jobBox = h('div', { class: 'cr-job', hidden: true });
  let afterJob = () => {};

  const free = () => { cancelAnimationFrame(frame); clearTimeout(rest); [video, sound].forEach((x) => { x?.pause(); x?.removeAttribute('src'); x?.load(); }); urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; video = sound = null; };
  const url = (file) => { const u = URL.createObjectURL(file); urls.push(u); return u; };
  // Лише коли місце змінилося: вихід із давно відкритого уроку не має перебити свіжіше з іншого пристрою
  const savePos = () => {
    if (!cur || !video?.duration) return;
    const now = video.currentTime > video.duration * 0.98 ? 0 : Math.floor(video.currentTime);
    if (now !== lastPos) { lastPos = now; my.setPlace(cur.id, cur.title, now); }
  };

  // Рядок поступу стоїть над списком і над уроком: копіювати можна й під час заняття
  const jobText = h('span', {});
  const jobBar = h('progress', { max: 1, value: 0 });
  jobBox.append(h('div', {}, jobText, jobBar), h('button', { type: 'button', class: 'btn mini', onclick: () => job?.ctrl.abort() }, t('Зупинити')));
  function paintJob() {
    jobBox.hidden = !job;
    if (!job) return;
    jobText.textContent = job.all ? t('{name}: {a} з {b}', { name: job.name, a: size(job.bytes), b: size(job.all) }) : t('{name}: рахую…', { name: job.name });
    jobBar.value = job.all ? job.bytes / job.all : 0;
  }
  onJob = (ended) => { paintJob(); if (ended) afterJob(); };

  /** Рядок під модулем: зберегти в застосунку або прибрати. На комп'ютері, де папка завжди поруч, не потрібен. */
  function storeRow(items, name) {
    const have = items.filter((l) => l.saved);
    const rest = items.length - have.length;
    if (!have.length && !phone()) return null;
    const ask2 = () => confirmSheet(t('Прибрати з застосунку?'), t('{name}: звільниться {x}. Нотатки, куски й місце зупинки лишаться. Щоб дивитися знову, знадобиться папка з відео.', { name, x: size(total(have)) }), t('Прибрати'), async () => {
      // Урок, що на екрані, спершу закрити: відео ще тримає файл
      if (cur && have.some((l) => place(l) === place(cur))) list();
      await dropLessons(have).catch((err) => { console.warn(err); toast(t('Не все вдалося прибрати')); }); afterJob();
    });
    return h('div', { class: 'cr-store' },
      h('span', {}, have.length ? (rest ? t('У застосунку {a} з {b} · {x}', { a: have.length, b: items.length, x: size(total(have)) }) : t('У застосунку · {x}', { x: size(total(have)) })) : t('Щоб дивитися без папки й інтернету')),
      rest ? h('button', { type: 'button', class: 'btn mini', onclick: () => keepLessons(items, name) }, have.length ? t('Зберегти решту') : t('Зберегти')) : null,
      have.length ? h('button', { type: 'button', class: 'btn mini quiet', onclick: ask2 }, t('Прибрати')) : null);
  }

  const when = (m) => (m.b == null ? clock(m.a) : `${clock(m.a)}–${clock(m.b)}`);

  function mineRow(x, l) {
    return h('section', { class: 'cr-mine' },
      h('button', { type: 'button', class: 'cr-row', disabled: !l, onclick: () => show(l) }, h('span', {}, l?.title ?? (x.title || x.lesson), l ? null : h('em', {}, t('Цього уроку немає на пристрої'))), x.again ? badge('again', t('Повернутися')) : null),
      x.note ? h('p', {}, x.note) : null,
      x.marks.map((m) => h('button', { type: 'button', class: 'cr-jump', disabled: !l, onclick: () => show(l, m) }, h('b', {}, m.b == null ? '⚑ ' : '⟲ ', when(m)), h('span', {}, m.text))));
  }

  /** Відмітки під назвою уроку в списку. */
  function traces(x) {
    if (!x) return null;
    const bits = [x.note ? t('нотатка') : '', x.marks.length ? t('закладок: {n}', { n: x.marks.length }) : ''].filter(Boolean);
    return bits.length ? h('em', {}, bits.join(' · ')) : null;
  }

  function list(stay = false) {
    if (cur) { savePos(); my.sharePlace(); }
    free();
    cur = null;
    hooks.play(null);
    const place0 = my.at();
    const last = lessons.find((l) => l.id === place0?.lesson);
    view.open ??= new Set([(last ?? lessons[0])?.module]);
    const y = stay ? window.scrollY : view.y;
    afterJob = () => { if (el.isConnected) list(true); };
    // Поки людина друкує в пошуку, список не чіпаємо
    onNews = () => { if (el.isConnected && !el.contains(document.activeElement?.closest('input'))) list(true); };
    paintJob();
    const body = h('div', {});
    const all = my.everything();
    const mineOf = new Map(all.map((x) => [x.lesson, x]));
    const marked = all.some((x) => x.again);
    if (!marked && view.only === 'again') view.only = 'all';

    function paintBody() {
      const q = view.q.trim().toLocaleLowerCase('uk');
      const has = (l, x) => !q || [l?.title ?? x?.title, l?.section, x?.note, ...(x?.marks ?? []).map((m) => m.text)].some((s) => s?.toLocaleLowerCase('uk').includes(q));
      if (view.tab === 'mine') {
        const found = all.filter((x) => has(lessons.find((l) => l.id === x.lesson), x));
        body.replaceChildren(...(found.length ? found.map((x) => mineRow(x, lessons.find((l) => l.id === x.lesson)))
          : [h('p', { class: 'cr-none' }, q ? t('Нічого не знайдено') : t('Тут збираються твої закладки, куски й нотатки з усіх уроків. Закладку ставить кнопка під відео.'))]));
        return;
      }
      const fits = lessons.filter((l) => has(l, mineOf.get(l.id)) && (view.only === 'all' || (view.only === 'play' ? info(l).kind === 'play' : mineOf.get(l.id)?.again)));
      const narrow = q || view.only !== 'all';
      const groups = fits.reduce((m, l) => m.set(l.module, [...(m.get(l.module) ?? []), l]), new Map());
      body.replaceChildren(...[...groups].map(([name, items]) => {
        let section = null;
        const box = h('details', { class: 'cr-mod', open: narrow || view.open.has(name) }, h('summary', {}, name || t('Без папки'), h('small', {}, items.some((l) => l.saved) ? '⤓ ' : '', items.some(seen) ? `✓ ${items.filter(seen).length}/${items.length}` : String(items.length))),
          narrow ? null : storeRow(items, name.split(' · ')[0] || t('Уроки')),
          items.flatMap((l) => {
            const head = l.section !== section && l.section ? h('h3', {}, l.section) : null;
            section = l.section;
            const kind = info(l).kind;
            const x = mineOf.get(l.id);
            return [head, h('button', { type: 'button', class: `cr-row${kind === 'skip' ? ' dim' : ''}`, onclick: () => show(l) }, h('span', {}, seen(l) ? h('b', { class: 'cr-seen', 'aria-label': t('Пройдено') }, '✓ ') : null, l.title, traces(x)),
              x?.again ? badge('again', t('Повернутися')) : kind ? badge(kind, t(KINDS[kind])) : null)].filter(Boolean);
          }));
        if (!narrow) box.addEventListener('toggle', () => { if (box.open) view.open.add(name); else view.open.delete(name); });
        return box;
      }), ...(fits.length ? [] : [h('p', { class: 'cr-none' }, t('Нічого не знайдено'))]));
    }

    const tabs = chips([['all', t('Уроки')], ['mine', all.length ? t('Моє · {n}', { n: all.length }) : t('Моє')]], view.tab, (v) => { view.tab = v; only.hidden = v === 'mine' || !only.childElementCount; paintBody(); });
    tabs.classList.add('segmented');
    const kinds = [['all', t('Усі')], ...(lessons.some((l) => info(l).kind === 'play') ? [['play', t('Де грати')]] : []), ...(marked ? [['again', t('Повернутися')]] : [])];
    const only = kinds.length > 1 ? chips(kinds, view.only, (v) => { view.only = v; paintBody(); }) : h('div', {});
    only.classList.add('cr-only');
    only.hidden = view.tab === 'mine' || !only.childElementCount;
    const find = h('input', { type: 'search', class: 'cr-find', placeholder: t('Пошук: назва, нотатка, закладка'), 'aria-label': t('Пошук уроку'), oninput: () => { view.q = find.value; paintBody(); } });
    find.value = view.q;
    paintBody();
    el.replaceChildren(...[
      h('div', { class: 'cr-head' }, h('button', { type: 'button', class: 'btn mini', onclick: hooks.close }, t('← Курси')), h('h2', {}, t('Блюз: уроки з відео'))),
      jobBox,
      last ? h('button', { type: 'button', class: 'btn primary cr-go', onclick: () => show(last) }, t('Продовжити: {name}', { name: last.title }))
        : place0 ? h('p', { class: 'cr-none' }, t('Останній урок — «{name}», але його немає на пристрої', { name: place0.title })) : null,
      allRow(), tabs, find, only, body,
      driveRow(),
      h('div', { class: 'cr-foot' }, phone() ? h('button', { type: 'button', class: 'btn mini', onclick: async () => { if (await addFiles()) list(true); } }, t('Додати файли')) : null,
        inFolder.length || !handle ? null : h('button', { type: 'button', class: 'btn mini quiet', onclick: () => reopen(false) }, t('Відкрити папку з відео')),
        h('button', { type: 'button', class: 'btn mini quiet', onclick: () => reopen(true) }, handle || inFolder.length ? t('Інша папка') : t('Вибрати папку з відео'))),
    ].filter(Boolean));
    window.scrollTo(0, y);
  }

  /** Телефон, відкрита папка чи флешка: забрати все одним дотиком. */
  function allRow() {
    const rest = lessons.filter((l) => !l.saved);
    const modules = new Set(rest.map((l) => l.module)).size;
    if (!phone() || !inFolder.length || !rest.length || job) return null;
    return h('div', { class: 'cr-store' }, h('span', {}, t('Не збережено уроків: {n}. Після збереження папка чи флешка не потрібна.', { n: rest.length })),
      h('button', { type: 'button', class: 'btn mini', onclick: () => keepLessons(rest, modules > 1 ? t('Усі уроки') : t('Уроки'), [...sounds, ...pics]) }, t('Зберегти все')));
  }

  /** Чи дійдуть закладки до іншого пристрою: кнопка лише тоді, коли треба щось зробити. */
  function driveRow() {
    const { state } = sync.status;
    if (state === 'unconfigured') return null;
    const need = state === 'off' || state === 'auth';
    return h('div', { class: 'cr-drive' }, h('span', {}, need ? t('Щоб місце, закладки й нотатки були і на телефоні, і на комп’ютері, потрібен Google Диск. Відео туди не потрапляє.') : t('Місце, закладки й нотатки — у копії на Диску, спільні для твоїх пристроїв')),
      need ? h('button', { type: 'button', class: 'btn mini', onclick: () => sync.connect().then(() => { if (!cur) list(true); }, (err) => toast(err.message)) }, state === 'off' ? t('Підключити') : t('Увійти')) : null);
  }

  async function reopen(fresh) {
    try { if (await openFolder(fresh)) list(); } catch (err) { console.error(err); toast(t('Папка не відкрилася')); }
  }

  /** mark — відкрити на закладці чи куску, інакше — де зупинилися. */
  async function show(l, mark = null) {
    const mineAsk = ++ask;
    if (cur) { savePos(); my.sharePlace(); } else view.y = window.scrollY;
    let file;
    try { file = await l.file(); } catch { toast(t('Файл не відкривається: його перейменовано чи видалено')); return; }
    if (mineAsk !== ask) return;
    free();
    cur = l;
    loop = null;
    const start = mark?.a ?? my.pos(l.id); // до setPlace: воно позначить урок найсвіжішим
    lastPos = Math.floor(start);
    my.setPlace(l.id, l.title, lastPos);
    const about = info(l);
    const at = lessons.findIndex((x) => place(x) === place(l));

    video = h('video', { class: 'cr-video', playsinline: true, controls: true, preload: 'metadata' });
    const player = video;
    keepVolume(player, 'video');
    player.src = url(file);
    player.addEventListener('loadedmetadata', () => { if (start) player.currentTime = start; if (mark) player.play().catch(() => {}); }, { once: true });
    player.addEventListener('error', async () => {
      if (player !== video) return;
      // Інколи завантажувач зберігає потік MPEG-TS під назвою .mp4: у ньому кожні 188 байтів — 0x47
      const head = new Uint8Array(await file.slice(0, 189).arrayBuffer().catch(() => new ArrayBuffer(0)));
      toast(head[0] === 0x47 && head[188] === 0x47 ? t('Цей файл — не mp4, а потік TS. Його треба перетворити на mp4') : t('Браузер не може відтворити це відео'), { timeout: 8000 });
    });
    player.addEventListener('play', () => { clearTimeout(rest); hooks.quiet(); sound?.pause(); cancelAnimationFrame(frame); watch(); });
    player.addEventListener('seeked', () => { if (player === video && player.paused) savePos(); });
    player.addEventListener('pause', () => { if (player !== video) return; savePos(); clearTimeout(rest); rest = setTimeout(() => my.sharePlace(), 20000); });

    const turn = () => { if (loop && !player.paused && (player.currentTime >= loop.b || player.currentTime < loop.a - 0.3)) player.currentTime = loop.a; };
    // Запасний хід: коли екран малюється рідко або вкладка у фоні, кадрів для watch немає
    player.addEventListener('timeupdate', turn);
    const passed = h('button', { type: 'button', class: 'btn lr-done', onclick: () => pass() }, t('✓ Пройдено'));
    const paintPassed = () => { passed.classList.toggle('on', seen(l)); passed.setAttribute('aria-pressed', String(seen(l))); };
    async function pass() { try { await toggleDone(`video/${l.id}`); } catch { toast(t('Не збереглося')); } paintPassed(); }
    paintPassed();
    // Додивився до кінця — позначка ставиться сама
    player.addEventListener('ended', () => { if (!seen(l)) pass().then(() => { if (seen(l)) toast(t('Урок пройдено')); }); });
    function watch() {
      if (player !== video || player.paused) return;
      turn();
      if (Date.now() - saved > 5000) { saved = Date.now(); savePos(); }
      frame = requestAnimationFrame(watch);
    }

    // Закладки й повтор куска
    let a = mark?.b == null ? null : mark.a;
    let b = mark?.b ?? null;
    if (b != null) loop = { a, b };
    const markBox = h('div', { class: 'cr-marks' });
    const btnA = h('button', { type: 'button', onclick: () => edge('a') });
    const btnB = h('button', { type: 'button', onclick: () => edge('b') });
    const btnL = h('button', { type: 'button', onclick: () => { loop = loop ? null : a != null && b != null ? { a, b } : null; if (loop) player.currentTime = a; paintCut(); } }, mode('loop', t('Повтор')));
    const btnS = h('button', { type: 'button', onclick: () => {
      if (!my.marks(l.id).some((c) => c.a === a && c.b === b)) my.addMark({ lesson: l.id, title: l.title, a, b });
      paintCut();
    } }, mode('save', t('Зберегти')));
    // Рука тягнеться до кнопки пізніше, ніж пролунало потрібне
    const flag = () => { my.addMark({ lesson: l.id, title: l.title, a: Math.max(0, Math.round((player.currentTime - 2) * 10) / 10) }); paintCut(); toast(t('Закладку поставлено')); };
    const goMark = (c) => { if (c.b == null) loop = null; else { a = c.a; b = c.b; loop = { a, b }; } player.currentTime = c.a; player.play().catch(() => {}); paintCut(); };
    function edge(which) {
      const now = Math.round(player.currentTime * 10) / 10;
      if (which === 'a') { a = now; if (b != null && b <= a + 0.4) b = null; } else if (a == null) a = Math.max(0, now - 5);
      if (which === 'b') { if (now <= a + 0.4) { toast(t('Кінець має бути після початку')); return; } b = now; }
      loop = b != null ? { a, b } : null;
      if (loop && which === 'b') player.currentTime = a;
      paintCut();
    }
    function paintCut() {
      btnA.replaceChildren(...mode('from', a == null ? t('Початок') : clock(a)));
      btnA.setAttribute('aria-label', a == null ? t('Початок') : t('Від {x}', { x: clock(a) }));
      btnB.replaceChildren(...mode('to', b == null ? t('Кінець') : clock(b)));
      btnB.setAttribute('aria-label', b == null ? t('Кінець') : t('До {x}', { x: clock(b) }));
      btnL.disabled = btnS.disabled = a == null || b == null;
      btnL.setAttribute('aria-pressed', String(Boolean(loop)));
      const all = [...(about.cuts ?? []).map((c) => ({ ...c, text: c.name })), ...my.marks(l.id)];
      // Перемалювали під час підпису — повернути курсор на місце
      const typed = markBox.contains(document.activeElement) && document.activeElement.dataset.id ? { id: document.activeElement.dataset.id, at: document.activeElement.selectionStart } : null;
      markBox.hidden = !all.length;
      markBox.replaceChildren(...all.map((c) => {
        const on = Boolean(loop) && loop.a === c.a && loop.b === c.b;
        const text = c.id ? h('input', { type: 'text', 'data-id': c.id, maxlength: 120, placeholder: t('Підпис'), 'aria-label': t('Підпис: {x}', { x: when(c) }), oninput: () => my.editMark(c, text.value) }) : h('span', {}, c.text);
        if (c.id) text.value = c.text ?? '';
        return h('div', { class: `cr-mark${on ? ' on' : ''}` },
          h('button', { type: 'button', 'aria-pressed': String(on), onclick: () => goMark(c) }, c.b == null ? '⚑ ' : '⟲ ', when(c)), text,
          c.id ? h('button', { type: 'button', class: 'x', 'aria-label': t('Прибрати: {x}', { x: when(c) }), onclick: async () => {
            const old = { ...c, text: text.value };
            await my.dropMark(c);
            paintCut();
            toast(t('Прибрано'), { action: t('Повернути'), onAction: () => { my.restoreMark(old); if (cur === l) paintCut(); } });
          } }, '✕') : null);
      }));
      const field = typed && markBox.querySelector(`[data-id="${CSS.escape(typed.id)}"]`);
      if (field) { field.focus({ preventScroll: true }); field.setSelectionRange(typed.at, typed.at); }
    }
    paintCut();
    keys = { m: flag, a: () => edge('a'), b: () => edge('b'), l: () => { if (!btnL.disabled) btnL.click(); } };

    // Швидкість — як у минулому уроці; default — бо завантаження файла скидає playbackRate до неї
    const SPEEDS = ['0.5', '0.75', '1', '1.25', '1.5', '1.75', '2'];
    const setSpeed = (v) => { player.defaultPlaybackRate = player.playbackRate = Number(v); };
    let last = null;
    try { last = localStorage.getItem('music-gear:speed-video'); } catch { /* звичайна */ }
    const rate = SPEEDS.includes(last) ? last : '1';
    setSpeed(rate);
    const speed = chips(SPEEDS.map((x) => [x, x]), rate, (v) => { setSpeed(v); try { localStorage.setItem('music-gear:speed-video', v); } catch { /* не збереглася — не біда */ } });
    speed.classList.add('segmented');

    // Вправи до уроку
    const drills = about.play ?? [];
    const drillRow = drills.length ? h('div', { class: 'cr-drills' }, drills.map((d, i) => h('button', { type: 'button', 'aria-pressed': String(!i), onclick: (e) => {
      drillRow.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === e.currentTarget)));
      hooks.play(d.to);
    } }, d.name))) : null;

    const mates = backings(l);
    const track = h('div', { class: 'cr-track' });
    const playTrack = async (s) => {
      let f;
      try { f = await s.file(); } catch { toast(t('Файл не відкривається: його перейменовано чи видалено')); return; }
      if (cur !== l) return;
      sound?.pause();
      const mySound = h('audio', { controls: true, loop: repeat });
      keepVolume(mySound, 'track');
      sound = mySound;
      mySound.src = url(f);
      mySound.addEventListener('play', () => { player.pause(); hooks.quiet(); });
      const again = h('button', { type: 'button', 'aria-pressed': String(repeat), onclick: () => { repeat = !repeat; mySound.loop = repeat; again.setAttribute('aria-pressed', String(repeat)); } }, t('↻ Повтор'));
      track.replaceChildren(h('p', {}, s.style ? [s.style, s.key && keyName(s.key), s.from].filter(Boolean).join(' · ') : s.name.replace(SOUND, '')), mySound, h('div', { class: 'cr-drills' }, again));
      mySound.play().catch(() => {});
    };
    const backing = sounds.length ? h('div', { class: 'cr-box' }, h('h3', {}, t('Мінус')), h('div', { class: 'cr-drills' },
      mates.map((s) => h('button', { type: 'button', onclick: () => playTrack(s) }, `▶ ${s.name.replace(SOUND, '')}`)),
      h('button', { type: 'button', onclick: () => hooks.choose(l, playTrack) }, mates.length ? t('Інший стиль') : t('Вибрати мінус'))), track) : null;

    // Табулатури й схеми з теки модуля
    const { own: myPics, rest: morePics } = picsOf(l);
    const pic = (p) => {
      const img = h('img', { alt: p.name.replace(PIC, ''), loading: 'lazy' });
      p.file().then((f) => { if (cur === l) img.src = url(f); }, () => img.remove());
      return img;
    };
    const more = morePics.length ? h('details', {}, h('summary', {}, myPics.length ? t('Ще з цього модуля: {n}', { n: morePics.length }) : t('Картинки модуля: {n}', { n: morePics.length }))) : null;
    // Чужі картинки малюємо лише тоді, коли їх справді відкрили
    more?.addEventListener('toggle', () => { if (more.open && more.childElementCount === 1) more.append(...morePics.map((p) => h('figure', {}, h('figcaption', {}, p.id.replace(PIC, '').replace(/^.*?материалы - /, '')), pic(p)))); });
    const sheets = myPics.length || more ? h('div', { class: 'cr-box cr-pics' }, h('h3', {}, t('Табулатури й схеми уроку')), myPics.map(pic), more) : null;

    const note = h('textarea', { rows: 3, placeholder: t('Що вийшло, що ні, на якому ладу'), 'aria-label': t('Моя нотатка'), oninput: () => my.setNote(l.id, l.title, note.value) });
    note.value = my.note(l.id);
    const back = h('button', { type: 'button', class: 'cr-again', onclick: () => { my.setAgain(l.id, l.title, !my.again(l.id)); paintBack(); } }, mode('later', t('Повернутися')));
    const paintBack = () => back.setAttribute('aria-pressed', String(my.again(l.id)));
    paintBack();
    // З іншого пристрою прийшло нове: оновити все, крім поля, у якому зараз друкують
    onNews = () => {
      if (cur !== l) return;
      if (document.activeElement !== note) note.value = my.note(l.id);
      paintCut();
      paintBack();
    };

    // Один урок: спробувати або взяти лише потрібне
    const own = h('div', { class: 'cr-box cr-own' });
    const paintOwn = () => {
      const now = lessons.find((x) => place(x) === place(l));
      if (!now) { list(); return; }
      own.replaceChildren(...[storeRow([now], t('Урок'))].filter(Boolean));
      own.hidden = !own.childElementCount;
    };
    // Прибрали урок, що на екрані, — відео вже нема звідки брати
    afterJob = () => { if (!el.isConnected || cur !== l) return; if (l.saved && !inApp.some((f) => place(f) === place(l))) list(); else paintOwn(); };
    paintOwn();
    paintJob();

    const step = (d, label) => { const to = lessons[at + d]; return h('button', { type: 'button', class: `btn${d > 0 ? ' primary' : ''}`, disabled: !to, onclick: () => show(to) }, label); };
    el.replaceChildren(...[
      h('div', { class: 'cr-head' }, h('button', { type: 'button', class: 'btn mini', onclick: () => list() }, t('← Уроки')), h('h2', {}, l.title), about.kind ? h('small', { class: about.kind }, mode(about.kind, t(KINDS[about.kind]))) : null),
      jobBox,
      player,
      speedBox(speed, t('Швидкість відео')),
      h('div', { class: 'cr-loop cr-six' }, h('button', { type: 'button', 'aria-label': t('На 5 секунд назад'), title: t('На 5 секунд назад'), onclick: () => jump(-5) }, mode('back5')), btnA, btnB, btnL, btnS,
        h('button', { type: 'button', onclick: flag }, mode('flag', t('Закладка')))),
      markBox,
      about.points?.length ? h('div', { class: 'cr-box' }, h('h3', {}, t('Коротко')), h('ul', { class: 'lr-list' }, about.points.map((p) => h('li', {}, p.at == null ? p.text : h('button', { type: 'button', class: 'cr-at', onclick: () => { loop = null; paintCut(); player.currentTime = p.at; player.play(); } }, h('b', {}, clock(p.at)), ' ', p.text))))) : null,
      sheets,
      drillRow ? h('div', { class: 'cr-box' }, h('h3', {}, t('Зіграти')), drillRow) : null,
      backing,
      h('div', { class: 'cr-box' }, h('div', { class: 'cr-note' }, h('h3', {}, t('Моя нотатка')), back), note),
      own,
      passed,
      h('div', { class: 'cr-next' }, step(-1, t('← Попередній')), step(1, t('Далі →'))),
    ].filter(Boolean));
    hooks.play(drills[0]?.to ?? null);
    window.scrollTo(0, 0);
  }

  const jump = (d) => { if (video) video.currentTime = Math.max(0, video.currentTime + d); };
  let keys = {};
  const typing = (e) => e.target.closest?.('input, textarea, select') || document.querySelector('.sheet');
  /** Клавіші комп'ютера: пробіл, стрілки, A і B — краї куска, L — повтор, M — закладка. true — оброблено. */
  function key(e) {
    if (!video || typing(e) || e.repeat && e.key === ' ') return false;
    const act = { Space: () => (video.paused ? video.play() : video.pause()), ArrowLeft: () => jump(-5), ArrowRight: () => jump(5), KeyA: keys.a, KeyB: keys.b, KeyL: keys.l, KeyM: keys.m }[e.code];
    // На самому відео пробіл і стрілки вже обробляє браузер
    if (!act || (e.target === video && !e.code.startsWith('Key'))) return false;
    e.preventDefault();
    act();
    return true;
  }
  const deaf = my.onRemote(() => onNews());
  list();
  /** Одразу до уроку, на якому зупинилися. */
  const go = () => { const l = resume()?.lesson; if (l) show(l); };
  return { el, key, resume: go, pause: () => { video?.pause(); sound?.pause(); }, close: () => { savePos(); my.sharePlace(); free(); cur = null; deaf(); onJob = () => {}; } };
}
