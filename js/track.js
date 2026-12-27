// «Мінус»: грати під власний трек. Повільніше без зміни висоти, повтор куска, запис себе поверх; гриф їде в тональність мінуса
import { chips, confirmSheet, h, mode, selectOptions, selectPicker, sheet, speedBox, toast } from './ui.js';
import { t } from './i18n.js';
import { mine } from './mine.js';
import * as my from './course-notes.js';
import { addFiles, dropTracks, keepTracks, library, needsFolder, phone, reach, watchFiles } from './course.js';
import { advise, keyName, neckKey, readKey, ROOTS } from './backing.js';
import { audio } from './guitar-sound.js';
import { metalTracks } from './metal-tracks.js';
import { openMic, share } from './recorder.js';

const KEY = 'music-gear:track';
const saved = { id: '', vol: 0.8, rate: 1, lag: 0, shut: [] };
try { Object.assign(saved, JSON.parse(localStorage.getItem(KEY)) ?? {}); } catch { /* з початку */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* не збереглося — не біда */ } };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const MAX = 300; // запис поверх мінуса, секунд: він живе в пам'яті

/** Доповнити назву файла виміряним темпом і тим, що людина виправила сама. */
function full(x) {
  const about = mine()?.tracks?.[x.id] ?? {};
  const own = my.track(x.id);
  return { ...x, bpm: own?.bpm ?? x.bpm ?? about.bpm ?? null, key: readKey(own?.key) ?? x.key, doubt: !own?.key && Boolean(about.doubt) };
}
const all = async () => [...await library(), ...metalTracks()].map(full);
const title = (x) => x.style || x.id;
const facts = (x) => [x.key ? keyName(x.key) + (x.doubt ? '?' : '') : t('тональність?'), x.bpm ? `≈${x.bpm}` : t('темп?')].join(' · ');

// ---------- відтворення ----------

// Елемент не чіпляємо до сторінки: екран перемальовують, а музика має йти далі
const el = new Audio();
el.loop = true;
el.preservesPitch = true;
let gain = null;
let now = null; // вибраний мінус
let link = '';
let asked = '';
let cut = { a: null, b: null, on: false };
let frame = 0;
let wake = null;
let before = () => {}; // перед стартом: зупинити приклад і відео
let rec = null; // запис іде
let take = null;
let voice = null; // грає запис

export const playing = () => !el.paused;

function wire() {
  const ctx = audio();
  if (!gain) {
    gain = new GainNode(ctx, { gain: saved.vol });
    new MediaElementAudioSourceNode(ctx, { mediaElement: el }).connect(gain).connect(ctx.destination);
  }
  return ctx;
}

async function load(x) {
  if (now?.id === x.id && link) { now = x; return true; }
  let file;
  asked = x.id;
  if (x.built) toast(t('Застосунок грає мінус — кілька секунд…'));
  try { file = await x.file(); } catch { toast(t('Файл не відкривається: його перейменовано чи видалено')); return false; }
  if (asked !== x.id) return false; // поки готувався, вибрали інший
  stop();
  if (link) URL.revokeObjectURL(link);
  link = URL.createObjectURL(file);
  el.src = link;
  el.defaultPlaybackRate = el.playbackRate = saved.rate;
  now = x;
  cut = { a: null, b: null, on: false };
  take = null;
  saved.id = x.id;
  keep();
  return true;
}

async function start() {
  before();
  wire();
  try { await el.play(); } catch (err) { if (err.name !== 'AbortError') toast(t('Браузер не може відтворити цей файл')); }
}

const turn = () => { if (cut.on && !rec && !voice && (el.currentTime >= cut.b || el.currentTime < cut.a - 0.3)) el.currentTime = cut.a; };
function follow() { cancelAnimationFrame(frame); if (el.paused) return; turn(); tick(); frame = requestAnimationFrame(follow); }
el.addEventListener('play', () => {
  follow();
  paint();
  // Руки зайняті гітарою — екран не має гаснути
  navigator.wakeLock?.request('screen').then((w) => { wake?.release(); if (el.paused) w.release(); else wake = w; }).catch(() => {});
});
el.addEventListener('pause', () => { wake?.release(); wake = null; paint(); });
// Кадрів у тлі немає — повтор тримає ця подія
el.addEventListener('timeupdate', () => { turn(); tick(); });
el.addEventListener('ended', () => { if (rec) finish(); else quietVoice(); paint(); });
el.addEventListener('error', () => { if (link) toast(t('Браузер не може відтворити цей файл')); });
el.addEventListener('loadedmetadata', () => tick());

