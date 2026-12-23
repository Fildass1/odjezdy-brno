# Changelog

All notable changes to this project are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versioning: [SemVer](https://semver.org/).

## [Unreleased]

### Added
- Project scaffold (2026-12-19)
- Delays from the vehicle positions: a late or early departure shows the timetable time struck through in red with
  the corrected time and minutes, and screen readers say it in words. Shown only when the estimate is certain
- Real-time feed checked every 30 s while the app is open; the main screen and stop detail show when it was last
  updated, or "bez živých dat". A feed that does not match the timetable triggers a timetable check
- Daily timetable bundle from the KORDIS GTFS feed, validated and published on GitHub Pages (2026-12-21)
- Timetable stored on the phone and updated in the background; first-launch download screen with retry
  (replaces the built-in demo timetable)
- Stop detail: all lines of a stop grouped by direction with the next 3 departures (2026-12-21)
- Warning on the main screen and stop detail when the timetable has not been updated for over three weeks
- The timetable is checked again on return to the app (at most hourly), and by tapping the old-timetable warning
- Favourites: add from the stop detail (☆), rename, reorder, delete; saved on the phone. A card says when its
  platform is gone from the timetable. The built-in demo card is removed, a fresh install starts empty

- A message that the app needs to be updated when the published timetable has a newer format; the stored
  timetable keeps working
- The old-timetable warning shows that a download is running or has failed, and ignores taps while it runs; after a check that finds nothing newer it says so

### Changed
- Tooling: Prettier formatting checked in CI, type-aware lint for `pipeline/` and promise/switch rules for the
  app, weekly grouped Dependabot updates (2026-12-22)
- Repository layout: app in `src/`, tests in `tests/`, data contract in `contracts/`; import boundaries checked by lint (2026-12-21)

### Fixed
- About shows the version and validity dates of the timetable on the phone
- A damaged favourites copy is kept aside and reported instead of silently showing an older list
- Clearing a favourite's name keeps the old name instead of its first letter
- Android cloud backup of the app data is off, so favourites really stay on the phone
- Stop detail: "další spoj" for a first departure over an hour away, directions with the same name told apart,
  a note instead of an empty screen, spoken and shown times agree
- One row per line and direction, also for short-turn trips (2026-12-21)
- Tapping a stop in a favourite card with several stops opens that stop
- Times are always computed in Prague time, whatever zone the phone is set to
- Departures on the night summer time starts; warning when the timetable is not valid yet
- Location: no stale position after returning to the app, no repeated "turn on location" dialog
