// Налаштування ручок: набори «Рітм», «Соло» — ручки малюються в тому положенні, як стоять на педалі.
// Дані — на записі речі: presets = [{ id, name, knobs: [[назва, 0..10]], patch, note }].
import { h, sheet, form, fieldError, confirmSheet, vibrate, toolBtn, toast } from './ui.js';
import { t } from './i18n.js';
import { aiName } from './bot.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

// Хід ручки: від «7 годин» до «5 годин», як на справжній педалі (0 — ліворуч донизу, 10 — праворуч донизу)
const angle = (v) => -135 + (Math.min(10, Math.max(0, v)) / 10) * 270;
const fmtV = (v) => String(Math.round(v * 2) / 2).replace('.', ',');

/** Ручка SVG: корпус, риска-покажчик і дуга шкали до поточного положення. */
function knobSvg(v, size) {
  const el = svg('svg', { viewBox: '-50 -50 100 100', width: size, height: size, class: 'knob-svg', 'aria-hidden': 'true' });
  const a = angle(v);
  const arc = (from, to, r) => {
    const p = (deg) => [Math.sin((deg * Math.PI) / 180) * r, -Math.cos((deg * Math.PI) / 180) * r];
    const [x1, y1] = p(from);
    const [x2, y2] = p(to);
    return `M${x1} ${y1} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
  };
  el.append(
    svg('path', { d: arc(-135, 135, 44), class: 'knob-track' }),
    v > 0 ? svg('path', { d: arc(-135, a, 44), class: 'knob-fill' }) : svg('g'),
    svg('circle', { r: 34, class: 'knob-body' }),
    svg('circle', { r: 27, class: 'knob-cap' }),
    svg('line', { x1: 0, y1: -8, x2: 0, y2: -30, class: 'knob-mark', transform: `rotate(${a})` }));
  return el;
}

/** Назви ручок з опису речі: рядок «Ручки: Volume, Tone, Sustain» (без дужок і того, що після «;»). */
export function knobsFromNote(note) {
  const m = /Ручки[^:\n]*:\s*([^\n;.]+)/i.exec(note ?? '');
  if (!m) return [];
  return m[1].replace(/\([^)]*\)/g, '').split(',').map((x) => x.trim()).filter((x) => x && x.length <= 24).slice(0, 12);
}

/** Набір ручок одним рядком для картки: маленькі ручки з підписами. */
export function knobRow(knobs, size = 30) {
  return h('span', { class: 'knob-row' }, knobs.map(([name, v]) => h('span', { class: 'knob-mini', title: `${name}: ${fmtV(v)}` },
    knobSvg(v, size), h('small', {}, name))));
}

const isDigital = (g) => ['multi', 'modeler'].includes(g.cat);

/** Блок «Налаштування» в картці педалі чи підсилювача. api: { save, uid, suggest, errorText }. */
export function presetsBox(g, api, box) {
  const rows = (g.presets ?? []).map((p, i) => presetRow(g, api, p, i));
  return box(t('Налаштування'), h('div', { class: 'presets' },
    rows.length ? rows : h('p', { class: 'muted small' }, isDigital(g)
      ? t('Запишіть, який пресет приладу для чого: «P01-1 — чистий, рітм»')
      : t('Запишіть, як стоять ручки для різного звуку — «Рітм», «Соло»')),
    h('div', { class: 'box-act' }, h('button', { type: 'button', class: 'btn quiet mini', onclick: () => presetSheet(g, api, null) }, t('+ Налаштування')))));
}

/** Набір рядком: назва, пресет приладу, ручки, примітка; тап — правка. */
function presetRow(g, api, p, i, { size = 30, note = true } = {}) {
  return h('button', { type: 'button', class: 'preset-row', onclick: () => presetSheet(g, api, i) },
    h('span', { class: 'preset-head' }, h('b', {}, p.name), p.patch ? h('span', { class: 'preset-patch' }, p.patch) : null),
    p.knobs?.length ? knobRow(p.knobs, size) : null,
    note && p.note ? h('span', { class: 'muted small preset-note' }, p.note) : null);
}

/** Налаштування коротко — для педалі, вибраної на схемі педалборда. */
export function presetsInline(g, api) {
  const list = g.presets ?? [];
  return h('div', { class: 'presets presets-inline' },
    list.length ? list.map((p, i) => presetRow(g, api, p, i, { size: 26, note: false }))
      : h('span', { class: 'muted small' }, t('Як стоять ручки, ще не записано')),
    h('button', { type: 'button', class: 'btn quiet mini', onclick: () => presetSheet(g, api, null) }, t('+ Налаштування')));
}

/** Правка набору: назва, ручки (крутити пальцем угору-вниз), пресет приладу, примітка. */
function presetSheet(g, api, i) {
  const p = i === null ? null : g.presets[i];
  const names0 = p?.knobs?.length ? p.knobs.map(([n]) => n) : knobsFromNote(g.note);
  const values = new Map((p?.knobs ?? []).map(([n, v]) => [n, v]));
  const f = form([
    { name: 'name', label: t('Назва'), value: p?.name, required: true, placeholder: t('Рітм, соло, чистий…') },
    ...(isDigital(g) ? [{ name: 'patch', label: t('Пресет у приладі'), value: p?.patch, placeholder: 'P01-1' }] : []),
    { name: 'knobs', label: t('Ручки, через кому'), value: names0.join(', '), placeholder: 'Volume, Tone, Drive' },
    { name: 'note', label: t('Примітка'), type: 'textarea', value: p?.note, placeholder: t('напр. гітара Iliad, бриджевий; перед ним — Tube Screamer') },
  ]);
  const dials = h('div', { class: 'knob-dials' });
  const names = () => f.inputs.knobs.value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 12);
  const dial = (name) => {
    let v = values.get(name) ?? 5;
    const out = h('b', { class: 'knob-val' }, fmtV(v));
    const holder = h('span', { class: 'knob-holder' }, knobSvg(v, 64));
    const el = h('div', {
      class: 'knob-dial', role: 'slider', tabindex: 0, 'aria-label': name, 'aria-valuemin': 0, 'aria-valuemax': 10, 'aria-valuenow': v,
    }, holder, h('small', {}, name), out);
    const set = (nv) => {
      const next = Math.round(Math.min(10, Math.max(0, nv)) * 2) / 2;
      if (next === v) return;
      v = next;
      values.set(name, v);
      holder.replaceChildren(knobSvg(v, 64));
      out.textContent = fmtV(v);
      el.setAttribute('aria-valuenow', v);
      if (v === 0 || v === 10 || v === 5) vibrate(6);
    };
    // Палець угору — більше, униз — менше: 20 px на поділку, як на крутилках у програмах запису
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.focus({ preventScroll: true });
      const y0 = e.clientY;
      const v0 = v;
      el.classList.add('turning');
      const move = (ev) => set(v0 + (y0 - ev.clientY) / 20);
      const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.classList.remove('turning'); };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
    el.addEventListener('dblclick', () => set(5));
    el.addEventListener('keydown', (e) => {
      const d = { ArrowUp: 0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowLeft: -0.5 }[e.key];
      if (d) { e.preventDefault(); set(v + d); }
    });
    return el;
  };
  const paintDials = () => {
    const list = names();
    dials.replaceChildren(...(list.length ? list.map(dial) : [h('p', { class: 'muted small' }, t('Впишіть назви ручок — з’являться крутилки'))]));
  };
  f.inputs.knobs.addEventListener('change', paintDials);
  f.inputs.knobs.addEventListener('blur', paintDials);
  paintDials();
  const knobsField = f.inputs.knobs.closest('.field');
  knobsField.after(h('p', { class: 'muted small knob-hint' }, t('Крутіть пальцем угору-вниз; два дотики — на середину')), dials);
  // «✨ Під стиль»: ШІ ставить ручки під названий звук з урахуванням гітари й ланцюжка; далі — підкрутити пальцем
  const styleIn = h('input', { type: 'text', class: 'style-in', placeholder: t('Стиль: Metallica-ритм, блюз, пост-панк…'), 'aria-label': t('Стиль чи звук') });
  const why = h('p', { class: 'small style-why' });
  const styleBtn = h('button', { type: 'button', class: 'btn mini with-ico style-btn', onclick: async () => {
    const style = styleIn.value.trim();
    if (!style) { styleIn.focus(); return; }
    if (!names().length) { fieldError(f.inputs.knobs, t('Спершу впишіть назви ручок')); return; }
    styleBtn.disabled = true;
    styleBtn.textContent = t('Підбираю…');
    try {
      const res = await api.suggest(g, style, names());
      for (const [n, v] of res.knobs ?? []) values.set(n, v);
      paintDials();
      const model = aiName(res.source);
      why.replaceChildren(res.answer ?? '', model ? h('span', { class: 'muted' }, ` · ${model}`) : '');
      if (!f.inputs.name.value.trim()) f.inputs.name.value = style;
    } catch (err) {
      if (err.message !== 'no-bot-ui') toast(api.errorText(err.message));
    } finally {
      styleBtn.disabled = false;
      styleBtn.textContent = t('✨ Під стиль');
    }
  } }, t('✨ Під стиль'));
  dials.after(h('div', { class: 'style-row' }, h('label', { class: 'field style-field' }, styleIn), styleBtn), why);
  const put = async (presets) => {
    close();
    await api.save({ gear: { put: [{ ...g, presets }] } }, [g.id]);
  };
  const close = sheet(p ? t('Налаштування') : t('Нове налаштування'), h('div', {}, h('p', { class: 'muted small' }, g.name || [g.brand, g.model].filter(Boolean).join(' ')), f.el), {
    tools: p ? [toolBtn('delete', t('Видалити'), () => confirmSheet(t('Видалити «{name}»?', { name: p.name }), t('Скасувати не можна.'), t('Видалити'),
      () => put(g.presets.filter((_, k) => k !== i))), 'danger')] : [],
    actions: [h('button', { type: 'button', class: 'btn', onclick: () => close() }, t('Скасувати')),
      h('button', { type: 'button', class: 'btn primary', onclick: async () => {
        const v = f.values();
        if (!v.name?.trim()) { fieldError(f.inputs.name, t('Заповніть поле «{label}»', { label: t('Назва') })); return; }
        const rec = { id: p?.id ?? api.uid(), name: v.name.trim(), knobs: names().map((n) => [n, values.get(n) ?? 5]),
          ...(v.patch ? { patch: v.patch.trim() } : {}), ...(v.note ? { note: v.note.trim() } : {}) };
        await put(p ? g.presets.map((x, k) => (k === i ? rec : x)) : [...(g.presets ?? []), rec]);
      } }, t('Зберегти'))],
  });
}
