# Шмот-н-рол — специфікація

## Дані (IndexedDB `music-gear`, версія 1)

Кожен запис має `id`, `created`, `updated`. Видалення лишають надгробок у `tombstones`, щоб синхронізація з Диском зливала зміни без втрат. Файли фото лежать окремо в `blobs`.

| Сховище | Що |
|---|---|
| `places` | місця: `name`, `parentId` (вкладення), `icon`, `color`, `note` |
| `gear` | техніка (нижче) |
| `wishes` | «Хочу купити»: `name`, `link`, `price`, `note`, `gearId` (докупити наявне) |
| `asks` | розмова з порадником: `q`, `a`, `gear` (id згаданих речей), `focusId`, `date`, `source` |
| `photos` | мініатюри фото |
| `prefs` | налаштування, спільні для пристроїв: свої види (`cats`), перейменовані види (`catNames`), розділи (`sections`) |

### Річ (`gear`)

- `name` (необов'язкова: без неї показуються бренд і модель), `cat` — вид, від нього залежить розділ; `brand`, `model`, `serial`, `color`, `placeId`, `photoId`, `note`, `specs`.
- Характеристики виду: гітари й баси — `gauge`, `tuning`, `scale`, `pickups`; педалі — `volts`, `mA`, `polarity`; підсилювачі — `ampType`, `watts`, `ohms`, `speakers`; кабінети — `watts`, `ohms`, `speakers`; кабелі — `cableLen`, `plugs`; струни — `gauge`.
- Покупка: `price`, `buyDate`, `shop`, `warranty`, `link`, `firstBuy` і `buys` (кожне «+ Купив») — для експорту в Марнотрат.
- Кабелі й струни рахуються кількістю: `qty`, `unit` (шт / компл. / уп.), `low` — поріг «мало». Решта — поштучно.
- Стан `status`: `have`, `sold` (з `soldPrice`), `gift`, `broken`, `lost`; `statusDate`. Не `have` — у «Продане й списане».
- `history` — записи «дата · текст»: куплено, перенесено, продано.

## Вартість

- **Вартість сетапу** — сума `price` (у кількісних — `price × qty`) речей у стані `have`.
- **Витрачено** — перша покупка з картки й кожна «+ Купив».
- **Продано на** — сума `soldPrice`.

## Бот (Cloudflare Worker Хобі-плану)

Адреса й ключ — спільні для застосунків автора на пристрої (`bot-key.js`).

- `POST /api/music-from-url` `{ url | text, cats }` → `{ item, image, note, source }`.
- `POST /api/music-ask` `{ question, gear: [{ id, title, cat, spec }], history: [{ q, a }] (до 3), focus? }` → `{ answer, gear: [id], source }`. Ціни, серійники й місця застосунок не шле.
- `POST /api/gear-image` — фото товару через бота (спільний з Fishing Log).

Помилка 404 означає, що бот ще не оновлений, і застосунок так і пише.

## Спільний origin (vitaliylobko.github.io)

Унікальні для застосунку: база `music-gear`, кеші `music-gear-*` і `shared-image-music-gear`, ключі localStorage `music-gear:*`, файл на Диску `music-gear.json` у папці «Мій сетап». Спільні: `vitaliylobko:google`, `vitaliylobko:bot`.
