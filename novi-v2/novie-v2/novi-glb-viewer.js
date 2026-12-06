import { createLittleWorld } from './little-world.js';
import { createWorldMusic } from './world-music.js';
import { createMascotRig } from './novi-mascot-rig.js?v=little-world-7';
const stage=document.getElementById('mascotStage'), sprite=document.getElementById('mascot'), room=document.getElementById('mascotRoom');
const poses={idle:'idle',walk:'walk',run:'run',wave:'wave',remix:'dance_alt',dance:'dance',sit:'relax',relax:'relax',work:'work',sleep:'sleep'};
const canvas=document.createElement('canvas'); canvas.id='novi3dCanvas'; canvas.hidden=true; canvas.setAttribute('aria-label','Animated Novi'); stage.append(canvas);
canvas.tabIndex = 0;
canvas.addEventListener('keydown', event => {
  if (!controller || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  world.root.rotation.y += event.key === 'ArrowRight' ? Math.PI / 8 : -Math.PI / 8;
});
let action='idle', controller, renderer, scene, camera, world, failed=false, raf=0, last=0, finishTimer=0, drag=null;
async function loadFaceMap(gltf, name) {
  const extension = 'KHR_materials_variants';
  const definition = gltf.parser.json;
  const variant = definition.extensions?.[extension]?.variants.findIndex(item => item.name === name);
  if (variant == null || variant < 0) return;
  const mapping = definition.meshes.flatMap(mesh => mesh.primitives)
    .flatMap(primitive => primitive.extensions?.[extension]?.mappings || [])
    .find(item => item.variants.includes(variant));
  if (mapping) return (await gltf.parser.getDependency('material', mapping.material)).map;
}

function stop(){cancelAnimationFrame(raf);raf=0;last=0;}
function mode(value){
  stage.dataset.renderer=value; canvas.hidden=value!=='3d'; sprite.hidden=value==='3d';
  refresh();
}
function pose(name){sprite.src='./assets/mascot/'+(name==='remix'?'dance':poses[name]||'idle')+'.webp?v=0.1.5';sprite.alt='Novi — '+name;mode('sprite');}
function show(name){
  const clip = poses[name];
  if(controller&&!failed&&clip&&controller.play(clip)){mode('3d');}
  else pose(name);
}
const ACTION_DURATION_MS = 12_000;
function select(name){
  clearTimeout(finishTimer); action=Object.hasOwn(poses,name)?name:'idle'; stage.dataset.mascotAction=action;
  greeting = false;
  show(action); music.select(action === 'remix' ? 'dance' : action);
  if (action !== 'idle') {
    const selected = action;
    finishTimer = setTimeout(() => {
      if (action === selected) window.dispatchEvent(new CustomEvent('novi:action-complete', {
        detail: { action: selected, next: 'idle' }
      }));
    }, ACTION_DURATION_MS);
  }
}
let greeting = false;
function endGreeting() {
  if (!greeting) return;
  greeting = false;
  show(action);
}
window.addEventListener('novi:action', e => select(e.detail?.action));
window.addEventListener('novi:greet', () => {
  if (action === 'sleep' || reduced.matches) return;
  greeting = true;
  if (controller && !failed && controller.play('wave', true)) mode('3d');
  else pose('wave');
});
window.addEventListener('novi:reaction', e => {
  if (e.detail?.type !== 'smile') endGreeting();
  controller?.express(e.detail?.type);
});
window.addEventListener('novi:reaction-clear', () => {
  endGreeting();
  controller?.express();
});
window.addEventListener('novi:speech', e => controller?.speech(e.detail));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const quality = document.getElementById('worldQuality');
const autoSpin = document.getElementById('worldSpin');
quality.value = localStorage.getItem('novi-world-quality') || 'balanced';
autoSpin.checked = localStorage.getItem('novi-world-spin') === 'on';
let elapsed = 0;
function setWorldEnvironment() {
  if (!world) return;
  const { season, environment } = document.body.dataset;
  world.configure(season, environment, quality.value);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, {low:1, balanced:1.35, high:1.8}[quality.value] || 1.35));
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
}
quality.addEventListener('change', () => {
  localStorage.setItem('novi-world-quality', quality.value);
  setWorldEnvironment();
});
autoSpin.addEventListener('change', () => localStorage.setItem('novi-world-spin', autoSpin.checked ? 'on' : 'off'));
document.getElementById('worldReset').addEventListener('click', () => {
  if (world) world.root.rotation.y = 0;
  autoSpin.checked = false;
  localStorage.setItem('novi-world-spin', 'off');
});
window.addEventListener('novi:environment', setWorldEnvironment);
function canRender(){return !!renderer&&!failed&&!document.hidden&&stage.dataset.renderer==='3d'&&!!stage.getClientRects().length&&!stage.closest('.page:not(.active)');}
function tick(now) {
  raf = 0;
  if (!canRender()) { last = 0; return; }
  try {
    const delta = last ? Math.min((now - last) / 1000, .25) : 0;
    last = now;
    elapsed += delta;
    controller.update(delta);
    world.update(elapsed, reduced.matches, autoSpin.checked && !drag && !reduced.matches, delta);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  } catch (error) { fallback(error); }
}
function refresh(){if(canRender()){if(!raf)raf=requestAnimationFrame(tick);}else stop();}
function fallback(e){failed=true;stage.dataset.modelStatus='fallback';stop();pose(action);console.warn('Novi 3D unavailable',e);}
const music = createWorldMusic();
document.addEventListener('visibilitychange',()=>{refresh();music.refresh();});
const page=stage.closest('.page');
if(page)new MutationObserver(()=>{refresh();music.refresh();}).observe(page,{attributes:true,attributeFilter:['class']});
canvas.addEventListener('pointerdown',e=>{if(controller)drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle:world.root.rotation.y,moved:false};});
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.abs(dx)>6&&Math.abs(dx)>Math.abs(dy)*1.12){drag.moved=true;try{canvas.setPointerCapture(e.pointerId);}catch(_){}}if(drag.moved){e.preventDefault();world.root.rotation.y=drag.angle+dx*2*Math.PI/Math.max(180,stage.clientWidth);}});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{if(drag?.moved)window.noviSuppressMascotTapUntil=Date.now()+550;drag=null;});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('context lost');});
window.addEventListener('pagehide', event => {
  stop();
  music.pause();
  if (!event.persisted) { failed = true; controller?.dispose(); world?.dispose(); renderer?.dispose(); }
});
window.addEventListener('pageshow',()=>{refresh();music.refresh();});
select('idle');
(async()=>{try{
  const THREE=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setClearColor(0,0);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  scene=new THREE.Scene();
  camera=new THREE.OrthographicCamera(-2.2,2.2,2.2,-2.2,.01,100);
  camera.position.set(0,2.25,8);
  camera.lookAt(0,-.62,0);
  world=createLittleWorld(THREE,scene);
  setWorldEnvironment();
  const picker = document.getElementById('noviOutfit');
  const outfitStatus = document.getElementById('noviOutfitStatus');
  const saved = localStorage.getItem('novi-outfit');
  const allowed = new Set(['classic','summer','monsoon','autumn','winter']);
  picker.value = allowed.has(saved) ? saved : 'auto';
  let requested, revision = 0;
  const loader = new GLTFLoader();
  const resize = () => {
    const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    const aspect = w / h, half = Math.max(1.96, 2.22 / aspect);
    renderer.setSize(w, h, false);
    camera.left = -half * aspect; camera.right = half * aspect;
    camera.top = half; camera.bottom = -half; camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(stage);
  const model = await loader.loadAsync('./assets/models/Novi_Walk_Run.glb');
  const angryFaceMap = await loadFaceMap(model, 'Angry');
  if (failed) return;
  controller = createMascotRig(THREE, model, 'classic', { authoredMotion: true, angryFaceMap });
  world.character.add(controller.motionRoot);
  resize();
  stage.dataset.modelStatus = '3d-ready';
  show(action);

  const maps = new Map();
  async function updateOutfit() {
    const selected = picker.value === 'auto' ? document.body.dataset.season : picker.value;
    const variant = allowed.has(selected) ? selected : 'classic';
    if (failed || requested === variant) return;
    requested = variant;
    const ticket = ++revision;
    picker.setAttribute('aria-busy','true');
    try {
      if (!maps.has(variant)) {
        const name = variant === 'classic' ? 'Original' : variant[0].toUpperCase() + variant.slice(1);
        maps.set(variant, loadFaceMap(model, name));
      }
      const map = await maps.get(variant);
      if (ticket !== revision || failed) return;
      if (!map) throw Error('Outfit texture unavailable');
      controller.setOutfitMap(map);
      stage.dataset.outfit = variant;
      outfitStatus.textContent = 'Outfit applied.';
    } catch (error) {
      if (ticket !== revision) return;
      maps.delete(variant);
      requested = undefined;
      outfitStatus.textContent = 'This outfit is unavailable right now.';
      console.warn(error);
    } finally { if(ticket === revision) picker.removeAttribute('aria-busy'); }
  }
  picker.addEventListener('change', () => {
    localStorage.setItem('novi-outfit', picker.value);
    updateOutfit();
  });
  window.addEventListener('novi:environment', event => {
    if (picker.value === 'auto') updateOutfit();
  });
  await updateOutfit();
}catch(e){fallback(e);}})();
