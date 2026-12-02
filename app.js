const $ = (id) => document.getElementById(id);
const screens = [...document.querySelectorAll(".screen")];
const navItems = [...document.querySelectorAll(".nav-item")];
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
function go(name){
 screens.forEach(s=>s.classList.toggle("active",s.id===name));
 navItems.forEach(n=>n.classList.toggle("active",n.dataset.go===name));
 if(typeof syncMascotPage==="function")syncMascotPage(name);
 const resetScroll=()=>{
   window.scrollTo(0,0);
   document.documentElement.scrollTop=0;
   document.body.scrollTop=0;
   const shell=document.querySelector(".app-shell");
   if(shell)shell.scrollTop=0;
   const active=document.getElementById(name);
   if(active) active.scrollTop=0;
 };
 resetScroll();
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
   resetScroll();
   if(name==="settings") document.getElementById("settings").scrollIntoView({block:"start",behavior:"instant"});
 }));
 if(name==="settings")setTimeout(()=>{
   resetScroll();
   document.getElementById("settings").scrollIntoView({block:"start",behavior:"instant"});
 },120);
}
document.querySelectorAll("[data-go]").forEach(el=>el.addEventListener("click",()=>go(el.dataset.go)));
$("settingsBtn").addEventListener("click",()=>go("settings"));

// Novi mascot interactions: visible expressions, non-verbal sounds, actions and idle sleep.
const mascot=$("noviMascot");
const mascotWrap=document.querySelector(".mascot-wrap");
let mascotTaps=0, mascotTapReset=null, mascotIdleTimer=null, actionTimer=null, angryTimer=null;
let currentMood="happy";
let workProfessionIndex=-1;
const workProfessions=[
 {key:"doctor",name:"Doctor"},
 {key:"engineer",name:"Engineer"},
 {key:"chef",name:"Chef"},
 {key:"artist",name:"Artist"}
];
const mascotHomeParent=mascotWrap.parentElement;
function syncMascotPage(name){
 if(name==="chat"){
   const heading=document.querySelector("#chat .page-heading");
   heading.insertAdjacentElement("afterend",mascotWrap);
   mascotWrap.classList.remove("viewport-roaming");
   mascotWrap.style.cssText="";
   dragX=null;dragY=null;
 }else if(name==="home"){
   mascotHomeParent.insertBefore(mascotWrap,mascotHomeParent.querySelector("#welcomeCard"));
   mascotWrap.classList.remove("viewport-roaming");
   mascotWrap.style.cssText="";
   dragX=null;dragY=null;
 }else{
   mascotWrap.classList.remove("viewport-roaming");
   mascotWrap.style.cssText="";
   dragX=null;dragY=null;
   mascotWrap.hidden=true;
   return;
 }
 mascotWrap.hidden=false;
}
function setMascotMood(mood,message,withSound=false){
  mascotWrap.classList.remove("expression-happy","expression-sad","expression-angry","expression-sleepy","expression-excited","expression-focused","expression-playful","expression-surprised");
  mascotWrap.classList.add("expression-"+mood);
  currentMood=mood;
  clearTimeout(angryTimer);
  if(mood==="angry"){
    angryTimer=setTimeout(()=>{
      if(currentMood==="angry")setMascotMood("happy","I'm calm again. What's next?",false);
    },5000);
  }
  if(message) $("welcomeText").textContent=message;
  mascot.setAttribute("aria-label",`Novi looks ${mood}. Tap to interact.`);
  if(withSound) playNoviSound(mood);
}

