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
test('all five GLBs expose the body and facial controls used by the viewer',()=>{
 for(const outfit of ['Motion_Refit','Summer','Monsoon','Autumn','Winter']) {
  const model=fs.readFileSync(new URL('../novi-v2/novie-v2/assets/models/Novi_'+outfit+'.glb',import.meta.url));
  assert.equal(model.toString('ascii',0,4),'glTF');
  assert.equal(model.readUInt32LE(8),model.length);
  const gltf=JSON.parse(model.toString('utf8',20,20+model.readUInt32LE(12)));
  const clips=gltf.animations.map(clip=>clip.name);
  if(outfit==='Motion_Refit') assert.ok(clips.includes('dance_alt'));
  for(const name of ['idle','walk','run','relax','work','sleep','dance'])
   assert.ok(clips.includes(name),outfit+' '+name);
  const targets=gltf.meshes.flatMap(mesh=>mesh.extras?.targetNames || []);
  for(const name of ['expression_happy','expression_laughing','expression_annoyed','blink_L','blink_R','viseme_AA','viseme_EE','viseme_OH','viseme_OU','viseme_MBP','viseme_FV'])
   assert.ok(targets.includes(name),outfit+' '+name);
 }
});
test('AI worker rejects chat before initialization',async()=>{
 const events=[]; const self={postMessage:m=>events.push(m)};
 vm.runInNewContext(read('ai-worker.js'),{self});
 await self.onmessage({data:{type:'chat',text:'hello'}});
 assert.equal(events[0].type,'error');assert.equal(events[0].stage,'chat');
});

test('single stage owner and no duplicate props',()=>{const html=read('index.html');assert.ok(!html.includes('src="./mascot3d.js'));for(const id of ['relaxScene','typingHands','laptopProp','sleepZ','mascotTurntable'])assert.ok(!html.includes('id="'+id+'"'),id);assert.equal((html.match(/id="mascot"/g)||[]).length,1);});
