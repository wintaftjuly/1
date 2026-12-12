import {createHash} from 'node:crypto';
import {bookLink} from '../shared/books.mjs';

export const digest=value=>createHash('sha256').update(value).digest('hex').slice(0,24);
export const bookKey=({title,author})=>digest(JSON.stringify([title,author]));

// Pre-typeset titles only. No font data or Notion links go to the browser.
function label(lines,required){
 if(!Array.isArray(lines)||(!lines.length&&required)||lines.length>100)throw Error('Missing book lettering');
 for(const line of lines){
  if(!Array.isArray(line)||line.length!==2||!Number.isInteger(line[0])||line[0]<1||line[0]>400||
    typeof line[1]!=='string'||line[1].length>80000||!/^iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(line[1]))throw Error('Invalid book lettering');
 }
 return lines;
}

export function assembleShelf(books,art,emit){
 if(!Array.isArray(books)||!books.length)throw Error('Missing reading list');
 return books.map(book=>{
  const {title,author,cover,recommended}=book;
  if(typeof title!=='string'||!title.trim()||typeof author!=='string'||title.length>500||author.length>500||
     typeof recommended!=='boolean'||typeof cover!=='string')throw Error('Unexpected book data');
  const {src,href}=bookLink(book);
  if(src!==cover)throw Error('Unexpected cover source');
  if(src.startsWith('assets/covers/')){
   const id=src.slice('assets/covers/'.length,-5);
   const bytes=Buffer.from(art[id]||'','base64');
   if(bytes.toString('ascii',8,12)!=='WEBP'||digest(bytes)!==id)throw Error('Missing cover artwork');
   emit(src,bytes);
  }
  const pair=art[bookKey(book)];
  if(!pair)throw Error('Missing title artwork');
  return {title,author,cover,recommended,href,t:label(pair[0],true),a:label(pair[1],!!author)};
 });
}

export function topBooks(shelf){
 const art=lines=>lines.length===1?{w:lines[0][0],h:16,src:'data:image/png;base64,'+lines[0][1]}:null;
 return shelf.slice(0,5).map(row=>({...row,titleArt:art(row.t),authorArt:art(row.a)}));
}
