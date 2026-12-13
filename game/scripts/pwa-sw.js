/* Build-time placeholders are replaced by build-pwa.mjs. */
const VERSION = __SHELL_VERSION__;
const SHELL = __SHELL_FILES__;
const scope = self.registration.scope;
const prefix = 'rich4-pwa:' + scope + ':';
const shellName = prefix + 'shell:' + VERSION;
const artName = prefix + 'art:' + VERSION;
const shellUrls = new Set(SHELL.map(path => new URL(path, scope).href));
const indexUrl = new URL('index.html', scope).href;
const artPath = new URL('assets/', scope).pathname;
const codePath = new URL('pwa-code/', scope).pathname;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(shellName).then(cache =>
    cache.addAll(SHELL.map(path => new Request(new URL(path, scope), { cache: 'reload' })))
  ));
  // A new version waits until all old game windows close; do not interrupt play.
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith(prefix) && n !== shellName && n !== artName).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function navigation(request) {
  try {
    const response = await fetch(request);
    if (response.ok) return response;
    if (response.status < 500) return response;
  } catch { /* offline */ }
  return (await caches.open(shellName)).match(indexUrl).then(response => response || Response.error());
}
async function codeResponse(request) {
  const cache = await caches.open(shellName);
  return (await cache.match(request)) || fetch(request);
}

// Only cache successful, small, same-origin assets that the game actually used.
// No attempt to download the entire multi-GB archive or intercept multiplayer traffic.
let writes = Promise.resolve();
async function remember(request, response) {
  const cache = await caches.open(artName);
  await cache.put(request, response);
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - 350))) await cache.delete(key);
}
async function artwork(event) {
  const request = event.request;
  try {
    const response = await fetch(request);
    const length = Number(response.headers.get('content-length'));
    if (response.ok && response.status === 200 && length > 0 && length <= 4 * 1024 * 1024 &&
        !/text\/html/i.test(response.headers.get('content-type') || '') &&
        !/no-store/i.test(response.headers.get('cache-control') || '')) {
      const copy = response.clone();
      // Keep writes serialized so cache pruning does not race.
      writes = writes.then(() => remember(request, copy)).catch(() => {});
      event.waitUntil(writes);
    }
    return response;
  } catch {
    return (await caches.open(artName)).match(request).then(response => response || Response.error());
  }
}
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(scope)) return;
  if (request.mode === 'navigate' && (url.pathname === new URL(scope).pathname || url.pathname === new URL(indexUrl).pathname)) {
    event.respondWith(navigation(request));
  } else if (shellUrls.has(url.href) || url.pathname.startsWith(codePath)) {
    event.respondWith(codeResponse(request));
  } else if (url.pathname.startsWith(artPath)) {
    event.respondWith(artwork(event));
  }
});
