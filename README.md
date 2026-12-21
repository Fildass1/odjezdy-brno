# odjezdy-brno

Fast glance at the next tram, trolleybus and bus departures from my favourite and nearby stops in Brno (Android, Expo).

## Timetable data

Data: KORDIS JMK (CC BY), from their [GTFS feed](https://kordis-jmk.cz/gtfs/gtfs.zip).

Every night [a GitHub Actions job](.github/workflows/bundle.yml) downloads the feed, keeps trams,
trolleybuses and buses around Brno, and publishes a compact bundle on GitHub Pages:
<https://fildass1.github.io/odjezdy-brno/manifest.json> names the current bundle. The bundle version is
a hash of its content, so the app downloads it only when something in it changed.

Before anything is published, [the pipeline](pipeline/src/validate.ts) checks that the feed has the files
and columns it needs, that the bundle covers today and the next 7 days, that it is not suspiciously small, that it stays under
5 MB compressed and that trams, trolleybuses, buses and a few busy stops keep running on each of those days. If a check fails, the job fails and the previous bundle
stays published.

GitHub switches the nightly schedule off after 60 days without any activity in the repository and e-mails
the owner about it. To turn it back on, open **Actions -> Timetable bundle** on GitHub and press
**Enable workflow** (or `gh workflow enable bundle.yml`), then **Run workflow** once to publish right away.

Build it locally: `npm ci` in `pipeline/`, then `npm run build-bundle -- --zip <gtfs.zip> --out <dir>`
with absolute paths.

## Docs

- [Architecture](docs/ARCHITECTURE.md)
- [Specs](.claude/specs/) - what we build and acceptance criteria
- [Decisions (ADR)](docs/adr/README.md)
- [Plans](.claude/plans/) - implementation plans
- [Reviews](.claude/reviews/) - adversarial review reports
- [Changelog](CHANGELOG.md)
