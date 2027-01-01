# Trackable Path

**Portable, local-first cycling route builder** — create custom loops and one-way rides with contextual address suggestions, elevation profile, surface and traffic analysis, trail difficulty, OpenStreetMap terrain warnings, interactive map, PNG, GPX/KML/TCX and local itinerary files.

[![Trackable Path — route description, waypoints and surface analysis](docs/screenshots/results-overview.png)](docs/screenshots/results-overview.png)

Trackable Path builds custom cycling itineraries: a **loop** (start = finish) or a **one-way** route (start ≠ finish), respecting the requested distance within ±15% (preferably within ±10%) and avoiding avoidable out-and-back spurs. It runs entirely in your browser from a local folder or USB drive — **no account, no signup, no subscription, no installer, no app server and no telemetry**.

> **Local-first, not fully offline:** the app itself loads from `file://` without installation, and saved `.tproute.json` itineraries can be reopened offline with their saved relief PNG. An internet connection is required to generate new routes, look up places, retrieve elevation/terrain data and load interactive map tiles.

## Download

The latest release is available from the GitHub Releases page:

**https://github.com/Yac79/trackable-path/releases/latest**

Download the portable ZIP (`Trackable_Path_vX.Y.Z_portable.zip`), extract the whole folder and launch:

- **Windows:** double-click `Start_Trackable_Path.bat`
- **Linux Mint / Debian:** run `Start_Trackable_Path.sh` (for example `bash Start_Trackable_Path.sh`, or `chmod +x Start_Trackable_Path.sh` then `./Start_Trackable_Path.sh`)
- **Any supported browser:** open `index.html` directly

Nothing is installed. You can copy the whole `Trackable_Path` folder onto a USB drive and use it on another PC.

### Verify the download (SHA-256)

Each release lists the **SHA-256** of the portable ZIP next to the download and attaches a `SHA256SUMS.txt` file. Verify the archive before extracting:

PowerShell (Windows):

```powershell
Get-FileHash .\Trackable_Path_vX.Y.Z_portable.zip -Algorithm SHA256
```

Linux / macOS:

```bash
sha256sum Trackable_Path_vX.Y.Z_portable.zip
```

The printed hash must match the value in the release page and in `SHA256SUMS.txt`.

## Screenshots

| Planning form | Contextual address suggestions |
|---|---|
| ![Planning form](docs/screenshots/planning-home.png) | ![Address suggestions near the start point with distinct street, house and place icons and locality labels](docs/screenshots/autocomplete-suggestions.png) |

| Surface, terrain warnings and elevation profile | Profile playback |
|---|---|
| ![Surface, terrain warnings and elevation profile](docs/screenshots/profile-terrain.png) | ![Elevation profile during playback with active playbar, tooltip and live readout](docs/screenshots/profile-playback.png) |

| Route map — Relief | Route map — Hybrid (satellite + labels) |
|---|---|
| ![Route map in Relief mode with route, waypoints, legend and PNG download](docs/screenshots/route-map.png) | ![Route map in Hybrid mode with satellite imagery, place labels, route, waypoints and legend](docs/screenshots/route-map-hybrid.png) |

| GPX, KML and TCX tracks — light | GPX, KML and TCX tracks — dark |
|---|---|
| ![Light theme GPX, KML and TCX tracks with the Download TCX course button, cue count and local itinerary file box](docs/screenshots/gpx-local-file.png) | ![Dark theme GPX, KML and TCX tracks with the Download TCX course button, cue count and local itinerary file box](docs/screenshots/gpx-tcx-dark.png) |

| Dark theme profile with terrain overlay | In-app Quick Guide — Start |
|---|---|
| ![Dark theme elevation profile with terrain overlay](docs/screenshots/profile-terrain-dark.png) | ![In-app Quick Guide, Start tab, with safety note and eight tabs](docs/screenshots/quick-guide.png) |

In-app Quick Guide — About Trackable Path, credits and donations:

![In-app Quick Guide About tab with credits, services, Bitcoin and Lightning donation addresses](docs/screenshots/quick-guide-about.png)

*Hybrid map view: Esri World Imagery with Esri World Boundaries and Places labels; map data © OpenStreetMap contributors.*

## What it does

