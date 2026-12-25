// В разработке (/sw.js?dev) работают только уведомления: кеш мешал бы видеть изменения в коде
const DEV = new URL(self.location.href).searchParams.has('dev');
const SHELL = 'shell-v1';
const ASSETS = 'assets-v1';
const SESSION = 'session-v1';
const MAX_ASSETS = 150;

self.addEventListener('install', event => {
  self.skipWaiting();
  // Сессию сохраняем сразу: первая загрузка страницы прошла ещё мимо service worker
  if (!DEV) event.waitUntil(Promise.all([saveShell('/lists'), saveShell('/lists/_'), saveSession()]).catch(() => {}));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keep = DEV ? [] : [SHELL, ASSETS, SESSION];
      for (const name of await caches.keys()) if (!keep.includes(name)) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

// Страница вместе со скриптами и стилями, на которые она ссылается
async function saveShell(path) {
  const response = await fetch(path);
  if (!response.ok) return;
  const html = await response.clone().text();
  await (await caches.open(SHELL)).put(path, response);
  const files = new Set(html.match(/\/_next\/static\/[^"'\s\\)]+/g) || []);
  await Promise.all([...files].map(file => asset(new Request(file)).catch(() => {})));
}

async function saveSession() {
  const response = await fetch('/api/auth/session');
  if (response.ok) await (await caches.open(SESSION)).put('/api/auth/session', response);
}

// Имена файлов сборки содержат хеш, поэтому сохранённая копия не устаревает
async function asset(request) {
  const cache = await caches.open(ASSETS);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_ASSETS)).map(key => cache.delete(key)));
  }
  return response;
}

// Сначала сеть. Если она молчит или отвечает ошибкой, отдаём сохранённое.
async function networkFirst(request, cacheName, key, wait) {
  const cache = await caches.open(cacheName);
  const network = fetch(request).then(async response => {
    if (response.ok && !response.redirected) await cache.put(key, response.clone());
    return response;
  });
  const saved = await cache.match(key);
  if (!saved) return network;
  const timeout = new Promise(resolve => setTimeout(() => resolve(saved), wait));
  return Promise.race([network.then(r => (r.status >= 500 ? saved : r)), timeout]).catch(() => saved);
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (DEV || request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/_next/static/')) return event.respondWith(asset(request));

  // Без этого потеря связи выглядела бы как выход из аккаунта
  if (url.pathname === '/api/auth/session') {
    return event.respondWith(networkFirst(request, SESSION, '/api/auth/session', 3000));
  }

  if (request.mode === 'navigate') {
    // Страница любого списка одна и та же, различаются только данные
    if (/^\/lists\/[^/]+$/.test(url.pathname)) event.respondWith(networkFirst(request, SHELL, '/lists/_', 4000));
    else if (url.pathname === '/lists') event.respondWith(networkFirst(request, SHELL, '/lists', 4000));
  }
});

self.addEventListener('push', event => {
  const message = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(message.title || 'U-List', {
      body: message.body,
      tag: message.tag,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge.png',
      data: { url: message.url || '/lists' },
    }),
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const { url } = event.notification.data;
  event.waitUntil(
    (async () => {
      const [client] = await self.clients.matchAll({ type: 'window' });
      if (!client) return self.clients.openWindow(url);
      await client.focus();
      client.postMessage({ type: 'open', url });
    })(),
  );
});
