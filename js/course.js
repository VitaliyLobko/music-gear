// Курс із власної папки: відео, повтор куска, мінуси, нотатки. Назви уроків — із самої папки, у застосунку їх нема
import { h, chips, toast } from './ui.js';
import { t } from './i18n.js';
import { mine, mineText, setMine } from './mine.js';

const KEY = 'music-gear:course';
const VIDEO = /\.(mp4|m4v|webm|mov)$/i;
const SOUND = /\.(mp3|m4a|ogg|wav)$/i;
const JUNK = /\.temp\.|\.part/i;
const KINDS = { play: 'Грати', watch: 'Подивитись', skip: 'Можна пропустити' };

const state = { at: null, pos: {}, notes: {}, cuts: {} };
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY)) ?? {}); } catch { /* з початку */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast(t('Нотатки не збереглися: бракує місця')); } };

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
export const known = () => Boolean(handle || lessons.length);
export const remembered = shelf('readonly', (s) => s.get('course')).then((x) => { handle = x ?? null; return known(); }, () => false);

async function walk(dir, path, out) {
  for await (const x of dir.values()) {
    if (x.kind === 'directory') { if (path.length < 4) await walk(x, [...path, x.name], out); }
    else out.push({ path, name: x.name, file: () => x.getFile() });
  }
  return out;
}

/** Старий спосіб: браузер віддає список файлів, але після перезапуску папку треба вибрати знову. */
const pickOld = () => new Promise((done) => {
  const input = h('input', { type: 'file', multiple: true });
  input.webkitdirectory = true;
  input.onchange = () => done([...input.files].map((f) => { const p = f.webkitRelativePath.split('/'); return { path: p.slice(1, -1), name: f.name, file: async () => f }; }));
  input.oncancel = () => done(null);
  input.click();
});

// ---------- уроки ----------

let lessons = [];
let sounds = [];
const order = (a, b) => a.localeCompare(b, 'uk', { numeric: true });
const moduleKey = (dir = '') => dir.match(/^\D*(\d+)/)?.[1] ?? 'T';
const rank = (l) => (l.key === 'T' ? -1 : Number(l.key));

async function arrange(files) {
  const good = files.filter((f) => !JUNK.test(f.name));
  lessons = good.filter((f) => VIDEO.test(f.name)).map((f) => {
    const m = f.name.replace(VIDEO, '').match(/^(\d+)\s+(.*)$/);
    const key = moduleKey(f.path[0]);
    return { ...f, key, module: f.path[0] ?? '', section: f.path.slice(1).join(' · '), title: m?.[2] ?? f.name.replace(VIDEO, ''), id: m ? `${key}/${m[1]}` : `${key}/${f.name}`, sort: f.name };
  }).sort((a, b) => rank(a) - rank(b) || order(a.module, b.module) || order(a.sort, b.sort));
  sounds = good.filter((f) => SOUND.test(f.name)).map((f) => ({ ...f, key: moduleKey(f.path[0]) }));
  // Табулатури лежать поруч із відео — підхопити самому
  for (const f of good.filter((x) => !x.path.length && /\.json$/i.test(x.name))) {
    const text = await (await f.file()).text();
    if (text === mineText()) break;
    try { setMine(text); break; } catch { /* інший json */ }
  }
}

/** Відкрити папку. Викликати з дотику: інакше браузер не покаже запит. false — людина передумала. */
export async function open(fresh = false) {
  if (!window.showDirectoryPicker) {
    if (lessons.length && !fresh) return true;
    const files = await pickOld();
    if (!files) return false;
    await arrange(files);
  } else {
    let dir = fresh ? null : handle;
    if (dir && (await dir.requestPermission({ mode: 'read' })) !== 'granted') return false;
    if (!dir) {
      try { dir = await window.showDirectoryPicker({ id: 'course', mode: 'read' }); } catch (err) { if (err.name === 'AbortError') return false; throw err; }
    }
    await arrange(await walk(dir, [], []));
    if (lessons.length) { handle = dir; await shelf('readwrite', (s) => s.put(dir, 'course')).catch(() => {}); }
  }
  if (!lessons.length) { toast(t('У цій папці немає відео')); return false; }
  return true;
}

