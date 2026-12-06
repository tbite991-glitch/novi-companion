import { setupPlanner, plannerHelp } from './planner.js';
import { createReactionVoice } from './reaction-voice.js';
import { setupMileage } from './mileage.mjs';
const $ = (id) => document.getElementById(id);
const pages = [...document.querySelectorAll('.page')];
const navItems = [...document.querySelectorAll('.nav-item')];
const toastEl = $('toast');
const DB_NAME = 'novi2-private-v1';
const DB_VERSION = 1;
const MODEL_ID = 'SmolLM2-360M-Instruct-q4f16_1-MLC';
const MODEL_CACHED_KEY = 'novi-model-installed';
const MODEL_LABEL = 'SmolLM2 360M · Quantised';
let dbPromise;
let modelWorker = null;
let queuedPrompt = null;
let chatPending = false;
let chatWatchdog = 0;
let thinkingRow = null;
function setChatPending(value) {
  clearTimeout(chatWatchdog); chatPending=value;
  if(thinkingRow) { thinkingRow.remove(); thinkingRow=null; }
  if(value) { const p=addMessage('assistant','Hmm…',{ save:false }); thinkingRow=p.closest('.message'); thinkingRow.setAttribute('role','status'); } document.getElementById('sendChatBtn').disabled=value; document.getElementById('cancelChatBtn').classList.toggle('hidden',!value);
  if(value) chatWatchdog=setTimeout(()=>{ modelWorker?.terminate(); modelWorker=null; setChatPending(false); modelInitPending=false; setModelStatus(false,'AI response timed out. Load saved AI to retry.'); addMessage('assistant','The local AI took too long. Please reload the saved model and retry.'); },180000);
}
let modelReady = false;
let modelInitPending = false;
let initGeneration = 0, initTimer = 0;
let modelStallTimer;
let gpuSetupFailed = false;
function finishInit() {
  clearTimeout(modelStallTimer); clearTimeout(initTimer); modelInitPending=false; $('cancelModelBtn').classList.add('hidden'); }
function abortInit() { queuedPrompt = null; ++initGeneration; finishInit(); modelWorker?.terminate(); modelWorker=null; }
let lastAssistantText = '';
let cameraStream = null;
let scanLoop = 0;
let activeTool = '';
let selectedQrResult = '';
const savedAction = localStorage.getItem('novi-last-action');
let currentAction = ['idle', 'walk', 'run', 'sit', 'work', 'sleep', 'dance', 'remix'].includes(savedAction) ? savedAction : 'idle';
let mascotTapCount = 0;
let mascotTapTimer = 0;
let greetTimer = 0;
let mascotReactionTimer = 0;
let qrDetector = null;
let jsQRFn = null;
let qrcodeLoaded = false;
const selectedFiles = new Map();

