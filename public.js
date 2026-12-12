'use strict';
const $ = selector => document.querySelector(selector);
let records = [], siteCopy = { ...BUNDLED_COPY }, observer;
function el(tag, cls, text) { const node = document.createElement(tag); if (cls) node.className = cls; if (text !== undefined) node.textContent = text; return node; }
function validImage(image) { return isAllowedImage(image); }
function validateRecords(data) {
 if (!Array.isArray(data) || data.length > 300) throw Error('Invalid archive');
 const ids = new Set();
 return data.map((row, index) => {
  if (!row || typeof row.name !== 'string' || !row.name.trim() || row.name.length > 80 || typeof row.community !== 'string' || !row.community.trim() || row.community.length > 120 || !Number.isInteger(row.year) || row.year < 1900 || row.year > 2100 || !validImage(row.image) || row.image.length > 2500000 || typeof row.note !== 'string' || row.note.length > 2000 || (row.altName !== undefined && (typeof row.altName !== 'string' || row.altName.length > 120))) throw Error('Invalid character');
  const id = typeof row.id === 'string' && row.id.length < 100 ? row.id : 'character-' + index;
  if (ids.has(id)) throw Error('Duplicate character'); ids.add(id);
  return {id, name: row.name, community: row.community, year: row.year, image: row.image, thumbnailImage:validImage(row.thumbnailImage)?row.thumbnailImage:'', detailImage:validImage(row.detailImage)?row.detailImage:row.image, note: row.note, altName: (row.altName || '').trim()};
 });
}
function validateCopy(data) {
 if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid copy');
 const next = {};
 for (const key of ['titleLead','titleAccent','subtitle','spine','characterLabel','seasonLabel','viewStory','footerHandle']) {
  const value = data[key] ?? BUNDLED_COPY[key];
  if (typeof value !== 'string' || value.length > 600) throw Error('Invalid text');
  next[key] = value;
 }
 if (next.titleLead.trim() === '是' && next.titleAccent.trim() === '.否') next.titleAccent = '否';
 if (/^VIEW STORY/i.test(next.viewStory)) next.viewStory = '더보기';
 next.spine = next.spine.replace(/\s*[—–-]\s*\d+\s*\/\s*∞\s*$/, '');
 next.spine = next.spine.charAt(0).toUpperCase() + next.spine.slice(1).toLowerCase();
 if (next.subtitle.trim() === 'THE CHARACTER FILES') next.subtitle = 'ONE NAN';
 return next;
}
function applyCopy() {
 document.querySelectorAll('[data-copy]').forEach(node => { if (node.dataset.copy in siteCopy) node.textContent = siteCopy[node.dataset.copy]; });
 const isArchiveLogo = siteCopy.titleLead.trim() === '是' && siteCopy.titleAccent.trim() === '否';
 document.title = isArchiveLogo ? '是否' : [siteCopy.titleLead, siteCopy.titleAccent].filter(Boolean).join(' ') || 'Character Archive';
}
function showDetail(id) {
 const row = records.find(record => record.id === id); if (!row) return;
 $('#detail-image').src = BUNDLED_PORTRAITS[row.detailImage] || row.detailImage || row.image; $('#detail-image').alt = row.name;
 $('#detail-name').textContent = row.name; $('#detail-alt-name').textContent = row.altName || ''; $('#detail-alt-name').hidden = !row.altName;
 $('#detail-community').textContent = row.community; $('#detail-note').textContent = row.note;
 $('#detail').showModal();
}
let archiveMode='list';
let disconnectGallery=()=>{};
try { if (localStorage.getItem('archiveMode')==='grid') archiveMode='grid'; } catch {}
function finishedType(node, art) {
 if(!art) return;
 const text=el('span','print-text',node.textContent);
 const print=el('span','print-ink '+art.cls);
 print.setAttribute('aria-hidden','true');
 node.replaceChildren(text, print);
 node.classList.add('printed');
}
function createModeSwitch(nav) {
 const galleryOnly=matchMedia('(max-width:740px), (pointer:coarse) and (hover:none)');
 disconnectGallery();
 const controls=el('div','view-switch');
 controls.setAttribute('role','group');
 controls.setAttribute('aria-label','보기 방식');
 const setMode=()=>{
  const mode=galleryOnly.matches?'grid':archiveMode;
  controls.hidden=galleryOnly.matches;
  $('#archive').dataset.mode=mode;
  for (const b of controls.children) b.setAttribute('aria-pressed',String(mode===b.dataset.view));
 };
 for(const [mode,label] of [['grid','사진 보기'],['list','목록 보기']]) {
  const button=el('button','view-'+mode);
  button.type='button';button.dataset.view=mode;button.title=label;
  button.setAttribute('aria-label',label);button.setAttribute('aria-controls','archive');
  button.onclick=()=>{
   const current=nav.querySelector('a.active');
   const section=current && document.getElementById(current.hash.slice(1));
   const wasScrolled=section && $('#archive').getBoundingClientRect().top < nav.getBoundingClientRect().bottom-2;
   archiveMode=mode;setMode();
   if(wasScrolled) section.scrollIntoView({behavior:'instant',block:'start'});
   try { localStorage.setItem('archiveMode',mode); } catch {}
  };
  controls.append(button);
 }
 nav.append(controls);setMode();
 galleryOnly.addEventListener('change',setMode);
 disconnectGallery=()=>galleryOnly.removeEventListener('change',setMode);
}
function createIndex(group,grid,start) {
 const list=el('div','character-list');
 list.setAttribute('role','group');
 list.setAttribute('aria-label',group[0].year+'년 캐릭터 목록');
 const cards=[...grid.children],mark=el('div','preview-mark');
 mark.setAttribute('aria-hidden','true');grid.prepend(mark);
 function highlight(i){
  if(list.children[i].classList.contains('is-current'))return;
  cards.forEach((card,n)=>{
   card.classList.toggle('is-current',n===i);
   list.children[n].classList.toggle('is-current',n===i);
  });
  const index=(start+i)%PRINT_MARKS.length;
  mark.dataset.shape=String(index);
  mark.style.setProperty('--preview-mark','url("'+PRINT_MARKS[index]+'")');
  mark.style.setProperty('--turn',[-13,-18,11,-7,19,-9,15,-12][index%8]+'deg');
 }
 group.forEach((row,i)=>{
  const button=el('button','character-line');
  button.type='button';
  button.setAttribute('aria-haspopup','dialog');
  button.append(el('span','line-name',row.name),el('span','line-community',row.community));
  button.onpointerenter=()=>highlight(i);
  button.onfocus=()=>highlight(i);
  button.onclick=()=>{highlight(i);showDetail(row.id);};
  button.onkeydown=e=>{
   const delta=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;
   if(!delta)return;
   e.preventDefault();list.children[(i+delta+group.length)%group.length].focus();
  };
  list.append(button);
 });
 highlight(0);
 return list;
}
function render() {
 const archive = $('#archive'), nav = $('#years'); archive.replaceChildren(); nav.replaceChildren();let photoIndex=0;
 const years = [...new Set(records.map(row => row.year))].sort((a,b) => b-a);
 const yearLinks=el('div','year-links'); nav.append(yearLinks);
 years.forEach(year => {
  const group = records.filter(row => row.year === year), link = el('a','',String(year)); link.href = '#year-' + year; yearLinks.append(link);
  finishedType(link,LETTERING.menu[year]);
  if(yearLinks.children.length===1)link.classList.add('active');
  const section = el('section','year-section'); section.id = 'year-' + year;
  const decoration = el('div','year-decoration');
  decoration.setAttribute('aria-hidden', 'true');
  section.append(decoration);
  const heading = el('div','year-heading'), title = el('div','year-title'); const yearNumber=el('h2','');yearNumber.setAttribute('aria-label',String(year));String(year).split('').forEach(digit=>{const n=el('span','year-digit',digit);n.setAttribute('aria-hidden','true');yearNumber.append(n)});title.append(yearNumber); heading.append(title); section.append(heading);
  finishedType(yearNumber,LETTERING.year[year]);
  const grid = el('div','grid');grid.setAttribute('role','region');grid.setAttribute('aria-label',year+'년 캐릭터');
  group.forEach((row,index) => {
   const card = el('button','card'); applyCardAngle(card,row.id);applyCardTape(card,row.id); card.setAttribute('aria-label',row.name+' · '+row.community+' · '+year+'년 상세 보기');
   const portrait = el('div','portrait');
   const image = el('img');image.loading=photoIndex<4?'eager':'lazy';image.fetchPriority=photoIndex<4?'high':'auto';image.decoding='async';photoIndex++;image.src = BUNDLED_PORTRAITS[row.image] || row.image; image.alt = row.name+'의 초상';
   if(row.thumbnailImage){const picture=el('picture'),source=el('source');source.media='(max-width: 600px)';source.srcset=row.thumbnailImage;picture.append(source,image);portrait.append(picture);}else portrait.append(image);
   const meta = el('div','card-meta'); meta.append(el('span','card-name',row.name));
   card.append(portrait,meta); card.append(el('div','card-community',row.community)); card.onclick = () => showDetail(row.id); grid.append(card);
  });
  const mobileYear=el('span','small-year',String(year));
  mobileYear.setAttribute('aria-hidden','true');finishedType(mobileYear,LETTERING.mobileYear[year]);
  heading.append(mobileYear);
  section.append(createIndex(group,grid,photoIndex-group.length),grid);archive.append(section);
 });
 if(years.length)createModeSwitch(nav);
 if (!years.length) archive.append(el('p','empty','아직 등록된 캐릭터가 없습니다.'));
 observer?.disconnect();
 const links=[...yearLinks.children],sections=[...archive.querySelectorAll('.year-section')];
 const follow=()=>{
  const top=nav.offsetHeight+Math.min(80,innerHeight*.10);
  let active=0;
  sections.forEach((section,i)=>{if(section.getBoundingClientRect().top<=top)active=i;});
  if(scrollY>0 && innerHeight+scrollY>=document.documentElement.scrollHeight-2)active=sections.length-1;
  links.forEach((link,i)=>{
   if(i===active){
    if(!link.classList.contains('active') && yearLinks.scrollWidth>yearLinks.clientWidth)
     yearLinks.scrollLeft=link.offsetLeft-yearLinks.clientWidth/2+link.offsetWidth/2;
    link.setAttribute('aria-current','location');
   }else link.removeAttribute('aria-current');
   link.classList.toggle('active',i===active);
  });
 };
 let frame=0;
 const update=()=>{ if(!frame)frame=requestAnimationFrame(()=>{frame=0;follow();}); };
 window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update);
 observer={disconnect(){window.removeEventListener('scroll',update);window.removeEventListener('resize',update);cancelAnimationFrame(frame);}};
 applyCopy();schedulePublicFont();prepareScrollImages();update();
}
document.querySelectorAll('.recent-books .book-link').forEach((link,i)=>{
 const by=link.querySelector('.book-author'),title=link.querySelector('.book-title');
 if((LETTERING.title[i]?.w||0)+(LETTERING.author[i]?.w||0)<=280){
  finishedType(title,LETTERING.title[i]);if(by)finishedType(by,LETTERING.author[i]);
 }
 const img=link.querySelector('img');
 if(img){
  if(img.complete&&!img.naturalWidth)img.remove();
  else img.addEventListener('error',()=>img.remove(),{once:true});
 }
});
function setupShelf(){
 const dialog=$('#bookshelf'),open=$('.shelf-open'),close=dialog.querySelector('.close');
 const list=$('.shelf-list'),scroll=$('.shelf-scroll'),preview=$('.shelf-preview');
 const input=$('#shelf-search'),find=$('.shelf-find'),status=$('.shelf-status');
 const narrow=matchMedia('(max-width:740px), (pointer:coarse)');
 let rows=[],current=null,pending=false;
 const normalize=s=>s.normalize('NFC').toLowerCase().replace(/\s+/g,'');
 function label(name,text,lines){
  const field=el('span',name);
  field.append(el('span','print-text',text));
  for(const [width,png] of lines){
   const ink=el('span','print-ink');
   ink.setAttribute('aria-hidden','true');
   ink.style.setProperty('--print-width',width);
   ink.style.setProperty('--print-height',16);
   ink.style.setProperty('--print-art','url("data:image/png;base64,'+png+'")');
   field.append(ink);
  }
  return field;
 }
 function select(row){
  if(current===row)return;
  current?.link.classList.remove('is-preview');
  current=row;
  preview.replaceChildren();
  if(!row||narrow.matches)return;
  row.link.classList.add('is-preview');
  if(!row.book.cover)return;
  const img=el('img');
  img.referrerPolicy='no-referrer';img.alt='';img.decoding='async';
  img.onerror=()=>img.remove();
  img.src=row.book.cover;
  preview.append(img);
 }
 function makeRow(book){
  const li=el('li'),link=el('a','shelf-link');
  const row={book,li,link,terms:normalize(book.title+' '+book.author)};
  link.href=book.href;link.target='_blank';link.rel='noopener noreferrer';
  link.setAttribute('aria-label',[book.title,book.author,book.recommended?'추천':'','교보문고 새 창'].filter(Boolean).join(' · '));
  const thumb=el('span','shelf-thumb'),mark=el('span','shelf-star');
  thumb.setAttribute('aria-hidden','true');mark.setAttribute('aria-hidden','true');
  if(book.recommended)mark.classList.add('recommended');
  link.append(thumb,mark,label('shelf-name',book.title,book.t),label('shelf-author',book.author,book.a));
  link.onpointerenter=e=>{if(e.pointerType!=='touch')select(row);};
  link.onfocus=()=>select(row);
  li.append(link);
  return row;
 }
 function thumbnails(){
  select(null);
  for(const {book,link} of rows){
   const thumb=link.firstElementChild;
   if(!narrow.matches||!book.cover){thumb.replaceChildren();continue;}
   if(!thumb.childElementCount){
    const img=el('img');img.alt='';img.loading='lazy';img.decoding='async';
    img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();img.src=book.cover;thumb.append(img);
   }
  }
  select(rows.find(r=>!r.li.hidden));
 }
 function filter(){
  if(!rows.length)return;
  const query=normalize(input.value);
  for(const row of rows)row.li.hidden=!row.terms.includes(query);
  const first=rows.find(r=>!r.li.hidden);
  status.textContent=first?'':'검색 결과가 없어요.';
  scroll.scrollTop=0;
  select(first);
 }
 async function load(){
  if(pending||rows.length)return;
  pending=true;
  status.textContent='불러오는 중…';
  try{
   const response=await fetch(dialog.dataset.source,{signal:AbortSignal.timeout(18000)});
   if(!response.ok)throw Error('Missing shelf');
   const data=await response.json();
   if(!Array.isArray(data)||!data.length)throw Error('Empty shelf');
   const next=data.map(makeRow);
   list.replaceChildren(...next.map(row=>row.li));rows=next;
   thumbnails();filter();
  }catch{
   const retry=el('button','text-button','다시 불러오기');retry.type='button';retry.onclick=load;
   status.replaceChildren(retry);
  }finally{pending=false;}
 }
 function search(show){
  find.setAttribute('aria-expanded',String(show));input.hidden=!show;
  if(show)input.focus();
  else{input.value='';filter();}
 }
 open.onclick=()=>{
  dialog.showModal();scroll.scrollTop=0;
  if(!rows.length)load();else select(rows[0]);
 };
 close.onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return;
  const box=dialog.getBoundingClientRect();
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
 });
 dialog.addEventListener('close',()=>{search(false);open.focus({preventScroll:true});});
 find.onclick=()=>search(input.hidden);input.oninput=filter;
 narrow.addEventListener('change',thumbnails);
 dialog.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){
   e.preventDefault();search(true);input.select();return;
  }
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
  const visible=rows.filter(row=>!row.li.hidden);
  if(!visible.length)return;
  const i=visible.findIndex(row=>row.link===e.target);
  if(i<0&&e.key==='ArrowUp')return;
  e.preventDefault();
  visible[Math.max(0,Math.min(visible.length-1,i+(e.key==='ArrowDown'?1:-1)))].link.focus();
 });
}
setupShelf();
$('#detail [data-close]').onclick = () => $('#detail').close();
$('#detail').addEventListener('click', event => { if (event.target !== $('#detail')) return; const rect = $('#detail').getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) $('#detail').close(); });
let refreshInFlight, imageRefreshAttempted=false;
function recoverImage(event){
 const image=event.target;
 if(image.tagName!=='IMG'||!image.src.includes('/published-images/'))return;
 if(!imageRefreshAttempted){imageRefreshAttempted=true;refreshPublishedData();}
}
$('#archive').addEventListener('error',recoverImage,true);
async function refreshPublishedData() {
 if(refreshInFlight)return refreshInFlight;
 refreshInFlight=(async()=>{
  try{
   const response=await fetchPublished('public-state.json',15000);
   if(!response.ok)throw Error('Unavailable');
   const state=await response.json();
   const nextRecords=validateRecords(state.archive),nextCopy=validateCopy(state.settings);
   records=nextRecords;siteCopy=nextCopy;render();
   document.documentElement.classList.remove('archive-loading','copy-pending');
  }catch{
   if(!records.length){const status=$('#archive-loading');status.replaceChildren(document.createTextNode('자료를 불러오지 못했습니다. '));const retry=el('button','','다시 시도');retry.onclick=()=>{status.textContent='아카이브를 불러오는 중…';refreshPublishedData();};status.append(retry);}
  }finally{refreshInFlight=null;}
 })();
 return refreshInFlight;
}
try{
 const embedded=$('#published-state');
 if(!embedded)throw Error('No bootstrap');
 const state=JSON.parse(embedded.textContent),nextRecords=validateRecords(state.archive),nextCopy=validateCopy(state.settings);
 records=nextRecords;siteCopy=nextCopy;render();document.documentElement.classList.remove('archive-loading','copy-pending');
}catch{refreshPublishedData();}