/** Тиша: пауза, а запис, що йде, скасувати. */
export function stop() {
  if (rec) { rec.dropped = true; rec.mic?.cancel(); clearInterval(rec.timer); rec = null; el.loop = true; paint(); }
  quietVoice();
  el.pause();
}
export const toggle = () => { if (rec) { finish(); return; } if (el.paused) { quietVoice(); start(); } else stop(); };
export const loaded = () => Boolean(link);
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

// ---------- запис себе поверх мінуса ----------

/** Де початок мінуса на годиннику звуку: медіана кількох вимірів, бо окремий тремтить. */
function anchor(ctx, marks) {
  const list = marks.map((m) => m.media / saved.rate - m.at).sort((a, b) => a - b);
  return list[Math.floor(list.length / 2)];
}
const lagOf = (ctx) => (ctx.outputLatency || 0) + (ctx.baseLatency || 0);

async function record() {
  stop();
  before();
  const ctx = wire();
  const mineRec = { dropped: false, marks: [], timer: 0, mic: null };
  rec = mineRec;
  paint();
  try { mineRec.mic = await openMic(ctx); } catch (err) {
    if (rec === mineRec) rec = null;
    paint();
    toast(t({ NotAllowedError: 'Немає доступу до мікрофона — дозволь його в налаштуваннях сайту', NotFoundError: 'Мікрофон не знайдено' }[err.name] ?? 'Мікрофон не відкрився'));
    return;
  }
  if (mineRec.dropped) { mineRec.mic.cancel(); return; }
  el.loop = false;
  if (cut.on) el.currentTime = cut.a; else if (el.duration - el.currentTime < 5) el.currentTime = 0;
  mineRec.from = el.currentTime;
  const t0 = ctx.currentTime;
  try { await el.play(); } catch { stop(); toast(t('Браузер не може відтворити цей файл')); return; }
  mineRec.timer = setInterval(() => {
    if (el.currentTime > mineRec.from + 0.1) mineRec.marks.push({ media: el.currentTime, at: ctx.currentTime });
    if (ctx.currentTime - t0 > MAX) finish();
    tick();
  }, 100);
  paint();
}

async function finish() {
  const mineRec = rec;
  if (!mineRec?.mic || mineRec.ending) return;
  mineRec.ending = true;
  clearInterval(mineRec.timer);
  const ctx = audio();
  const lag = lagOf(ctx);
  const got = await mineRec.mic.stop();
  if (mineRec.dropped) return;
  rec = null;
  el.loop = true;
  el.pause();
  if (mineRec.marks.length < 20 || !got.y.length) toast(t('Запис закороткий — зіграй хоча б такт'));
  else {
    const peak = got.y.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const buffer = new AudioBuffer({ length: got.y.length, numberOfChannels: 1, sampleRate: got.sr });
    buffer.copyToChannel(got.y, 0);
    take = { ...got, buffer, from: mineRec.from, rate: saved.rate, zero: anchor(ctx, mineRec.marks), lag, gain: Math.min(20, 0.8 / (peak || 1)), name: title(now) };
  }
  paint();
}

function quietVoice() { voice?.stop(); voice = null; }

/** Послухати себе; both — разом із мінусом, від того самого місця. */
async function hear(both) {
  stop();
  before();
  const ctx = wire();
  const src = new AudioBufferSourceNode(ctx, { buffer: take.buffer });
  src.connect(new GainNode(ctx, { gain: take.gain })).connect(ctx.destination);
  const me = { stop: () => { me.off = true; clearInterval(me.timer); try { src.stop(); } catch { /* ще не почав */ } src.disconnect(); } };
  voice = me;
  src.onended = () => { if (voice === me) { voice = null; if (both) el.pause(); paint(); } };
  // Мікрофон чув гітару із запізненням: стільки ж відрізаємо
  const lag = take.lag + saved.lag;
  const at = (media) => Math.max(0, media / take.rate - take.zero - take.t0 + lag);
  if (!both) { src.start(0, at(take.from)); paint(); return; }
  saved.rate = el.playbackRate = el.defaultPlaybackRate = take.rate;
  el.currentTime = take.from;
  const marks = [];
  try { await el.play(); } catch { stop(); return; }
  if (me.off) return;
  me.timer = setInterval(() => {
    if (el.currentTime > take.from + 0.02) marks.push({ media: el.currentTime, at: ctx.currentTime });
    if (marks.length < 7) return;
    clearInterval(me.timer);
    const when = ctx.currentTime + 0.04;
    src.start(when, at((anchor(ctx, marks) + when) * take.rate));
  }, 25);
}

