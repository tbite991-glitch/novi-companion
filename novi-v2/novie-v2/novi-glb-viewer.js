import { NoviAnimationController } from './NoviAnimationController.js';

const stage = document.getElementById('mascotStage');
const sprite = document.getElementById('mascot');
if (stage && sprite && window.WebGLRenderingContext) {
  const canvas = document.createElement('canvas');
  canvas.id = 'novi3dCanvas';
  canvas.setAttribute('aria-label', 'Animated 3D Novi character');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:4;display:none;touch-action:pan-y';
  stage.appendChild(canvas);
  let controller, renderer, raf = 0, last = 0, failed = false;
  let refreshLoop = () => {};
  stage.dataset.renderer = 'sprite';
  const selectRenderer = mode => { stage.dataset.renderer = mode; canvas.style.display = mode === '3d' ? 'block' : 'none'; sprite.style.display = mode === '3d' ? 'none' : 'block'; if (mode === '3d') stage.closest('.mascot-room')?.classList.remove('turned'); refreshLoop(); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };
  const actionMap = { idle: 'Idle', walk: 'Walking', run: 'Running', dance: 'All_Night_Dance', wave: 'Agree_Gesture' };
  const spriteOnlyActions = new Set(['sit', 'work', 'sleep']);
  const selectedAction = () => stage.dataset.mascotAction || document.querySelector('.action-pill.selected')?.dataset.action || 'idle';
  const fallback = reason => {
    failed = true; stop(); selectRenderer('fallback');
    stage.dataset.modelStatus = 'fallback';
    console.warn('[Novi 3D] Keeping the image mascot fallback:', reason);
  };
  async function boot() {
    try {
      const THREE = await import('three');
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1.5,1.5,1.5,-1.5,0.01,100);
      camera.position.set(0, 1.0, 5.4);
      scene.add(new THREE.HemisphereLight(0xffe6c7, 0x493020, 2.0));
      const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 5, 4); scene.add(key);
      const fill = new THREE.DirectionalLight(0xffc98c, 0.8); fill.position.set(-3, 2, -2); scene.add(fill);
      const gltf = await new GLTFLoader().loadAsync('./assets/models/novi-animated.glb');
      const bounds = new THREE.Box3().setFromObject(gltf.scene);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      
      const height = Math.max(size.y, 0.1);
      const fitScale = 2.05 / height;
      gltf.scene.scale.setScalar(fitScale);
      gltf.scene.position.copy(center).multiplyScalar(-fitScale);
      gltf.scene.rotation.y = 0;
      controller = new NoviAnimationController({ THREE, scene, gltf, inPlace: true });

      const resize = () => {
        const rect = stage.getBoundingClientRect();
        renderer.setSize(Math.max(1, rect.width), Math.max(1, rect.height), false);
        const aspect = Math.max(1, rect.width) / Math.max(1, rect.height);
        const half = Math.max(1.48, 1.35/aspect);
        camera.left=-half*aspect; camera.right=half*aspect; camera.top=half; camera.bottom=-half;
        camera.position.set(0,0,8);
        camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
      };
      new ResizeObserver(resize).observe(stage); resize();
      function showAction(requested) {
        if (failed) return;
        if (spriteOnlyActions.has(requested) || requested === 'relax') {
          selectRenderer('sprite');
          controller.play('Idle');
          return;
        }
        const name = actionMap[requested] || 'Idle';
        if (controller.play(name)) selectRenderer('3d'); else selectRenderer('sprite');
      }
      window.addEventListener('novi:action', e => showAction(e.detail?.action));
      // The v0.1.5 wave is intentionally a short four-frame interaction.
      // End the matching rig gesture when that existing one-shot completes.
      window.addEventListener('novi:action-complete', e => {
        if (e.detail?.action === 'wave') controller.play('Idle');
      });
      window.addEventListener('novi:reaction', e => {
        if (failed) return;
        if (e.detail?.type === 'angry') { selectRenderer('sprite'); return; }
        selectRenderer('3d');
        if (e.detail?.type === 'laugh') controller.play('You_Groove');
        else if (e.detail?.type === 'smile') controller.play('Agree_Gesture');
      });
      window.addEventListener('novi:reaction-clear', () => showAction(selectedAction()));
      let drag = null;
      canvas.addEventListener('pointerdown', e => { drag = {id:e.pointerId,x:e.clientX,y:e.clientY,angle:controller.motionRoot.rotation.y,moved:false}; });
      canvas.addEventListener('pointermove', e => {
        if (!drag || drag.id !== e.pointerId) return;
        const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
        if (!drag.moved && Math.abs(dx)>6 && Math.abs(dx)>Math.abs(dy)*1.12) { drag.moved=true; try {canvas.setPointerCapture(e.pointerId);} catch(_){} }
        if (drag.moved) { e.preventDefault(); controller.motionRoot.rotation.y=drag.angle+dx*2*Math.PI/Math.max(180,stage.clientWidth); }
      });
      const endDrag=()=>{ if(drag?.moved) window.noviSuppressMascotTapUntil=Date.now()+550; drag=null; };
      for(const type of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(type,endDrag);
      stage.dataset.modelStatus = '3d-ready';
      const tick = now => {
        raf = 0;
        if (!canRender()) { last = 0; return; }
        raf = requestAnimationFrame(tick);
        const delta = last ? Math.min((now - last) / 1000, 0.05) : 0;
        last = now; controller.update(delta); renderer.render(scene, camera);
      };
      const canRender = () => !failed && !document.hidden && stage.dataset.renderer === '3d' && stage.getClientRects().length > 0 && !stage.closest('.page:not(.active)');
      const resume = () => { if (canRender() && !raf) raf = requestAnimationFrame(tick); };
      refreshLoop = () => canRender() ? resume() : stop();
      const page = stage.closest('.page');
      if (page) new MutationObserver(refreshLoop).observe(page,{attributes:true,attributeFilter:['class']});
      showAction(selectedAction());
      document.addEventListener('visibilitychange', () => document.hidden ? stop() : resume());
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fallback('WebGL context lost'); });
      resume();
    } catch (error) { fallback(error); }
  }
  boot();
  window.addEventListener('pagehide', e => { stop(); if (!e.persisted) { failed=true; controller?.dispose(); renderer?.dispose(); } });
  window.addEventListener('pageshow', () => refreshLoop());
}
