import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {assembleShelf,topBooks,bookKey,digest} from '../scripts/bookshelf.mjs';
import {publicCover} from '../shared/books.mjs';

const root=new URL('../',import.meta.url);
const read=file=>readFileSync(new URL(file,root),'utf8');
const books=JSON.parse(read('recent-books.json'));
const html=read('dist/index.html');
const file=html.match(/data-source="(shelf\.[0-9a-f]{24}\.json)"/)[1];
const data=read('dist/'+file);
assert.equal(file,'shelf.'+digest(data)+'.json');
const standalone=read('dist/books/index.html');
assert(standalone.includes('data-source="../'+file+'"'));
const script=standalone.match(/src="(reader\.[a-f0-9]+\.js)"/)[1];
assert(html.includes('type="module" src="books/'+script+'"'));
assert(html.includes('<dialog id="book-reader"')&&html.includes('data-notes="books/notes/"'));
assert(!/https?:\/\/books?\.|<iframe|교보문고|class="book-link" target=/.test(html));
assert.equal((html.match(/<button class="book-link" type="button" aria-haspopup="dialog" aria-controls="book-reader"/g)||[]).length,Math.min(5,books.length));
const textRows=JSON.parse(data);
assert.deepEqual(textRows,books.map(({title,author,cover,recommended})=>({title,author,cover,recommended})));
const js=read('dist/books/'+script);
assert.deepEqual(JSON.parse(js.match(/^const RECENT_BOOKS=(.+);/m)[1]),textRows.slice(0,5));
const art={};
for(const file of readdirSync(new URL('assets/print/shelf/',root)))Object.assign(art,JSON.parse(read('assets/print/shelf/'+file)));
const shelf=assembleShelf(books,art,()=>{});
assert.equal(shelf.length,books.length);
assert.equal((html.match(/class="book-link"/g)||[]).length,Math.min(5,books.length));
assert(html.includes('aria-controls="bookshelf"')&&html.includes('<h2 id="shelf-title">Books</h2>'));
assert(html.includes('aria-label="Books 전체 보기"')&&html.includes('title="Books"'));
assert(html.includes('class="recent-books" aria-label="Books"')&&!html.includes('최근 읽은 책'));
const footer=html.match(/<footer>(.*?)<\/footer>/s)?.[1];
assert.equal(footer?.replace(/<[^>]+>/g,'').trim(),'ⓒ오늘폰트');
assert(html.includes('id="shelf-search"')&&!html.includes('placeholder="제목 · 작가"'));
assert(!read('dist-admin/index.html').includes('class="shelf-open"'));
assert(!/notion-file-block:|file:\/\/|attachment:|notion\.site|\.amazonaws\.com|X-Amz-|독후감|완독일/.test(data));
for(const [i,b] of shelf.entries()){
 assert.deepEqual(Object.keys(b).sort(),['a','author','cover','href','recommended','t','title']);
 for(const field of ['title','author','recommended','cover'])assert.equal(b[field],books[i][field]);
 assert.equal(typeof b.recommended,'boolean');
 assert(b.t.length&&(!b.author||b.a.length));
 assert.match(b.href,/^https:\/\/(?:product|www|search)\.kyobobook\.co\.kr\//);
 if(b.cover.startsWith('assets/'))assert(existsSync(new URL('dist/'+b.cover,root)));
 else if(b.cover)assert.equal(publicCover(b.cover),b.cover);
}
assert.deepEqual(topBooks(shelf).map(b=>b.title),books.slice(0,5).map(b=>b.title));
const record={title:'목록',author:'',recommended:false,cover:''};
const mock={[bookKey(record)]:[[[40,'iVBORw0KGgoAA==']],[]]};
const [safe]=assembleShelf([{...record,privateNote:'not public'}],mock);
assert(!('privateNote' in safe));
for(const cover of ['file://secret','https://private.example.com/i.jpg','assets/covers/../../unsafe','https://image.aladin.co.kr/product/1/2/cover/abc.jpg?token=private']){
 assert.throws(()=>assembleShelf([{...record,cover}],mock));
}
assert.throws(()=>assembleShelf([{...record,recommended:'yes'}],mock));
assert.throws(()=>assembleShelf([{...record,title:'other edition'}],mock));
console.log('Verified shelf rows, recommendations, safe covers, header and accessible dialog');
