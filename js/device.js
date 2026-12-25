// Цифрові прилади (Ampero, Spark): прошивка з історією оновлень і довідник «модель у приладі → справжня педаль».
// Довідник — статичний файл data/<ключ>.json, зібраний з джерел виробника; вантажиться, лише коли відкрили блок.
import { h, sheet, form, fieldError, fmt } from './ui.js';
import { t } from './i18n.js';

/** Який довідник до якого приладу: за назвою моделі. */
export function deviceKey(g) {
  const name = `${g.brand ?? ''} ${g.model ?? ''} ${g.name ?? ''}`;
  if (/ampero\s*ii/i.test(name)) return 'ampero2';
  if (/spark\s*go/i.test(name)) return 'sparkgo';
  return null;
}

const cache = new Map();
/** Довідник приладу або null (файлу немає чи немає зв'язку при першому відкритті). */
export async function loadRef(key) {
  if (!cache.has(key)) {
    cache.set(key, fetch(`./data/${key}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  }
  return cache.get(key);
}

/** Порівняння версій «1.10.2» > «1.9»: по числах, а не як рядки. */
export function newerVersion(a, b) {
  const pa = String(a ?? '').match(/\d+/g)?.map(Number) ?? [];
  const pb = String(b ?? '').match(/\d+/g)?.map(Number) ?? [];
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d > 0;
  }
  return false;
}

/** Блок «Прошивка»: що стоїть, коли оновлював, чи є новіша за довідником. api: { save, logged, today }. */
export function firmwareBox(g, api, box) {
  const key = deviceKey(g);
  const latest = h('p', { class: 'small fw-latest' });
  if (key) {
    loadRef(key).then((ref) => {
      const fw = ref?.firmware;
      if (!fw?.latest) return;
      const when = fw.date ? ` · ${fmt.date(fw.date)}` : '';
      if (!g.firmware) latest.textContent = t('Остання від виробника: {v}{when}', { v: fw.latest, when });
      else if (newerVersion(fw.latest, g.firmware)) { latest.textContent = t('Є новіша: {v}{when} — оновіть через застосунок виробника', { v: fw.latest, when }); latest.classList.add('warn-text'); }
      else latest.textContent = t('Остання версія ✓');
    });
  }
  return box(t('Прошивка'), h('div', {},
    g.firmware
      ? h('div', { class: 'fw-now' }, h('b', {}, g.firmware), g.firmwareDate ? h('span', { class: 'muted small' }, t('з {date}', { date: fmt.date(g.firmwareDate) })) : null)
      : h('p', { class: 'muted small' }, t('Версію ще не записано: подивіться в налаштуваннях приладу чи в його застосунку')),
    latest,
    h('div', { class: 'box-act' }, h('button', { type: 'button', class: 'btn quiet mini', onclick: () => firmwareSheet(g, api) }, g.firmware ? t('Оновив прошивку') : t('Записати версію')))));
}

function firmwareSheet(g, api) {
  const f = form([
    { name: 'v', label: t('Версія'), value: '', required: true, placeholder: g.firmware || '1.0.0', half: true },
    { name: 'date', label: t('Дата'), type: 'dmy', value: api.today(), required: true, half: true },
    { name: 'note', label: t('Що змінилось'), placeholder: t('нові моделі, виправлення') },
  ]);
  const close = sheet(g.firmware ? t('Оновив прошивку') : t('Версія прошивки'), h('div', {}, h('p', { class: 'muted small' }, g.name || [g.brand, g.model].filter(Boolean).join(' ')), f.el), {
    actions: [h('button', { type: 'button', class: 'btn', onclick: () => close() }, t('Скасувати')),
      h('button', { type: 'button', class: 'btn primary', onclick: async () => {
        const v = f.values();
        const ver = String(v.v ?? '').trim();
        if (!ver) { fieldError(f.inputs.v, t('Заповніть поле «{label}»', { label: t('Версія') })); return; }
        close();
        const text = (g.firmware ? t('Прошивка {from} → {to}', { from: g.firmware, to: ver }) : t('Прошивка {to}', { to: ver })) + (v.note ? ` · ${v.note}` : '');
        await api.save({ gear: { put: [api.logged({ ...g, firmware: ver, firmwareDate: v.date }, text, v.date)] } }, [g.id]);
      } }, t('Зберегти'))],
  });
}

/** Блок «Моделі в приладі»: пошук «як називається в приладі → на чому заснована». */
export function modelsBox(g, box) {
  const key = deviceKey(g);
  if (!key) return null;
  const body = h('div', { class: 'models' }, h('p', { class: 'muted small' }, t('Завантажую довідник…')));
  loadRef(key).then((ref) => {
    if (!ref?.models?.length) { body.replaceChildren(h('p', { class: 'muted small' }, t('Довідника для цього приладу ще немає'))); return; }
    let cat = '';
    const q = h('input', { type: 'search', class: 'models-q', placeholder: t('Пошук: Tube Screamer, Plexi, «Silver»…'), 'aria-label': t('Пошук моделі') });
    const ORDER = ['Amp', 'Cab', 'Drive', 'Dist', 'Fuzz', 'Comp', 'Dynamics', 'Wah', 'Filter', 'Pitch', 'Mod', 'EQ', 'Delay', 'Reverb', 'Other'];
    const rank = (c) => (ORDER.includes(c) ? ORDER.indexOf(c) : ORDER.length);
    const cats = [...new Set(ref.models.map((m) => m.cat))].sort((a, b) => rank(a) - rank(b));
    const list = h('div', { class: 'models-list' });
    const chipRow = h('div', { class: 'chips models-cats' });
    const norm = (s) => String(s ?? '').toLowerCase();
    const paint = () => {
      const s = norm(q.value.trim());
      const found = ref.models.filter((m) => (!cat || m.cat === cat) && (!s || [m.name, m.real, m.hint, m.group].some((x) => norm(x).includes(s))));
      list.replaceChildren(...found.slice(0, 80).map((m) => h('div', { class: 'model-row' },
        h('b', {}, m.name), h('span', { class: m.real ? '' : 'muted' }, m.real ?? m.hint ?? t('оригінал не названо')),
        h('small', { class: 'muted' }, (m.group || m.cat) + (m.real && m.official === false ? ` · ${t('неофіційно')}` : '')))),
      found.length > 80 ? h('p', { class: 'muted small' }, t('Ще {n} — уточніть пошук', { n: found.length - 80 })) : null,
      found.length ? null : h('p', { class: 'muted small' }, t('Нічого не знайшлося')));
      chipRow.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.value === cat));
    };
    chipRow.append(...['', ...cats].map((c) => h('button', { type: 'button', dataset: { value: c }, onclick: () => { cat = c; paint(); } }, c || t('Усі'))));
    q.addEventListener('input', paint);
    body.replaceChildren(h('label', { class: 'field' }, q), chipRow, list,
      h('p', { class: 'muted small models-src' }, ref.official_mapping ? t('Відповідності — з матеріалів виробника.') : t('Виробник оригінали не називає; відповідності — з відкритих джерел, позначені «неофіційно».'),
        ' ', t('Моделей: {n}', { n: ref.models.length })));
    paint();
  });
  return box(t('Моделі в приладі'), body);
}
