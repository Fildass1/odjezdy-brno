# Real-time trip ids do not match the static timetable (2026-12-23)

**Status: blocks Tasks 10-11. Decision needed before any of it is merged.**

## Finding
Live `gtfsReal.dat` against the published bundle `60c349e41e97` (18:00 Prague): of 501 fresh vehicles whose trip id
and reported stop are both in the bundle, only **9** report a stop that is on that trip (2 on a trip running today).
The review also saw 26 of 1404 against the full GTFS of that day. The ids exist but name different trips, so the
"< 50 % known ids" mismatch rule cannot see it. The 2026-12-19 spike checked only that ids exist, not stops.

## Possible other source (probed, not designed)
`wss://gis.brno.cz/geoevent/ws/services/Kordis_stream/StreamServer/subscribe` (data.brno.cz open data) answered
without a token: 737 messages in 12 s with `LineName`, `Course`, `LastStopID`, `FinalStopID`, `Delay` (minutes),
`TimeUpdated`, position. Open questions: licence and attribution, server-side filtering (the unfiltered volume is
too high for a phone), stability of this address (the newer `stream_kordis_26` asks for a token on its REST info
and refused the subscription), how to match a vehicle to a departure.
The ArcGIS layer `Hosted/KAM_pohyb_vozidel_mhd` is stale (January 2025).

## Open review findings on this branch (not fixed: they depend on the source)
- Mismatch ratio is taken over the whole region, not only vehicles in the bundle's area.
- A vehicle less than a minute late drops its departure at the scheduled second.
- A vehicle waiting at a mid-route stop is shown as early.
- An on-time report does not count as disagreeing with a late one.
- A second departure in the past reads "+-1".
- Delays are recomputed with a linear pattern search for every vehicle every 15 s.
- The 120 s limit can stretch to 135 s; screen reader order of later delayed departures; repeated clock time in the
  stop detail; the 3 h run limit has no test that can fail.