// Soft, rounded mascot tones and a gentle plucked melody (Web Audio; no external files).
let noviAudioContext=null;
function playNoviSound(kind){
  try{
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    if(!AudioContext)return;
    noviAudioContext=noviAudioContext||new AudioContext();
    const ctx=noviAudioContext;
    if(ctx.state==="suspended")ctx.resume();
    const now=ctx.currentTime;

    // A mellow bell-like note: sine fundamentals, a quiet triangle overtone,
    // rounded attack and long fade. Deliberately avoids buzzy/sawtooth tones.
    const note=(start,freq,duration=.42,volume=.035)=>{
      const fundamental=ctx.createOscillator();
      const overtone=ctx.createOscillator();
      const tone=ctx.createGain();
      const overtoneGain=ctx.createGain();
      const envelope=ctx.createGain();
      const lowpass=ctx.createBiquadFilter();
      fundamental.type="sine";
      overtone.type="sine";
      fundamental.frequency.setValueAtTime(freq,start);
      overtone.frequency.setValueAtTime(freq*2,start);
      tone.gain.value=1;
      overtoneGain.gain.value=.12;
      lowpass.type="lowpass";
      lowpass.frequency.value=2600;
      envelope.gain.setValueAtTime(.0001,start);
      envelope.gain.exponentialRampToValueAtTime(volume,start+.025);
      envelope.gain.setTargetAtTime(.0001,start+duration*.28,duration*.34);
      fundamental.connect(tone);
      overtone.connect(overtoneGain);
      overtoneGain.connect(tone);
      tone.connect(lowpass);
      lowpass.connect(envelope);
      envelope.connect(ctx.destination);
      fundamental.start(start);overtone.start(start);
      fundamental.stop(start+duration+.12);overtone.stop(start+duration+.12);
    };
    const pluck=(start,freq,duration=.46,volume=.045)=>{
      const fundamental=ctx.createOscillator();
      const harmonic=ctx.createOscillator();
      const body=ctx.createGain();
      const harmonicGain=ctx.createGain();
      const filter=ctx.createBiquadFilter();
      const envelope=ctx.createGain();
      fundamental.type="triangle";harmonic.type="sine";
      fundamental.frequency.setValueAtTime(freq,start);
      harmonic.frequency.setValueAtTime(freq*2.01,start);
      harmonicGain.gain.value=.18;
      filter.type="lowpass";
      filter.frequency.setValueAtTime(1800,start);
      filter.frequency.exponentialRampToValueAtTime(650,start+duration);
      envelope.gain.setValueAtTime(.0001,start);
      envelope.gain.exponentialRampToValueAtTime(volume,start+.012);
      envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
      fundamental.connect(body);harmonic.connect(harmonicGain);
      harmonicGain.connect(body);body.connect(filter);
      filter.connect(envelope);envelope.connect(ctx.destination);
      fundamental.start(start);harmonic.start(start);
      fundamental.stop(start+duration+.03);harmonic.stop(start+duration+.03);
    };

    if(kind==="tap"){
      // Gentle baby-like "oo" coo: soft sine glide with a warm filtered overtone.
      const osc=ctx.createOscillator(), warmth=ctx.createOscillator();
      const mix=ctx.createGain(), warmGain=ctx.createGain(), filter=ctx.createBiquadFilter(), env=ctx.createGain();
      osc.type="sine";warmth.type="sine";
      osc.frequency.setValueAtTime(620,now);
      osc.frequency.exponentialRampToValueAtTime(480,now+.24);
      osc.frequency.exponentialRampToValueAtTime(560,now+.48);
      warmth.frequency.setValueAtTime(1240,now);
      warmth.frequency.exponentialRampToValueAtTime(960,now+.24);
      warmth.frequency.exponentialRampToValueAtTime(1120,now+.48);
      warmGain.gain.value=.10;filter.type="lowpass";filter.frequency.value=1500;
      env.gain.setValueAtTime(.0001,now);
      env.gain.exponentialRampToValueAtTime(.018,now+.07);
      env.gain.setTargetAtTime(.0001,now+.20,.13);
      osc.connect(mix);warmth.connect(warmGain);warmGain.connect(mix);
      mix.connect(filter);filter.connect(env);env.connect(ctx.destination);
      osc.start(now);warmth.start(now);osc.stop(now+.72);warmth.stop(now+.72);
      return;
    }
    if(kind==="dance"){
      // Warm, gentle guitar-like arpeggio; 25 notes span 10 seconds.
      const notes=[196,247,294,247,220,262,330,262,196,247,294,370,330,294,247,196,220,262,330,294,247,220,196,247,294];
      notes.forEach((freq,i)=>{
        const t=now+i*.4;
        pluck(t,freq,.38,.038);
        if(i%4===0)pluck(t,freq/2,.48,.022);
        if(i%2===1)pluck(t+.16,freq*1.5,.22,.014);
      });
    }else if(kind==="sleepy"||kind==="sleep"){
      note(now,523,.55,.022);note(now+.18,392,.72,.018);
    }else if(kind==="angry"){
      note(now,330,.18,.018);note(now+.13,294,.22,.016);
    }else if(kind==="focused"||kind==="work"){
      note(now,440,.32,.02);
    }else if(kind==="hop"){
      note(now,523,.2,.022);note(now+.12,659,.26,.02);
    }else if(kind==="surprised"){
      note(now,587,.2,.02);note(now+.12,784,.32,.018);
    }else if(kind==="play"||kind==="playful"||kind==="excited"){
      note(now,587,.28,.022);note(now+.14,740,.34,.02);note(now+.3,659,.3,.018);
    }else{
      // Happy/tap: a tiny two-note, soft chime.
      note(now,523,.3,.022);note(now+.16,659,.34,.02);
    }
  }catch(e){/* Audio is optional; animations remain available without Web Audio. */}
}
function resetMascotIdle(){
  clearTimeout(mascotIdleTimer);
  mascotIdleTimer=setTimeout(()=>{
    mascotTaps=0;
    if(actionTimer) return resetMascotIdle();
    setMascotMood("sleepy","Novi has dozed off. Tap to wake me.",true);
  },30000);
}
function runMascotAction(action){
  const messages={dance:"Let's dance! Tap Novi to stop.",hop:"Boing! Up we go!",play:"Workout time! Novi is lifting dumbbells.",sleep:"Novi is taking a tiny nap."};
  if(action==="work"){
    workProfessionIndex=(workProfessionIndex+1)%workProfessions.length;
    const profession=workProfessions[workProfessionIndex];
    mascotWrap.dataset.profession=profession.key;
    messages.work=`Novi the ${profession.name} is ready for work!`;
  }
  const mood={dance:"excited",work:"focused",hop:"happy",play:"focused",sleep:"sleepy"}[action]||"happy";
  setMascotMood(mood,messages[action],false);
  playNoviSound(action);
  mascotWrap.classList.remove("action-dance","action-hop","action-play","action-sleep","action-work");
  mascotWrap.style.cssText="";
  void mascotWrap.offsetWidth;mascotWrap.classList.add("action-"+action);
  if(action==="hop"){
    mascotWrap.style.position="fixed";
    mascotWrap.style.left="50%";
    mascotWrap.style.bottom="0";
    mascotWrap.style.top="auto";
    mascotWrap.style.margin="0";
    mascotWrap.style.zIndex="1000";
  }
  clearTimeout(actionTimer);
  actionTimer=setTimeout(()=>{
    mascotWrap.classList.remove("action-"+action);
    if(action==="hop") mascotWrap.style.cssText="";
    actionTimer=null;
    if(action==="sleep") setMascotMood("happy","I'm awake! What shall we do next?",true);
    else if(currentMood!=="sleepy") setMascotMood("happy","I'm ready for our next adventure!");
    resetMascotIdle();
  },action==="dance"?10000:(action==="hop"?1900:6500));
  resetMascotIdle();
}
mascot.addEventListener("keydown",event=>{
  if(event.key==="Enter"||event.key===" "){event.preventDefault();mascot.click();}
});
mascot.addEventListener("click",()=>{
  if(mascotWrap.dataset.dragged==="true"){mascotWrap.dataset.dragged="false";return;}
  if(mascotWrap.classList.contains("action-dance")){clearTimeout(actionTimer);actionTimer=null;mascotWrap.classList.remove("action-dance");setMascotMood("happy","Dance stopped! What's next?",true);resetMascotIdle();return;}
  clearTimeout(mascotTapReset);mascotTaps++;
  playNoviSound("tap");
  if(currentMood==="sleepy"){
    mascotTaps=1;setMascotMood("happy","Good morning! I'm awake again.",false);
  }else if(mascotTaps>=4){
    setMascotMood("angry","Hehe—too many taps! Give me a little space.",false);mascotTaps=0;
  }else if(mascotTaps===1){setMascotMood("happy","That feels nice!",false);}
  else if(mascotTaps===2){setMascotMood("happy","Hehe! Again?");}
  else{setMascotMood("playful","You're making me giggle!",false);}
  mascotTapReset=setTimeout(()=>{mascotTaps=0;},5000);
  resetMascotIdle();
});
document.querySelectorAll("[data-novi-action]").forEach(button=>button.addEventListener("click",()=>runMascotAction(button.dataset.noviAction)));

