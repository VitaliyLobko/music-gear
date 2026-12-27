// Екран «Теорія»: живий гриф із поясненням, вправи до теми й коротка перевірка.
import { h, chips, scrollRow, toast } from './ui.js';
import { t } from './i18n.js';
import { noteNames, parse, STRINGS } from './lesson-data.js';
import { midi, ping, play, playing, position, stop } from './guitar-sound.js';
import { DEGREES, LESSONS, NTH, viewNotes, viewSeq } from './theory-data.js';
import { terms } from './theory-why.js';

export function svg(w, height, body, label) {
  const el = h('div');
  el.innerHTML = `<svg viewBox="0 0 ${w} ${height}" role="img" aria-label="${label}">${body}</svg>`;
  return el.firstChild;
}

/** Терміни в тексті — кнопки: дотик показує пояснення й веде в урок. */
export function termed(text, open, seen) {
  return terms(text, seen).map((x) => (typeof x === 'string' ? x : h('button', { type: 'button', class: 'lr-term', onclick: () => {
    toast(`${x.name}: ${x.text}`, { timeout: 12000, ...(x.lesson ? { action: t('Урок'), onAction: () => open(x.lesson) } : {}) });
  } }, x.word)));
}

/** **жирне** в тексті уроку. */
const rich = (text, open, seen) => text.split('**').map((x, i) => (i % 2 ? h('b', {}, x) : termed(x, open, seen)));

/** Дві однакові такти долями: де нота, там стовпчик на всю її довжину. */
function beatBoard(v, W) {
  const cols = parse(v.seq, 1);
  const line = 4;
  const w = (W - 8) / line;
  let body = '';
  for (let b = 0; b < line; b++) {
    const x0 = 4 + b * w;
    for (let k = 0; k <= v.beat; k++) if (k < v.beat) body += `<line class="${k ? 'lr-fret' : 'lr-barline'}" x1="${x0 + (k * w) / v.beat}" x2="${x0 + (k * w) / v.beat}" y1="8" y2="62"/>`;
    body += `<text class="lr-svg-t on" x="${x0 + w / 2}" y="78">${b + 1}</text>`;
  }
  cols.filter((c) => c.t < line - 1e-6).forEach((c, i) => { body += `<rect class="th-hit" data-i="${i}" x="${4 + c.t * w + 2}" y="16" width="${c.dur * w - 4}" height="38" rx="6"/>`; });
  return svg(W, 84, body, t('Такт із чотирьох долей'));
}
const ROLE = { 0: 'I', 5: 'IV', 7: 'V', 8: 'VI' };
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9 };
const barBoard = (v) => h('div', { class: 'th-bars' }, v.bars.map((c, i) => h('span', { dataset: { i } }, h('small', {}, i + 1), c, h('em', {}, ROLE[(PC[c[0]] - PC[v.bars[0][0]] + 12) % 12]))));

