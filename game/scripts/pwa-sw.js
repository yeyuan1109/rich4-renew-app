/* Build-time placeholders replaced by build-pwa.mjs. */
const VERSION = __SHELL_VERSION__;
const SHELL = __SHELL_FILES__;
const scope = self.registration.scope;
const prefix = 'rich4-pwa:' + scope + ':';
const shellName = prefix + 'shell:' + VERSION;
const localName = prefix + 'local-assets-v1';
const shellUrls = new Set(SHELL.map(path => new URL(path, scope).href));
const indexUrl = new URL('index.html', scope).href;
const gameUrl = new URL('game.html', scope).href;
const artPath = new URL('assets/', scope).pathname;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(shellName);
    // Avoid flooding mobile Safari with hundreds of font requests at once.
    for (let i=0; i<SHELL.length; i+=12)
      await cache.addAll(SHELL.slice(i,i+12).map(path => new Request(new URL(path,scope),{cache:'reload'})));
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => (n.startsWith(prefix+'shell:') || n.startsWith(prefix+'art:')) && n !== shellName).map(n=>caches.delete(n)));
    await self.clients.claim();
  })());
});
async function shell(url) {
  return (await (await caches.open(shellName)).match(url)) || fetch(url);
}
async function rangeResponse(response, range) {
  // Safari sends byte range requests for audio/video, including offline media.
  const blob = await response.blob();
  const size = blob.size;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range);
  const invalid = () => new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size,'Accept-Ranges':'bytes'}});
  if (!m || (!m[1] && !m[2]) || !size) return invalid();
  let start, end;
  if (!m[1]) { const suffix=Number(m[2]); if (!Number.isSafeInteger(suffix)||suffix<=0) return invalid(); start=Math.max(0,size-suffix); end=size-1; }
  else { start=Number(m[1]); end=m[2]?Math.min(Number(m[2]),size-1):size-1; }
  if (!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start) return invalid();
  const headers=new Headers(response.headers);
  headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
  headers.set('Content-Length',String(end-start+1));headers.set('Accept-Ranges','bytes');
  return new Response(blob.slice(start,end+1),{status:206,headers});
}
async function artwork(request) {
  const url = new URL(request.url);
  url.search = ''; url.hash = '';
  const cache = await caches.open(localName);
  const local = await cache.match(url.href);
  if (local) {
    const range = request.headers.get('range');
    return range ? rangeResponse(local,range) : local;
  }
  try {
    const response = await fetch(request);
    if (/text\/html/i.test(response.headers.get('Content-Type')||'')) return new Response('Missing game asset',{status:404});
    return response;
  } catch { return new Response('Asset not imported or offline',{status:404}); }
}
self.addEventListener('fetch', event => {
  const request=event.request;
  if (request.method!=='GET') return;
  const url=new URL(request.url);
  if (url.origin!==self.location.origin || !url.href.startsWith(scope)) return;
  if (request.mode==='navigate') {
    if (url.pathname===new URL(scope).pathname || url.pathname===new URL(indexUrl).pathname) event.respondWith(shell(indexUrl));
    else if (url.pathname===new URL(gameUrl).pathname) event.respondWith(shell(gameUrl));
    return;
  }
  if (shellUrls.has(url.href)) event.respondWith(shell(url.href));
  else if (url.pathname.startsWith(artPath)) event.respondWith(artwork(request));
});