function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}
function go(pageName) {
  const id = `${pageName}Page`;
  pages.forEach(page => page.classList.toggle('active', page.id === id));
  navItems.forEach(item => {
    const isCurrent = item.dataset.go === pageName;
    item.classList.toggle('active', isCurrent);
    if (isCurrent) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  stopCamera();
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (pageName === 'files') renderFileResults('');
  if (pageName === 'qr') renderQrHistory();
  if (pageName === 'more') refreshVoiceOptions();
  history.replaceState(null, '', `#${pageName}`);
}
document.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', event => {
  event.preventDefault();
  go(el.dataset.go);
}));
$('settingsBtn').addEventListener('click', () => go('more'));
$('menuBtn').addEventListener('click', () => go('more'));

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('documents')) db.createObjectStore('documents', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('notes')) db.createObjectStore('notes', { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains('qrHistory')) db.createObjectStore('qrHistory', { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains('chat')) db.createObjectStore('chat', { keyPath: 'id', autoIncrement: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}
async function storeRequest(storeName, method, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = value === undefined ? tx.objectStore(storeName)[method]() : tx.objectStore(storeName)[method](value);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
const dbAll = name => storeRequest(name, 'getAll');
const dbPut = (name, value) => storeRequest(name, 'put', value);
const dbClear = name => storeRequest(name, 'clear');

function updateConnection() {
  const online = navigator.onLine;
  $('connectionState').classList.toggle('offline', !online);
  $('connectionState').innerHTML = `<i></i>${online ? 'Online' : 'Offline'}`;
}
window.addEventListener('online', updateConnection);
window.addEventListener('offline', updateConnection);

function updateClock() {
  const now = new Date();
  $('dateText').textContent = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(now);
  $('timeText').textContent = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(now);
  const hour = now.getHours();
  const month = now.getMonth();
  const automaticTime = hour < 6 || hour >= 21 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  const automaticSeason = month < 2 || month === 11 ? 'winter' : month < 5 ? 'summer' : month < 9 ? 'monsoon' : 'autumn';
  const timeOfDay = $('worldDaytime').value === 'auto' ? automaticTime : $('worldDaytime').value;
  const season = $('worldSeason').value === 'auto' ? automaticSeason : $('worldSeason').value;
  document.body.classList.toggle('night-mode', timeOfDay === 'night');
  document.body.dataset.environment = timeOfDay;
  document.body.dataset.season = season;
  const greet = { morning: 'Morning! Slept well?', afternoon: 'Good afternoon.', evening: 'Good evening.', night: 'Getting sleepy yet?' }[timeOfDay];
  $('greetingTitle').textContent = greet;
  $('greetingEyebrow').textContent = timeOfDay === 'night' ? 'NIGHT COMPANION' : 'YOUR PERSONAL COMPANION';
  $('characterMode').textContent = `${timeOfDay[0].toUpperCase()+timeOfDay.slice(1)} mode · ${season[0].toUpperCase()+season.slice(1)}`;
  window.dispatchEvent(new CustomEvent('novi:environment', { detail: { hour, timeOfDay, season, month } }));
}
for (const id of ['worldDaytime','worldSeason']) {
  const control = $(id);
  const saved = localStorage.getItem('novi-' + id);
  if ([...control.options].some(option => option.value === saved)) control.value = saved;
  control.addEventListener('change', () => {
    localStorage.setItem('novi-' + id, control.value);
    updateClock();
  });
}
setInterval(updateClock, 30000);
updateClock();

const activityLines = {
  idle: ['I’m here with you.', 'What shall we do today?'],
  remix: ['Let’s remix it!', 'Here comes a different beat.'],
  walk: ['Let’s take a little walk.', 'A few steps clear my head.'],
  run: ['Let’s go!', 'Ready for a quick run?'],
  sit: ['A little break sounds nice.', 'Let’s take it easy.'],
  work: ['Come on, let’s get things done.', 'One thing at a time.'],
  sleep: ['Shhh… nap time.', 'Just a few more minutes.'],
  dance: ['Yay! Let’s dance!', 'This one has a good beat.']
};
const activityLabels = {remix:'Dancing to the remix',walk:'Out for a walk',run:'On the move',sit:'Taking a quiet break',work:'Working',sleep:'Sleeping',dance:'Dancing'};
const activityCounts = new Map();
let currentActivityLine = activityLines.idle[0];
function restoreActivityDialogue() {
  $('mascotMood').textContent = activityLabels[currentAction] || 'Ready to help';
  $('speechText').textContent = currentActivityLine;
}

function setMascotAction(action, announce = true) {
  currentAction = action;
  mascotTapCount = 0;
  clearTimeout(mascotTapTimer);
  clearTimeout(greetTimer);
  clearTimeout(mascotReactionTimer);
  $('mascotRoom').classList.remove('reaction-visible');
  window.dispatchEvent(new CustomEvent('novi:reaction-clear'));
  localStorage.setItem('novi-last-action', action);
  const room = $('mascotRoom');
  room.classList.remove('mode-idle', 'mode-relax', 'mode-remix', 'mode-walk', 'mode-run', 'mode-sit', 'mode-work', 'mode-sleep', 'mode-dance');
  room.classList.add(`mode-${action}`);
  window.dispatchEvent(new CustomEvent('novi:action', { detail: { action } }));
  document.querySelectorAll('.action-pill').forEach(btn => {
    const selected = btn.dataset.action === action;
    btn.classList.toggle('selected', selected);
    btn.setAttribute('aria-pressed', String(selected));
  });
  const lines = activityLines[action] || activityLines.idle;
  const count = activityCounts.get(action) || 0;
  currentActivityLine = lines[count % lines.length];
  activityCounts.set(action,count+1);
  restoreActivityDialogue();
  if (announce && action === 'sleep') speak('Good night. Rest well.');
}
document.querySelectorAll('.action-pill').forEach(btn => btn.addEventListener('click', () => setMascotAction(btn.dataset.action)));
setMascotAction(currentAction, false);
$('mascotStage').addEventListener('click', (event) => {
  if (Date.now() < (window.noviSuppressMascotTapUntil || 0)) return;
  clearTimeout(mascotTapTimer);
  clearTimeout(greetTimer);
  clearTimeout(mascotReactionTimer);
  mascotTapCount += 1;
  const type = currentAction === 'sleep' ? 'sleepy' : mascotTapCount === 1 ? 'smile' : mascotTapCount === 2 ? 'laugh' : 'angry';
  window.dispatchEvent(new CustomEvent('novi:reaction', { detail: { type, taps: mascotTapCount } }));
  $('mascotRoom').classList.add('reaction-visible');
  const messages = {
    sleepy: 'Mmm… just a little more sleep.',
    smile: 'Hi!',
    laugh: 'Haha! You made me laugh!',
    angry: 'Hey! That is enough tapping!'
  };
  $('speechText').textContent = messages[type];
  if (type === 'sleepy') $('mascotMood').textContent = 'Still sleepy';
  if (type === 'smile') $('mascotMood').textContent = 'Happy to see you';
  if (type === 'laugh') $('mascotMood').textContent = 'That tickles!';
  if (type === 'angry') $('mascotMood').textContent = 'A little annoyed';
  if (type === 'smile') greetTimer = setTimeout(() => {
    window.dispatchEvent(new CustomEvent('novi:greet'));
    void reactionVoice.play('hello','Hi!');
  }, 240);
  if (type === 'laugh') void reactionVoice.play('laugh');
  if (type === 'angry') { reactionVoice.stop(); speak('Hey! That tickles!'); }
  if (type === 'sleepy') void reactionVoice.play('sleepy');
  const reactionDuration = type === 'angry' ? 5000 : type === 'laugh' ? 1650 : type === 'smile' ? 3700 : 1050;
  mascotReactionTimer = setTimeout(() => {
    $('mascotRoom').classList.remove('reaction-visible');
    window.dispatchEvent(new CustomEvent('novi:reaction-clear'));
    restoreActivityDialogue();
  }, reactionDuration);
  mascotTapTimer = setTimeout(() => { mascotTapCount = 0; }, 4000);
});
window.addEventListener('novi:action-complete', (event) => {
  if (event.detail?.next === 'idle' && currentAction === event.detail?.action) {
    setMascotAction('idle', false);
  }
});

// Voice uses the device's installed speech engine. No microphone permission is requested.
let installedVoices = [];
function refreshVoiceOptions() {
  if (!('speechSynthesis' in window)) { $('voiceSelect').innerHTML = '<option>Speech is unavailable on this browser</option>'; return; }
  installedVoices = speechSynthesis.getVoices().filter(v => /^en(-|$)/i.test(v.lang));
  const select = $('voiceSelect');
  if (!installedVoices.length) { select.innerHTML = '<option value="">No English voice installed</option>'; return; }
  const saved = localStorage.getItem('novi-boy-voice') || '';
  select.innerHTML = installedVoices.map((v, i) => `<option value="${i}">${escapeHtml(v.name)} · ${escapeHtml(v.lang)}</option>`).join('');
  let best = installedVoices.findIndex(v => /male|man|david|daniel|james|guy|ryan|alex|aaron|fred|tom/i.test(v.name));
  if (best < 0) best = installedVoices.findIndex(v => /en-in/i.test(v.lang));
  if (best < 0) best = 0;
  const savedIndex = installedVoices.findIndex(v => v.name === saved);
  select.value = String(savedIndex >= 0 ? savedIndex : best);
  if (savedIndex < 0 && installedVoices[best]) localStorage.setItem('novi-boy-voice', installedVoices[best].name);
}
if ('speechSynthesis' in window) { refreshVoiceOptions(); speechSynthesis.onvoiceschanged = refreshVoiceOptions; }
$('voiceSelect').addEventListener('change', () => {
  const voice = installedVoices[Number($('voiceSelect').value)];
  if (voice) localStorage.setItem('novi-boy-voice', voice.name);
});
let spokenUtterance;
const reactionVoice = createReactionVoice(speak);
function speak(text) {
  if (!('speechSynthesis' in window) || !text || $('muteVoice').checked) return;
  reactionVoice.stop();
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(String(text).slice(0, 700));
  const selected = localStorage.getItem('novi-boy-voice');
  utterance.voice = installedVoices.find(v => v.name === selected) || installedVoices.find(v => /male|man|david|daniel|james|guy|ryan/i.test(v.name)) || installedVoices.find(v => /en-in/i.test(v.lang)) || null;
  utterance.lang = utterance.voice?.lang || 'en-IN';
  utterance.rate = 0.98; utterance.pitch = 1.12; utterance.volume = 0.9;
  spokenUtterance = utterance;
  window.dispatchEvent(new CustomEvent('novi:speech', { detail: null }));
  const face = detail => {
    if (spokenUtterance === utterance) window.dispatchEvent(new CustomEvent('novi:speech', { detail }));
  };
  utterance.addEventListener('start', () => face({ text }));
  utterance.addEventListener('boundary', event => face({ index: event.charIndex }));
  for (const event of ['end', 'error']) utterance.addEventListener(event, () => face(null));
  speechSynthesis.speak(utterance);
}
$('muteVoice').checked = localStorage.getItem('novi-mute-voice') === 'yes';
$('muteVoice').addEventListener('change', () => {
  localStorage.setItem('novi-mute-voice',$('muteVoice').checked ? 'yes' : 'no');
  if ($('muteVoice').checked && 'speechSynthesis' in window) speechSynthesis.cancel();
});
$('testVoiceBtn').addEventListener('click', () => speak('Hello! I’m Novi. I’m happy to help you today.'));
$('readLastBtn').addEventListener('click', () => lastAssistantText ? speak(lastAssistantText) : toast('Novi has not replied yet.'));

function escapeHtml(input = '') { return String(input).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function addMessage(role, text, { save = true } = {}) {
  const row = document.createElement('div'); row.className = `message ${role === 'user' ? 'user-message' : 'novi-message'}`;
  const avatar = document.createElement('div'); avatar.className = 'mini-avatar'; avatar.textContent = role === 'user' ? '•' : 'n';
  const body = document.createElement('div'); body.className = 'message-body';
  const author = document.createElement('span'); author.className = 'message-author'; author.textContent = role === 'user' ? 'You' : 'Novi';
  const p = document.createElement('p'); p.textContent = text;
  const small = document.createElement('small'); small.textContent = role === 'user' ? 'On this device' : 'Local response';
  body.append(author, p, small); row.append(avatar, body); $('chatLog').appendChild(row); $('chatLog').scrollTop = $('chatLog').scrollHeight;
  if (save) dbPut('chat', { role, text, createdAt: Date.now() }).catch(error => console.warn('Chat history could not be saved',error));
  return p;
}
function localQuickAnswer(text) {
  const q = text.toLowerCase();
  if (/^(hi|hello|hey|namaste)[!.\s]*$/.test(q.trim())) return 'Hi! I’m Novi. How can I help you today?';
  const now = new Date();
  if (/^(?:what(?:’s|'s| is) (?:(?:the |today(?:’s|'s|s) )?(?:time|date)|today)|what (?:day|time) is it|current time|today(?:’s|'s|s) date)[?.!]*$/.test(q.trim())) return `It’s ${new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit'}).format(now)} on your device.`;
  if (/\b(privacy|where.*file|upload.*file|file.*upload)\b/.test(q)) return 'Your selected document index stays in this browser’s local storage. Novi does not upload those documents to a server. You can clear the index from Find a file at any time.';
  if (/\b(qr|scan)\b/.test(q)) return 'Open Scan in the bottom bar, tap Start camera, and point the camera at the QR code. Novi will preview the result before opening a link.';
  if (/\b(local ai|offline|model)\b/.test(q)) return `Novi’s offline AI model is ${modelReady ? 'loaded and ready' : 'not loaded yet'}. Open Model Manager and download it once while online; later conversations can run on-device if this browser supports local AI.`;
  return null;
}
function setModelStatus(ready, text) {
  modelReady = ready;
  $('headerAI').textContent = ready ? 'AI ready' : 'Basic';
  const cached = localStorage.getItem(MODEL_CACHED_KEY) === 'true';
  $('modelChip').textContent = ready ? 'LOCAL AI VERIFIED' : cached ? 'MODEL SAVED ON DEVICE' : 'MODEL NOT INSTALLED';
  $('modelChip').classList.toggle('ready', ready);
  $('modelTitle').textContent = ready ? 'Novi’s offline brain is ready' : 'Novi’s offline brain';
  $('modelDescription').textContent = ready
    ? 'Your chat prompts are processed on this device.'
    : cached
      ? 'The model is saved on this phone. Tap Load saved AI to restore it, even without internet.'
      : 'Download about 140 MB once while online. Keep this tab open during setup.';
  $('modelInstallBtn').textContent = ready ? 'AI loaded' : gpuSetupFailed && navigator.onLine ? 'Download mobile AI' : cached ? 'Load saved AI' : 'Download AI';
  $('modelInstallBtn').disabled = ready || modelInitPending;
  $('aiStatusText').textContent = text || (ready
    ? `${MODEL_LABEL} is loaded in memory.`
    : cached
      ? 'Model files are stored locally. Reload them offline whenever you need Novi.'
      : 'Not installed. Download once while online. Chat inference then runs locally.');
}
function ensureAIWorker() {
  if (!modelWorker) {
    modelWorker = new Worker('./ai-worker.js?v=little-world-7', { type: 'module' });
    const owner = modelWorker;
    modelWorker.onmessage = event => {
      if (modelWorker !== owner) return;
      const data = event.data || {};
      if (modelInitPending && (data.type === 'status' || data.type === 'progress')) armModelStallTimer();
      if (data.type === 'status') {
        $('modelProgress').classList.remove('hidden');
        $('modelProgressText').textContent = data.text || 'Preparing Novi…';
        $('aiStatusText').textContent = $('modelProgressText').textContent;
      }
      if (data.type === 'progress') {
        $('modelProgress').classList.remove('hidden');
        $('modelProgressText').textContent = data.text || 'Loading model files…';
        $('aiStatusText').textContent = $('modelProgressText').textContent;
        const p = Math.max(0, Math.min(100, Number(data.progress || 0) * 100));
        $('modelPercent').textContent = `${Math.round(p)}%`;
        $('modelProgressBar').style.width = `${p}%`;
      }
      if (data.type === 'ready') {
        gpuSetupFailed = false;
        finishInit();
        localStorage.setItem(MODEL_CACHED_KEY, 'true');
        if (data.modelId && data.backend !== 'cpu') localStorage.setItem('novi-model-id', data.modelId);
        localStorage.setItem('novi-ai-backend',data.backend === 'cpu' ? 'cpu' : 'gpu');
        $('modelProgress').classList.add('hidden');
        setModelStatus(true, `Local model ready (${data.modelId || MODEL_LABEL}). Prompts stay on this device.`);
        if (queuedPrompt) {
          const prompt = queuedPrompt;
          queuedPrompt = null;
          requestAI(prompt);
        }
        toast(data.restored ? 'Novi’s saved AI has been reloaded.' : 'Novi’s local AI is ready on this device.');
      }
      if (data.type === 'delta' && thinkingRow) {
        const paragraph = thinkingRow.querySelector('p');
        if (paragraph) paragraph.textContent = data.text;
      }
      if (data.type === 'reply') {
        setChatPending(false);
        const answer = String(data.text || 'I could not create a reply.');
        lastAssistantText = answer;
        addMessage('assistant', answer);
        speak(answer);
      }
      if (data.type === 'unloaded') {
        finishInit();
        setModelStatus(false, 'The model is saved on this phone but unloaded from memory. You can load it again offline.');
      }
      if (data.type === 'error') {
        if (data.stage === 'busy') { setChatPending(false); return; }
        setChatPending(false);
        if (data.stage === 'chat') { addMessage('assistant', data.message || 'Novi could not answer. Try again.'); return; }
        if (data.backend === 'gpu') gpuSetupFailed = true;
        failQueuedPrompt();
        finishInit();
        $('modelProgress').classList.add('hidden');
        $('modelInstallBtn').disabled = false;
        const cached = localStorage.getItem(MODEL_CACHED_KEY) === 'true';
        const message = data.message || 'Local AI could not start.';
        setModelStatus(false, cached ? `${message} Your saved model files have not been erased.` : message);
        toast(message);
      }
    };
    modelWorker.onerror = event => {
      if (modelWorker !== owner) return;
      setChatPending(false);
      failQueuedPrompt();
      finishInit();
      $('modelProgress').classList.add('hidden');
      $('modelInstallBtn').disabled = false;
      const message = event.message || 'The local AI worker failed to start. Check WebGPU support and available memory.';
      setModelStatus(false, message);
      toast(message);
      modelWorker?.terminate();
      modelWorker = null;
    };
  }
  return modelWorker;
}

let setupBackend;
function armModelStallTimer() {
  clearTimeout(modelStallTimer);
  modelStallTimer = setTimeout(() => {
    if (!modelInitPending) return;
    if (setupBackend === 'gpu') gpuSetupFailed = true;
    failQueuedPrompt();
    abortInit();
    $('modelProgress').classList.add('hidden');
    setModelStatus(false, 'AI setup stopped responding. Check your connection and try again. Basic help is still available.');
  }, 90_000);
}

async function installLocalModel() {
  if (modelInitPending) { toast('Novi’s local model is already loading.'); return; }
  if (modelReady) { toast('Novi’s local AI is already ready.'); return; }
  const cached = localStorage.getItem(MODEL_CACHED_KEY) === 'true';
  if (!navigator.onLine && !cached) {
    failQueuedPrompt();
    toast('Connect once to download the model. After that, Novi can reload it offline.');
    return;
  }
  const generation = ++initGeneration;
  try {
    modelInitPending = true;
    setupBackend = undefined;
    armModelStallTimer();
    $('cancelModelBtn').classList.remove('hidden');
    initTimer = setTimeout(() => { failQueuedPrompt(); abortInit(); $('modelProgress').classList.add('hidden'); setModelStatus(false,'AI loading timed out. Try loading again.'); }, 600000);
    $('modelInstallBtn').disabled = true;
    $('aiStatusText').textContent = 'Checking this device for local AI…';
    $('modelProgress').classList.remove('hidden');
    $('modelProgressText').textContent = cached && !navigator.onLine ? 'Restoring the model saved on this phone…' : 'Preparing the mobile AI worker…';
    $('modelPercent').textContent = cached ? 'Saved' : '0%';
    $('modelProgressBar').style.width = cached ? '100%' : '3%';
    // Use CPU for fresh installs to avoid mobile GPU initialization and driver stalls.
    // Keep the original backend for a model already saved on this device.
    const savedBackend = localStorage.getItem('novi-ai-backend');
    const backend = cached && (savedBackend || 'gpu') === 'gpu' && navigator.gpu && (!gpuSetupFailed || !navigator.onLine) ? 'gpu' : 'cpu';
    setupBackend = backend;
    const cachedForBackend = cached && (savedBackend || 'gpu') === backend;
    if (backend === 'cpu' && typeof WebAssembly !== 'object') throw Error('This browser does not support WebAssembly AI. Basic help is available.');
    if (!cachedForBackend && !navigator.onLine) throw Error('Connect once to set up local AI for this browser. Basic help is available offline.');
    if (!cachedForBackend && navigator.storage?.estimate) {
      const space = await navigator.storage.estimate().catch(() => null);
      if (space?.quota && space.quota - (space.usage || 0) < 300 * 1024 ** 2) {
        throw Error('Free about 300 MB of browser storage before setup.');
      }
    }
    if (generation !== initGeneration) return;
    const worker = ensureAIWorker();
    const history = (await dbAll('chat').catch(() => []))
      .filter(item => ['user', 'assistant'].includes(item.role) && typeof item.text === 'string'
        && (item.role !== 'assistant' || !/^(?:Basic help ·|I can answer a few built-in questions)/.test(item.text)));
    if (generation !== initGeneration) return;
    if (queuedPrompt && history.at(-1)?.role === 'user' && history.at(-1).text === queuedPrompt) history.pop();
    worker.postMessage({ type: 'init', backend, history: history.slice(-10), modelId: localStorage.getItem('novi-model-id') || MODEL_ID, cached:cachedForBackend, online: navigator.onLine });
  } catch (error) {
    if (generation !== initGeneration) return;
    failQueuedPrompt();
    finishInit();
    $('modelInstallBtn').disabled = false;
    $('modelProgress').classList.add('hidden');
    const message = error?.message || 'Could not initialise the local AI model.';
    setModelStatus(false, message);
    toast(message);
  }
}
$('modelInstallBtn').addEventListener('click', installLocalModel);
$('cancelModelBtn').addEventListener('click', () => {
  if (queuedPrompt) addMessage('assistant', 'Setup canceled. Send your question again when you’re ready.');
  abortInit();
  $('modelProgress').classList.add('hidden');
  setModelStatus(false,'Setup canceled. Tap Set up AI or Load saved AI to try again.');
});
$('settingsModelBtn').addEventListener('click', () => go('chat'));
$('unloadModelBtn').addEventListener('click', () => { setChatPending(false); abortInit(); setModelStatus(false, 'The model is saved on this phone but unloaded from memory. You can load it again offline.'); toast('Local AI unloaded from memory.'); });
const planner = setupPlanner($('plannerList'), text => {
  addMessage('assistant', text);
  toast(text);
});
function failQueuedPrompt() {
  if (!queuedPrompt) return;
  queuedPrompt = null;
  addMessage('assistant', 'I couldn’t load the saved AI for that question. Check the Model Manager message above and try again.');
}
function requestAI(prompt) {
  setChatPending(true);
  try {
    modelWorker.postMessage({ type:'chat', text:prompt });
  } catch {
    setChatPending(false);
    abortInit();
    setModelStatus(false, 'The local AI stopped. Load saved AI to retry.');
    addMessage('assistant', 'Could not reach the local AI. Load saved AI and try again.');
  }
}
function sendChat(text) {
  if (chatPending) return;
  const prompt = String(text || '').trim();
  if (!prompt) return;
  addMessage('user', prompt);
  $('chatInput').value = '';
  let local;
  try { local = planner.handle(prompt) || localQuickAnswer(prompt); }
  catch { local = 'Novi couldn’t access tasks and reminders in this browser.'; }
  if (local) { lastAssistantText = local; addMessage('assistant', local); speak(local); return; }
  if (modelReady && modelWorker) { requestAI(prompt); return; }
  if (modelInitPending || localStorage.getItem(MODEL_CACHED_KEY) === 'true') {
    queuedPrompt = prompt;
    addMessage('assistant', 'I’ll answer your latest question when the local AI finishes loading.', {save:false});
    if (!modelInitPending) void installLocalModel();
    return;
  }
  const fallback = 'Basic help · ' + plannerHelp + ' For general questions, tap Download AI.';
  lastAssistantText = fallback;
  addMessage('assistant', fallback);
}
$('cancelChatBtn').addEventListener('click',()=>{if(!chatPending)return;abortInit();setChatPending(false);setModelStatus(false,'Response cancelled. Load saved AI to continue.');addMessage('assistant','Response cancelled.');});
$('chatForm').addEventListener('submit', e => { e.preventDefault(); sendChat($('chatInput').value); });
document.querySelectorAll('.suggestion').forEach(btn => btn.addEventListener('click', () => { $('chatInput').value = btn.dataset.prompt; $('chatInput').focus(); }));

// Document indexing: files are chosen explicitly; filename matches are always ranked before content matches.
function getFileId(file) { return `${file.name}::${file.size}::${file.lastModified}`; }
async function extractDocx(file) {
  const bytes = new Uint8Array(await file.arrayBuffer()); const view = new DataView(bytes.buffer);
  let p = bytes.length - 22; while (p >= 0 && view.getUint32(p, true) !== 0x06054b50) p--;
  if (p < 0) throw new Error('This DOCX archive could not be read.');
  const entries = view.getUint16(p + 10, true); let cd = view.getUint32(p + 16, true); let xml = null;
  for (let i = 0; i < entries; i++) {
    if (view.getUint32(cd, true) !== 0x02014b50) break;
    const method = view.getUint16(cd + 10, true), compSize = view.getUint32(cd + 20, true), nameLen = view.getUint16(cd + 28, true), extraLen = view.getUint16(cd + 30, true), commentLen = view.getUint16(cd + 32, true), localOffset = view.getUint32(cd + 42, true);
    const name = new TextDecoder().decode(bytes.slice(cd + 46, cd + 46 + nameLen));
    if (name === 'word/document.xml') {
      const localNameLen = view.getUint16(localOffset + 26, true), localExtraLen = view.getUint16(localOffset + 28, true), start = localOffset + 30 + localNameLen + localExtraLen;
      const compressed = bytes.slice(start, start + compSize);
      if (method === 0) xml = new TextDecoder().decode(compressed);
      else if (method === 8 && 'DecompressionStream' in window) {
        const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        xml = await new Response(stream).text();
      } else throw new Error('DOCX compression is not supported on this browser.');
      break;
    }
    cd += 46 + nameLen + extraLen + commentLen;
  }
  if (!xml) throw new Error('No readable document body was found.');
  return xml.replace(/<w:tab[^>]*\/>/g, '\t').replace(/<w:br[^>]*\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
}
async function loadPdfText(file) {
  const pdfjs = await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const chunks = [];
  for (let i = 1; i <= Math.min(doc.numPages, 80); i++) {
    const page = await doc.getPage(i); const content = await page.getTextContent();
    chunks.push(content.items.map(item => item.str || '').join(' '));
  }
  return chunks.join('\n').slice(0, 1_500_000);
}
async function extractFileText(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (['txt','md','csv','json','xml','html','log'].includes(ext) || file.type.startsWith('text/')) return (await file.text()).slice(0, 1_500_000);
  if (ext === 'docx') return extractDocx(file);
  if (ext === 'pdf') return loadPdfText(file);
  return '';
}
async function addFiles(files) {
  if (!files.length) return;
  toast(`Indexing ${files.length} selected file(s)…`);
  let indexed = 0, filenameOnly = 0;
  for (const file of files) {
    const id = getFileId(file); selectedFiles.set(id, file);
    let content = '', parseNote = '';
    try { content = await extractFileText(file); if (!content) parseNote = 'Filename indexed; content extraction not supported for this format.'; }
    catch (err) { parseNote = `Filename indexed; content could not be read (${err.message}).`; }
    await dbPut('documents', { id, name: file.name, size: file.size, type: file.type || file.name.split('.').pop(), lastModified: file.lastModified, content, parseNote, indexedAt: Date.now() });
    indexed++; if (!content) filenameOnly++;
  }
  updateFileCount(); renderFileResults($('fileSearch').value);
  toast(`${indexed} file(s) indexed locally${filenameOnly ? ` · ${filenameOnly} filename-only` : ''}.`);
}
$('pickFilesBtn').addEventListener('click', async () => {
  try {
    if ('showOpenFilePicker' in window) {
      const handles = await window.showOpenFilePicker({ multiple: true, types: [{ description: 'Documents', accept: { 'application/pdf': ['.pdf'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'], 'text/plain': ['.txt','.md','.csv','.log'] } }] });
      const files = await Promise.all(handles.map(h => h.getFile())); await addFiles(files);
    } else $('fileInput').click();
  } catch (err) { if (err.name !== 'AbortError') { console.warn(err); $('fileInput').click(); } }
});
$('fileInput').addEventListener('change', e => addFiles([...e.target.files]));
$('pickFolderBtn').addEventListener('click', () => {
  if ('webkitdirectory' in $('folderInput')) $('folderInput').click();
  else toast('Folder selection is unavailable in this browser. Select individual files.');
});
$('folderInput').addEventListener('change', event => {
  const supported = [...event.target.files].filter(file => /\.(pdf|docx|txt|md|csv|log|json|xml|html)$/i.test(file.name));
  if (supported.length) void addFiles(supported);
  else toast('No supported documents found in that folder.');
  event.target.value = '';
});
$('documentType').addEventListener('change', () => renderFileResults($('fileSearch').value));

function snippetFor(text, q) { const i = text.toLowerCase().indexOf(q.toLowerCase()); if (i < 0) return ''; return `…${text.slice(Math.max(0,i-65), Math.min(text.length,i+q.length+120)).replace(/\s+/g,' ')}…`; }
async function renderFileResults(query) {
  const stored = await dbAll('documents');
  const filter = $('documentType').value;
  const all = filter ? stored.filter(file => {
    const ext = file.name.split('.').pop().toLowerCase();
    return filter === 'text' ? !['pdf','docx'].includes(ext) : ext === filter;
  }) : stored;
  $('indexedCount').textContent = stored.length ? `${stored.length} file(s) indexed` : 'No files selected';
  const q = query.trim().toLowerCase();
  if (!q) {
    $('fileResults').innerHTML = all.length ? all.sort((a,b)=>b.indexedAt-a.indexedAt).map(file => fileCard(file,'Indexed',file.parseNote || 'Ready for filename and content search')).join('') : '<div class="empty-state"><span>▤</span><b>Your document shelf is empty</b><p>Select a few files to let Novi build a private, searchable index.</p></div>';
    return;
  }
  const nameHits = all.filter(f => f.name.toLowerCase().includes(q)).sort((a,b)=>a.name.toLowerCase().indexOf(q)-b.name.toLowerCase().indexOf(q));
  let hits = nameHits.map(f => ({ file:f, tag:'NAME MATCH', detail:f.parseNote || 'Matched by filename' }));
  if (!nameHits.length) {
    const terms = q.split(/\s+/).filter(Boolean);
    hits = all.map(f => { const lower=f.content.toLowerCase(); const count=terms.reduce((n,t)=>n+(t.length>1?(lower.split(t).length-1):0),0); return {file:f,count,tag:'CONTENT MATCH',detail:count?snippetFor(f.content,q)||snippetFor(f.content,terms[0]):''}; }).filter(x=>x.count>0).sort((a,b)=>b.count-a.count).map(x=>({file:x.file,tag:x.tag,detail:x.detail}));
  }
  $('fileResults').innerHTML = hits.length ? hits.map(x=>fileCard(x.file,x.tag,x.detail)).join('') : '<div class="empty-state"><span>⌕</span><b>No matches found</b><p>Novi searched filenames first, then the text extracted from your selected files.</p></div>';
}
function fileCard(file, tag, detail) {
  const ext = (file.name.split('.').pop() || 'FILE').toUpperCase().slice(0,4);
  return `<div class="file-entry"><button class="file-result" data-file-id="${escapeHtml(file.id)}"><span class="file-type">${escapeHtml(ext)}</span><span class="file-result-main"><b>${escapeHtml(file.name)}</b><small>${formatBytes(file.size)} · ${new Date(file.lastModified).toLocaleDateString()}<br>${escapeHtml(detail || 'Indexed on device')}</small></span><span class="match-tag">${tag}</span></button><button class="secondary-btn file-remove" data-remove-file="${escapeHtml(file.id)}" aria-label="Remove ${escapeHtml(file.name)} from index">Remove</button></div>`;
}
function formatBytes(n) { if (n<1024) return `${n} B`; if(n<1048576)return `${(n/1024).toFixed(1)} KB`; return `${(n/1048576).toFixed(1)} MB`; }
$('fileSearch').addEventListener('input', e => renderFileResults(e.target.value));
$('clearFileSearch').addEventListener('click', () => { $('fileSearch').value=''; renderFileResults(''); });
$('fileResults').addEventListener('click', async e => {
  const remove = e.target.closest('[data-remove-file]');
  if (remove) {
    const id = remove.dataset.removeFile;
    await storeRequest('documents','delete',id);
    selectedFiles.delete(id);
    await updateFileCount();
    await renderFileResults($('fileSearch').value);
    return;
  }
  const card=e.target.closest('[data-file-id]'); if(!card)return; const file=await storeRequest('documents','get',card.dataset.fileId); if(!file)return;
  const selected=selectedFiles.get(file.id);
  if(selected){const url=URL.createObjectURL(selected);window.open(url,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(url),60000);}
  else { const text=file.content || file.parseNote || 'This file was indexed by name only. Select it again to open the original file.'; alert(`${file.name}\n\n${text.slice(0,1200)}`); }
});
async function updateFileCount() { const all=await dbAll('documents'); $('indexedCount').textContent=`${all.length} file(s) indexed`; $('storageSize').textContent=formatBytes(all.reduce((n,f)=>n+(f.content?.length||0)*2,0)); }
$('clearFileIndex').addEventListener('click', async()=>{ await dbClear('documents'); selectedFiles.clear(); renderFileResults(''); updateFileCount(); toast('Document index cleared. Original files were not changed.'); });

async function loadScript(url, globalName) {
  if (window[globalName]) return window[globalName];
  await new Promise((resolve,reject)=>{ const s=document.createElement('script');s.crossOrigin='anonymous';s.src=url;s.onload=resolve;s.onerror=()=>reject(new Error('Could not load QR helper. Connect once, then try again.'));document.head.appendChild(s); });
  if (!window[globalName]) throw new Error('QR helper did not initialise.'); return window[globalName];
}
async function decodeBarcode(canvas, detector) {
  if (detector) {
    try {
      const [hit] = await detector.detect(canvas);
      if (hit?.rawValue) return hit.rawValue;
    } catch (error) { console.debug('Native scanner unavailable', error); }
  }
  const ZXing = await loadScript('./vendor/zxing/index.min.js', 'ZXing');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const rgba = ctx.getImageData(0,0,canvas.width,canvas.height).data;
  const gray = new Uint8ClampedArray(canvas.width * canvas.height);
  for (let i=0; i<gray.length; i++) gray[i] = (rgba[i*4] + 2*rgba[i*4+1] + rgba[i*4+2]) >> 2;
  const source = new ZXing.RGBLuminanceSource(gray, canvas.width, canvas.height);
  const bitmap = new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(source));
  try { return new ZXing.MultiFormatReader().decode(bitmap).getText(); }
  catch { return ''; }
}
function nativeBarcodeDetector() {
  try { return 'BarcodeDetector' in window ? new BarcodeDetector() : null; }
  catch { return null; }
}
async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) { toast('Camera scanning needs HTTPS and a supported browser.'); return; }
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    const video=$('qrVideo');video.srcObject=cameraStream;await video.play();$('cameraBox').classList.add('scanning');$('startCameraBtn').disabled=true;$('stopCameraBtn').disabled=false;
    const detector = nativeBarcodeDetector();
    await loadScript('./vendor/zxing/index.min.js', 'ZXing');
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true}); const run=async()=>{
      if (!cameraStream) return;
      if (video.readyState>=2) {
        canvas.width=Math.min(video.videoWidth,640);canvas.height=Math.round(canvas.width*video.videoHeight/video.videoWidth);ctx.drawImage(video,0,0,canvas.width,canvas.height);
        try {
          const value = await decodeBarcode(canvas, detector);
          if (!cameraStream) return;
          if(value){handleQrResult(value);stopCamera();return;}
        } catch(e) { console.debug('QR frame scan error',e); }
      }
      scanLoop=requestAnimationFrame(run);
    }; run();
  } catch(err) { toast(err.name==='NotAllowedError'?'Camera permission was denied. You can still scan an image.':`Camera could not start: ${err.message}`); stopCamera(); }
}
function stopCamera() { if(scanLoop)cancelAnimationFrame(scanLoop);scanLoop=0;if(cameraStream){cameraStream.getTracks().forEach(t=>t.stop());cameraStream=null;}const video=$('qrVideo');if(video)video.srcObject=null;$('cameraBox').classList.remove('scanning');$('startCameraBtn').disabled=false;$('stopCameraBtn').disabled=true; }
$('startCameraBtn').addEventListener('click',startCamera); $('stopCameraBtn').addEventListener('click',stopCamera);
async function scanImageFile(file) {
  if (!file) return;
  try {
    const bitmap = await createImageBitmap(file);
    try {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1600 / Math.max(bitmap.width,bitmap.height));
      canvas.width = Math.max(1,Math.round(bitmap.width*scale));
      canvas.height = Math.max(1,Math.round(bitmap.height*scale));
      canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
      const value = await decodeBarcode(canvas,nativeBarcodeDetector());
      if (value) handleQrResult(value);
      else toast('No supported code found in that image.');
    } finally { bitmap.close(); }
  }catch(err){toast(err.message||'Could not read this QR image.');}
}
$('qrImageInput').addEventListener('change',e=>scanImageFile(e.target.files?.[0]));
const historyPreference = $('saveScanHistory');
historyPreference.checked = localStorage.getItem('novi-save-scan-history') !== 'off';
historyPreference.addEventListener('change', () => {
  localStorage.setItem('novi-save-scan-history',historyPreference.checked ? 'on' : 'off');
});
function safeScanUrl(value) {
  try {
    const url = new URL(value);
    if (['https:','http:'].includes(url.protocol) && !url.username && !url.password) return url;
  } catch {}
  return null;
}
function handleQrResult(value) {
  selectedQrResult = value;
  $('qrResult').classList.remove('hidden');
  $('qrResultText').textContent = value;
  const url = safeScanUrl(value);
  $('openQrLink').classList.toggle('hidden',!url);
  $('qrSafetyText').textContent = url ? 'Destination: ' + url.hostname + ' · Review the address above.' : 'This content can be copied as text.';
  if (historyPreference.checked) dbPut('qrHistory',{value,scannedAt:Date.now()}).then(renderQrHistory);
  toast('Code detected. Review the content.');
}
$('openQrLink').addEventListener('click', () => {
  const url = safeScanUrl(selectedQrResult);
  if (url) window.open(url.href,'_blank','noopener,noreferrer');
});
$('copyQrText').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(selectedQrResult);toast('Copied.');}catch{toast('Clipboard access is unavailable.');}});
document.querySelectorAll('[data-qr-tab]').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('[data-qr-tab]').forEach(b=>b.classList.toggle('active',b===btn));document.querySelectorAll('.qr-pane').forEach(p=>p.classList.toggle('active',p.id===`qr${btn.dataset.qrTab[0].toUpperCase()}${btn.dataset.qrTab.slice(1)}Pane`));}));
async function renderQrHistory(){const items=(await dbAll('qrHistory')).sort((a,b)=>b.scannedAt-a.scannedAt);$('qrHistoryList').innerHTML=items.length?items.map(x=>`<div class="file-result"><span class="file-type">QR</span><span class="file-result-main"><b>${escapeHtml(x.value.slice(0,90))}</b><small>${new Date(x.scannedAt).toLocaleString()}</small></span></div>`).join(''):'<div class="empty-state"><span>◷</span><b>No scans yet</b><p>Scanned content is saved on this device only.</p></div>';}
async function makeQr() {
  const text=$('qrText').value.trim();if(!text){toast('Enter text or a website address first.');return;}
  try { await loadScript('./vendor/qrcodejs/qrcode.min.js','QRCode');$('qrOutput').innerHTML='';new QRCode($('qrOutput'),{text,width:210,height:210,colorDark:'#142b25',colorLight:'#f7f3e9',correctLevel:QRCode.CorrectLevel.M});$('downloadQrBtn').disabled=false; }
  catch(err){toast(err.message);}
}
$('generateQrBtn').addEventListener('click',makeQr);
$('downloadQrBtn').addEventListener('click',()=>{const img=$('qrOutput').querySelector('img')||$('qrOutput').querySelector('canvas');if(!img)return;const a=document.createElement('a');a.href=img.tagName==='CANVAS'?img.toDataURL('image/png'):img.src;a.download='novi-qr.png';a.click();});

// Small tools
const tools=['calc','convert','translate','notes','timer','qrmake','mileage'];
document.querySelectorAll('[data-tool]').forEach(btn=>btn.addEventListener('click',()=>openTool(btn.dataset.tool)));
function openTool(name){tools.forEach(t=>{const panel=$(`${t}Panel`);if(panel)panel.classList.toggle('hidden',t!==name);});activeTool=name;if(name==='qrmake')go('qr');}
document.querySelectorAll('[data-close-tool]').forEach(btn=>btn.addEventListener('click',()=>{tools.forEach(t=>{const p=$(`${t}Panel`);if(p)p.classList.add('hidden');});activeTool='';}));
const calcKeys=['7','8','9','÷','4','5','6','×','1','2','3','−','0','.','AC','+','='];let calcExpr='0';
function renderCalc(){ $('calcDisplay').value=calcExpr; }
$('calcKeys').innerHTML=calcKeys.map(k=>`<button class="${['÷','×','−','+','='].includes(k)?'operator':''}" data-calc="${k}">${k}</button>`).join('');
$('calcKeys').addEventListener('click',e=>{const b=e.target.closest('[data-calc]');if(!b)return;const k=b.dataset.calc;if(k==='AC')calcExpr='0';else if(k==='='){try{const expression=calcExpr.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');if(!/^[0-9+\-*/(). ]+$/.test(expression))throw Error();const result=Function(`"use strict";return (${expression})`)();calcExpr=Number.isFinite(result)?String(Number(result.toFixed(8))):'Error';}catch{calcExpr='Error';}}else calcExpr=calcExpr==='0'||calcExpr==='Error'?k:calcExpr+k;renderCalc();});
$('convertValue').addEventListener('input',updateConvert);$('convertType').addEventListener('change',updateConvert);function updateConvert(){const v=Number($('convertValue').value)||0,t=$('convertType').value;const f={'km-mi':v=>v*.621371,'mi-km':v=>v/0.621371,'kg-lb':v=>v*2.20462,'lb-kg':v=>v/2.20462,'cm-ft':v=>v/30.48,'c-f':v=>v*9/5+32}[t];const symbols={'km-mi':'mi','mi-km':'km','kg-lb':'lb','lb-kg':'kg','cm-ft':'ft','c-f':'°F'};$('convertResult').textContent=`${v} ${t.split('-')[0]} = ${f(v).toFixed(3)} ${symbols[t]}`;}updateConvert();
const phrasebook={hi:'नमस्ते','good morning':'सुप्रभात','thank you':'धन्यवाद','please':'कृपया','how are you':'आप कैसे हैं?','i need help':'मुझे मदद चाहिए','where is the station':'स्टेशन कहाँ है?','see you later':'फिर मिलते हैं','नमस्ते':'Hello','धन्यवाद':'Thank you','कृपया':'Please','आप कैसे हैं?':'How are you?','मुझे मदद चाहिए':'I need help'};
function doTranslate(direction){const text=$('translateInput').value.trim();const key=text.toLowerCase();const exact=phrasebook[key]||phrasebook[text];$('translateOutput').textContent=exact||'That phrase is not in the built-in offline phrasebook. Install the local AI model to ask for a translation, or add this phrase to your personal phrasebook.';}
$('toHindiBtn').addEventListener('click',()=>doTranslate('hi'));$('toEnglishBtn').addEventListener('click',()=>doTranslate('en'));
$('saveQuickNote').addEventListener('click',async()=>{const text=$('quickNote').value.trim();if(!text)return toast('Write a note first.');await storeRequest('notes','add',{text,createdAt:Date.now()});$('quickNote').value='';$('quickNoteStatus').textContent='Saved on this device.';toast('Note saved locally.');});
let timerInterval=null,timerRemaining=300;$('timerMinutes').addEventListener('change',()=>{timerRemaining=Math.max(1,Number($('timerMinutes').value))*60;renderTimer();});function renderTimer(){$('timerDisplay').textContent=`${String(Math.floor(timerRemaining/60)).padStart(2,'0')}:${String(timerRemaining%60).padStart(2,'0')}`;}
$('startTimerBtn').addEventListener('click',()=>{clearInterval(timerInterval);timerInterval=setInterval(()=>{timerRemaining--;renderTimer();if(timerRemaining<=0){clearInterval(timerInterval);speak('Your timer is complete.');}},1000);});$('stopTimerBtn').addEventListener('click',()=>{clearInterval(timerInterval);timerRemaining=Math.max(1,Number($('timerMinutes').value))*60;renderTimer();});

// Weather is manually requested, cached locally, and never uses GPS or background polling.
async function updateWeather(location) {
  const [city,lat,lon] = Array.isArray(location) ? location : $('citySelect').value.split(',');

  const cache=JSON.parse(localStorage.getItem('novi-weather')||'{}');
  if(!navigator.onLine){if(cache.temperature!==undefined)showWeather(cache,true);else toast('Weather needs a one-time internet refresh.');return;}
  $('weatherLine').textContent='Updating…';
  try {
    const url=`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code&timezone=Asia%2FKolkata`;
    const res=await fetch(url,{cache:'no-store'});if(!res.ok)throw new Error('Weather unavailable');const data=await res.json();
    const reading={city,temperature:data.current.temperature_2m,feels:data.current.apparent_temperature,code:data.current.weather_code,updatedAt:Date.now()};localStorage.setItem('novi-weather',JSON.stringify(reading));showWeather(reading,false);
  }catch(err){if(cache.temperature!==undefined)showWeather(cache,true);else{$('weatherTemp').textContent='Weather unavailable';$('weatherLine').textContent='Try again when online';}}
}
function showWeather(w,stale){const t=Math.round(w.temperature);const icon=t<16?'❄':t>31?'☀':'☁';$('weatherIcon').textContent=icon;$('weatherTemp').textContent=`${t}°C · ${w.city}`;$('weatherLine').textContent=`Feels ${Math.round(w.feels)}° · ${stale?'last saved reading':'updated just now'}`;$('mascotRoom').classList.toggle('weather-cold',t<18);$('mascotRoom').classList.toggle('weather-warm',t>31);window.dispatchEvent(new CustomEvent('novi:weather',{detail:{mode:t<18?'cold':t>31?'hot':'mild',temperature:t}}));}
$('weatherRefresh').addEventListener('click',updateWeather);$('weatherSettingsBtn').addEventListener('click',updateWeather);$('citySelect').addEventListener('change',()=>{localStorage.setItem('novi-city',$('citySelect').value);});
$('weatherLocationBtn').addEventListener('click', () => {
  if (!navigator.geolocation || !navigator.onLine) return toast('Location weather needs a connection and browser support.');
  navigator.geolocation.getCurrentPosition(
    ({coords}) => updateWeather(['Near you',coords.latitude.toFixed(2),coords.longitude.toFixed(2)]),
    () => toast('Location unavailable. You can still choose a city.'),
    { timeout:10000,maximumAge:300000 }
  );
});
const savedCity=localStorage.getItem('novi-city');if(savedCity&&[...$('citySelect').options].some(o=>o.value===savedCity))$('citySelect').value=savedCity;
let cachedWeather={}; try { cachedWeather=JSON.parse(localStorage.getItem('novi-weather')||'{}')||{}; } catch (_) {}if(cachedWeather.temperature!==undefined)showWeather(cachedWeather,!navigator.onLine);

$('shareNovi').addEventListener('click', async () => {
  const title = 'Novi 2.0 · Little World';
  const url = new URL('./', location.href).href;
  const status = $('shareNoviStatus');
  status.hidden = true;
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text: title, url });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(`${title}\n${url}`);
    status.textContent = 'Novi’s name and link copied.';
  } catch {
    status.textContent = url;
  }
  status.hidden = false;
});
$('exportDataBtn').addEventListener('click',async()=>{const payload={documents:await dbAll('documents'),notes:await dbAll('notes'),qrHistory:await dbAll('qrHistory'),chat:await dbAll('chat'),planner:planner.read(),exportedAt:new Date().toISOString()};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='novi-local-backup.json';a.click();URL.revokeObjectURL(url);});
$('clearAllDataBtn').addEventListener('click',async()=>{if(!confirm('Erase Novi’s local documents index, notes and QR history from this browser? This also erases Novi’s chat, tasks and reminders. Original files on your phone will not be deleted.'))return;for(const name of ['documents','notes','qrHistory','chat'])await dbClear(name);planner.clear();selectedFiles.clear();$('fileSearch').value='';renderFileResults('');renderQrHistory();toast('Novi local data erased.');});

async function startup() {
  updateConnection();
  try { await openDB(); await updateFileCount(); await renderFileResults(''); await renderQrHistory(); } catch(err) { toast('Local storage is unavailable in this browser.'); }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(err=>console.warn('PWA worker registration failed',err));
  if (localStorage.getItem(MODEL_CACHED_KEY) === 'true') { setModelStatus(false, 'Model files were previously downloaded to this phone. Tap Load saved AI to restore them; this works offline as long as browser storage has not been cleared.'); if(localStorage.getItem('novi-auto-load-ai') !== 'off') void installLocalModel(); }
  const hash=location.hash.replace('#',''); if (['chat','files','qr','tools','more'].includes(hash)) go(hash);
  // Browsers may block speech before a gesture; the Test voice setting remains available.
  setTimeout(()=>{try{speak('Hi! I’m Novi.');}catch{}},900);
}
startup();

setupMileage();
dbAll('chat').then(history => {
  for (const entry of history.filter(item => ['user','assistant'].includes(item.role) && typeof item.text === 'string').slice(-80)) {
    addMessage(entry.role, entry.text, { save:false });
    if (entry.role === 'assistant') lastAssistantText = entry.text;
  }
}).catch(error => console.warn('Chat history could not be loaded',error));
