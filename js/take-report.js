// Розбір запису словами: рядки для екрана й текст для «Порадника»
import { t } from './i18n.js';

const near = (n) => (n.want % 1 ? 30 : 22);
const about = (c) => (Math.abs(c) >= 85 ? t('майже півтону') : Math.abs(c) >= 40 ? t('приблизно чверть тону') : t('трохи'));
const num = (v) => v.toFixed(1).replace('.', ',');

/** «такт 2, доля 3 «і», B8» */
function place(n, cols) {
  const x = n.beat % 1;
  const beat = `${Math.floor(n.beat % 4 + 1e-6) + 1}${Math.abs(x - 0.5) < 0.01 ? ' «і»' : x > 0.01 && x < 0.99 ? t(' (між долями)') : ''}`;
  const note = cols[n.i].notes[0];
  return t('такт {bar}, доля {beat}, {note}', { bar: Math.floor(n.beat / 4 + 1e-6) + 1, beat, note: `${note.s}${note.f}` });
}

/** Що не так з нотою: 'bad' — не та чи нема, 'off' — час, бенд або вібрато, '' — добре. */
export function mark(n) {
  if (n.state === 'miss' || n.state === 'wrong') return 'bad';
  if (n.state !== 'ok') return '';
  return Math.abs(n.off ?? 0) > 45 || (n.cents != null && Math.abs(n.cents) > near(n)) || (n.vib && (n.vib.depth < 15 || n.vib.uneven > 30)) ? 'off' : '';
}

/** [[заголовок, рядки]] — від найважливішого. */
export function report(r, cols, names) {
  if (!r.ok) {
    return [[t('Не розібрав запис'), [r.why === 'quiet' ? t('Гітари майже не чути. Поклади телефон ближче до підсилювача й спробуй ще раз.')
      : r.why === 'short' ? t('Запис закороткий.') : t('Ноти не збіглися з прикладом: грала інша фраза, заважав шум або супровід потрапив у мікрофон. Оцінки не даю, послухай себе сам.')]]];
  }
  const out = [];
  const some = (list, line, max = 4) => [...list.slice(0, max).map(line), ...(list.length > max ? [t('…і ще {n}', { n: list.length - max })] : [])];
  const bends = r.notes.filter((n) => n.state === 'ok' && n.cents != null);
  if (bends.length) {
    const miss = bends.filter((n) => Math.abs(n.cents) > near(n));
    out.push([t('Бенди: {a} з {b} у ноту', { a: bends.length - miss.length, b: bends.length }), some(miss, (n) => t(n.cents < 0 ? '{place}: не дотягнув на {c} центів, {about}' : '{place}: перетягнув на {c} центів, {about}', { place: place(n, cols), c: Math.abs(n.cents), about: about(n.cents) }), 6)]);
  }
  const vib = r.notes.filter((n) => n.state === 'ok' && n.vib);
  if (vib.length) {
    out.push([t('Вібрато'), some(vib, (n) => (n.vib.depth < 15 ? t('{place}: не чути', { place: place(n, cols) })
      : t('{place}: {how}, {rate} хвилі за секунду, розмах {depth} центів', { place: place(n, cols), how: n.vib.uneven > 30 ? t('нерівне') : t('рівне'), rate: num(n.vib.rate), depth: n.vib.depth })))]);
  }
  if (r.spread != null) {
    const lines = [];
    if (r.drift) lines.push(t(r.drift < 0 ? 'До кінця прискорився на {n} мс' : 'До кінця сповільнився на {n} мс', { n: Math.abs(r.drift) }));
    if (r.known && !r.drift && Math.abs(r.late) > 35) lines.push(t(r.late > 0 ? 'Усе в середньому пізніше на {n} мс' : 'Усе в середньому раніше на {n} мс', { n: Math.abs(r.late) }));
    const off = r.notes.filter((n) => n.state === 'ok' && Math.abs(n.off ?? 0) > 45).sort((a, b) => Math.abs(b.off) - Math.abs(a.off));
    lines.push(...some(off, (n) => t(n.off > 0 ? '{place}: пізніше на {n} мс' : '{place}: раніше на {n} мс', { place: place(n, cols), n: Math.abs(n.off) })));
    if (!r.known) lines.push(t('Чи запізнюєшся загалом, у навушниках не видно: це не відрізнити від затримки телефона'));
    out.push([t('Ритм: {how}, зазвичай ±{n} мс', { how: off.length > 2 || r.spread > 30 ? t('нерівно') : t('рівно'), n: r.spread }), lines]);
  }
  const lost = r.notes.filter((n) => n.state === 'miss');
  const wrong = r.notes.filter((n) => n.state === 'wrong');
  const unsure = r.notes.filter((n) => n.state === 'unsure').length;
  out.push([t('Ноти: {a} з {b}', { a: r.good, b: r.total }), [
    ...some(wrong, (n) => t('{place}: звучить {note}', { place: place(n, cols), note: names[((Math.round(n.heard - r.tune / 100) % 12) + 12) % 12] })),
    ...some(lost, (n) => t('{place}: не чути', { place: place(n, cols) })),
    ...(unsure ? [t('Не розібрав нот: {n}', { n: unsure })] : []),
    ...(Math.abs(r.tune) > 12 ? [t(r.tune > 0 ? 'Гітара строїть на {n} центів вище: підстрой' : 'Гітара строїть на {n} центів нижче: підстрой', { n: Math.abs(r.tune) })] : []),
  ]]);
  return out;
}

/** Питання «Порадникові»: лише цифри, без звуку. Бот бере до 1500 знаків. */
export function question(rows, title) {
  const head = t('Я зіграв вправу «{title}». Застосунок розібрав запис, виміри наближені:', { title });
  const tail = t('Що мені виправити найперше і як це тренувати? Дай одну-дві вправи.');
  let body = rows.map(([h, lines]) => [h, ...lines.map((x) => `• ${x}`)].join('\n')).join('\n');
  const room = 1450 - head.length - tail.length;
  if (body.length > room) body = `${body.slice(0, body.lastIndexOf('\n', room - 2))}\n…`;
  return `${head}\n${body}\n${tail}`;
}
