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
 if (/^VIEW STORY/i.test(next.viewStory)) next.viewStory = '더보기';
 next.spine = next.spine.replace(/\s*[—–-]\s*\d+\s*\/\s*∞\s*$/, '');
 next.spine = next.spine.charAt(0).toUpperCase() + next.spine.slice(1).toLowerCase();
 if (next.subtitle.trim() === 'THE CHARACTER FILES') next.subtitle = 'ONE NAN';
 return next;
}
function applyCopy() {
 document.querySelectorAll('[data-copy]').forEach(node => { if (node.dataset.copy in siteCopy) node.textContent = siteCopy[node.dataset.copy]; });
 document.title = [siteCopy.titleLead, siteCopy.titleAccent].filter(Boolean).join(' ') || 'Character Archive';
}
function showDetail(id) {
 const row = records.find(record => record.id === id); if (!row) return;
 $('#detail-image').src = BUNDLED_PORTRAITS[row.detailImage] || row.detailImage || row.image; $('#detail-image').alt = row.name;
 $('#detail-name').textContent = row.name; $('#detail-alt-name').textContent = row.altName || ''; $('#detail-alt-name').hidden = !row.altName;
 $('#detail-community').textContent = row.community; $('#detail-note').textContent = row.note;
 $('#detail').showModal();
}
function render() {renderHero([...records].sort((a,b)=>b.year-a.year)[0]);
 const archive = $('#archive'), nav = $('#years'); archive.replaceChildren(); nav.replaceChildren();let photoIndex=0;
 const years = [...new Set(records.map(row => row.year))].sort((a,b) => b-a);

 years.forEach(year => {
  const group = records.filter(row => row.year === year), link = el('a','',String(year)); link.href = '#year-' + year; nav.append(link);if(nav.children.length===1)link.classList.add('active');
  const section = el('section','year-section'); section.id = 'year-' + year;
  const heading = el('div','year-heading'), title = el('div','year-title'); const yearNumber=el('h2','');yearNumber.setAttribute('aria-label',String(year));String(year).split('').forEach(digit=>{const n=el('span','year-digit',digit);n.setAttribute('aria-hidden','true');yearNumber.append(n)});title.append(yearNumber); heading.append(title); section.append(heading);
  const grid = el('div','grid');
  group.forEach((row,index) => {
   const card = el('button','card'); applyCardAngle(card,row.id);applyCardTape(card,row.id); card.setAttribute('aria-label',row.name+' · '+row.community+' · '+year+'년 상세 보기');
   const portrait = el('div','portrait');
   const image = el('img');image.loading=photoIndex<4?'eager':'lazy';image.fetchPriority=photoIndex<4?'high':'auto';image.decoding='async';photoIndex++;image.src = BUNDLED_PORTRAITS[row.image] || row.image; image.alt = row.name+'의 초상';
   if(row.thumbnailImage){const picture=el('picture'),source=el('source');source.media='(max-width: 600px)';source.srcset=row.thumbnailImage;picture.append(source,image);portrait.append(picture);}else portrait.append(image);
   const meta = el('div','card-meta'); meta.append(el('span','card-name',row.name),el('span','card-num',String(index+1).padStart(2,'0')));
   card.append(portrait,meta); card.append(el('div','card-community',row.community)); card.onclick = () => showDetail(row.id); grid.append(card);
  });
  section.append(grid); const caption = el('div','year-caption'); caption.append(el('span','',''),el('span','',String(year))); section.append(caption); archive.append(section);
 });
 if (!years.length) archive.append(el('p','empty','아직 등록된 캐릭터가 없습니다.'));
 observer?.disconnect(); observer = new IntersectionObserver(entries => { if(archive.getBoundingClientRect().top>=nav.getBoundingClientRect().bottom-1){nav.querySelectorAll('a').forEach((link,i)=>link.classList.toggle('active',i===0));return;} for (const entry of entries) if (entry.isIntersecting) nav.querySelectorAll('a').forEach(link => link.classList.toggle('active',link.hash === '#'+entry.target.id)); },{rootMargin:'-10% 0px -60% 0px'});
 document.querySelectorAll('.year-section').forEach(section => observer.observe(section)); applyCopy();schedulePublicFont();prepareScrollImages();
}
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

function renderHero(row){const feature=$('#intro-feature'),button=$('#hero-portrait');if(!feature||!button)return;feature.hidden=!row;if(!row)return;const img=$('#hero-image');img.src=BUNDLED_PORTRAITS[row.image]||row.image;img.alt=row.name+'의 초상';$('#hero-name').textContent=row.name;$('#hero-community').textContent=row.community;button.setAttribute('aria-label',row.name+' 상세 보기');button.onclick=()=>showDetail(row.id);}
