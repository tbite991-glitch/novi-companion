import { createMascotRig } from './novi-mascot-rig.js?v=0.1.7-rc17';
const stage=document.getElementById('mascotStage'), sprite=document.getElementById('mascot'), room=document.getElementById('mascotRoom');
const poses={idle:'idle',walk:'walk',run:'run',remix:'dance',dance:'dance',sit:'relax',relax:'relax',work:'work',sleep:'sleep'};
const canvas=document.createElement('canvas'); canvas.id='novi3dCanvas'; canvas.hidden=true; canvas.setAttribute('aria-label','Animated Novi'); stage.append(canvas);
canvas.tabIndex = 0;
canvas.addEventListener('keydown', event => {
  if (!controller || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  controller.motionRoot.rotation.y += event.key === 'ArrowRight' ? Math.PI / 8 : -Math.PI / 8;
});
let action='idle', controller, renderer, scene, camera, failed=false, raf=0, last=0, finishTimer=0, drag=null;
async function loadAngryFaceMap(gltf) {
  const extension = 'KHR_materials_variants';
  const definition = gltf.parser.json;
  const variant = definition.extensions?.[extension]?.variants.findIndex(item => item.name === 'Angry');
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
function pose(name){sprite.src='./assets/mascot/'+(poses[name]||'idle')+'.webp?v=0.1.5';sprite.alt='Novi — '+name;mode('sprite');}
function show(name){
  const clip = name === 'remix' && controller?.slots.has('dance_alt') ? 'dance_alt' : poses[name];
  if(controller&&!failed&&clip&&controller.play(clip)){mode('3d');}
  else pose(name);
}
const ACTION_DURATION_MS = 12_000;
function select(name){
  clearTimeout(finishTimer); action=Object.hasOwn(poses,name)?name:'idle'; stage.dataset.mascotAction=action;
  show(action); updateAmbient();
  if (action !== 'idle') {
    const selected = action;
    finishTimer = setTimeout(() => {
      if (action === selected) window.dispatchEvent(new CustomEvent('novi:action-complete', {
        detail: { action: selected, next: 'idle' }
      }));
    }, ACTION_DURATION_MS);
  }
}
window.addEventListener('novi:action',e=>select(e.detail?.action));
window.addEventListener('novi:reaction', e => controller?.express(e.detail?.type));
window.addEventListener('novi:reaction-clear', () => controller?.express());
window.addEventListener('novi:speech', e => controller?.speech(e.detail));
window.addEventListener('novi:environment',e=>{for(const c of [...room.classList])if(c.startsWith('scene-')||c.startsWith('season-'))room.classList.remove(c);room.classList.add('scene-'+(e.detail?.timeOfDay||'afternoon'),'season-'+(e.detail?.season||'other'));});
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
  const fill = new THREE.DirectionalLight(0xfff5ee, 1.05); fill.position.set(-3, 1.8, 4); scene.add(fill);
  const outfits = { classic: 'Walk_Run', summer: 'Summer', monsoon: 'Monsoon', autumn: 'Autumn', winter: 'Winter' };
  const picker = document.getElementById('noviOutfit');
  const outfitStatus = document.getElementById('noviOutfitStatus');
  const saved = localStorage.getItem('novi-outfit');
  picker.value = saved === 'auto' || Object.hasOwn(outfits, saved) ? saved : 'classic';
  let season = document.body.dataset.season;
  let requested, revision = 0;
  const loader = new GLTFLoader();
  const resize = () => {
    const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    const aspect = w / h, half = Math.max(1.30, 1.08 / aspect);
    renderer.setSize(w, h, false);
    camera.left = -half * aspect; camera.right = half * aspect;
    camera.top = half; camera.bottom = -half; camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(stage);
  async function updateOutfit() {
    const selected = picker.value === 'auto' ? season : picker.value;
    const variant = Object.hasOwn(outfits, selected) ? selected : 'classic';
    if (failed || requested === variant) return;
    requested = variant;
    const ticket = ++revision;
    picker.setAttribute('aria-busy', 'true');
    outfitStatus.textContent = 'Loading outfit…';
    try {
      const load = key => loader.loadAsync('./assets/models/Novi_' + outfits[key] + '.glb');
      const result = await load(variant).then(gltf => ({ gltf, variant })).catch(async error => {
        if (controller || variant === 'classic' || ticket !== revision) throw error;
        return { gltf: await load('classic'), variant: 'classic' };
      });
      const angryFaceMap = await loadAngryFaceMap(result.gltf);
      const next = createMascotRig(THREE, result.gltf, result.variant, { authoredMotion: result.variant === 'classic', angryFaceMap });
      if (failed || ticket !== revision) { next.dispose(); return; }
      next.motionRoot.rotation.y = controller?.motionRoot.rotation.y || 0;
      controller?.dispose();
      controller = next;
      scene.add(next.motionRoot);
      resize();
      stage.dataset.modelStatus = '3d-ready';
      stage.dataset.outfit = result.variant;
      outfitStatus.textContent = result.variant === variant ? 'Outfit applied.' : 'Using the classic outfit until this outfit is available.';
      show(action);
    } catch (error) {
      if (ticket !== revision) return;
      requested = undefined;
      outfitStatus.textContent = 'This outfit is unavailable right now.';
      if (!controller) fallback(error);
      else console.warn('Novi outfit unavailable', error);
    } finally {
      if (ticket === revision) picker.removeAttribute('aria-busy');
    }
  }
  picker.addEventListener('change', () => {
    localStorage.setItem('novi-outfit', picker.value);
    updateOutfit();
  });
  window.addEventListener('novi:environment', event => {
    season = event.detail.season;
    if (picker.value === 'auto') updateOutfit();
  });
  await updateOutfit();
}catch(e){fallback(e);}})();