// Drag Novi around the full app viewport while the Home screen is active.
let dragState=null,dragX=null,dragY=null;
function clampMascotPosition(x,y){const minY=64,bottomLimit=window.innerHeight-78;return{x:Math.max(4,Math.min(window.innerWidth-mascotWrap.offsetWidth-4,x)),y:Math.max(minY,Math.min(bottomLimit-mascotWrap.offsetHeight,y))};}
function applyMascotPosition(x,y){const q=clampMascotPosition(x,y);dragX=q.x;dragY=q.y;mascotWrap.classList.add("viewport-roaming");mascotWrap.style.position="fixed";mascotWrap.style.left=dragX+"px";mascotWrap.style.top=dragY+"px";mascotWrap.style.margin="0";mascotWrap.style.zIndex="6";}
mascotWrap.addEventListener("pointerdown",event=>{if(event.target.closest("[data-novi-action]"))return;if(event.pointerType==="mouse"&&event.button!==0)return;const r=mascotWrap.getBoundingClientRect();dragX=r.left;dragY=r.top;
dragState={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,baseX:r.left,baseY:r.top,moved:false};try{mascotWrap.setPointerCapture(event.pointerId);}catch(error){}event.preventDefault();});
mascotWrap.addEventListener("pointermove",event=>{if(!dragState||dragState.pointerId!==event.pointerId)return;const dx=event.clientX-dragState.startX,dy=event.clientY-dragState.startY;if(Math.abs(dx)+Math.abs(dy)>4){dragState.moved=true;mascotWrap.classList.add("is-dragging");mascotWrap.dataset.dragged="true";}if(dragState.moved)applyMascotPosition(dragState.baseX+dx,dragState.baseY+dy);});
function finishMascotDrag(event){if(!dragState||dragState.pointerId!==event.pointerId)return;const moved=dragState.moved;dragState=null;mascotWrap.classList.remove("is-dragging");if(moved)setTimeout(()=>mascotWrap.dataset.dragged="false",450);}
mascotWrap.addEventListener("pointerup",finishMascotDrag);mascotWrap.addEventListener("pointercancel",finishMascotDrag);window.addEventListener("resize",()=>{if(dragX!==null)applyMascotPosition(dragX,dragY);});
mascot.addEventListener("keydown",event=>{const step=event.shiftKey?28:12;let x=dragX??mascotWrap.getBoundingClientRect().left,y=dragY??mascotWrap.getBoundingClientRect().top;if(event.key==="ArrowLeft")x-=step;else if(event.key==="ArrowRight")x+=step;else if(event.key==="ArrowUp")y-=step;else if(event.key==="ArrowDown")y+=step;else return;event.preventDefault();applyMascotPosition(x,y);});
syncMascotPage("home");
resetMascotIdle();

