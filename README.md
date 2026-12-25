# RangeLine

RangeLine is an interactive GMRS radio coverage planner featuring terrain-aware range estimates, point-to-point path analysis, equipment comparisons, and field test logging. Designed for beginners and experienced radio operators alike.

[Open RangeLine on GitHub Pages](https://jeffthomasiii.github.io/rangeline/)

## Run v0.7.0 locally

The editable app lives in `dist/`. No package installation or build step is required. From the repository root, run the following with Python 3.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [localhost](http://127.0.0.1:8080). GitHub Pages serves the repository root on `main`. The root `index.html` loads the same CSS, JavaScript and images from `dist/`. Keep the two HTML entry points in sync when changing markup or asset versions. The original ChatGPT site is deployed separately.

## Explore the planner

Use the appearance icon beside **?** for Light, Dark or System Default. The choice stays in this browser. Select a radio row to change the preset or edit its settings.

- Choose Quick or Advanced in Coverage. Use **How it works** to inspect the assumptions and calculations for the current setup.
- Check a route in Path Analysis, then change one setting in Compare.
- Record observations in Field Tests. Open **?** for About, terms and the guided tour.

Choose **Coverage → Via Repeater → + Add repeater** to save a site in this browser. Use public or approximate coordinates appropriate for online map and terrain requests. Site records do not sync between devices. Access labels are personal notes. Verify permission independently.

Path Analysis checks both directions between each radio and the repeater. Compare → Routes uses the lowest margin across all required directions. Leave unknown site details blank. A published radius is a reference and does not substitute for missing technical data.

 Terrain samples can miss obstacles. Confirm two-way contact in the field and keep another way to reach help.

## Data and privacy

Maps, search and elevation require external services. The app requests map tiles from Esri or OpenStreetMap, searches via Nominatim and checks elevation via Open-Meteo or AWS terrain tiles. Review the first-use terms for details.

Saved setups, comparisons, terms acceptance and logs stay in browser storage for each origin. Changing domains or local ports starts a separate set of records. Export logs from the original site for backup. Keep exported JSON private because it contains coordinates.

## Development checks

```sh
node --check dist/app.js
node --check dist/relay.js
node --check dist/welcome.js
node tests/relay.cjs
```

Use a fresh browser profile to check first use. Test Skip, Replay and Finish, then reload to confirm acceptance persists. Check both setup modes, terrain fallback, and a sample field record after refreshing. See [CHANGELOG.md](CHANGELOG.md) for version history.

## License

Copyright © 2026 Jeff Thomas III. The source code is available under the [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0/). See [LICENSE](LICENSE) for the licensing notice and additional public-app permission.