// ---------- вибір мінуса ----------

const FAMILIES = [['blues', 'Блюз'], ['metal', 'Метал'], ['more', 'Рок, фанк, кантрі'], ['other', 'Інші']];
const familyOf = (x) => (x.beat === 'metal' ? 'metal' : ['slow', 'shuffle', 'straight'].includes(x.beat) || /блюз/i.test(x.style) ? 'blues' : x.beat ? 'more' : 'other');

/** Шторка: «Радимо» з причиною, далі родини стилів, у рядку стилю — його мінуси. want — про вправу; module — номер модуля уроку. */
export async function choose({ want = null, module = '', onPick }) {
  if (needsFolder()) { try { await reach(); } catch (err) { console.error(err); toast(t('Папка не відкрилася')); } }
  const box = h('div', { class: 'tr-list' });
  let off = () => {};
  let close = () => {};
  const row = (x, why = '') => h('button', { type: 'button', class: `tr-row${x.id === now?.id ? ' on' : ''}`, onclick: () => { close(); onPick(x); } },
    h('b', {}, title(x)), h('span', {}, facts(x)), h('small', {}, why || [x.built ? t('грає застосунок') : x.from, x.doubt ? t('тональність звір з гітарою') : ''].filter(Boolean).join(' · ')));
  const pickBtn = (x, twin) => h('button', { type: 'button', class: `tr-pick${x.id === now?.id ? ' on' : ''}`, 'aria-label': `${title(x)}, ${facts(x)}`, title: x.built ? t('грає застосунок') : x.from || null, onclick: () => { close(); onPick(x); } },
    h('b', {}, x.key ? keyName(x.key) + (x.doubt ? '?' : '') : t('тональність?')), h('span', {}, x.bpm ? String(x.bpm) : t('темп?')), twin && x.from ? h('small', {}, x.from) : null);
  /** Родина: рядок на стиль, кнопка на мінус. Без упізнаного стилю — звичайні рядки з назвою файла. */
  function family(k, list) {
    const by = list.reduce((m, x) => m.set(title(x), [...(m.get(title(x)) ?? []), x]), new Map());
    const box = h('details', { class: 'tr-fam', open: !saved.shut.includes(k) }, h('summary', {}, t(FAMILIES.find(([x]) => x === k)[1]), h('small', {}, String(list.length))),
      k === 'other' ? list.map((x) => row(x)) : [...by].sort(([a], [b]) => a.localeCompare(b, 'uk')).map(([name, l]) => h('div', { class: 'tr-style' }, h('span', {}, name.replace(/^Метал · ./, (m) => m.at(-1).toUpperCase())),
        h('div', {}, l.sort((a, b) => (a.bpm ?? 999) - (b.bpm ?? 999)).map((x) => pickBtn(x, l.some((y) => y !== x && facts(y) === facts(x))))))));
    box.addEventListener('toggle', () => { saved.shut = [...saved.shut.filter((x) => x !== k), ...(box.open ? [] : [k])]; keep(); });
    return box;
  }
  async function draw() {
    const list = await all();
    const tips = want ? advise(list, want) : list.filter((x) => module && x.modules.includes(module)).map((x) => ({ track: x, why: ['з цього модуля'] }));
    // Родина з порад — перша, далі як у списку; порожніх немає
    const first = tips.length ? familyOf(tips[0].track) : '';
    const families = FAMILIES.map(([k]) => k).sort((a, b) => (b === first) - (a === first)).map((k) => [k, list.filter((x) => familyOf(x) === k)]).filter(([, l]) => l.length);
    const inApp = list.filter((x) => x.saved);
    const size = (n) => t('{n} МБ', { n: Math.max(1, Math.round(n / 1e6)) });
    const loose = phone() ? list.filter((x) => !x.saved && !x.built) : [];
    box.replaceChildren(...[
      list.every((x) => x.built) ? h('p', {}, t('Своїх мінусів ще немає, метал застосунок грає сам. Додай mp3: назва «Шафл - A - 105.mp3» підкаже стиль, тональність і темп.')) : null,
      tips.length ? h('h3', {}, t('Радимо')) : null, ...tips.map(({ track, why }) => row(track, why.map((w) => t(w)).join(' · '))),
      want && list.length && !tips.length ? h('p', { class: 'muted small' }, want.fixed ? t('Готових порад немає: ця вправа стоїть у {k}, а перевірених мінусів, що їй пасують, немає.', { k: ROOTS[(want.root + 3) % 12] }) : t('Порад немає: у мінусів невідомі темп або тональність. Їх можна вказати після вибору.')) : null,
      ...families.map(([k, l]) => family(k, l)),
      h('div', { class: 'tr-foot' },
        inApp.length ? h('span', {}, t('У застосунку: {n} · {x}', { n: inApp.length, x: size(inApp.reduce((n, x) => n + x.size, 0)) })) : null,
        loose.length ? h('button', { type: 'button', class: 'btn mini', onclick: () => keepTracks() }, t('Зберегти в застосунку')) : null,
        inApp.length ? h('button', { type: 'button', class: 'btn mini quiet', onclick: () => confirmSheet(t('Прибрати мінуси?'), t('Файли зникнуть із застосунку. Мінуси збережених уроків і твої файли в папці лишаться.'), t('Прибрати'), () => dropTracks().catch((err) => { console.warn(err); toast(t('Не все вдалося прибрати')); })) }, t('Прибрати')) : null,
        h('button', { type: 'button', class: 'btn mini', onclick: () => addFiles() }, t('Додати мінуси'))),
    ].filter(Boolean));
  }
  await draw();
  off = watchFiles(() => draw());
  close = sheet(t('Мінус'), box, { onClose: () => off() });
}

