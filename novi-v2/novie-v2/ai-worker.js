let engine = null;
let ready = false;
let loading = false;
let generating = false;
let epoch = 0;
let activeModelId = '';
let cpuEngine = null;
let conversation = [];

const DEFAULT_MODEL = 'SmolLM2-360M-Instruct-q4f16_1-MLC';
const FALLBACK_MODEL = 'SmolLM2-360M-Instruct-q4f32_1-MLC';
const MAX_HISTORY_MESSAGES = 12;
const SYSTEM_PROMPT = `You are Novi, a friendly, practical personal assistant. Help with everyday questions, simple explanations, calculations and basic troubleshooting. Give clear steps, use Indian context and units when relevant, and keep answers concise. Do not invent facts, claim access to phone settings or files unless their content was explicitly provided, or present guesses as certain. For medical, legal, financial or safety-critical matters, advise checking an appropriate professional or authoritative source. You run entirely on the user's device and have no cloud tools.`;

function post(type, payload = {}) { self.postMessage({ type, ...payload }); }
function resetEngine() {
  epoch++; generating = false;
  ready = false;
  loading = false;
  activeModelId = '';
  conversation = [];
  try { Promise.resolve(engine?.unload?.()).catch(() => {}); } catch (_) {}
  engine = null;
  try { Promise.resolve(cpuEngine?.unload?.()).catch(() => {}); } catch (_) {}
  cpuEngine = null;
}

self.onmessage = async (event) => {
  const data = event.data || {};
  if (data.type === 'init') {
    if (ready && (engine || cpuEngine)) { post('ready', { modelId: activeModelId, restored: true }); return; }
    if (loading) { post('status', { text: 'Novi is already loading the local model.' }); return; }
    loading = true;
    const lifetime = ++epoch;
    ready = false;
    try {
      const cpu = data.backend === 'cpu';
      let supportsF16 = false;
      let modelId;
      if (cpu) {
        const { createCpuEngine, CPU_MODEL_ID } = await import('./ai-cpu.js');
        modelId = CPU_MODEL_ID;
        post('status', { text:'Loading Little World’s compact CPU model…' });
        const next = await createCpuEngine((text, progress) => {
          if (lifetime !== epoch) return;
          post(progress === undefined ? 'status' : 'progress', {text,progress});
        });
        if (lifetime !== epoch) { await next.unload(); return; }
        cpuEngine = next;
      } else {
        if (typeof navigator.gpu?.requestAdapter !== 'function') throw new Error('WebGPU is unavailable in this browser. Use an up-to-date Chrome browser on a compatible Android device.');
        const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
        if (!adapter) throw new Error('No compatible WebGPU graphics adapter was found.');
        supportsF16 = adapter.features?.has?.('shader-f16') === true;
        modelId = data.modelId || DEFAULT_MODEL;
        // Select the broader q4f32 format for a fresh install on GPUs without shader-f16.
        // A previously installed model keeps its recorded ID so offline reload uses the same cached files.
        if (!data.cached && modelId === DEFAULT_MODEL && !supportsF16) modelId = FALLBACK_MODEL;
        post('status', { text: data.cached ? 'Restoring the model saved on this device…' : 'Preparing the local AI model…' });

        // Load the library. The service worker caches this small JS module after the first setup.
        const { CreateMLCEngine, prebuiltAppConfig } = await import('https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.87/+esm');
        // Preserve the existing WebLLM Cache API backend so models already downloaded by v0.1.0/v0.1.1 are reused.
        const appConfig = { ...prebuiltAppConfig, cacheBackend: 'cache' };
        const nextEngine = await CreateMLCEngine(modelId, {
          appConfig,
          initProgressCallback: (report) => post('progress', {
            text: report.text || (data.cached ? 'Loading saved model…' : 'Downloading model…'),
            progress: report.progress || 0
          })
        });
        if (lifetime !== epoch) { await nextEngine.unload?.(); return; }
        engine = nextEngine;
      }
      post('status',{text:'Testing local AI inference…'});
      let probeTimer;
      const timeout = new Promise((_,reject) => {
        probeTimer = setTimeout(() => reject(Error('This device took too long to run a local response. Try reloading the model. Basic help is still available.')),180000);
      });
      let check;
      try {
        check = await Promise.race([
          cpu ? cpuEngine.generate([{role:'user',content:'Say hello.'}],5)
            : engine.chat.completions.create({messages:[{role:'user',content:'Say hello.'}],max_tokens:4,temperature:0}),
          timeout
        ]);
      } finally { clearTimeout(probeTimer); }
      if(lifetime!==epoch)return;
      if(!String(cpu ? check : check.choices?.[0]?.message?.content || '').trim())throw Error('AI loaded but inference returned no text.');
      activeModelId = modelId;
      const history = Array.isArray(data.history) ? data.history.slice(-10)
        .filter(message => ['user','assistant'].includes(message.role) && typeof message.text === 'string')
        .map(message => ({ role:message.role, content:message.text.slice(0,600) })) : [];
      conversation = [{ role: 'system', content: SYSTEM_PROMPT }, ...history];
      ready = true;
      loading = false;
      post('ready', { modelId, restored: Boolean(data.cached), backend: cpu ? 'cpu' : 'gpu', shaderF16: supportsF16 });
      return;
    } catch (error) {
      if (lifetime !== epoch) return;
      resetEngine();
      post('error', { stage: 'init', backend: data.backend, message: error?.message || 'The local AI model could not be loaded.' });
      return;
    }
  }

  if (data.type === 'chat') {
    if (!ready || (!engine && !cpuEngine)) { post('error', { stage: 'model-lost', message: 'The local model is not loaded. Tap “Load saved AI” in Model Manager.' }); return; }
    const text = String(data.text || '').trim().slice(0, 4000);
    if (!text) return;
    if (generating) { post('error', { stage:'busy', message:'Novi is already answering.' }); return; }
    generating = true;
    const lifetime = epoch;
    const previous = conversation;
    try {
      const pending = [previous[0], ...previous.slice(1).slice(-(MAX_HISTORY_MESSAGES - 2)), {role:'user',content:text}];
      let answer = '';
      if (cpuEngine) {
        const compact = pending.slice(-5).map(message => ({...message,content:message.content.slice(0,750)}));
        answer = await cpuEngine.generate(compact,80,text => {
          if (lifetime === epoch) post('delta',{text});
        });
      } else {
        const response = await engine.chat.completions.create({
          stream:true, messages:pending, temperature:.55, top_p:.9, max_tokens:192
        });
        for await (const chunk of response) {
          if (lifetime !== epoch) return;
          answer += chunk.choices?.[0]?.delta?.content || '';
          if (answer) post('delta', {text:answer});
        }
      }
      if (lifetime !== epoch) return;
      answer = answer.trim() || 'Oops, I couldn’t find an answer. Let’s try again.';
      conversation = [...pending, { role: 'assistant', content: answer }];
      post('reply', { text: answer });
    } catch (error) {
      if (lifetime === epoch) {
        const message = error?.message || 'Novi could not generate a reply.';
        const modelLost = /device lost|device was lost|out of memory/i.test(message);
        if (modelLost) resetEngine();
        post('error', { stage: modelLost ? 'model-lost' : 'chat', message });
      }
    } finally { if (lifetime === epoch) generating = false; }
  }

  if (data.type === 'unload') {
    resetEngine();
    post('unloaded');
  }
};
