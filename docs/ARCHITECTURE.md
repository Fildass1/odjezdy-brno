# Architecture - odjezdy-brno

Keep this short and current. Update it in the same commit as any ADR that changes it.
Product requirements: [MVP spec](specs/2026-12-19-mvp.md). Guiding principle: **speed through
minimal data**.

## 1. Context (C4 level 1)

```mermaid
flowchart LR
  user([Filip on Android]) --> app[odjezdy-brno app]
  gha[GitHub Actions pipeline] -->|daily: download + validate| gtfs[(KORDIS static GTFS<br/>kordis-jmk.cz/gtfs/gtfs.zip)]
  gha -->|publish compact bundle| host[(GitHub Pages<br/>public repo)]
  app -->|on start and on return, if version changed| host
  app -->|every ~30 s while open| rt[(KORDIS GTFS-RT<br/>vehicle positions)]
```

No own backend. Location never leaves the phone.

## 2. Containers (C4 level 2)

| Container | Tech | Responsibility |
|---|---|---|
| Pipeline | TypeScript script run daily by GitHub Actions | Download GTFS, validate, filter (tram/trolleybus/bus), precompute trip -> line/headsign/service, stop groups, emit versioned bundle + manifest. Keep last good bundle on failure. |
| Bundle hosting | GitHub Pages | Static files: `manifest.json` (version, validity dates) + compressed bundle. |
| Mobile app | Expo (React Native + TypeScript), Android | Local timetable store, departures engine, real-time delay estimation, favourites, UI. |

## 3. Code map

Where things live today. Names are given without links on purpose: search for the symbol.
"Planned" = agreed in the spec or plan, no code yet.

| Path | Responsibility | Look for |
|---|---|---|
| `src/app/` | Screens and navigation (expo-router: every file is a route). Thin: they read the data hooks and compose named parts from `src/ui/`; no departure logic. | `index.tsx` main screen, `stop/[platformId].tsx` stop detail (routed by platform id, stable across timetables), `favourites.tsx` edit favourites, `about.tsx` attribution |
| `src/engine/` | Pure departure logic: calendar, next departures, rows, applying delays, nearby stops | `departuresAt`, `buildRows`, `buildDetail`, `applyDelay`, `isBoardable`, `nearestPlatformM`, `nearbyGroups`, `arrangeFavourites`, `coverage`, `isStale` |
| `src/realtime/` | Decode GTFS-RT vehicle positions with a small protobuf reader that throws on malformed input. Polls the feed every 30 s while the app is in the foreground, one loop for the whole app; a stale or empty feed counts as no data; a feed that mostly does not match the timetable asks for a new one. Estimates delays conservatively (any doubt means no entry), once for all screens, and only while the data is live | `RealtimeProvider`, `useLiveStatus`, `useDelays` (`RealtimeContext.tsx`), `estimateDelays` (`delay.ts`), `useRealtime`, `tripIndexOf`, `decodeFeed`, `matchRatio`, `isFresh`, `normalizeStopId`; wire format in `pb.ts` |
| `src/data/` | Access to the timetable and favourites. The timetable is stored on the phone and updated from the published bundle; favourites are saved on the phone in their own folder, through the same `FileIo` contract | `useBundle`, `loadLocal`, `checkForUpdate`, `FileIo`; favourites: `favourites.tsx` (provider, `useFavourites`, the import path for all of it), `favouritesReducer.ts`, `favouritesStorage.ts` (`openFavourites`, two slots) |
| `src/ui/` | Components, their data-preparation hooks, Czech labels, clock and location hooks. Parts of one screen or component share a subfolder | `home/` (`useHomeItems`, `HomeList`), `stop/` (`useStopDetail`, `StopDepartures`), `stopCard/`, `addFavourite/`, `editFavourites/`; shared pieces `colors`, `Headsign`, `cardStyles`, `SectionTitle`, `Note`, `FullScreen`, `useToggleSet`, `platformIndex`; `StopCard`, `AddFavouriteSheet`, `FavouriteEditCard`, `DepartureRow`, `DetailLineRow`, `TimetableBanner`, `TimetableWarnings`, `RealtimeStatus`, `DelayedTime`, `ErrorScreen`, `minutesLabel`, `useNow`, `useLocation` |
| `contracts/` | The data contract between pipeline and app: types and constants only | `timetable.ts`: `Bundle`, `Manifest`, `FORMAT_VERSION` |
| `pipeline/` | Convert the GTFS feed into the bundle. Own package and tests (`npm test`, `npm run typecheck`, `npm run lint` inside it). Validates the feed, builds the bundle, validates it and writes it with its manifest (`npm run build-bundle -- --zip <path> --out <dir>`); the download is a workflow step | `publish`, `buildBundle`, `validateFeed`, `validateBundle` |
| `pipeline/spike/` | Throwaway exploration of the KORDIS feed; delete once the real pipeline replaces it | `inventory.ts`, `rt-check.ts` |
| `tests/` | App tests, same subfolders as `src/`; `fixtures/` holds a real GTFS-RT sample | `engine/fixture.ts`, `fixtures/cityBundle.ts`, `fixtures/rt-sample.pb`, `helpers/protobuf.ts` |
| `docs/` | Architecture, decisions, specs | `ARCHITECTURE.md`, `adr/`, `specs/` |
| `.claude/` | Plans, reviews, spike notes, mockups | `plans/`, `reviews/` |
| `.github/workflows/` | CI and the daily bundle publish to GitHub Pages (GitHub requires this location) | `ci.yml`, `bundle.yml` |

