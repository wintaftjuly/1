// A magazine's ISSN/barcode can be shared by several issues. Only map exact editions.
const editions = new Map([
  ['9791199244375', 'S000221806429'],
  ['9788932018508', 'S000000569401'],
  ['9788932917207', 'S000000581821'],
  ['9788933872482', 'S000214976322'],
]);

// A Notion file reference may include a workspace id and temporary access data.
// Retain only public, recognized book art paths, never the wrapper or its query.
export function publicCover(value) {
  try {
    if (typeof value === 'string' && value.startsWith('[')) value = JSON.parse(value);
    if (Array.isArray(value)) value = value[0];
    if (typeof value !== 'string') return '';
    if (value.startsWith('file://')) value = JSON.parse(decodeURIComponent(value.slice(7))).source;
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return '';
    const path = url.pathname;
    const kyobo = url.hostname === 'contents.kyobobook.co.kr' &&
      /^\/(?:(?:sih\/fit-in\/\d+x\d+\/)?pdt\/[0-9A-Z]{13}|prvw\/[a-z0-9/]+)\.(?:jpe?g|png|webp)$/i.test(path);
    const minumsa = ['minumsa.minumsa.com','goldenbough.minumsa.com'].includes(url.hostname) &&
      /^\/wp-content\/uploads\/bookcover\/[\w.%-]+\.(?:jpe?g|png|webp)$/i.test(path);
    const aladin = url.hostname === 'image.aladin.co.kr' &&
      /^\/product\/\d+\/\d+\/(?:cover\d*|letslook)\/[\w!-]+\.(?:jpe?g|png|webp)$/i.test(path);
    const other = /^(?:contents\.sixshop\.com\/thumbnails\/uploadedFiles|cover\.millie\.co\.kr\/service\/cover|gongsangondo\.shop\/web\/upload|t1\.daumcdn\.net\/brunch\/service|cdn\.011st\.com\/11dims|cover\.bookoob\.co\.kr\/\d+|image[67]\.coupangcdn\.com\/image\/vendor_inventory|cdn\.imweb\.me\/thumbnail|file\.mk\.co\.kr\/meet\/neds|images-na\.ssl-images-amazon\.com\/images\/I|image\.yes24\.com\/(?:momo|goods)|pbs\.twimg\.com\/media)\/[\w.,!/-]+\.(?:jpe?g|png|webp)$/i.test(url.hostname + path);
    return kyobo || minumsa || aladin || other ? url.origin + path : '';
  } catch { return ''; }
}

function validISBN(value) {
  return typeof value === 'string' && /^97[89]\d{10}$/.test(value) &&
    [...value].reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 3 : 1), 0) % 10 === 0;
}

export function bookLink({title, author, cover, isbn, productId}) {
  const src = /^assets\/covers\/[a-f0-9]{24}\.webp$/.test(cover) ? cover : publicCover(cover);
  const barcode = validISBN(isbn) ? isbn : src.match(/\/pdt\/(\d{13})\./)?.[1];
  const id = typeof productId === 'string' && /^S\d{12}$/.test(productId) ? productId : editions.get(barcode);
  if (id) return {src, href: 'https://product.kyobobook.co.kr/detail/' + id, direct: true};
  if (validISBN(barcode)) {
    return {src, href: 'https://www.kyobobook.co.kr/product/detailViewKor.laf?barcode=' + barcode, direct: true};
  }
  const issue = title.match(/^릿터\s*\d+호\s*(\d{4})/);
  const keyword = issue ? '릿터 ' + issue[1] : [title,author].filter(Boolean).join(' ');
  return {src, href: 'https://search.kyobobook.co.kr/search?keyword=' + encodeURIComponent(keyword), direct: false};
}

export function fromNotion(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 5) throw Error('Expected 1–5 finished books.');
  return rows.map(row => {
    if (!row['제목']?.trim()) throw Error('Missing book title');
    const cover = publicCover(row['표지']);
    return {title: row['제목'].trim(), author: (row['작가'] ?? '').trim(), ...(cover ? {cover} : {})};
  });
}

const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function bookRow(book, popup=false) {
  const {title,author} = book;
  const {src,href,direct} = bookLink(book);
  const label = [title, author, direct ? '교보문고 상세 페이지' : '교보문고 검색', '새 창'].filter(Boolean).join(' · ');
  const img = src ? '<img class="book-cover" src="'+escape(src)+'" alt="" decoding="async" referrerpolicy="no-referrer">' : '';
  const byline = author ? '<span class="book-author">' + escape(author) + '</span>' : '';
  if (popup) return '<li><button class="book-link" type="button" aria-haspopup="dialog" aria-controls="book-reader">' +
    img + '<span class="book-title">' + escape(title) + '</span>' + byline + '</button></li>';
  return '<li><a class="book-link" target="_blank" rel="noopener noreferrer" href="'+escape(href)+'" aria-label="'+escape(label)+'">' +
    img + '<span class="book-title">' + escape(title) + '</span>' + byline + '</a></li>';
}
