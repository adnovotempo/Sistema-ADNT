// O nome do cache abaixo é trocado sozinho a cada publicação (vite.config.ts).
const CACHE_NAME = 'adnt-app-local';
// Caminhos relativos ao local do service worker: funciona na raiz (Netlify)
// e em subpastas (GitHub Pages).
const BASE = new URL('./', self.location.href);
const at = (path) => new URL(path.replace(/^\/+/, ''), BASE).href;
const INDEX = at('index.html');
const APP_SHELL = [at('membro.webmanifest'), at('admin.webmanifest'), at('logo-adnt.png'), at('icons/icon-192.png'), at('icons/icon-512.png')];

// Guarda a página inicial já na instalação: como o cache muda a cada publicação,
// sem isso o aplicativo não abriria sem internet logo depois de uma atualização.
const precacheIndex = (cache) => fetch(new Request(INDEX, { cache: 'reload' }))
  .then((response) => {
    if (!response.ok) return undefined;
    // Resposta que passou por redirecionamento não pode ser devolvida numa navegação.
    const clean = response.redirected ? new Response(response.body, { status: response.status, statusText: response.statusText, headers: response.headers }) : response;
    return cache.put(INDEX, clean);
  })
  .catch(() => undefined);

self.addEventListener('install', (event) => { event.waitUntil(caches.open(CACHE_NAME).then((cache) => Promise.all([cache.addAll(APP_SHELL), precacheIndex(cache)])).then(() => self.skipWaiting())); });
self.addEventListener('activate', (event) => { event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(INDEX, copy));
          }
          return response;
        })
        .catch(() => caches.match(INDEX)),
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
      // Um arquivo que deixou de existir volta como a página inicial (HTML).
      // Guardar isso deixaria o aparelho com um pedaço quebrado para sempre.
      const isHtml = (response.headers.get('content-type') || '').includes('text/html');
      if (response.ok && !isHtml) {
        const copy = response.clone();
        void caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return response;
    })),
  );
});
self.addEventListener('push', (event) => {
  let payload = { title: 'Portal do Membro · AD Novo Tempo', body: 'Você recebeu uma nova notificação.', url: '/membro' };
  try { payload = { ...payload, ...event.data.json() }; } catch { /* usa a mensagem padrão */ }
  event.waitUntil(self.registration.showNotification(payload.title, { body: payload.body, icon: at('icons/icon-192.png'), badge: at('icons/badge-96.png'), data: { url: payload.url }, tag: payload.tag }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const raw = event.notification.data?.url || '/membro';
  const target = /^https?:/i.test(raw) ? raw : at(raw);
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => 'focus' in client);
    if (existing) { existing.navigate(target); return existing.focus(); }
    return self.clients.openWindow(target);
  }));
});