const DB_NAME="novi-local-v1";
let db;
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains("tasks"))d.createObjectStore("tasks",{keyPath:"id",autoIncrement:true});if(!d.objectStoreNames.contains("notes"))d.createObjectStore("notes",{keyPath:"id",autoIncrement:true});};req.onsuccess=()=>{db=req.result;resolve(db)};req.onerror=()=>reject(req.error)})}
function store(name,mode="readonly"){return db.transaction(name,mode).objectStore(name)}
function request(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function renderTasks(){const items=await request(store("tasks").getAll());$("taskList").innerHTML="";items.forEach(t=>{const li=document.createElement("li");if(t.done)li.classList.add("done");const cb=document.createElement("input");cb.type="checkbox";cb.checked=t.done;cb.addEventListener("change",async()=>{t.done=cb.checked;await request(store("tasks","readwrite").put(t));renderTasks()});const span=document.createElement("span");span.textContent=t.text;const del=document.createElement("button");del.textContent="✕";del.setAttribute("aria-label","Delete task");del.onclick=async()=>{await request(store("tasks","readwrite").delete(t.id));renderTasks()};li.append(cb,span,del);$("taskList").append(li)})}
async function renderNotes(){const items=await request(store("notes").getAll());$("noteList").innerHTML="";items.reverse().forEach(n=>{const div=document.createElement("div");div.className="note-item";div.textContent=n.text;$("noteList").append(div)})}
$("taskForm").addEventListener("submit",async e=>{e.preventDefault();const text=$("taskInput").value.trim();if(!text)return;await request(store("tasks","readwrite").add({text,done:false,created:Date.now()}));$("taskInput").value="";renderTasks()});
$("saveNoteBtn").addEventListener("click",async()=>{const text=$("noteInput").value.trim();if(!text)return;await request(store("notes","readwrite").add({text,created:Date.now()}));$("noteInput").value="";renderNotes()});

const guides={
 wifi:["Check that Airplane mode is off.","Turn Wi-Fi off, wait 10 seconds, then turn it on.","Check whether another device can connect to the same network.","If only this phone has trouble, restart the phone and router if convenient.","If it still fails, forget and rejoin the network. Make sure you know the Wi-Fi password first."],
 bluetooth:["Turn Bluetooth off and back on.","Keep the accessory close and make sure it has charge.","Open Bluetooth settings and check whether the accessory is already paired.","If needed, forget the accessory and pair it again using its manufacturer's instructions."],
 battery:["Open Settings → Battery → Battery usage.","Look for apps using unusually high battery in the background.","Update or restrict background activity for apps you recognise and rarely use.","Check screen brightness, hotspot, GPS and poor-signal conditions.","If the phone is unusually hot, stop heavy use and let it cool."],
 storage:["Open Settings → Storage to see what is using space.","Review large videos and downloads before deleting anything.","Clear cache only for apps where you understand the effect; avoid clearing app data unless backed up.","Move important photos/files to a place you control before removing local copies."],
 apps:["Restart the affected app, then restart the phone if needed.","Check for an app update in the Play Store.","Check available device storage.","Try clearing the app cache (not app data) from Android settings.","Reinstall only after confirming your account/data is backed up."],
 notifications:["Open Settings → Notifications → App notifications.","Check that notifications are allowed for the affected app.","Check Do Not Disturb, battery restrictions and background data settings.","Open the app itself and check its notification preferences."]
};
document.querySelectorAll("[data-issue]").forEach(b=>b.addEventListener("click",()=>{const key=b.dataset.issue;const panel=$("guidePanel");panel.hidden=false;panel.innerHTML="";const h=document.createElement("h3");h.textContent=b.querySelector("b").textContent;const ol=document.createElement("ol");guides[key].forEach(s=>{const li=document.createElement("li");li.textContent=s;ol.append(li)});const done=document.createElement("p");done.className="muted small";done.textContent="If these steps don't help, note the exact error message and your phone model before trying more advanced fixes.";panel.append(h,ol,done);panel.scrollIntoView({behavior:"smooth",block:"nearest"})}));

// Chat replies are read aloud by default. This uses the phone/browser's built-in TTS.
let speakReplies=true;
let speechVoice=null;
let activeUtterance=null;
function loadSpeechVoice(){
  if(!window.speechSynthesis) return;
  const voices=window.speechSynthesis.getVoices()||[];
  // Prefer a locally installed voice named Ana if the device exposes one.
  // Otherwise choose a natural English feminine voice; the zVoiceAI Ana model
  // is a downloadable MP3 generator, not a browser voice/API we can call here.
  speechVoice=voices.find(v=>/^ana$/i.test(v.name) && /^en/i.test(v.lang))
    || voices.find(v=>/^en-US$/i.test(v.lang) && /female|woman|natural/i.test(v.name))
    || voices.find(v=>/^en/i.test(v.lang) && /female|woman|natural/i.test(v.name))
    || voices.find(v=>/^en-US$/i.test(v.lang))
    || voices.find(v=>/^en-IN$/i.test(v.lang))
    || voices.find(v=>/^en-GB$/i.test(v.lang))
    || voices.find(v=>/^en/i.test(v.lang)) || null;
}
if(window.speechSynthesis){
  loadSpeechVoice();
  window.speechSynthesis.addEventListener?.("voiceschanged",loadSpeechVoice);
  window.speechSynthesis.onvoiceschanged=loadSpeechVoice;
}
function setVoiceStatus(message){const status=$("voiceStatus");if(status)status.textContent=message;}
function cleanTextForSpeech(text){
  return String(text)
    .replace(/https?:\/\/\S+/gi," link ")
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu," ")
    .replace(/[\p{Emoji_Presentation}]/gu," ")
    .replace(/[^\p{L}\p{N}\p{P}\p{Zs}']/gu," ")
    .replace(/\s+/g," ").trim();
}
function speakChatReply(text){
  const synth=window.speechSynthesis;
  if(!synth || typeof SpeechSynthesisUtterance==="undefined"){
    setVoiceStatus("Read aloud isn't supported here. Try Chrome on Android.");return;
  }
  try{
    synth.cancel();
    activeUtterance=new SpeechSynthesisUtterance(cleanTextForSpeech(text));
    activeUtterance.lang=speechVoice?.lang||"en-IN";
    if(speechVoice) activeUtterance.voice=speechVoice;
    activeUtterance.rate=0.94;activeUtterance.pitch=1.18;activeUtterance.volume=0.92;
    activeUtterance.onstart=()=>{
      if(cleanTextForSpeech(text)==="Hi, I am Novi!"){
        startupGreetingDone=true;startupGreetingPending=false;
      }
      setVoiceStatus("Novi is speaking in a softer voice…");
    };
    activeUtterance.onend=()=>{activeUtterance=null;setVoiceStatus("Voice ready. Send another message to hear Novi again.");};
    activeUtterance.onerror=event=>{
      if(cleanTextForSpeech(text)==="Hi, I am Novi!")startupGreetingPending=false;
      activeUtterance=null;
      setVoiceStatus("Voice playback failed ("+(event.error||"unknown error")+"). Check Android Text-to-speech settings.");
    };
    // Give Android Chrome a fresh speech queue after cancel() before speaking.
    const utterance=activeUtterance;
    setTimeout(()=>{if(speakReplies && activeUtterance===utterance){synth.resume();synth.speak(utterance);}},80);
  }catch(error){setVoiceStatus("Couldn't play the reply. Check Android Text-to-speech settings.");}
}
$("ttsBtn").addEventListener("click",()=>{
  speakReplies=!speakReplies;
  $("ttsBtn").textContent=speakReplies?"🔊 Read replies: on":"🔈 Read replies: off";
  $("ttsBtn").setAttribute("aria-pressed",String(speakReplies));
  if(!speakReplies && window.speechSynthesis){window.speechSynthesis.cancel();activeUtterance=null;setVoiceStatus("Read aloud is off.");}
  else setVoiceStatus("Read aloud is on. Novi will speak new chat replies.");
});
function addBubble(text,who){
  const div=document.createElement("div");div.className="bubble "+who;div.textContent=text;
  $("chatLog").append(div);$("chatLog").scrollTop=$("chatLog").scrollHeight;
  if(who==="bot" && speakReplies) speakChatReply(text);
}
function mockReply(message){const m=message.toLowerCase();if(/wifi|wi-fi|bluetooth|battery|storage|notification|crash|freez/.test(m))return "I can help troubleshoot that. Open Phone Helper and choose the closest issue. I'll guide you step by step. This is demo mode, so I don't have live device diagnostics.";if(/hello|hi|hey/.test(m))return "Hey there! 😊 What would you like to work on today?";if(/who are you|what are you/.test(m))return "I'm Novi — your personal companion and guided Android helper. I'm running in offline demo mode right now.";return "Thanks for sharing that. I'm currently running in demo mode, so I can't generate a real GPT answer yet. The chat interface is ready for a future secure AI connection, but no API calls or charges are being made."}
function sendMessage(){const input=$("chatInput"),msg=input.value.trim();if(!msg)return;addBubble(msg,"user");input.value="";setTimeout(()=>addBubble(mockReply(msg),"bot"),350)}
$("sendBtn").addEventListener("click",sendMessage);$("chatInput").addEventListener("keydown",e=>{if(e.key==="Enter")sendMessage()});

let recognition=null;
$("micBtn").addEventListener("click",()=>{const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SpeechRecognition){$("voiceStatus").textContent="Voice input isn't supported in this browser. You can type instead.";return;}if(recognition){recognition.stop();recognition=null;return;}recognition=new SpeechRecognition();recognition.lang=navigator.language||"en-IN";recognition.interimResults=false;recognition.onstart=()=>{$("voiceStatus").textContent="Listening…";$("micBtn").textContent="■"};recognition.onresult=e=>{$("chatInput").value=e.results[0][0].transcript;sendMessage()};recognition.onerror=e=>{$("voiceStatus").textContent="Voice input stopped: "+e.error+". You can type instead."};recognition.onend=()=>{$("voiceStatus").textContent="Voice input is ready when supported."; $("micBtn").textContent="🎙";recognition=null};try{recognition.start()}catch(e){$("voiceStatus").textContent="Couldn't start microphone. Check browser permission."}});
let deferredPrompt;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("installBtn").hidden=false});
$("installBtn").addEventListener("click",async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("installBtn").hidden=true});

