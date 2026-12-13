import {brotliDecompressSync} from 'node:zlib';
import {bookKey,digest} from './bookshelf.mjs';

const safe=value=>typeof value==='string'&&!/(?:\b(?:https?|attachment|file):|notion-file-block|notion\.(?:com|site|so)\/|X-Amz-|[a-f0-9]{32}\b|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}|<(?:script|iframe|img|page|mention|embed)\b)/i.test(value);
function validate(page,depth=0){
 if(depth>15||!page||!safe(page.body)||!Array.isArray(page.children)||
    (depth&&(!safe(page.title)||!page.title.trim()))||
    Object.keys(page).some(k=>!['body','children',...(depth?['title']:[])].includes(k)))throw Error('Invalid reading page');
 const refs=[...page.body.matchAll(/(?:^|\n\n)\[\[child:(\d+)\]\](?=\n\n|$)/g)];
 if(refs.length!==page.children.length||refs.some((m,i)=>Number(m[1])!==i))throw Error('Check child page order');
 for(const child of page.children)validate(child,depth+1);
}
export function readingIndex(rows,read,emit){
 return rows.map(book=>{
  const {categories,reading,finishedOn}=book;
  if(!Array.isArray(categories)||categories.some(c=>!safe(c)||c.length>60||!c.trim()))throw Error('Invalid book category');
  if(typeof finishedOn!=='string'||!/^\d{4}-\d\d-\d\d$/.test(finishedOn)||
     !Number.isFinite(Date.parse(finishedOn))||new Date(finishedOn).toISOString().slice(0,10)!==finishedOn)
    throw Error('Invalid completion day');
  if(!Array.isArray(reading))throw Error('Missing reading data');
  if(!reading.length)return {categories,finishedOn,note:null};
  const packed=reading.map(id=>{
   if(!/^[a-f0-9]{24}$/.test(id))throw Error('Invalid reading source');
   const contents=read('assets/reading/'+id+'.txt').trim();
   if(id!==digest(contents))throw Error('Reading data changed');
   return contents;
  }).join('');
  const raw=brotliDecompressSync(Buffer.from(packed,'base64'),{maxOutputLength:16000000});
  const {key,page}=JSON.parse(raw.toString('utf8'));
  if(key!==bookKey(book))throw Error('Reading page does not match the book');
  validate(page);
  const json=JSON.stringify(page),note=digest(json);
  emit('notes/'+note+'.json',json);
  return {categories,finishedOn,note};
 });
}
