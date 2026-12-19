# ADR-0004: How to build and install the APK

- Status: Proposed
- Date: 2026-12-19
- Deciders: Filip (+ Claude as advisor)

## Context and problem
No Google Play. The app is sideloaded as an APK on Filip's Android phone. Filip prefers to
avoid third-party accounts if setup is not too annoying.

## Considered options
1. **Local build with Android Studio** (`npx expo run:android --variant release`) - no
   account or third-party terms; needs Android Studio + SDK (several GB); every change =
   rebuild + reinstall the APK.
2. **Expo account + EAS cloud build + over-the-air updates** - no local Android tooling; JS
   fixes reach the installed app without reinstalling; free tier has a hard cap (no charges,
   no card), ~15 Android builds/month as of late 2026.

## Decision
Not decided yet. Proposed: develop with Expo Go (no account); build the first APK locally with
Android Studio; revisit EAS when reinstalling becomes annoying.

## Consequences
- Signing key for release APKs must stay outside git and be backed up (updates must be signed
  with the same key).
