// Three.js stage for Novi's supplied 3D-rendered mascot. The reference image is a
// pre-rendered character sprite, so this stage animates it in 3D space; it is not
// a skeletal/rigged GLB character yet.
try {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
  const canvas = document.getElementById('mascot3d');
  const stage = document.getElementById('mascotStage');
  const fallback = document.getElementById('mascot');
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1.45, 1.45, 2.15, -2.15, 0.1, 40);
  camera.position.z = 10;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const ambient = new THREE.AmbientLight(0xffffff, 1.2); scene.add(ambient);
  const key = new THREE.DirectionalLight(0xffe5c7, 1.1); key.position.set(-2, 4, 5); scene.add(key);
  const texture = await new THREE.TextureLoader().loadAsync('./assets/mascot-idle.webp');
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const height = 3.85, width = height * (620 / 930);
  const character = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  character.position.set(0, -0.10, 0); character.renderOrder = 2; scene.add(character);

  // A small rounded 3D hand/forearm accent gives the wave mode a visible gesture
  // while preserving the exact face, glasses, outfit and body in the reference art.
  const skin = new THREE.MeshStandardMaterial({ color: 0xf1b18a, roughness: 0.55 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0x56372d, roughness: 0.8 });
  const waveArm = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.44, 5, 10), skin);
  arm.position.set(0, 0.27, 0.08); arm.rotation.z = -0.38; waveArm.add(arm);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), skin);
  hand.position.set(0.14, 0.56, 0.08); waveArm.add(hand);
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), skin);
  thumb.position.set(0.02, 0.51, 0.16); waveArm.add(thumb);
  waveArm.position.set(0.58, -0.12, 0.14); waveArm.visible = true; scene.add(waveArm);

  // Seasonal wardrobe overlays are simple 3D meshes placed over the rendered mascot.
  const wardrobe = new THREE.Group(); scene.add(wardrobe);
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x315d55, roughness: 0.78 });
  const jacketShape = new THREE.Shape();
  jacketShape.moveTo(-0.60, 0.56); jacketShape.lineTo(-0.40, 0.66); jacketShape.lineTo(0, 0.53);
  jacketShape.lineTo(0.40, 0.66); jacketShape.lineTo(0.60, 0.56); jacketShape.lineTo(0.53, -0.64);
  jacketShape.quadraticCurveTo(0, -0.76, -0.53, -0.64); jacketShape.closePath();
  const jacketBody = new THREE.Mesh(new THREE.ExtrudeGeometry(jacketShape, { depth: 0.08, bevelEnabled: true, bevelSegments: 3, bevelSize: 0.035, bevelThickness: 0.025 }), jacketMat);
  jacketBody.position.set(0, -0.47, 0.17); wardrobe.add(jacketBody);
  const sleeveGeo = new THREE.CapsuleGeometry(0.13, 0.55, 5, 10);
  for (const side of [-1, 1]) { const sleeve = new THREE.Mesh(sleeveGeo, jacketMat); sleeve.position.set(side * 0.61, -0.32, 0.16); sleeve.rotation.z = -side * 0.25; wardrobe.add(sleeve); }
  const lapelMat = new THREE.MeshStandardMaterial({ color: 0x9dc5a7, roughness: 0.7 });
  const lapelShape = new THREE.Shape(); lapelShape.moveTo(0, 0.27); lapelShape.lineTo(0.18, 0.04); lapelShape.lineTo(0.03, -0.30); lapelShape.lineTo(-0.10, 0.05); lapelShape.closePath();
  const lapelGeo = new THREE.ShapeGeometry(lapelShape);
  const lapelL = new THREE.Mesh(lapelGeo, lapelMat); lapelL.position.set(-0.18, -0.05, 0.28); wardrobe.add(lapelL);
  const lapelR = new THREE.Mesh(lapelGeo, lapelMat); lapelR.position.set(0.18, -0.05, 0.28); lapelR.scale.x = -1; wardrobe.add(lapelR);
  wardrobe.visible = false;

  const shades = new THREE.Group(); scene.add(shades);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x172421, roughness: 0.25, metalness: 0.2 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x243f42, roughness: 0.18, metalness: 0.25, transparent: true, opacity: 0.9 });
  for (const x of [-0.29, 0.29]) {
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.205, 22, 16), lensMat); lens.scale.set(1.0, 0.74, 0.20); lens.position.set(x, 0.91, 0.22); shades.add(lens);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 8, 28), frameMat); ring.scale.y = 0.74; ring.position.set(x, 0.91, 0.25); shades.add(ring);
  }
  const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.10, 4, 8), frameMat); bridge.rotation.z = Math.PI / 2; bridge.position.set(0, 0.91, 0.25); shades.add(bridge);
  shades.visible = false;

  const sleepyEyes = new THREE.Group(); scene.add(sleepyEyes);
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x4a2e27, roughness: 0.45 });
  for (const x of [-0.29, 0.29]) {
    const pts = [new THREE.Vector3(x - 0.13, 0.91, 0.24), new THREE.Vector3(x, 0.86, 0.25), new THREE.Vector3(x + 0.13, 0.91, 0.24)];
    const curve = new THREE.CatmullRomCurve3(pts);
    sleepyEyes.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.018, 8, false), lidMat));
  }
  sleepyEyes.visible = false;

  let action = 'wave', start = performance.now();
  const resize = () => {
    const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    renderer.setSize(w, h, false);
    const aspect = w / h; const frustumH = 4.3; const frustumW = frustumH * aspect;
    camera.left = -frustumW / 2; camera.right = frustumW / 2; camera.top = frustumH / 2; camera.bottom = -frustumH / 2;
    camera.updateProjectionMatrix();
    const fit = Math.min(1, frustumW / (width + 0.12)); character.scale.setScalar(fit);
  };
  new ResizeObserver(resize).observe(stage); resize();
  window.addEventListener('novi:action', e => { action = e.detail?.action || 'wave'; start = performance.now(); waveArm.visible = action === 'wave'; sleepyEyes.visible = action === 'sleep'; });
  window.addEventListener('novi:weather', e => { const mode=e.detail?.mode; wardrobe.visible=mode==='cold'; shades.visible=mode==='hot'; });
  const roomMode = [...document.getElementById('mascotRoom').classList].find(c => c.startsWith('mode-'))?.slice(5);
  if (roomMode) { action=roomMode; waveArm.visible=action==='wave'; sleepyEyes.visible=action==='sleep'; }
  try { const saved=JSON.parse(localStorage.getItem('novi-weather')||'{}'); wardrobe.visible=Number(saved.temperature)<18; shades.visible=Number(saved.temperature)>31; } catch {}
  function render(now) {
    requestAnimationFrame(render);
    const t = (now - start) / 1000;
    character.position.x = 0; character.position.y = -0.10; character.position.z = 0;
    character.rotation.set(0, 0, 0);
    character.scale.setScalar(Math.min(1, (stage.clientWidth / stage.clientHeight) * 4.3 / (width + 0.1)));
    waveArm.visible = action === 'wave';
    if (action === 'walk') { character.position.x = Math.sin(t * 4.2) * 0.18; character.position.y += Math.abs(Math.sin(t * 8.4)) * 0.09; character.rotation.z = Math.sin(t * 4.2) * 0.025; }
    else if (action === 'run') { character.position.x = Math.sin(t * 8.2) * 0.30; character.position.y += Math.abs(Math.sin(t * 16.4)) * 0.16; character.rotation.z = Math.sin(t * 8.2) * 0.045; }
    else if (action === 'wave') { character.position.y += Math.sin(t * 3.4) * 0.035; waveArm.rotation.z = Math.sin(t * 7.2) * 0.38; }
    else if (action === 'sit') { character.position.y = -0.20; character.rotation.x = -0.035; character.scale.multiplyScalar(0.91); }
    else if (action === 'work') { character.position.y = -0.18; character.scale.multiplyScalar(0.92); character.rotation.x = -0.02; }
    else if (action === 'sleep') { character.position.y = -0.16 + Math.sin(t * 1.8) * 0.025; character.rotation.z = Math.sin(t * 1.8) * 0.012; }
    else if (action === 'dance') { character.position.y += Math.abs(Math.sin(t * 6)) * 0.10; character.rotation.z = Math.sin(t * 6) * 0.10; character.rotation.y = Math.sin(t * 3) * 0.13; }
    renderer.render(scene, camera);
  }
  fallback.style.display = 'none';
  requestAnimationFrame(render);
} catch (error) {
  console.warn('Three.js mascot stage unavailable; showing the fallback 3D render.', error);
  const fallback = document.getElementById('mascot'); if (fallback) fallback.style.display = 'block';
}