- **Route planning:** loops and one-way rides, **15–300 km**, distance tolerance ±15% (preferred ±10%), waypoints every 5–10 km, optional area of interest and desired elevation.
- **Contextual address suggestions:** while typing, suggestions are gently biased toward the chosen start point or area (Photon location bias; other cities remain in the list). Same-named streets are distinguishable by locality and postcode (e.g. `Via Carlo Marx, Roncocesi, Reggio Emilia` vs `Via Carlo Marx, Pieve Modolena, Reggio Emilia`), nearby OSM segments of the same street are grouped, and results have clear icons — street sign for streets, house for house numbers, map pin for places, mountains for areas and magnifier for the exact-address search — with localized labels in English and Italian.
- **Bike profiles:** road racing, road, touring, city/trekking, e-bike, all-road/light gravel, gravel, MTB, MTB trail/enduro, plus a **custom bike** with name and ideal unpaved percentage.
- **Trail difficulty S0–S6:** per-bike allowed levels (maximum-level chips + **No S**); candidates containing classified ways above the allowed levels are discarded. The elevation profile always shows the S band (or a full grey S.N/A band when unclassified/not allowed/unavailable).
- **Smart candidate search:** the planner evaluates multiple candidate routes, prefers clean loops without out-and-back spurs, adds compatible-distance search when the S limit blocks the requested distance, and enforces a **cycling legality filter** (motorways, trunk roads, motorroads and prohibited bicycle/access ways are excluded; `bicycle=dismount` is allowed).
- **Five output sections:**
  1. **Route description** — bike, length, direction, areas, highlights, surface and difficulty.
  2. **Main waypoints** — ordered list with km, names and area tags.
  3. **Surface and difficulty** — surface bar and legend, traffic/cycleway data, elevation gain, max elevation, estimated time, terrain warnings, allowed S levels and **interactive elevation profile**.
  4. **Route map** — interactive Leaflet map (Relief, Satellite, Hybrid) plus **PNG download**, and manual spur editing for loops.
  5. **GPX, KML and TCX tracks** — GPX every 10 m, **TCX course** with turn-by-turn `CoursePoint` cues (turn type, street names where available, roundabout exits) for Garmin devices and compatible apps, light KML for Google My Maps, full KML for Google Earth and compatible devices, plus a **local itinerary file** box.
- **Turn-by-turn course export (TCX):** after the route is chosen, the app reads the manoeuvres along the final track through Valhalla `trace_route` (turn type, street names where available, roundabout exit count) without recalculating the route, and builds a TCX course with `CoursePoint` cues. If the service is unavailable, approximate cues are derived from the track geometry offline (no street names). The cues are stored in the local itinerary file, so TCX export works offline too. GPX and KML are unchanged; apps that do not read TCX can still follow the GPX track or recalculate it.
- **Elevation profile tools:** distance/elevation/gradient/surface/S tooltip, steepest-section bands and badges, zoom/pan, and **playback** (Play/Pause, Stop, Loop, speed 0.25×–4×) synchronized with a dot on the map.
- **OpenStreetMap terrain warnings:** objective warnings read from OSM way tags — `smoothness` (bad/very_bad/horrible/very_horrible/impassable) and `ford=yes` as warnings; `tracktype` grade3–5, `surface` mud/sand/grass/ground, `bicycle=dismount` ≥ 200 m, `sac_scale`, `seasonal` and `access:conditional` as info. They are the same for every bike and never block a route. An optional profile overlay (off by default) draws hatched bands from the top of the chart down to the profile line and adds a terrain row to the tooltip.
- **Local itinerary snapshots (`.tproute.json`, schema 2):** **Save itinerary** downloads a versioned JSON snapshot of the calculated route (route, track, waypoints, surface, traffic, trail difficulty, terrain warnings, turn manoeuvres, OpenStreetMap way tags, relief PNG and data for manual spur editing). **Open itinerary** restores all 5 sections, profile, terrain toggle, local PNG/GPX/KML/TCX downloads and spur editing **without recalculating the route** — no routing, geocoding, OSM or map-image requests. Older schema 1 snapshots still open and receive geometric cues (no street names) for TCX. In Chrome/Edge/Chromium the save dialog lets you choose folder and filename; cancelling downloads nothing. Invalid, damaged or newer-version files are refused with a clear message.
- **Manual spur editing:** for loops, **Edit spurs** highlights removable out-and-back spurs on the map and in a list; start/finish access spurs are protected. Cut a spur without new routing, with multi-step **Undo last edit** and **Restore original**.
- **Interface:** English (default) and Italian, metric/imperial units and light/dark theme independent; responsive layout; 8-tab in-app quick guide with About, credits and copy buttons for donations.
- **No tracking, no account, no paid tier.** The app is static HTML/CSS/JS; preferences stay in the browser and itineraries stay on your device.

## What it does not do

