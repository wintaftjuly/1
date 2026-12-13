'use strict';
const $=selector=>document.querySelector(selector);
function el(tag,cls,text){
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(text!==undefined)node.textContent=text;
 return node;
}
const reader=$('#book-reader'),content=$('.reader-content'),back=$('.reader-back');
const finished=$('#reader-date');
const stack=[];
let current,request;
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
function write(page){
 const article=el('article','reader-text');
 const child=(sub)=>{
  const button=el('button','reader-child',sub.title);
  button.type='button';
  button.onclick=()=>{
   stack.push({title:$('#reader-name').textContent,nodes:[...content.childNodes],pos:content.scrollTop,button});
   $('#reader-name').textContent=sub.title;back.hidden=false;
   content.replaceChildren(write(sub));content.scrollTop=0;content.focus({preventScroll:true});
  };
  article.append(button);
 };
 for(const block of page.body.split(/\n{2,}/)){
  const s=block;
  if(!s.trim())continue;
  const index=s.match(/^\[\[child:(\d+)\]\]$/);
  if(index){child(page.children[Number(index[1])]);continue;}
  if(s==='---'){article.append(el('hr'));continue;}
  const heading=s.match(/^(#{1,3}) (.+)$/);
  if(heading){
   const title=el(heading[1].length===1?'h3':'h4');
   inline(title,heading[2]);
   const section=title.textContent.trim().toLowerCase();
   if(section==='review'||section==='transcription')title.dataset.section=section;
   article.append(title);continue;
  }
  if(/^([-*] |\d+\. )/.test(s)&&s.split('\n').every(line=>/^([-*] |\d+\. )/.test(line))){
   const list=el(/^\d/.test(s)?'ol':'ul');
   for(const item of s.split('\n')){
    const li=el('li');inline(li,item.replace(/^([-*] |\d+\. )/,''));list.append(li);
   }
   article.append(list);continue;
  }
  const quote=s.startsWith('> ');
  const p=el(quote?'blockquote':'p');
  // Keep the original indentation. A citation can also precede a soft line break.
  const passage=quote?s.replace(/^> /gm,''):s;
  inline(p,passage.replace(/(\d[ \t]*쪽[ \t]*[)）](?:==|__|\*\*|~~)*[ \t]*)\n(?=[^\n])/gu,'$1\n\n'));
  if(/\d\s*쪽\s*[)）]\s*$/u.test(p.textContent))p.className='page-end';
  article.append(p);
 }
 return article;
}
function metaPanel({book,meta}){
 const box=el('div','reader-meta'),labels=el('div');
 if(book.cover){
  const img=el('img','reader-cover');img.alt='';img.referrerPolicy='no-referrer';
  largeCover(img,book,()=>img.remove());box.append(img);
 }
 if(book.author)labels.append(el('p','reader-author',book.author));
 if(meta.categories.length)labels.append(tags('reader-category',meta.categories));
 box.append(labels);return box;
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
 content.replaceChildren(metaPanel(row));
 if(!reader.open)reader.showModal();
 content.scrollTop=0;
 if(!meta.note)return;
 const placeholder=el('p','reader-status','불러오는 중…');
 placeholder.setAttribute('role','status');content.append(placeholder);
 const timeout=setTimeout(()=>controller.abort(),18000);
 try{
  const response=await fetch('notes/'+meta.note+'.json',{signal:controller.signal});
  if(!response.ok)throw Error('Missing entry');
  const page=await response.json();
  if(request===controller&&reader.open)placeholder.replaceWith(write(page));
 }catch{
  if(request!==controller||!reader.open)return;
  const retry=el('button','reader-child','다시 불러오기');
  retry.type='button';retry.onclick=()=>show(row);placeholder.replaceWith(retry);
 }finally{clearTimeout(timeout);}
}
back.onclick=()=>{
 const parent=stack.pop();if(!parent)return;
 $('#reader-name').textContent=parent.title;back.hidden=!stack.length;
 content.replaceChildren(...parent.nodes);content.scrollTop=parent.pos;
 parent.button.focus({preventScroll:true});
};
$('.reader-close').onclick=()=>reader.close();
reader.addEventListener('close',()=>{
 request?.abort();request=null;stack.length=0;
 content.replaceChildren();
 current?.link.focus({preventScroll:true});
});
reader.addEventListener('click',event=>{
 if(event.target!==reader)return;
 const b=reader.getBoundingClientRect();
 if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)reader.close();
});
const shelfReader={notes:BOOK_NOTES,show,tags};
setupShelf(shelfReader);
