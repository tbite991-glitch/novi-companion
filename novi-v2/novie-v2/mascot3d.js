// Novi 2.0 mascot controller v0.1.4
// Full-body pre-rendered 3D character assets; action states are persistent until changed.
(() => {
  const stage = document.getElementById('mascotStage');
  const room = document.getElementById('mascotRoom');
  const character = document.getElementById('mascot');
  const turntable = document.getElementById('mascotTurntable');
  const ambientToggle = document.getElementById('ambientToggle');
  if (!stage || !room || !character || !turntable) return;

  const ROOT = './assets/mascot/';
  const poses = { idle:'idle.webp', wave:'wave.webp', walk:'walk.webp', run:'run.webp', sit:'relax.webp', relax:'relax.webp', work:'work.webp', sleep:'sleep.webp', dance:'dance.webp' };
  const alt = {
    idle:'Novi standing and smiling', wave:'Novi making one friendly wave', walk:'Novi walking naturally',
    run:'Novi running with a full stride', sit:'Novi relaxing cross-legged', relax:'Novi relaxing',
    work:'Novi typing on a laptop', sleep:'Novi sleeping peacefully', dance:'Novi celebrating'
  };
  let currentAction = 'idle';
  let currentSrc = '';
  let waveTimer = 0;
  let ambientContext = null;
  let ambientTimer = 0;
  let ambientEnabled = localStorage.getItem('novi-rest-music') !== 'off';
  let turnAngle = 0;
  let pointerStart = null;
  let pointerMoved = false;

  function setSource(action) {
    const file = poses[action] || poses.idle;
    const src = `${ROOT}${file}?v=0.1.4`;
    if (src !== currentSrc) { character.src = src; currentSrc = src; }
    character.dataset.state = action;
    character.alt = alt[action] || alt.idle;
    stage.dataset.mascotAction = action;
  }
  function applyAction(action) {
    action = Object.hasOwn(poses, action) ? action : 'idle';
    clearTimeout(waveTimer);
    currentAction = action;
    setSource(action);
    room.dataset.mascotAction = action;
    room.classList.remove('mode-wave','mode-walk','mode-run','mode-sit','mode-work','mode-sleep','mode-dance');
    room.classList.add(`mode-${action}`);
    stage.classList.remove('mascot-enter'); void stage.offsetWidth; stage.classList.add('mascot-enter');
    updateAmbient(action);
    // The WebP is finite (one playback); return to idle instead of looping a GIF.
    if (action === 'wave') waveTimer = setTimeout(() => {
      if (currentAction === 'wave') {
        applyAction('idle');
        window.dispatchEvent(new CustomEvent('novi:action-complete', { detail: { action:'wave', next:'idle' } }));
      }
    }, 850);
  }

  function playSoftNote(freq, when, duration = 1.8, volume = 0.025) {
    if (!ambientContext) return;
    const osc = ambientContext.createOscillator();
    const gain = ambientContext.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(volume, when + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain).connect(ambientContext.destination);
    osc.start(when); osc.stop(when + duration + 0.05);
  }
  function stopAmbient() {
    if (ambientTimer) clearInterval(ambientTimer);
    ambientTimer = 0;
    if (ambientToggle) { ambientToggle.textContent = '♫ Rest music off'; ambientToggle.setAttribute('aria-pressed','false'); }
  }
  async function startAmbient() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      if (!ambientContext) ambientContext = new Ctx();
      await ambientContext.resume();
      if (ambientTimer) return;
      const phrase = [196, 246.94, 293.66, 246.94, 220, 261.63, 329.63, 261.63];
      let note = 0;
      const tick = () => { const now = ambientContext.currentTime + 0.05; playSoftNote(phrase[note % phrase.length], now, 2.1, 0.018); playSoftNote(phrase[(note+2)%phrase.length] / 2, now, 2.5, 0.009); note++; };
      tick(); ambientTimer = setInterval(tick, 2300);
      if (ambientToggle) { ambientToggle.textContent = '♫ Rest music on'; ambientToggle.setAttribute('aria-pressed','true'); }
    } catch (err) { console.info('Ambient audio was not started:', err); }
  }
  function updateAmbient(action) {
    if (action !== 'sit' && action !== 'sleep') stopAmbient();
    else if (ambientEnabled) startAmbient();
  }
  if (ambientToggle) {
    ambientToggle.textContent = ambientEnabled ? '♫ Rest music enabled' : '♫ Rest music off';
    ambientToggle.setAttribute('aria-pressed', ambientEnabled ? 'true' : 'false');
    ambientToggle.addEventListener('click', async () => {
      ambientEnabled = !ambientEnabled;
      localStorage.setItem('novi-rest-music', ambientEnabled ? 'on' : 'off');
      if (ambientEnabled && (currentAction === 'sit' || currentAction === 'sleep')) await startAmbient();
      else if (ambientEnabled) {
        ambientToggle.textContent = '♫ Rest music enabled';
        ambientToggle.setAttribute('aria-pressed','true');
      } else stopAmbient();
    });
  }

  // Drag to turn the character through a full 360-degree turntable. The current
  // pre-rendered character is a 2D view, so this is a card-like turn, not a true 3D orbit.
  turntable.addEventListener('pointerdown', event => {
    pointerStart = { x:event.clientX, y:event.clientY, angle:turnAngle, id:event.pointerId };
    pointerMoved = false;
    window.noviSuppressMascotTapUntil = 0;
  });
  turntable.addEventListener('pointermove', event => {
    if (!pointerStart || pointerStart.id !== event.pointerId) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    if (!pointerMoved && Math.abs(dx) > 5 && Math.abs(dx) > Math.abs(dy) * 1.12) {
      pointerMoved = true;
      try { turntable.setPointerCapture(event.pointerId); } catch (_) {}
      turntable.classList.add('is-rotating');
    }
    if (pointerMoved) {
      event.preventDefault();
      turnAngle = ((pointerStart.angle + dx * 1.15) % 360 + 360) % 360;
      turntable.style.setProperty('--turn-angle', `${turnAngle}deg`);
    }
  });
  const finishTurn = () => {
    if (pointerMoved) {
      window.noviSuppressMascotTapUntil = Date.now() + 450;
      setTimeout(() => turntable.classList.remove('is-rotating'), 120);
    }
    pointerStart = null;
    setTimeout(() => { pointerMoved = false; }, 0);
  };
  turntable.addEventListener('pointerup', finishTurn);
  turntable.addEventListener('pointercancel', finishTurn);
  turntable.addEventListener('lostpointercapture', finishTurn);

  window.addEventListener('novi:action', event => applyAction(event.detail?.action || 'idle'));
  window.addEventListener('novi:reaction', event => {
    const type = event.detail?.type || 'smile';
    stage.classList.remove('tap-smile','tap-laugh','tap-angry');
    void stage.offsetWidth;
    stage.classList.add(`tap-${type}`);
    if (type === 'angry') {
      room.dataset.reaction = 'angry';
      setTimeout(() => { stage.classList.remove('tap-angry'); delete room.dataset.reaction; }, 5000);
    } else setTimeout(() => stage.classList.remove(`tap-${type}`), type === 'laugh' ? 1500 : 900);
  });
  window.addEventListener('novi:environment', event => {
    const d = event.detail || {};
    room.classList.remove('scene-morning','scene-day','scene-evening','scene-night','season-winter','season-summer');
    room.classList.add(`scene-${d.timeOfDay || 'day'}`);
    if (d.season === 'winter') room.classList.add('season-winter');
    if (d.season === 'summer') room.classList.add('season-summer');
    room.dataset.season = d.season || 'other';
  });
  window.addEventListener('novi:weather', event => {
    const d = event.detail || {};
    room.dataset.weather = d.mode || 'mild';
    room.classList.toggle('weather-cold', d.mode === 'cold');
    room.classList.toggle('weather-hot', d.mode === 'hot');
  });

  // Preload so swapping an action does not flash a blank character.
  Object.values(poses).forEach(file => { const img = new Image(); img.src = `${ROOT}${file}?v=0.1.4`; });
  character.style.display = 'block';
  const stored = localStorage.getItem('novi-last-action') || 'idle';
  applyAction(stored);
})();
