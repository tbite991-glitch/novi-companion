import { NoviAnimationController } from './NoviAnimationController.js';
const stage=document.getElementById('mascotStage'), sprite=document.getElementById('mascot'), room=document.getElementById('mascotRoom'), hint=document.getElementById('turnHint');
const poses={idle:'idle',walk:'walk',run:'run',wave:'wave',dance:'dance',sit:'relax',relax:'relax',work:'work',sleep:'sleep'};
const clips={idle:'Idle',walk:'Walking',run:'Running',wave:'Agree_Gesture',dance:'All_Night_Dance'};
const canvas=document.createElement('canvas'); canvas.id='novi3dCanvas'; canvas.hidden=true; canvas.setAttribute('aria-label','Animated Novi'); stage.append(canvas);
let action='idle', controller, renderer, scene, camera, failed=false, raf=0, last=0, finishTimer=0, drag=null;
function stop(){cancelAnimationFrame(raf);raf=0;last=0;}
function mode(value){
  stage.dataset.renderer=value; canvas.hidden=value!=='3d'; sprite.hidden=value==='3d';
  hint.textContent=value==='3d'?'Drag to rotate Novi': 'Illustrated pose · 3D motion unavailable for this action';
  refresh();
}
function pose(name){sprite.src='./assets/mascot/'+(poses[name]||'idle')+'.webp?v=0.1.5';sprite.alt='Novi — '+name;mode('sprite');}
function show(name, reaction=false){
  const clip=clips[name];
  if(controller&&!failed&&clip&&controller.play(clip)){mode('3d');}
  else pose(name);
}
function select(name){
  clearTimeout(finishTimer); action=Object.hasOwn(poses,name)?name:'idle'; stage.dataset.mascotAction=action;
  show(action); updateAmbient();
  if(action==='wave'||action==='dance'){
    const selected=action; const duration=controller?.slots.get(clips[action])?.duration;
    finishTimer=setTimeout(()=>{if(action===selected)window.dispatchEvent(new CustomEvent('novi:action-complete',{detail:{action:selected,next:'idle'}}));}, Math.max(1400,(duration||2)*1000));
  }
}
window.addEventListener('novi:action',e=>select(e.detail?.action));
window.addEventListener('novi:reaction',e=>{if(!controller||failed||!clips[action])return; const type=e.detail?.type; if(type==='smile'||type==='laugh')controller.play(type==='laugh'?'You_Groove':'Agree_Gesture');});
window.addEventListener('novi:reaction-clear',()=>show(action));
window.addEventListener('novi:environment',e=>{for(const c of [...room.classList])if(c.startsWith('scene-')||c.startsWith('season-'))room.classList.remove(c);room.classList.add('scene-'+(e.detail?.timeOfDay||'day'),'season-'+(e.detail?.season||'other'));});
function canRender(){return !!renderer&&!failed&&!document.hidden&&stage.dataset.renderer==='3d'&&!!stage.getClientRects().length&&!stage.closest('.page:not(.active)');}
function tick(now){raf=0;if(!canRender()){last=0;return;}try{controller.update(last?Math.min((now-last)/1000,.05):0);last=now;renderer.render(scene,camera);raf=requestAnimationFrame(tick);}catch(e){fallback(e);}}
function refresh(){if(canRender()){if(!raf)raf=requestAnimationFrame(tick);}else stop();}
function fallback(e){failed=true;stage.dataset.modelStatus='fallback';stop();pose(action);console.warn('Novi 3D unavailable',e);}
const ambient=document.getElementById('ambientToggle');let audio=null, timer=0, enabled=localStorage.getItem('novi-rest-music')==='on';
function updateAmbient(){
  clearInterval(timer);timer=0;const active=enabled&&!document.hidden&&['sit','relax','sleep'].includes(action)&&audio?.state==='running';
  ambient.textContent=active?'♫ Rest music on':enabled?'♫ Rest music enabled':'♫ Rest music off';ambient.setAttribute('aria-pressed',String(enabled));
  if(!active)return;
  const notes=[174.61,220,261.63,220,196,246.94];let i=0;
  const play=()=>{const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();o.frequency.value=notes[i++%notes.length];g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.012,t+.3);g.gain.exponentialRampToValueAtTime(.0001,t+2);o.connect(g).connect(audio.destination);o.start();o.stop(t+2.1);};play();timer=setInterval(play,2800);
}
ambient.addEventListener('click',async()=>{enabled=!enabled;localStorage.setItem('novi-rest-music',enabled?'on':'off');if(enabled){try{audio??=new (window.AudioContext||window.webkitAudioContext)();await audio.resume();}catch(_){enabled=false;}}updateAmbient();});
document.addEventListener('visibilitychange',()=>{refresh();updateAmbient();});
const page=stage.closest('.page');if(page)new MutationObserver(refresh).observe(page,{attributes:true,attributeFilter:['class']});
canvas.addEventListener('pointerdown',e=>{if(controller)drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle:controller.motionRoot.rotation.y,moved:false};});
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.abs(dx)>6&&Math.abs(dx)>Math.abs(dy)*1.12){drag.moved=true;try{canvas.setPointerCapture(e.pointerId);}catch(_){}}if(drag.moved){e.preventDefault();controller.motionRoot.rotation.y=drag.angle+dx*2*Math.PI/Math.max(180,stage.clientWidth);}});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{if(drag?.moved)window.noviSuppressMascotTapUntil=Date.now()+550;drag=null;});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('context lost');});
window.addEventListener('pagehide',e=>{stop();clearInterval(timer);if(!e.persisted){failed=true;controller?.dispose();renderer?.dispose();audio?.close();}});
window.addEventListener('pageshow',()=>{refresh();updateAmbient();});
select('idle');
(async()=>{try{
  const THREE=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
  scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-1.5,1.5,1.5,-1.5,.01,100);camera.position.set(0,0,8);camera.lookAt(0,0,0);
  scene.add(new THREE.HemisphereLight(0xffe6c7,0x493020,2));const key=new THREE.DirectionalLight(0xffffff,2.2);key.position.set(3,5,4);scene.add(key);
  const gltf=await new GLTFLoader().loadAsync('./assets/models/novi-animated.glb');if(failed)return;
  const bounds=new THREE.Box3().setFromObject(gltf.scene,true),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());if(!Number.isFinite(size.y)||size.y<=0)throw Error('Invalid model bounds');
  const scale=2/size.y;gltf.scene.scale.multiplyScalar(scale);gltf.scene.position.sub(center).multiplyScalar(scale);
  controller=new NoviAnimationController({THREE,scene,gltf,inPlace:true});
  const radius=Math.max(1.32,Math.hypot(size.x,size.z)*scale/2*1.25);
  const resize=()=>{const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight),aspect=w/h,half=Math.max(1.38,radius/aspect);renderer.setSize(w,h,false);camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();};
  new ResizeObserver(resize).observe(stage);resize();stage.dataset.modelStatus='3d-ready';select(action);
}catch(e){fallback(e);}})();
