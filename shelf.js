// Request the same edition at reading size. Retain the source for thumbnails and fallback.
function largeCover(img,book,failed){
 const original=book.cover;
 let src=original;
 if(original.startsWith('https://image.aladin.co.kr/product/'))src=original.replace(/\/cover(?:150)?\//,'/cover500/');
 if(original.startsWith('https://contents.kyobobook.co.kr/sih/fit-in/'))src=original.replace(/\/(200|280)x0\//,'/600x0/');
 img.onerror=()=>{
  if(src===original){failed();return;}
  img.onerror=failed;img.src=original;
 };
 img.src=src;
}
function setupShelf(reader){
 const dialog=$('#bookshelf'),open=$('.shelf-open'),close=dialog.querySelector('.close');
 const list=$('.shelf-list'),scroll=$('.shelf-scroll'),preview=$('.shelf-preview');
 const input=$('#shelf-search'),find=$('.shelf-find'),status=$('.shelf-status');
 const narrow=matchMedia('(max-width:740px), (pointer:coarse)');
 const category=$('#book-category');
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
 if(reader)reader.label=label;
 let raf=0;
 function follow(){
  if(!reader||narrow.matches||!current||raf)return;
  raf=requestAnimationFrame(()=>{
   raf=0;
   if(!current||narrow.matches)return;
   const rect=current.link.getBoundingClientRect(),bounds=scroll.getBoundingClientRect();
   const center=rect.top+rect.height/2-bounds.top;
   const available=Math.max(0,scroll.clientHeight-preview.offsetHeight-12);
   const y=Math.max(0,Math.min(available,center-preview.offsetHeight*.34));
   preview.style.transform='translateY('+Math.round(y)+'px)';
  });
 }
 if(reader){
  scroll.addEventListener('scroll',follow,{passive:true});
  window.addEventListener('resize',follow);
 }
 function select(row){
  if(current===row)return;
  current?.link.classList.remove('is-preview');
  current=row;
  if(!row||narrow.matches){preview.replaceChildren();preview.style.transform='';return;}
  row.link.classList.add('is-preview');
  follow();
  const showCover=img=>{
   if(current!==row||narrow.matches)return;
   preview.replaceChildren();
   if(img)preview.append(img);
   if(reader)preview.append(reader.tags('cover-category',row.meta.categories));
   follow();
  };
  if(row.book.cover){
   const img=el('img');
   img.referrerPolicy='no-referrer';img.alt='';img.decoding='async';
   img.onload=()=>showCover(img);
   largeCover(img,row.book,()=>showCover(null));
  }else showCover(null);
 }
 function makeRow(book,index){
  const li=el('li'),link=el(reader?'button':'a','shelf-link');
  if(book.cover)book.cover=new URL(book.cover,new URL(dialog.dataset.source,location.href)).href;
  const meta=reader?.notes[index];
  const row={book,li,link,meta,terms:normalize(book.title+' '+book.author)};
  if(reader){
   link.type='button';
   link.setAttribute('aria-haspopup','dialog');
   link.addEventListener('click',()=>{select(row);reader.show(row);});
  }else{
   link.href=book.href;link.target='_blank';link.rel='noopener noreferrer';
  }
  link.setAttribute('aria-label',[book.title,book.author,book.recommended?'추천':'',reader?meta.categories.join(', '):'교보문고 새 창'].filter(Boolean).join(', '));
  const thumb=el('span','shelf-thumb'),mark=el('span','shelf-star');
  thumb.setAttribute('aria-hidden','true');mark.setAttribute('aria-hidden','true');
  if(book.recommended)mark.classList.add('recommended');
  link.append(thumb,mark,label('shelf-name',book.title,book.t),label('shelf-author',book.author,book.a));
  if(reader)link.append(reader.tags('row-category',meta.categories));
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
  for(const row of rows)row.li.hidden=!row.terms.includes(query)||
    !!(category?.value&&!row.meta.categories.includes(category.value));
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
   if(!Array.isArray(data)||!data.length||(reader&&reader.notes.length!==data.length))throw Error('Empty shelf');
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
 if(reader){
  const categories=[...new Set(reader.notes.flatMap(note=>note.categories))].sort((a,b)=>a.localeCompare(b,'ko'));
  for(const value of categories)category.add(new Option(value,value));
  const caption=el('span','selected-category');
  caption.setAttribute('aria-hidden','true');
  category.before(caption);
  const updateCaption=()=>caption.replaceChildren(reader.tags('category-value',[category.value||'전체']));
  updateCaption();
  category.onchange=()=>{updateCaption();filter();};
  load();
 }else{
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
 }
 find.onclick=()=>search(input.hidden);input.oninput=filter;
 narrow.addEventListener('change',thumbnails);
 dialog.addEventListener('keydown',e=>{
  if(e.target===category)return;
  if(reader&&e.key==='Escape'&&!input.hidden){e.preventDefault();search(false);find.focus();return;}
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
