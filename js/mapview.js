/* ============================================================
   Trackable Path v1.42.0 – mappa interattiva (Leaflet locale)
   Pan/zoom, rotella/pinch, marker waypoint cliccabili, frecce
   di direzione e pulsanti + / − / fit; puntino sincronizzato col
   grafico altimetrico (setHoverKm).
   v1.23.0 – selettore della mappa di base: Rilievo (stradale),
   Satellite (Esri World Imagery) e Ibrida (Imagery + etichette).
   Se Leaflet non è disponibile, il chiamante usa l'immagine PNG.
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  var C = TP.CONFIG, G = TP.Geo;
  function T(k, v) { return TP.I18N ? TP.I18N.t(k, v) : k; }
  function U() { return TP.Units; }
  function fmtD(km, dec) { return U() ? U().fmtDist(km, dec === undefined ? 1 : dec) : G.fmtNum(km, dec === undefined ? 1 : dec) + ' km'; }
  function fmtE(m, dec) { return U() ? U().fmtEle(m, dec === undefined ? 0 : dec) : G.fmtNum(m, dec === undefined ? 0 : dec) + ' m'; }
  if (TP.I18N && TP.I18N.add) {
    TP.I18N.add({
      'mapv.start': { en: 'Start', it: 'Partenza' },
      'mapv.finish': { en: 'Finish', it: 'Arrivo' },
      'mapv.startFinish': { en: 'Start / Finish', it: 'Partenza / Arrivo' },
      'mapv.waypoint': { en: 'Waypoint {n}', it: 'Passaggio {n}' },
      'mapv.gain': { en: 'Elevation gain +{gain}', it: 'Dislivello +{gain}' },
      'mapv.dir': { en: 'ridden {dir}', it: 'senso {dir}' },
      'mapv.zoomIn': { en: 'Zoom in', it: 'Zoom avanti' },
      'mapv.zoomOut': { en: 'Zoom out', it: 'Zoom indietro' },
      'mapv.zoomFit': { en: 'Fit the whole route', it: 'Inquadra tutto il percorso' },
      'mapv.layers': { en: 'Base map', it: 'Mappa di base' },
      'mapv.layerRelief': { en: 'Relief', it: 'Rilievo' },
      'mapv.layerSatellite': { en: 'Satellite', it: 'Satellite' },
      'mapv.layerHybrid': { en: 'Hybrid', it: 'Ibrida' },
      'mapv.layerReliefHint': { en: 'Street and relief map', it: 'Mappa stradale e rilievo' },
      'mapv.layerSatelliteHint': { en: 'Satellite imagery without labels', it: 'Immagini satellitari senza etichette' },
      'mapv.layerHybridHint': { en: 'Satellite imagery with place names and boundaries', it: 'Immagini satellitari con nomi e confini' },
      'spur.mapLabel': { en: '−{removed}', it: '−{removed}' },
      'spur.mapLocked': { en: 'Access', it: 'Accesso' },
      'spur.mapTip': { en: 'Out-and-back spur — select to remove', it: 'Manico di andata e ritorno — seleziona per eliminarlo' },
      'spur.mapLockedTip': { en: 'Start/finish access spur — cannot be removed', it: 'Manico di accesso a partenza/arrivo — non eliminabile' }
    });
  }

  var activeMap = null;
  var hoverPts = null;      // punti della traccia (points10m) della mappa attiva
  var hoverSegments = [];   // intervalli di fondo { fromKm, toKm, cat } della mappa attiva (v1.13.0)
  var hoverMarker = null;   // marker del puntino sincronizzato col grafico
  var hoverInfo = null;     // { lat, lon, km, ele, surface } correnti
  var baseMode = 'relief';  // v1.23.0 – 'relief' | 'satellite' | 'hybrid'
  var applyBaseMode = null; // funzione della mappa attiva per cambiare modalità
  var docClickHandler = null;
  var spurLayer = null;     // v1.37.0 – overlay dei manici in modifica
  var spurLayers = {};      // id → { halo, line, hit, marker, removable }
  var spurSelectedId = null;
  var spurRenderer = null;  // renderer SVG dedicato (la mappa usa preferCanvas)

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function destroy() {
    if (docClickHandler) { try { document.removeEventListener('click', docClickHandler); } catch (e) { /* ignora */ } docClickHandler = null; }
    if (hoverMarker && activeMap) { try { activeMap.removeLayer(hoverMarker); } catch (e) { /* ignora */ } }
    spurLayer = null; spurLayers = {}; spurSelectedId = null; spurRenderer = null;
    if (activeMap) {
      try { activeMap.remove(); } catch (e) { /* ignora */ }
      activeMap = null;
    }
    hoverPts = null;
    hoverSegments = [];
    hoverMarker = null;
    hoverInfo = null;
    baseMode = 'relief';
    applyBaseMode = null;
  }

  function nearestPointByKm(pts, km) {
    var target = km * 1000;
    var lo = 0, hi = pts.length - 1;
    if (!(target > 0)) return pts[0];
    if (target >= pts[hi].d) return pts[hi];
    while (hi - lo > 1) {
      var mid = (lo + hi) >> 1;
      if (pts[mid].d < target) lo = mid; else hi = mid;
    }
    return Math.abs(pts[lo].d - target) <= Math.abs(pts[hi].d - target) ? pts[lo] : pts[hi];
  }

  function clearHover() {
    if (hoverMarker && activeMap) { try { activeMap.removeLayer(hoverMarker); } catch (e) { /* ignora */ } }
    hoverMarker = null;
    hoverInfo = null;
  }

  /* Mostra/aggiorna il puntino sulla mappa nella posizione corrispondente al km indicato;
     km null/undefined lo nasconde. Il colore del puntino segue il fondo stradale
     nel punto indicato (v1.13.0). Non fa nulla se la mappa interattiva non è attiva. */
  function setHoverKm(km) {
    if (!activeMap || !hoverPts || !hoverPts.length) return;
    if (km === null || km === undefined || !isFinite(Number(km))) { clearHover(); return; }
    var pt = nearestPointByKm(hoverPts, Number(km));
    var posKm = pt.d / 1000;
    var cat = (TP.Geo && typeof TP.Geo.surfaceCategoryAt === 'function') ? TP.Geo.surfaceCategoryAt(hoverSegments, posKm) : 'unknown';
    var dotClass = 'mv-hover-dot surf-' + cat;
    if (!hoverMarker) {
      var icon = L.divIcon({
        className: 'mv-div-icon',
        html: '<div class="' + dotClass + '" data-surface="' + cat + '"></div>',
        iconSize: [22, 22],
        iconAnchor: [11, 11]
      });
      hoverMarker = L.marker([pt.lat, pt.lon], { icon: icon, interactive: false, keyboard: false, zIndexOffset: 1400 });
      hoverMarker.addTo(activeMap);
    } else {
      hoverMarker.setLatLng([pt.lat, pt.lon]);
      var el = hoverMarker.getElement && hoverMarker.getElement();
      var dot = el && el.querySelector ? el.querySelector('.mv-hover-dot') : null;
      if (dot) {
        dot.className = dotClass;
        dot.setAttribute('data-surface', cat);
      }
    }
    hoverInfo = { lat: pt.lat, lon: pt.lon, km: posKm, ele: typeof pt.ele === 'number' ? pt.ele : null, surface: cat };
  }

  function getHoverPoint() {
    return hoverInfo ? { lat: hoverInfo.lat, lon: hoverInfo.lon, km: hoverInfo.km, ele: hoverInfo.ele, surface: hoverInfo.surface } : null;
  }

  /* ============================================================
     v1.37.0 – Overlay dei manici esterni in modalità modifica
     ============================================================ */
  function clearSpurs() {
    if (spurLayer && activeMap) { try { activeMap.removeLayer(spurLayer); } catch (e) { /* ignora */ } }
    if (spurRenderer && activeMap) { try { activeMap.removeLayer(spurRenderer); } catch (e2) { /* ignora */ } }
    spurLayer = null;
    spurRenderer = null;
    spurLayers = {};
    spurSelectedId = null;
  }

  function spurClick(spur, handlers, ev) {
    if (ev && ev.originalEvent) { try { L.DomEvent.stopPropagation(ev.originalEvent); } catch (e) { /* ignora */ } }
    if (spur.removable) {
      if (handlers && typeof handlers.onSelect === 'function') handlers.onSelect(spur.id);
    } else if (typeof handlers.onLocked === 'function') handlers.onLocked(spur.id);
  }

  function showSpurs(spurs, handlers) {
    clearSpurs();
    if (!activeMap || !window.L || !Array.isArray(spurs) || !spurs.length) return;
    spurRenderer = L.svg({ padding: 0.5 });
    spurLayer = L.layerGroup().addTo(activeMap);
    handlers = handlers || {};
    spurs.forEach(function (spur) {
      if (!spur || !Array.isArray(spur.latlngs) || spur.latlngs.length < 2) return;
      var removable = !!spur.removable;
      var baseColor = removable ? '#ff6b00' : '#6b7280';
      var halo = L.polyline(spur.latlngs, {
        renderer: spurRenderer, color: '#ffffff', weight: removable ? 12 : 10, opacity: 0.94, lineJoin: 'round', lineCap: 'round', interactive: false
      }).addTo(spurLayer);
      var line = L.polyline(spur.latlngs, {
        renderer: spurRenderer, color: baseColor, weight: removable ? 6.5 : 5, opacity: 1, dashArray: removable ? null : '7 8',
        lineJoin: 'round', lineCap: 'round', interactive: false, className: 'mv-spur-line' + (removable ? ' is-removable' : ' is-locked')
      }).addTo(spurLayer);
      var hit = L.polyline(spur.latlngs, {
        renderer: spurRenderer, color: '#000000', weight: 26, opacity: 0, interactive: true, className: 'mv-spur-hit ' + (removable ? 'is-removable' : 'is-locked')
      }).addTo(spurLayer);
      var hitEl = hit.getElement && hit.getElement();
      if (hitEl) {
        if (hitEl.classList) {
          hitEl.classList.add('mv-spur-hit');
          hitEl.classList.add(removable ? 'is-removable' : 'is-locked');
        }
        hitEl.setAttribute('data-spur-id', spur.id);
        hitEl.setAttribute('data-removable', removable ? '1' : '0');
      }
      hit.on('click', function (ev) { spurClick(spur, handlers, ev); });
      var marker = null;
      if (spur.tip && isFinite(spur.tip.lat) && isFinite(spur.tip.lon)) {
        var label = removable ? T('spur.mapLabel', { removed: fmtD(spur.removedKm, 1) }) : T('spur.mapLocked');
        var tipTitle = removable ? T('spur.mapTip') : T('spur.mapLockedTip');
        var icon = L.divIcon({
          className: 'mv-div-icon',
          html: '<div class="mv-spur-tip ' + (removable ? 'is-removable' : 'is-locked') + '" data-spur-id="' + esc(spur.id) + '" data-removable="' + (removable ? '1' : '0') + '" title="' + esc(tipTitle) + '">' +
            '<span class="mv-spur-tip-ico" aria-hidden="true">' + (removable ? '✂' : '🔒') + '</span><span>' + esc(label) + '</span></div>',
          iconSize: [0, 0], iconAnchor: [0, 0]
        });
        marker = L.marker([spur.tip.lat, spur.tip.lon], {
          icon: icon, interactive: true, keyboard: false, zIndexOffset: removable ? 1300 : 1200, title: tipTitle
        }).addTo(spurLayer);
        marker.on('click', function (ev) { spurClick(spur, handlers, ev); });
      }
      spurLayers[spur.id] = { halo: halo, line: line, hit: hit, marker: marker, removable: removable };
    });
    setSpurSelection(null);
  }

  function setSpurSelection(id) {
    spurSelectedId = id || null;
    Object.keys(spurLayers).forEach(function (sid) {
      var ls = spurLayers[sid];
      if (!ls) return;
      var sel = sid === spurSelectedId;
      if (ls.removable) {
        ls.halo.setStyle({ weight: sel ? 17 : 12, opacity: sel ? 1 : 0.94, color: sel ? '#fff7ed' : '#ffffff' });
        ls.line.setStyle({ color: sel ? '#b91c1c' : '#ff6b00', weight: sel ? 9 : 6.5, dashArray: null });
        if (sel && ls.hit && ls.hit.bringToFront) ls.hit.bringToFront();
      } else {
        ls.halo.setStyle({ weight: sel ? 13 : 10 });
        ls.line.setStyle({ color: sel ? '#374151' : '#6b7280', weight: sel ? 6 : 5, dashArray: '7 8' });
      }
      if (ls.marker) {
        var el = ls.marker.getElement && ls.marker.getElement();
        var tipEl = el && el.querySelector ? el.querySelector('.mv-spur-tip') : null;
        if (tipEl) tipEl.classList.toggle('is-selected', sel);
      }
    });
  }

  function render(container, result) {
    if (!container || !window.L) return null;
    destroy();
    var r = result.route;
    var isPoint = r.rideType === 'point' || result.rideType === 'point';
    var pts = r.points10m;
    if (!pts || pts.length < 2) return null;

    L.Icon.Default.imagePath = 'vendor/leaflet/images/';
    container.innerHTML = '';
    var map = L.map(container, {
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: true,
      zoomSnap: 1,
      minZoom: 5,
      maxZoom: 18,
      preferCanvas: true,
      keyboard: true
    });
    activeMap = map;
    hoverPts = pts;
    hoverSegments = (r.surfaces && Array.isArray(r.surfaces.segments)) ? r.surfaces.segments : [];
    hoverMarker = null;
    hoverInfo = null;
    container._tpMap = map;
    if (map.attributionControl) map.attributionControl.setPrefix(false);

    // ---------- Mappa di base (v1.23.0): Rilievo / Satellite / Ibrida ----------
    var MODE_ORDER = ['relief', 'satellite', 'hybrid'];
    var MODE_LABEL_KEYS = { relief: 'mapv.layerRelief', satellite: 'mapv.layerSatellite', hybrid: 'mapv.layerHybrid' };
    var reliefSources = C.tileSources || [];
    var satSources = C.satelliteTiles || [];
    var labelOverlay = C.mapLabelOverlay || null;
    var reliefIdx = 0, reliefErrors = 0, reliefLayer = null;
    var satIdx = 0, satErrors = 0, satLayer = null;
    var labelErrors = 0, labelLayer = null;
    var currentMode = 'relief';
    var layerBtn = null, layerMenu = null;

    function tileOptions(src, zIndex) {
      return { maxZoom: src.maxZoom || 18, minZoom: 4, attribution: src.attribution || '', zIndex: zIndex };
    }
    function attachRelief(i) {
      var src = reliefSources[i];
      if (!src) return false;
      if (reliefLayer) { try { map.removeLayer(reliefLayer); } catch (e) { /* ignora */ } reliefLayer = null; }
      reliefErrors = 0;
      reliefLayer = L.tileLayer(src.leafletUrl || src.url('{z}', '{x}', '{y}'), tileOptions(src, 1));
      reliefLayer.on('tileerror', function () {
        if (currentMode !== 'relief') return;
        reliefErrors++;
        if (reliefErrors >= 3 && reliefIdx < reliefSources.length - 1) {
          reliefIdx++;
          attachRelief(reliefIdx);
        }
      });
      reliefLayer.addTo(map);
      return true;
    }
    function attachSatellite(i) {
      var src = satSources[i];
      if (!src) return false;
      if (satLayer) { try { map.removeLayer(satLayer); } catch (e) { /* ignora */ } satLayer = null; }
      satErrors = 0;
      satLayer = L.tileLayer(src.leafletUrl || src.url('{z}', '{x}', '{y}'), tileOptions(src, 1));
      satLayer.on('tileerror', function () {
        if (currentMode === 'relief') return;
        satErrors++;
        if (satErrors >= 3) {
          if (satIdx < satSources.length - 1) { satIdx++; attachSatellite(satIdx); }
          else setBaseMode('relief'); // satellite non disponibile: torna a Rilievo
        }
      });
      satLayer.addTo(map);
      return true;
    }
    function attachLabels() {
      var ov = labelOverlay;
      if (!ov) return false;
      if (labelLayer) { try { map.removeLayer(labelLayer); } catch (e) { /* ignora */ } labelLayer = null; }
      labelErrors = 0;
      labelLayer = L.tileLayer(ov.leafletUrl || ov.url('{z}', '{x}', '{y}'), tileOptions(ov, 3));
      labelLayer.on('tileerror', function () {
        if (currentMode !== 'hybrid') return;
        labelErrors++;
        if (labelErrors >= 3) setBaseMode('satellite'); // etichette assenti: resta il satellite puro
      });
      labelLayer.addTo(map);
      return true;
    }
    function setBaseMode(mode) {
      if (!activeMap || MODE_ORDER.indexOf(mode) < 0) return false;
      if (mode !== 'relief' && !satSources.length) return false;
      if (mode === 'hybrid' && !labelOverlay) mode = 'satellite';
      if (mode === 'relief') {
        if (satLayer) { try { activeMap.removeLayer(satLayer); } catch (e) { /* ignora */ } satLayer = null; }
        if (labelLayer) { try { activeMap.removeLayer(labelLayer); } catch (e) { /* ignora */ } labelLayer = null; }
        currentMode = 'relief';
        if (!reliefLayer) attachRelief(reliefIdx);
      } else {
        if (reliefLayer) { try { activeMap.removeLayer(reliefLayer); } catch (e) { /* ignora */ } reliefLayer = null; }
        if (mode === 'satellite' && labelLayer) { try { activeMap.removeLayer(labelLayer); } catch (e) { /* ignora */ } labelLayer = null; }
        currentMode = mode;
        if (!satLayer) attachSatellite(satIdx);
        if (mode === 'hybrid' && !labelLayer) attachLabels();
      }
      baseMode = currentMode;
      updateLayerMenu();
      return true;
    }
    baseMode = 'relief';
    applyBaseMode = setBaseMode;
    if (reliefSources.length) attachRelief(0);

    // ---------- Limiti e vista iniziale ----------
    var lats = [], lons = [];
    for (var i = 0; i < pts.length; i++) { lats.push(pts[i].lat); lons.push(pts[i].lon); }
    var bounds = L.latLngBounds([Math.min.apply(null, lats), Math.min.apply(null, lons)], [Math.max.apply(null, lats), Math.max.apply(null, lons)]);
    function fit(animate) {
      map.fitBounds(bounds, { padding: [38, 38], animate: animate !== false });
    }
    map.fitBounds(bounds, { padding: [38, 38], animate: false });

    // ---------- Traccia: alone bianco + linea blu ----------
    var latlngs = pts.map(function (p) { return [p.lat, p.lon]; });
    L.polyline(latlngs, { color: 'rgba(255,255,255,0.96)', weight: 11, opacity: 1, lineJoin: 'round', lineCap: 'round', interactive: false }).addTo(map);
    L.polyline(latlngs, { color: '#1a66e0', weight: 5.5, opacity: 1, lineJoin: 'round', lineCap: 'round', interactive: false }).addTo(map);

    // ---------- Frecce di direzione ----------
    var wps = r.waypoints || [];
    var arrowStepKm = 4.5;
    var stepKm = r.km / Math.max(1, pts.length - 1);
    for (var d = arrowStepKm * 0.55; d < r.km - 1; d += arrowStepKm) {
      var nearWp = false;
      for (var wi = 0; wi < wps.length; wi++) if (Math.abs(wps[wi].km - d) < 0.85) { nearWp = true; break; }
      if (nearWp) continue;
      var idx = Math.round(d / stepKm);
      if (idx < 3 || idx > pts.length - 4) continue;
      var a = pts[idx - 2], b = pts[idx + 2];
      var latRad = G.toRad(pts[idx].lat);
      var dx = (b.lon - a.lon) * Math.cos(latRad);
      var dy = (b.lat - a.lat);
      var ang = Math.atan2(dx, dy) * 180 / Math.PI;
      L.marker([pts[idx].lat, pts[idx].lon], {
        icon: L.divIcon({
          className: 'mv-div-icon',
          html: '<div class="mv-arrow" style="transform:rotate(' + ang.toFixed(1) + 'deg)"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M10 2.2 17 16.5 10 13.2 3 16.5Z" fill="#ffffff" stroke="rgba(12,45,120,0.55)" stroke-width="1.2" stroke-linejoin="round"/></svg></div>',
          iconSize: [18, 18], iconAnchor: [9, 9]
        }),
        interactive: false, keyboard: false, zIndexOffset: 200
      }).addTo(map);
    }

    // ---------- Marker waypoint ----------
    for (var k = 0; k < wps.length; k++) {
      var w = wps[k];
      if (w.kind === 'end' && !isPoint) continue; // nell'anello l'arrivo coincide con la partenza
      var cls, text, size, anchor, tip;
      if (w.kind === 'start') {
        cls = 'mv-pin mv-start' + (isPoint ? '' : ' mv-start-loop');
        text = isPoint ? 'P' : 'P/A';
        size = isPoint ? [32, 32] : [38, 38];
        anchor = [size[0] / 2, size[1] / 2];
        tip = T(isPoint ? 'mapv.start' : 'mapv.startFinish');
      } else if (w.kind === 'end') {
        cls = 'mv-pin mv-end';
        text = 'A';
        size = [32, 32]; anchor = [16, 16];
        tip = T('mapv.finish');
      } else {
        cls = 'mv-pin';
        text = String(w.seq);
        size = [28, 28]; anchor = [14, 14];
        tip = T('mapv.waypoint', { n: w.seq });
      }
      var icon = L.divIcon({
        className: 'mv-div-icon',
        html: '<div class="' + cls + '">' + esc(text) + '</div>',
        iconSize: size, iconAnchor: anchor
      });
      var title = w.seq + '. ' + w.name + ' — ' + fmtD(w.km, 1);
      var marker = L.marker([w.lat, w.lon], { icon: icon, keyboard: true, title: title, riseOnHover: true, zIndexOffset: 500 });
      marker.bindTooltip('<strong>' + esc(w.name) + '</strong><br>' + esc(fmtD(w.km, 1)) + (w.zone ? ' · ' + esc(w.zone) : ''), {
        direction: 'top', offset: [0, -size[1] / 2 - 2], opacity: 1, className: 'mv-tooltip'
      });
      marker.bindPopup('<div class="mv-popup"><span class="mv-popup-kind">' + esc(tip) + '</span><strong>' + esc(w.name) + '</strong><span>' + esc(fmtD(w.km, 1)) +
        (w.zone ? ' · ' + esc(w.zone) : '') + '</span></div>', { closeButton: true, offset: [0, -size[1] / 2 + 4] });
      marker.addTo(map);
    }

    // ---------- Scheda info (alto a sinistra) ----------
    var bikeLabel = (result.profile && result.profile.label) || '';
    var titleLine = fmtD(r.km, 1) + ' · ' + (isPoint ? C.rideTypes.point.label : C.rideTypes.loop.label) + ' · ' + bikeLabel;
    var gainTxt = T('mapv.gain', { gain: fmtE(r.dPlus, 0) });
    var subLine = isPoint && result.dest
      ? gainTxt + ' · ' + r.difficultyLabel + ' · ' + result.ref.name + ' → ' + result.dest.name
      : gainTxt + ' · ' + r.difficultyLabel + ' · ' + T('mapv.dir', { dir: r.directionLabel });
    var info = document.createElement('div');
    info.className = 'mv-info';
    info.innerHTML = '<span class="mv-info-eyebrow">TRACKABLE PATH</span><strong class="mv-info-title">' + esc(titleLine) + '</strong><span class="mv-info-sub">' + esc(subLine) + '</span>';
    container.appendChild(info);

    // ---------- Controlli: selettore mappa di base (v1.23.0) + / − / fit ----------
    var controls = document.createElement('div');
    controls.className = 'mv-controls';
    var layerModes = [
      { id: 'relief', labelKey: 'mapv.layerRelief', hintKey: 'mapv.layerReliefHint', available: true },
      { id: 'satellite', labelKey: 'mapv.layerSatellite', hintKey: 'mapv.layerSatelliteHint', available: satSources.length > 0 },
      { id: 'hybrid', labelKey: 'mapv.layerHybrid', hintKey: 'mapv.layerHybridHint', available: satSources.length > 0 && !!labelOverlay }
    ];
    controls.innerHTML =
      '<button type="button" class="mv-btn mv-btn-layer" data-mv="layer" aria-haspopup="menu" aria-expanded="false" aria-label="' + esc(T('mapv.layers')) + '" title="' + esc(T('mapv.layers')) + '">' +
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/></svg>' +
      '</button>' +
      '<div class="mv-layer-menu" role="menu" aria-label="' + esc(T('mapv.layers')) + '" hidden>' +
        layerModes.map(function (m) {
          return '<button type="button" class="mv-layer-item" role="menuitemradio" aria-checked="false" data-mode="' + m.id + '"' + (m.available ? '' : ' disabled') + '>' +
            '<span class="mv-layer-check" aria-hidden="true"><svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m2.5 8.5 3.5 3.5L13.5 4"/></svg></span>' +
            '<span class="mv-layer-text"><span class="mv-layer-name">' + esc(T(m.labelKey)) + '</span><span class="mv-layer-hint">' + esc(T(m.hintKey)) + '</span></span>' +
          '</button>';
        }).join('') +
      '</div>' +
      '<button type="button" class="mv-btn" data-mv="in" aria-label="' + esc(T('mapv.zoomIn')) + '" title="' + esc(T('mapv.zoomIn')) + '">+</button>' +
      '<button type="button" class="mv-btn" data-mv="out" aria-label="' + esc(T('mapv.zoomOut')) + '" title="' + esc(T('mapv.zoomOut')) + '">−</button>' +
      '<button type="button" class="mv-btn mv-btn-fit" data-mv="fit" aria-label="' + esc(T('mapv.zoomFit')) + '" title="' + esc(T('mapv.zoomFit')) + '">' +
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>' +
      '</button>';
    container.appendChild(controls);
    L.DomEvent.disableClickPropagation(controls);
    L.DomEvent.disableScrollPropagation(controls);
    layerBtn = controls.querySelector('[data-mv="layer"]');
    layerMenu = controls.querySelector('.mv-layer-menu');
    function updateLayerMenu() {
      if (!layerBtn || !layerMenu) return;
      var label = T(MODE_LABEL_KEYS[currentMode] || 'mapv.layerRelief');
      layerBtn.setAttribute('aria-label', T('mapv.layers') + ': ' + label);
      layerBtn.setAttribute('title', T('mapv.layers') + ': ' + label);
      var items = layerMenu.querySelectorAll('[data-mode]');
      for (var mi = 0; mi < items.length; mi++) {
        var isActive = items[mi].getAttribute('data-mode') === currentMode;
        items[mi].setAttribute('aria-checked', isActive ? 'true' : 'false');
        items[mi].tabIndex = isActive ? 0 : -1;
      }
    }
    function openLayerMenu(focusActive) {
      if (!layerMenu || !layerBtn) return;
      layerMenu.hidden = false;
      layerBtn.setAttribute('aria-expanded', 'true');
      if (focusActive) {
        var cur = layerMenu.querySelector('[data-mode="' + currentMode + '"]');
        if (!cur || cur.disabled) cur = layerMenu.querySelector('.mv-layer-item:not(:disabled)');
        if (cur) cur.focus();
      }
    }
    function closeLayerMenu(focusBtn) {
      if (!layerMenu || layerMenu.hidden) return;
      layerMenu.hidden = true;
      if (layerBtn) {
        layerBtn.setAttribute('aria-expanded', 'false');
        if (focusBtn) layerBtn.focus();
      }
    }
    layerBtn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (layerMenu.hidden) openLayerMenu(true); else closeLayerMenu(true);
    });
    layerBtn.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); ev.stopPropagation(); openLayerMenu(true); }
    });
    layerMenu.addEventListener('click', function (ev) {
      var target = ev.target;
      var btn = target && target.closest ? target.closest('[data-mode]') : null;
      if (!btn || btn.disabled) return;
      ev.preventDefault(); ev.stopPropagation();
      setBaseMode(btn.getAttribute('data-mode'));
      closeLayerMenu(true);
    });
    layerMenu.addEventListener('keydown', function (ev) {
      var key = ev.key;
      if (key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeLayerMenu(true); return; }
      if (key !== 'ArrowDown' && key !== 'ArrowUp' && key !== 'Home' && key !== 'End') return;
      var items = Array.prototype.slice.call(layerMenu.querySelectorAll('.mv-layer-item:not(:disabled)'));
      if (!items.length) return;
      var idx = items.indexOf(document.activeElement);
      if (key === 'Home') idx = 0;
      else if (key === 'End') idx = items.length - 1;
      else if (key === 'ArrowDown') idx = (idx + 1) % items.length;
      else idx = (idx - 1 + items.length) % items.length;
      ev.preventDefault(); ev.stopPropagation();
      items[idx].focus();
    });
    docClickHandler = function (ev) {
      if (!layerMenu || layerMenu.hidden) return;
      if (controls.contains(ev.target)) return;
      closeLayerMenu(false);
    };
    document.addEventListener('click', docClickHandler);
    map.on('click movestart', function () { closeLayerMenu(false); });
    controls.querySelector('[data-mv="in"]').addEventListener('click', function () { closeLayerMenu(false); map.zoomIn(); });
    controls.querySelector('[data-mv="out"]').addEventListener('click', function () { closeLayerMenu(false); map.zoomOut(); });
    controls.querySelector('[data-mv="fit"]').addEventListener('click', function () { closeLayerMenu(false); fit(true); });
    updateLayerMenu();

    setTimeout(function () { try { map.invalidateSize(); fit(false); } catch (e) { /* ignora */ } }, 60);
    return map;
  }

  TP.MapView = {
    render: render,
    destroy: destroy,
    getMap: function () { return activeMap; },
    getBaseMode: function () { return baseMode; },
    setBaseMode: function (mode) { return typeof applyBaseMode === 'function' ? applyBaseMode(mode) : false; },
    setHoverKm: setHoverKm,
    clearHover: clearHover,
    getHoverPoint: getHoverPoint,
    showSpurs: showSpurs,
    clearSpurs: clearSpurs,
    setSpurSelection: setSpurSelection
  };
})();
