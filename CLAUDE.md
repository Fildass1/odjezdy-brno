# odjezdy-brno

Fast glance at the next tram, trolleybus and bus departures from my favourite and nearby stops in Brno (Android, Expo).

Workflow, git, review and budget rules come from `D:\Projekty\CLAUDE.md`. This file adds
project specifics only.

## Stack

Expo (React Native + TypeScript), Android only - see `docs/adr/0002-tech-stack-expo.md`.
Timetable comes from a preprocessed bundle (ADR-0003); real-time from KORDIS GTFS-RT.
Spec: `docs/specs/2026-12-19-mvp.md`. **Speed through minimal data** is the guiding principle.

## Commands

- Install: `npm install` (CI: `npm ci`)
- Dev / run: `npx expo start` (open in Expo Go; `npm run android` for an emulator/device)
- Test: `npm test` (jest-expo, TZ forced to a non-Prague zone on purpose; the app always computes in Prague time)
- Lint + typecheck: `npm run lint` and `npm run typecheck`
- Bundle check (no device): `npx expo export --platform android --output-dir <tmp dir outside repo>`
- Build: see ADR-0004 (pending)

## Project conventions

- Expo SDK 58 (expo ~58.1, React Native 0.88, React 19.3), TypeScript strict, Android only.
- Layout: `app/` routes only (thin), `src/` app code, `shared/` data contract between pipeline
  and app. **Before adding or moving a file, or changing how modules depend on each other, read
  `docs/ARCHITECTURE.md` section 3** (code map, dependency rules, where to change what) and update
  it in the same commit when it stops being true.
- Tests live in `__tests__/` next to the code.
- Import alias `@/` -> `src/` (tsconfig paths + jest moduleNameMapper).
- `scripts/` (spike) and `pipeline/` are separate packages, excluded from the app tsconfig,
  jest and ESLint.
- Tests: `@testing-library/react-native` v14 `render` is async (`await render(...)`).
- Add Expo packages with `npx expo install`; on Windows dev deps need `"--" --dev`.
- `react-dom` is kept only as a peer dependency of expo-router (no web target).
