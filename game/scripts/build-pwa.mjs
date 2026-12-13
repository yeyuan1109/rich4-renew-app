// PWA packaging only: the normal native and desktop builds are untouched.
import { readFile, writeFile, copyFile, mkdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, join, relative, sep } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
const shellOnly = process.env.RICH4_NO_ASSETS === '1';
if (!shellOnly) {
  try { await stat(join(dist, 'assets/maps/maps.json')); }
  catch { throw new Error('Missing game assets. Extract your authorized rich4-assets.tar into game/public before building (see PWA.md).'); }
}
await mkdir(join(dist, 'pwa'), { recursive: true });
await copyFile(join(root, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'), join(dist, 'pwa/icon.png'));
const manifest = {
  id: '../', name: '大富翁4 · 高清重製', short_name: '大富翁4', lang: 'zh-Hant',
  start_url: '../', scope: '../', display: 'standalone',
  orientation: 'any', background_color: '#0b3b40', theme_color: '#0b3b40',
  icons: [{ src: 'icon.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' }],
};
await writeFile(join(dist, 'pwa/manifest.webmanifest'), JSON.stringify(manifest, null, 2));
const index = join(dist, 'index.html');
const html = (await readFile(index, 'utf8')).replace('</head>', `  <link rel="manifest" href="./pwa/manifest.webmanifest">
  <link rel="apple-touch-icon" href="./pwa/icon.png">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="大富翁4">
  <meta name="apple-mobile-web-app-status-bar-style" content="black">
</head>`).replace('</body>', `  <script src="./pwa/register.js" defer></script>
</body>`);
await writeFile(join(dist, 'game.html'), html);
await copyFile(join(root, 'scripts/pwa-launcher.html'), index);
await copyFile(join(root, 'scripts/pwa-launcher.mjs'), join(dist, 'pwa/launcher.mjs'));
await copyFile(join(root, 'scripts/pwa-tar.mjs'), join(dist, 'pwa/tar.mjs'));
await copyFile(join(root, 'scripts/pwa-register.js'), join(dist, 'pwa/register.js'));
// Vite's manifest identifies generated code without moving the original assets directory.
const viteManifest = JSON.parse(await readFile(join(dist, '.vite/manifest.json'), 'utf8'));
const code = [...new Set(Object.values(viteManifest).flatMap(entry => [entry.file, ...(entry.css || []), ...(entry.assets || [])])
  .filter(p => typeof p === 'string'))].map(p => join(dist, p));
const files = [index, join(dist, 'game.html'), join(dist, 'pwa/launcher.mjs'), join(dist, 'pwa/tar.mjs'), ...code, join(dist, 'pwa/manifest.webmanifest'), join(dist, 'pwa/icon.png'), join(dist, 'pwa/register.js')];
const digest = createHash('sha256');
for (const p of files.sort()) digest.update(await readFile(p));
const shell = files.map(p => './' + relative(dist, p).split(sep).join('/'));
const template = await readFile(join(root, 'scripts/pwa-sw.js'), 'utf8');
digest.update(template);
const worker = template
  .replace('__SHELL_VERSION__', JSON.stringify(digest.digest('hex').slice(0, 16)))
  .replace('__SHELL_FILES__', JSON.stringify(shell));
await writeFile(join(dist, 'sw.js'), worker);
await writeFile(join(dist, '.nojekyll'), '');
console.log('PWA shell generated (' + shell.length + ' files). Game assets are loaded on demand.');
