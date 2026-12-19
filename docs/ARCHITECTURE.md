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

## 3. Key modules (app)

| Module | Responsibility | Depends on |
|---|---|---|
| bundle store | Download (atomic swap), keep and query the local timetable | storage lib |
| departures engine | Next departures per platform+line+headsign for a time window, calendar-aware, past-midnight aware | bundle store |
| realtime | Fetch + decode GTFS-RT, keep only relevant vehicles, estimate delay conservatively | bundle store |
| favourites | Named cards of platform entries, persisted locally | storage lib |
| location | Current position, nearby stop groups within 800 m | bundle store |
| UI | Main screen (cards), stop detail (by line), favourite editor, info/attribution | all above |

The departures engine and delay estimation are pure logic with unit tests, separate from UI.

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