function neckOf(v, W, onNote) {
  const list = viewNotes(v);
  const strings = v.string ? [v.string] : STRINGS;
  const frets = list.map((n) => n.f);
  const lo = v.string || v.whole ? 0 : Math.max(0, Math.min(...frets) - 1);
  const hi = v.string ? 12 : v.whole ? 17 : Math.max(...frets) + 1;
  const open = lo === 0;
  const first = open ? 1 : lo;
  const left = open ? 30 : 14;
  const step = (W - left - 8) / (hi - first + 1);
  const x = (f) => (f === 0 ? 17 : left + (f - first + 0.5) * step);
  const gap = 17;
  const y = (s) => 12 + strings.indexOf(s) * gap;
  const bottom = v.string ? 24 : y('E');
  const mid = v.string ? 12 : (y('G') + y('D')) / 2;
  const names = noteNames(v.key ?? 'Am');
  let body = '';
  if (!v.string) for (const f of [3, 5, 7, 9, 12, 15, 17]) if (f >= first && f <= hi) body += (f === 12 ? [-gap, gap] : [0]).map((d) => `<circle class="lr-inlay" cx="${x(f)}" cy="${mid + d}" r="4"/>`).join('');
  for (let f = first; f <= hi + 1; f++) body += `<line class="${open && f === 1 ? 'lr-nut' : 'lr-fret'}" x1="${left + (f - first) * step}" x2="${left + (f - first) * step}" y1="${v.string ? 0 : 12}" y2="${bottom}"/>`;
  strings.forEach((s) => { body += `<line class="lr-wire" x1="${left}" x2="${W - 8}" y1="${y(s)}" y2="${y(s)}" stroke-width="${1 + STRINGS.indexOf(s) * 0.35}"/>`; });
  const r = Math.min(8.5, step / 2 - 0.4);
  for (const n of list) {
    const m = midi(n);
    const cls = [m % 12 === v.root && 'root', n.extra && 'extra', n.dim && 'dim', n.part && `p-${n.part}`].filter(Boolean).join(' ');
    body += `<g class="lr-dot ${cls}" data-n="${n.s}${n.f}"><circle cx="${x(n.f)}" cy="${y(n.s)}" r="${r}"/>${n.part === 'ab' ? `<path d="M${x(n.f)} ${y(n.s) - r}a${r} ${r} 0 0 1 0 ${2 * r}"/>` : ''}<text x="${x(n.f)}" y="${y(n.s) + 4}">${names[m % 12]}</text></g>`;
  }
  for (let f = lo; f <= hi; f++) body += `<text class="lr-svg-t" x="${x(f)}" y="${bottom + 18}">${f}</text>`;
  const el = svg(W, bottom + 22, body, t('Ноти на грифі'));
  el.addEventListener('click', (e) => {
    const key = e.target.closest('[data-n]')?.dataset.n;
    if (!key || playing()) return;
    const n = { s: key[0], f: Number(key.slice(1)) };
    const m = midi(n);
    ping(m);
    onNote(`${names[m % 12]} · ${t('{s} струна, {f}', { s: NTH[n.s], f: n.f ? t('{n}-й лад', { n: n.f }) : t('відкрита') })} · ${t(DEGREES[(m - v.root + 12) % 12])}`);
  });
  return el;
}

function quizCard([q, options, why]) {
  const out = h('p', { class: 'th-why', role: 'status' });
  const order = options.map((text, i) => ({ text, ok: i === 0, at: Math.random() })).sort((a, b) => a.at - b.at);
  const row = h('div', { class: 'th-options' }, order.map((o) => h('button', { type: 'button', onclick: (e) => {
    e.currentTarget.classList.add(o.ok ? 'ok' : 'no');
    out.textContent = o.ok ? `${t('Так.')} ${t(why)}` : t('Ні, спробуй ще.');
    if (o.ok) row.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  } }, t(o.text))));
  return h('div', { class: 'th-q' }, h('b', {}, t(q)), row, out);
}

/**
 * Картка уроку. state: { id, views: { урок: вид } }.
 * hooks: { width, go(куди), open(id урока), isDone(id), toggleDone(id), keep() }.
 */
