// ---------- Мій сетап (music-gear): музична річ зі сторінки магазину й ШІ-порадник ----------
// Вставляється в worker.js Хобі-плану поруч із Fishing Log / Shooter's Log: користується його authorized, json,
// aiQuota, publicUrl, fetchPage, gearSource, gearCats, claudeJson, workersAiJson, GEAR_TEXT_CLAUDE, GEAR_TEXT_LLAMA.
// Маршрути в fetch() — див. worker/README.md.

const MUSIC_DAY_LIMIT = 150;
const musicQuota = (env) => aiQuota(env, 'music_calls', MUSIC_DAY_LIMIT);
// Порадник — окремий ліміт: розмова витрачає запити швидше, ніж заповнення карток
const ASK_DAY_LIMIT = 100;
const askQuota = (env) => aiQuota(env, 'ask_calls', ASK_DAY_LIMIT);
const MUSIC_AMP = ['', 'tube', 'solid', 'hybrid', 'digital'];
const MUSIC_POL = ['', 'neg', 'pos'];

function musicSchema(cats) {
  const str = { type: 'string' };
  const num = { type: 'number' };
  const props = {
    name: str, cat: { type: 'string', enum: cats.map((c) => c.id) }, brand: str, model: str, color: str,
    gauge: str, tuning: str, scale: str, pickups: str, volts: num, mA: num, polarity: { type: 'string', enum: MUSIC_POL },
    ampType: { type: 'string', enum: MUSIC_AMP }, watts: num, ohms: num, speakers: str, cableLen: num, plugs: str, specs: str, note: str,
  };
  return { type: 'object', properties: props, required: Object.keys(props), additionalProperties: false };
}

function musicPrompt(cats) {
  return [
    'Ти заповнюєш картку музичного інструмента чи звукового обладнання в застосунку обліку за текстом сторінки інтернет-магазину.',
    'Бери лише те, що написано на сторінці. Не знаєш — порожній рядок або 0. Нічого не вигадуй.',
    `cat — один із видів (id: назва / розділ): ${cats.map((c) => `${c.id}: ${c.name} / ${c.group}`).join('; ')}.`,
    'name — коротка назва, як людина впише в облік: бренд + модель (+ головне, напр. колір чи кількість струн): «Fender Player Stratocaster HSS», «Boss DS-1», без «купити» й ціни.',
    'brand — виробник; model — модель без бренду; color — назва кольору чи покриття, як на сторінці.',
    'Гітара чи бас: gauge — калібр струн з заводу текстом («10–46», «45–105»); tuning — стрій, якщо вказано; scale — мензура текстом з одиницею («25.5"», «648 мм»);',
    'pickups — звукознімачі коротко («HSS», «2 × хамбакер», «P90», «активні EMG»).',
    'Педаль чи процесор: volts — напруга живлення числом (9, 18); mA — споживаний струм у мА числом; polarity — neg якщо «центр мінус» (як у Boss), pos якщо «центр плюс».',
    'Підсилювач чи кабінет: ampType — tube лампа, solid транзистор, hybrid гібрид, digital цифровий чи моделювання; watts — потужність у Вт числом; ohms — опір навантаження в Ом; speakers — динаміки текстом («1×12"», «4×10"»).',
    'Кабель: cableLen — довжина в метрах числом (300 см → 3); plugs — роз’єми текстом («jack — кутовий jack», «XLR — XLR»).',
    'Струни: gauge — калібр комплекту текстом («10–46»).',
    'Поля, що не стосуються виду, — порожні або 0.',
    'specs — головні характеристики зі сторінки рядками «Назва: значення» українською (до 15 рядків), без доставки, оплати, гарантії й відгуків.',
    'note — одне коротке речення: що неоднозначне чи припущене, або порожньо. Сторінка не про товар — note про це, решта порожня.',
  ].join('\n');
}

const musicNum = (v, max) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n <= max ? Math.round(n * 1000) / 1000 : null;
};
const musicStr = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const musicPick = (v, list) => (list.includes(v) ? v : '');

