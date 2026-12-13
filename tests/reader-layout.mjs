import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Exercise the browser's section splitter without loading the dialog or its DOM.
const root=new URL('../',import.meta.url);
const source=readFileSync(new URL('reader.js',root),'utf8');
const helper=source.match(/^function splitReading\(body\)[\s\S]*?(?=^(?:async )?function )/m);
assert(helper,'Missing standalone splitReading helper');
const split=runInNewContext('('+helper[0].trim()+')');
const layout=body=>JSON.parse(JSON.stringify(split(body)));
const review={kind:'review',blocks:['  감상']};
const transcription={kind:'transcription',blocks:['  ==필사== (14쪽)','[[child:0]]']};
const notes='# Transcription\n\n'+transcription.blocks.join('\n\n');
assert.deepEqual(layout(''),{intro:[],sections:[]});
assert.deepEqual(layout('# Review\n\n  \n\n'+notes),{intro:[],sections:[transcription]});
assert.deepEqual(layout('# Review\n\n  감상\n\n# Transcription'),{intro:[],sections:[review]});
assert.deepEqual(layout('# 필사\n\n  ==필사== (14쪽)\n\n[[child:0]]'),{intro:[],sections:[transcription]});
assert.deepEqual(layout('# Transcription\n\n[[child:0]]'),{
 intro:[],sections:[{kind:'transcription',blocks:['[[child:0]]']}]
});
assert.deepEqual(layout('  서문\n\n# Review\n\n  감상\n\n'+notes),{
 intro:['  서문'],sections:[review,transcription]
});
assert.deepEqual(layout('# 다른 제목\n\n  본문\n다음 줄'),{
 intro:['# 다른 제목','  본문\n다음 줄'],sections:[]
});

// Compare every published block in order, without dumping journal text on failure.
const dir=new URL('dist/books/notes/',root);
let pages=0;
function check(page){
 const {intro,sections}=layout(page.body);
 const actual=[...intro];
 for(const {kind,blocks} of sections){
  assert(['review','transcription'].includes(kind));
  assert(blocks.some(s=>s.trim()),'Empty reading column');
  actual.push(...blocks);
 }
 const expected=page.body.split(/\n{2,}/).filter(s=>s.trim()&&!/^#{1,3} (Review|Transcription|필사)\s*$/i.test(s));
 assert(actual.length===expected.length&&expected.every((s,i)=>actual[i]===s),
        'Lost or reordered reading content on page '+pages);
 pages++;
 for(const child of page.children)check(child);
}
for(const file of readdirSync(dir))check(JSON.parse(readFileSync(new URL(file,dir),'utf8')));
console.log('Verified reading layout for',pages,'pages');
