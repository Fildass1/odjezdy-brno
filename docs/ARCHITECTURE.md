# Architecture - odjezdy-brno

Keep this short and current. Update it in the same commit as any ADR that changes it.
Product requirements: [MVP spec](specs/2026-12-19-mvp.md). Guiding principle: **speed through
minimal data**.

## 1. Context (C4 level 1)

```mermaid
flowchart LR
  user([Filip on Android]) --> app[odjezdy-brno app]
  gha[GitHub Actions pipeline] -->|daily: download + validate| gtfs[(KORDIS static GTFS<br/>kordis-jmk.cz/gtfs/gtfs.zip)]
  gha -->|publish compact bundle| host[(GitHub Pages / Releases<br/>public repo)]
  app -->|on start, if version changed| host
  app -->|every ~30 s while open| rt[(KORDIS GTFS-RT<br/>vehicle positions)]
```

No own backend. Location never leaves the phone.

## 2. Containers (C4 level 2)

| Container | Tech | Responsibility |
|---|---|---|
| Pipeline | Script run by GitHub Actions (language chosen in the plan) | Download GTFS, validate, filter (tram/trolleybus/bus), precompute trip -> line/headsign/service, stop groups, emit versioned bundle + manifest. Keep last good bundle on failure. |
| Bundle hosting | GitHub Pages or Releases | Static files: `manifest.json` (version, validity dates) + compressed bundle. |
| Mobile app | Expo (React Native + TypeScript), Android | Local timetable store, departures engine, real-time delay estimation, favourites, UI. |

## 3. Code map

Where things live today. Names are given without links on purpose: search for the symbol.
"Planned" = agreed in the spec or plan, no code yet.

| Path | Responsibility | Look for |
|---|---|---|
| `app/` | Screens and navigation (expo-router: file name = route). Thin, no departure logic. | `index.tsx` main screen, `stop/[group].tsx` stop detail (placeholder), `about.tsx` attribution |
| `src/engine/` | Pure departure logic: calendar, next departures, rows, applying delays, nearby stops | `departuresAt`, `buildRows`, `buildDetail`, `applyDelay`, `nearbyGroups`, `arrangeFavourites` |
| `src/realtime/` | *Planned.* Fetch + decode GTFS-RT, estimate delays conservatively | - |
| `src/data/` | Access to the timetable and favourites. Both are temporary in-memory demos; persistent stores are planned behind the same hooks | `useBundle`, `useFavourites` |
| `src/ui/` | Components, Czech labels, clock and location hooks | `StopCard`, `DepartureRow`, `minutesLabel`, `useNow`, `useLocation` |
| `src/dev/` | Synthetic demo timetable until the pipeline exists | `demoBundle` |
| `shared/` | The data contract between pipeline and app: types and constants only | `Bundle`, `Manifest`, `FORMAT_VERSION` |
| `pipeline/` | *Planned.* Download, validate and convert GTFS into the bundle. Holds only a real-time sample now | `rt-sample.pb` |
| `scripts/spike/` | Throwaway exploration of the KORDIS feed, not used by the app | - |
| `.github/workflows/` | CI; the daily pipeline job is planned (GitHub requires this location) | `ci.yml` |

### How a departure reaches the screen

1. `useBundle` provides the timetable, `useFavourites` the cards, `useLocation` the position.
2. `arrangeFavourites` and `nearbyGroups` choose which cards and platforms to show.
3. `StopCard` calls `buildRows` for its platforms only; that reads departures through
   `departuresAt` and corrects them with `applyDelay` when a delay is known.
4. `DepartureRow` turns a row into Czech text using `src/ui/format.ts`.

### Rules the code must keep

- `src/engine/` has no React, network, storage or clock access: the current time is a parameter.
- `src/engine/` never imports from `src/ui/`, `src/data/` or `app/`.
- `shared/` imports nothing and holds only what both the pipeline and the app use.
- The app and the pipeline never import each other; they meet only in `shared/`.
- The first screen never waits for the network.
- A wrong delay is worse than none: when unsure, show the timetable time.
- An incompatible change of the bundle format raises `FORMAT_VERSION`; an installed app can be
  older than the published bundle, so it must reject an unknown version and keep its last good one.

### Where to change what

| Change | Start in |
|---|---|
| Which departures are shown, sorting, `+N` | `src/engine/rows.ts` |
| Service days, midnight, daylight saving | `src/engine/time.ts`, `src/engine/departures.ts` |
| Texts and time labels | `src/ui/format.ts` |
| Look of a card or row | `src/ui/StopCard.tsx`, `src/ui/DepartureRow.tsx` |
| Fields the phone downloads | `shared/bundle-format.ts` first, then both sides |

### Agreed target layout (2026-12-21, not moved yet)

One repo with simple folders, no workspace packages: `src/` (app, including `src/app/` routes),
`tests/` (app tests), `pipeline/` (data acquisition + its own tests), `shared/` (contract),
`docs/` (architecture, ADRs), `.claude/` (specs, plans, reviews, spikes, mockups).
Until the move happens, put new files where the code map above says.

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
