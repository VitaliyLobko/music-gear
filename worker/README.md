# Код для бота

`music.js` вставляється в `worker/worker.js` Хобі-плану (репозиторій hobby-planner). Він використовує вже наявні там `authorized`, `json`, `aiQuota`, `publicUrl`, `fetchPage`, `gearSource`, `gearCats`, `claudeJson`, `workersAiJson`, `GEAR_TEXT_*`. Сигнатури звірено з `origin/main` від 22.12.2026.

1. Вставити весь `music.js` після блоку `onGearFromUrl` (Fishing Log).
2. У `fetch()` поруч із `/api/gear-from-url` додати:

   ```js
   if (url.pathname === '/api/music-from-url' && request.method === 'POST') return cors(request, await onMusicFromUrl(request, env));
   if (url.pathname === '/api/music-ask' && request.method === 'POST') return cors(request, await onMusicAsk(request, env));
   ```

3. `npx wrangler deploy` з `worker/`.

Нові ліміти на день у D1 `meta`: `music_calls` (150) і `ask_calls` (100). Окремих секретів не треба: без `ANTHROPIC_API_KEY` працює Workers AI.

Поки бот не оновлено, на нові адреси він відповідає 404. Застосунок тоді пише: «Бот ще не вміє працювати з музичною технікою — його треба оновити» (заповнення з посилання) і «Бот ще не вміє радити» (Порадник).
