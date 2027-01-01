# Changelog

Public release highlights for Trackable Path. The app's in-app guide
(**What's new**) and the GitHub Releases page contain the detailed release
notes for each version.

## v1.42.0

- **Contextual address suggestions:** suggestions are gently biased toward the chosen start point (Finish field) or the chosen area (start field) using Photon location bias (`zoom=8`, `location_bias_scale=0.2`); other cities remain in the list, and Open-Meteo places receive a soft proximity boost.
- **Clearer same-named streets:** labels now include locality/frazione, postcode and house number where available (e.g. `Via Carlo Marx, Roncocesi, Reggio Emilia`), nearby OpenStreetMap segments of the same street in the same city/postcode are grouped, duplicate locality labels are removed, and suggestion details are localized in English and Italian.
- **New suggestion icons:** distinct clear icons for streets (street sign), house numbers (house), places (map pin), areas (mountains) and exact-address search (magnifier), with a visible icon well and fixed SVG scoping inside input fields.
- 13 new unit tests (total **658**).

## v1.41.0

- **Turn-by-turn TCX course:** section 5 becomes **GPX, KML and TCX tracks** and adds **Download TCX course**.
- After the route is chosen, Trackable Path reads manoeuvres along the final track through Valhalla `trace_route` (turn type, street names where available, roundabout exits) without recalculating the route, and builds a TCX course with `CoursePoint` cues for Garmin devices and compatible apps.
- If the turn-cue service is unavailable, approximate cues are derived from the track geometry offline (no street names).
- **Local itinerary schema 2:** `.tproute.json` stores the manoeuvres and cue source, so TCX export works offline too. Schema 1 files still open and receive geometric cues.
- GPX and KML files are unchanged; apps without TCX support can follow the GPX track or recalculate it.
- 23 new unit tests (total **645**).

## v1.40.2

- Windows launcher renamed to **`Start_Trackable_Path.bat`** with English title/messages.
- New **`Start_Trackable_Path.sh`** launcher for Linux Mint/Debian (Brave, Brave Origin, Chromium, Chrome, Edge in app-window mode; default browser fallback).
- In-app and MD quick guides updated with Windows/Linux launch instructions and supported browsers.

## v1.40.1

- **Save itinerary** now opens the system save dialog first (Chrome/Edge/Chromium), so you can choose folder and filename before writing the `.tproute.json` file.
- Cancelling the dialog downloads nothing and leaves the current itinerary open; API errors are reported instead of silently falling back.
- Standard browser download remains only for browsers without the File System Access API.

## v1.40.0

- **Local itinerary files (`.tproute.json`)**: save a versioned snapshot of the calculated route and reopen it later without recalculating.
- Snapshot includes form data, route and 10 m track points, waypoints, surface, traffic, trail difficulty, terrain warnings, cached OpenStreetMap way tags, `_editRes` data for manual spur editing and the relief PNG.
- Import restores all 5 sections, elevation profile, static map image, local PNG/GPX/KML downloads, terrain overlay toggle and spur editing without routing, geocoding, OSM or map-image requests.
- Saved snapshot notice with date and disclaimer; clear errors for invalid, damaged or newer-version files.
- 15 new tests (total 622).

## v1.39.0 – v1.39.1

- **OpenStreetMap terrain warnings** in section 3: objective warnings from `smoothness`, `ford`, `tracktype`, `surface`, `bicycle=dismount` (≥ 200 m), `sac_scale`, `seasonal` and `access:conditional`; same for every bike and never blocking.
- Optional **Show on profile** overlay (off by default): vertical hatched bands in blue (info) and magenta/red (warning), clipped from the top of the elevation chart down to the profile line; selected warning highlighted.
- Chart and playback tooltip add a **Terrain warning(s)** row with coloured dots; overlay off leaves the tooltip unchanged.

## Earlier highlights

- **v1.38.0** — animated `Logo/background.png` backdrop behind the pedalling logo during generation.
- **v1.37.0** — manual spur editing for loops: map overlay, spoil list, cut without new routing, multi-step undo and restore; dark-theme button contrast fix in v1.37.1.
- **v1.36.0** — profile playback bar (Play/Pause, Stop, Loop, 0.25×–4×) synchronized with a dot on the map; free zoom/pan during playback.
- **v1.34.0–v1.35.0** — binding bicycle legality filter; `bicycle=dismount` allowed on short push sections; unverified legal data no longer blocks routes.
- **v1.29.0–v1.33.0** — compatible-distance quick search and direct loading of the found loop; search stability and time budgets; progressive S chip limits and «No S».
- **v1.25.0–v1.26.0** — per-bike allowed trail difficulty S0–S6 and always-visible S band on the elevation profile.
- **v1.30.0–v1.31.0** — 8-tab quick guide with About section, credits and donation copy buttons; renewed logo and pedalling animation.
- **v1.20.0–v1.24.0** — MTB trail difficulty on the profile, elevation-profile ordering before the map, base-map selector (Relief/Satellite/Hybrid), PNG download in the active base map.
- **v1.12.0–v1.18.3** — Home reset button, surface-coloured profile and map dots, surface legend, GPX/KML improvements, quick guide and donation section.
