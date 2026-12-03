# Novi 2.0 Android Floating Companion

A small Android launcher/service that draws a draggable Novi bubble over other apps. Tapping it opens a compact native quick-action panel; each action opens the matching section of the Novi 2.0 PWA in Chrome.

## Permission policy

Requested:
- `SYSTEM_ALERT_WINDOW` — Android special access, requested only after the user taps **Enable floating bubble**.
- `FOREGROUND_SERVICE` and `FOREGROUND_SERVICE_SPECIAL_USE` — keeps the user-enabled overlay alive and displays an ongoing notification.
- `INTERNET` — opens the hosted PWA.

Not requested: camera, microphone, contacts, SMS, call logs, location, broad storage, notification-listener or accessibility permissions.

The overlay does not start automatically after reboot. The user must open the companion and enable it. Stop it from the companion screen or Android's app controls. Android may still stop background work under battery restrictions.

## Build

The repository-level workflow `.github/workflows/novi2-android.yml` builds `app-debug.apk` and uploads it as the `novi2-debug-apk` artifact. No local Python, Termux or Android Studio is needed for the GitHub Actions build. The APK is a debug build for testing, not a Play Store release.
