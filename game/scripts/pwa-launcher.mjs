import { tarFiles } from './tar.mjs';
const $ = id => document.getElementById(id);
const base = new URL('./', location.href);
const prefix = 'rich4-pwa:' + base.href + ':';
const localName = prefix + 'local-assets-v1';
const marker = new URL('pwa/local-assets-ready.json', base).href;
const required = new URL('assets/maps/maps.json', base).href;
let ready = false, busy = false, local = false, online = false;
const say = s => { $('status').textContent = s; };
const refresh = () => {
  $('play').disabled = busy || !ready || (!local && !online);
  $('import').disabled = busy || !ready || !$('file').files.length;
  $('file').disabled = busy || !ready;
  $('remove').disabled = busy || !ready || !local;
};
const mime = {json:'application/json',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',avif:'image/avif',svg:'image/svg+xml',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',opus:'audio/ogg',m4a:'audio/mp4',aac:'audio/aac',flac:'audio/flac',mp4:'video/mp4',webm:'video/webm',woff2:'font/woff2',woff:'font/woff',ttf:'font/ttf',txt:'text/plain',bin:'application/octet-stream'};
function contentType(path) { return mime[path.split('.').pop().toLowerCase()] || 'application/octet-stream'; }
const mapsValid = data => Array.isArray(data?.maps) && data.maps.length > 0;
async function check() {
  const cache = await caches.open(localName);
  local = !!(await cache.match(marker)) && !!(await cache.match(required));
  if (!local) {
    try {
      const response = await fetch(required, {cache:'no-store',signal:AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined});
      online = response.ok && mapsValid(await response.json());
    } catch { online = false; }
  }
  say(local ? '本地素材已准备好。可以开始游戏。' : online ? '已检测到服务器素材，可在线游玩；导入后可尝试离线。' : '尚未导入素材，请选择 rich4-assets.tar。');
  refresh();
}
$('file').addEventListener('change', refresh);
$('play').onclick = () => location.href = new URL('game.html', base).href;
$('remove').onclick = async () => {
  if (!confirm('删除本机游戏素材？游戏存档不会被删除。')) return;
  busy = true; refresh();
  try { await caches.delete(localName); local = false; await check(); }
  catch (error) { say('删除失败：' + error.message); }
  finally { busy = false; refresh(); }
};
$('import').onclick = async () => {
  const file = $('file').files[0];
  if (!file || busy) return;
  if (local && !confirm('重新导入会替换旧素材，但保留存档。继续？')) return;
  busy = true; refresh(); $('progress').hidden = false; $('progress').value = 0;
  let touched = false;
  try {
    if (navigator.storage?.persist) await navigator.storage.persist().catch(() => false);
    if (navigator.storage?.estimate) {
      const {quota,usage} = await navigator.storage.estimate();
      if (Number.isFinite(quota) && Number.isFinite(usage) && quota - usage < file.size * 1.05 && !local)
        throw new Error('网页存储空间不足，请释放空间后重试。');
    }
    // Validate the first header before deleting anything.
    const iterator = tarFiles(file);
    let next = await iterator.next();
    if (next.done) throw new Error('未找到 assets/ 文件。请选用原始未压缩 tar 包。');
    await caches.delete(localName); touched = true; local = false;
    const cache = await caches.open(localName);
    let count = 0, bytes = 0;
    while (!next.done) {
      const {path,blob,offset} = next.value;
      const url = new URL(path, base).href;
      await cache.put(url, new Response(blob, {headers:{'Content-Type':contentType(path),'Content-Length':String(blob.size),'Cache-Control':'no-store'}}));
      count++; bytes += blob.size;
      $('progress').value = offset / file.size;
      if (count % 20 === 0 || count === 1) {
        say('正在导入：' + (offset/file.size*100).toFixed(1) + '% · ' + count + ' 个文件');
        await new Promise(resolve => setTimeout(resolve,0));
      }
      next = await iterator.next();
    }
    const maps = await cache.match(required);
    if (!maps || !mapsValid(await maps.json())) throw new Error('素材缺少有效地图清单 assets/maps/maps.json。');
    await cache.put(marker, new Response(JSON.stringify({count,bytes,at:Date.now()}),{headers:{'Content-Type':'application/json'}}));
    local = true; $('progress').value = 1; say('导入完成：' + count + ' 个文件。请先试运行，再开启飞行模式测试。');
  } catch (error) {
    if (touched) { await caches.delete(localName).catch(()=>{}); local = false; }
    say('导入失败：' + (error?.message || error) + '。请保持屏幕开启并检查文件和剩余空间。');
  } finally { busy = false; $('file').value = ''; refresh(); }
};
async function init() {
  if (!isSecureContext || !('serviceWorker' in navigator) || !('caches' in window)) throw new Error('需要 HTTPS 和支持 Service Worker 的浏览器');
  await navigator.serviceWorker.register('./sw.js',{scope:'./'});
  await Promise.race([navigator.serviceWorker.ready, new Promise((_,reject)=>setTimeout(()=>reject(new Error('离线组件安装超时，请检查网络后重新打开')),60000))]);
  if (!navigator.serviceWorker.controller) {
    await new Promise((resolve,reject)=>{
      const timer = setTimeout(()=>reject(new Error('离线组件尚未接管，请关闭并重新打开此 App')),20000);
      const done = () => {if(navigator.serviceWorker.controller){clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',done);resolve();}};
      navigator.serviceWorker.addEventListener('controllerchange',done);done();
    });
  }
  ready = true; await check();
}
init().catch(error=>{say('无法准备离线组件：'+error.message);refresh();});
