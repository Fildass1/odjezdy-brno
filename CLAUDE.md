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
- Lint + typecheck: `npm run lint` and `npm run typecheck` (both also exist inside `pipeline/`)
- Format: `npm run format`, check with `npm run format:check` (Prettier, from the root; covers `pipeline/` too)
- Bundle check (no device): `npx expo export --platform android --output-dir <tmp dir outside repo>`
- Build: see ADR-0004 (pending)

## Project conventions

- Expo SDK 58 (expo ~58.1, React Native 0.88, React 19.3), TypeScript strict, Android only.
- Layout: `src/` app code (`src/app/` = routes only, thin), `tests/` app tests in the same
  subfolders, `pipeline/` data acquisition, `contracts/` data formats shared by both, `docs/`
  architecture and ADRs.
- Specs live in `docs/specs/` (workspace default). Only plans, reviews, spike notes and mockups go to
  `.claude/plans|reviews|spikes|design`; this **overrides** the workspace default
  `docs/plans|reviews`, also inside skills.
- **Folders are separate parts that communicate through contracts / interfaces** (exported types,
  hooks, `contracts/`), never through each other's internals. ESLint enforces who may import whom;
  do not disable the rule, move the type or pass the data through props instead.
- **Before adding or moving a file, or changing how modules depend on each other, read
  `docs/ARCHITECTURE.md` section 3** (code map, boundaries, where to change what) and update it in
  the same commit when it stops being true.
- Screens and larger components only compose named parts (like `RootLayout`): data preparation lives in hooks,
  pieces of UI in their own components, styles next to the part that uses them. Parts and hooks live in `src/ui/`
  (never in `src/app/`, where every file is a route). Do not split trivial components just to split.
- Every exported function, component or hook has a short English comment above it saying what it
  does (not how).
- Import alias `@/` -> `src/` (tsconfig paths + jest moduleNameMapper).
- `pipeline/` is a separate package (own `npm test`, `npm run typecheck` and `npm run lint` with its own
  ESLint config), excluded from the app tsconfig, jest and ESLint. `pipeline/spike/` holds the throwaway
  GTFS spike, which is neither linted nor formatted.
- Dependabot does not raise major/minor versions dictated by the Expo SDK; those go through
  `npx expo install`.
- Tests: `@testing-library/react-native` v14 `render` is async (`await render(...)`).
- Add Expo packages with `npx expo install`; on Windows dev deps need `"--" --dev`.
- `react-dom` is kept only as a peer dependency of expo-router (no web target).
