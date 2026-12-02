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


## v0.7.4 changes
- Angry expression changes Novi's body, ears, arms and feet to red.
- Novi can be dragged around the full app viewport while Home is open. It cannot float over other Android apps from a PWA.
- Dance runs for 10 seconds with its guitar-like riff; tapping Novi stops it early.
- Replaced Play spin with a dumbbell-lifting workout animation.
- Replaced My Day / uppercase text tools with Quick Tasks: calculator, currency, length, weight, height, time, Indian mileage/fuel-cost calculator, and English-Hindi / Hindi-English translation.
- Currency rates use the free Frankfurter reference-rate API; translation uses MyMemory. Both require internet and may be unavailable or rate-limited. Rates are indicative; translation is machine-generated.
- No paid APIs or keys are included.
- Static checks do not prove real-device visuals, sound quality, or external API availability.


## v0.7.5 currency rate fix
- Switched currency conversion to a free INR-based exchange-rate endpoint that returns a broad currency table. Cross-currency results are calculated from the INR base rates.
- Rates remain indicative and require an internet connection.


## v0.7.7 updates
- Tasks and Notes are now on the existing top-right gear page; removed from Quick Tasks and other screens.
- Existing IndexedDB task and note storage remains in place.
- Work action laptop is forced to the foreground and enlarged for visibility.
- Five action buttons are kept on one compact horizontal row on mobile.
- Chat speech uses a softer, less exaggerated device TTS profile and prefers an installed voice named Ana if available.
- Important voice limitation: zVoiceAI's Ana is a downloadable MP3 generator, not an embeddable browser voice/API. Exact Ana voice playback is not integrated; current chat speech still depends on the device's installed TTS voices.


## v0.7.8 updates
- Fixed malformed Tasks & Notes page markup that caused the heading and cards to share a flex row and left excessive blank space.
- Tasks and Notes now use full-width stacked cards with responsive input and save controls.
- Sleep expression now shows closed eyelids.
- Novi speaks a short "Hi, I am Novi!" greeting once on app open; if Android blocks automatic speech, it retries on the first user gesture.
- Removed service-worker registration and the service-worker file. On first load, the app unregisters the prior Novi service worker and deletes its `novi-shell-*` cache. No background jobs, push, or periodic sync are used.
- Work laptop is positioned over Novi's lower face, leaving both eyes visible.
- Voice remains the device's built-in TTS. The exact Ana generator voice is not embedded or licensed as an app voice in this release; matching it exactly requires a licensed audio/voice integration.


## v0.8.3 updates
- Work cycles through four Novi profession outfits on each tap: Doctor (stethoscope), Engineer (hard hat and ruler), Chef, and Artist.
- Dance adds headphones and a party cap.
- Hop moves Novi from near the bottom edge to the top of the screen, then returns to the prior position when the action ends.


## v0.8.3 fixes
- Tasks & Notes page is forced to start at the top below the app header.
- Work cycles through Doctor (stethoscope), Engineer (hard hat and hand-held ruler), Chef (chef hat), and Artist (beret and brush). Accessories are CSS-drawn; no profession emojis and no laptop.
- Dance uses CSS-drawn headphones and a party hat.
- Hop briefly travels from the bottom edge to near the top of the viewport and returns.


### v0.8.3
- Hop duration increased to 5.2 seconds with a smoother ascent, brief pause at the top, and controlled descent. JavaScript cleanup timer extended to match the animation.

## v0.8.4 updates
- Tasks & Notes navigation now disables browser scroll restoration and explicitly scrolls the Tasks & Notes section to the top after it becomes active.
- Doctor outfit now includes a nurse-style cap and a dark stethoscope loop; engineer outfit includes a hard hat and a marked measuring ruler; artist outfit includes a beret and two visible paintbrushes. Tool props animate with the working motion.
- Hop is now a quick pop: immediate lift, short apex, and smooth return. JavaScript cleanup timer matches the 1.9-second animation.
