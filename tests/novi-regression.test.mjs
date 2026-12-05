import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=n=>fs.readFileSync(new URL('../novi-v2/novie-v2/'+n,import.meta.url),'utf8');
test('all shell files exist and HTML versions match',()=>{
 const source=read('sw.js'), html=read('index.html');
 const sandbox={self:{addEventListener(){}},Array};
 vm.runInNewContext(source+'\nglobalThis.paths=SHELL;',sandbox);
 for(const p of sandbox.paths) assert.ok(fs.existsSync(new URL('../novi-v2/novie-v2/'+p.split('?')[0],import.meta.url)),p);
 for(const n of ['app.js','styles.css','novi-glb-viewer.js']) {
 const match=html.match(new RegExp(n.replace('.','\\.')+'\\?v=[^" ]+'));
 assert.ok(match,n); assert.ok(source.includes(match[0]),match[0]);
 }
});
test('offline missing assets return 503 rather than HTML',async()=>{
 const handlers={};const sandbox={self:{addEventListener:(n,f)=>handlers[n]=f},location:{origin:'https://test.invalid'},URL,Response,caches:{match:async()=>undefined},fetch:async()=>{throw Error('offline')}};
 vm.runInNewContext(read('sw.js'),sandbox);
 let result; handlers.fetch({request:{url:'https://test.invalid/missing.js',method:'GET',mode:'cors'},respondWith:p=>result=p});
 assert.equal((await result).status,503);
});
test('animation manifest includes required supported clips',()=>{
 const m=JSON.parse(read('novi-animation-manifest.json'));
 for(const n of ['Idle','Walking','Running','Agree_Gesture','All_Night_Dance']) assert.ok(m.clips.some(c=>c.name===n),n);
});
test('AI worker rejects chat before initialization',async()=>{
 const events=[]; const self={postMessage:m=>events.push(m)};
 vm.runInNewContext(read('ai-worker.js'),{self});
 await self.onmessage({data:{type:'chat',text:'hello'}});
 assert.equal(events[0].type,'error');assert.equal(events[0].stage,'chat');
});

test('single stage owner and no duplicate props',()=>{const html=read('index.html');assert.ok(!html.includes('src="./mascot3d.js'));for(const id of ['relaxScene','typingHands','laptopProp','sleepZ','mascotTurntable'])assert.ok(!html.includes('id="'+id+'"'),id);assert.equal((html.match(/id="mascot"/g)||[]).length,1);});
