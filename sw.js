/* Молочко — оффлайн-кэш. Поднимайте CACHE при каждом обновлении приложения. */
const CACHE = 'molochko-v21';
const ASSETS = ['./', './index.html', './privacy.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-ny-192.png', './icon-ny-512.png', './manifest-ny.webmanifest', './fonts/comfortaa-cyrillic.woff2', './fonts/comfortaa-latin.woff2', './fonts/nunito-cyrillic.woff2', './fonts/nunito-latin.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== 'molochko-actions').map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, e.request.mode === 'navigate' ? { ignoreSearch: true } : undefined).then((hit) => {
      if (hit) return hit;
      return fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});

/* Кнопки в уведомлении «пора кормить»: «Левой», «Правой», «+10 мин».
   Приложение не открываем: передаём нажатие открытой (свёрнутой) странице и
   на всякий случай сохраняем его — страница заберёт при следующем запуске. */
const ACTS = ['left', 'right', 'snooze'];

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  if (ACTS.indexOf(e.action) !== -1) {
    const msg = { type: 'molochko-action', action: e.action, at: Date.now(), id: Date.now() + '-' + Math.random().toString(36).slice(2, 8) };
    e.waitUntil(
      caches.open('molochko-actions')
        .then((c) => c.put('./__action', new Response(JSON.stringify(msg), { headers: { 'Content-Type': 'application/json' } })))
        .catch(() => {})
        .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
        .then((list) => {
          if (list.length) { list.forEach((c) => c.postMessage(msg)); return; }
          return caches.open('molochko-actions').then((c) => c.delete('./__action')).catch(() => {})
            .then(() => self.clients.openWindow('./?do=' + e.action + '&t=' + msg.at));
        })
    );
    return;
  }
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      if (list.length) return list[0].focus();
      return self.clients.openWindow('./');
    })
  );
});
