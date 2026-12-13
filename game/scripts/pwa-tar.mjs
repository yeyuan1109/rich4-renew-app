// Minimal, bounded-memory reader for uncompressed ustar/PAX/GNU tar files.
// Yields only regular files, with a Blob slice rather than a copy of the archive.
const decoder = new TextDecoder();
const field = (b, from, to) => decoder.decode(b.subarray(from, to)).split('\0')[0];
function number(b) {
  if (b[0] & 128) {
    if (b[0] & 64) throw new Error('Unsupported negative tar number');
    let n = b[0] & 127;
    for (let i = 1; i < b.length; i++) n = n * 256 + b[i];
    if (!Number.isSafeInteger(n)) throw new Error('Tar number too large');
    return n;
  }
  const s = decoder.decode(b).replace(/\0/g, '').trim();
  if (!/^[0-7]*$/.test(s)) throw new Error('Invalid tar number');
  return parseInt(s || '0', 8);
}
function pax(bytes) {
  const out = {};
  let offset = 0;
  while (offset < bytes.length) {
    const space = bytes.indexOf(32, offset);
    if (space < 0) throw new Error('Invalid PAX record');
    const n = Number(decoder.decode(bytes.subarray(offset, space)));
    if (!Number.isSafeInteger(n) || n <= space - offset + 1 || offset + n > bytes.length || bytes[offset+n-1] !== 10)
      throw new Error('Invalid PAX record length');
    const line = decoder.decode(bytes.subarray(space + 1, offset + n - 1));
    const eq = line.indexOf('=');
    if (eq < 0) throw new Error('Invalid PAX record value');
    out[line.slice(0, eq)] = line.slice(eq + 1);
    offset += n;
  }
  return out;
}
export function assetPath(name) {
  const parts = name.replace(/^(\.\/)+/, '').split('/');
  if (parts[0] === 'public') parts.shift();
  if (parts[0] !== 'assets') return null;
  if (parts.length < 2 || parts.some(p => !p || p === '..' || p === '.' || /[\\\u0000-\u001f]/.test(p)))
    throw new Error('Unsafe asset path: ' + name);
  return parts.map(encodeURIComponent).join('/');
}
export async function* tarFiles(file) {
  let offset = 0, next = {}, global = {}, long = '';
  while (offset + 512 <= file.size) {
    const header = new Uint8Array(await file.slice(offset, offset + 512).arrayBuffer());
    if (header.every(x => x === 0)) {
      if (offset + 1024 > file.size) throw new Error('Incomplete tar ending');
      const second = new Uint8Array(await file.slice(offset + 512, offset + 1024).arrayBuffer());
      if (!second.every(x => x === 0)) throw new Error('Invalid tar ending');
      return;
    }
    const expected = number(header.subarray(148, 156));
    const actual = header.reduce((sum, byte, i) => sum + (i >= 148 && i < 156 ? 32 : byte), 0);
    if (actual !== expected) throw new Error('Invalid tar header checksum at ' + offset);
    const kind = String.fromCharCode(header[156] || 48);
    const meta = ['x', 'g', 'L', 'K'].includes(kind);
    const attrs = { ...global, ...next };
    const size = !meta && attrs.size !== undefined ? Number(attrs.size) : number(header.subarray(124, 136));
    const start = offset + 512, end = start + size;
    const after = start + Math.ceil(size / 512) * 512;
    if (!Number.isSafeInteger(size) || size < 0 || !Number.isSafeInteger(after) || after > file.size)
      throw new Error('Truncated or invalid tar entry');
    const blob = file.slice(start, end);
    offset = after;
    if (meta) {
      if (size > 1024 * 1024) throw new Error('Oversized tar metadata');
      const bytes = new Uint8Array(await blob.arrayBuffer());
      if (kind === 'x') next = { ...next, ...pax(bytes) };
      if (kind === 'g') global = { ...global, ...pax(bytes) };
      if (kind === 'L') long = decoder.decode(bytes).split('\0')[0];
      continue;
    }
    const pre = field(header, 345, 500);
    const name = attrs.path || long || (pre ? pre + '/' : '') + field(header, 0, 100);
    next = {}; long = '';
    if (kind === '5') continue;
    const path = assetPath(name);
    if (!path) continue;
    if (kind !== '0' && kind !== '7') throw new Error('Unsupported asset entry: ' + name);
    yield { path, blob, offset };
  }
  throw new Error('Missing tar end marker');
}
