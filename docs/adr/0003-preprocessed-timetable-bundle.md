# ADR-0003: Preprocess GTFS into a compact bundle with a scheduled GitHub Actions job

- Status: Accepted
- Date: 2026-12-19
- Deciders: Filip (+ Claude as advisor)

## Context and problem
KORDIS static GTFS is ~10 MB zipped / ~60 MB unpacked, updated weekly, and sometimes
malformed (on 2026-12-18 it had no `trips.txt`). Parsing it on the phone is slow and fragile.
The first screen must render in < 1.5 s offline. The mapa.idsjmk.cz departures API is not an
option (automated downloading is forbidden).

## Considered options
1. **Scheduled pipeline (GitHub Actions, daily) -> validated, filtered, compact bundle
   published from the public repo (Pages/Releases); app downloads it when the version
   changes** - fast app, free, last-good policy possible.
2. **Parse raw GTFS on the phone** - no infrastructure, but slow, large downloads over mobile
   data, every feed defect hits the app directly.
3. **Own backend API computing departures** - flexible, but a server to run and pay for,
   and the app would depend on the network for the first screen.

## Decision
Option 1. The pipeline keeps the last good bundle when validation fails and fails loudly.
Real-time vehicle positions (GTFS-RT, ~180 kB) are fetched by the app directly from KORDIS.

## Consequences
- Positive: instant offline first screen, small downloads, defects caught before the phone.
- Negative: a pipeline to maintain; bundle format is our own contract between pipeline and app.
- Follow-ups: data spike proves correct departures without `trips.txt` (go/no-go gate).
