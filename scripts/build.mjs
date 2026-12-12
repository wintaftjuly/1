import { cpSync, copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { bookRow } from '../shared/books.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
// HTML parsing normalizes CRLF; CSP hashes must use the same LF source.
const read = file => readFileSync(resolve(root, file), 'utf8').replace(/\r\n?/g, '\n');
// Reassemble large media from bounded source chunks and verify byte integrity.
for(const asset of JSON.parse(read('assets/packed/manifest.json'))){
 const bytes=Buffer.concat(asset.parts.map(part=>readFileSync(resolve(root,part))));
 if(createHash('sha256').update(bytes).digest('hex')!==asset.sha256)throw Error('Media integrity check failed: '+asset.target);
 mkdirSync(resolve(root,asset.target,'..'),{recursive:true});writeFileSync(resolve(root,asset.target),bytes);
}
const encode = value => JSON.stringify(value).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
const portraits = {};
for (let i = 1; i <= 8; i++) {
  const path = `assets/portrait-${i}.svg`;
  portraits[path] = `data:image/svg+xml;base64,${Buffer.from(read(path)).toString('base64')}`;
}
let css = read('style.css') + '\n' + read('archive-layout.css');
for (const file of ['cursor-arrow.svg', 'cursor-cross.svg']) {
  const uri = `data:image/svg+xml;base64,${Buffer.from(read(`assets/${file}`)).toString('base64')}`;
  css = css.replaceAll(`assets/${file}`, uri);
}
const fontFile = 'assets/fonts/OnulSamhwagothic-Regular.woff2';
const spineFont = 'assets/fonts/Transcity-Regular.otf';
// Versioned assets can be cached without inflating the first HTML response.
const externalAssets = new Map();
const generated = new Map();
function stylesheet(name, contents) {
 const digest=createHash('sha256').update(contents).digest('hex').slice(0,16);
 const target=name+'.'+digest+'.css';
 generated.set(target,contents);
 return target;
}
function assetUrl(file) {
 const digest = createHash('sha256').update(readFileSync(resolve(root,file))).digest('hex').slice(0,16);
 const target = file.replace(/(\.[^.]+)$/, `.${digest}$1`);
 externalAssets.set(file,target); return target;
}
css = css.replaceAll(fontFile, assetUrl(fontFile)).replaceAll(spineFont, assetUrl(spineFont));
for (const font of ['ChillJinshuSongHeavy','Danjo-YearDigits','OnulIlmaek-Ascii','ArchiveTitle-Bold']) {
 const file = `assets/fonts/${font}.woff2`;
 css = css.replaceAll(file, assetUrl(file));
}
const grainFile = 'assets/print/grain.png';
css = css.replaceAll(grainFile, assetUrl(grainFile));
const homeIcon = 'assets/icons/book-home.png';
const homeIconUrl = assetUrl(homeIcon);
const coverHorse = 'assets/icons/horse-home.png';
const coverHorseUrl = assetUrl(coverHorse);
const marks = ['triangle','stroke','loop','marks','wave','cross','angle'];
const more = readdirSync(resolve(root,'assets/graphics')).filter(x=>/^scribble-\d+\.svg$/.test(x)).sort();
const markUrls={};
for (const name of [...marks.map(n=>n+'.svg'),...more]) {
 const file = 'assets/graphics/' + name;
 const url = assetUrl(file);
 css = css.replaceAll(file, url);
 markUrls[name.replace('.svg','')]=url;
}
const printMarks=['scribble-19','triangle','stroke','scribble-40','scribble-24','loop','scribble-15','scribble-39','scribble-16','scribble-18','scribble-3','scribble-37','scribble-4','wave','scribble-5','scribble-38','scribble-1','scribble-23','scribble-29','scribble-33','scribble-45','scribble-30','scribble-2','scribble-31'].map(name=>{
 if(!markUrls[name]) throw Error('Missing archive decoration '+name);
 return markUrls[name];
});
const cursorData = file => `data:image/svg+xml;base64,${Buffer.from(read(file)).toString('base64')}`;
const cursors = {
  arrow: 'assets/cursors/left_ptr.svg',
  hand: 'assets/cursors/hand2.svg',
  text: 'assets/cursors/xterm.svg',
  wait: Array.from({ length: 40 }, (_, i) => `assets/cursors/wait/wait-${String(i+1).padStart(2,'0')}.svg`),
};
for (const file of ['left_ptr.svg', 'hand2.svg', 'xterm.svg']) {
  css = css.replaceAll(`assets/cursors/${file}`, cursorData(`assets/cursors/${file}`));
}
const publishedLoader = read('shared/loading.mjs').replaceAll('export async function ', 'async function ');
const tapes = [
 {ratio:'530 / 205',width:114},{ratio:'445 / 205',width:104},
 {ratio:'280 / 365',width:46},{ratio:'280 / 365',width:46},
 {ratio:'637 / 205',width:126},
].map((tape,i)=>({...tape,src:assetUrl(`assets/tapes/tape-${i+1}.png`)}));
const galleryLayout = read('shared/gallery.mjs').replaceAll('export function ', 'function ');
const orderLogic = read('shared/order.mjs').replaceAll('export function ', 'function ');
const mediaValidation = read('shared/media.mjs').replaceAll('export function ', 'function ');
let app = (publishedLoader + '\n' + galleryLayout + '\n' + mediaValidation + '\n' + orderLogic + '\n' + read('manager-order.js') + '\n' + read('app.js') + '\n' + read('publish.js') + '\n' + read('audio.js') + '\n' + read('spine.js') + '\n' + read('cursor.js'))
  .replaceAll('img.src=r.image;', 'img.src=BUNDLED_PORTRAITS[r.image]||r.image;')
  .replace("$('#detail-image').src=r.image;", "$('#detail-image').src=BUNDLED_PORTRAITS[r.image]||r.image;")
  .replace('async function loadCopy(){', 'async function loadCopy(){publishedCopy=validateCopy(BUNDLED_COPY);')
  .replace('records=samples;demo=true;render()', "records=validate(BUNDLED_ARCHIVE);demo=records.some(r=>r.id.startsWith('sample-'));render()")
  .replace("Promise.all([loadCopy(),init()]).finally", "siteCopy=validateCopy(BUNDLED_COPY);records=validate(BUNDLED_ARCHIVE);demo=records.some(r=>r.id.startsWith('sample-'));render();Promise.all([loadCopy(),init()]).finally");
app = `const BUNDLED_CURSORS=${encode(cursors)};\nconst BUNDLED_PORTRAITS=${encode(portraits)};\nconst BUNDLED_ARCHIVE=${encode(JSON.parse(read('archive.json')))};\nconst BUNDLED_COPY=${encode(JSON.parse(read('settings.json')))};\n${app}`;
app = `const BUNDLED_TAPES=${encode(tapes)};\n${app}`;
app = app.replaceAll('</script', '<\\/script');
const hash = text => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
const favicon = `data:image/svg+xml;base64,${Buffer.from(read('favicon.svg')).toString('base64')}`;
const recentBooks = JSON.parse(read('recent-books.json'));
if (!Array.isArray(recentBooks) || recentBooks.length > 5 ||
    recentBooks.some(book => !book || typeof book.title !== 'string' || !book.title.trim() ||
      typeof book.author !== 'string' || book.title.length > 500 || book.author.length > 500)) {
 throw Error('recent-books.json must contain up to five book titles and authors.');
}
const bookRows = recentBooks.map(bookRow).join('');
const lettering = JSON.parse(read('assets/print/years.json'));
for (const key of ['title','author']) {
 lettering[key] = recentBooks.map(book => {
  const print = book[key+'Art'];
  if (!print) return null;
  if (!Number.isInteger(print.w) || print.w < 1 || print.w > 400 || print.h !== 16 ||
      typeof print.src !== 'string' || print.src.length > 80000 || !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(print.src)) throw Error('Invalid book artwork');
  return print;
 });
}
// Keep complete lettering artwork cacheable outside of the initial HTML.
let printCss='.public-archive .print-text{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}\n';
for(const [role,labels] of Object.entries(lettering)){
 for(const [key,art] of Object.entries(labels)){
  if(!art)continue;
  if(!/^\d+$/.test(key))throw Error('Invalid lettering key');
  art.cls='print-'+role+'-'+key;
  printCss+='.'+art.cls+'{--print-art:url("'+art.src+'");--print-width:'+art.w+';--print-height:'+art.h+'}\n';
  delete art.src;
 }
}
const printFile=stylesheet('artwork',printCss);
const readingList = recentBooks.length ? `
 <section class="recent-books" aria-label="최근 완독한 책">
  <ol role="list">${bookRows}</ol>
  <svg class="book-page-tail" viewBox="0 0 22 13" aria-hidden="true" focusable="false">
   <path d="M1 2h19l-4 4M4 6h13l-4 4M7 10h7l-2 2" fill="none" stroke="currentColor"/>
  </svg>
 </section>` : '';
const editorTemplate = read('src/index.html').replace('<!-- recent-books -->', () => readingList);
const publicCopy = {...JSON.parse(read('settings.json')),titleLead:'',titleAccent:'',managerTitle:''};
let publicTemplate = editorTemplate
 .replace(/(<(?:span|em) data-copy="(?:titleLead|titleAccent)">)[^<]*/g,'$1')
 .replace('assets/audio/bgm.mp3',assetUrl('assets/audio/bgm-stream.mp3'))
 .replace('class="copy-loading"', 'class="public-archive archive-loading copy-pending"')
 .replace('<div id="archive"></div>', '<p id="archive-loading" role="status">아카이브를 불러오는 중…</p><div id="archive"></div>')
 .replace(/<div class="header-actions">[\s\S]*?<\/div>/, '')
 .replace(/<button id="edit-selected"[\s\S]*?<\/button>/, '')
 .replace(/<dialog id="(?:manager|editor|publish-dialog)"[\s\S]*?<\/dialog>/g, '');
const toolbarStart = publicTemplate.indexOf('<div id="copy-toolbar"');
const cursorStart = publicTemplate.indexOf('<div id="cursor"');
publicTemplate = publicTemplate.slice(0, toolbarStart) + publicTemplate.slice(cursorStart);
let reader = `const BUNDLED_CURSORS=${encode(cursors)};\nconst BUNDLED_PORTRAITS={};\nconst BUNDLED_ARCHIVE=[];\nconst BUNDLED_COPY=${encode(publicCopy)};\n${publishedLoader}\n${galleryLayout}\n${mediaValidation}\n${read('public.js')}\n${read('showcase.js')}\n${read('audio.js')}\n${read('spine.js')}\n${read('cursor.js')}`;
reader = `const PUBLIC_FONT_URL=${encode(externalAssets.get(fontFile))};\n${read('shared/mobile-font.mjs').replaceAll('export function ','function ')}\n${read('shared/scroll-images.mjs').replaceAll('export function ','function ')}\nconst BUNDLED_TAPES=${encode(tapes)};\n${reader}`;
reader = ('const LETTERING='+encode(lettering)+',PRINT_MARKS='+encode(printMarks)+';\n'+reader).replaceAll('</script', '<\\/script');
function compile(template, script, compiledCss=css) {
 const isReader=template.includes('public-archive');
 const sheet=stylesheet(isReader?'archive':'editor',compiledCss);
 const critical='html{background:#eae5db}.copy-loading body,.copy-pending [data-copy]{visibility:hidden}';
 compiledCss=critical;
 const csp = `default-src 'self'; script-src 'self' ${hash(script)}; style-src 'self' ${hash(compiledCss)}; img-src 'self' data: https:; media-src 'self'; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`;
 const html = template
  .replace(/<link rel="stylesheet" href="[^"]+">/, `<style>${critical}</style><link rel="stylesheet" href="${sheet}">${isReader?'<link rel="stylesheet" href="'+printFile+'">':''}`)
  .replace('href="favicon.svg"', `href="${favicon}"`)
  .replaceAll(homeIcon, homeIconUrl)
  .replaceAll(coverHorse, coverHorseUrl)
  .replace(/<script src="[^"]+" defer><\/script>/, '')
  .replace('</body>', `<script>${script}</script></body>`);
 const headers = `/*\n  Content-Security-Policy: ${csp}\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n/assets/published/*\n  Cache-Control: public, max-age=31536000, immutable\n` + [...externalAssets.values()].map(file=>`/${file}\n  Cache-Control: public, max-age=31536000, immutable\n`).join('');
 const sheets=isReader?[sheet,printFile]:[sheet];
 return {html,sheets,headers:headers+sheets.map(file=>'/'+file+'\n  Cache-Control: public, max-age=31536000, immutable\n').join('')};
}
function outputDirectory(name, bundle) {
 const output = resolve(root, name); rmSync(output, { recursive: true, force: true }); mkdirSync(output, { recursive: true });
 writeFileSync(resolve(output, 'index.html'), bundle.html); writeFileSync(resolve(output, '_headers'), bundle.headers);
 for(const file of bundle.sheets)writeFileSync(resolve(output,file),generated.get(file));
 for (const file of ['archive.json','settings.json','.nojekyll','favicon.svg']) copyFileSync(resolve(root,file),resolve(output,file));
 if(name==='dist'){writeFileSync(resolve(output,'archive.json'),'[]');writeFileSync(resolve(output,'settings.json'),encode(publicCopy));}
 mkdirSync(resolve(output,'assets/fonts'),{recursive:true}); copyFileSync(resolve(root,'assets/fonts/Pretendard-OFL.txt'),resolve(output,'assets/fonts/Pretendard-OFL.txt'));
 for(const [source,target] of externalAssets){mkdirSync(resolve(output,target,'..'),{recursive:true});copyFileSync(resolve(root,source),resolve(output,target));}
 copyFileSync(resolve(root,'assets/fonts/Transcity-SOURCE.txt'),resolve(output,'assets/fonts/Transcity-SOURCE.txt'));
 for (const file of ['ArchiveTitle-Bold-OFL.txt','NotoSerifTC-OFL.txt','NotoSerifKR-OFL.txt','TitleFont-SOURCE.txt','Favicon-SOURCE.txt','ArchiveFonts-SOURCE.txt']) copyFileSync(resolve(root,'assets/fonts/'+file),resolve(output,'assets/fonts/'+file));
 cpSync(resolve(root,'assets/audio'),resolve(output,'assets/audio'),{recursive:true});
 cpSync(resolve(root,'assets/cursors'),resolve(output,'assets/cursors'),{recursive:true});
 cpSync(resolve(root,'assets/published'),resolve(output,'assets/published'),{recursive:true});
}
css=css.replace(/\/\*[\s\S]*?\*\//g,'').replace(/[\r\n\t]+/g,'').replace(/ {2,}/g,' ');
const publicCss=css.replace(/@font-face\{font-family:'ArchiveText'[^}]*\}/g,face=>`@media not all and (pointer:coarse){${face}}`);
const publicBundle = compile(publicTemplate, reader,publicCss), editorBundle = compile(editorTemplate, app);
writeFileSync(resolve(root,'index.html'),publicBundle.html);writeFileSync(resolve(root,'_headers'),publicBundle.headers);
outputDirectory('dist',publicBundle);outputDirectory('dist-admin',editorBundle);
console.log('Built read-only public site in dist/ and separate editor in dist-admin/. Protect the editor with Cloudflare Access before publishing it.');
