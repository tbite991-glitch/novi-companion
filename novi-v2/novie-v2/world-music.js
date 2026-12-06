export function createWorldMusic() {
  const player = document.getElementById('worldAudio');
  const button = document.getElementById('ambientToggle');
  const controls = document.getElementById('worldMusic');
  const mute = document.getElementById('worldMute');
  const volume = document.getElementById('worldVolume');
  const background = document.getElementById('worldBackgroundMusic');
  let track;
  let enabled = localStorage.getItem('novi-rest-music') === 'on';
  const storedVolume = localStorage.getItem('novi-music-volume');
  player.volume = storedVolume !== null ? Math.max(0, Math.min(1, Number(storedVolume) || 0)) : .45;
  player.muted = localStorage.getItem('novi-music-muted') === 'yes';
  volume.value = player.volume;
  mute.checked = player.muted;
  background.checked = localStorage.getItem('novi-music-background') === 'yes';

  function label() {
    button.textContent = player.paused ? 'Play music' : 'Pause music';
    button.setAttribute('aria-pressed', String(!player.paused));
  }
  function refresh() {
    const atHome = document.getElementById('homePage').classList.contains('active');
    if (enabled && track && !document.hidden && (atHome || background.checked)) {
      player.play().catch(label);
    } else player.pause();
    label();
  }
  function select(action) {
    const next = action === 'dance' ? 'dance' : ['sit','relax','sleep'].includes(action) ? 'relax' : null;
    controls.hidden = !next;
    if (track !== next) {
      player.pause();
      track = next;
      if (track) player.src = './assets/audio/' + track + '.ogg';
    }
    refresh();
  }
  for(const event of ['pause','play','error']) player.addEventListener(event,label);
  button.addEventListener('click', () => {
    enabled = player.paused;
    localStorage.setItem('novi-rest-music',enabled ? 'on' : 'off');
    refresh();
  });
  mute.addEventListener('change', () => {
    player.muted = mute.checked;
    localStorage.setItem('novi-music-muted',mute.checked ? 'yes' : 'no');
  });
  volume.addEventListener('input', () => {
    player.volume = Number(volume.value);
    localStorage.setItem('novi-music-volume',volume.value);
  });
  background.addEventListener('change', () => {
    localStorage.setItem('novi-music-background',background.checked ? 'yes' : 'no');
    refresh();
  });
  return { select, refresh, pause: () => player.pause() };
}