/** Відповідь моделі → поля форми «Мого сетапу»: лише відомі ключі, числа в розумних межах, порожнє не передаємо. */
function cleanMusic(r, cats) {
  const out = {
    name: musicStr(r?.name, 120), cat: cats.some((c) => c.id === r?.cat) ? r.cat : 'other',
    brand: musicStr(r?.brand, 60), model: musicStr(r?.model, 80), color: musicStr(r?.color, 60),
    gauge: musicStr(r?.gauge, 20), tuning: musicStr(r?.tuning, 30), scale: musicStr(r?.scale, 20), pickups: musicStr(r?.pickups, 40),
    volts: musicNum(r?.volts, 240), mA: musicNum(r?.mA, 5000), polarity: musicPick(r?.polarity, MUSIC_POL),
    ampType: musicPick(r?.ampType, MUSIC_AMP), watts: musicNum(r?.watts, 10_000), ohms: musicNum(r?.ohms, 64), speakers: musicStr(r?.speakers, 30),
    cableLen: musicNum(r?.cableLen, 100), plugs: musicStr(r?.plugs, 60), specs: String(r?.specs ?? '').trim().slice(0, 2000),
  };
  for (const k of Object.keys(out)) if (out[k] === '' || out[k] == null) delete out[k];
  return { item: out, note: musicStr(r?.note, 300) };
}

/**
 * POST /api/music-from-url { url } або { text, url? } і { cats: [{ id, name, group }] } →
 * { item, image, note, source } — як /api/gear-from-url, але з полями музичної техніки.
 */
async function onMusicFromUrl(request, env) {
  if (!await authorized(request, env)) return json({ error: 'unauthorized' }, 401);
  const body = await request.json().catch(() => null);
  const pasted = String(body?.text ?? '').trim();
  const u = body?.url ? publicUrl(body.url) : null;
  if ((!u && !pasted) || pasted.length > GEAR_TEXT_MAX || (body?.url && !u)) return json({ error: 'bad request' }, 400);
  if (!env.ANTHROPIC_API_KEY && !env.AI) return json({ error: 'no-ai' }, 503);
  if (!await musicQuota(env)) return json({ error: 'limit' }, 429);
  const cats = gearCats(body?.cats);
  const max = env.ANTHROPIC_API_KEY ? GEAR_TEXT_CLAUDE : GEAR_TEXT_LLAMA;
  let src;
  if (pasted) {
    src = { ld: null, meta: {}, text: `${u ? `Адреса: ${u.href}\n` : ''}Текст сторінки (вставила людина):\n${pasted}`.slice(0, max), bare: false };
  } else {
    let html;
    try { html = await fetchPage(u); } catch { return json({ error: 'fetch' }, 502); }
    src = gearSource(html, u.href, max);
    if (src.bare) return json({ error: 'empty' }, 422);
  }
  const ask = { system: musicPrompt(cats), text: src.text, schema: musicSchema(cats) };
  let r;
  try {
    r = env.ANTHROPIC_API_KEY
      ? await claudeJson(env, { ...ask, maxTokens: 3000, tag: 'music' })
      : await workersAiJson(env, { ...ask, maxTokens: 1200 });
  } catch (err) {
    console.log('music error', err.stack || err);
    return json({ error: err.message === 'busy' ? 'busy' : 'ai' }, 502);
  }
  if (!r) return json({ error: 'ai' }, 502);
  const { item, note } = cleanMusic(r, cats);
  // Назва, бренд і ціна з розмітки товару надійніші за модель; ціна — лише в гривнях
  if (src.ld?.brand && !item.brand) item.brand = src.ld.brand;
  const price = src.ld?.price && (!src.ld.currency || src.ld.currency === 'UAH') ? src.ld.price : 0;
  if (price > 0 && price < 10_000_000) item.price = Math.round(price * 100) / 100;
  if (!item.name && src.ld?.name) item.name = src.ld.name.slice(0, 120);
  const rawImage = src.ld?.image || src.meta?.['og:image'] || '';
  let image = '';
  try { if (rawImage) image = publicUrl(new URL(rawImage, u?.href).href)?.href ?? ''; } catch { /* бита адреса фото */ }
  return json({ item, image, note, source: env.ANTHROPIC_API_KEY ? 'claude' : 'workers-ai' });
}

// ---------- ШІ-порадник: питання про звук і техніку з урахуванням того, що в людини є ----------

const ASK_SCHEMA = {
  type: 'object',
  properties: { answer: { type: 'string' }, gear: { type: 'array', items: { type: 'string' } } },
  required: ['answer', 'gear'],
  additionalProperties: false,
};