let cameraStream=null;
$("cameraBtn").addEventListener("click",async()=>{const panel=$("cameraPanel");panel.hidden=false;try{if(!navigator.mediaDevices?.getUserMedia)throw new Error("Camera access isn't available in this browser or context.");cameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});$("cameraVideo").srcObject=cameraStream;$("cameraStatus").textContent="Camera is active. Point it at a QR code. QR decoding depends on browser support.";if("BarcodeDetector"in window){const detector=new BarcodeDetector({formats:["qr_code"]});const scan=async()=>{if(!cameraStream||panel.hidden)return;try{const codes=await detector.detect($("cameraVideo"));if(codes.length){$("cameraStatus").textContent="QR detected: "+codes[0].rawValue;stopCamera();return}}catch(e){}requestAnimationFrame(scan)};scan()}else{$("cameraStatus").textContent="Camera preview is active, but QR detection isn't supported here. You can stop the camera now."}}catch(err){$("cameraStatus").textContent="Camera wasn't started: "+err.message+" You can still use the rest of Novi."}});
function stopCamera(){if(cameraStream){cameraStream.getTracks().forEach(t=>t.stop());cameraStream=null}$("cameraVideo").srcObject=null}
$("stopCameraBtn").addEventListener("click",()=>{stopCamera();$("cameraPanel").hidden=true});
$("pickImageBtn").addEventListener("click",()=>$("imagePicker").click());
$("imagePicker").addEventListener("change",()=>{const f=$("imagePicker").files[0];if(f){$("guidePanel").hidden=false;$("guidePanel").textContent="Selected screenshot: "+f.name+". This prototype does not upload or analyse it.";}});

