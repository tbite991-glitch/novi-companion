# Novi — Personal Companion PWA

A fresh standalone project. It does not modify or depend on the existing Bolt repository.

## Included in prototype 0.3
- Cartoon Novi with tap expressions, action buttons (Dance, Work, Hop, Play, Sleep), cute browser speech, and drag movement within the hero area.
- Responsive PWA shell with home, chat, phone helper, My Day, Quick Tools and privacy settings.
- Local tasks and notes stored in IndexedDB.
- Mock chat responses only — no OpenAI API calls, API key or paid service.
- Browser speech input when supported.
- Camera preview only after the user taps Scan QR. QR decoding uses the browser BarcodeDetector API where available.
- User-selected image/file picker; no automatic upload or analysis.
- Guided Android troubleshooting flows.
- PWA manifest, icons and service worker.

## Permission policy
- Microphone: requested only after tapping the voice button (browser permission).
- Camera: requested only after tapping Scan QR (browser permission).
- Photos/files: user-initiated system picker.
- Notifications: not requested in this prototype.
- No location, contacts, SMS, call logs, accessibility, notification-listener, background camera/microphone or all-files access.

## Important limitations
- This is a PWA prototype, not a native APK.
- Camera and microphone require HTTPS or localhost and browser support.
- Voice recognition availability varies by browser/device.
- QR scanning requires `BarcodeDetector`, which is not universal.
- Reminders/notifications are not implemented yet.
- Local data can be erased if browser storage is cleared. Export a backup from Settings.
- Mock chat is not a real AI assistant. Live AI requires a separately approved secure backend and budget.

## Deploy to a NEW GitHub repository
1. Create a new public repository named `novi-companion` (or another available name).
2. Upload the contents of this folder to the repository root. Do not upload the enclosing folder as an extra nested level.
3. In repository Settings → Pages, choose Deploy from a branch, select `main` and `/ (root)`, then Save.
4. Wait for GitHub Pages deployment to finish.
5. The expected URL format is `https://YOUR-GITHUB-USERNAME.github.io/novi-companion/`.
6. Open it in Chrome on Android and test. Installability depends on GitHub Pages HTTPS and supported browser criteria.

## Before public release
- Test on target Android phones and browsers.
- Verify PWA installation and offline behaviour.
- Audit permission prompts on real devices.
- Review security and accessibility.
- Add a privacy policy before collecting or transmitting personal data.
