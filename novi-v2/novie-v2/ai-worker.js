let engine = null;
let ready = false;
const MODEL_ID = 'SmolLM2-360M-Instruct-q4f32_1-MLC';
const SYSTEM_PROMPT = `You are Novi, a friendly, concise personal assistant. Help with everyday questions and practical troubleshooting. Prefer clear numbered steps for troubleshooting. Ask a short clarifying question when needed. Do not invent facts, do not claim to access phone settings or files unless the app explicitly provides that content, and encourage checking authoritative sources for high-stakes topics. You run locally on the user's device and have no network tools.`;
self.onmessage = async (event) => {
  const data = event.data || {};
  try {
    if (data.type === 'init') {
      if (!('gpu' in navigator)) throw new Error('WebGPU is not available in this browser.');
      const { CreateMLCEngine } = await import('https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.87/+esm');
      engine = await CreateMLCEngine(data.modelId || MODEL_ID, {
        initProgressCallback: (report) => self.postMessage({ type:'progress', text:report.text || 'Downloading model…', progress:report.progress || 0 })
      });
      ready = true;
      self.postMessage({ type:'ready' });
      return;
    }
    if (data.type === 'chat') {
      if (!ready || !engine) throw new Error('The local model is not loaded.');
      const response = await engine.chat.completions.create({
        messages: [{role:'system',content:SYSTEM_PROMPT},{role:'user',content:String(data.text || '').slice(0,4000)}],
        temperature:0.65, top_p:0.9, max_tokens:420
      });
      self.postMessage({ type:'reply', text:response.choices?.[0]?.message?.content || 'I could not produce a response.' });
    }
  } catch (error) {
    self.postMessage({ type:'error', message:error?.message || 'The local AI engine failed.' });
  }
};