/** Тональність і темп: у назві файла їх може не бути або вони хибні. */
function editFacts() {
  const x = now;
  const root = h('select', {}, selectOptions(ROOTS.map((r, i) => [String((i + 9) % 12), r]), x.key ? String(x.key.root) : '9'));
  const rootBox = h('div', {}, root);
  selectPicker(root, t('Тоніка'));
  const mode = chips([['', t('Мажор чи блюз')], ['m', t('Мінор')]], x.key?.minor ? 'm' : '');
  mode.classList.add('segmented');
  const bpm = h('input', { type: 'number', inputmode: 'numeric', min: 30, max: 260, value: x.bpm ?? '', 'aria-label': t('Темп') });
  let taps = [];
  const tap = h('button', { type: 'button', class: 'btn', onclick: (e) => {
    const at = e.timeStamp;
    taps = taps.length && at - taps[taps.length - 1] > 2500 ? [at] : [...taps, at].slice(-9);
    if (taps.length < 4) return;
    const gaps = taps.slice(1).map((v, i) => v - taps[i]).sort((a, b) => a - b);
    bpm.value = Math.round(60000 / gaps[Math.floor(gaps.length / 2)] / el.playbackRate);
  } }, t('Відбити'));
  const close = sheet(t('Тональність і темп'), h('div', { class: 'tr-edit' },
    h('p', {}, t('Увімкни мінус і знайди на товстій струні ноту, на якій він «удома»: зазвичай нею починається й закінчується коло.')),
    h('label', {}, t('Тоніка')), rootBox, mode, h('label', {}, t('Темп: увімкни мінус і відбий чотири удари або впиши число')), h('div', { class: 'tr-bpm' }, bpm, tap,
      h('button', { type: 'button', class: 'btn', onclick: () => toggle() }, '▶ ❚❚'))), { actions: [h('button', { type: 'button', class: 'btn primary', onclick: () => {
    const n = Math.round(Number(bpm.value));
    if (bpm.value && !(n >= 30 && n <= 260)) { toast(t('Темп — від 30 до 260')); return; }
    my.setTrack(x.id, { key: ROOTS[(Number(root.value) + 3) % 12] + mode.value, ...(bpm.value ? { bpm: n } : {}) });
    now = full(x);
    close();
    aim();
    paint();
  } }, t('Зберегти'))] });
}

// ---------- картка ----------

// Гітару опущено — ту саму ноту мінуса беремо вище по грифу
const onNeck = (root) => (root - (about()?.low ?? 0)) % 12;
let about = () => null; // вправа на екрані: { want, id, name, move(key)|null, key }
let last = null; // id з минулого разу шукаємо в бібліотеці один раз
const card = h('div', { class: 'tr' });
let seek = null;
let time = null;

/** Гриф — у тональність мінуса; під сумнівом чи в незмінній вправі не чіпаємо. */
function aim() {
  const it = about();
  if (now?.key && !now.doubt && it?.move && it.key !== neckKey(onNeck(now.key.root))) it.move(neckKey(onNeck(now.key.root)));
}

