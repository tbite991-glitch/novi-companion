// Novi 2.0 mascot renderer v0.1.3
// Uses consistent pre-rendered 3D character poses and animated WebP action cycles.
// This deliberately replaces the broken primitive-mesh mannequin from v0.1.2.
// For a fully rotatable, skeletal 3D boy, a properly rigged GLB asset is still required.
(() => {
  const stage = document.getElementById('mascotStage');
  const room = document.getElementById('mascotRoom');
  const character = document.getElementById('mascot');
  const oldCanvas = document.getElementById('mascot3d');

  if (!stage || !character) {
    console.warn('Novi mascot stage or image is missing.');
    return;
  }

  // The previous procedural Three.js renderer produced disconnected-looking parts.
  // Hide its canvas and use the complete rendered boy poses instead.
  if (oldCanvas) oldCanvas.style.display = 'none';

  const ASSET_ROOT = './assets/mascot/';
  const poses = {
    idle: 'idle.webp',
    wave: 'wave.webp',
    walk: 'walk.webp',
    run: 'run.webp',
    sit: 'relax.webp',
    relax: 'relax.webp',
    work: 'work.webp',
    sleep: 'sleep.webp',
    dance: 'dance.webp'
  };

  const altText = {
    idle: 'Novi standing and smiling',
    wave: 'Novi waving hello',
    walk: 'Novi walking',
    run: 'Novi running',
    sit: 'Novi relaxing while seated',
    relax: 'Novi relaxing',
    work: 'Novi working on a laptop while seated on a sofa',
    sleep: 'Novi sleeping peacefully',
    dance: 'Novi celebrating with both hands raised'
  };

  let currentAction = '';
  let lastSource = '';

  function normalizedAction(value) {
    return Object.prototype.hasOwnProperty.call(poses, value) ? value : 'idle';
  }

  function applyAction(value, force = false) {
    const action = normalizedAction(value);
    const filename = poses[action];
    const source = `${ASSET_ROOT}${filename}?v=0.1.3`;

    // Restart animated WebP only when the action changes. Avoid unnecessary
    // reloads which could briefly show a blank mascot on slower phones.
    if (force || action !== currentAction || source !== lastSource) {
      if (source !== lastSource) {
        character.src = source;
        lastSource = source;
      }
    }

    currentAction = action;
    character.dataset.state = action;
    character.alt = altText[action] || altText.idle;
    stage.dataset.mascotAction = action;
    stage.classList.remove('mascot-enter');
    void stage.offsetWidth;
    stage.classList.add('mascot-enter');
  }

  // Listen to Novi's existing activity buttons and chat-driven actions.
  window.addEventListener('novi:action', (event) => {
    applyAction(event.detail?.action || 'idle');
  });

  // Keep support for the existing app's mode-* class updates and deep links.
  if (room) {
    const readRoomMode = () => {
      const modeClass = [...room.classList].find((name) => name.startsWith('mode-'));
      if (modeClass) applyAction(modeClass.slice(5));
    };
    readRoomMode();
    new MutationObserver(readRoomMode).observe(room, {
      attributes: true,
      attributeFilter: ['class']
    });
  }

  // Weather accessories remain app-controlled; the mascot art itself stays local.
  window.addEventListener('novi:weather', (event) => {
    const mode = event.detail?.mode || 'mild';
    stage.dataset.weather = mode;
  });

  // Preload lightweight pose assets so changing actions does not flash a blank frame.
  ['wave.webp', 'walk.webp', 'run.webp', 'work.webp', 'relax.webp', 'sleep.webp', 'dance.webp']
    .forEach((filename) => {
      const preload = new Image();
      preload.src = `${ASSET_ROOT}${filename}?v=0.1.3`;
    });

  character.style.display = 'block';
  applyAction('idle', true);
})();
