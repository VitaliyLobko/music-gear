// Видимий прогрес: темп вправи за днями й хвилини занять за тижнями. Дані — у progress.js.
import { h } from './ui.js';
import { t } from './i18n.js';
import { bestTempo, daySeconds, isDone, tempoDays, tempoKeys } from './progress.js';
import { weekDays } from './today.js';
import { svg } from './theory.js';

const date = (day) => new Date(`${day}T12:00`);
const short = (day) => date(day).toLocaleDateString('uk', { day: 'numeric', month: 'short' });
const top = (d) => Math.max(d.played, d.won);
const about = (d) => (d.won ? t('{d}: вийшло на {n}', { d: short(d.day), n: d.won }) + (d.played > d.won ? `, ${t('грав на {n}', { n: d.played })}` : '') : t('{d}: грав на {n}', { d: short(d.day), n: d.played }));

/** Частка шляху від початкового темпу до цілі, 0–1. */
export const climb = (best, start, goal) => (best ? Math.min(1, Math.max(0, (best - start) / (goal - start))) : 0);

/** Темп вправи: один день — рядок, кілька — графік. Дотик до графіка показує той день. */
export function tempoChart(key, item, W) {
  const list = tempoDays(key);
  if (!list.length) return null;
  const last = list.at(-1);
  const read = h('p', { class: 'pg-read', 'aria-live': 'polite' }, about(last));
  if (list.length < 2) return h('div', { class: 'pg-tempo' }, h('b', {}, t('Твій темп')), read);
  const H = 120;
  const all = [...list.map(top), ...list.filter((d) => d.won).map((d) => d.won), item.bpm, ...(item.goal ? [item.goal] : [])];
  const low = Math.min(...all) - 4;
  const high = Math.max(...all) + 4;
  const from = date(list[0].day).getTime();
  const span = date(last.day).getTime() - from;
  const x = (d) => 14 + (W - 58) * (date(d.day).getTime() - from) / span;
  const y = (n) => 12 + (H - 34) * (high - n) / (high - low);
  const goal = item.goal ? `<path class="pg-goal" d="M14 ${y(item.goal)}H${W - 44}"/><text class="pg-ink" x="${W - 38}" y="${y(item.goal) + 4}">${item.goal}</text>` : '';
  const sameLine = item.goal && Math.abs(y(item.goal) - y(top(last))) < 13;
  const chart = svg(W, H, `${goal}<path class="pg-line" d="M${list.map((d) => `${x(d).toFixed(1)} ${y(top(d)).toFixed(1)}`).join('L')}"/>`
    + list.map((d) => `<circle class="${d.won ? 'pg-won' : 'pg-play'}" cx="${x(d).toFixed(1)}" cy="${y(top(d)).toFixed(1)}" r="4.5"/>`).join('')
    + (sameLine ? '' : `<text class="pg-ink strong" x="${W - 38}" y="${y(top(last)) + 4}">${top(last)}</text>`)
    + `<text class="pg-ink" x="14" y="${H - 4}">${short(list[0].day)}</text><text class="pg-ink" x="${W - 44}" y="${H - 4}" text-anchor="end">${short(last.day)}</text>`,
  t('Темп за днями: з {a} до {b}', { a: top(list[0]), b: top(last) }));
  const pick = (e) => {
    const box = chart.getBoundingClientRect();
    const at = (e.clientX - box.left) * W / box.width;
    const i = list.reduce((best, d, k) => (Math.abs(x(d) - at) < Math.abs(x(list[best]) - at) ? k : best), 0);
    read.textContent = about(list[i]);
    chart.querySelectorAll('circle').forEach((c, k) => c.classList.toggle('on', k === i));
  };
  chart.addEventListener('pointerdown', pick);
  chart.addEventListener('pointermove', pick);
  return h('div', { class: 'pg-tempo' }, h('b', {}, t('Твій темп')), chart, read,
    h('p', { class: 'pg-key' }, h('i', { class: 'won' }), t('вийшло'), h('i', {}), t('грав'), item.goal ? [h('i', { class: 'goal' }), t('ціль')] : null));
}

/** Хвилини занять за вісім тижнів. */
function weeks() {
  const now = new Date();
  const list = Array.from({ length: 8 }, (_, i) => {
    const days = weekDays(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * (7 - i)));
    return { days, min: Math.round(days.reduce((sum, d) => sum + daySeconds(d), 0) / 60) };
  });
  const most = Math.max(...list.map((w) => w.min));
  if (!most) return null;
  const say = (w) => t('{a} – {b}: {n} хв', { a: short(w.days[0]), b: short(w.days[6]), n: w.min });
  const read = h('p', { class: 'pg-read', 'aria-live': 'polite' }, say(list[7]));
  const bars = h('div', { class: 'pg-weeks' }, list.map((w, i) => h('button', { type: 'button', class: i === 7 ? 'on' : '', 'aria-label': say(w), onclick: (e) => {
    read.textContent = say(w);
    [...bars.children].forEach((b) => b.classList.toggle('on', b === e.currentTarget));
  } }, h('i', { style: `height:${w.min ? Math.max(4, Math.round(56 * w.min / most)) : 1}px` }))));
  return [h('h4', {}, t('Заняття «Сьогодні» за тижнями')), bars, read];
}

/** Згорнута картка на головній курсу. find(key) → вправа { name, to, bpm, goal } або null. */
export function progressCard({ open, onToggle, find, go }) {
  const rows = tempoKeys().map((key) => ({ key, x: find(key), list: tempoDays(key) })).filter((r) => r.x && r.list.length)
    .sort((a, b) => (a.list.at(-1).day < b.list.at(-1).day ? 1 : -1));
  const grown = rows.filter((r) => Math.max(...r.list.map(top)) > r.x.bpm).length;
  const row = ({ key, x, list }) => {
    const won = isDone(key) ? bestTempo(key) : 0;
    const best = won || Math.max(...list.map(top));
    return h('li', {}, h('button', { type: 'button', onclick: () => go(x.to) },
      h('span', {}, h('b', {}, t(x.name)), h('small', {}, won ? t('вийшло на {n}', { n: won }) : t('грав на {n}', { n: best }), x.goal ? ` · ${t('ціль {n}', { n: x.goal })}` : '')),
      x.goal ? h('i', { class: 'pg-bar', style: `--part:${climb(best, x.bpm, x.goal)}` }) : null));
  };
  const el = h('details', { class: 'lr-mod pg', open }, h('summary', {}, h('b', {}, t('Твій прогрес')), grown ? h('small', {}, t('темп зріс: {n}', { n: grown })) : null),
    weeks(),
    rows.length ? [h('h4', {}, t('Темп вправ')), h('ul', { class: 'pg-list' }, rows.slice(0, 6).map(row)),
      rows.length > 6 ? h('details', { class: 'lr-more' }, h('summary', {}, t('Ще {n}', { n: rows.length - 6 })), h('ul', { class: 'pg-list' }, rows.slice(6).map(row))) : null]
      : h('p', {}, t('Зіграй будь-яку вправу довше 20 секунд — і тут з\'явиться її темп. А кнопка «Вийшло» запам\'ятає, на якому темпі виходить.')));
  el.addEventListener('toggle', () => onToggle(el.open));
  return el;
}
