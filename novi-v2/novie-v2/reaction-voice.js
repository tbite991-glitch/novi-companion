const PACK = 'novi-reaction-voice-v1';
const PHRASES = { hello:'Hi!', laugh:'Ha ha! That tickles!', sleepy:'A little more sleep.' };
const url = name => new URL('./assets/voice/' + name + '.ogg', location.href).href;

export function createReactionVoice(speak) {
  const picker = document.getElementById('reactionVoice');
  const download = document.getElementById('downloadReactionVoice');
  const remove = document.getElementById('removeReactionVoice');
  const status = document.getElementById('reactionVoiceStatus');
  const player = new Audio();
  const clips = new Map();
  let playbackUrl;
  let version = 0;
  let busy = false;
  const mouth = text => window.dispatchEvent(new CustomEvent('novi:speech',{ detail:text ? {text} : null }));
  function stop() {
    version++;
    player.pause();
    if (playbackUrl) URL.revokeObjectURL(playbackUrl);
    playbackUrl = undefined;
    mouth();
  }
  player.addEventListener('ended',stop);
  function update(message) {
    const installed = clips.size === Object.keys(PHRASES).length;
    picker.options[1].disabled = !installed;
    if (!installed) picker.value = 'device';
    download.disabled = installed || busy || !('caches' in window);
    remove.disabled = !installed || busy;
    status.textContent = message || (installed ? 'Reaction clips are available offline.' : 'Optional short reactions · about 20 KB. Chat uses device speech.');
  }
  async function loadSaved() {
    if (!('caches' in window)) return;
    if (!await caches.has(PACK)) return;
    const cache = await caches.open(PACK);
    for (const name of Object.keys(PHRASES)) {
      const response = await cache.match(url(name));
      if (response?.ok) clips.set(name,await response.blob());
    }
    if (clips.size === 3 && localStorage.getItem('novi-reaction-voice') === 'pack') picker.value = 'pack';
    update();
  }
  async function play(name,text = PHRASES[name]) {
    stop();
    if (document.getElementById('muteVoice').checked || document.hidden) return;
    const clip = picker.value === 'pack' && clips.get(name);
    if (!clip) { speak(text); return; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    const current = version;
    playbackUrl = URL.createObjectURL(clip);
    player.src = playbackUrl;
    try { await player.play(); if (current === version) mouth(PHRASES[name]); }
    catch { if (current === version) { stop(); speak(text); } }
  }
  picker.addEventListener('change', () => localStorage.setItem('novi-reaction-voice',picker.value));
  download.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    update('Downloading short reactions…');
    let message = '';
    try {
      const requests = await Promise.all(Object.keys(PHRASES).map(async name => {
        const response = await fetch(url(name));
        if (!response.ok || !response.headers.get('content-type')?.includes('audio/')) throw Error('Voice clip could not be downloaded.');
        return [name, response];
      }));
      const cache = await caches.open(PACK);
      for (const [name,response] of requests) await cache.put(url(name),response);
      await loadSaved();
      picker.value = 'pack';
      localStorage.setItem('novi-reaction-voice','pack');
    } catch { message = 'Download interrupted. Tap Download reactions to retry.'; }
    finally { busy = false; update(message); }
  });
  remove.addEventListener('click', async () => {
    stop();
    try {
      await caches.delete(PACK);
      clips.clear();
      picker.value = 'device';
      localStorage.setItem('novi-reaction-voice','device');
      update('Reaction clips removed.');
    } catch { update('Could not remove the clips. Try again.'); }
  });
  document.getElementById('previewReactionVoice').addEventListener('click', () => play('hello'));
  document.getElementById('muteVoice').addEventListener('change', () => { if (document.getElementById('muteVoice').checked) stop(); });
  document.addEventListener('visibilitychange', () => { if(document.hidden) stop(); });
  update();
  loadSaved().catch(() => update('Saved voice clips could not be loaded.'));
  return { play, stop };
}