const ASK_PROMPT = [
  'Ти — досвідчений гітарний технік і звукорежисер, порадник у застосунку обліку музичної техніки.',
  'Людина питає про звук, налаштування, порядок педалей, сумісність (живлення, опір), догляд, що купити далі.',
  'Нижче — її техніка: id, назва, вид, характеристики. Радь насамперед тим, що в неї вже є; згадуючи її річ, називай так, як у списку.',
  'Налаштування давай стартовими точками на годиннику ручки («Gain на 11, Tone на 1») і поясни, що крутити далі на слух.',
  'Порядок педалей — списком від гітари до підсилювача з коротким «чому». Живлення педалей рахуй за мА й вольтами зі списку.',
  'Не вигадуй характеристик, яких немає в списку, і не вигадуй цін: якщо радиш купити — лише назва й навіщо, без сум.',
  'Не знаєш точно — так і скажи й порадь, як перевірити на слух. Небезпечне (лампи, висока напруга всередині підсилювача) — лише в майстра.',
  'Відповідай мовою питання, коротко й по ділу: до 12 рядків, абзаци чи пункти «• », без розмітки Markdown, без заголовків.',
  'gear — id речей зі списку, про які йдеться у відповіді (до 6), або порожній масив.',
].join('\n');

const askStr = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Техніка людини одним текстом: «id | назва | вид | характеристики». */
function askGearText(list) {
  return (Array.isArray(list) ? list : []).slice(0, 200)
    .map((g) => [askStr(g?.id, 60), askStr(g?.title, 120), askStr(g?.cat, 60), askStr(g?.spec, 160)].filter(Boolean).join(' | '))
    .filter(Boolean).join('\n');
}

/**
 * POST /api/music-ask { question, gear: [{ id, title, cat, spec }], history: [{ q, a }], focus? } →
 * { answer, gear: [id], source }. Ціни й серійники застосунок сюди не шле.
 */
async function onMusicAsk(request, env) {
  if (!await authorized(request, env)) return json({ error: 'unauthorized' }, 401);
  const body = await request.json().catch(() => null);
  const question = String(body?.question ?? '').trim().slice(0, 1500);
  if (!question) return json({ error: 'bad request' }, 400);
  if (!env.ANTHROPIC_API_KEY && !env.AI) return json({ error: 'no-ai' }, 503);
  if (!await askQuota(env)) return json({ error: 'limit' }, 429);
  const known = new Set((Array.isArray(body?.gear) ? body.gear : []).map((g) => String(g?.id ?? '')));
  const history = (Array.isArray(body?.history) ? body.history : []).slice(-3)
    .map((x) => `Людина: ${askStr(x?.q, 600)}\nТи: ${askStr(x?.a, 1200)}`).join('\n\n');
  const about = body?.focus ? [askStr(body.focus.cat, 60), askStr(body.focus.spec, 200)].filter(Boolean).join('; ') : '';
  const focus = body?.focus ? `Питання про цю річ: ${askStr(body.focus.title, 120)}${about ? ` (${about})` : ''}\n` : '';
  const text = [`Техніка людини:\n${askGearText(body?.gear) || '(список порожній)'}`, history ? `Попередня розмова:\n${history}` : '', `${focus}Питання: ${question}`]
    .filter(Boolean).join('\n\n');
  const ask = { system: ASK_PROMPT, text, schema: ASK_SCHEMA };
  let r;
  try {
    r = env.ANTHROPIC_API_KEY
      ? await claudeJson(env, { ...ask, maxTokens: 2000, tag: 'ask' })
      : await workersAiJson(env, { ...ask, maxTokens: 900, temperature: 0.4 });
  } catch (err) {
    console.log('ask error', err.stack || err);
    return json({ error: err.message === 'busy' ? 'busy' : 'ai' }, 502);
  }
  const answer = String(r?.answer ?? '').trim().slice(0, 4000);
  if (!answer) return json({ error: 'ai' }, 502);
  const gear = (Array.isArray(r?.gear) ? r.gear : []).map(String).filter((id) => known.has(id)).slice(0, 6);
  return json({ answer, gear, source: env.ANTHROPIC_API_KEY ? 'claude' : 'workers-ai' });
}
