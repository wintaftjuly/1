import {readFileSync,existsSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {digest} from '../scripts/bookshelf.mjs';
import {readingIndex} from '../scripts/reading.mjs';
const root=new URL('../',import.meta.url),read=path=>readFileSync(new URL(path,root),'utf8').replaceAll('\r\n','\n');
const html=read('dist/books/index.html'),headers=read('dist/_headers');
assert(!existsSync(new URL('dist-admin/books/',root)));
assert(!read('dist/index.html').includes('href="/books/'));
assert(!html.includes('iframe')&&html.includes('noindex'));
assert(html.includes('ⓒ오늘폰트')&&!html.includes('print-ink')&&!html.includes('artwork.'));
assert(html.includes('<title>Books</title>')&&html.includes('id="shelf-title">Books</h1>'));
assert(html.includes('<time id="reader-date"'));
const icon=html.match(/rel="icon" type="image\/png" href="data:image\/png;base64,([^"]+)"/)[1];
assert(Buffer.from(icon,'base64').equals(readFileSync(new URL('assets/icons/book-home.png',root))));
assert(!/notion\.|attachment:|notion-file-block|amazonaws\.com|file:\/\//i.test(read('recent-books.json')));
for(const item of html.matchAll(/(?:href|src|data-source)="([^"]+)"/g)){
 if(item[1]==='data:image/png;base64,'+icon)continue;
 const url=new URL(item[1],new URL('dist/books/',root));
 assert(url.href.startsWith(new URL('dist/',root).href)&&existsSync(url),item[1]);
 if(!item[1].startsWith('..')){
  assert(item[1].includes(digest(read('dist/books/'+item[1]))));
  assert(headers.includes('/books/'+item[1]+'\n  Cache-Control: public'));
 }
}
const js=read('dist/books/'+html.match(/src="(reader\..+?\.js)"/)[1]);
assert(!/iframe|\.notion\.(site|so)|innerHTML|\.reader-external/.test(js));
assert(!/meta\.page/.test(js)&&js.includes("el('button','shelf-link')") && !js.includes('교보문고'));
const index=JSON.parse(js.match(/^const BOOK_NOTES=(.+);/)[1]);
const books=JSON.parse(read('recent-books.json'));
assert.deepEqual(index.map(row=>row.finishedOn),books.map(book=>book.finishedOn));
const blank={categories:[],reading:[],finishedOn:'2024-02-29'};
assert.deepEqual(readingIndex([blank]),[{categories:[],note:null,finishedOn:'2024-02-29'}]);
for(const finishedOn of [null,undefined,'','2025-02-29','2026-13-01','2026-12-01T08:30:00Z'])
 assert.throws(()=>readingIndex([{...blank,finishedOn}]),/completion day/);
const shelf=html.match(/data-source="\.\.\/(shelf\.[a-f0-9]{24}\.json)"/)[1];
const data=read('dist/'+shelf);
assert.equal(shelf,'shelf.'+digest(data)+'.json');
assert.deepEqual(JSON.parse(data),books.map(({title,author,cover,recommended})=>({title,author,cover,recommended})));
assert(!/아직 기록이 없어요|표지 크게 보기|표지 줄이기|BOOK_LABELS|const s=block\.trim\(/.test(js));
const css=read('dist/books/'+html.match(/href="(books\.[\da-f]+\.css)"/)[1]);
assert(css.includes('OnulGoraesil-ExtraBold.')&&css.includes('OnulSamhwagothic-Regular.'));
assert(css.includes('white-space:pre-wrap')&&!css.includes('zoom-in'));
let pages=0,children=0;
function inspect(page){
 assert(typeof page.body==='string');
 children+=page.children.length;
 for(const sub of page.children)inspect(sub);
}
assert.deepEqual(index,readingIndex(books,read,(file,data)=>{
 const stored=read('dist/books/'+file);
 assert(stored===data&&file==='notes/'+digest(data)+'.json');inspect(JSON.parse(data));pages++;
}));
assert.equal(readdirSync(new URL('dist/books/notes/',root)).length,new Set(index.map(b=>b.note).filter(Boolean)).size);
const written=books.find(b=>b.reading.length);
if(written){
 assert.throws(()=>readingIndex([{...written,title:written.title+'?'}],read,()=>{}),/match/);
 assert.throws(()=>readingIndex([written],()=>'',()=>{}),/changed/);
}
assert.throws(()=>readingIndex([{categories:['https://example.com'],reading:[]}],read,()=>{}));
console.log('Verified standalone reading list',{books:books.length,pages,children});