export function lessonCard(state, hooks) {
  const lesson = LESSONS.find((l) => l.id === state.id) ?? LESSONS[0];
  const next = LESSONS[LESSONS.indexOf(lesson) + 1];
  let frame = 0;
  let view = null;
  const board = h('div', { class: 'th-neck' });
  const touch = h('p', { class: 'th-note', role: 'status' });
  const say = h('p', { class: 'th-say' });
  const btn = h('button', { type: 'button', class: 'btn primary', onclick: () => (playing() ? stop() : listen()) }, t('▶ Слухати'));

  function show(i) {
    stop();
    view = lesson.views[i] ?? lesson.views[0];
    state.views = { ...state.views, [lesson.id]: lesson.views.indexOf(view) };
    hooks.keep();
    board.replaceChildren(view.beat ? beatBoard(view, hooks.width) : view.bars ? barBoard(view) : neckOf(view, hooks.width, (text) => { touch.textContent = text; }));
    say.replaceChildren(...termed(t(view.say), hooks.open));
    touch.hidden = Boolean(view.beat || view.bars);
    touch.textContent = t('Торкнися ноти: почуєш її й дізнаєшся, хто вона.');
  }

  function listen() {
    const cols = parse(viewSeq(view), 0.5);
    const dots = board.querySelectorAll('[data-n], [data-i]');
    const row = view.beat ? cols.filter((c) => c.t < 4 - 1e-6).length : cols.length;
    const light = (i) => dots.forEach((d) => d.classList.toggle('hit', i >= 0 && (d.dataset.i ? Number(d.dataset.i) === i % row : cols[i].notes.some((n) => d.dataset.n === `${n.s}${n.f}`))));
    play({ cols, bpm: view.bpm ?? (view.pair ? 120 : 90), tone: 'clean', feel: view.feel ?? null, chords: view.chords, pad: true, click: view.click, ring: Boolean(view.notes), once: true, lead: 0 }, () => {
      cancelAnimationFrame(frame);
      light(-1);
      btn.textContent = t('▶ Слухати');
    });
    btn.textContent = t('■ Стоп');
    const follow = () => {
      const p = position();
      if (!p) return;
      light(cols.findLastIndex((x) => p.warp(x.t) <= p.beat + 1e-6));
      frame = requestAnimationFrame(follow);
    };
    follow();
  }

  const at = state.views?.[lesson.id] ?? 0;
  const views = chips(lesson.views.map((v, i) => [i, t(v.label)]), at, show);
  views.classList.add('th-views');
  show(at);
  const done = h('button', { type: 'button', class: 'btn lr-done', onclick: async () => { await hooks.toggleDone(lesson.id); mark(); } }, t('✓ Зрозуміло'));
  const mark = () => { const on = hooks.isDone(lesson.id); done.classList.toggle('on', on); done.setAttribute('aria-pressed', String(on)); };
  mark();
  const quiz = h('details', { class: 'fold th-quiz', open: Boolean(state.quiz) }, h('summary', {}, h('h3', {}, t('Перевір себе'), h('small', {}, String(lesson.quiz.length)))), lesson.quiz.map(quizCard));
  quiz.addEventListener('toggle', () => { state.quiz = quiz.open; hooks.keep(); });
  const seen = new Set();
  /** Блок уроку: заголовок, рядки «назва — пояснення», текст. */
  const block = ({ name, rows, text }) => h('section', { class: 'th-block' }, h('h3', {}, t(name)),
    rows ? h('dl', {}, rows.map(([k, v]) => [h('dt', {}, t(k)), h('dd', {}, rich(t(v), hooks.open, seen))])) : null,
    text ? h('p', {}, rich(t(text), hooks.open, seen)) : null);
  return h('div', { class: 'lr-card th' },
    h('h2', {}, t(lesson.ask)),
    h('p', {}, rich(t(lesson.lead), hooks.open, seen)),
    views, board, touch,
    h('div', { class: 'th-listen' }, btn), say,
    lesson.more.map(block),
    lesson.table ? h('table', { class: 'th-table' }, lesson.table.map((row, i) => h('tr', {}, row.map((x) => h(i ? 'td' : 'th', {}, t(x)))))) : null,
    h('h3', {}, t('Спробуй руками')),
    h('div', { class: 'lr-mod-go' }, lesson.go.map(([label, to]) => h('button', { type: 'button', onclick: () => hooks.go(to) }, t(label)))),
    quiz,
    done,
    next ? h('div', { class: 'lr-steps' }, h('button', { type: 'button', class: 'btn lr-next', onclick: () => hooks.open(next.id) }, h('span', {}, t('Далі: {name}', { name: t(next.name) })), ' →')) : null);
}

export function lessonRow(state, hooks) {
  const row = chips(LESSONS.map((l, i) => [l.id, `${i + 1}. ${t(l.name)}`]), (LESSONS.find((l) => l.id === state.id) ?? LESSONS[0]).id, hooks.open);
  row.classList.add('lr-items');
  LESSONS.forEach((l, i) => row.children[i].classList.toggle('done', hooks.isDone(l.id)));
  scrollRow(row);
  return row;
}

/** Сусідній урок: для стрілок на клавіатурі. */
export const lessonNear = (id, step) => LESSONS[LESSONS.findIndex((l) => l.id === id) + step]?.id;
