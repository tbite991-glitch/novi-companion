const $ = (id) => document.getElementById(id);
const screens = [...document.querySelectorAll(".screen")];
const navItems = [...document.querySelectorAll(".nav-item")];
function go(name){screens.forEach(s=>s.classList.toggle("active",s.id===name));navItems.forEach(n=>n.classList.toggle("active",n.dataset.go===name));window.scrollTo(0,0)}
document.querySelectorAll("[data-go]").forEach(el=>el.addEventListener("click",()=>go(el.dataset.go)));
$("settingsBtn").addEventListener("click",()=>go("settings"));

// Novi mascot interactions: expressive taps, action buttons, cute browser voice, and drag movement.
const mascot=$("noviMascot");
const mascotWrap=document.querySelector(".mascot-wrap");
let mascotTaps=0, mascotTapReset=null, mascotIdleTimer=null, actionTimer=null;
function setMascotMood(mood,message){
  mascot.classList.remove("expression-happy","expression-sad","expression-angry","expression-sleepy");
  mascot.classList.add("expression-"+mood);
  $("welcomeText").textContent=message;
  mascot.setAttribute("aria-label",`Novi looks ${mood}. Tap to interact.`);
}
// Non-verbal Novi sound effects only. No spoken words are played by mascot actions.
let noviAudioContext=null;
function playNoviSound(kind){
  try{
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    if(!AudioContext) return;
    noviAudioContext=noviAudioContext||new AudioContext();
    if(noviAudioContext.state==="suspended") noviAudioContext.resume();
    const ctx=noviAudioContext, now=ctx.currentTime;
    const tone=(frequency,start,duration,type="sine",volume=0.055)=>{
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      osc.type=type;osc.frequency.setValueAtTime(frequency,start);
      gain.gain.setValueAtTime(0.0001,start);
      gain.gain.exponentialRampToValueAtTime(volume,start+0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001,start+duration);
      osc.connect(gain);gain.connect(ctx.destination);
      osc.start(start);osc.stop(start+duration+0.03);
    };
    if(kind==="dance"){
      tone(523,now,.16,"triangle");tone(659,now+.17,.16,"triangle");tone(784,now+.34,.23,"triangle");
    }else if(kind==="hop"){
      const osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.type="sine";osc.frequency.setValueAtTime(420,now);
      osc.frequency.exponentialRampToValueAtTime(115,now+.28);
      gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.12,now+.025);
      gain.gain.exponentialRampToValueAtTime(.0001,now+.31);
      osc.connect(gain);gain.connect(ctx.destination);osc.start(now);osc.stop(now+.34);
    }else if(kind==="play"){
      tone(740,now,.12,"sine",.035);tone(880,now+.13,.16,"sine",.035);
    }else if(kind==="tap"){
      tone(660,now,.12,"sine",.025);
    }
  }catch(e){/* Sound is an optional enhancement; keep all actions usable without it. */}
}
function resetMascotIdle(){
  clearTimeout(mascotIdleTimer);
  mascotIdleTimer=setTimeout(()=>{
    mascotTaps=0;
    setMascotMood("sleepy","Novi is getting sleepy. Tap to wake me.");
  },18000);
}
function runMascotAction(action){
  const messages={
    dance:"Let's dance!",
    work:"Let's focus and get things done.",
    hop:"Boing!",
    play:"Let's play together!",
    sleep:"Novi is taking a tiny nap."
  };
  const mood=action==="sleep"?"sleepy":"happy";
  setMascotMood(mood,messages[action]);
  mascotWrap.classList.remove("action-dance","action-hop","action-play","action-sleep","action-work");
  void mascotWrap.offsetWidth;
  mascotWrap.classList.add("action-"+action);
  clearTimeout(actionTimer);
  // Every selected action runs for about 5.5 seconds before returning to idle.
  actionTimer=setTimeout(()=>{
    mascotWrap.classList.remove("action-"+action);
    if(action==="sleep") setMascotMood("happy","I'm awake! What shall we do next?");
  },5500);
  $("welcomeText").textContent=messages[action];
  if(action==="dance"||action==="hop"||action==="play") playNoviSound(action);
  resetMascotIdle();
}
mascot.addEventListener("keydown",event=>{
  if(event.key==="Enter" || event.key===" "){event.preventDefault();mascot.click();}
});
mascot.addEventListener("click",()=>{
  if(mascotWrap.dataset.dragged==="true"){mascotWrap.dataset.dragged="false";return;}
  clearTimeout(mascotTapReset);
  mascotTaps++;
  if(mascotTaps>=4){
    setMascotMood("angry","That's enough tapping. Let's be gentle.");
    mascotTaps=0;
  }else if(mascotTaps===1){
    setMascotMood("happy","That feels nice!");
    playNoviSound("tap");
  }else if(mascotTaps===2){
    setMascotMood("happy","Hehe! Again?");
  }else{
    setMascotMood("happy","You made me smile!");
  }
  mascotTapReset=setTimeout(()=>{mascotTaps=0;},2200);
  resetMascotIdle();
});
document.querySelectorAll("[data-novi-action]").forEach(button=>{
  button.addEventListener("click",()=>runMascotAction(button.dataset.noviAction));
});

