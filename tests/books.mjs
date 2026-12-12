import assert from 'node:assert/strict';
import {bookLink, bookRow, fromNotion, publicCover} from '../shared/books.mjs';

const src = 'https://contents.kyobobook.co.kr/sih/fit-in/400x0/pdt/9788932917207.jpg';
const ref = 'file://' + encodeURIComponent(JSON.stringify({source:src+'?t=1234',permissionRecord:{id:'private'}}));
const [row]=fromNotion([{'제목':'앵무새 죽이기','작가':'하퍼 리','표지':JSON.stringify([ref]),'독후감':'private'}]);
assert.deepEqual(row,{title:'앵무새 죽이기',author:'하퍼 리',cover:src});
assert.equal(bookLink(row).href,'https://product.kyobobook.co.kr/detail/S000000581821');
assert.equal(bookLink({...row,cover:null,isbn:'9780306406157'}).href,'https://www.kyobobook.co.kr/product/detailViewKor.laf?barcode=9780306406157');
assert.equal(bookLink({...row,cover:null,isbn:'9780306406158'}).direct,false);
assert.equal(bookLink({title:'릿터 62호 2026 10/11',isbn:'9772508333003'}).direct,false);
assert.equal(bookLink({title:'잡지',productId:'S000000000001'}).href,'https://product.kyobobook.co.kr/detail/S000000000001');
for(const bad of ['javascript:alert(1)','file://%2','https://example.com/cover.jpg','https://contents.kyobobook.co.kr@other.com/img.jpg','https://private.notion.site/file?token=secret']) {
  assert.equal(publicCover(bad),'');
}
const html=bookRow({...row,title:'<제목> " &',author:'</a><script>',productId:'"><script>'});
assert(!html.includes('<script>')&&!html.includes('private'));
assert(html.includes('noopener noreferrer')&&html.includes('referrerpolicy="no-referrer"'));
assert(!bookRow({title:'책',author:''}).includes('<img'));
assert.throws(()=>fromNotion([]));
console.log('Book metadata, privacy, links and fallback passed.');
