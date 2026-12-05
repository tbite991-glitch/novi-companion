// Novi 2.0 mascot interaction controller v0.1.5
// Multi-angle turntable sprites (front / quarter / profile / rear views) replace the old flat-card spin.
(() => {
  const stage = document.getElementById('mascotStage');
  const room = document.getElementById('mascotRoom');
  const character = document.getElementById('mascot');
  const turntable = document.getElementById('mascotTurntable');
  const relaxScene = document.getElementById('relaxScene');
  const ambientToggle = document.getElementById('ambientToggle');
  const sleepZ = document.getElementById('sleepZ');
  if (!stage || !room || !character || !turntable) return;

  const ROOT = './assets/mascot/';
  const VERSION = '0.1.5';
  const poses = {
    idle: 'idle.webp', wave: 'wave.webp', walk: 'walk.webp', run: 'run.webp',
    sit: 'relax.webp', relax: 'relax.webp', work: 'work.webp',
    sleep: 'sleep.webp', dance: 'dance.webp'
  };
  const alt = {
    idle: 'Novi standing and smiling', wave: 'Novi greeting with a friendly wave',
    walk: 'Novi walking', run: 'Novi running', sit: 'Novi relaxing with a warm drink',
    relax: 'Novi relaxing', work: 'Novi typing on a laptop', sleep: 'Novi sleeping',
    dance: 'Novi celebrating'
  };
  const reactionFiles = { smile: 'idle.webp', laugh: 'dance.webp', angry: 'angry.webp' };
  // First load of v0.1.5 starts in the intended cosy home scene; later visits preserve the user's selection.
  if (localStorage.getItem('novi-v015-home-scene') !== 'yes') {
    localStorage.setItem('novi-last-action', 'sit');
    localStorage.setItem('novi-v015-home-scene', 'yes');
  }
  let currentAction = localStorage.getItem('novi-last-action') || 'sit';
  let currentSrc = '';
  let waveTimer = 0;
  let waveFrameTimers = [];
  let reactionTimer = 0;
  let ambientContext = null;
  let ambientTimer = 0;
  let ambientEnabled = localStorage.getItem('novi-rest-music') !== 'off';
  let turnAngle = 0;
  let turnIndex = 0;
  let pointerStart = null;
  let pointerMoved = false;

  const framePath = index => `${ROOT}turntable/view-${String(index).padStart(2, '0')}.webp?v=${VERSION}`;
  const posePath = action => `${ROOT}${poses[action] || poses.idle}?v=${VERSION}`;

  function setSource(action) {
    const src = posePath(action);
    if (src !== currentSrc) { character.src = src; currentSrc = src; }
    character.dataset.state = action;
    character.alt = alt[action] || alt.idle;
    stage.dataset.mascotAction = action;
    if (relaxScene) relaxScene.src = `${ROOT}relax-room.webp?v=${VERSION}`;
  }

  function showTurnView(index) {
    turnIndex = ((index % 8) + 8) % 8;
    const src = framePath(turnIndex);
    if (character.src !== new URL(src, document.baseURI).href) character.src = src;
    currentSrc = src;
    character.dataset.state = 'turntable';
    character.alt = `Novi character view ${turnIndex + 1} of 8`;
  }

  function applyAction(action) {
    action = Object.hasOwn(poses, action) ? action : 'sit';
    clearTimeout(waveTimer);
    waveFrameTimers.forEach(clearTimeout);
    waveFrameTimers = [];
    clearTimeout(reactionTimer);
    currentAction = action;
    turnAngle = 0;
    turnIndex = 0;
    room.classList.remove('turned', 'reaction-visible');
    delete room.dataset.reaction;
    setSource(action);
    room.classList.remove('mode-idle', 'mode-wave', 'mode-walk', 'mode-run', 'mode-sit', 'mode-relax', 'mode-work', 'mode-sleep', 'mode-dance');
    room.classList.add(`mode-${action}`);
    room.dataset.mascotAction = action;
    stage.dataset.mascotAction = action;
    document.querySelectorAll('.action-pill').forEach(btn => btn.classList.toggle('selected', btn.dataset.action === action));
    stage.classList.remove('tap-smile', 'tap-laugh', 'tap-angry');
    if (sleepZ) sleepZ.setAttribute('aria-hidden', action === 'sleep' ? 'false' : 'true');
    updateAmbient(action);

    // Wave is a one-shot sequence of still frames, never an animated GIF/WebP loop.
    if (action === 'wave') {
      const waveSequence = ['wave.webp', 'wave-02.webp', 'wave-03.webp', 'wave-04.webp'];
      waveSequence.forEach((file, index) => {
        const timer = setTimeout(() => {
          if (currentAction !== 'wave' || room.classList.contains('reaction-visible')) return;
          const src = `${ROOT}${file}?v=${VERSION}`;
          character.src = src;
          currentSrc = src;
          character.dataset.state = 'wave';
          character.alt = alt.wave;
        }, index * 230);
        waveFrameTimers.push(timer);
      });
      waveTimer = setTimeout(() => {
        if (currentAction === 'wave') {
          applyAction('idle');
          window.dispatchEvent(new CustomEvent('novi:action-complete', { detail: { action: 'wave', next: 'idle' } }));
        }
      }, 1350);
    }
  }

  function restoreSelectedPose() {
    room.classList.remove('reaction-visible');
    delete room.dataset.reaction;
    if (room.classList.contains('turned')) showTurnView(turnIndex);
    else setSource(currentAction);
  }

  function playSoftNote(freq, when, duration = 2.1, volume = 0.018) {
    if (!ambientContext) return;
    const osc = ambientContext.createOscillator();
    const gain = ambientContext.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(volume, when + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain).connect(ambientContext.destination);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  function stopAmbient() {
    if (ambientTimer) clearInterval(ambientTimer);
    ambientTimer = 0;
    if (ambientToggle) {
      ambientToggle.textContent = '♫ Rest music off';
      ambientToggle.setAttribute('aria-pressed', 'false');
    }
  }

  async function startAmbient() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      if (!ambientContext) ambientContext = new Ctx();
      await ambientContext.resume();
      if (ambientTimer || document.hidden || !ambientEnabled || !['sit','sleep'].includes(currentAction)) return;
      const phrase = [174.61, 220, 261.63, 220, 196, 246.94, 293.66, 246.94];
      let note = 0;
      const tick = () => {
        const now = ambientContext.currentTime + 0.05;
        playSoftNote(phrase[note % phrase.length], now, 2.6, 0.014);
        playSoftNote(phrase[(note + 2) % phrase.length] / 2, now, 3.0, 0.007);
        note++;
      };
      tick();
      ambientTimer = setInterval(tick, 2800);
      if (ambientToggle) {
        ambientToggle.textContent = '♫ Rest music on';
        ambientToggle.setAttribute('aria-pressed', 'true');
      }
    } catch (err) {
      console.info('Ambient audio was not started:', err);
    }
  }

  function updateAmbient(action) {
    if (action !== 'sit' && action !== 'sleep') stopAmbient();
    else if (ambientEnabled && !document.hidden) startAmbient();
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
        ambientToggle.setAttribute('aria-pressed', 'true');
      } else stopAmbient();
    });
  }

  document.addEventListener('visibilitychange', () => document.hidden ? stopAmbient() : updateAmbient(currentAction));

  // Real view switching while dragging: eight pre-rendered viewpoints, no rotateY squeeze.
  turntable.addEventListener('pointerdown', event => {
    if (stage.dataset.renderer === '3d') return;
    pointerStart = { x: event.clientX, y: event.clientY, angle: turnAngle, id: event.pointerId };
    pointerMoved = false;
  });
  turntable.addEventListener('pointermove', event => {
    if (!pointerStart || pointerStart.id !== event.pointerId) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    if (!pointerMoved && Math.abs(dx) > 5 && Math.abs(dx) > Math.abs(dy) * 1.12) {
      pointerMoved = true;
      try { turntable.setPointerCapture(event.pointerId); } catch (_) {}
      turntable.classList.add('is-rotating');
      room.classList.add('turned');
      room.classList.remove('reaction-visible');
    }
    if (pointerMoved) {
      event.preventDefault();
      // One full swipe width = one complete turn; eight angles are rendered as actual views.
      turnAngle = ((pointerStart.angle + dx * (360 / Math.max(180, stage.clientWidth))) % 360 + 360) % 360;
      const nextIndex = Math.round(turnAngle / 45) % 8;
      if (nextIndex !== turnIndex) showTurnView(nextIndex);
    }
  });
  const finishTurn = () => {
    if (pointerMoved) {
      window.noviSuppressMascotTapUntil = Date.now() + 550;
      turntable.classList.remove('is-rotating');
    }
    pointerStart = null;
    setTimeout(() => { pointerMoved = false; }, 0);
  };
  turntable.addEventListener('pointerup', finishTurn);
  turntable.addEventListener('pointercancel', finishTurn);
  turntable.addEventListener('lostpointercapture', finishTurn);

  window.addEventListener('novi:action', event => applyAction(event.detail?.action || 'sit'));
  window.addEventListener('novi:reaction', event => {
    if (currentAction === 'wave') { waveFrameTimers.forEach(clearTimeout); waveFrameTimers = []; }
    const type = event.detail?.type || 'smile';
    clearTimeout(reactionTimer);
    room.classList.add('reaction-visible');
    room.classList.remove('tap-smile', 'tap-laugh', 'tap-angry');
    stage.classList.remove('tap-smile', 'tap-laugh', 'tap-angry');
    void stage.offsetWidth;
    room.classList.add(`tap-${type}`);
    stage.classList.add(`tap-${type}`);
    delete room.dataset.reaction;
    if (type === 'angry') room.dataset.reaction = 'angry';
    const file = reactionFiles[type] || reactionFiles.smile;
    const src = `${ROOT}${file}?v=${VERSION}`;
    if (character.src !== new URL(src, document.baseURI).href) character.src = src;
    currentSrc = src;
    character.dataset.state = `reaction-${type}`;
    reactionTimer = setTimeout(() => {
      stage.classList.remove('tap-smile', 'tap-laugh', 'tap-angry');
      room.classList.remove('tap-smile', 'tap-laugh', 'tap-angry');
      restoreSelectedPose();
    }, type === 'angry' ? 5000 : type === 'laugh' ? 1650 : 1000);
  });
  window.addEventListener('novi:reaction-clear', () => {
    clearTimeout(reactionTimer);
    stage.classList.remove('tap-smile', 'tap-laugh', 'tap-angry');
    room.classList.remove('tap-smile', 'tap-laugh', 'tap-angry');
    restoreSelectedPose();
  });

  window.addEventListener('novi:environment', event => {
    const d = event.detail || {};
    room.classList.remove('scene-morning', 'scene-day', 'scene-evening', 'scene-night', 'season-winter', 'season-summer', 'season-monsoon', 'season-autumn');
    room.classList.add(`scene-${d.timeOfDay || 'day'}`);
    if (d.season) room.classList.add(`season-${d.season}`);
    room.dataset.season = d.season || 'other';
    room.dataset.time = d.timeOfDay || 'day';
  });

  window.addEventListener('novi:weather', event => {
    const d = event.detail || {};
    room.dataset.weather = d.mode || 'mild';
    room.classList.toggle('weather-cold', d.mode === 'cold');
    room.classList.toggle('weather-hot', d.mode === 'hot');
  });

  // Preload every pose and turntable view for smooth action/rotation switching.
  [...Object.values(poses), 'wave-02.webp', 'wave-03.webp', 'wave-04.webp', 'angry.webp', 'relax-room.webp', ...Array.from({ length: 8 }, (_, i) => `turntable/view-${String(i).padStart(2, '0')}.webp`)]
    .forEach(file => { const img = new Image(); img.src = `${ROOT}${file}?v=${VERSION}`; });

  if (relaxScene) relaxScene.src = `${ROOT}relax-room.webp?v=${VERSION}`;
  character.style.display = 'block';
  applyAction(currentAction);
})();