async function take1(x) { if (await load(x)) { aim(); paint(); start(); } }

function tick() {
  if (!seek?.isConnected) return;
  if (!seek.matches(':active')) seek.value = el.duration ? el.currentTime / el.duration : 0;
  time.textContent = `${clock(el.currentTime)} / ${clock(el.duration || 0)}`;
}

/** Що зараз під пальцями: чи збігаються лади з мінусом. */
function fitLine() {
  const it = about();
  if (!it) return null;
  if (!now.key || now.doubt) return h('p', {}, now.key ? t('За звуком не певні, що це {k}. Звір з гітарою, тоді гриф стане куди треба.', { k: keyName(now.key) }) : t('Тональність невідома: вкажи її, і гриф стане куди треба.'), ' ', h('button', { type: 'button', class: 'btn mini', onclick: editFacts }, t('Вказати')));
  const name = keyName(now.key);
  if (it.want.fixed ? it.want.root !== now.key.root : it.key !== neckKey(onNeck(now.key.root))) {
    return h('p', { class: 'off' }, it.move ? t('Гриф стоїть у {a}, а мінус — у {b}.', { a: it.low ? t('{a} (звучить {b})', { a: it.key, b: neckKey(it.want.root) }) : it.key, b: name }) : t('Ця вправа — у {a}, мінус — у {b}: ноти не збіжаться.', { a: ROOTS[(it.want.root + 3) % 12], b: name }), ' ',
      h('button', { type: 'button', class: 'btn mini', onclick: () => (it.move ? aim() : it.box(neckKey(onNeck(now.key.root)))) }, it.move ? t('Гриф у {k}', { k: neckKey(onNeck(now.key.root)) }) : t('Бокс у {k}', { k: neckKey(onNeck(now.key.root)) })));
  }
  if (it.want.major && now.key.minor) return h('p', { class: 'off' }, t('У вправі є мажорна терція, а мінус мінорний: ця нота звучатиме фальшиво.'));
  if (it.want.minorChords && !now.key.minor) return h('p', { class: 'off' }, t('У вправі мінорні акорди, а мінус мажорний: разом вони звучатимуть фальшиво.'));
  if (it.want.chord) return h('p', {}, t('Ця фраза — на акорд {c}: грай її, коли мінус приходить на нього.', { c: it.want.chord }));
  return h('p', {}, now.key.minor ? t('Підходить мінорна пентатоніка від {k}.', { k: ROOTS[(onNeck(now.key.root) + 3) % 12] }) : t('Підходить мінорна пентатоніка від {k}. Мажорна — ті самі форми на 3 лади нижче.', { k: ROOTS[(onNeck(now.key.root) + 3) % 12] }));
}

