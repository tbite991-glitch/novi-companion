# Novi — Personal Companion PWA

A fresh standalone project. It does not modify or depend on the existing Bolt repository.

## Included in prototype 0.1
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


## v0.7.2 mascot updates
- Visible happy, sleepy, angry, excited, focused, playful and surprised facial expressions.
- Automatic sleep after 30 seconds without interaction; tapping wakes Novi.
- Rapid repeated tapping triggers a playful angry reaction.
- Locally synthesized non-verbal sound effects for moods and actions.
- Dance uses an original five-second synthesized drum rhythm.
- Play uses a vertical forward somersault animation.

Note: This is still the PWA. A true Android home-screen App Widget is a separate native Android project; this package does not add that widget.


Voice chat: replies use the device's built-in English speech voice with a higher pitch and slower rate for a playful, baby-like effect. Emoji are stripped from speech output only; visible chat text is unchanged. Actual voice quality depends on the Android/browser installed voices.


## v0.7.3 sound refinement
- Replaced the buzzy, vocal-like synthesized coos with softer two-note chimes.
- Uses sine-wave tones, gentle attacks, lower volume and smoother fades.
- Keeps a quieter, approximately 6.4-second plucked guitar-like dance melody.
- No external audio files, paid APIs or network audio requests.
- Sound quality still needs listening tests on the target Android phone; Web Audio output varies by browser and speaker.
