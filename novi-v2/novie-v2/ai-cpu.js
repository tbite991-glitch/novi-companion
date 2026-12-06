export const CPU_MODEL_ID = 'SmolLM2-135M-Instruct-ONNX';

export async function createCpuEngine(onProgress) {
  const { env, pipeline, TextStreamer } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/+esm');
  env.allowLocalModels = false;
  env.useBrowserCache = true;
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0-dev.20250409-89f8206ba4/dist/';
  const generate = await pipeline('text-generation','onnx-community/' + CPU_MODEL_ID,{
    dtype:'q8', device:'wasm',
    progress_callback: report => {
      if (report.status === 'progress') {
        onProgress('Downloading ' + report.file, (report.progress || 0) / 100);
      } else if (report.status === 'initiate') {
        onProgress('Preparing ' + report.file);
      }
    }
  });

  return {
    async generate(messages, maxTokens, onDelta) {
      let partial = '';
      const streamer = onDelta ? new TextStreamer(generate.tokenizer, {
        skip_prompt:true,
        callback_function: text => { partial += text; onDelta(partial); }
      }) : undefined;
      const response = await generate(messages,{
        max_new_tokens:maxTokens, do_sample:false, return_full_text:false, streamer
      });
      const result = response[0]?.generated_text;
      return typeof result === 'string' ? result.trim() : String(result?.at(-1)?.content || partial).trim();
    },
    unload: () => generate.dispose()
  };
}