function evaluateCalcExpression(source){
  const tokens=source.replace(/×/g,"*").replace(/÷/g,"/").match(/(?:\d+\.?\d*|\.\d+|[()+\-*/%])/g)||[];
  if(tokens.join("")!==source.replace(/\s/g,"")) throw new Error("Invalid expression");
  let pos=0;
  function primary(){
    const t=tokens[pos++];
    if(t==="("){const v=expression();if(tokens[pos++]!==")")throw new Error("Missing )");return v;}
    if(t==="-")return -primary();
    if(t==="+")return primary();
    if(t===undefined||!/^(\d+\.?\d*|\.\d+)$/.test(t))throw new Error("Expected number");
    return Number(t);
  }
  function term(){
    let v=primary();
    while(["*","/","%"].includes(tokens[pos])){
      const op=tokens[pos++],n=primary();
      if((op==="/"||op==="%")&&n===0)throw new Error("Divide by zero");
      v=op==="*"?v*n:op==="/"?v/n:v%n;
    }
    return v;
  }
  function expression(){
    let v=term();
    while(["+","-"].includes(tokens[pos])){
      const op=tokens[pos++],n=term();v=op==="+"?v+n:v-n;
    }
    return v;
  }
  const result=expression();
  if(pos!==tokens.length||!Number.isFinite(result))throw new Error("Invalid result");
  return result;
}
function calculate(){
  const raw=$("calcInput").value.trim();
  if(!raw){$("calcResult").textContent="";return;}
  try{
    const value=evaluateCalcExpression(raw);
    $("calcResult").textContent="= "+String(Number(value.toPrecision(12)));
    $("calcInput").dataset.lastResult=String(value);
  }catch(e){$("calcResult").textContent="Check your calculation";}
}
document.querySelectorAll("[data-calc]").forEach(key=>{
  key.addEventListener("click",()=>{
    const value=key.dataset.calc, display=$("calcInput");
    if(value==="clear"){display.value="";$("calcResult").textContent="";delete display.dataset.lastResult;return;}
    if(value==="delete"){display.value=display.value.slice(0,-1);$("calcResult").textContent="";return;}
    if(value==="="){calculate();return;}
    if(display.dataset.lastResult && /[0-9.]/.test(value)){display.value="";delete display.dataset.lastResult;}
    display.value+=value;$("calcResult").textContent="";
  });
});
$("calcInput").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();calculate();}if(event.key==="Escape"){$("calcInput").value="";$("calcResult").textContent="";}});

