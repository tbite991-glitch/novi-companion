# Novi 2.0 v0.1.6 — integration preparation

- Preserved the complete supplied Novi 2.0 PWA and original root-level Novi 1.x application.
- Retained the v0.1.5 mascot patch and added a rigged GLB progressive-enhancement viewer.
- Added the optimized 11.1 MiB rigged Novi GLB, animation manifest and controller.
- Added a GitHub Actions workflow for the Android debug APK.
- Normalized Android Kotlin and Android resource paths; removed malformed one-byte path debris.

Not yet verified: in-browser WebGL rendering/playback, real Android Gradle build, phone behavior. Three.js is fetched from jsDelivr on first online load and cached by the service worker after success.
