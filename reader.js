'use strict';
const $=selector=>document.querySelector(selector);
function el(tag,cls,text){
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(text!==undefined)node.textContent=text;
 return node;
}
const reader=$('#book-reader'),content=$('.reader-content'),back=$('.reader-back');
const bodyPanel=$('.reader-body'),header=$('.reader-top');
const finished=$('#reader-date');
const stack=[];
let current,request;
content.addEventListener('scroll',()=>reader.classList.toggle('reading',content.scrollTop>30),{passive:true});
// A short column can stay in view while its longer neighbour scrolls.
const pins=new ResizeObserver(()=>{
 for(const side of bodyPanel.querySelectorAll('.reading-spread section')){
  side.classList.toggle('pinned',side.offsetHeight+52<=content.clientHeight);
 }
});
function watchColumns(){
 pins.disconnect();
 const sides=bodyPanel.querySelectorAll('.reading-spread section');
 if(!sides.length)return;
 pins.observe(content);
 for(const side of sides)pins.observe(side);
}
function tags(cls,values){
 const line=el('span',cls);
 const passive=cls==='row-category';
 const filter=$('#book-category');
 if(!passive&&values.length){
  line.setAttribute('role','group');
  line.setAttribute('aria-label','분류별로 보기');
 }
 for(const word of values){
  if(passive){line.append(el('span','book-word',word));continue;}
  const button=el('button','book-word');
  button.type='button';
  button.append(el('span','segment-face',word));
  button.setAttribute('aria-pressed',String(filter.value===word));
  button.onclick=()=>{
   if(reader.open){current=null;reader.close();}
   const shelf=$('#bookshelf');
   if(shelf instanceof HTMLDialogElement&&!shelf.open)$('.shelf-open').click();
   filter.value=filter.value===word?'':word;
   filter.dispatchEvent(new Event('change'));
   filter.focus({preventScroll:true});
  };
  line.append(button);
 }
 return line;
}
function inline(node,text,depth=0){
 // Render only the few inline formats present in the journal. All other text stays literal.
 let start=0;
 for(const m of text.matchAll(/(\*\*|==|~~|__)(.+?)\1/gs)){
  node.append(text.slice(start,m.index));
  const part=el({'**':'strong','==':'mark','~~':'s','__':'em'}[m[1]]);
  if(depth<3&&/==|\*\*|~~|__/.test(m[2]))inline(part,m[2],depth+1);
  else part.textContent=m[2];
  node.append(part);
  start=m.index+m[0].length;
 }
 node.append(text.slice(start));
}
function splitReading(body){
 const intro=[],sections=[];
 let blocks=intro;
 for(const block of body.split(/\n{2,}/)){
  if(!block.trim())continue;
  const title=block.match(/^#{1,3} (Review|Transcription|필사)\s*$/i);
  if(!title){blocks.push(block);continue;}
  blocks=[];
  sections.push({kind:title[1].toLowerCase()==='review'?'review':'transcription',blocks});
 }
 return {intro,sections:sections.filter(s=>s.blocks.some(b=>b!=='---'))};
}
function renderBlocks(article,blocks,page,showFolios){
 let group;
 const child=(sub)=>{
  const button=el('button','reader-child',sub.title);
  button.type='button';
  button.onclick=()=>{
   stack.push({title:$('#reader-name').textContent,nodes:[...bodyPanel.childNodes],pos:content.scrollTop,button});
   $('#reader-name').textContent=sub.title;back.hidden=false;
   header.classList.add('subpage');
   bodyPanel.replaceChildren(write(sub));watchColumns();content.scrollTop=0;content.focus({preventScroll:true});
  };
  article.append(button);
 };
 for(let i=0;i<blocks.length;i++){
  const s=blocks[i];
  // A heading inside a Notion quote introduces one continuous quotation.
  const quotedTitle=s.match(/^> #{1,3} (?:\* )?(.+)$/);
  if(quotedTitle&&!showFolios){
   const quote=el('blockquote','headed-quote'),title=el('h4');
   inline(title,quotedTitle[1].replace(/^\*\*(.+)\*\*$/,'$1'));
   quote.append(title);
   while(blocks[i+1]?.startsWith('> ')&&!/^> #{1,3} /.test(blocks[i+1])){
    const lines=blocks[++i].replace(/^> /gm,'').split('\n');
    const p=el('p');
    for(const [j,line] of lines.entries()){
     if(j)p.append('\n');
     const note=line.match(/^(\*{1,2}) (\*\*.+?\*\*.*)$/);
     if(note)p.append(el('sup','quote-note',note[1]+' '));
     inline(p,note?note[2]:line);
    }
    quote.append(p);
   }
   article.append(quote);
   continue;
  }
  const index=s.match(/^\[\[child:(\d+)\]\]$/);
  if(index){group=null;child(page.children[Number(index[1])]);continue;}
  if(s==='---'){group=null;article.append(el('hr'));continue;}
  const heading=s.match(/^(#{1,3}) (.+)$/);
  if(heading){
   group=null;
   const title=el(heading[1].length===1?'h3':'h4');
   inline(title,heading[2]);
   article.append(title);continue;
  }
  if(/^([-*] |\d+\. )/.test(s)&&s.split('\n').every(line=>/^([-*] |\d+\. )/.test(line))){
   group=null;
   const list=el(/^\d/.test(s)?'ol':'ul');
   for(const item of s.split('\n')){
    const li=el('li');inline(li,item.replace(/^([-*] |\d+\. )/,''));list.append(li);
   }
   article.append(list);continue;
  }
  const quote=s.startsWith('> ');
  const p=el(quote?'blockquote':'p');
  // Keep the original indentation. A citation can also precede a soft line break.
  let passage=quote?s.replace(/^> /gm,''):s;
  const folio=showFolios&&passage.match(/\s*[(（]([\d,~–— -]+)\s*쪽\s*[)）]\s*$/u);
  if(folio)passage=passage.slice(0,folio.index);
  inline(p,passage.replace(/(\d[ \t]*쪽[ \t]*[)）](?:==|__|\*\*|~~)*[ \t]*)\n(?=[^\n])/gu,'$1\n\n'));
  if(/\d\s*쪽\s*[)）]\s*$/u.test(p.textContent))p.className='page-end';
  if(!showFolios){article.append(p);continue;}
  if(!group){group=el('div','passage');article.append(group);}
  if(passage.trim())group.append(p);
  if(folio){
   group.append(el('div','folio',folio[1].trim()+'쪽'));
   group=null;
  }
 }
}
function write(page){
 const article=el('article','reader-text');
 const {intro,sections}=splitReading(page.body);
 if(intro.length){
  const lead=el('div','reading-single');
  renderBlocks(lead,intro,page,!!stack.length);
  article.append(lead);
 }
 if(!sections.length)return article;
 const pair=sections.length===2&&sections[0].kind!==sections[1].kind;
 const layout=el('div',pair?'reading-spread':'reading-single');
 if(pair)sections.sort((a,b)=>a.kind==='review'?-1:1);
 for(const {kind,blocks} of sections){
  const section=el('section',kind);
  section.append(el('h3','section-title',kind==='review'?'Review':'Transcription'));
  renderBlocks(section,blocks,page,kind==='transcription');
  layout.append(section);
 }
 article.append(layout);
 return article;
}
function metaPanel({book,meta}){
 const labels=$('.reader-meta');
 labels.replaceChildren();
 header.classList.remove('subpage');
 header.querySelector('.reader-binding')?.remove();
 if(book.cover){
  const binding=el('div','reader-binding');
  const img=el('img','reader-cover');img.alt='';img.referrerPolicy='no-referrer';
  binding.append(img);header.prepend(binding);
  largeCover(img,book,()=>binding.remove());
 }
 const author=el('p','reader-author',book.author);
 if(book.recommended){
  const star=el('span','shelf-star recommended');
  star.setAttribute('role','img');star.setAttribute('aria-label','추천');author.append(star);
 }
 if(book.author||book.recommended)labels.append(author);
 if(meta.categories.length)labels.append(tags('reader-category',meta.categories));
}
async function show(row){
 current=row;
 const {book,meta}=row;
 request?.abort();const controller=request=new AbortController();
 stack.length=0;back.hidden=true;
 $('#reader-name').textContent=book.title;
 finished.dateTime=meta.finishedOn;
 finished.querySelector('span').textContent=meta.finishedOn.replaceAll('-','.');
 finished.setAttribute('aria-label',meta.finishedOn+' 완독');
 finished.hidden=false;
 bodyPanel.replaceChildren();metaPanel(row);
 if(!reader.open)reader.showModal();
 content.scrollTop=0;
 if(!meta.note)return;
 const placeholder=el('p','reader-status','불러오는 중…');
 placeholder.setAttribute('role','status');bodyPanel.append(placeholder);
 const timeout=setTimeout(()=>controller.abort(),18000);
 try{
  const response=await fetch(($('#bookshelf').dataset.notes||'notes/')+meta.note+'.json',{signal:controller.signal});
  if(!response.ok)throw Error('Missing entry');
  const page=await response.json();
  if(request===controller&&reader.open){placeholder.replaceWith(write(page));watchColumns();}
 }catch{
  if(request!==controller||!reader.open)return;
  const retry=el('button','reader-child','다시 불러오기');
  retry.type='button';retry.onclick=()=>show(row);placeholder.replaceWith(retry);
 }finally{clearTimeout(timeout);}
}
back.onclick=()=>{
 const parent=stack.pop();if(!parent)return;
 $('#reader-name').textContent=parent.title;back.hidden=!stack.length;
 header.classList.toggle('subpage',!!stack.length);
 bodyPanel.replaceChildren(...parent.nodes);watchColumns();content.scrollTop=parent.pos;
 parent.button.focus({preventScroll:true});
};
$('.reader-close').onclick=()=>reader.close();
reader.addEventListener('close',()=>{
 request?.abort();request=null;stack.length=0;
 pins.disconnect();reader.classList.remove('reading');bodyPanel.replaceChildren();
 current?.link.focus({preventScroll:true});
});
reader.addEventListener('click',event=>{
 if(event.target!==reader)return;
 const b=reader.getBoundingClientRect();
 if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)reader.close();
});
const shelfReader={notes:BOOK_NOTES,show,tags};
setupShelf(shelfReader);
document.querySelectorAll('.recent-books button.book-link').forEach((link,index)=>{
 link.onclick=()=>show({book:RECENT_BOOKS[index],meta:BOOK_NOTES[index],link});
});
