// Novi 2.0 procedural 3D mascot.
// The face texture is cropped from the supplied mascot artwork so the character
// keeps the same hair, glasses, eyes and smile. Torso, arms, hands, legs and shoes
// are real Three.js meshes with independent pivots for action animation.
try {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
  const canvas = document.getElementById('mascot3d');
  const stage = document.getElementById('mascotStage');
  const fallback = document.getElementById('mascot');
  if (!canvas || !stage) throw new Error('Mascot stage is missing.');

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.set(0, 0.10, 7.2);
  camera.lookAt(0, 0.05, 0);
  scene.add(new THREE.HemisphereLight(0xffe6c9, 0x70482f, 1.55));
  const keyLight = new THREE.DirectionalLight(0xffe1bf, 2.0);
  keyLight.position.set(-3.5, 5.2, 5); keyLight.castShadow = true; keyLight.shadow.mapSize.set(1024, 1024); scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xffb96e, 0.75); fillLight.position.set(3, 1.8, 3); scene.add(fillLight);
  const rimLight = new THREE.DirectionalLight(0xffefdc, 0.9); rimLight.position.set(0.5, 3, -3); scene.add(rimLight);

  const root = new THREE.Group(); scene.add(root);
  const character = new THREE.Group(); root.add(character);
  const mat = (color, roughness = 0.72, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const skin = mat(0xf2b48d, 0.78);
  const shirt = mat(0x55301f, 0.9);
  const shirtLight = mat(0x70412a, 0.82);
  const shorts = mat(0x80613e, 0.92);
  const shortsLight = mat(0x9a7950, 0.9);
  const shoes = mat(0xf8f3e9, 0.48);
  const sole = mat(0xd8d0c4, 0.7);
  const lace = mat(0xb9b1a4, 0.55);
  const dark = mat(0x39251d, 0.82);
  const deskMat = mat(0x9b633b, 0.72);
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x654630, roughness: 0.32, metalness: 0.12, emissive: 0x21160f, emissiveIntensity: 0.25 });

  const makeMesh = (geometry, material, parent, position, scale = [1, 1, 1], cast = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position); mesh.scale.set(...scale); mesh.castShadow = cast; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const capsule = (parent, radius, length, material, position, rotation = [0, 0, 0]) => {
    const m = makeMesh(new THREE.CapsuleGeometry(radius, length, 8, 18), material, parent, position);
    m.rotation.set(...rotation); return m;
  };
  const sphere = (parent, scale, material, position) => makeMesh(new THREE.SphereGeometry(1, 28, 20), material, parent, position, scale);

  // Head volume and faithful face/hair artwork.
  sphere(character, [0.62, 0.69, 0.48], skin, [0, 1.16, 0.02]);
  const headTexture = await new THREE.TextureLoader().loadAsync('./assets/mascot-head.webp');
  headTexture.colorSpace = THREE.SRGBColorSpace;
  const faceMaterial = new THREE.MeshBasicMaterial({ map: headTexture, transparent: true, alphaTest: 0.015, depthWrite: false, side: THREE.DoubleSide });
  const face = makeMesh(new THREE.PlaneGeometry(1.50, 1.52), faceMaterial, character, [0, 1.16, 0.51], [1, 1, 1], false);
  face.renderOrder = 8;
  // Tiny neck visible below the portrait crop.
  capsule(character, 0.17, 0.16, skin, [0, 0.48, 0.0]);

  // Rounded shirt torso and shorts.
  sphere(character, [0.50, 0.66, 0.37], shirt, [0, -0.08, 0]);
  sphere(character, [0.47, 0.18, 0.36], shirtLight, [0, 0.28, 0.01]);
  sphere(character, [0.46, 0.25, 0.37], shorts, [0, -0.69, 0]);
  // Subtle rolled hems.
  for (const side of [-1, 1]) {
    const hem = makeMesh(new THREE.TorusGeometry(0.19, 0.025, 8, 28), shortsLight, character, [side * 0.22, -0.79, 0.0]);
    hem.rotation.x = Math.PI / 2; hem.scale.set(1, 0.58, 1);
  }

  // Arms: shoulder, elbow, wrist and hand pivots are separate so gestures are visible.
  const arms = {};
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group(); shoulder.position.set(side * 0.43, 0.30, 0.02); character.add(shoulder);
    sphere(shoulder, [0.17, 0.18, 0.17], shirt, [0, -0.02, 0]);
    capsule(shoulder, 0.125, 0.26, skin, [0, -0.22, 0.02]);
    const elbow = new THREE.Group(); elbow.position.set(0, -0.40, 0.04); shoulder.add(elbow);
    capsule(elbow, 0.105, 0.27, skin, [0, -0.16, 0.015]);
    const wrist = new THREE.Group(); wrist.position.set(0, -0.34, 0.04); elbow.add(wrist);
    sphere(wrist, [0.115, 0.125, 0.10], skin, [0, -0.02, 0.02]);
    for (let f = 0; f < 3; f++) capsule(wrist, 0.035, 0.08, skin, [(f - 1) * 0.052, -0.105, 0.035]);
    sphere(wrist, [0.045, 0.07, 0.045], skin, [side * 0.09, -0.055, 0.045]);
    arms[side] = { shoulder, elbow, wrist };
  }

  // Legs: independent hips and knees create genuine walk/run cycles.
  const legs = {};
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 0.225, -0.83, 0.0); character.add(hip);
    capsule(hip, 0.135, 0.30, skin, [0, -0.18, 0]);
    const knee = new THREE.Group(); knee.position.set(0, -0.37, 0.015); hip.add(knee);
    capsule(knee, 0.112, 0.30, skin, [0, -0.17, 0]);
    const foot = new THREE.Group(); foot.position.set(0, -0.37, 0.075); knee.add(foot);
    sphere(foot, [0.18, 0.11, 0.29], shoes, [0, -0.04, 0.13]);
    sphere(foot, [0.185, 0.035, 0.295], sole, [0, -0.115, 0.13]);
    for (let l = 0; l < 3; l++) {
      const laceLine = makeMesh(new THREE.BoxGeometry(0.16, 0.012, 0.018), lace, foot, [0, 0.018 - l * 0.025, 0.27 - l * 0.065], [1, 1, 1], false);
    }
    legs[side] = { hip, knee, foot };
  }

  // Warm furniture props stay behind the character and appear only for the relevant action.
  const sofa = new THREE.Group(); character.add(sofa);
  makeMesh(new THREE.BoxGeometry(1.62, 0.22, 0.70), deskMat, sofa, [0, -1.17, -0.37]);
  makeMesh(new THREE.BoxGeometry(1.62, 0.82, 0.20), mat(0x9a623c, 0.86), sofa, [0, -0.79, -0.66]);
  for (const side of [-1, 1]) makeMesh(new THREE.BoxGeometry(0.22, 0.53, 0.72), mat(0xb77b4d, 0.8), sofa, [side * 0.70, -0.99, -0.36]);
  sofa.visible = false;

  const desk = new THREE.Group(); character.add(desk);
  makeMesh(new THREE.BoxGeometry(1.55, 0.11, 0.54), deskMat, desk, [0, -0.92, 0.72]);
  for (const side of [-1, 1]) makeMesh(new THREE.BoxGeometry(0.07, 0.62, 0.07), mat(0x815234), desk, [side * 0.62, -1.25, 0.82]);
  const laptop = new THREE.Group(); desk.add(laptop);
  makeMesh(new THREE.BoxGeometry(0.67, 0.045, 0.42), mat(0x59412f, 0.4, 0.2), laptop, [0, -0.79, 0.58]);
  const display = makeMesh(new THREE.BoxGeometry(0.62, 0.40, 0.035), screenMat, laptop, [0, -0.56, 0.39]);
  display.rotation.x = -0.10;
  makeMesh(new THREE.BoxGeometry(0.48, 0.02, 0.02), mat(0xe9c79d, 0.5), laptop, [0, -0.78, 0.36], [1,1,1], false);
  desk.visible = false;

  // Sleep eyelids are real curves layered over the eyes in the face texture.
  const eyelids = new THREE.Group(); character.add(eyelids);
  const lidMaterial = mat(0x55342b, 0.8);
  for (const x of [-0.27, 0.27]) {
    // Soft skin-coloured lids cover the iris and glasses opening when sleeping.
    sphere(eyelids, [0.135, 0.072, 0.022], skin, [x, 1.12, 0.548]);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x - 0.105, 1.13, 0.574),
      new THREE.Vector3(x, 1.085, 0.578),
      new THREE.Vector3(x + 0.105, 1.13, 0.574)
    ]);
    eyelids.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.016, 8, false), lidMaterial));
  }
  eyelids.visible = false;

  // Soft floor shadow.
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.82, 48), new THREE.MeshBasicMaterial({ color: 0x2b1c15, transparent: true, opacity: 0.22, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, -1.64, 0.02); shadow.scale.set(1.2, 0.40, 1); scene.add(shadow);

  let action = 'wave';
  let startTime = performance.now();
  let lastAction = '';
  const actions = ['wave', 'walk', 'run', 'sit', 'work', 'sleep', 'dance'];
  function setAction(next) {
    if (!actions.includes(next)) next = 'wave';
    action = next; startTime = performance.now(); lastAction = next;
    sofa.visible = next === 'sit' || next === 'sleep' || next === 'work';
    desk.visible = next === 'work';
    eyelids.visible = next === 'sleep';
    if (fallback) fallback.style.display = 'none';
  }
  const room = document.getElementById('mascotRoom');
  const readRoomAction = () => {
    const cls = [...room.classList].find(c => c.startsWith('mode-'));
    if (cls) setAction(cls.slice(5));
  };
  readRoomAction();
  new MutationObserver(readRoomAction).observe(room, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('novi:action', e => setAction(e.detail?.action || 'wave'));

  const clock = new THREE.Clock();
  function resize() {
    const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = w < 390 ? 34 : 32; camera.updateProjectionMatrix();
    const fit = Math.min(1, h / 260);
    character.scale.setScalar(fit);
    character.position.y = -0.05;
  }
  const resizeObserver = new ResizeObserver(resize); resizeObserver.observe(stage); resize();

  function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    const t = (now - startTime) / 1000;
    const slow = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const speed = slow ? 0.25 : 1;
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    character.rotation.set(0, 0, 0);
    character.position.set(0, Math.sin(t * 1.8) * 0.018 * speed, 0);
    for (const side of [-1, 1]) {
      arms[side].shoulder.rotation.set(0, 0, 0);
      arms[side].elbow.rotation.set(0, 0, 0);
      arms[side].wrist.rotation.set(0, 0, 0);
      legs[side].hip.rotation.set(0, 0, 0);
      legs[side].knee.rotation.set(0, 0, 0);
      legs[side].foot.rotation.set(0, 0, 0);
    }
    if (action === 'wave') {
      arms[1].shoulder.rotation.z = -1.42 + Math.sin(t * 7.5) * 0.08 * speed;
      arms[1].elbow.rotation.z = -0.52 + Math.sin(t * 9.5) * 0.34 * speed;
      arms[1].wrist.rotation.z = Math.sin(t * 10.5) * 0.38 * speed;
      root.rotation.y = Math.sin(t * 1.6) * 0.035;
    } else if (action === 'walk' || action === 'run' || action === 'dance') {
      const rate = action === 'run' ? 11.5 : action === 'dance' ? 7.0 : 6.2;
      const amp = action === 'run' ? 0.78 : action === 'dance' ? 0.62 : 0.48;
      const phase = t * rate * speed;
      legs[-1].hip.rotation.x = Math.sin(phase) * amp;
      legs[1].hip.rotation.x = Math.sin(phase + Math.PI) * amp;
      legs[-1].knee.rotation.x = Math.max(0, Math.sin(phase + Math.PI * 0.55)) * (action === 'run' ? 1.05 : 0.62);
      legs[1].knee.rotation.x = Math.max(0, Math.sin(phase + Math.PI * 1.55)) * (action === 'run' ? 1.05 : 0.62);
      arms[-1].shoulder.rotation.z = Math.sin(phase + Math.PI) * (action === 'run' ? 0.68 : 0.48);
      arms[1].shoulder.rotation.z = Math.sin(phase) * (action === 'run' ? 0.68 : 0.48);
      arms[-1].shoulder.rotation.x = -0.18; arms[1].shoulder.rotation.x = -0.18;
      root.position.x = action === 'dance' ? 0 : Math.sin(phase * 0.48) * (action === 'run' ? 0.14 : 0.085);
      root.position.y += Math.abs(Math.sin(phase * 2)) * (action === 'run' ? 0.095 : 0.045);
      root.rotation.z = Math.sin(phase) * (action === 'dance' ? 0.10 : 0.035);
      if (action === 'dance') { arms[-1].shoulder.rotation.z += -0.7; arms[1].shoulder.rotation.z += 0.7; }
    } else if (action === 'sit') {
      legs[-1].hip.rotation.x = -1.12; legs[1].hip.rotation.x = -1.12;
      legs[-1].knee.rotation.x = 1.18; legs[1].knee.rotation.x = 1.18;
      arms[-1].shoulder.rotation.x = -0.35; arms[1].shoulder.rotation.x = -0.35;
      root.position.y = -0.12;
    } else if (action === 'work') {
      legs[-1].hip.rotation.x = -1.08; legs[1].hip.rotation.x = -1.08;
      legs[-1].knee.rotation.x = 1.12; legs[1].knee.rotation.x = 1.12;
      arms[-1].shoulder.rotation.x = -0.82 + Math.sin(t * 8) * 0.05;
      arms[1].shoulder.rotation.x = -0.82 + Math.sin(t * 8 + 1) * 0.05;
      arms[-1].elbow.rotation.z = 0.26 + Math.sin(t * 8) * 0.08;
      arms[1].elbow.rotation.z = -0.26 - Math.sin(t * 8 + 1) * 0.08;
      root.position.y = -0.12 + Math.sin(t * 3) * 0.012;
      character.rotation.x = -0.045;
    } else if (action === 'sleep') {
      legs[-1].hip.rotation.x = -0.92; legs[1].hip.rotation.x = -0.92;
      legs[-1].knee.rotation.x = 1.28; legs[1].knee.rotation.x = 1.28;
      root.position.y = -0.12 + Math.sin(t * 1.3) * 0.025;
      root.rotation.z = Math.sin(t * 1.3) * 0.018;
      character.rotation.z = Math.sin(t * 1.3) * 0.015;
      arms[-1].shoulder.rotation.z = 0.18; arms[1].shoulder.rotation.z = -0.18;
    } else {
      arms[1].shoulder.rotation.z = Math.sin(t * 2.2) * 0.035;
      character.position.y += Math.sin(t * 1.8) * 0.02;
    }
    renderer.render(scene, camera);
  }
  if (fallback) fallback.style.display = 'none';
  requestAnimationFrame(animate);
} catch (error) {
  console.warn('Novi 3D mascot could not initialise; using the fallback character image.', error);
  const canvas = document.getElementById('mascot3d'); if (canvas) canvas.style.display = 'none';
  const fallback = document.getElementById('mascot'); if (fallback) fallback.style.display = 'block';
}