const info = (l) => mine()?.lessons?.[l.id] ?? {};
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const lastTitle = () => state.at?.title ?? '';

// ---------- екран ----------

/** hooks: play(spec|null) — показати вправу під уроком; close() — назад; quiet() — зупинити приклад. */
export function courseScreen(hooks) {
  const el = h('div', { class: 'cr' });
  let video = null;
  let sound = null;
  let urls = [];
  let cur = null;
  let loop = null;
  let ask = 0;
  let frame = 0;
  let saved = 0;

  const free = () => { cancelAnimationFrame(frame); video?.pause(); sound?.pause(); urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; video = sound = null; };
  const url = (file) => { const u = URL.createObjectURL(file); urls.push(u); return u; };
  const savePos = () => { if (cur && video?.duration) { state.pos[cur.id] = video.currentTime > video.duration * 0.98 ? 0 : Math.floor(video.currentTime); keep(); } };

  function list() {
    savePos();
    free();
    cur = null;
    hooks.play(null);
    const groups = Map.groupBy ? Map.groupBy(lessons, (l) => l.module) : lessons.reduce((m, l) => m.set(l.module, [...(m.get(l.module) ?? []), l]), new Map());
    const last = lessons.find((l) => l.id === state.at?.id);
    el.replaceChildren(...[
      h('div', { class: 'cr-head' }, h('button', { type: 'button', class: 'btn mini', onclick: hooks.close }, t('← Навчання')), h('h2', {}, t('Марафон'))),
      last ? h('button', { type: 'button', class: 'btn primary cr-go', onclick: () => show(last) }, t('Продовжити: {name}', { name: last.title })) : null,
      ...[...groups].map(([name, items]) => {
        let section = null;
        return h('details', { class: 'cr-mod', open: (last ?? lessons[0]).module === name }, h('summary', {}, name || t('Без папки'), h('small', {}, String(items.length))),
          items.flatMap((l) => {
            const head = l.section !== section && l.section ? h('h3', {}, l.section) : null;
            section = l.section;
            const kind = info(l).kind;
            return [head, h('button', { type: 'button', class: `cr-row${kind === 'skip' ? ' dim' : ''}`, onclick: () => show(l) }, h('span', {}, l.title), kind ? h('small', { class: kind }, t(KINDS[kind])) : null)].filter(Boolean);
          }));
      }),
      h('div', { class: 'cr-foot' }, h('button', { type: 'button', class: 'btn mini quiet', onclick: async () => { if (await open(true)) list(); } }, t('Інша папка'))),
    ].filter(Boolean));
  }

  async function show(l) {
    const mineAsk = ++ask;
    savePos();
    let file;
    try { file = await l.file(); } catch { toast(t('Файл не відкривається: його перейменовано чи видалено')); return; }
    if (mineAsk !== ask) return;
    free();
    cur = l;
    loop = null;
    state.at = { id: l.id, title: l.title, when: Date.now() };
    keep();
    const about = info(l);
    const at = lessons.indexOf(l);

    video = h('video', { class: 'cr-video', playsinline: true, controls: true, preload: 'metadata' });
    const player = video;
    player.src = url(file);
    player.addEventListener('loadedmetadata', () => { if (state.pos[l.id]) player.currentTime = state.pos[l.id]; }, { once: true });
    player.addEventListener('error', () => toast(t('Браузер не може відтворити це відео')));
    player.addEventListener('play', () => { hooks.quiet(); sound?.pause(); cancelAnimationFrame(frame); watch(); });
    player.addEventListener('pause', savePos);

    function watch() {
      if (player !== video || player.paused) return;
      if (loop && (player.currentTime >= loop.b || player.currentTime < loop.a - 0.3)) player.currentTime = loop.a;
      if (Date.now() - saved > 5000) { saved = Date.now(); savePos(); }
      frame = requestAnimationFrame(watch);
    }

    // Повтор куска
    let a = null;
    let b = null;
    const cutRow = h('div', { class: 'cr-cuts' });
    const btnA = h('button', { type: 'button', onclick: () => edge('a') });
    const btnB = h('button', { type: 'button', onclick: () => edge('b') });
    const btnL = h('button', { type: 'button', onclick: () => { loop = loop ? null : a != null && b != null ? { a, b } : null; if (loop) player.currentTime = a; paintCut(); } });
    const btnS = h('button', { type: 'button', onclick: () => {
      const cuts = state.cuts[l.id] ?? [];
      if (!cuts.some((c) => c.a === a && c.b === b)) state.cuts[l.id] = [...cuts, { a, b, when: Date.now() }].sort((p, q) => p.a - q.a);
      keep();
      paintCut();
    } }, t('Запам’ятати'));
    function edge(which) {
      const now = Math.round(player.currentTime * 10) / 10;
      if (which === 'a') { a = now; if (b != null && b <= a + 0.4) b = null; } else if (a == null) a = Math.max(0, now - 5);
      if (which === 'b') { if (now <= a + 0.4) { toast(t('Кінець має бути після початку')); return; } b = now; }
      loop = b != null ? { a, b } : null;
      if (loop && which === 'b') player.currentTime = a;
      paintCut();
    }
    function paintCut() {
      btnA.textContent = a == null ? t('Початок') : t('Від {x}', { x: clock(a) });
      btnB.textContent = b == null ? t('Кінець') : t('До {x}', { x: clock(b) });
      btnL.textContent = t('Повтор');
      btnL.disabled = btnS.disabled = a == null || b == null;
      btnL.setAttribute('aria-pressed', String(Boolean(loop)));
      const all = [...(about.cuts ?? []), ...(state.cuts[l.id] ?? [])];
      cutRow.hidden = !all.length;
      cutRow.replaceChildren(...all.map((c) => {
        const on = Boolean(loop) && loop.a === c.a && loop.b === c.b;
        return h('span', { class: `cr-cut${on ? ' on' : ''}` },
          h('button', { type: 'button', 'aria-pressed': String(on), onclick: () => { a = c.a; b = c.b; loop = { a, b }; player.currentTime = a; player.play(); paintCut(); } }, c.name ?? `${clock(c.a)}–${clock(c.b)}`),
          c.name ? null : h('button', { type: 'button', class: 'x', 'aria-label': t('Прибрати кусок'), onclick: () => {
            const old = state.cuts[l.id];
            state.cuts[l.id] = old.filter((x) => x !== c);
            keep();
            paintCut();
            toast(t('Кусок прибрано'), { action: t('Повернути'), onAction: () => { state.cuts[l.id] = old; keep(); if (cur === l) paintCut(); } });
          } }, '✕'));
      }));
    }
    paintCut();
    keys = { a: () => edge('a'), b: () => edge('b'), l: () => { if (!btnL.disabled) btnL.click(); } };

    const speed = chips([['0.5', '×½'], ['0.75', '×¾'], ['1', '×1']], '1', (v) => { player.playbackRate = Number(v); });
    speed.classList.add('segmented');

    // Вправи до уроку
    const drills = about.play ?? [];
    const drillRow = drills.length ? h('div', { class: 'cr-drills' }, drills.map((d, i) => h('button', { type: 'button', 'aria-pressed': String(!i), onclick: (e) => {
      drillRow.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === e.currentTarget)));
      hooks.play(d.to);
    } }, d.name))) : null;

    // Мінуси цього модуля, а як своїх нема — найближчого попереднього
    const near = Math.max(...sounds.map((s) => rank(s)).filter((r) => r <= rank(l)));
    const mates = sounds.filter((s) => rank(s) === near);
    const track = h('div', { class: 'cr-track' });
    const backing = mates.length ? h('div', { class: 'cr-box' }, h('h3', {}, t('Мінус')), h('div', { class: 'cr-drills' }, mates.map((s) => h('button', { type: 'button', onclick: async () => {
      const f = await s.file();
      if (cur !== l) return;
      sound?.pause();
      const mySound = h('audio', { controls: true, loop: true });
      sound = mySound;
      mySound.src = url(f);
      mySound.addEventListener('play', () => { player.pause(); hooks.quiet(); });
      track.replaceChildren(mySound);
      mySound.play().catch(() => {});
    } }, `▶ ${s.name.replace(SOUND, '')}`))), track) : null;

    const note = h('textarea', { rows: 3, placeholder: t('Що вийшло, що ні, на якому ладу'), 'aria-label': t('Моя нотатка'), oninput: () => { state.notes[l.id] = { text: note.value, when: Date.now() }; keep(); } });
    note.value = state.notes[l.id]?.text ?? '';

    const step = (d, label) => { const to = lessons[at + d]; return h('button', { type: 'button', class: `btn${d > 0 ? ' primary' : ''}`, disabled: !to, onclick: () => show(to) }, label); };
    el.replaceChildren(...[
      h('div', { class: 'cr-head' }, h('button', { type: 'button', class: 'btn mini', onclick: list }, t('← Уроки')), h('h2', {}, l.title), about.kind ? h('small', { class: about.kind }, t(KINDS[about.kind])) : null),
      player,
      h('div', { class: 'cr-tools' }, h('button', { type: 'button', class: 'btn mini', onclick: () => jump(-5) }, t('−5 с')), speed),
      h('div', { class: 'cr-loop' }, btnA, btnB, btnL, btnS),
      cutRow,
      about.points?.length ? h('div', { class: 'cr-box' }, h('h3', {}, t('Коротко')), h('ul', { class: 'lr-list' }, about.points.map((p) => h('li', {}, p.at == null ? p.text : h('button', { type: 'button', class: 'cr-at', onclick: () => { loop = null; paintCut(); player.currentTime = p.at; player.play(); } }, h('b', {}, clock(p.at)), ' ', p.text))))) : null,
      drillRow ? h('div', { class: 'cr-box' }, h('h3', {}, t('Зіграти')), drillRow) : null,
      backing,
      h('div', { class: 'cr-box' }, h('h3', {}, t('Моя нотатка')), note),
      h('div', { class: 'cr-next' }, step(-1, t('← Попередній')), step(1, t('Далі →'))),
    ].filter(Boolean));
    hooks.play(drills[0]?.to ?? null);
    window.scrollTo(0, 0);
  }

  const jump = (d) => { if (video) video.currentTime = Math.max(0, video.currentTime + d); };
  let keys = {};
  const typing = (e) => e.target.closest?.('input, textarea, select') || document.querySelector('.sheet');
  /** Клавіші комп'ютера: пробіл, стрілки, A і B — краї куска, L — повтор. true — оброблено. */
  function key(e) {
    if (!video || typing(e) || e.repeat && e.key === ' ') return false;
    const act = { Space: () => (video.paused ? video.play() : video.pause()), ArrowLeft: () => jump(-5), ArrowRight: () => jump(5), KeyA: keys.a, KeyB: keys.b, KeyL: keys.l }[e.code];
    // На самому відео пробіл і стрілки вже обробляє браузер
    if (!act || (e.target === video && !e.code.startsWith('Key'))) return false;
    e.preventDefault();
    act();
    return true;
  }
  list();
  return { el, key, pause: () => { video?.pause(); sound?.pause(); }, close: () => { savePos(); free(); cur = null; } };
}
