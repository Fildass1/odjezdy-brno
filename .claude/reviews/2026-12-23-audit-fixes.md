# Adversarial review: audit leftovers

- Date: 2026-12-23
- Range: `main...chore/audit-fixes`
- Spec: [MVP](../../docs/specs/2026-12-19-mvp.md)

## Round 1

| # | Severity | Finding | Status |
|---|---|---|---|
| F1 | important | `DepartureRow` and `DetailLineRow` each wrote the departure texts and computed the minutes. | Fixed in `8e97f8a`: both use helpers in `src/ui/format.ts`. |
| F2 | minor | The empty-favourites hint with its condition, and the "boardable platform" rule, each existed twice. | Fixed in `8e97f8a`: `noFavouritesHint`, and `isBoardable` in `src/engine/`, also used by the engine itself. |
| F3 | - | `useNow` and `useLocation` tests captured `AppState` by hand. | Fixed in `f0bbe07`: shared helper in `tests/helpers/appState.ts`. |
| F4 | - | Pipeline defined the route types twice; a test re-implemented `allRows`. | Fixed in `0d1a265`: `VEHICLES` in `pipeline/src/vehicles.ts`, `allRows` exported from `gtfs/read.ts`. |
| F5 | - | Distance to the nearest platform was computed in three places. | Fixed in `8e97f8a`: `nearestPlatformM` in `src/engine/nearby.ts`. |
| F6 | - | A check that found nothing newer returned to the first hint without saying so. | Fixed in `d505849`: the warning says there is no newer timetable yet. |
| F7 | - | `TimetableWarnings` typed `status` as `string`. | Fixed in `d505849`: literal union; a renamed status fails typecheck (tried). |

Also in this round: the brand colour, written out in several files, is now `BRAND` in `src/ui/colors.ts`.

## Round 2

Both fixed with a failing test first, in the commit that adds this report.

| # | Severity | Finding | Status |
|---|---|---|---|
| N1 | minor | An expired timetable still said to connect to the internet right after a successful check found nothing newer. | Fixed: the title drops that advice then. |
| N2 | minor | The spoken "vehicle, line, direction" text was built in both departure rows. | Fixed: `lineSpoken` in `src/ui/format.ts`. |

Not verified: nothing was tried on a device or emulator.