### How a departure reaches the screen

1. `useBundle` provides the stored timetable (the root layout shows the splash or the first-launch screen until there is one), `useFavourites` the cards, `useLocation` the position.
2. `useHomeItems` asks `arrangeFavourites` and `nearbyGroups` which cards and platforms to show; `HomeList` renders them.
3. `StopCard` (through `useStopSections`) calls `buildRows` for its platforms only; that reads departures through
   `departuresAt` and corrects them with `applyDelay` when a delay is known.
4. `DepartureRow` turns a row into Czech text using `src/ui/format.ts`.

Real-time runs beside this: the root layout gives `RealtimeProvider` the timetable, its `refresh` and the clock. The
screens read `useLiveStatus` for `RealtimeStatus` in their headers, and `useDelays` (a `DelayMap`) which they pass
down to `buildRows` / `buildDetail`; `DelayedTime` shows the struck-through timetable time.

### Module boundaries

Folders are separate parts that talk through contracts: exported types and functions, never each
other's internals. ESLint (`import/no-restricted-paths` in `eslint.config.js`, and in
`pipeline/eslint.config.js` for the pipeline) enforces this table; change them together. The package ban for `src/engine/` and `contracts/` sees static imports only, so do
not work around it with `require()` or `import()`.

| Folder | May import from |
|---|---|
| `contracts/` | nothing |
| `src/engine/` | `contracts/`; no packages |
| `src/realtime/` | `contracts/`, `src/engine/` |
| `src/data/` | `contracts/`, `src/engine/`, `src/realtime/` |
| `src/ui/` | `contracts/`, `src/engine/` (data arrives through props) |
| `src/app/` | `contracts/` and everything in `src/`; the only place that connects data with components |
| `pipeline/` | `contracts/`; nothing else of the repository, so never `src/` |

- A type used on both sides of a boundary is exported by the folder being imported
  (e.g. `DelayMap` belongs to `src/engine/`, `src/realtime/` produces it).
- Data exchanged between the pipeline and the app is described only in `contracts/`.
- A component in `src/ui/` declares its own props instead of importing a type from `src/data/` or
  `src/realtime/`; actions reach it as callbacks.
- Storage, network and location sit behind a hook or interface, so tests can replace them.

### Rules the code must keep

- `src/engine/` has no React, network, storage or clock access: the current time is a parameter.
- `contracts/` holds types and constants only, and only what both the pipeline and the app use.
- The indices inside a `Bundle` point inside their lists (`isBundle` rejects one where they do not), so code
  reading it may assert them with `!` under `noUncheckedIndexedAccess`.
- The first screen never waits for the network.
- A wrong delay is worse than none: when unsure, show the timetable time.
- An incompatible change of the bundle format raises `FORMAT_VERSION`; an installed app can be
  older than the published bundle, so it must reject an unknown version and keep its last good one. A newer
  version also tells the user to update the app (`appOutdated`).

### Where to change what

| Change | Start in |
|---|---|
| Which departures are shown, sorting, `+N` | `src/engine/rows.ts` |
| Service days, midnight, daylight saving | `src/engine/time.ts`, `src/engine/departures.ts` |
| Texts and time labels | `src/ui/format.ts` |
| Look of a card or row | `src/ui/StopCard.tsx` and `src/ui/stopCard/`, `src/ui/DepartureRow.tsx` |
| What the main screen lists | `src/ui/home/useHomeItems.ts` |
| Fields the phone downloads | `contracts/timetable.ts` first, then both sides |

## 4. Data

- Bundle: only fields the screens use; format decided in the plan (target < 5 MB compressed,
  fast cold load). Versioned; app keeps the previous one until the new one is complete.
- Favourites: local storage on the phone, keyed by platform stop id (`U1234Z2`).
- Nothing else is stored; no accounts, no analytics.

## 5. Quality attributes

- Cold start to favourites visible < 1.5 s on the release APK, offline.
- Real-time is an enhancement: failures degrade to timetable times with an indicator.
- Attribution "Data: KORDIS JMK (CC BY)" in the app.

## 6. Decisions

See [ADR index](adr/README.md).