- **It is not a fully offline router or offline map app.** Creating a new itinerary requires internet access to third-party public services; interactive maps and Satellite/Hybrid tiles also require internet. Opening the app, reopening saved `.tproute.json` snapshots, viewing their saved relief PNG and exporting their GPX/KML/TCX files work without network.
- **No account, signup, cloud sync, community comments or backend.** There is no Trackable Path server; nothing is uploaded to the author.
- **No in-app GPS navigation, live tracking or native mobile app.** Playback is a preview of the elevation profile and map position, not turn-by-turn guidance inside Trackable Path. Turn cues are exported for third-party navigation apps/devices.
- **Turn-by-turn export depends on the app.** TCX courses with turn cues are intended for Garmin devices and apps that support TCX courses; other apps may follow the GPX track (often with cues derived from geometry) or recalculate the route, which can differ from the Trackable Path route. No single file format guarantees street-level instructions in every app; always check the route on site.
- **Routes are suggestions, not guarantees.** Third-party routing data, OpenStreetMap tags and surface/terrain classifications can be incomplete or outdated; legality, access rules, surfaces, warnings and road conditions may change. Always check the route on site and follow local rules and signs.
- **Saved itineraries are historical snapshots.** Opening a `.tproute.json` does not recalculate it; roads, restrictions, surfaces and warnings may have changed since it was saved. Regenerating is always an explicit user action.
- **No macOS/Safari claim.** The app has been verified on Windows (Chrome, Edge, Brave) and Linux Mint (Brave, Brave Origin, Firefox); Chrome/Chromium on Linux was not tested separately and macOS/Safari were not tested.
- **Depends on public third-party services.** If a service is unavailable or rate-limited, generation may be slower, switch to the backup engine, or fail with an explanatory message. No API keys are bundled.

## How to run

### From the portable release

1. Download and extract the ZIP (folders must stay together).
2. Windows: double-click `Start_Trackable_Path.bat` (opens Microsoft Edge in app-window mode; if Edge is not found it opens the default browser).
3. Linux Mint/Debian: run `bash Start_Trackable_Path.sh` or `./Start_Trackable_Path.sh` (it tries Brave, Brave Origin, Chromium, Chrome or Edge in app-window mode, then falls back to `xdg-open`/default browser).
4. Or simply open `index.html` in Chrome, Edge, Brave or Firefox.
5. An internet connection is required for route generation, place lookup and map tiles.

### From source

There is no build step. The repository root is the app: open `index.html`, or use the launchers. Keep `css/`, `js/`, `Logo/`, `vendor/` and `dati/` beside `index.html`.

## Browser support

| Platform | Browser | Status |
|---|---|---|
| Windows 10/11 | Chrome, Edge | Verified (automated headless tests + portable copy) |
| Windows 10/11 | Brave | Verified manually |
| Linux Mint (Debian-based) | Brave, Brave Origin | Verified manually |
| Linux Mint (Debian-based) | Firefox | Verified manually |
| Linux Mint / Debian | Chrome / Chromium | Not explicitly tested (same Chromium engine as Brave/Brave Origin) |
| macOS / Safari | — | Not tested; no compatibility claim |

Notes:

- Chromium browsers support the native save dialog (`showSaveFilePicker`) used by **Save itinerary**; Firefox falls back to its standard download flow.
- On Linux, Snap/Flatpak browsers may need filesystem permissions to access app folders outside your home directory (for example USB drives).
- File opening, map tiles and routing require internet as described above.

## Privacy, data flow and portability

- **Portable:** plain HTML/CSS/JS; no installer, no server, no build tooling and no Python required for the app. Launchers use standard system tools; the Linux launcher uses `python3` for URL encoding when present and falls back to `sed`.
- **Local preferences:** language, units and theme are stored in the browser's `localStorage`; a saved custom bike is stored locally in `dati/bici_personalizzata.js` only when you explicitly save it. Itinerary snapshots are local files.
- **No telemetry or analytics:** no tracking scripts, no account system and no app-owned backend.
- **Direct third-party requests:** when you plan a route or view maps, your browser sends the necessary requests directly to public third-party services. The author does not receive or store them. Their own terms and privacy policies apply. Address suggestions may include the coordinates of the start point or area you already chose as an optional location bias for Photon; no GPS permission or device location is requested.

Main services used (without API keys):

