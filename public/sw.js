const CACHE_NAME = 'adnt-app-v28-diaconato-portal-visitantes';
const APP_SHELL = ['/manifest.webmanifest', '/Logo_AD_Novo_Tempo_transparente.png', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (event) => { event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (event) => { event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('/index.html')),
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        void caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return response;
    })),
  );
});
self.addEventListener('push', (event) => {
  let payload = { title: 'AD Novo Tempo', body: 'Você recebeu uma nova notificação.', url: '/membro' };
  try { payload = { ...payload, ...event.data.json() }; } catch { /* usa a mensagem padrão */ }
  event.waitUntil(self.registration.showNotification(payload.title, { body: payload.body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url: payload.url }, tag: payload.tag }));
});
self.addEventListener('notificationclick', (event) => { event.notification.close(); event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => { const target = event.notification.data?.url || '/'; const existing = clients.find((client) => 'focus' in client); if (existing) { existing.navigate(target); return existing.focus(); } return self.clients.openWindow(target); })); });
