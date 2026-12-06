# Novi 2.0 Little World

This release candidate is based on `ec3ac84`. A preview served on a separate origin has separate browser storage for chat, documents and preferences.

## Run and build

- From the source root, run `node --test tests/*.test.mjs`.
- With the PWA running, install Python Playwright and Pillow, then run `python tests/little-world-browser.py`. Playwright Chromium must be installed, or set `CHROMIUM_PATH` for an existing Chromium binary.
- Start the PWA with `python3 -m http.server 3000 --directory novi-v2/novie-v2`. Open `http://localhost:3000/`. Use HTTPS for camera, location and service workers on a remote phone.
- In `novi-v2/android-companion`, use JDK 17, Gradle 8.9 and Android SDK 35. Run `gradle assembleDebug`. The output is `app/build/outputs/apk/debug/app-debug.apk`.

- Place the APK intended for the current web environment at `novie-v2/downloads/novi-android.apk` when packaging the app. Settings links directly to that file. Preview APKs can use `-PnoviPreviewUrl`; the public app must use an APK that targets the public PWA.

## Validation checklist

| Area | Status | Evidence and remaining work |
| --- | --- | --- |
| Design and environment | Passed | Chromium WebGL rendered 16 combinations at 390 px. The cottage, terrain, trees, character and props rotate together. The scene has no visible rectangular frame. Used the written Little World brief as the design authority. A separate Little World concept image was unavailable. |
| Character | Passed with limitations | Kept the uploaded, previously selected `Novi_Walk_Run.glb` identity and proportions. Its four seasons are authored texture variants on shared geometry. They do not change the clothing silhouette. Facial and mouth controls depend on the supplied morph targets. |
| Animation and inputs | Passed with limitations | All eight clip cycles rendered. Walk and Run advance through repeated selection and use the shorter body-motion loop instead of following the longer prop tail. Turn, skip-tap-on-drag, smile, laugh, annoyance and sleepy reaction passed at two mobile widths. All animation quality checks on physical Android, prolonged device playback, and frame-by-frame clothing and prop intersection audits remain unverified. |
| Music and voice | Passed with limitations | Dance and Relax play different bundled loops and switch without overlapping. Voice package download, selection and removal passed. The pack is three prerecorded synthetic reaction clips. General speech uses supported device voices. Audible output and voice choice on Android remain unverified. |
| Ask Novi CPU | Passed | A fresh setup was canceled and restarted. The actual SmolLM2 model downloaded, produced tokens during the readiness probe and answered a submitted prompt in two isolated browser runs. The second run also preserved chat on reload and verified the cached model could generate a readiness response with networking disabled. A browser without hardware WebGPU or WebAssembly displayed the compatibility message. The generated reply used the requested name but wandered off topic, consistent with the limitations of the small model. |
| Ask Novi WebGPU | Failed in software GPU trial | WebLLM downloaded its model but did not finish the readiness probe within the trial on SwiftShader. No false readiness was observed. A real hardware WebGPU device is needed to validate this backend and GPU loss recovery. |
| Scanner and links | Passed with limitations | Browser tests decoded actual EAN-13 and QR images and checked explicit safe link handling. ZXing supports additional formats. Those formats and camera permission handling remain unverified on a phone. |
| Files and mileage | Passed with limitations | Browser checked local text search, type filtering and index removal, and measured and planned mileage with validation. File and folder selection use browser-supported pickers. Opening original files after a restart requires reselecting them. Native Storage Access Framework was not added. |
| Offline and persistence | Passed with limitations | An offline reload and the limited helper passed. A deliberately corrupt GLB switched to the existing image fallback. The app preserves the existing IndexedDB stores and uses separate versioned app and inference caches. Upgrade using real historical user data, corrupt model cache repair and memory pressure on physical phones remain unverified. |
| Android | Build passed. Device behavior not tested. | Gradle assembled the APK and Android build tools verified its signature. Circular clipping, edge snapping, bounds, dismiss and existing overlay permission code are included. Installation, upgrade, denied permission, resume, bubble appearance and Motorola hardware were not tested. |
| Regression | Passed | Eight Node tests passed twice. The Chromium functional suite passed twice at 360 and 430 px. |

## Assets and dependencies

- The Novi model, its textures and animation clips were supplied by the project owner. The new terrain, cottage, foliage, particles and music were created for Novi. The two music loops can be regenerated with the included Python, NumPy and FFmpeg script.
- The optional reaction clips were synthesized locally with Flite. See the bundled notices in `novie-v2/assets/voice`.
- Three.js, QRCode.js, jsQR and ZXing notices are bundled alongside their code. Nunito is distributed under the SIL Open Font License.
- The optional model setup uses the WebLLM runtime with SmolLM2-360M-Instruct or Transformers.js and ONNX Runtime with SmolLM2-135M-Instruct. The model weights are downloaded on request and are excluded from this archive. No paid inference service is used.
