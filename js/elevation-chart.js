/* ============================================================
   Trackable Path v1.42.0 – grafico del profilo altimetrico
   SVG interattivo: distanza (km) sull'asse X, quota (m) sull'asse Y,
   waypoint evidenziati, tooltip con km / quota / pendenza / località,
   tratti di massima pendenza (bande + badge grandi + legenda, % e gradi),
   etichette dei marker solo su hover/tocco, zoom (+ − fit, rotella,
   trascinamento) con scala verticale automatica sulla finestra visibile
   e callback opzionale onHover({ km, ele } | null) per la mappa.
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  var G = TP.Geo;
  function T(k, v) { return TP.I18N ? TP.I18N.t(k, v) : k; }
  function U() { return TP.Units; }
  function dUnit() { return U() ? U().distUnit() : 'km'; }
  function eUnit() { return U() ? U().eleUnit() : 'm'; }
  function rUnit() { return U() ? U().ratioUnit() : 'm/km'; }
  function distNum(km, dec) { var n = U() ? U().distVal(km) : Number(km); return G.fmtNum(n, dec === undefined ? 1 : dec); }
  function eleNum(m, dec) { var n = U() ? U().eleVal(m) : Number(m); return G.fmtNum(n, dec === undefined ? 0 : dec); }
  function ratioNum(v, dec) { var n = U() ? U().ratioVal(v) : Number(v); return G.fmtNum(n, dec === undefined ? 1 : dec); }
  function tipDist(km, dec) { return T('chart.tipDist', { u: dUnit(), num: distNum(km, dec) }); }
  function fmtD(km, dec) { return distNum(km, dec) + ' ' + dUnit(); }
  function fmtE(m, dec) { return eleNum(m, dec) + ' ' + eUnit(); }
  if (TP.I18N && TP.I18N.add) {
    TP.I18N.add({
      'chart.empty': { en: 'Elevation profile not available for this route.', it: 'Profilo altimetrico non disponibile per questo percorso.' },
      'chart.aria': { en: 'Elevation profile: from {min} to {max} over {km}', it: 'Profilo altimetrico: da {min} a {max} su {km}' },
      'chart.ariaView': { en: 'in the view from {start} to {end}', it: 'nella vista da {start} a {end}' },
      'chart.axisX': { en: 'distance ({u})', it: 'distanza ({u})' },
      'chart.axisY': { en: 'elevation ({u})', it: 'quota ({u})' },
      'chart.maxTitle': { en: 'Max elevation: {ele} at {dist}', it: 'Quota massima: {ele} a {dist}' },
      'chart.wpTitle': { en: '{name} · {dist}', it: '{name} · {dist}' },
      'chart.badgeTitle.name1': { en: 'Steepest section', it: 'Tratto più ripido' },
      'chart.badgeTitle.nameN': { en: 'Steep section {rank}', it: 'Tratto ripido {rank}' },
      'chart.badgeTitle': { en: '{name}: {slope}, {range} {u}, elevation gain +{gain} (hover or tap for the label)', it: '{name}: {slope}, {u} {range}, dislivello +{gain} (passa il mouse o tocca per l\'etichetta)' },
      'chart.noSteep': { en: 'Route with no significant gradients.', it: 'Percorso senza pendenze rilevanti.' },
      'chart.legendTitle': { en: 'Steepest sections', it: 'Tratti più ripidi' },
      'chart.legendRange': { en: '{range} {u}', it: '{u} {range}' },
      'chart.legendRest': { en: ' · {slope} · elevation gain +{gain}', it: ' · {slope} · dislivello +{gain}' },
      'chart.title': { en: 'Elevation profile', it: 'Profilo altimetrico' },
      'chart.sub': { en: 'distance travelled and elevation', it: 'distanza percorsa e quota' },
      'chart.range': { en: 'view {range} {u}', it: 'vista {u} {range}' },
      'chart.stat.dPlus': { en: 'elevation gain', it: 'dislivello' },
      'chart.stat.maxEle': { en: 'max elevation', it: 'quota max' },
      'chart.stat.maxSlope': { en: 'max gradient', it: 'pendenza max' },
      'chart.stat.maxSlopeTitle': { en: 'Maximum average gradient calculated over a {w} window', it: 'Pendenza media massima calcolata su una finestra di {w}' },
      'chart.zoomGroup': { en: 'Elevation chart zoom', it: 'Zoom del grafico altimetrico' },
      'chart.zoomIn': { en: 'Zoom in on the chart', it: 'Zoom avanti nel grafico' },
      'chart.zoomInTitle': { en: 'Zoom in (+)', it: 'Zoom avanti (+)' },
      'chart.zoomOut': { en: 'Zoom out on the chart', it: 'Zoom indietro nel grafico' },
      'chart.zoomOutTitle': { en: 'Zoom out (−)', it: 'Zoom indietro (−)' },
      'chart.zoomFit': { en: 'Show the whole profile', it: 'Mostra tutto il profilo' },
      'chart.hint': {
        en: 'The area under the profile takes the colour of the road surface and fades from the profile line towards the base (green if data are unavailable). For every bike, a band under the profile shows trail difficulty (S0–S6; a full grey S.N/A band if no section is classified, no S level is allowed for the bike or data are unavailable). With the terrain warning overlay on, hatched vertical bands mark the affected sections and the tooltip names the warnings. Hover or tap the chart to read distance, elevation, gradient, surface, trail difficulty and waypoints; hover a numbered badge or the highest point to see its label. Mouse wheel to zoom, drag to pan when zoomed: a dot on the map (section 4) shows the corresponding position.',
        it: 'L\'area sotto il profilo prende il colore del fondo stradale e sfuma dalla linea del profilo verso il basso (verde se i dati non sono disponibili). Per ogni bici, una fascia sotto il profilo mostra la difficoltà del sentiero (S0–S6; fascia grigia piena S.N/D se nessun tratto è classificato, se per la bici non è ammesso alcun livello S o se i dati non sono disponibili). Con l\'overlay degli avvisi del terreno acceso, bande verticali tratteggiate segnalano i tratti interessati e il tooltip ne indica gli avvisi. Passa il mouse (o tocca) il grafico per leggere distanza, quota, pendenza, fondo, difficoltà del sentiero e passaggi; passa su un badge numerato o sul punto di quota massima per vederne l\'etichetta. Rotella del mouse per lo zoom, trascina per spostarti quando sei zoomato: un puntino sulla mappa (sezione 4) indica la posizione corrispondente.'
      },
      'chart.techND': { en: 'S.N/A', it: 'S.N/D' },
      'chart.techNDShort': { en: 'N/A', it: 'N/D' },
      'chart.techLegendTitle': { en: 'Trail difficulty (S0–S6)', it: 'Difficoltà sentiero (S0–S6)' },
      'chart.techNote': { en: 'Band under the profile: coloured sections are tagged with mtb:scale in OpenStreetMap; S.N/A = not classified.', it: 'Fascia sotto il profilo: i tratti colorati sono classificati con mtb:scale in OpenStreetMap; S.N/D = non classificato.' },
      'chart.techOsmNote': { en: 'Trail difficulty data could not be retrieved from OpenStreetMap for this route.', it: 'Non è stato possibile recuperare da OpenStreetMap i dati di difficoltà del sentiero per questo percorso.' },
      'chart.techUnclassifiedNote': { en: 'No section of this route is tagged with mtb:scale in OpenStreetMap.', it: 'Nessun tratto di questo percorso è classificato con mtb:scale in OpenStreetMap.' },
      'chart.techNotAllowedNote': { en: 'No S level is allowed for this bike: the route has no classified trail section.', it: 'Nessun livello S ammesso per questa bici: il percorso non contiene tratti classificati.' },
      'chart.tipTech': { en: 'Trail difficulty: {grade}', it: 'Difficoltà sentiero: {grade}' },
      'chart.tipTerrain': { en: 'Terrain warning: {names}', it: 'Avviso del terreno: {names}' },
      'chart.tipTerrains': { en: 'Terrain warnings: {names}', it: 'Avvisi del terreno: {names}' },
      'chart.tipDist': { en: '{num} {u}', it: '{u} {num}' },
      'chart.tipSlope': { en: 'gradient {slope}', it: 'pendenza {slope}' },
      'chart.tipSurface': { en: 'Surface: {name}', it: 'Fondo: {name}' },
      'chart.surf.paved': { en: 'Asphalt', it: 'Asfalto' },
      'chart.surf.unpaved': { en: 'Unpaved / gravel', it: 'Sterrato / ghiaia' },
      'chart.surf.other': { en: 'Other', it: 'Altro' },
      'chart.surf.unknown': { en: 'not available', it: 'non disponibile' },
      'chart.near.start': { en: ' · start', it: ' · partenza' },
      'chart.near.end': { en: ' · finish', it: ' · arrivo' },
      'chart.near.waypoint': { en: ' · waypoint {n}', it: ' · passaggio {n}' },
      'chart.playbackGroup': { en: 'Elevation profile playback', it: 'Riproduzione del profilo altimetrico' },
      'chart.play': { en: 'Play', it: 'Riproduci' },
      'chart.playTitle': { en: 'Play along the profile', it: 'Riproduci lungo il profilo' },
      'chart.pause': { en: 'Pause playback', it: 'Metti in pausa la riproduzione' },
      'chart.pauseTitle': { en: 'Pause on the current point', it: 'Ferma sulla posizione corrente' },
      'chart.stop': { en: 'Stop', it: 'Ferma' },
      'chart.stopTitle': { en: 'Stop and go back to the start', it: 'Ferma e torna all\'inizio' },
      'chart.loop': { en: 'Loop', it: 'Ripeti' },
      'chart.loopTitle': { en: 'Repeat from the start at the end', it: 'Riparti dall\'inizio a fine percorso' },
      'chart.speed': { en: 'Speed', it: 'Velocità' },
      'chart.speedTitle': { en: 'Playback speed', it: 'Velocità di riproduzione' },
      'chart.readoutAria': { en: 'Current position along the profile', it: 'Posizione corrente lungo il profilo' },
      'chart.markMax': { en: 'Max elevation {ele} · {dist}', it: 'Quota max {ele} · {dist}' }
    });
  }

  var W = 1000, H = 330;
  var PAD = { l: 56, r: 22, t: 22, b: 38 };
  var BADGE_R = 12;            // raggio dei badge numerati (unità SVG)
  var BADGE_MIN_GAP = 27;      // distanza minima tra centri sulla stessa riga
  var BADGE_ROW_STEP = 28;     // spostamento verticale tra righe
  var MAX_R = 5.5;             // raggio del punto di quota massima
  var MAX_SAMPLES = 500;       // campioni massimi disegnati nella finestra
  var DRAG_THRESHOLD_PX = 4;   // soglia (px CSS) per distinguere click e trascinamento
  var ZOOM_STEP = 0.5;         // + dimezza l'ampiezza, − la raddoppia
  var WHEEL_FACTOR = 0.5;      // rotella: zoom avanti = metà ampiezza

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function niceStep(range, targetTicks) {
    var approx = range / Math.max(1, targetTicks);
    var candidates = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000];
    for (var i = 0; i < candidates.length; i++) if (candidates[i] >= approx) return candidates[i];
    return candidates[candidates.length - 1];
  }

  function decimalsForStep(step) {
    for (var d = 0; d <= 3; d++) {
      var p = Math.pow(10, d);
      if (Math.abs(step * p - Math.round(step * p)) < 1e-6) return d;
    }
    return 2;
  }

  function fmtTick(v, step) {
    if (Math.abs(v) < 1e-9) v = 0;
    var dec = decimalsForStep(step);
    if (dec === 0 && Math.abs(v - Math.round(v)) > 1e-9) dec = 1;
    return G.fmtNum(v, dec);
  }

  /* ---------- Pendenze: % e gradi (gradi = atan(pct/100) in gradi sessagesimali) ---------- */
  function formatSlope(pct) {
    var p = Number(pct);
    if (!isFinite(p)) return { pct: null, deg: null, pctText: '–', degText: '–', text: '–', absText: '–' };
    var rp = Math.round(p * 10) / 10;
    var neg = rp < 0;
    var abs = Math.abs(rp);
    var degRaw = Math.atan(Math.abs(p) / 100) * 180 / Math.PI;
    var rd = Math.round(degRaw * 10) / 10;
    var pctAbs = G.fmtNum(abs, 1) + '%';
    var degAbs = (neg ? '−' : '') + G.fmtNum(rd, 1) + '°';
    var sign = rp > 0 ? '+' : (neg ? '−' : '');
    return {
      pct: rp,
      deg: Math.round((neg ? -degRaw : degRaw) * 10) / 10,
      pctText: (rp === 0 ? '' : sign) + pctAbs,
      degText: (rp === 0 ? '' : (neg ? '−' : '')) + G.fmtNum(rd, 1) + '°',
      text: (rp === 0 ? '' : sign) + pctAbs + ' (' + degAbs + ')',
      absText: pctAbs + ' (' + (rp < 0 ? '−' : '') + G.fmtNum(rd, 1) + '°)'
    };
  }

  function chartCfg(opts) {
    var c = (TP.CONFIG && TP.CONFIG.chart) || {};
    opts = opts || {};
    var zoomMin = Number(c.zoomMinSpanKm);
    return {
      windowM: opts.windowM || c.steepWindowM || 200,
      minSlopePct: typeof opts.minSlopePct === 'number' ? opts.minSlopePct : (c.steepMinSlopePct !== undefined ? c.steepMinSlopePct : 5),
      maxSegments: opts.maxSegments || c.steepMaxSegments || 3,
      zoomMinSpanKm: typeof opts.zoomMinSpanKm === 'number' && opts.zoomMinSpanKm > 0 ? opts.zoomMinSpanKm : (zoomMin > 0 ? zoomMin : 0.5)
    };
  }

  function interpEle(valid, dm) {
    var n = valid.length;
    if (dm <= valid[0].d) return valid[0].ele;
    if (dm >= valid[n - 1].d) return valid[n - 1].ele;
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      var mid = (lo + hi) >> 1;
      if (valid[mid].d <= dm) lo = mid; else hi = mid;
    }
    var span = valid[hi].d - valid[lo].d;
    if (!(span > 0)) return valid[lo].ele;
    return valid[lo].ele + (valid[hi].ele - valid[lo].ele) * ((dm - valid[lo].d) / span);
  }

  function lowerBoundD(valid, target) {
    var lo = 0, hi = valid.length;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (valid[mid].d < target) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  /* Pendenza locale (%) su una finestra centrata di windowM metri attorno al km indicato */
  function slopeAtKm(valid, km, windowM) {
    if (!valid || valid.length < 2) return null;
    var Wm = chartCfg().windowM;
    if (windowM) Wm = windowM;
    var dMin = valid[0].d, dMax = valid[valid.length - 1].d;
    if (!(dMax > dMin)) return null;
    var center = Math.max(dMin, Math.min(dMax, km * 1000));
    var d0 = Math.max(dMin, center - Wm / 2), d1 = Math.min(dMax, center + Wm / 2);
    if (d1 - d0 < 1) return null;
    return (interpEle(valid, d1) - interpEle(valid, d0)) / (d1 - d0) * 100;
  }

  /* Tratti di massima pendenza: finestre mobili di windowM metri con pendenza media ≥ soglia,
     ordinate per pendenza decrescente e selezionate senza sovrapposizioni (fino a maxSegments).
     Restituisce { segments: [{rank,startIdx,endIdx,startKm,endKm,lengthM,slopePct,gainM}], maxSlopePct, windowM, minSlopePct }. */
  function computeSteepSegments(valid, opts) {
    var cfg = chartCfg(opts);
    var out = { segments: [], maxSlopePct: null, windowM: cfg.windowM, minSlopePct: cfg.minSlopePct };
    if (!valid || valid.length < 2) return out;
    var n = valid.length, j = 1, wins = [];
    for (var i = 0; i < n - 1; i++) {
      if (j < i + 1) j = i + 1;
      while (j < n && (valid[j].d - valid[i].d) < cfg.windowM) j++;
      if (j >= n) break;
      var span = valid[j].d - valid[i].d;
      if (!(span > 0)) continue;
      var slope = (valid[j].ele - valid[i].ele) / span * 100;
      if (out.maxSlopePct === null || slope > out.maxSlopePct) out.maxSlopePct = slope;
      if (slope >= cfg.minSlopePct) wins.push({ i: i, j: j, slope: slope, start: valid[i].d, end: valid[j].d });
    }
    if (out.maxSlopePct !== null && out.maxSlopePct <= 0) out.maxSlopePct = null;
    wins.sort(function (a, b) { return (b.slope - a.slope) || (a.start - b.start); });
    var chosen = [];
    for (var k = 0; k < wins.length && chosen.length < cfg.maxSegments; k++) {
      var w = wins[k], overlaps = false;
      for (var c = 0; c < chosen.length; c++) {
        if (w.start < chosen[c].end && w.end > chosen[c].start) { overlaps = true; break; }
      }
      if (!overlaps) chosen.push(w);
    }
    out.segments = chosen.map(function (w, idx) {
      return {
        rank: idx + 1,
        startIdx: w.i, endIdx: w.j,
        startKm: w.start / 1000, endKm: w.end / 1000,
        lengthM: w.end - w.start,
        slopePct: w.slope,
        gainM: valid[w.j].ele - valid[w.i].ele
      };
    });
    return out;
  }

  /* Dati indipendenti dalla finestra visibile (quote, waypoint, tratti ripidi globali) */
  function buildBase(points, waypoints) {
    var valid = (points || []).filter(function (p) {
      return p && typeof p.ele === 'number' && isFinite(p.ele) && typeof p.d === 'number' && isFinite(p.d);
    });
    if (valid.length < 2) return null;
    var totalKm = valid[valid.length - 1].d / 1000;
    if (!(totalKm > 0)) return null;
    var minEle = Infinity, maxEle = -Infinity, maxIdx = 0;
    for (var i = 0; i < valid.length; i++) {
      var p = valid[i];
      if (p.ele < minEle) minEle = p.ele;
      if (p.ele > maxEle) { maxEle = p.ele; maxIdx = i; }
    }
    var cfg = chartCfg();
    return {
      valid: valid,
      totalKm: totalKm,
      minEle: minEle,
      maxEle: maxEle,
      waypoints: waypoints || [],
      steep: computeSteepSegments(valid),
      maxInfo: { km: valid[maxIdx].d / 1000, ele: valid[maxIdx].ele },
      minSpanKm: Math.min(totalKm, cfg.zoomMinSpanKm),
      cfg: cfg
    };
  }

  /* Nuova finestra dopo uno zoom (funzione pura).
     factor < 1 avvicina, factor > 1 allarga; anchorKm resta fermo sullo schermo.
     Restituisce null se la finestra non cambia (limite raggiunto). */
  function zoomRange(totalKm, minSpanKm, startKm, endKm, factor, anchorKm) {
    var span = endKm - startKm;
    if (!(totalKm > 0) || !(span > 0) || !(factor > 0)) return null;
    var minS = Math.min(totalKm, minSpanKm > 0 ? minSpanKm : 0.5);
    var newSpan = clamp(span * factor, minS, totalKm);
    if (Math.abs(newSpan - span) < 1e-9) return null;
    if (newSpan >= totalKm - 1e-9) {
      if (span >= totalKm - 1e-9) return null;
      return { startKm: 0, endKm: totalKm, spanKm: totalKm };
    }
    var anchor = (typeof anchorKm === 'number' && isFinite(anchorKm))
      ? clamp(anchorKm, startKm, endKm)
      : (startKm + endKm) / 2;
    var rel = (anchor - startKm) / span;
    var ns = anchor - rel * newSpan;
    if (ns < 0) ns = 0;
    if (ns + newSpan > totalKm) ns = totalKm - newSpan;
    if (Math.abs(ns - startKm) < 1e-9 && Math.abs(newSpan - span) < 1e-9) return null;
    return { startKm: ns, endKm: ns + newSpan, spanKm: newSpan };
  }

  /* v1.36.0 – riproduzione del profilo: durata base, velocità 0,25×–4× e
     avanzamento puro (testabile) con comportamento a fine percorso. */
  var PLAYBACK_MIN_SPEED = 0.25, PLAYBACK_MAX_SPEED = 4, PLAYBACK_SPEED_STEP = 0.25;
  function playbackSpeedValue(raw) {
    var v = Number(raw);
    if (!isFinite(v)) return 1;
    v = Math.round(v / PLAYBACK_SPEED_STEP) * PLAYBACK_SPEED_STEP;
    return clamp(v, PLAYBACK_MIN_SPEED, PLAYBACK_MAX_SPEED);
  }
  function playbackDurationSec(totalKm) {
    var km = Number(totalKm);
    if (!isFinite(km) || km <= 0) return 30;
    return clamp(18 + km * 0.25, 20, 60); // 1×: ~20–60 s per l'intero profilo
  }
  function playbackAdvance(km, dtMs, totalKm, speed, loop, baseSec) {
    var total = Number(totalKm);
    if (!isFinite(total) || total <= 0) return { km: 0, ended: false };
    var cur = clamp(Number(km) || 0, 0, total);
    var sp = playbackSpeedValue(speed);
    var base = (typeof baseSec === 'number' && baseSec > 0) ? baseSec : playbackDurationSec(total);
    var dt = Math.max(0, Number(dtMs) || 0);
    var next = cur + (total * sp * dt / (base * 1000));
    var ended = false;
    if (next >= total) {
      if (loop) next = next % total;
      else { next = total; ended = true; }
    }
    return { km: next, ended: ended };
  }
  function formatPlaybackSpeed(speed) {
    var v = playbackSpeedValue(speed);
    var dec = Math.round(v) === v ? 0 : (Math.abs(v * 10 - Math.round(v * 10)) < 1e-9 ? 1 : 2);
    return G.fmtNum(v, dec) + '×';
  }

  /* Modello del grafico per la finestra [startKm, endKm] (funzione pura, testabile).
     La scala Y, le tacche, i campioni, i waypoint, il punto massimo e le bande/badge
     vengono calcolati solo sulla finestra visibile; la legenda resta globale. */
  function computeView(base, startKm, endKm) {
    var totalKm = base.totalKm, valid = base.valid, n = valid.length;
    var s = clamp(Number(startKm) || 0, 0, totalKm);
    var e = clamp(typeof endKm === 'number' && isFinite(endKm) ? endKm : totalKm, 0, totalKm);
    var minAllowed = Math.min(base.minSpanKm, totalKm);
    if (!(e - s >= Math.max(1e-6, minAllowed - 1e-6))) { s = 0; e = totalKm; }
    if (s <= 1e-9) { s = 0; if (totalKm - e <= 1e-9) e = totalKm; }
    if (e >= totalKm - 1e-9) { e = totalKm; if (s <= 1e-9) s = 0; }
    var zoomed = s > 1e-9 || e < totalKm - 1e-9;
    var span = e - s;

    // punti della finestra: estremi interpolati + punti reali interni
    var d0 = Math.max(valid[0].d, s * 1000), d1 = Math.min(valid[n - 1].d, e * 1000);
    var pts = [];
    pts.push({ d: d0, ele: interpEle(valid, d0) });
    var idx = lowerBoundD(valid, d0 + 1e-6);
    while (idx < n && valid[idx].d < d1 - 1e-6) { pts.push({ d: valid[idx].d, ele: valid[idx].ele }); idx++; }
    pts.push({ d: d1, ele: interpEle(valid, d1) });

    var vMin = Infinity, vMax = -Infinity;
    pts.forEach(function (p) { if (p.ele < vMin) vMin = p.ele; if (p.ele > vMax) vMax = p.ele; });
    // Tacche calcolate nell'unità di misura corrente; le posizioni interne restano km e metri
    var U = TP.Units, imp = !!(U && U.isImperial());
    var dMin = imp ? U.toFt(vMin) : vMin, dMax = imp ? U.toFt(vMax) : vMax;
    var rawRange = Math.max(imp ? 16.4 : 5, dMax - dMin);
    var yStepDisp = niceStep(rawRange * 1.25, 4);
    var yMinDisp = Math.floor((dMin - rawRange * 0.08) / yStepDisp) * yStepDisp;
    if (yMinDisp < 0 && dMin >= 0) yMinDisp = 0;
    var yMaxDisp = Math.ceil((dMax + rawRange * 0.08) / yStepDisp) * yStepDisp;
    if (yMaxDisp <= yMinDisp) yMaxDisp = yMinDisp + yStepDisp;
    var yMin = imp ? U.toM(yMinDisp) : yMinDisp;
    var yMax = imp ? U.toM(yMaxDisp) : yMaxDisp;
    var yStep = yStepDisp;
    var ticksY = [], tickYLabels = [];
    for (var yv = yMinDisp; yv <= yMaxDisp + 1e-9; yv += yStepDisp) {
      ticksY.push(+((imp ? U.toM(yv) : yv).toFixed(6)));
      tickYLabels.push(fmtTick(yv, yStepDisp));
    }
    var sDisp = imp ? U.toMi(s) : s, eDisp = imp ? U.toMi(e) : e;
    var xStep = niceStep(eDisp - sDisp, 8);
    var ticksX = [], tickXLabels = [];
    var kStart = Math.ceil((sDisp - 1e-9) / xStep), kEnd = Math.floor((eDisp + 1e-9) / xStep);
    for (var k = kStart; k <= kEnd; k++) {
      var xd = k * xStep;
      if (xd < sDisp - 1e-7 || xd > eDisp + 1e-7) continue;
      ticksX.push(+((imp ? U.toKm(xd) : xd)).toFixed(6));
      tickXLabels.push(fmtTick(xd, xStep));
    }

    var plotW = W - PAD.l - PAD.r, plotH = H - PAD.t - PAD.b;
    function px(km) { return PAD.l + ((km - s) / span) * plotW; }
    function py(ele) { return PAD.t + (1 - (ele - yMin) / (yMax - yMin)) * plotH; }

    // riduzione a ~500 campioni mantenendo gli estremi della finestra
    var stride = Math.max(1, Math.floor(pts.length / MAX_SAMPLES));
    var sampled = [];
    for (var pi = 0; pi < pts.length; pi += stride) sampled.push(pts[pi]);
    if (sampled[sampled.length - 1] !== pts[pts.length - 1]) sampled.push(pts[pts.length - 1]);
    var samples = sampled.map(function (p) { return { km: p.d / 1000, ele: p.ele, x: px(p.d / 1000), y: py(p.ele) }; });

    // waypoint visibili nella finestra
    var wpMarks = [];
    (base.waypoints || []).forEach(function (w) {
      if (!w || typeof w.km !== 'number' || !isFinite(w.km)) return;
      var km = clamp(w.km, 0, totalKm);
      if (km < s - 1e-9 || km > e + 1e-9) return;
      var ele = nearestEle(valid, km);
      wpMarks.push({ seq: w.seq, kind: w.kind, name: w.name, km: km, ele: ele, x: px(km), y: py(ele) });
    });

    // punto di quota massima (solo se dentro la finestra)
    var mp = base.maxInfo;
    var maxPoint = (mp.km >= s - 1e-9 && mp.km <= e + 1e-9)
      ? { km: mp.km, ele: mp.ele, x: px(mp.km), y: py(mp.ele) }
      : null;

    // bande dei tratti ripidi ritagliate sulla finestra + badge con anti-sovrapposizione
    var badges = [];
    base.steep.segments.forEach(function (seg) {
      var bs = Math.max(seg.startKm, s), be = Math.min(seg.endKm, e);
      if (be - bs <= 1e-7) return;
      var x1 = px(bs), x2 = px(be);
      var rawBx = (x1 + x2) / 2;
      var bx = clamp(rawBx, PAD.l + BADGE_R + 1, W - PAD.r - BADGE_R - 1);
      badges.push({
        rank: seg.rank, seg: seg,
        x1: x1, x2: x2, width: Math.max(2, x2 - x1),
        bx: bx, row: 0, by: PAD.t + BADGE_R + 2
      });
    });
    var rows = [];
    badges.slice().sort(function (a, b) { return (a.bx - b.bx) || (a.rank - b.rank); }).forEach(function (b) {
      var r = 0;
      for (;;) {
        if (!rows[r]) rows[r] = [];
        var clash = false;
        for (var q = 0; q < rows[r].length; q++) {
          if (Math.abs(rows[r][q] - b.bx) < BADGE_MIN_GAP) { clash = true; break; }
        }
        if (!clash) { rows[r].push(b.bx); b.row = r; break; }
        r++;
      }
      b.by = PAD.t + BADGE_R + 2 + b.row * BADGE_ROW_STEP;
    });

    return {
      W: W, H: H, pad: PAD, plotW: plotW, plotH: plotH,
      totalKm: totalKm, viewStartKm: s, viewEndKm: e, spanKm: span, zoomed: zoomed,
      minEle: vMin, maxEle: vMax, yMin: yMin, yMax: yMax,
      xStep: xStep, yStep: yStep, ticksX: ticksX, ticksY: ticksY,
      tickXLabels: tickXLabels, tickYLabels: tickYLabels,
      samples: samples, waypoints: wpMarks, maxPoint: maxPoint,
      valid: valid, steep: base.steep, badges: badges,
      px: px, py: py, nearestEle: nearestEle
    };
  }

  /* Costruisce il modello del grafico (funzione pura, testabile).
     view opzionale: { startKm, endKm } per una finestra zoomata. */
  function computeModel(points, waypoints, view) {
    var base = buildBase(points, waypoints);
    if (!base) return null;
    var s = view && typeof view.startKm === 'number' ? view.startKm : 0;
    var e = view && typeof view.endKm === 'number' ? view.endKm : base.totalKm;
    return computeView(base, s, e);
  }

  function nearestEle(valid, km) {
    var target = km * 1000;
    var lo = 0, hi = valid.length - 1;
    while (hi - lo > 1) {
      var mid = (lo + hi) >> 1;
      if (valid[mid].d < target) lo = mid; else hi = mid;
    }
    return Math.abs(valid[lo].d - target) <= Math.abs(valid[hi].d - target) ? valid[lo].ele : valid[hi].ele;
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* v1.18.0 – intervalli di fondo per l'area sotto il profilo nella finestra
     [startKm, endKm]. Restituisce [{ fromKm, toKm, cat }] contigui e ordinati,
     con cat = paved | unpaved | other | unknown; dati assenti o buchi → unknown. */
  function surfaceAreaIntervals(segments, startKm, endKm) {
    var s = Number(startKm), e = Number(endKm);
    if (!isFinite(s) || !isFinite(e) || !(e > s)) return [];
    function catAt(km) {
      if (TP.Geo && typeof TP.Geo.surfaceCategoryAt === 'function') {
        var c = TP.Geo.surfaceCategoryAt(segments, km);
        return (c === 'paved' || c === 'unpaved' || c === 'other') ? c : 'unknown';
      }
      return 'unknown';
    }
    if (!Array.isArray(segments) || !segments.length) return [{ fromKm: s, toKm: e, cat: 'unknown' }];
    var bounds = [s, e];
    segments.forEach(function (seg) {
      var f = Number(seg.fromKm), t = Number(seg.toKm);
      if (!isFinite(f) || !isFinite(t)) return;
      if (f > s && f < e) bounds.push(f);
      if (t > s && t < e) bounds.push(t);
    });
    bounds.sort(function (a, b) { return a - b; });
    var out = [];
    for (var i = 0; i < bounds.length - 1; i++) {
      var a = bounds[i], b = bounds[i + 1];
      if (!(b > a + 1e-9)) continue;
      var cat = catAt((a + b) / 2);
      if (out.length && out[out.length - 1].cat === cat) out[out.length - 1].toKm = b;
      else out.push({ fromKm: a, toKm: b, cat: cat });
    }
    if (!out.length) return [{ fromKm: s, toKm: e, cat: 'unknown' }];
    out[0].fromKm = s;
    out[out.length - 1].toKm = e;
    return out;
  }
  var SURF_CATS = ['paved', 'unpaved', 'other', 'unknown'];
  function catCap(cat) { return cat.charAt(0).toUpperCase() + cat.slice(1); }
  var AREA_MASK_LAYERS = 12;       // copie rastremate dell'area per la sfumatura locale
  var AREA_MASK_ALPHA = 0.08;      // opacità di ogni copia (cumulata in cima ≈ 0,63)
  var AREA_MASK_MIN_SCALE = 0.06;  // ultima copia: 6% dell'altezza locale
  var AREA_MASK_BLUR = 2.6;        // leggera sfocatura della maschera per smussare le fasce

  /* v1.18.1 – maschera di sfumatura LOCALE: l'opacità è massima subito sotto la
     linea del profilo e cala fino a 0 sulla linea di base, in ogni colonna.
     Si ottiene impilando N copie dell'area rastremate verso la base (scala da 1
     a 0,06 dell'altezza locale), bianche con opacità AREA_MASK_ALPHA; una piccola
     feGaussianBlur smussa i passaggi tra le copie. La maschera è condivisa da
     tutte le categorie di fondo (il colore è dato dai path ritagliati). */
  function buildAreaMaskDef(m, uid) {
    var samples = m.samples || [];
    if (!samples.length) return '';
    var baseY = m.H - m.pad.b;
    var stride = Math.max(1, Math.ceil(samples.length / 220));
    var sel = [];
    for (var i = 0; i < samples.length; i += stride) sel.push(samples[i]);
    if (sel[sel.length - 1] !== samples[samples.length - 1]) sel.push(samples[samples.length - 1]);
    var firstX = sel[0].x.toFixed(1), lastX = sel[sel.length - 1].x.toFixed(1);
    var paths = [];
    for (var li = 0; li < AREA_MASK_LAYERS; li++) {
      var s = 1 - li * ((1 - AREA_MASK_MIN_SCALE) / (AREA_MASK_LAYERS - 1));
      var d = [];
      for (var k = 0; k < sel.length; k++) {
        var p = sel[k];
        var yy = baseY - s * (baseY - p.y);
        d.push((k === 0 ? 'M' : 'L') + p.x.toFixed(1) + ' ' + yy.toFixed(1));
      }
      d.push('L' + lastX + ' ' + baseY.toFixed(1) + ' L' + firstX + ' ' + baseY.toFixed(1) + ' Z');
      paths.push('<path d="' + d.join(' ') + '" fill-opacity="' + AREA_MASK_ALPHA + '"/>');
    }
    var fid = uid + 'MaskBlur';
    var mid = uid + 'Mask';
    return '<filter id="' + fid + '" filterUnits="userSpaceOnUse" x="' + (m.pad.l - 12) + '" y="' + (m.pad.t - 12) + '" width="' + (m.plotW + 24) + '" height="' + (m.plotH + 24) + '" color-interpolation-filters="sRGB">' +
        '<feGaussianBlur stdDeviation="' + AREA_MASK_BLUR + '"/></filter>' +
      '<mask id="' + mid + '" maskUnits="userSpaceOnUse" x="' + m.pad.l + '" y="' + m.pad.t + '" width="' + m.plotW + '" height="' + m.plotH + '" style="mask-type:alpha">' +
        '<g filter="url(#' + fid + ')" fill="#fff">' + paths.join('') + '</g>' +
      '</mask>';
  }

  /* v1.20.0 – difficoltà MTB (mtb:scale): intervalli visibili e grado al km. */
  var TECH_GRADES = ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];
  function techCls(grade) { return grade ? ('tech-' + grade.toLowerCase()) : 'tech-nd'; }
  function techBandIntervals(segments, startKm, endKm) {
    var s = Number(startKm), e = Number(endKm);
    if (!Array.isArray(segments) || !segments.length || !isFinite(s) || !isFinite(e) || !(e > s)) return [];
    var out = [];
    for (var i = 0; i < segments.length; i++) {
      var seg = segments[i];
      if (!seg || !isFinite(seg.fromKm) || !isFinite(seg.toKm)) continue;
      var f = Math.max(s, seg.fromKm), t = Math.min(e, seg.toKm);
      if (t > f + 1e-9) out.push({ fromKm: f, toKm: t, grade: (seg.grade && /^S[0-6]$/.test(seg.grade)) ? seg.grade : null });
    }
    return out;
  }
  function techGradeAt(segments, km) {
    if (!Array.isArray(segments) || !segments.length || typeof km !== 'number' || !isFinite(km)) return null;
    for (var i = 0; i < segments.length; i++) {
      var seg = segments[i];
      if (!seg) continue;
      if (km >= seg.fromKm - 1e-9 && (km < seg.toKm - 1e-9 || (i === segments.length - 1 && km <= seg.toKm + 1e-9))) {
        return (seg.grade && /^S[0-6]$/.test(seg.grade)) ? seg.grade : null;
      }
    }
    return null;
  }
  function techLegendHtml(ts) {
    if (!ts) return '';
    var nd = T('chart.techND');
    var html = '<div class="tech-legend"><span class="tech-legend-title">' + esc(T('chart.techLegendTitle')) + '</span>';
    var chips = [];
    if (ts.available) {
      TECH_GRADES.forEach(function (g) {
        var km = (ts.kmByGrade && ts.kmByGrade[g]) || 0;
        if (km > 0.05) chips.push('<li><span class="tech-chip ' + techCls(g) + '">' + g + '</span><strong>' + esc(fmtD(km, 1)) + '</strong></li>');
      });
      var ndKm = (ts.kmByGrade && ts.kmByGrade.ND) || 0;
      if (ndKm > 0.05) chips.push('<li><span class="tech-chip tech-nd">' + esc(nd) + '</span><strong>' + esc(fmtD(ndKm, 1)) + '</strong></li>');
      html += '<ul class="tech-legend-list">' + chips.join('') + '</ul>' +
        '<p class="tech-legend-note">' + esc(T('chart.techNote')) + '</p>';
    } else {
      // v1.26.0 – legenda S sempre presente: chip S.N/D con i km totali + nota specifica
      var ndTot = (ts.kmByGrade && ts.kmByGrade.ND) || ts.unclassifiedKm || ts.totalKm || 0;
      html += '<ul class="tech-legend-list"><li><span class="tech-chip tech-nd">' + esc(nd) + '</span><strong>' + esc(fmtD(ndTot, 1)) + '</strong></li></ul>';
      var noteKey = ts.reason === 'osm-unavailable' ? 'chart.techOsmNote'
        : (ts.reason === 'not-allowed' ? 'chart.techNotAllowedNote' : 'chart.techUnclassifiedNote');
      html += '<p class="tech-legend-note">' + esc(T(noteKey)) + '</p>';
    }
    html += '</div>';
    return html;
  }

  /* Etichetta del badge: «max 12,4% (7,1°)» per il più ripido, «8,0% (4,6°)» per gli altri.
     La finestra di calcolo (200 m) resta un dettaglio interno e non compare nell'etichetta. */
  function badgeLabel(seg) {
    var fs = formatSlope(seg.slopePct);
    return seg.rank === 1 ? 'max ' + fs.absText : fs.absText;
  }

  /* v1.39.0 – etichetta e titolo degli avvisi del terreno sul grafico */
  function terrainLabel(a) {
    if (!a || !a.type) return '';
    var v = (a.detail === null || a.detail === undefined) ? '' : String(a.detail);
    if (a.type === 'sac_scale') return T('terrain.sac_scale', { value: v });
    if (a.type === 'seasonal') return T('terrain.seasonal', { value: v });
    if (a.type === 'access_conditional') return T('terrain.access_conditional', { value: v });
    var key = 'terrain.' + a.type;
    var txt = T(key);
    return txt === key ? a.type : txt;
  }

  function terrainSegTitle(alert) {
    var label = terrainLabel(alert);
    var km = fmtD(alert.km, 1);
    var ranges = (alert.segments || []).map(function (s) { return fmtD(s.fromKm, 1) + '–' + fmtD(s.toKm, 1); }).join(', ');
    return T('rep.terrain.rowTitle', { label: label, km: km, ranges: ranges });
  }

  /* v1.39.1 – area sopra la linea del profilo (dalla sommità del grafico fino
     alla curva): usata come clipPath delle bande degli avvisi, così le bande
     incontrano la linea del profilo e non scendono fino in basso. */
  function terrainAboveProfilePath(m) {
    if (!m.samples || !m.samples.length) return '';
    var top = m.pad.t.toFixed(1);
    var d = 'M' + m.pad.l.toFixed(1) + ' ' + top + ' L' + (m.W - m.pad.r).toFixed(1) + ' ' + top;
    for (var i = m.samples.length - 1; i >= 0; i--) {
      d += ' L' + m.samples[i].x.toFixed(1) + ' ' + m.samples[i].y.toFixed(1);
    }
    return d + ' Z';
  }

  /* v1.39.1 – pattern tratteggiati per le bande degli avvisi del terreno:
     info in blu, warn in magenta/rosso; variante più intensa per l'avviso selezionato. */
  function terrainPatternDefs(uid) {
    var out = [];
    [['Info', 'info'], ['Warn', 'warn']].forEach(function (kind) {
      [false, true].forEach(function (sel) {
        var id = uid + 'Terrain' + kind[0] + (sel ? 'Sel' : '');
        var size = sel ? 6 : 7;
        var cls = ' is-' + kind[1] + (sel ? ' is-sel' : '');
        var mid = (size / 2).toFixed(1);
        out.push('<pattern id="' + id + '" width="' + size + '" height="' + size + '" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
          '<rect class="ec-terrain-pat-bg' + cls + '" width="' + size + '" height="' + size + '"/>' +
          '<line class="ec-terrain-pat-line' + cls + '" x1="0" y1="' + mid + '" x2="' + size + '" y2="' + mid + '"/>' +
          '</pattern>');
      });
    });
    return out.join('');
  }

  function buildSVG(model, uid, surfaceSegments, techScale, terrainOverlay) {
    var m = model;
    var clipId = uid + 'Clip';
    var showTerrain = !!(terrainOverlay && terrainOverlay.active && Array.isArray(terrainOverlay.segments) && terrainOverlay.segments.length);
    var aria = T('chart.aria', { min: fmtE(m.minEle, 0), max: fmtE(m.maxEle, 0), km: fmtD(m.totalKm, 1) });
    if (m.zoomed) aria += ' ' + T('chart.ariaView', { start: fmtD(m.viewStartKm, 1), end: fmtD(m.viewEndKm, 1) });
    var svg = [];

    // v1.18.0 – intervalli di fondo nella finestra corrente raggruppati per categoria
    var areaIntervals = surfaceAreaIntervals(surfaceSegments, m.viewStartKm, m.viewEndKm);
    var byCat = {};
    areaIntervals.forEach(function (iv) {
      var x1 = m.px(clamp(iv.fromKm, m.viewStartKm, m.viewEndKm));
      var x2 = m.px(clamp(iv.toKm, m.viewStartKm, m.viewEndKm));
      if (!(x2 > x1 + 0.01)) return;
      if (!byCat[iv.cat]) byCat[iv.cat] = [];
      byCat[iv.cat].push({ x1: x1, x2: x2 });
    });

    svg.push('<svg class="ec-svg" data-start-km="' + Number(m.viewStartKm.toFixed(6)) + '" data-end-km="' + Number(m.viewEndKm.toFixed(6)) +
      '" data-span-km="' + Number(m.spanKm.toFixed(6)) + '" viewBox="0 0 ' + m.W + ' ' + m.H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + esc(aria) + '">');

    // v1.18.1 – nessun gradiente globale: clip per categoria + maschera di
    // sfumatura locale ancorata alla linea del profilo (vedi buildAreaMaskDef).
    var defs = [];
    SURF_CATS.forEach(function (cat) {
      var rects = byCat[cat] || [];
      if (rects.length) {
        defs.push('<clipPath id="' + uid + 'Clip' + catCap(cat) + '">');
        rects.forEach(function (r) {
          defs.push('<rect x="' + r.x1.toFixed(2) + '" y="' + m.pad.t + '" width="' + (r.x2 - r.x1).toFixed(2) + '" height="' + m.plotH + '"/>');
        });
        defs.push('</clipPath>');
      }
    });
    defs.push('<clipPath id="' + clipId + '"><rect x="' + m.pad.l + '" y="' + m.pad.t + '" width="' + m.plotW + '" height="' + m.plotH + '"/></clipPath>');
    defs.push(buildAreaMaskDef(m, uid));
    if (showTerrain) {
      defs.push(terrainPatternDefs(uid));
      defs.push('<clipPath id="' + uid + 'TerrainClip"><path d="' + terrainAboveProfilePath(m) + '"/></clipPath>');
    }
    svg.push('<defs>' + defs.join('') + '</defs>');

    // griglia orizzontale + etichette Y
    m.ticksY.forEach(function (v, yi) {
      var y = m.py(v);
      svg.push('<line class="ec-grid" x1="' + m.pad.l + '" y1="' + y.toFixed(1) + '" x2="' + (m.W - m.pad.r) + '" y2="' + y.toFixed(1) + '"/>');
      svg.push('<text class="ec-text ec-y" x="' + (m.pad.l - 9) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end">' + esc(m.tickYLabels[yi]) + '</text>');
    });
    // etichette X
    m.ticksX.forEach(function (v, xi) {
      var x = m.px(v);
      svg.push('<line class="ec-tick" x1="' + x.toFixed(1) + '" y1="' + (m.H - m.pad.b) + '" x2="' + x.toFixed(1) + '" y2="' + (m.H - m.pad.b + 5) + '"/>');
      svg.push('<text class="ec-text ec-x" x="' + x.toFixed(1) + '" y="' + (m.H - m.pad.b + 20) + '" text-anchor="middle">' + esc(m.tickXLabels[xi]) + '</text>');
    });
    svg.push('<text class="ec-text ec-axis-label" x="' + (m.W - m.pad.r) + '" y="' + (m.H - 4) + '" text-anchor="end">' + esc(T('chart.axisX', { u: dUnit() })) + '</text>');
    svg.push('<text class="ec-text ec-axis-label" x="8" y="15" text-anchor="start">' + esc(T('chart.axisY', { u: eUnit() })) + '</text>');

    // area, bande e linea ritagliate sull'area del grafico; i marker restano interi anche ai bordi
    var baseY = (m.H - m.pad.b).toFixed(1);
    var linePath = m.samples.map(function (p, i) { return (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ' ' + p.y.toFixed(1); }).join(' ');
    var areaPath = linePath + ' L' + m.samples[m.samples.length - 1].x.toFixed(1) + ' ' + baseY + ' L' + m.samples[0].x.toFixed(1) + ' ' + baseY + ' Z';
    svg.push('<g clip-path="url(#' + clipId + ')">');
    // v1.18.1 – path colorati per categoria (colore via CSS --sb-* / --chart-line),
    // ritagliati per intervallo e sfumati dalla maschera locale condivisa.
    var areaPaths = [];
    SURF_CATS.forEach(function (cat) {
      var rects = byCat[cat];
      if (!rects || !rects.length) return;
      var cid = uid + 'Clip' + catCap(cat);
      areaPaths.push('<path class="ec-area ec-area-' + cat + '" d="' + areaPath + '" clip-path="url(#' + cid + ')"/>');
    });
    if (!areaPaths.length) areaPaths.push('<path class="ec-area ec-area-unknown" d="' + areaPath + '"/>');
    svg.push('<g mask="url(#' + uid + 'Mask)">' + areaPaths.join('') + '</g>');

    // bande dei tratti più ripidi (dietro la linea del profilo)
    m.badges.forEach(function (b) {
      svg.push('<rect class="ec-steep-band ec-steep-' + b.rank + '" x="' + b.x1.toFixed(1) + '" y="' + m.pad.t + '" width="' + b.width.toFixed(1) + '" height="' + m.plotH + '" rx="3"/>');
    });
    // v1.39.1 – bande verticali degli avvisi del terreno (solo con overlay attivo):
    // tratteggio colorato sopra fondo/tratti ripidi, dietro la linea del profilo.
    // I rect coprono l'area del grafico ma sono ritagliati dal clipPath
    // «TerrainClip» (area sopra la linea del profilo): le bande incontrano la
    // linea del profilo e non arrivano fino in basso; il clipPath esterno le
    // ritaglia anche su zoom/pan.
    if (showTerrain) {
      var tParts = [];
      terrainOverlay.segments.forEach(function (seg) {
        var f = Math.max(seg.fromKm, m.viewStartKm), t = Math.min(seg.toKm, m.viewEndKm);
        var w = m.px(t) - m.px(f);
        if (!(w > 0.4)) return;
        var alert = terrainOverlay.alerts[seg.alertIndex];
        if (!alert) return;
        var sel = terrainOverlay.selected !== null && terrainOverlay.selected === seg.alertIndex;
        var sev = seg.severity === 'warn' ? 'warn' : 'info';
        var pat = uid + 'Terrain' + (sev === 'warn' ? 'Warn' : 'Info') + (sel ? 'Sel' : '');
        var cls = 'ec-terrain-seg is-' + sev + (sel ? ' is-selected' : '');
        tParts.push('<rect class="' + cls + '" data-alert-index="' + seg.alertIndex + '" data-severity="' + sev +
          '" x="' + m.px(f).toFixed(1) + '" y="' + m.pad.t.toFixed(1) + '" width="' + Math.max(1, w).toFixed(1) +
          '" height="' + m.plotH.toFixed(1) + '" fill="url(#' + pat + ')"><title>' + esc(terrainSegTitle(alert)) + '</title></rect>');
      });
      if (tParts.length) svg.push('<g class="ec-terrain-group" clip-path="url(#' + uid + 'TerrainClip)" aria-hidden="true">' + tParts.join('') + '</g>');
    }
    svg.push('<path class="ec-line" d="' + linePath + '"/>');
    svg.push('</g>');

    // v1.20.0/v1.26.0 – fascia difficoltà sentiero (S0–S6 / S.N/D) sempre presente
    // in basso nel grafico; se non ci sono tratti classificati è grigia piena S.N/D.
    if (techScale) {
      var tSegs = (Array.isArray(techScale.segments) && techScale.segments.length)
        ? techScale.segments
        : [{ fromKm: m.viewStartKm, toKm: m.viewEndKm, grade: null }];
      var techIvs = techBandIntervals(tSegs, m.viewStartKm, m.viewEndKm);
      var bandH = 13;
      var bandTop = m.H - m.pad.b - bandH - 2;
      var bParts = [];
      techIvs.forEach(function (iv) {
        var x1 = m.px(clamp(iv.fromKm, m.viewStartKm, m.viewEndKm));
        var x2 = m.px(clamp(iv.toKm, m.viewStartKm, m.viewEndKm));
        var w = x2 - x1;
        if (!(w > 0.15)) return;
        bParts.push('<rect class="ec-sband ' + techCls(iv.grade) + '" x="' + x1.toFixed(1) + '" y="' + bandTop.toFixed(1) + '" width="' + Math.max(0.8, w).toFixed(1) + '" height="' + bandH + '" data-grade="' + (iv.grade || 'ND') + '"/>');
        var shortLbl = iv.grade ? iv.grade : T('chart.techNDShort');
        if (w >= (iv.grade ? 17 : 24)) {
          bParts.push('<text class="ec-sband-label" x="' + ((x1 + x2) / 2).toFixed(1) + '" y="' + (bandTop + bandH - 3.2).toFixed(1) + '" text-anchor="middle">' + esc(shortLbl) + '</text>');
        }
      });
      if (bParts.length) svg.push('<g class="ec-sband-group" clip-path="url(#' + clipId + ')" aria-hidden="true">' + bParts.join('') + '</g>');
    }

    // punto di quota massima (solo se nella finestra)
    if (m.maxPoint) {
      svg.push('<circle class="ec-max-dot" cx="' + m.maxPoint.x.toFixed(1) + '" cy="' + m.maxPoint.y.toFixed(1) + '" r="' + MAX_R + '" data-km="' + m.maxPoint.km.toFixed(3) + '"><title>' +
        esc(T('chart.maxTitle', { ele: fmtE(m.maxPoint.ele, 0), dist: fmtD(m.maxPoint.km, 1) })) + '</title></circle>');
    }

    // waypoint visibili (pallini numerati; partenza/arrivo come cerchio verde)
    m.waypoints.forEach(function (w) {
      if (w.kind === 'start' || w.kind === 'end') {
        svg.push('<circle class="ec-wp ec-wp-endpoint" cx="' + w.x.toFixed(1) + '" cy="' + w.y.toFixed(1) + '" r="6" data-km="' + w.km.toFixed(2) + '"><title>' +
          esc(T('chart.wpTitle', { name: w.name, dist: tipDist(w.km, 1) })) + '</title></circle>');
      } else {
        svg.push('<g class="ec-wp-group" data-km="' + w.km.toFixed(2) + '">' +
          '<circle class="ec-wp" cx="' + w.x.toFixed(1) + '" cy="' + w.y.toFixed(1) + '" r="9"/>' +
          '<text class="ec-wp-num" x="' + w.x.toFixed(1) + '" y="' + (w.y + 3.2).toFixed(1) + '" text-anchor="middle">' + w.seq + '</text></g>');
      }
    });

    // cursore (nascosto finché il puntatore è sul grafico)
    svg.push('<g class="ec-cursor" style="display:none">' +
      '<line class="ec-cursor-line" x1="0" y1="' + m.pad.t + '" x2="0" y2="' + (m.H - m.pad.b) + '"/>' +
      '<circle class="ec-cursor-dot surf-unknown" data-surface="unknown" cx="0" cy="0" r="5.5"/></g>');

    // badge numerati grandi (sopra il tracciato; nessuna etichetta fissa)
    m.badges.forEach(function (b) {
      var seg = b.seg, fs = formatSlope(seg.slopePct);
      var name = seg.rank === 1 ? T('chart.badgeTitle.name1') : T('chart.badgeTitle.nameN', { rank: seg.rank });
      var title = T('chart.badgeTitle', {
        name: name, slope: fs.absText,
        range: distNum(seg.startKm, 1) + '–' + distNum(seg.endKm, 1), u: dUnit(),
        gain: fmtE(seg.gainM, 0)
      });
      svg.push('<g class="ec-steep-badge ec-steep-badge-' + seg.rank + '" data-rank="' + seg.rank + '"><title>' + esc(title) + '</title>' +
        '<circle cx="' + b.bx.toFixed(1) + '" cy="' + b.by.toFixed(1) + '" r="' + BADGE_R + '"/>' +
        '<text x="' + b.bx.toFixed(1) + '" y="' + (b.by + 4.6).toFixed(1) + '" text-anchor="middle">' + seg.rank + '</text></g>');
    });

    // overlay per hover/touch/zoom (sopra a tutto)
    svg.push('<rect class="ec-overlay" x="' + m.pad.l + '" y="' + m.pad.t + '" width="' + m.plotW + '" height="' + m.plotH + '" fill="transparent"/>');
    svg.push('</svg>');
    return svg.join('');
  }

  /* Legenda HTML dei tratti più ripidi (globale); se non ci sono tratti sopra soglia
     mostra la nota «Percorso senza pendenze rilevanti». */
  function steepLegendHtml(model) {
    var segs = (model.steep && model.steep.segments) || [];
    if (!segs.length) return '<p class="steep-empty-note">' + esc(T('chart.noSteep')) + '</p>';
    var html = '<div class="steep-legend"><span class="steep-legend-title">' + esc(T('chart.legendTitle')) + '</span><ul>';
    segs.forEach(function (s) {
      var fs = formatSlope(s.slopePct);
      var rangeTxt = distNum(s.startKm, 1) + '–' + distNum(s.endKm, 1);
      var rangeHtml = T('chart.legendRange', { u: dUnit(), range: rangeTxt });
      var restHtml = T('chart.legendRest', { slope: fs.absText, gain: fmtE(s.gainM, 0) });
      html += '<li><span class="steep-pill ec-steep-pill-' + s.rank + '">' + s.rank + '</span>' +
        '<span class="steep-item"><strong>' + esc(rangeHtml) + '</strong>' + esc(restHtml) + '</span></li>';
    });
    html += '</ul></div>';
    return html;
  }

  /* Disegna il grafico nel contenitore, collega tooltip, marker e zoom.
     opts.onHover({ km, ele }) viene chiamato quando cambia il punto sotto il puntatore
     (campione del profilo, badge o punto di quota massima); opts.onHover(null) quando
     il puntatore lascia il grafico. */
  function render(container, result, opts) {
    if (!container) return null;
    opts = opts || {};
    var onHover = typeof opts.onHover === 'function' ? opts.onHover : null;

    if (typeof container._tpChartCleanup === 'function') {
      try { container._tpChartCleanup(); } catch (eClean) { /* ignora */ }
      container._tpChartCleanup = null;
    }

    var route = result.route;
    var surfaceSegments = (route.surfaces && Array.isArray(route.surfaces.segments)) ? route.surfaces.segments : [];
    // v1.39.0 – overlay avvisi del terreno (spento di default; attivabile con _tpSetTerrainOverlay)
    var terrainData = (route.terrain && route.terrain.status === 'ok') ? route.terrain : null;
    var terrainOverlay = {
      active: !!(opts.terrainOverlay && opts.terrainOverlay.active) && !!(terrainData && Array.isArray(terrainData.segments) && terrainData.segments.length),
      selected: (opts.terrainOverlay && typeof opts.terrainOverlay.selected === 'number') ? opts.terrainOverlay.selected : null,
      alerts: (terrainData && Array.isArray(terrainData.alerts)) ? terrainData.alerts : [],
      segments: (terrainData && Array.isArray(terrainData.segments)) ? terrainData.segments : []
    };
    function terrainOverlayModel() {
      return (terrainOverlay.active && terrainOverlay.segments.length) ? terrainOverlay : null;
    }
    /* v1.39.1 – avvisi del terreno che coprono il km indicato (solo con overlay
       attivo); usati dal tooltip condiviso tra hover e riproduzione. */
    function terrainAlertsAt(km) {
      if (!terrainOverlay.active || !terrainOverlay.alerts.length) return [];
      var found = [], used = {}, anyWithSegments = false;
      for (var i = 0; i < terrainOverlay.alerts.length; i++) {
        var a = terrainOverlay.alerts[i];
        if (!a || !Array.isArray(a.segments) || !a.segments.length) continue;
        anyWithSegments = true;
        for (var j = 0; j < a.segments.length; j++) {
          var s = a.segments[j];
          if (km >= s.fromKm - 1e-9 && km <= s.toKm + 1e-9) { found.push(a); used[i] = true; break; }
        }
      }
      if (!anyWithSegments) {
        terrainOverlay.segments.forEach(function (seg) {
          if (used[seg.alertIndex]) return;
          if (km < seg.fromKm - 1e-9 || km > seg.toKm + 1e-9) return;
          var al = terrainOverlay.alerts[seg.alertIndex];
          if (al) { used[seg.alertIndex] = true; found.push(al); }
        });
      }
      return found;
    }
    function surfaceAt(km) {
      return (TP.Geo && typeof TP.Geo.surfaceCategoryAt === 'function') ? TP.Geo.surfaceCategoryAt(surfaceSegments, km) : 'unknown';
    }
    var base = buildBase(route.points10m, route.waypoints);
    if (!base) {
      container.innerHTML = '<p class="inline-note">' + esc(T('chart.empty')) + '</p>';
      return null;
    }
    // v1.26.0 – la scala S è sempre mostrata: se il percorso non porta dati S
    // (vecchi risultati o dati mancanti) si usa una fascia grigia piena S.N/D.
    var techScale = route.techScale || {
      applicable: true, available: false, reason: 'osm-unavailable', engine: route.engine || null, source: 'osm-way-tags',
      totalKm: +base.totalKm.toFixed(4), classifiedKm: 0, unclassifiedKm: +base.totalKm.toFixed(4),
      segments: base.totalKm > 0 ? [{ fromKm: 0, toKm: +base.totalKm.toFixed(4), grade: null }] : [],
      kmByGrade: { S0: 0, S1: 0, S2: 0, S3: 0, S4: 0, S5: 0, S6: 0, ND: +base.totalKm.toFixed(4) }
    };
    var uid = 'tpElevGrad';
    var steep = base.steep;
    var maxSlopeHtml = steep.maxSlopePct !== null && steep.maxSlopePct !== undefined
      ? esc(formatSlope(steep.maxSlopePct).absText)
      : '–';
    var maxSlopeTitle = T('chart.stat.maxSlopeTitle', { w: fmtE(steep.windowM || 200, 0) });
    // v1.20.1 – legende e nota PRIMA dell'intestazione e del grafico, così il
    // grafico termina la sezione 3 e resta subito sopra la sezione 4 (Mappa).
    container.innerHTML =
      techLegendHtml(techScale) +
      steepLegendHtml(base) +
      '<p class="chart-hint">' + esc(T('chart.hint')) + '</p>' +
      '<div class="chart-head">' +
        '<div class="chart-head-main"><span class="chart-title">' + esc(T('chart.title')) + '</span><span class="chart-sub">' + esc(T('chart.sub')) + '<span class="chart-range" hidden></span></span></div>' +
        '<div class="chart-head-side">' +
          '<div class="chart-stats"><span><strong>+' + esc(fmtE(route.dPlus, 0)) + '</strong> ' + esc(T('chart.stat.dPlus')) + '</span><span><strong>' + esc(fmtE(typeof route.eleMax === 'number' ? route.eleMax : base.maxEle, 0)) + '</strong> ' + esc(T('chart.stat.maxEle')) + '</span><span><strong>' + esc(ratioNum(route.dPlusPerKm, 1) + ' ' + rUnit()) + '</strong></span><span title="' + esc(maxSlopeTitle) + '"><strong>' + maxSlopeHtml + '</strong> ' + esc(T('chart.stat.maxSlope')) + '</span></div>' +
          '<div class="chart-tools" role="group" aria-label="' + esc(T('chart.zoomGroup')) + '">' +
            '<button type="button" class="ec-zoom-btn" data-zoom="in" aria-label="' + esc(T('chart.zoomIn')) + '" title="' + esc(T('chart.zoomInTitle')) + '">+</button>' +
            '<button type="button" class="ec-zoom-btn" data-zoom="out" aria-label="' + esc(T('chart.zoomOut')) + '" title="' + esc(T('chart.zoomOutTitle')) + '">−</button>' +
            '<button type="button" class="ec-zoom-btn ec-zoom-fit" data-zoom="fit" aria-label="' + esc(T('chart.zoomFit')) + '" title="' + esc(T('chart.zoomFit')) + '">' +
              '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="chart-wrap">' +
        '<div class="ec-host"></div>' +
        '<div class="chart-tooltip" hidden></div>' +
        '<div class="chart-marktip" hidden></div>' +
      '</div>' +
      '<div class="chart-playbar" role="group" aria-label="' + esc(T('chart.playbackGroup')) + '">' +
        '<div class="ec-play-buttons">' +
          '<button type="button" class="ec-play-btn ec-play-toggle" data-play="toggle" aria-label="' + esc(T('chart.play')) + '" title="' + esc(T('chart.playTitle')) + '">' +
            '<svg class="ic-play" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg>' +
            '<svg class="ic-pause" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>' +
          '</button>' +
          '<button type="button" class="ec-play-btn ec-play-stop" data-play="stop" aria-label="' + esc(T('chart.stop')) + '" title="' + esc(T('chart.stopTitle')) + '">' +
            '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.8"/></svg>' +
          '</button>' +
          '<button type="button" class="ec-play-btn ec-play-loop" data-play="loop" aria-pressed="false" aria-label="' + esc(T('chart.loop')) + '" title="' + esc(T('chart.loopTitle')) + '">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/></svg>' +
            '<span>' + esc(T('chart.loop')) + '</span>' +
          '</button>' +
        '</div>' +
        '<div class="ec-play-speed">' +
          '<label class="ec-play-speed-label" for="' + uid + 'Speed">' + esc(T('chart.speed')) + '</label>' +
          '<input type="range" class="ec-play-range" id="' + uid + 'Speed" min="0.25" max="4" step="0.25" value="1" aria-label="' + esc(T('chart.speedTitle')) + '" aria-valuetext="1×">' +
          '<output class="ec-play-speed-val" for="' + uid + 'Speed">1×</output>' +
        '</div>' +
        '<div class="ec-play-readout" title="' + esc(T('chart.readoutAria')) + '"><span class="ec-play-km"></span><span class="ec-play-ele"></span></div>' +
      '</div>';

    var wrap = container.querySelector('.chart-wrap');
    var host = container.querySelector('.ec-host');
    var tip = container.querySelector('.chart-tooltip');
    var marktip = container.querySelector('.chart-marktip');
    var btnIn = container.querySelector('[data-zoom="in"]');
    var btnOut = container.querySelector('[data-zoom="out"]');
    var btnFit = container.querySelector('[data-zoom="fit"]');
    var rangeLabel = container.querySelector('.chart-range');
    // v1.36.0 – controlli di riproduzione del profilo
    var btnPlay = container.querySelector('[data-play="toggle"]');
    var btnStop = container.querySelector('[data-play="stop"]');
    var btnLoop = container.querySelector('[data-play="loop"]');
    var speedRange = container.querySelector('.ec-play-range');
    var speedVal = container.querySelector('.ec-play-speed-val');
    var readoutKm = container.querySelector('.ec-play-km');
    var readoutEle = container.querySelector('.ec-play-ele');

    var viewModel = null;
    var svg = null, overlay = null, cursor = null, cursorLine = null, cursorDot = null;
    var lastKey = null;
    var pointerInside = false;
    var lastClient = null;
    var drag = null;
    var touchPinned = false;
    var hoverActive = false;
    var play = {
      active: false, playing: false, km: 0, speed: 1, loop: false,
      raf: 0, timer: 0, lastTs: 0, baseSec: playbackDurationSec(base.totalKm), lastTipPaint: 0
    };

    function grabRefs() {
      svg = host.querySelector('.ec-svg');
      overlay = host.querySelector('.ec-overlay');
      cursor = host.querySelector('.ec-cursor');
      cursorLine = host.querySelector('.ec-cursor-line');
      cursorDot = host.querySelector('.ec-cursor-dot');
      if (overlay) {
        // listener diretti sull'overlay: funzionano anche con eventi sintetici non bubbling
        overlay.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); onPointerDown(ev); });
        overlay.addEventListener('pointermove', function (ev) { ev.stopPropagation(); onPointerMove(ev); });
        overlay.addEventListener('pointerup', function (ev) { ev.stopPropagation(); onPointerUp(ev); });
        overlay.addEventListener('pointercancel', function (ev) { ev.stopPropagation(); onPointerCancel(ev); });
        overlay.addEventListener('pointerleave', function (ev) { onWrapLeave(ev); });
      }
    }

    function notifyHover(key, km, ele) {
      if (key === lastKey) return;
      lastKey = key;
      if (onHover) onHover(key === null ? null : { km: km, ele: ele });
    }

    function clearHover() {
      hoverActive = false;
      if (cursor) cursor.style.display = 'none';
      tip.hidden = true;
      marktip.hidden = true;
      wrap.classList.remove('ec-over-marker');
      // v1.36.0 - uscendo dal grafico il cursore torna alla posizione di riproduzione
      if (play && play.active) paintPlayback({ force: true });
      else notifyHover(null);
    }

    function clientToSvg(clientX, clientY) {
      if (!svg) return null;
      var rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return { x: (clientX - rect.left) / rect.width * W, y: (clientY - rect.top) / rect.height * H, rect: rect, scale: rect.width / W };
    }

    function insidePlot(p) {
      return p.x >= PAD.l && p.x <= W - PAD.r && p.y >= PAD.t && p.y <= H - PAD.b;
    }

    /* Hit-test dei marker: badge numerati (priorità) e punto di quota massima.
       La tolleranza cresce in unità SVG quando il grafico è ristretto (touch). */
    function hitMarker(p) {
      var vm = viewModel;
      if (!vm) return null;
      var scale = Math.max(0.2, p.scale || 1);
      var best = null, bestD = Infinity;
      var badgeHit = BADGE_R + 6 / scale;
      vm.badges.forEach(function (b) {
        var dx = p.x - b.bx, dy = p.y - b.by, dd = Math.sqrt(dx * dx + dy * dy);
        if (dd <= badgeHit && dd < bestD) {
          bestD = dd;
          best = { type: 'badge', badge: b, key: 'badge:' + b.rank, x: b.bx, y: b.by, radius: BADGE_R };
        }
      });
      if (best) {
        var km = clamp(vm.viewStartKm + clamp((best.x - PAD.l) / vm.plotW, 0, 1) * vm.spanKm, vm.viewStartKm, vm.viewEndKm);
        best.km = km;
        best.ele = interpEle(vm.valid, km * 1000);
        return best;
      }
      if (vm.maxPoint) {
        var mp = vm.maxPoint;
        var ddx = p.x - mp.x, ddy = p.y - mp.y, dm = Math.sqrt(ddx * ddx + ddy * ddy);
        if (dm <= MAX_R + 9 / scale) {
          return { type: 'max', key: 'max', x: mp.x, y: mp.y, radius: MAX_R, km: mp.km, ele: mp.ele };
        }
      }
      return null;
    }

    function markerHtml(marker) {
      if (marker.type === 'badge') {
        var seg = marker.badge.seg;
        return '<span class="steep-pill ec-steep-pill-' + seg.rank + '">' + seg.rank + '</span> ' +
          '<span class="marktip-text">' + esc(badgeLabel(seg)) + '</span>';
      }
      return '<span class="marktip-dot" aria-hidden="true"></span><span class="marktip-text">' +
        esc(T('chart.markMax', { ele: fmtE(marker.ele, 0), dist: tipDist(marker.km, 1) })) + '</span>';
    }

    function positionMarktip(marker, p) {
      marktip.innerHTML = markerHtml(marker);
      marktip.hidden = false;
      var wrapRect = wrap.getBoundingClientRect();
      var rect = p.rect;
      var sx = rect.width / W, sy = rect.height / H;
      var mx = (rect.left - wrapRect.left) + marker.x * sx;
      var my = (rect.top - wrapRect.top) + marker.y * sy;
      var rpx = marker.radius * sx;
      var tw = marktip.offsetWidth || 170;
      var th = marktip.offsetHeight || 30;
      var left = mx + rpx + 10;
      if (left + tw > wrapRect.width - 6) left = mx - rpx - 10 - tw;
      if (left < 6) left = 6;
      var top = my - th / 2;
      if (top < 6) top = 6;
      if (top + th > wrapRect.height - 6) top = Math.max(6, wrapRect.height - th - 6);
      marktip.style.left = left + 'px';
      marktip.style.top = top + 'px';
    }

    /* Posiziona il cursore del grafico (pallino colorato come il fondo stradale, v1.13.0). */
    function paintCursorAt(km, x, y) {
      if (!cursor || !cursorLine || !cursorDot) return;
      cursor.style.display = '';
      cursorLine.setAttribute('x1', x.toFixed(1)); cursorLine.setAttribute('x2', x.toFixed(1));
      cursorDot.setAttribute('cx', x.toFixed(1)); cursorDot.setAttribute('cy', y.toFixed(1));
      var surfCat = surfaceAt(km);
      cursorDot.setAttribute('class', 'ec-cursor-dot surf-' + surfCat);
      cursorDot.setAttribute('data-surface', surfCat);
    }

    function positionTip(relX) {
      var wrapRect = wrap.getBoundingClientRect();
      var tw = tip.offsetWidth || 150;
      var left = relX + 14;
      if (left + tw > wrapRect.width - 6) left = relX - tw - 14;
      if (left < 6) left = 6;
      tip.style.left = left + 'px';
      tip.style.top = '14px';
    }

    /* Contenuto del tooltip condiviso tra hover manuale e riproduzione (v1.36.0). */
    function tooltipHtml(vm, km, ele) {
      var surfCat = surfaceAt(km);
      var near = null, nearD = 1.2;
      vm.waypoints.forEach(function (w) {
        var d = Math.abs(w.km - km);
        if (d < nearD) { nearD = d; near = w; }
      });
      var slopeLocal = slopeAtKm(vm.valid, km);
      var slopeHtml = slopeLocal !== null ? '<div class="tip-slope">' + esc(T('chart.tipSlope', { slope: formatSlope(slopeLocal).text })) + '</div>' : '';
      var surfNameKey = 'chart.surf.' + surfCat;
      var surfName = (TP.I18N && TP.I18N.has && TP.I18N.has(surfNameKey)) ? T(surfNameKey) : surfCat;
      var surfHtml = '<div class="tip-surface"><span class="tip-surf-dot surf-' + surfCat + '" aria-hidden="true"></span><span>' +
        esc(T('chart.tipSurface', { name: surfName })) + '</span></div>';
      var techHtml = '';
      if (techScale) {
        var techGrade = techScale.available ? techGradeAt(techScale.segments, km) : null;
        var techTxt = techGrade ? (techGrade + ' (mtb:scale ' + techGrade.charAt(1) + ')') : T('chart.techND');
        techHtml = '<div class="tip-tech"><span class="tip-tech-dot ' + techCls(techGrade) + '" aria-hidden="true"></span><span>' +
          esc(T('chart.tipTech', { grade: techTxt })) + '</span></div>';
      }
      var terrainHtml = '';
      var terrHits = terrainAlertsAt(km);
      if (terrHits.length) {
        var terrNames = terrHits.map(terrainLabel).join(' · ');
        var terrKey = terrHits.length === 1 ? 'chart.tipTerrain' : 'chart.tipTerrains';
        var terrDots = terrHits.map(function (a) {
          return '<span class="tip-terrain-dot is-' + (a.severity === 'warn' ? 'warn' : 'info') + '"></span>';
        }).join('');
        terrainHtml = '<div class="tip-terrain"><span class="tip-terrain-dots" aria-hidden="true">' + terrDots + '</span><span>' +
          esc(T(terrKey, { names: terrNames })) + '</span></div>';
      }
      var nearTxt = '';
      if (near) {
        nearTxt = near.kind === 'start' ? T('chart.near.start') : (near.kind === 'end' ? T('chart.near.end') : T('chart.near.waypoint', { n: near.seq }));
      }
      return '<div class="tip-main"><strong>' + esc(tipDist(km, 1)) + '</strong><span>' + esc(fmtE(ele, 0)) + '</span></div>' +
        slopeHtml + surfHtml + techHtml + terrainHtml +
        (near ? '<div class="tip-sub">' + esc(near.name + nearTxt) + '</div>' : '');
    }

    function updateHoverAt(clientX, clientY) {
      var p = clientToSvg(clientX, clientY);
      if (!p || !insidePlot(p)) { clearHover(); return; }
      pointerInside = true;
      lastClient = { x: clientX, y: clientY };
      hoverActive = true;
      var vm = viewModel;
      var marker = hitMarker(p);
      if (marker) {
        if (cursor) cursor.style.display = 'none';
        tip.hidden = true;
        wrap.classList.add('ec-over-marker');
        positionMarktip(marker, p);
        notifyHover(marker.key, marker.km, marker.ele);
        return;
      }
      wrap.classList.remove('ec-over-marker');
      marktip.hidden = true;
      var km = vm.viewStartKm + clamp((p.x - PAD.l) / vm.plotW, 0, 1) * vm.spanKm;
      // campione più vicino nella finestra visibile
      var best = vm.samples[0], bestDist = Infinity;
      for (var i = 0; i < vm.samples.length; i++) {
        var dd = Math.abs(vm.samples[i].km - km);
        if (dd < bestDist) { bestDist = dd; best = vm.samples[i]; }
      }
      hoverActive = true;
      notifyHover('s:' + best.km, best.km, best.ele);
      paintCursorAt(best.km, best.x, best.y);
      tip.innerHTML = tooltipHtml(vm, best.km, best.ele);
      tip.hidden = false;
      positionTip(clientX - wrap.getBoundingClientRect().left);
      return;
    }

    function updateControls() {
      var vm = viewModel;
      var canZoomIn = base.totalKm > base.minSpanKm + 1e-9 && vm.spanKm > base.minSpanKm + 1e-9;
      btnIn.disabled = !canZoomIn;
      btnOut.disabled = !vm.zoomed;
      btnFit.disabled = !vm.zoomed;
      if (vm.zoomed) {
        rangeLabel.textContent = T('chart.range', { u: dUnit(), range: distNum(vm.viewStartKm, 1) + '–' + distNum(vm.viewEndKm, 1) });
        rangeLabel.hidden = false;
      } else {
        rangeLabel.hidden = true;
        rangeLabel.textContent = '';
      }
    }

    /* v1.36.0 – riproduzione del profilo: Play/Pausa, Stop, Loop, velocità 0,25×–4×.
       Il cursore del grafico e il pallino sulla mappa seguono play.km; zoom, fit e
       trascinamento restano liberi durante la riproduzione. */
    function nowMs() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

    function paintReadout(km) {
      if (!readoutKm || !readoutEle) return;
      var k = clamp(Number(km) || 0, 0, base.totalKm);
      readoutKm.textContent = distNum(k, 1) + ' / ' + distNum(base.totalKm, 1) + ' ' + dUnit();
      readoutEle.textContent = ' · ' + eleNum(interpEle(base.valid, k * 1000), 0) + ' ' + eUnit();
    }

    function updatePlayUI() {
      if (btnPlay) {
        btnPlay.setAttribute('aria-label', T(play.playing ? 'chart.pause' : 'chart.play'));
        btnPlay.setAttribute('title', T(play.playing ? 'chart.pauseTitle' : 'chart.playTitle'));
        btnPlay.classList.toggle('is-playing', play.playing);
      }
      if (btnLoop) {
        btnLoop.classList.toggle('is-on', play.loop);
        btnLoop.setAttribute('aria-pressed', play.loop ? 'true' : 'false');
      }
      container.classList.toggle('ec-play-active', play.active);
      container.classList.toggle('ec-play-running', play.playing);
    }

    /* Disegna il cursore di riproduzione nella vista corrente (se il km è visibile)
       e aggiorna il pallino sulla mappa tramite onHover; con l'hover manuale attivo
       non disegna nulla (l'hover ha la precedenza). */
    function paintPlayback(opts) {
      opts = opts || {};
      if (!play.active || hoverActive || !viewModel) return;
      var vm = viewModel;
      var km = clamp(play.km, 0, base.totalKm);
      var ele = interpEle(base.valid, km * 1000);
      var inView = km >= vm.viewStartKm - 1e-9 && km <= vm.viewEndKm + 1e-9;
      if (inView && cursor && cursorLine && cursorDot) {
        var x = vm.px(km), y = vm.py(ele);
        paintCursorAt(km, x, y);
        var now = nowMs();
        if (opts.force || !play.playing || (now - play.lastTipPaint) >= 70) {
          play.lastTipPaint = now;
          tip.innerHTML = tooltipHtml(vm, km, ele);
          tip.hidden = false;
          var rect = svg.getBoundingClientRect(), wrapRect = wrap.getBoundingClientRect();
          positionTip((rect.left - wrapRect.left) + x * (rect.width / W));
        }
      } else {
        if (cursor) cursor.style.display = 'none';
        tip.hidden = true;
        marktip.hidden = true;
      }
      notifyHover('p:' + Math.round(km * 200), km, ele);
    }

    function clearFrame() {
      if (play.raf) { cancelAnimationFrame(play.raf); play.raf = 0; }
      if (play.timer) { clearTimeout(play.timer); play.timer = 0; }
    }

    /* Pianifica il prossimo passo: requestAnimationFrame nel browser visibile, con un
       timer di riserva (100 ms) se rAF non viene servito (headless o scheda in background). */
    function scheduleFrame() {
      clearFrame();
      play.raf = requestAnimationFrame(tick);
      play.timer = setTimeout(function () {
        play.timer = 0;
        if (play.raf) { cancelAnimationFrame(play.raf); play.raf = 0; }
        tick(nowMs());
      }, 100);
    }

    function tick() {
      clearFrame();
      if (!play.playing) return;
      // clock unico (performance.now) sia per rAF sia per il timer di riserva
      var now = nowMs();
      if (!play.lastTs) play.lastTs = now;
      var dt = Math.min(250, Math.max(0, now - play.lastTs));
      play.lastTs = now;
      var step = playbackAdvance(play.km, dt, base.totalKm, play.speed, play.loop, play.baseSec);
      play.km = step.km;
      paintReadout(play.km);
      if (step.ended) {
        play.playing = false;
        updatePlayUI();
        paintPlayback({ force: true });
        return;
      }
      paintPlayback({});
      scheduleFrame();
    }

    function startPlay() {
      if (play.playing) return;
      if (!play.active) { play.active = true; play.km = 0; }
      if (play.km >= base.totalKm - 1e-9) play.km = 0;
      play.playing = true;
      play.lastTs = 0;
      play.lastTipPaint = 0;
      updatePlayUI();
      paintReadout(play.km);
      paintPlayback({ force: true });
      scheduleFrame();
    }

    function pausePlay() {
      clearFrame();
      play.playing = false;
      updatePlayUI();
      paintReadout(play.km);
      paintPlayback({ force: true });
    }

    function stopPlay() {
      clearFrame();
      play.playing = false;
      play.active = false;
      play.km = 0;
      updatePlayUI();
      paintReadout(0);
      if (!hoverActive) {
        if (cursor) cursor.style.display = 'none';
        tip.hidden = true;
        marktip.hidden = true;
        notifyHover(null);
      }
    }

    function togglePlay() { if (play.playing) pausePlay(); else startPlay(); }

    function setPlaySpeed(raw) {
      play.speed = playbackSpeedValue(raw);
      if (speedRange) speedRange.value = String(play.speed);
      var txt = formatPlaybackSpeed(play.speed);
      if (speedVal) speedVal.textContent = txt;
      if (speedRange) speedRange.setAttribute('aria-valuetext', txt);
    }

    /* Ridisegna l'SVG per la nuova finestra; i listener restano su wrap/overlay stabili. */
    function applyView(startKm, endKm, how) {
      how = how || {};
      var vm = computeView(base, startKm, endKm);
      viewModel = vm;
      host.innerHTML = buildSVG(vm, uid, surfaceSegments, techScale, terrainOverlayModel());
      grabRefs();
      wrap.classList.toggle('ec-can-pan', vm.zoomed);
      tip.hidden = true;
      marktip.hidden = true;
      wrap.classList.remove('ec-over-marker');
      updateControls();
      if (how.keepHover && lastClient) {
        updateHoverAt(lastClient.x, lastClient.y);
      } else if (hoverActive && !how.fromDrag) {
        clearHover();
      } else if (play.active) {
        // v1.36.0 - zoom/fit/pan liberi durante la riproduzione: ridisegna il cursore
        paintPlayback({ force: true });
      }
    }

    function zoomBy(factor) {
      var anchor = null;
      if (pointerInside && lastClient) {
        var p = clientToSvg(lastClient.x, lastClient.y);
        if (p && insidePlot(p)) {
          anchor = viewModel.viewStartKm + clamp((p.x - PAD.l) / viewModel.plotW, 0, 1) * viewModel.spanKm;
        }
      }
      // se il puntatore non è sul grafico, zoomRange usa il centro della vista
      var next = zoomRange(base.totalKm, base.minSpanKm, viewModel.viewStartKm, viewModel.viewEndKm, factor, anchor);
      if (next) applyView(next.startKm, next.endKm);
    }

    function onWheel(ev) {
      if (!ev.deltaY || !viewModel) return;
      var factor = ev.deltaY < 0 ? WHEEL_FACTOR : (1 / WHEEL_FACTOR);
      var p = clientToSvg(ev.clientX, ev.clientY);
      if (!p) return;
      var anchor = viewModel.viewStartKm + clamp((p.x - PAD.l) / viewModel.plotW, 0, 1) * viewModel.spanKm;
      var next = zoomRange(base.totalKm, base.minSpanKm, viewModel.viewStartKm, viewModel.viewEndKm, factor, anchor);
      if (!next) return; // limite raggiunto: la pagina può scorrere
      ev.preventDefault();
      lastClient = { x: ev.clientX, y: ev.clientY };
      applyView(next.startKm, next.endKm, { keepHover: true });
    }

    function onPointerDown(ev) {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      var p = clientToSvg(ev.clientX, ev.clientY);
      if (!p || !insidePlot(p)) {
        pointerInside = false;
        lastClient = null;
        touchPinned = false;
        clearHover();
        return;
      }
      touchPinned = false;
      pointerInside = true;
      lastClient = { x: ev.clientX, y: ev.clientY };
      if (viewModel.zoomed) {
        drag = {
          id: ev.pointerId, startClientX: ev.clientX, startStart: viewModel.viewStartKm,
          span: viewModel.spanKm, moved: false
        };
      }
      updateHoverAt(ev.clientX, ev.clientY);
    }

    function onPointerMove(ev) {
      if (drag && ev.pointerType === 'mouse' && ev.buttons === 0) drag = null;
      if (drag && ev.pointerId === drag.id) {
        var dx = ev.clientX - drag.startClientX;
        if (!drag.moved && Math.abs(dx) > DRAG_THRESHOLD_PX) {
          drag.moved = true;
          try { wrap.setPointerCapture(drag.id); } catch (eCap) { /* ignora (eventi sintetici) */ }
          wrap.classList.add('ec-dragging');
          clearHover();
        }
        if (drag.moved) {
          ev.preventDefault();
          var rect = svg.getBoundingClientRect();
          if (!rect.width) return;
          var dxSvg = dx / rect.width * W;
          var maxStart = base.totalKm - drag.span;
          var ns = clamp(drag.startStart - dxSvg / viewModel.plotW * drag.span, 0, maxStart);
          if (Math.abs(ns - viewModel.viewStartKm) > 1e-9) applyView(ns, ns + drag.span, { fromDrag: true });
          return;
        }
      } else if (drag && drag.moved) {
        return;
      }
      updateHoverAt(ev.clientX, ev.clientY);
    }

    function onPointerUp(ev) {
      if (drag && ev.pointerId === drag.id) {
        var d = drag;
        var wasMoved = d.moved;
        drag = null;
        wrap.classList.remove('ec-dragging');
        if (wasMoved) {
          try { if (wrap.hasPointerCapture && wrap.hasPointerCapture(d.id)) wrap.releasePointerCapture(d.id); } catch (eRel) { /* ignora */ }
          var p = clientToSvg(ev.clientX, ev.clientY);
          pointerInside = !!p && insidePlot(p);
          lastClient = pointerInside ? { x: ev.clientX, y: ev.clientY } : null;
          touchPinned = false;
          return;
        }
      }
      if (ev.pointerType === 'touch') {
        updateHoverAt(ev.clientX, ev.clientY);
        touchPinned = true;
      }
    }

    function onPointerCancel() {
      touchPinned = false;
      if (drag) {
        var d = drag;
        drag = null;
        wrap.classList.remove('ec-dragging');
        try { if (wrap.hasPointerCapture && wrap.hasPointerCapture(d.id)) wrap.releasePointerCapture(d.id); } catch (eRel) { /* ignora */ }
      }
      pointerInside = false;
      lastClient = null;
      clearHover();
    }

    function onWrapLeave(ev) {
      if (drag && drag.moved) return;
      if (ev && ev.pointerType === 'touch' && touchPinned) return;
      if (drag && !drag.moved) drag = null;
      pointerInside = false;
      lastClient = null;
      touchPinned = false;
      clearHover();
    }

    function onDocPointerDown(ev) {
      if (wrap.contains(ev.target)) return;
      pointerInside = false;
      lastClient = null;
      touchPinned = false;
      clearHover();
    }

    btnIn.addEventListener('click', function () { zoomBy(ZOOM_STEP); });
    btnOut.addEventListener('click', function () { zoomBy(1 / ZOOM_STEP); });
    btnFit.addEventListener('click', function () { if (viewModel.zoomed) applyView(0, base.totalKm); });
    // v1.36.0 - controlli di riproduzione del profilo
    btnPlay.addEventListener('click', togglePlay);
    btnStop.addEventListener('click', stopPlay);
    btnLoop.addEventListener('click', function () { play.loop = !play.loop; updatePlayUI(); });
    speedRange.addEventListener('input', function () { setPlaySpeed(speedRange.value); });

    wrap.addEventListener('pointerdown', onPointerDown);
    wrap.addEventListener('pointermove', onPointerMove);
    wrap.addEventListener('pointerup', onPointerUp);
    wrap.addEventListener('pointercancel', onPointerCancel);
    wrap.addEventListener('pointerleave', onWrapLeave);
    wrap.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('pointerdown', onDocPointerDown);
    // v1.39.0/v1.39.1 – attiva/disattiva le bande degli avvisi del terreno senza
    // ricreare il grafico (conserva zoom, hover e riproduzione).
    container._tpSetTerrainOverlay = function (active, selected) {
      var has = !!(terrainData && Array.isArray(terrainData.segments) && terrainData.segments.length);
      var nextActive = !!active && has;
      var nextSelected = (nextActive && typeof selected === 'number' && isFinite(selected)) ? selected : null;
      terrainOverlay.active = nextActive;
      terrainOverlay.selected = nextSelected;
      if (viewModel) applyView(viewModel.viewStartKm, viewModel.viewEndKm);
    };
    container._tpChartCleanup = function () {
      clearFrame();
      play.playing = false;
      play.active = false;
      document.removeEventListener('pointerdown', onDocPointerDown);
      container._tpSetTerrainOverlay = null;
    };

    setPlaySpeed(1);
    updatePlayUI();
    paintReadout(0);
    applyView(0, base.totalKm);
    return viewModel;
  }

  TP.Chart = {
    render: render,
    computeModel: computeModel,
    computeSteepSegments: computeSteepSegments,
    slopeAtKm: slopeAtKm,
    formatSlope: formatSlope,
    zoomRange: zoomRange,
    niceStep: niceStep,
    playbackSpeedValue: playbackSpeedValue,
    playbackDurationSec: playbackDurationSec,
    playbackAdvance: playbackAdvance,
    formatPlaybackSpeed: formatPlaybackSpeed,
    PLAYBACK_MIN_SPEED: PLAYBACK_MIN_SPEED,
    PLAYBACK_MAX_SPEED: PLAYBACK_MAX_SPEED,
    PLAYBACK_SPEED_STEP: PLAYBACK_SPEED_STEP,
    _nearestEle: nearestEle,
    _surfaceAreaIntervals: surfaceAreaIntervals,
    _techBandIntervals: techBandIntervals,
    _techGradeAt: techGradeAt
  };
})();
