'use strict';
const $=selector=>document.querySelector(selector);
function el(tag,cls,text){
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(text!==undefined)node.textContent=text;
 return node;
}
const reader=$('#book-reader'),content=$('.reader-content'),back=$('.reader-back');
const stack=[];
let current,request;
function tags(cls,values){
 const line=el('span',cls);
 for(const word of values)line.append(shelfReader.label('book-word',word,BOOK_LABELS[word]));
 return line;
}
function inline(node,text){
 // Render only the few inline formats present in the journal. All other text stays literal.
 let start=0;
 for(const m of text.matchAll(/(\*\*|==|~~|__)(.+?)\1/g)){
  node.append(text.slice(start,m.index));
  const part=el({'**':'strong','==':'mark','~~':'s','__':'em'}[m[1]]);
  part.textContent=m[2];node.append(part);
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
   stack.push({title:[...$('#reader-name').childNodes],nodes:[...content.childNodes],pos:content.scrollTop,button});
   $('#reader-name').textContent=sub.title;back.hidden=false;
   content.replaceChildren(write(sub));content.scrollTop=0;content.focus({preventScroll:true});
  };
  article.append(button);
 };
 for(const block of page.body.split(/\n{2,}/)){
  const s=block.trim();
  if(!s)continue;
  const index=s.match(/^\[\[child:(\d+)\]\]$/);
  if(index){child(page.children[Number(index[1])]);continue;}
  if(s==='---'){article.append(el('hr'));continue;}
  const heading=s.match(/^(#{1,3}) (.+)$/);
  if(heading){
   const title=el(heading[1].length===1?'h3':'h4');
   if(['Review','Transcription'].includes(heading[2]))title.append(tags('section-label',[heading[2]]));
   else inline(title,heading[2]);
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
  const p=el(quote?'blockquote':'p');inline(p,quote?s.replace(/^> /gm,''):s);article.append(p);
 }
 if(!article.childElementCount)article.append(el('p','reader-empty','아직 기록이 없어요.'));
 return article;
}
function metaPanel({book,meta,link}){
 const box=el('div','reader-meta'),labels=el('div');
 if(book.cover){
  const img=el('img');img.alt='';img.referrerPolicy='no-referrer';
  const button=el('button','reader-cover');
  button.type='button';button.setAttribute('aria-label','표지 크게 보기');
  button.setAttribute('aria-expanded','false');
  button.addEventListener('click',()=>{
   const expanded=box.classList.toggle('expanded');
   button.setAttribute('aria-expanded',String(expanded));
   button.setAttribute('aria-label',expanded?'표지 줄이기':'표지 크게 보기');
   content.scrollTop=0;
  });
  largeCover(img,book,()=>button.remove());button.append(img);box.append(button);
 }
 if(book.author)labels.append(link.querySelector('.shelf-author').cloneNode(true));
 if(meta.categories.length)labels.append(tags('reader-category',meta.categories));
 box.append(labels);return box;
}
async function show(row){
 current=row;
 const {book,meta}=row;
 request?.abort();const controller=request=new AbortController();
 stack.length=0;back.hidden=true;
 $('#reader-name').replaceChildren(row.link.querySelector('.shelf-name').cloneNode(true));
 const placeholder=el('p','reader-empty','불러오는 중…');
 placeholder.setAttribute('role','status');
 content.replaceChildren(metaPanel(row),placeholder);
 if(!reader.open)reader.showModal();
 content.scrollTop=0;
 if(!meta.note){placeholder.textContent='아직 기록이 없어요.';return;}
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
 $('#reader-name').replaceChildren(...parent.title);back.hidden=!stack.length;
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
