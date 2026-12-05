# Novi 2.0 repository upload map — prepared v0.1.6

Copy the contents of this archive into the root of the existing `novi-companion` repository. Do not copy the outer ZIP folder. Preserve the paths below.

- `novi-v2/novie-v2/` — PWA, v0.1.5 mascot interaction patch plus progressive GLB viewer and model asset.
- `novi-v2/android-companion/` — Android floating-bubble companion; malformed source/resource paths have been normalized.
- `.github/workflows/novi2-android.yml` — builds and uploads a debug APK using GitHub Actions.

Original root-level Novi 1.x files are preserved. The AI worker, QR/document tools, app icons and other existing PWA features are preserved.

## 3D mascot status

The optimized rigged GLB is included at `novi-v2/novie-v2/assets/models/novi-animated.glb`. A Three.js/GLTFLoader viewer is wired as progressive enhancement. It loads Three.js from jsDelivr on first use; the service worker caches those modules after a successful online load. If WebGL, CDN loading or GLB loading fails, the existing v0.1.5 image mascot remains available. This means the first 3D load requires internet; it is not a guaranteed first-launch offline experience.

Available rig clips: Idle, Walking, Casual_Walk, Running, Run_03, Agree_Gesture, All_Night_Dance and You_Groove. Wave/work are mapped to Agree_Gesture; laugh/dance can use You_Groove. This rig does not include true sit, sleep, jump, facial blendshape or blink clips. Sit/sleep currently fall back to Idle in the rigged viewer while the v0.1.5 sprite mode retains the designed poses.

## Validation boundary

JavaScript syntax, GLB structure and package paths were checked locally. A real browser/WebGL playback test and Android Gradle build were not possible in this environment. Do not describe those as passed until GitHub Actions and a phone/browser test complete.

## After upload

1. Commit the archive contents to the repository's main branch.
2. Open the PWA online once to update the service worker and load the Three.js modules.
3. Reopen Novi and test Idle, Walk, Run, Wave, Dance, Relax and Sleep.
4. In GitHub Actions, run or inspect `Novi 2.0 Android debug APK`; download `novi2-debug-apk` after a successful build.
5. Do not clear site storage; the offline AI model is stored separately in browser storage.