// Quick Tasks: measurement converters, Indian mileage and English/Hindi translation.
document.querySelectorAll("[data-measure-tab]").forEach(tab=>tab.addEventListener("click",()=>{document.querySelectorAll("[data-measure-tab]").forEach(t=>t.classList.toggle("active",t===tab));document.querySelectorAll(".measure-pane").forEach(p=>p.hidden=p.id!==tab.dataset.measureTab+"Measure");}));
const unitFactors={length:{km:1000,m:1,cm:.01,mm:.001,mi:1609.344,ft:.3048,in:.0254},weight:{kg:1,g:.001,mg:.000001,lb:.45359237,oz:.028349523125},time:{sec:1,min:60,hr:3600,day:86400}};
function fmt(n){return Number(n.toFixed(6)).toLocaleString("en-IN",{maximumFractionDigits:6});}
function convertSimple(type){const v=Number($(type+"Value").value),from=$(type+"From").value,to=$(type+"To").value;if(Number.isFinite(v))$(type+"Result").textContent=fmt(v*unitFactors[type][from]/unitFactors[type][to])+" "+to;}
["length","weight","time"].forEach(type=>{[type+"Value",type+"From",type+"To"].forEach(id=>$(id).addEventListener("input",()=>convertSimple(type)));convertSimple(type);});
function convertHeight(){const v=Number($("heightValue").value),u=$("heightFrom").value;if(!Number.isFinite(v))return;const inches=u==="cm"?v/2.54:u==="ft"?v*12:v,feet=Math.floor(inches/12),rem=inches-feet*12;$("heightResult").textContent=`${fmt(inches)} inches · ${feet} ft ${fmt(rem)} in · ${fmt(inches*2.54)} cm`;}
["heightValue","heightFrom"].forEach(id=>$(id).addEventListener("input",convertHeight));convertHeight();
function calcMileage(){const d=Number($("mileageDistance").value),f=Number($("mileageFuel").value),speed=Number($("mileageSpeed").value),price=Number($("mileagePrice").value);if(!(d>0&&f>0&&price>=0)){$("mileageResult").textContent="Enter distance, fuel and fuel price.";return;}const cost=f*price,time=speed>0?` · Travel time: ${fmt(d/speed)} hours`:"";$("mileageResult").textContent=`Mileage: ${fmt(d/f)} km/L · Fuel cost: ₹${fmt(cost)} · Cost per km: ₹${fmt(cost/d)}${time}`;}
["mileageDistance","mileageFuel","mileageSpeed","mileagePrice"].forEach(id=>$(id).addEventListener("input",calcMileage));
async function convertCurrency(){const amount=Number($("currencyAmount").value),from=$("currencyFrom").value,to=$("currencyTo").value;if(!Number.isFinite(amount)||amount<0){$("currencyStatus").textContent="Enter a valid amount.";return;}if(from===to){$("currencyResult").textContent=fmt(amount)+" "+to;$("currencyStatus").textContent="Same currency.";return;}$("currencyStatus").textContent="Fetching latest available reference rate…";try{const response=await fetch(`https://open.er-api.com/v6/latest/INR`);if(!response.ok)throw new Error("Rate service unavailable");const data=await response.json();if(data.result!=="success"||!data.rates[from]||!data.rates[to])throw new Error("Currency not supported by rate provider");const converted=amount*data.rates[to]/data.rates[from];$("currencyResult").textContent=`${fmt(amount)} ${from} = ${fmt(converted)} ${to}`;$("currencyStatus").textContent=`Reference rates last updated: ${data.time_last_update_utc||"date unavailable"}. Indicative rates, not bank/card transaction quotes.`;}catch(e){$("currencyStatus").textContent="Live rate unavailable. Check your connection and try again.";}}
$("currencyConvertBtn").addEventListener("click",convertCurrency);["currencyAmount","currencyFrom","currencyTo"].forEach(id=>$(id).addEventListener("change",()=>{$("currencyResult").textContent="Tap Get exchange rate to refresh.";}));
async function translateText(){const input=$("languageInput").value.trim(),pair=$("languageDirection").value;if(!input){$("translationStatus").textContent="Enter text to translate.";return;}$("translateBtn").disabled=true;$("translateBtn").textContent="Translating…";$("translationStatus").textContent="Contacting free translation service…";try{const url=`https://api.mymemory.translated.net/get?q=${encodeURIComponent(input)}&langpair=${encodeURIComponent(pair)}`;const response=await fetch(url);if(!response.ok)throw new Error("Translation unavailable");const data=await response.json();if(data.responseStatus!==200)throw new Error(data.responseDetails||"Translation failed");$("translationResult").textContent=data.responseData.translatedText;$("translationStatus").textContent="Machine translation. Review important wording before using it.";}catch(e){$("translationStatus").textContent="Translation unavailable. Check internet or try shorter text.";}finally{$("translateBtn").disabled=false;$("translateBtn").textContent="Translate";}}
$("translateBtn").addEventListener("click",translateText);$("translateShortcut").addEventListener("click",()=>{go("quick");$("languageInput").focus();});
$("exportBtn").addEventListener("click",async()=>{const data={tasks:await request(store("tasks").getAll()),notes:await request(store("notes").getAll()),exportedAt:new Date().toISOString()};const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="novi-data-backup.json";a.click();URL.revokeObjectURL(a.href)});
$("clearDataBtn").addEventListener("click",async()=>{if(!confirm("Delete all Novi tasks and notes stored in this browser? This cannot be undone."))return;await request(store("tasks","readwrite").clear());await request(store("notes","readwrite").clear());renderTasks();renderNotes()});

