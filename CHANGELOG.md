# Changelog

All notable changes to this project are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versioning: [SemVer](https://semver.org/).

## [Unreleased]

### Added
- Project scaffold (2026-12-19)
- Timetable stored on the phone and updated in the background; first-launch download screen with retry
  (replaces the built-in demo timetable)
- Stop detail: all lines of a stop grouped by direction with the next 3 departures (2026-12-21)

### Changed
- Repository layout: app in `src/`, tests in `tests/`, data contract in `contracts/`; import boundaries checked by lint (2026-12-21)

### Fixed
- One row per line and direction, also for short-turn trips (2026-12-21)
- Tapping a stop in a favourite card with several stops opens that stop
- Times are always computed in Prague time, whatever zone the phone is set to
- Departures on the night summer time starts; warning when the timetable is not valid yet
- Location: no stale position after returning to the app, no repeated "turn on location" dialog
