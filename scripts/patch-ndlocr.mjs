import fs from 'node:fs';

const appPath='src/App.tsx';
let app=fs.readFileSync(appPath,'utf8');
const marker='  }, [processFiles, addImages])';
if(!app.includes(marker)) throw new Error('handleAddFiles insertion point not found');
const bridge=`${marker}

  // Workshop parent-page bridge: receive one local image and return OCR blocks.
  useEffect(() => {
    if (window.parent === window) return
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.data?.type !== 'WORKSHOP_NDL_FILE') return
      const blob = event.data.file
      if (!(blob instanceof Blob)) return
      const file = new File([blob], event.data.name || 'shipping-label.jpg', { type: blob.type || 'image/jpeg' })
      void handleAddFiles([file])
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [handleAddFiles])

  useEffect(() => {
    if (window.parent === window || !isReady) return
    window.parent.postMessage({ type: 'WORKSHOP_NDL_READY' }, location.origin)
  }, [isReady])

  useEffect(() => {
    if (window.parent === window) return
    const result = currentDoc?.result
    if (!result) return
    window.parent.postMessage({
      type: 'WORKSHOP_NDL_RESULT',
      textBlocks: result.textBlocks,
      fullText: result.fullText,
      imageWidth: result.imageWidth,
      imageHeight: result.imageHeight,
    }, location.origin)
  }, [currentDoc?.result?.id])

  useEffect(() => {
    if (window.parent === window || jobState.status !== 'error') return
    window.parent.postMessage({ type: 'WORKSHOP_NDL_ERROR', error: jobState.errorMessage || 'OCR engine error' }, location.origin)
  }, [jobState.status, jobState.errorMessage])

  useEffect(() => {
    if (window.parent === window || jobState.status !== 'loading_model') return
    window.parent.postMessage({
      type: 'WORKSHOP_NDL_PROGRESS',
      message: jobState.message || '日本語OCRモデルを準備しています…',
      progress: jobState.stageProgress,
    }, location.origin)
  }, [jobState.status, jobState.message, jobState.stageProgress])`;
app=app.replace(marker,bridge);
fs.writeFileSync(appPath,app);

let vite=fs.readFileSync('vite.config.ts','utf8');
if(!vite.includes("base: './'")) vite=vite.replace('export default defineConfig({','export default defineConfig({\n  base: \'./\',');
fs.writeFileSync('vite.config.ts',vite);

let rec=fs.readFileSync('src/worker/text-recognizer.ts','utf8');
rec=rec.replace("const CHARSET_URL = '/config/NDLmoji.yaml'","const CHARSET_URL = '../config/NDLmoji.yaml'");
fs.writeFileSync('src/worker/text-recognizer.ts',rec);
let inclusion=fs.readFileSync('src/utils/character-inclusion.ts','utf8');
inclusion=inclusion.replace("const MAPPING_URL = '/config/character_inclusion_mapping.csv'","const MAPPING_URL = '../config/character_inclusion_mapping.csv'");
fs.writeFileSync('src/utils/character-inclusion.ts',inclusion);

// iPhone Safari memory-safe profile: use the smallest recognition model and CPU WASM.
let worker=fs.readFileSync('src/worker/ocr.worker.ts','utf8');
worker=worker.replace("loadModel('recognition100', (p) => { progresses.rec100 = p; report() })","loadModel('recognition30', (p) => { progresses.rec30 = p; report() })");
worker=worker.replace("this.recognizers = new RecognizerSet(true)","this.recognizers = new RecognizerSet(true, 'recognition30')");
fs.writeFileSync('src/worker/ocr.worker.ts',worker);

let recognizerSet=fs.readFileSync('src/worker/recognizer-set.ts','utf8');
recognizerSet=recognizerSet.replace("constructor(singleModel = false) {\n    this.singleModel = singleModel\n  }","constructor(singleModel = false, mobileModel: RecModelKey = 'recognition100') {\n    this.singleModel = singleModel\n    this.mobileModel = mobileModel\n  }");
recognizerSet=recognizerSet.replace("readonly singleModel: boolean","readonly singleModel: boolean\n  private readonly mobileModel: RecModelKey");
recognizerSet=recognizerSet.replace("return this.singleModel ? ['recognition100'] : REC_MODEL_KEYS","return this.singleModel ? [this.mobileModel] : REC_MODEL_KEYS");
// keep patched recognizer set source
recognizerSet=recognizerSet.replace("this.singleModel ? 'recognition100' : key","this.singleModel ? this.mobileModel : key");
fs.writeFileSync('src/worker/recognizer-set.ts',recognizerSet);

let hook=fs.readFileSync('src/hooks/useOCRWorker.ts','utf8');
hook=hook.replace("backend: settings.backend,","backend: 'wasm',");
hook=hook.replace("wasmThreads: Math.min(4, Math.max(1, Math.floor(cores / 2))),","wasmThreads: 1,");
fs.writeFileSync('src/hooks/useOCRWorker.ts',hook);


let hook=fs.readFileSync('src/hooks/useOCRWorker.ts','utf8');
hook=hook.replace('backend: settings.backend,','backend: isMobileUA ? \'wasm\' : settings.backend,');
hook=hook.replace('wasmThreads: Math.min(4, Math.max(1, Math.floor(cores / 2))),','wasmThreads: isMobileUA ? 1 : Math.min(4, Math.max(1, Math.floor(cores / 2))),');
fs.writeFileSync('src/hooks/useOCRWorker.ts',hook);


// Remove upstream analytics; OCR images are never sent to analytics.
let page=fs.readFileSync('index.html','utf8');
const gaStart=page.indexOf('<!-- Google Analytics (GA4) -->');
if(gaStart>=0){
  const firstEnd=page.indexOf('</script>',gaStart);
  const secondEnd=page.indexOf('</script>',firstEnd+9);
  if(firstEnd>=0&&secondEnd>=0) page=page.slice(0,gaStart)+page.slice(secondEnd+9);
}
fs.writeFileSync('index.html',page);
