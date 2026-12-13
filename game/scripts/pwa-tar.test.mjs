import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assetPath, tarFiles } from './pwa-tar.mjs';
const encoder = new TextEncoder();
function entry(name, text) {
  const bytes = encoder.encode(text);
  const h = new Uint8Array(512);
  const put = (s,i) => h.set(encoder.encode(s),i);
  put(name,0); put(bytes.length.toString(8).padStart(11,'0')+'\0',124);
  put('        ',148); put('0',156); put('ustar\0',257);
  put(h.reduce((a,b)=>a+b,0).toString(8).padStart(6,'0')+'\0 ',148);
  const padded = new Uint8Array(Math.ceil(bytes.length/512)*512);
  padded.set(bytes);
  return [h,padded];
}
test('imports regular asset files and ignores unrelated files',async()=>{
  const archive = new Blob([...entry('./assets/maps/maps.json','{"maps":[1]}'),...entry('README.txt','test'),...entry('public/assets/中文.wav','audio'),new Uint8Array(1024)]);
  const files=[];
  for await(const e of tarFiles(archive)) files.push([e.path,await e.blob.text()]);
  assert.deepEqual(files,[['assets/maps/maps.json','{"maps":[1]}'],['assets/%E4%B8%AD%E6%96%87.wav','audio']]);
});
test('rejects traversal and corrupt/truncated archives',async()=>{
  assert.throws(()=>assetPath('assets/../index.html'),/Unsafe/);
  const corrupt = entry('assets/test','x'); corrupt[0][0]^=1;
  await assert.rejects(async()=>{for await(const e of tarFiles(new Blob([...corrupt,new Uint8Array(1024)]))){}},/checksum/);
  await assert.rejects(async()=>{for await(const e of tarFiles(new Blob(entry('assets/test','x')))){}},/end marker/);
});
