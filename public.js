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