openDB().then(()=>{renderTasks();renderNotes()}).catch(()=>{console.warn("Local database unavailable; task and note storage may not work.")});
// Novi has no background jobs, push notifications or periodic sync. Remove the
// previous shell service worker so it cannot wake for future fetch events.
if("serviceWorker"in navigator && location.protocol.startsWith("http")){
 window.addEventListener("load",async()=>{
  try{
   const registrations=await navigator.serviceWorker.getRegistrations();
   for(const registration of registrations){
    if(registration.scope.startsWith(location.origin+"/") && registration.scope.includes("/novi-companion/")){
     await registration.unregister();
    }
   }
   if("caches"in window){
    const keys=await caches.keys();
    for(const key of keys)if(key.startsWith("novi-shell-"))await caches.delete(key);
   }
  }catch(error){console.warn("Could not remove the old Novi background worker.",error);}
 });
}

// Say a short hello once when Novi opens. If Android blocks speech before a
// user gesture, retry on the first gesture; do not repeat on page navigation.
let startupGreetingDone=false;
let startupGreetingPending=false;
function playStartupGreeting(){
 if(startupGreetingDone || startupGreetingPending || !window.speechSynthesis || typeof SpeechSynthesisUtterance==="undefined")return;
 startupGreetingPending=true;
 speakChatReply("Hi, I am Novi!");
}
function retryStartupGreeting(){
 if(startupGreetingDone){window.removeEventListener("pointerdown",retryStartupGreeting);window.removeEventListener("keydown",retryStartupGreeting);return;}
 if(!startupGreetingPending)playStartupGreeting();
}
window.addEventListener("pointerdown",retryStartupGreeting);
window.addEventListener("keydown",retryStartupGreeting);
window.addEventListener("load",()=>setTimeout(playStartupGreeting,650));