- **BRouter** — primary route calculation, surface, elevation and way tags: <https://brouter.de/brouter>
- **OSRM** — routing/distance tables and backup route: <https://routing.openstreetmap.de/>
- **Valhalla** — elevation, backup route attributes/way IDs and turn-by-turn cues along the final track (`trace_route`): <https://valhalla1.openstreetmap.de/>
- **OpenStreetMap API** — way tags such as `mtb:scale` and terrain tags: <https://api.openstreetmap.org/>
- **Nominatim** — place lookup: <https://nominatim.openstreetmap.org/>
- **Photon** — address/place autocomplete and geocoding (with optional location bias toward the chosen start/area): <https://photon.komoot.io/>
- **Open-Meteo Geocoding** — place suggestions: <https://geocoding-api.open-meteo.com/>
- **BigDataCloud** — reverse geocoding: <https://www.bigdatacloud.com/>
- **Esri World Street Map / World Imagery / World Boundaries and Places** — map tiles: <https://www.esri.com/>
- **OpenTopoMap** — alternative relief tiles: <https://opentopomap.org/>
- **Leaflet** — bundled locally in `vendor/leaflet/`, no CDN: <https://leafletjs.com/>

## Tests

Open `tests/tests.html` in a modern browser: the page runs the local unit suite and shows the result (expected: **PASS 658/658**). No installation is needed. The suite covers configuration, routing helpers, legality, trail difficulty, terrain warnings, elevation chart, playback, itinerary snapshot/validation, turn cues and TCX export, contextual address suggestions, i18n and more.

A minimal manual checklist is also useful after changes:

1. Generate a loop on a real area; check all 5 sections, profile and map.
2. Type `via carlo marx` with and without a chosen start point; check local-first suggestions, distinct locality labels and icons.
3. Toggle **Show on profile** for terrain warnings and inspect bands/tooltip.
4. Save an itinerary, reload the page, open the `.tproute.json` offline and verify sections/profile/static map and TCX export.
5. Download PNG, GPX, KML and TCX; check the turn cues and open the GPX/TCX in compatible apps.

## Project structure

```text
Trackable_Path/
├─ index.html                  app shell, form, guide and output sections
├─ css/styles.css              light/dark UI styles
├─ js/                         config, i18n, providers, planner, report, chart, map, turn cues/TCX, itinerary file, app
├─ Logo/                       active logo assets only
├─ vendor/leaflet/             local Leaflet 1.9.4 distribution + license
├─ dati/bici_personalizzata.js default custom-bike file (null)
├─ tests/                      local unit tests and harness
├─ docs/screenshots/           README screenshots
├─ GUIDA_RAPIDA.md             Italian quick guide
├─ QUICK_GUIDE_EN.md           English quick guide
├─ Start_Trackable_Path.bat    Windows launcher (Edge app mode)
├─ Start_Trackable_Path.sh     Linux Mint/Debian launcher
├─ LICENSE                     GNU GPL v3
├─ NOTICE                      third-party notices
└─ CHANGELOG.md                public release history
```

## Limitations and disclaimer

- Route generation depends on public services and OpenStreetMap data; results can vary and may be unavailable during outages or rate limits.
- Address suggestions depend on Photon/Open-Meteo availability and OpenStreetMap tagging; proximity bias is a soft ranking preference, not a guarantee that the desired street is local.
- The legality filter is a safety aid based on tags returned by routing services; it cannot detect every local restriction or temporary closure.
- Terrain warnings and trail-difficulty data depend on OpenStreetMap tagging completeness. Inspect the route and verify on site.
- Turn cues depend on Valhalla `trace_route` and OpenStreetMap data; when unavailable, cues are derived approximately from track geometry without street names. TCX course support and behaviour vary by app/device; trackable-path cannot guarantee turn-by-turn prompts in every app.
- Saved `.tproute.json` files are snapshots and are not recalculated; do not rely on them as current navigation data.
- The app has no native installer/executable: the launchers simply open the local web app in a browser. Windows SmartScreen may warn about downloaded `.bat`/`.sh` files from the internet; inspect the short scripts or choose "Run anyway"/equivalent after verifying the release hash.
- macOS/Safari and Linux Chrome/Chromium have not been explicitly tested.

## Credits and support

Crafted by **Ya³c** — <https://github.com/Yac79>

Optional voluntary donations — **no goods, services, support or license are provided in exchange**:

**Bitcoin (onchain)**

```text
bc1qegh76fj6e7jew4vuvt2ga0ugmu3yzqmtxjuxnk
```

**Lightning Network (Lightning address)**

```text
albatross@cake.cash
```

The same addresses, with copy buttons, are available in the app under **Quick guide → About Trackable Path** and in the footer.

Third-party credits and licenses are collected in [`NOTICE`](NOTICE) and [`vendor/leaflet/LICENSE`](vendor/leaflet/LICENSE).

## License

Trackable Path is distributed under the **GNU General Public License v3.0** — see [`LICENSE`](LICENSE). Third-party components and data remain under their own licenses and terms; see [`NOTICE`](NOTICE).

Repository: **https://github.com/Yac79/trackable-path**
