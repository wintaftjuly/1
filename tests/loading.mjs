import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
const root=resolve(import.meta.dirname,'..');
for(const directory of ['dist','dist-admin']){
 const html=readFileSync(resolve(root,directory,'index.html'),'utf8');
 assert(Buffer.byteLength(html)<400000,'Initial HTML must stay below 400 KB');
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];new Script(script);
 const css=html.match(/<style>([\s\S]*?)<\/style>/)[1];
 const headers=readFileSync(resolve(root,directory,'_headers'),'utf8');
 for(const block of [script,css]) assert(headers.includes(createHash('sha256').update(block.replace(/\r\n?/g,'\n')).digest('base64')),'CSP hash must match browser-normalized output');
 const sheets=[...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m=>m[1]);
 assert.equal(sheets.length,directory==='dist'?3:1);
 if(directory==='dist')assert.match(sheets[2],/^books\/books\.[a-f0-9]{24}\.css$/);
 const styles=sheets.map(file=>{
  const text=readFileSync(resolve(root,directory,file),'utf8');
  assert(file.includes(createHash('sha256').update(text).digest('hex').slice(0,16)));
  assert(headers.includes('/'+file+'\n  Cache-Control: public, max-age=31536000, immutable'));
  return text;
 }).join('\n');
 const assets=[...new Set((html+styles).match(/assets\/(?:fonts|tapes|print|graphics|icons)\/[^'"\s)]+\.(?:woff2|otf|png|svg)/g))];
 assert(assets.length>=21);
 assert(assets.some(file=>file.includes('ArchiveTitle-Bold.')));
 for(const file of assets){assert(existsSync(resolve(root,directory,file)),`Missing ${file}`);assert(headers.includes('/'+file+'\n  Cache-Control: public, max-age=31536000, immutable'));}
 assert(!html.includes('data:font/'),'Fonts must not block HTML download');
 if(directory==='dist'){assert(html.includes('class="public-archive archive-loading copy-pending"'));assert(!html.includes('class="copy-loading"'));assert(html.includes('role="status"'));}
 assert(!html.match(/<audio\b[^>]*>/)[0].includes('autoplay'),'Music requires the play button in both pages');
 if(directory==='dist'){assert(Buffer.byteLength(html)<110000,'Public HTML must stay below 110 KB');const audio=html.match(/<audio\b[^>]*>/)[0];assert(audio.includes('preload="none"'));assert(!audio.includes('autoplay'));}
 if(directory==='dist'){for(const demo of ['얼굴의','서이현','윤서하'])assert(!html.includes(demo),'Public bundle must never contain demo content');assert.equal(readFileSync(resolve(root,directory,'archive.json'),'utf8'),'[]');assert(/bgm-stream\.[a-f0-9]{16}\.mp3/.test(html));assert(!html.includes("window.addEventListener('load'"),'Music must not wait for all images');}
}
console.log('PASS: initial HTML budget, emitted assets, cache headers, CSP hashes, executable scripts, visible public loading shell');
