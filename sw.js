importScripts('./version.js');

const CACHE = `music-gear-${self.APP_VERSION}-${self.APP_BUILD}`;
const ASSETS = [
  './',
  './index.html',
  './version.js',
  './manifest.webmanifest',
  './starter.json',
  './css/app.css',
  './js/app.js',
  './js/ask.js',
  './js/studio.js',
  './js/board.js',
  './js/board-wires.js',
  './js/board-link.js',
  './js/power.js',
  './js/learn.js',
  './js/lesson-data.js',
  './js/marathon.js',
  './js/theory.js', './js/ear.js',
  './js/theory-data.js',
  './js/theory-why.js',
  './js/how-data.js',
  './js/guitar-amp.js',
  './js/mine.js',
  './js/course.js',
  './js/backing.js',
  './js/track.js',
  './js/course-store.js',
  './js/course-notes.js',
  './js/guitar-sound.js',
  './js/listen.js',
  './js/recorder.js',
  './js/rec-worklet.js',
  './js/take-report.js',
  './js/presets.js',
  './js/device.js',
  './data/ampero2.json',
  './data/sparkgo.json',
  './js/config.js',
  './js/db.js',
  './js/sync.js',
  './js/progress.js', './js/today.js', './js/progress-view.js', './js/songs.js',
  './js/metal-tracks.js',
  './js/google-token.js',
  './js/google-renew.js',
  './js/ui.js',
  './js/i18n.js',
  './js/photos.js',
  './js/changelog.js',
  './js/bot.js',
  './js/nfc.js',
  './js/bot-key.js',
  './js/vendor/qrcode.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/author.jpg',
  './icons/cat-portrait.png',
];

// Файли — повз HTTP-кеш браузера: GitHub Pages віддає max-age=600, і без reload
// оновлення 10 хвилин після релізу ставило б старі файли.
// CDN Pages ще кілька хвилин після релізу віддає частину файлів старими, і cache: 'reload' це не обходить:
// кожен файл — за адресою з міткою складання (CDN такої ще не бачив), у кеш — під чистою адресою.
// version.js не тієї складання — установку зриваємо, наступна спроба буде пізніше.
async function precache() {
  const files = await Promise.all(ASSETS.map(async (url) => {
    const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}shell=${self.APP_BUILD}`, { cache: 'reload' });
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    // Тіло — одразу: непрочитані відповіді тримають з'єднання (6 на сервер), і решта запитів чекала б вічно
    return [url, res.headers, await res.blob()];
  }));
  const version = files.find(([url]) => url === './version.js')[2];
  if (!(await version.text()).includes(`'${self.APP_BUILD}'`)) throw new Error('stale version.js');
  const cache = await caches.open(CACHE);
  await Promise.all(files.map(([url, headers, body]) => cache.put(url, new Response(body, { headers }))));
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Лише свої старі версії: на vitaliylobko.github.io поруч живуть інші застосунки зі своїми кешами
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('music-gear-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

// «Поділитися» → Шмот-н-рол (share_target у manifest): картинку — у кеш, застосунок забере її за ?go=shared
async function receiveShare(request) {
  try {
    const data = await request.formData();
    const file = data.get('image');
    const cache = await caches.open('shared-image-music-gear');
    if (file && file.size) await cache.put('shared', new Response(file, { headers: { 'Content-Type': file.type || 'image/jpeg' } }));
    else {
      // Поділились сторінкою: браузер дає адресу в url або в text разом із назвою
      const link = [data.get('url'), data.get('text'), data.get('title')].filter(Boolean).join(' ').trim();
      if (link) await cache.put('shared-link', new Response(link, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
    }
  } catch { /* не вийшло — застосунок просто відкриється */ }
  return Response.redirect(new URL('?go=shared', self.registration.scope).href, 303);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method === 'POST' && url.searchParams.get('go') === 'shared') {
    event.respondWith(receiveShare(request));
    return;
  }
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      return await fetch(request);
    } catch (err) {
      if (request.mode === 'navigate') return caches.match('./index.html');
      throw err;
    }
  })());
});
