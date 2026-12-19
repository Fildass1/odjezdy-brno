# ADR-0002: Tech stack - Expo (React Native + TypeScript), Android only

- Status: Accepted
- Date: 2026-12-19
- Deciders: Filip (+ Claude as advisor)

## Context and problem
Personal Android app for a fast glance at Brno departures. Needs GPS, local storage of a
timetable, and direct access to KORDIS open-data feeds. Filip will build more mobile apps
later, so the stack should be reusable. No Google Play distribution (APK sideload).

## Considered options
1. **Expo (React Native + TypeScript)** - real native app, no CORS limits, reliable location
   and storage, fast iteration via Expo Go on the phone, optional OTA updates later.
2. **PWA on the home screen** - no build step, instant updates; but KORDIS feeds send no CORS
   headers, so a proxy service would be required; weaker storage/location guarantees.
3. **Native Kotlin (Jetpack Compose)** - heavier tooling (Android Studio for everything),
   slower iteration, no benefit at this size.

## Decision
Expo with TypeScript (strict), Android only. Use current Expo SDK APIs (verify via context7
before use). Keep dependencies minimal (speed principle in the MVP spec).

## Consequences
- Positive: one stack for future mobile projects; no own server needed for the app itself.
- Negative: APK must be built and sideloaded (see ADR-0004).
- Follow-ups: choose storage/navigation libraries in the implementation plan.