// Drag Novi freely with touch or mouse. Use left/top offsets so CSS character animations
// cannot overwrite the user's position. Pointer capture keeps touch drags continuous.
let dragState=null, dragX=0, dragY=0;
function clampMascotPosition(x,y){
  const hero=mascotWrap.closest(".hero"), heroRect=hero.getBoundingClientRect();
  const maxX=Math.max(0,(heroRect.width-mascotWrap.offsetWidth)/2-4);
  const maxY=Math.max(0,heroRect.height-mascotWrap.offsetHeight-8);
  return {x:Math.max(-maxX,Math.min(maxX,x)),y:Math.max(-18,Math.min(maxY,y))};
}
function applyMascotPosition(x,y){
  const p=clampMascotPosition(x,y);dragX=p.x;dragY=p.y;
  mascotWrap.style.left=dragX+"px";mascotWrap.style.top=dragY+"px";
}
mascotWrap.addEventListener("pointerdown",event=>{
  if(event.target.closest("[data-novi-action]")) return;
  if(event.pointerType==="mouse" && event.button!==0) return;
  dragState={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,baseX:dragX,baseY:dragY,moved:false};
  try{mascotWrap.setPointerCapture(event.pointerId);}catch(error){}
  event.preventDefault();
});
mascotWrap.addEventListener("pointermove",event=>{
  if(!dragState || dragState.pointerId!==event.pointerId) return;
  const dx=event.clientX-dragState.startX,dy=event.clientY-dragState.startY;
  if(Math.abs(dx)+Math.abs(dy)>4){dragState.moved=true;mascotWrap.classList.add("is-dragging");mascotWrap.dataset.dragged="true";}
  if(dragState.moved) applyMascotPosition(dragState.baseX+dx,dragState.baseY+dy);
});
function finishMascotDrag(event){
  if(!dragState || dragState.pointerId!==event.pointerId) return;
  const moved=dragState.moved;dragState=null;mascotWrap.classList.remove("is-dragging");
  if(moved) setTimeout(()=>{mascotWrap.dataset.dragged="false";},120);
}
mascotWrap.addEventListener("pointerup",finishMascotDrag);
mascotWrap.addEventListener("pointercancel",finishMascotDrag);
mascot.addEventListener("keydown",event=>{
  const step=event.shiftKey?28:12;let x=dragX,y=dragY;
  if(event.key==="ArrowLeft")x-=step;else if(event.key==="ArrowRight")x+=step;
  else if(event.key==="ArrowUp")y-=step;else if(event.key==="ArrowDown")y+=step;else return;
  event.preventDefault();applyMascotPosition(x,y);
});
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
  speechVoice=voices.find(v=>/^en-IN$/i.test(v.lang))
    || voices.find(v=>/^en-GB$/i.test(v.lang))
    || voices.find(v=>/^en-US$/i.test(v.lang))
    || voices.find(v=>/^en/i.test(v.lang)) || null;
}
if(window.speechSynthesis){
  loadSpeechVoice();
  window.speechSynthesis.addEventListener?.("voiceschanged",loadSpeechVoice);
  window.speechSynthesis.onvoiceschanged=loadSpeechVoice;
}
function setVoiceStatus(message){const status=$("voiceStatus");if(status)status.textContent=message;}
function speakChatReply(text){
  const synth=window.speechSynthesis;
  if(!synth || typeof SpeechSynthesisUtterance==="undefined"){
    setVoiceStatus("Read aloud isn't supported here. Try Chrome on Android.");return;
  }
  try{
    synth.cancel();
    activeUtterance=new SpeechSynthesisUtterance(String(text));
    activeUtterance.lang=speechVoice?.lang||"en-IN";
    if(speechVoice) activeUtterance.voice=speechVoice;
    activeUtterance.rate=0.96;activeUtterance.pitch=1.06;activeUtterance.volume=1;
    activeUtterance.onstart=()=>setVoiceStatus("Novi is reading the reply aloud…");
    activeUtterance.onend=()=>{activeUtterance=null;setVoiceStatus("Voice ready. Send another message to hear Novi again.");};
    activeUtterance.onerror=event=>{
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

$("upperBtn").addEventListener("click",()=>$("textToolInput").value=$("textToolInput").value.toUpperCase());
$("lowerBtn").addEventListener("click",()=>$("textToolInput").value=$("textToolInput").value.toLowerCase());
$("copyBtn").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("textToolInput").value);$("copyStatus").textContent="Copied."}catch(e){$("copyStatus").textContent="Copy isn't available here; select the text to copy."}});
$("exportBtn").addEventListener("click",async()=>{const data={tasks:await request(store("tasks").getAll()),notes:await request(store("notes").getAll()),exportedAt:new Date().toISOString()};const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="novi-data-backup.json";a.click();URL.revokeObjectURL(a.href)});
$("clearDataBtn").addEventListener("click",async()=>{if(!confirm("Delete all Novi tasks and notes stored in this browser? This cannot be undone."))return;await request(store("tasks","readwrite").clear());await request(store("notes","readwrite").clear());renderTasks();renderNotes()});

openDB().then(()=>{renderTasks();renderNotes()}).catch(()=>{console.warn("Local database unavailable; task and note storage may not work.")});
if("serviceWorker"in navigator && location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(err=>console.warn("Service worker registration failed",err)));