function paint() {
  if (!about()) return;
  document.querySelectorAll('[data-track]').forEach((b) => b.classList.toggle('on', playing()));
  const pickNew = () => choose({ want: about().want, onPick: take1 });
  if (!now) {
    card.replaceChildren(h('button', { type: 'button', class: 'btn', onclick: pickNew }, t('Вибрати мінус')));
    return;
  }
  const it = about();
  const pinned = my.pin(it.id) === now.id;
  const edge = (k) => () => {
    const at = Math.round(el.currentTime * 10) / 10;
    if (k === 'a') { cut.a = at; if (cut.b != null && cut.b <= at + 0.4) cut.b = null; } else if (at <= (cut.a ?? 0) + 0.4) { toast(t('Кінець має бути після початку')); return; } else { cut.a ??= 0; cut.b = at; }
    cut.on = cut.b != null;
    paint();
  };
  const ready = cut.a != null && cut.b != null;
  seek = h('input', { type: 'range', min: 0, max: 1, step: 'any', value: 0, disabled: Boolean(rec), 'aria-label': t('Місце в мінусі'), oninput: () => { if (el.duration) { el.currentTime = seek.value * el.duration; cut.on = false; quietVoice(); } } });
  time = h('span', { class: 'tr-time' });
  const vol = h('input', { type: 'range', min: 0, max: 1, step: 0.05, 'aria-label': t('Гучність мінуса'), oninput: () => { saved.vol = Number(vol.value); if (gain) gain.gain.value = saved.vol; keep(); } });
  vol.value = saved.vol;
  const speed = chips(['0.5', '0.75', '0.9', '1'].map((x) => [x, x]), String(saved.rate), (v) => { stopTake(); saved.rate = Number(v); el.defaultPlaybackRate = el.playbackRate = saved.rate; keep(); });
  speed.classList.add('segmented');
  const nudge = (d) => { saved.lag = Math.round((saved.lag + d) * 1000) / 1000; keep(); hear(true); };
  card.replaceChildren(...[
    h('div', { class: 'tr-top' },
      h('button', { type: 'button', class: 'btn primary', 'aria-label': playing() ? t('Пауза') : t('Грати мінус'), onclick: toggle }, rec ? '■' : playing() ? '❚❚' : '▶'),
      h('button', { type: 'button', class: 'tr-name', disabled: Boolean(rec), onclick: pickNew }, h('b', {}, title(now)), h('small', {}, now.built ? t('грає застосунок') : now.from || t('Інший мінус')), h('i', {}, '▾')),
      h('button', { type: 'button', class: 'tr-key', disabled: Boolean(rec), 'aria-label': t('Тональність і темп'), onclick: editFacts }, facts(now))),
    h('div', { class: 'tr-line' }, seek, time),
    rec ? h('p', { role: 'status' }, rec.mic ? t('Запис іде. ■ — закінчити.') : t('Відкриваю мікрофон…')) : null,
    rec ? null : fitLine(),
    rec ? null : speedBox(speed, t('Швидкість мінуса')),
    rec ? null : h('div', { class: 'cr-loop' }, h('button', { type: 'button', onclick: edge('a') }, mode('from', cut.a == null ? t('Початок') : t('Від {x}', { x: clock(cut.a) }))), h('button', { type: 'button', onclick: edge('b') }, mode('to', cut.b == null ? t('Кінець') : t('До {x}', { x: clock(cut.b) }))),
      h('button', { type: 'button', disabled: !ready, 'aria-pressed': String(cut.on), onclick: () => { cut.on = !cut.on; if (cut.on) el.currentTime = cut.a; paint(); } }, mode('loop', t('Повтор'))),
      h('button', { type: 'button', 'aria-pressed': String(pinned), title: t('Радити цей мінус до цієї вправи першим'), onclick: () => { my.setPin(it.id, pinned ? '' : now.id); paint(); toast(pinned ? t('Відкріплено') : t('Цей мінус тут радитимемо першим')); } }, mode('pin', t('Закріпити')))),
    rec ? null : h('label', { class: 'tr-vol', title: t('Гучність мінуса') }, mode('volume'), vol),
    rec ? null : h('button', { type: 'button', class: 'btn tr-rec', onclick: record }, take ? t('● Записати ще раз') : t('● Записати себе під мінус')),
    rec || take ? null : h('p', { class: 'muted small' }, t('Слухай мінус у навушниках: тоді в запис іде лише гітара. До 5 хвилин.')),
    take && !rec ? h('div', { class: 'lr-rec-play' }, h('button', { type: 'button', class: 'btn', onclick: () => hear(false) }, t('▶ Я')), h('button', { type: 'button', class: 'btn', onclick: () => hear(true) }, t('▶ З мінусом')),
      h('button', { type: 'button', class: 'btn', onclick: () => share(take.y, take.sr, take.gain, `${take.name}.wav`) }, t('Файл'))) : null,
    take && !rec ? h('div', { class: 'tr-lag' }, h('span', {}, t('Гітара не в долю?')), h('button', { type: 'button', class: 'btn mini', onclick: () => nudge(0.02) }, t('Раніше')), h('button', { type: 'button', class: 'btn mini', onclick: () => nudge(-0.02) }, t('Пізніше'))) : null,
  ].filter(Boolean));
  tick();
}
const stopTake = () => { if (voice) stop(); };

/** Картка мінуса для вправи. look() — що на екрані зараз; quiet() — зупинити приклад і відео. */
export function trackCard(look, quiet) {
  about = look;
  before = quiet;
  paint();
  if (!now && saved.id && saved.id !== last) {
    last = saved.id;
    all().then(async (list) => { const x = list.find((y) => y.id === saved.id); if (x && !now && (await load(x))) paint(); });
  }
  return card;
}
/** Відкрили картку: на комп'ютері папка може чекати дозволу. */
export async function openTracks() {
  if (needsFolder()) { try { if (await reach()) { last = null; trackCard(about, before); } } catch (err) { console.error(err); toast(t('Папка не відкрилася')); } }
  else if (!now && !(await library()).length) paint();
}
my.onRemote(() => { if (now) { now = full(now); paint(); } });
