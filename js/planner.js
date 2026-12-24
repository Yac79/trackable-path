/* ============================================================
   Trackable Path v1.40.2 – generatore di itinerari ("guida ciclistica esperta")

   Modalità:
   - Anello (loop): partenza = arrivo, candidati su griglia polare attorno
     alla partenza + appoggi collinari dentro le zone.
   - Solo andata (point): partenza A → arrivo B, candidati "a corridoio"
     con avanzamento monotono verso B e deviazioni laterali panoramiche.

   Entrambe: screening veloce con matrice OSRM, valutazione reale con BRouter
   (percorso, quote, fondo, traffico), punteggio esperto, waypoint ogni 5–10 km.
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  var C = TP.CONFIG, G = TP.Geo, P = TP.Providers;
  function T(k, v) { return TP.I18N ? TP.I18N.t(k, v) : k; }
  function fmtD(km, dec) { return TP.Units ? TP.Units.fmtDist(km, dec || 0) : G.fmtNum(km, dec || 0) + ' km'; }
  if (TP.I18N && TP.I18N.add) {
    TP.I18N.add({
      'score.distance': { en: 'Distance', it: 'Distanza' },
      'score.elevation': { en: 'Elevation', it: 'Dislivello' },
      'score.zone': { en: 'Area', it: 'Zone' },
      'score.surface': { en: 'Surface', it: 'Fondo' },
      'score.traffic': { en: 'Traffic', it: 'Traffico' },
      'score.quiet': { en: 'Flow', it: 'Scorrevolezza' },
      'score.geometry': { en: 'Geometry', it: 'Geometria' },
      'prog.ref': { en: 'Looking for the start point…', it: 'Cerco il punto di partenza…' },
      'prog.dest': { en: 'Looking for the finish point…', it: 'Cerco il punto di arrivo…' },
      'prog.zone': { en: 'Looking for the area of interest…', it: 'Cerco la zona di interesse…' },
      'prog.anchors': { en: 'Preparing support points around {name}…', it: 'Preparo i punti di appoggio attorno a {name}…' },
      'prog.distances': { en: 'Calculating distances between support points…', it: 'Calcolo le distanze tra i punti di appoggio…' },
      'prog.loops': { en: 'Searching for loops with the best geographical progression…', it: 'Cerco gli anelli con la progressione geografica migliore…' },
      'prog.eval': { en: 'Evaluating candidate routes… ({n})', it: 'Valuto i percorsi candidati… ({n})' },
      'prog.cleanRescue': { en: 'Looking for a loop without out-and-back sections, even outside the requested distance…', it: 'Cerco un anello senza andate e ritorno, anche fuori dalla distanza richiesta…' },
      'prog.fallback': { en: 'BRouter is unavailable: continuing with the backup engine (OSRM + Valhalla)…', it: 'BRouter non è disponibile: proseguo con il motore di riserva (OSRM + Valhalla)…' },
      'prog.brouterRetry': { en: 'BRouter is busy: retrying with the primary engine in {s} s…', it: 'BRouter è occupato: nuovo tentativo con il motore principale tra {s} s…' },
      'prog.mtbScale': { en: 'Fetching trail difficulty (mtb:scale) from OpenStreetMap…', it: 'Recupero la difficoltà del sentiero (mtb:scale) da OpenStreetMap…' },
      'prog.waypoints': { en: 'Preparing the main waypoints…', it: 'Preparo i passaggi principali…' },
      'prog.waypointNames': { en: 'Looking for waypoint names ({i}/{k})…', it: 'Cerco i nomi dei passaggi ({i}/{k})…' },
      'prog.final': { en: 'Final constraint check…', it: 'Controllo finale dei vincoli…' },
      'prog.direct': { en: 'Calculating the direct route from {start} to {finish}…', it: 'Calcolo il percorso diretto tra {start} e {finish}…' },
      'prog.detours': { en: 'Preparing scenic detours along the route…', it: 'Preparo le deviazioni panoramiche lungo il percorso…' },
      'prog.detourDist': { en: 'Calculating distances between detour points…', it: 'Calcolo le distanze tra i punti di deviazione…' },
      'perr.dest': { en: 'Enter the finish point (or choose «Loop» as ride type).', it: 'Inserisci il punto di arrivo (oppure scegli il tipo di giro «Anello»).' },
      'perr.same': { en: 'Start and finish coincide: choose a different finish point or the «Loop» ride type.', it: 'Partenza e arrivo coincidono: scegli un punto di arrivo diverso oppure il tipo di giro «Anello».' },
      'perr.osrm': { en: 'The distance calculation service is not reachable. Check your internet connection and try again.', it: 'Il servizio di calcolo distanze non è raggiungibile. Controlla la connessione a internet e riprova.' },
      'perr.noLoop': { en: 'I could not build a loop of about {L} around {name}. Try changing the distance or the area.', it: 'Non sono riuscito a costruire un anello di circa {L} attorno a {name}. Prova a cambiare la distanza o la zona.' },
      'perr.noLoopValid': { en: 'I could not find a loop within ±{tol}% of {L} with these criteria. Try slightly changing the distance, start point or area.', it: 'Non sono riuscito a trovare un anello entro il ±{tol}% di {L} con questi criteri. Prova a modificare leggermente la distanza, il punto di partenza o la zona.' },
      'perr.direct': { en: 'I cannot calculate the route between start and finish. Check your connection and try again.', it: 'Non riesco a calcolare il percorso tra partenza e arrivo. Controlla la connessione e riprova.' },
      'perr.directTooLong': { en: 'The minimum cycling distance between {start} and {finish} is about {dist}, beyond the maximum allowed for a {L} itinerary (±{tol}%). Increase the requested distance or choose a closer finish point.', it: 'La distanza minima in bici tra {start} e {finish} è di circa {dist}, oltre il massimo consentito per un itinerario di {L} (±{tol}%). Aumenta la distanza richiesta oppure scegli un punto di arrivo più vicino.' },
      'perr.directTooShort': { en: 'The cycling distance between {start} and {finish} is about {dist}, too short for a {L} itinerary, and I could not find suitable detours in the area. Try increasing the distance or changing area/finish.', it: 'La distanza in bici tra {start} e {finish} è di circa {dist}, troppo corta per un itinerario di {L}, e non ho trovato deviazioni adatte nella zona. Prova ad aumentare la distanza o a cambiare zona/arrivo.' },
      'perr.noPointValid': { en: 'I could not find an itinerary within ±{tol}% of {L} from {start} to {finish}. Try increasing the distance, changing area or finish point.', it: 'Non sono riuscito a trovare un itinerario entro il ±{tol}% di {L} da {start} a {finish}. Prova ad aumentare la distanza, cambiare zona o punto di arrivo.' },
      'perr.bikeLegal': { en: 'No bicycle-legal route found. The routes evaluated include roads where bicycles are not allowed (motorways, tangenziali or extra-urban main roads, or roads with restricted access). Try changing the area, starting point or distance.', it: 'Nessun percorso percorribile in bicicletta trovato. I percorsi valutati includono strade vietate alle biciclette (autostrade, tangenziali o strade extraurbane principali, oppure strade con accesso vietato). Prova a cambiare zona, punto di partenza o distanza.' },
      'perr.bike': { en: 'Invalid bike type.', it: 'Tipo di bici non valido.' },
      'perr.diff': { en: 'Invalid elevation level.', it: 'Livello di dislivello non valido.' },
      'perr.scaleNone': { en: 'no S', it: 'nessuna S' },
      'perr.scaleLimit': { en: 'I could not find a route for this bike without trail sections above the allowed levels ({allowed}). The routes evaluated include sections of level {observed}; the most favourable evaluated route requires levels up to {suggested}{note}. You can enable levels up to {suggested} and regenerate, or change bike, area or distance.', it: 'Non ho trovato un percorso per questa bici senza tratti di sentiero oltre i livelli ammessi ({allowed}). I percorsi valutati contengono tratti di livello {observed}; il percorso valutato più vicino alla conformità richiede fino a {suggested}{note}. Puoi abilitare i livelli fino a {suggested} e rigenerare, oppure cambiare bici, zona o distanza.' },
      'perr.scaleLimitLowerNote': { en: ' (lower levels such as {lower} only occur together with {suggested} or higher, so they are not enough on their own)', it: ' (i livelli più bassi come {lower} compaiono solo insieme a {suggested} o livelli superiori, quindi da soli non bastano)' },
      'perr.scaleLimitNoSuggestion': { en: 'I could not find a route for this bike without trail sections above the allowed levels ({allowed}). Try changing bike, area or distance.', it: 'Non ho trovato un percorso per questa bici senza tratti di sentiero oltre i livelli ammessi ({allowed}). Prova a cambiare bici, zona o distanza.' },
      'perr.noCleanLoop': { en: 'I could not find a loop without out-and-back sections between {min} and {max} (requested {L}). The best loops found have at least {km} travelled twice in opposite directions ({len} km loop). Try changing area, start point or distance, or uncheck «Remove out-and-back spurs».', it: 'Non ho trovato un anello senza tratti di andata e ritorno tra {min} e {max} (richiesti {L}). I percorsi migliori trovati hanno almeno {km} percorsi due volte in senso opposto (anello di {len} km). Prova a cambiare zona, punto di partenza o distanza, oppure togli la spunta a «Pulizia manici».' },
      'perr.distance': { en: 'Distance must be between {min} and {max}.', it: 'La distanza deve essere compresa tra {min} e {max}.' },
      'perr.manualTrim': { en: 'Could not remove this spur from the route. Please try again.', it: 'Non è stato possibile eliminare questo manico dal percorso. Riprova.' },
      'wp.unnamed': { en: 'Place at {dist}', it: 'Località a {dist}' },
      'wp.dup': { en: '{name} ({dist})', it: '{name} ({dist})' }
    });
  }

  var HILL_PREF = { facile: -0.45, medio: 0.25, impegnativo: 0.9, molto_impegnativo: 1.2 };

  function PlannerError(message, detail) {
    var e = new Error(message);
    e.userMessage = message;
    e.detail = detail || null;
    return e;
  }

  function notify(onProgress, pct, label, detail) {
    if (typeof onProgress === 'function') {
      try { onProgress({ pct: Math.max(0, Math.min(100, Math.round(pct))), label: label, detail: detail || null }); } catch (e) { /* ignora */ }
    }
  }

  /* v1.19.0 – motore unico per generazione.
     - 'brouter': P.BRouter.route (solo BRouter, con cache di sessione e cooldown);
     - 'osrm+valhalla': P.BRouter.fallback, usato per TUTTA la generazione quando BRouter
       non è disponibile (nessun candidato dell'uno viene confrontato con l'altro).
     engineErrorAction decide cosa fare in base all'errore del provider. */
  var ENGINE_BROUTER = 'brouter';
  var ENGINE_FALLBACK = 'osrm+valhalla';
  function routeWithEngine(engine, pts, brouterProfile) {
    return engine === ENGINE_FALLBACK ? P.BRouter.fallback(pts) : P.BRouter.route(pts, brouterProfile);
  }
  function engineErrorAction(engine, e) {
    if (engine !== ENGINE_BROUTER) return 'error';
    if (e && e.serviceUnavailable) return 'fallback';
    if (e && e.candidateError) return 'skip';
    return 'error';
  }
  function engineOf(res, fallbackEngine) {
    return (res && res._engine) || fallbackEngine || ENGINE_BROUTER;
  }
  /* v1.21.0 – ripresa automatica di BRouter dopo un errore di servizio:
     attese crescenti (config.planner.brouterResumeDelaysMs) prima di passare
     l'intera generazione al motore di riserva. Con la cache di sessione i
     candidati già valutati si rigiocano senza nuove chiamate di rete. */
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, Math.max(0, Number(ms) || 0)); }); }
  function brouterResumeDelays() {
    var arr = C.planner && C.planner.brouterResumeDelaysMs;
    return Array.isArray(arr) ? arr : [3000, 5000];
  }
  function brouterRetryLabel(delayMs) {
    return T('prog.brouterRetry', { s: Math.max(1, Math.round((Number(delayMs) || 0) / 1000)) });
  }
  /* Decide se riprovare BRouter (con attesa) invece di passare al fallback.
     - errore con cooldown già attivo → null (il fallback è immediato);
     - tentativi di ripresa esauriti → null;
     - altrimenti { waitMs, index, label } con l'attesa crescente configurata. */
  function nextBrouterResume(err, resumeCount, delays) {
    if (!err || err.cooldown) return null;
    if (!Array.isArray(delays) || !(resumeCount >= 0) || resumeCount >= delays.length) return null;
    var waitMs = Math.max(0, Number(delays[resumeCount]) || 0);
    return { waitMs: waitMs, index: resumeCount, label: brouterRetryLabel(waitMs) };
  }

  function popcount(n) { var c = 0; while (n) { n &= n - 1; c++; } return c; }
  function tolPct() { return Math.round(((C.planner && C.planner.tolerance) || 0.15) * 100); }
  function cleanRetraceLimit() { return (C.planner && typeof C.planner.cleanRetraceKm === 'number') ? C.planner.cleanRetraceKm : 0.30; }
  function cleanRetraceStrictLimit() { return (C.planner && typeof C.planner.cleanRetraceStrictKm === 'number') ? C.planner.cleanRetraceStrictKm : 0.08; }
  /* Opzione «Pulizia manici» (v1.16.0): attiva salvo input.cleanSpurs === false. */
  function cleanLimitForInput(input) { return (input && input.cleanSpurs === false) ? cleanRetraceLimit() : cleanRetraceStrictLimit(); }
  /* Rientro in km (andata/ritorno in senso opposto) e quota vicino a partenza/arrivo. */
  function loopRetrace(g) {
    if (!g) return 0;
    return (typeof g.retracedKm === 'number' && isFinite(g.retracedKm)) ? g.retracedKm : (g.overlapKm || 0);
  }
  function loopStem(g) {
    return (g && typeof g.stemKm === 'number' && isFinite(g.stemKm)) ? g.stemKm : 0;
  }

  /* Un candidato ha geometria "accettabile" se non ha lunghi tratti ripercorsi,
     non molti incroci e una progressione regolare (angolare per l'anello, lungo
     la direttrice A→B per il solo andata).
     v1.16.0 – anelli: "pulito" solo se il rientro in senso opposto (retracedKm)
     e il "manico" vicino a partenza/arrivo (stemKm) restano entro limitKm
     (80 m con Pulizia manici attiva, 300 m senza). Basta questo, non lo score
     Geometria: un anello pulito viene sempre preferito a uno con andata/ritorno. */
  function acceptableGeometry(v, rideType, limitKm) {
    if (!v) return false;
    var g = v.geometry;
    if (!g) return false;
    if (rideType === 'loop') {
      var lim = (typeof limitKm === 'number' && isFinite(limitKm)) ? limitKm : cleanRetraceLimit();
      return loopRetrace(g) <= lim + 1e-9 && loopStem(g) <= lim + 1e-9 && (g.crossings || 0) <= 35 && (g.reverseRatio || 0) <= 0.16;
    }
    if (v.breakdown && v.breakdown.geometry && v.breakdown.geometry.score >= 0.5) return true;
    return g.overlapKm <= 0.9 && g.crossings <= 35 && g.reverseRatio <= 0.19;
  }

  function destPoint(lat, lon, bearingDeg, distKm) {
    var brg = G.toRad(bearingDeg);
    var dLat = distKm * Math.cos(brg) / 111.32;
    var dLon = distKm * Math.sin(brg) / (111.32 * Math.cos(G.toRad(lat)));
    return { lat: lat + dLat, lon: lon + dLon };
  }

  function zoneHits(lat, lon, zones) {
    var hits = [];
    for (var zi = 0; zi < zones.length; zi++) {
      var z = zones[zi];
      if (z.bbox) {
        if (G.pointInBBox(lat, lon, z.bbox, 0.012)) hits.push(zi);
      } else if (G.distanceM({ lat: lat, lon: lon }, z) / 1000 <= 3) {
        hits.push(zi);
      }
    }
    return hits;
  }

  function zoneAtPoint(p, zones) {
    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      if (z.bbox ? G.pointInBBox(p.lat, p.lon, z.bbox) : (G.distanceM(p, z) / 1000 <= 1.5)) return z.name;
    }
    return null;
  }

  /* ============================================================
     ANELLO – appoggi attorno alla partenza
     ============================================================ */
  function buildAnchors(ref, zones, L) {
    var sectors = C.planner.sectors;
    var sectorDeg = 360 / sectors;
    var radii = C.planner.ringFactors.map(function (f) { return f * L; });
    var anchors = [];

    for (var s = 0; s < sectors; s++) {
      for (var ri = 0; ri < radii.length; ri++) {
        var brg = s * sectorDeg;
        var pt = destPoint(ref.lat, ref.lon, brg, radii[ri]);
        anchors.push({
          id: anchors.length, sector: s, ring: ri, bearing: brg, radiusKm: radii[ri],
          lat: pt.lat, lon: pt.lon, zones: zoneHits(pt.lat, pt.lon, zones), ele: null
        });
      }
    }

    var outer = radii[radii.length - 1];
    for (var zi = 0; zi < zones.length; zi++) {
      var z = zones[zi];
      var target = z.bbox ? G.clampToBBox(ref.lat, ref.lon, z.bbox) : { lat: z.lat, lon: z.lon };
      var dKm = G.distanceM(ref, target) / 1000;
      if (dKm > outer * 1.02 && dKm <= L * 0.42) {
        var brgZ = G.bearingDeg(ref, target);
        var sec = Math.round(brgZ / sectorDeg) % sectors;
        var near = destPoint(ref.lat, ref.lon, brgZ, dKm);
        anchors.push({
          id: anchors.length, sector: sec, ring: 3, bearing: brgZ, radiusKm: dKm,
          lat: near.lat, lon: near.lon, zones: zoneHits(near.lat, near.lon, zones), ele: null, extra: true
        });
      }
    }

    // Zone descrittive (centro storico, centro, dintorni): appoggi dedicati dentro l'area,
    // così i candidati che attraversano la zona richiesta vengono generati ed evaluati.
    for (var zc = 0; zc < zones.length; zc++) {
      var zn = zones[zc];
      if (!zn.synthetic || !zn.bbox) continue;
      var cpts = [{ lat: zn.lat, lon: zn.lon }];
      var bw = zn.bbox[2] - zn.bbox[0], bh = zn.bbox[1] - zn.bbox[3];
      cpts.push({ lat: Math.min(zn.bbox[1], Math.max(zn.bbox[3], zn.lat + bh * 0.22)), lon: zn.lon });
      cpts.push({ lat: Math.min(zn.bbox[1], Math.max(zn.bbox[3], zn.lat - bh * 0.22)), lon: Math.min(zn.bbox[2], Math.max(zn.bbox[0], zn.lon + bw * 0.22)) });
      for (var ci = 0; ci < cpts.length; ci++) {
        var cp = cpts[ci];
        var cd = G.distanceM(ref, cp) / 1000;
        if (cd < 0.6 || cd > L * 0.42) continue;
        var dup = false;
        for (var ai2 = 0; ai2 < anchors.length; ai2++) if (G.distanceM(anchors[ai2], cp) / 1000 < 0.7) { dup = true; break; }
        if (dup) continue;
        var cbrg = G.bearingDeg(ref, cp);
        anchors.push({
          id: anchors.length, sector: Math.round(cbrg / sectorDeg) % sectors, ring: 3, bearing: cbrg, radiusKm: cd,
          lat: cp.lat, lon: cp.lon, zones: zoneHits(cp.lat, cp.lon, zones), ele: null, extra: true, zoneCenter: true
        });
      }
    }

    var gridPoints = buildZoneGrid(ref, zones, L);
    return { anchors: anchors, radii: radii, gridPoints: gridPoints };
  }

  function buildZoneGrid(ref, zones, L) {
    var gridPoints = [];
    for (var zj = 0; zj < zones.length; zj++) {
      var zn = zones[zj];
      // aree sintetiche molto piccole (es. centro storico): niente griglia collinare
      if (zn.bbox && zn.synthetic && (zn.bbox[2] - zn.bbox[0]) < 0.08) continue;
      if (zn.bbox) {
        var cells = C.planner.zoneGridCells;
        var w = zn.bbox[0], n = zn.bbox[1], e = zn.bbox[2], so = zn.bbox[3];
        var stepLon = (e - w) / cells, stepLat = (n - so) / cells;
        for (var ix = 0; ix < cells; ix++) {
          for (var iy = 0; iy < cells; iy++) {
            var glon = w + (ix + 0.5) * stepLon;
            var glat = so + (iy + 0.5) * stepLat;
            var gd = G.distanceM(ref, { lat: glat, lon: glon }) / 1000;
            if (gd >= Math.max(2.5, 0.09 * L) && gd <= 0.43 * L) {
              gridPoints.push({ zoneIndex: zj, lat: glat, lon: glon, distKm: gd, ele: null });
            }
          }
        }
      } else {
        for (var k = 0; k < 4; k++) {
          var brg = k * 90 * Math.PI / 180, r = L * 0.2;
          var p = destPoint(ref.lat, ref.lon, k * 90, r);
          p.zoneIndex = zj; p.distKm = r; p.ele = null;
          gridPoints.push(p);
        }
      }
    }
    return gridPoints;
  }

  function pickHillAnchors(anchors, gridPoints, zones, ref) {
    var sectors = C.planner.sectors;
    var sectorDeg = 360 / sectors;
    var maxPerZone = C.planner.zoneHillAnchors;
    for (var zi = 0; zi < zones.length; zi++) {
      var cands = gridPoints.filter(function (g) {
        return g.zoneIndex === zi && typeof g.ele === 'number' && isFinite(g.ele);
      }).sort(function (a, b) { return b.ele - a.ele; });
      if (!cands.length) continue;
      var picked = [];
      for (var c = 0; c < cands.length && picked.length < maxPerZone; c++) {
        var g = cands[c];
        var tooClose = false;
        for (var p = 0; p < picked.length; p++) {
          if (G.distanceM(picked[p], g) / 1000 < 2.4) { tooClose = true; break; }
        }
        if (!tooClose) picked.push(g);
      }
      for (var k = 0; k < picked.length; k++) {
        var gp = picked[k];
        var near = false;
        for (var a = 0; a < anchors.length; a++) {
          if (G.distanceM(anchors[a], gp) / 1000 < 0.9) { near = true; break; }
        }
        if (near) continue;
        var brg = G.bearingDeg(ref, gp);
        var sec = Math.round(brg / sectorDeg) % sectors;
        anchors.push({
          id: anchors.length, sector: sec, ring: 3, extra: true, hill: true,
          bearing: brg, radiusKm: gp.distKm, lat: gp.lat, lon: gp.lon,
          zones: zoneHits(gp.lat, gp.lon, zones), ele: gp.ele
        });
      }
    }
  }

  /* ============================================================
     ANELLO – ricerca candidati (DP su settori in ordine ciclico)
     ============================================================ */
  function screenCandidates(anchors, matrix, L, zones, difficultyKey) {
    var sectors = C.planner.sectors;
    var minA = C.planner.minAnchors, maxA = C.planner.maxAnchors;
    var hillPref = HILL_PREF[difficultyKey] || 0;
    var numZones = zones.length;
    var screenMin = L * C.planner.screenMinFactor;
    var screenMax = L * C.planner.screenMaxFactor;
    var hardMax = screenMax + 4;
    var bucketCap = Math.ceil((hardMax + 5) * 2);
    var STATE_CAP = 4500;
    var D = matrix.km, T = matrix.sec;

    function anchorWeight(a) {
      var w = 0;
      if (a.zones.length) w += 14 * a.zones.length;
      if (typeof a.ele === 'number' && isFinite(a.ele)) w += hillPref * Math.max(0, Math.min(650, a.ele)) / 18;
      return w;
    }

    var candidatesMap = new Map();

    for (var rot = 0; rot < sectors; rot++) {
      for (var di = 0; di < 2; di++) {
        var ccw = di === 1;
        var bySector = [];
        for (var k = 0; k < sectors; k++) bySector.push([]);
        for (var ai = 0; ai < anchors.length; ai++) {
          var a = anchors[ai];
          var ts = ((a.sector - rot) % sectors + sectors) % sectors;
          if (ccw) ts = sectors - 1 - ts;
          var cp = {
            id: a.id, ts: ts, sector: a.sector, ring: a.ring, lat: a.lat, lon: a.lon,
            zones: a.zones, ele: a.ele, extra: !!a.extra, hill: !!a.hill, weight: anchorWeight(a),
            mask: a.zones.reduce(function (m, zi) { return m | (1 << zi); }, 0)
          };
          bySector[ts].push(cp);
        }

        var empty = { score: 0, len: 0, time: 0, lastIdx: -1, mask: 0, parent: null, anchor: null };
        var states = new Map();
        states.set('e', empty);

        for (var sec = 0; sec < sectors; sec++) {
          var list = bySector[sec];
          var next = new Map();
          states.forEach(function (st) {
            var keySkip = st.lastIdx < 0 ? 'e' : (st.lastIdx + '|' + Math.min(bucketCap, Math.round(st.len * 2)) + '|' + st.mask);
            var cur = next.get(keySkip);
            if (!cur || st.score > cur.score) next.set(keySkip, st);
            if (!list.length) return;
            for (var li = 0; li < list.length; li++) {
              var an = list[li];
              var fromIdx = st.lastIdx < 0 ? 0 : st.lastIdx + 1;
              var d = D[fromIdx][an.id + 1];
              if (!isFinite(d)) continue;
              var newLen = st.len + d;
              if (newLen + D[an.id + 1][0] > hardMax) continue;
              var newTime = st.time + T[fromIdx][an.id + 1];
              var bucket = Math.min(bucketCap, Math.round(newLen * 2));
              var newMask = st.mask | an.mask;
              var ns = { score: st.score + an.weight, len: newLen, time: newTime, lastIdx: an.id, mask: newMask, parent: st, anchor: an };
              var key = an.id + '|' + bucket + '|' + newMask;
              var old = next.get(key);
              if (!old || ns.score > old.score) next.set(key, ns);
            }
          });
          if (next.size > STATE_CAP) {
            var arr = Array.from(next.entries());
            arr.sort(function (x, y) { return y[1].score - x[1].score; });
            states = new Map(arr.slice(0, STATE_CAP));
          } else states = next;
        }

        states.forEach(function (st) {
          if (st.lastIdx < 0) return;
          var count = 0;
          for (var p = st; p && p.anchor; p = p.parent) count++;
          if (count < minA || count > maxA) return;
          var back = D[st.lastIdx + 1][0];
          if (!isFinite(back)) return;
          var totalLen = st.len + back;
          if (totalLen < screenMin || totalLen > screenMax) return;
          var backT = T[st.lastIdx + 1][0];
          if (!isFinite(backT)) return;
          var totalTime = st.time + backT;
          var slowness = totalTime / totalLen;
          var path = [];
          for (var q = st; q && q.anchor; q = q.parent) path.unshift(q.anchor);
          var zc = popcount(st.mask);
          var h = st.score;
          if (numZones > 0) h += zc === numZones ? 70 : zc * 18;
          var ringSet = {};
          var gaps = 0;
          for (var pi = 0; pi < path.length; pi++) {
            ringSet[path[pi].ring] = true;
            if (pi > 0) {
              var gap = path[pi].ts - path[pi - 1].ts;
              if (gap > 4) gaps += gap - 4;
            }
          }
          h += (Object.keys(ringSet).length - 1) * 3;
          h += (slowness - 190) * 0.10 * hillPref;
          h -= Math.abs(totalLen - L * 0.96) * 1.1;
          h -= path.length * 0.25;
          h -= gaps * 0.8;
          if (ccw) h -= 0.3;
          var ids = path.map(function (x) { return x.id; });
          var minPos = 0;
          for (var mi = 1; mi < ids.length; mi++) if (ids[mi] < ids[minPos]) minPos = mi;
          var rotIds = ids.slice(minPos).concat(ids.slice(0, minPos));
          var key = (ccw ? 'R:' : 'C:') + rotIds.join(',');
          var prev = candidatesMap.get(key);
          if (!prev || h > prev.h) {
            candidatesMap.set(key, {
              h: h, ccw: ccw, zc: zc, totalOSRM: totalLen, slowness: slowness,
              path: path.map(function (x) {
                return { id: x.id, sector: x.sector, ring: x.ring, lat: x.lat, lon: x.lon, zones: x.zones, ele: x.ele, extra: !!x.extra, hill: !!x.hill, weight: x.weight };
              })
            });
          }
        });
      }
    }
    return Array.from(candidatesMap.values()).sort(function (a, b) { return b.h - a.h; });
  }

  function buildQueue(cands, numZones) {
    if (!cands.length) return [];
    if (!numZones) return cands.slice();
    var allZ = cands.filter(function (c) { return c.zc === numZones; });
    var partial = cands.filter(function (c) { return c.zc < numZones; });
    var leanAll = allZ.filter(function (c) { return c.path.length <= 2; });
    var richAll = allZ.filter(function (c) { return c.path.length > 2; });
    var leanPart = partial.filter(function (c) { return c.path.length <= 2; });
    var richPart = partial.filter(function (c) { return c.path.length > 2; });
    var q = [];
    var used = [];
    function isUsed(c) { return used.indexOf(c) >= 0; }
    function take(group, n) {
      var taken = 0;
      for (var i = 0; i < group.length && taken < n; i++) {
        if (isUsed(group[i])) continue;
        used.push(group[i]); q.push(group[i]); taken++;
      }
    }
    take(leanAll, 4);
    take(richAll, 3);
    take(richPart, 3);
    take(leanPart, 2);
    take(leanAll, 2);
    var rounds = 0;
    while (q.length < cands.length && rounds < 20) {
      var before = q.length;
      take(richAll, 2); take(leanAll, 2); take(partial, 2);
      if (q.length === before) break;
      rounds++;
    }
    return q;
  }

  /* ============================================================
     Punteggio "esperto" di un candidato reale
     ============================================================ */
  function classifyDifficulty(ratio) {
    var order = ['facile', 'medio', 'impegnativo', 'molto_impegnativo'];
    for (var i = 0; i < order.length; i++) {
      var b = C.difficulty[order[i]];
      if (ratio <= b.max || i === order.length - 1) return { key: order[i], label: b.label, band: b };
    }
    return { key: 'medio', label: C.difficulty.medio.label, band: C.difficulty.medio };
  }

  function scoreCandidate(entry, ctx) {
    var W = C.weights;
    var km = entry.res.lengthKm;
    var L = ctx.L, tolKm = L * C.planner.tolerance;

    // 1. Distanza
    var dOff = Math.abs(km - L);
    var sDist = Math.max(0, 1 - Math.pow(Math.min(1, dOff / tolKm), 1.4));

    // 2. Dislivello rispetto alla difficoltà richiesta
    var ratio = entry.res.filteredAscent / km;
    var band = ctx.band;
    var sElev;
    if (ratio >= band.min && ratio <= band.max) {
      var halfSpan = Math.max(0.6, (band.max - band.min) / 2);
      sElev = 1 - 0.18 * Math.min(1, Math.abs(ratio - band.target) / halfSpan);
    } else if (ratio < band.min) {
      sElev = Math.max(0, 1 - (band.min - ratio) / Math.max(band.min * 0.75, 1.4));
    } else {
      sElev = Math.max(0, 1 - (ratio - band.max) / Math.max(band.max * 0.5, 2.5));
    }

    // 3. Copertura delle zone richieste
    var zonesSpecified = ctx.zones.length > 0;
    var sZone = 0;
    if (zonesSpecified) {
      var sum = 0;
      for (var i = 0; i < entry.zoneStats.length; i++) {
        var z = entry.zoneStats[i];
        if (z.kmInside >= 1) sum += 1;
        else if (z.kmInside > 0) sum += 0.45 + 0.55 * Math.min(1, z.kmInside);
        else {
          var d = z.distKm === null || z.distKm === undefined ? 99 : z.distKm;
          sum += 0.45 * Math.max(0, 1 - d / 8);
        }
      }
      sZone = sum / entry.zoneStats.length;
    }

    // 4. Fondo coerente con il tipo di bici
    var st = entry.res.stats;
    var unp = st.unpavedRatio || 0;
    var prof = ctx.profile;
    var lo = prof.idealUnpaved[0], hi = prof.idealUnpaved[1];
    var sSurf;
    if (prof.surfaceMode === 'unpaved') {
      if (unp >= lo && unp <= hi) sSurf = 1;
      else if (unp < lo) sSurf = unp / lo;
      else sSurf = Math.max(0, 1 - (unp - hi) / 0.25);
    } else {
      if (unp <= hi) sSurf = 1;
      else sSurf = Math.max(0, 1 - (unp - hi) / 0.30);
    }

    // 5. Traffico
    var tEff = (st.busyRatio || 0) + 0.30 * (st.mediumRatio || 0);
    var sTraffic = tEff <= 0.02 ? 1 : Math.max(0, 1 - (tEff - 0.02) / 0.16);

    // 6. Scorrevolezza
    var sQuiet = Math.min(1, (st.cycleNetRatio || 0) * 0.7 + (st.quietRatio || 0) * 0.6);

    // 7. Qualità geometrica (progressione, incroci, ripercorrenze/andata-ritorno)
    var geo = entry.geometry;
    var pen = 0;
    if (geo.reverseRatio > 0.09) pen += Math.min(0.5, (geo.reverseRatio - 0.09) * 4);
    if (geo.crossings > 3) pen += Math.min(0.6, (geo.crossings - 3) * 0.045);
    var retrKm = loopRetrace(geo);
    pen += Math.min(0.8, retrKm * 0.9);
    if (geo.stemKm) pen += Math.min(0.25, geo.stemKm * 0.6);
    var cleanLim = cleanRetraceLimit();
    if (retrKm > cleanLim || loopStem(geo) > cleanLim) pen = Math.max(pen, 0.85);
    pen = Math.min(1, pen);
    var sGeo = Math.max(0, 1 - pen);

    var parts = [
      { key: 'distance', label: T('score.distance'), weight: W.distance, score: sDist },
      { key: 'elevation', label: T('score.elevation'), weight: W.elevation, score: sElev },
      { key: 'zone', label: T('score.zone'), weight: zonesSpecified ? W.zone : 0, score: sZone },
      { key: 'surface', label: T('score.surface'), weight: W.surface, score: sSurf },
      { key: 'traffic', label: T('score.traffic'), weight: W.traffic, score: sTraffic },
      { key: 'quiet', label: T('score.quiet'), weight: W.quiet, score: sQuiet },
      { key: 'geometry', label: T('score.geometry'), weight: W.geometry, score: sGeo }
    ];
    var totW = 0, weighted = 0;
    parts.forEach(function (p) { totW += p.weight; weighted += p.weight * p.score; });
    var score = totW > 0 ? 100 * weighted / totW : 0;
    var breakdown = {};
    parts.forEach(function (p) { breakdown[p.key] = { label: p.label, weight: p.weight, score: +p.score.toFixed(3) }; });
    return { score: score, breakdown: breakdown };
  }

  /* ============================================================
     Passaggi principali (waypoint) ogni 5–10 km – anello e solo andata
     ============================================================ */
  async function buildWaypoints(route, startRef, endRef, zones, isLoop, onProgress) {
    var points = route.points10m;
    var km = route.km;
    var pl = C.planner;
    var k = G.pickGapCount(km, pl.waypointIdealGapKm, pl.waypointMinGapKm, pl.waypointMaxGapKm);
    var n = points.length;
    var stepKm = km / (n - 1);
    var waypoints = [];
    var usedNames = {};
    usedNames[P._normalize(startRef.name)] = true;
    if (!isLoop) usedNames[P._normalize(endRef.name)] = true;

    function idxFor(targetKm) {
      return Math.max(0, Math.min(n - 1, Math.round(targetKm / stepKm)));
    }

    for (var i = 0; i <= k; i++) {
      var isStart = i === 0, isEnd = i === k;
      var targetKm = km * i / k;
      var idx = isStart ? 0 : (isEnd ? n - 1 : idxFor(targetKm));
      var p = points[idx];
      var name;
      if (isStart) name = startRef.name;
      else if (isEnd) name = isLoop ? startRef.name : endRef.name;
      else {
        if (typeof onProgress === 'function') onProgress(i, k);
        name = null;
        try {
          var rev = await P.Photon.reverse(p.lat, p.lon);
          if (rev && rev.name) name = rev.name;
        } catch (e) { name = null; }
        if (!name) name = T('wp.unnamed', { dist: fmtD(p.d / 1000, 0) });
        if (usedNames[P._normalize(name)]) {
          var gapKm = km / k;
          var offsets = [0.2, -0.2, 0.32, -0.32, 0.4, -0.4];
          var prevKm = waypoints.length ? waypoints[waypoints.length - 1].km : 0;
          var nextKm = km * (i + 1) / k;
          for (var oi = 0; oi < offsets.length && usedNames[P._normalize(name)]; oi++) {
            var altTarget = targetKm + offsets[oi] * gapKm;
            // il passaggio spostato deve lasciare entrambi i tratti tra 5 e 10 km
            if (altTarget - prevKm < pl.waypointMinGapKm + 0.05 || altTarget - prevKm > pl.waypointMaxGapKm - 0.05) continue;
            if (nextKm - altTarget < pl.waypointMinGapKm + 0.05 || nextKm - altTarget > pl.waypointMaxGapKm - 0.05) continue;
            var altIdx = idxFor(altTarget);
            if (altIdx === idx) continue;
            var pAlt = points[altIdx];
            try {
              var revAlt = await P.Photon.reverse(pAlt.lat, pAlt.lon);
              if (revAlt && revAlt.name && !usedNames[P._normalize(revAlt.name)]) {
                idx = altIdx; p = pAlt;
                name = revAlt.name;
              }
            } catch (e2) { /* mantiene il nome originale */ }
          }
        }
        // se il comune si ripete ancora, prova un nome più specifico (frazione/località)
        if (usedNames[P._normalize(name)]) {
          try {
            var loc = await P.Photon.reverseLocality(p.lat, p.lon);
            if (loc && loc.name && !usedNames[P._normalize(loc.name)]) name = loc.name;
          } catch (e3) { /* ignora */ }
        }
        if (usedNames[P._normalize(name)]) {
          name = T('wp.dup', { name: name, dist: fmtD(p.d / 1000, 0) });
        }
        usedNames[P._normalize(name)] = true;
      }
      waypoints.push({
        seq: i + 1,
        kind: isStart ? 'start' : (isEnd ? 'end' : 'via'),
        km: p.d / 1000,
        lat: p.lat, lon: p.lon,
        ele: typeof p.ele === 'number' ? Math.round(p.ele) : null,
        name: name,
        zone: isStart || isEnd ? zoneAtPoint(p, zones) : zoneAtPoint(p, zones)
      });
    }
    return { waypoints: waypoints, gapCount: k };
  }

  /* ============================================================
     Risoluzione luoghi e zone con avvisi (fallback centro città, zone ignote)
     ============================================================ */
  function buildPlaceNotices(input, start, dest, unresolvedZones, needDest) {
    var notices = [];
    if (start && start.approximate) {
      notices.push({
        type: 'approximate', field: 'start', original: input.refText,
        resolvedName: start.name, detail: start.reason === 'nominatim-unavailable'
          ? 'Servizio indirizzi non raggiungibile: partenza impostata sul centro città.'
          : 'Indirizzo non trovato con precisione: partenza impostata sul centro città.'
      });
    }
    if (needDest && dest && dest.approximate) {
      notices.push({
        type: 'approximate', field: 'dest', original: input.destText,
        resolvedName: dest.name, detail: dest.reason === 'nominatim-unavailable'
          ? 'Servizio indirizzi non raggiungibile: arrivo impostato sul centro città.'
          : 'Indirizzo non trovato con precisione: arrivo impostato sul centro città.'
      });
    }
    if (unresolvedZones && unresolvedZones.length) {
      notices.push({ type: 'zone-unresolved', names: unresolvedZones.slice(), original: input.zoneText });
    }
    return notices;
  }

  async function resolvePlacesCommon(input, onProgress, needDest) {
    // Risultati già risolti dal pre-flight di compatibilità: si riutilizzano senza nuove chiamate
    var pre = input._preResolved;
    if (pre && pre.start) {
      var pStart = pre.start;
      var pDest = needDest ? pre.dest : null;
      if (needDest && (!pDest || !isFinite(pDest.lat))) throw PlannerError(T('perr.dest'));
      if (needDest && pDest && !pStart.approximate && !pDest.approximate && G.distanceM(pStart, pDest) < 120) {
        throw PlannerError(T('perr.same'));
      }
      return {
        start: pStart, dest: pDest, zones: pre.zones || [],
        notices: buildPlaceNotices(input, pStart, pDest, pre.unresolved || [], needDest)
      };
    }
    var notices = [];
    notify(onProgress, 4, T('prog.ref'));
    var start = await P.Photon.resolveReference(input.refText, input.refPick);
    var dest = null;
    if (needDest) {
      var destText = String(input.destText || '').trim();
      if (destText.length < 2) throw PlannerError(T('perr.dest'));
      notify(onProgress, 8, T('prog.dest'));
      dest = await P.Photon.resolveReference(destText, input.destPick);
      if (!dest.approximate && start && !start.approximate && G.distanceM(start, dest) < 120) {
        throw PlannerError(T('perr.same'));
      }
    }
    var zones = [], unresolvedZones = [];
    if (input.zonePick && isFinite(input.zonePick.lat) && isFinite(input.zonePick.lon)) {
      var zp = input.zonePick;
      zones = [{
        name: zp.name || zp.label, lat: Number(zp.lat), lon: Number(zp.lon),
        bbox: zp.bbox || P._bboxFromCenter(Number(zp.lat), Number(zp.lon), C.zoneRadiiKm.fallback),
        source: zp.source || 'suggerimento'
      }];
    } else if (input.zoneText && String(input.zoneText).trim().length >= 2) {
      notify(onProgress, needDest ? 11 : 8, T('prog.zone'));
      try {
        var zr = await P.Photon.resolveZonesDetailed(input.zoneText);
        zones = zr.zones || [];
        unresolvedZones = zr.unresolved || [];
      } catch (e) { zones = []; unresolvedZones = [String(input.zoneText).trim()]; }
    }
    notices = buildPlaceNotices(input, start, dest, unresolvedZones, needDest);
    return { start: start, dest: dest, zones: zones, notices: notices };
  }

  /* Avvisi dopo il risultato: zone non raggiunte / toccate marginalmente e dislivello diverso dal richiesto */
  function buildResultNotices(result, input, band) {
    var route = result.route, notices = result.notices || [];
    // v1.19.0 – se l'intera generazione ha usato il motore di riserva, avviso dedicato
    if (route && route.engine === ENGINE_FALLBACK) notices.push({ type: 'engine-fallback' });
    // v1.25.0 – limite S non verificabile (Valhalla/OSM non raggiungibili): il percorso resta valido con avviso
    if (route && route.scaleLimit && route.scaleLimit.verified === false) {
      notices.push({ type: 'scale-limit-unverified', allowed: (route.scaleLimit.allowed || []).slice() });
    }
    for (var i = 0; i < route.zones.length; i++) {
      var z = route.zones[i];
      if (!z.covered) {
        notices.push({ type: 'zone-not-covered', name: z.name, distKm: z.distKm, kmInside: z.kmInside, pct: z.pct });
      } else if (z.pct < 10 && z.kmInside < 5) {
        notices.push({ type: 'zone-partial', name: z.name, distKm: 0, kmInside: z.kmInside, pct: z.pct });
      }
    }
    if (route.difficultyKey !== input.difficulty) {
      notices.push({
        type: 'difficulty-mismatch',
        requestedKey: input.difficulty, requestedLabel: band.label, requestedMin: band.min, requestedMax: band.max,
        actualKey: route.difficultyKey, actualLabel: route.difficultyLabel,
        actualRatio: route.dPlusPerKm, dPlus: route.dPlus, km: route.km
      });
    }
    // Compatibilità del fondo con il tipo di bici (solo per bici con tolleranza massima di sterrato)
    if (TP.Feasibility && typeof TP.Feasibility.checkSurfaceCompat === 'function') {
      var surfaceNotice = TP.Feasibility.checkSurfaceCompat(input.bikeType || result.profile, route.surfaces);
      if (surfaceNotice) notices.push(surfaceNotice);
    }
    // v1.15.0 – rientro inevitabile in un anello: avviso con i km condivisi
    // (soglia 300 m con Pulizia manici OFF, ~80 m con Pulizia manici ON)
    var pl = C.planner || {};
    if (route.rideType === 'loop' && route.geometry) {
      var retrKm = loopRetrace(route.geometry), stemKm = loopStem(route.geometry);
      var cleanLimN = cleanLimitForInput(input);
      if (retrKm > cleanLimN + 1e-9 || stemKm > cleanLimN + 1e-9) {
        notices.push({ type: 'out-and-back', km: retrKm, stemKm: stemKm, kind: (stemKm >= retrKm * 0.6 ? 'stem' : 'internal'), clean: !(input && input.cleanSpurs === false) });
      }
    }
    // v1.15.0 – distanza oltre la tolleranza "comfort" ±10% (ma entro il ±15%)
    // v1.27.0 – con Pulizia manici attiva la distanza può uscire dal ±15% per un anello senza manici
    var reqKm = Number(input.distanceKm);
    var comfort = (typeof pl.comfortTolerance === 'number') ? pl.comfortTolerance : 0.10;
    var tolN = (typeof pl.tolerance === 'number') ? pl.tolerance : 0.15;
    var devRatio = (reqKm > 0 && isFinite(route.km)) ? Math.abs(route.km - reqKm) / reqKm : 0;
    var cleanOn = !(input && input.cleanSpurs === false);
    if (route.rideType === 'loop' && reqKm > 0 && isFinite(route.km) && devRatio > tolN + 1e-9 && cleanOn) {
      notices.push({
        type: 'clean-distance-priority', actualKm: route.km, requestedKm: reqKm,
        pct: ((route.km - reqKm) / reqKm) * 100, tolPct: Math.round(tolN * 100)
      });
    } else if (reqKm > 0 && isFinite(route.km) && devRatio > comfort + 1e-9) {
      notices.push({
        type: 'distance-extended', actualKm: route.km, requestedKm: reqKm,
        pct: ((route.km - reqKm) / reqKm) * 100, comfortPct: Math.round(comfort * 100), tolPct: tolPct()
      });
    }
    result.notices = notices;
    return notices;
  }

  function diffLowerFem(key, fallbackLabel) {
    return ({ facile: 'facile', medio: 'media', impegnativo: 'impegnativa', molto_impegnativo: 'molto impegnativa' })[key] || String(fallbackLabel || '').toLowerCase();
  }

  /* ============================================================
     v1.17.0 – taglio dei manici interni (fallback garantito)
     Quando la rigenerazione non trova un anello senza manici, il manico
     interno viene tagliato dalla traccia nel punto di giunzione: l'anello
     prosegue senza quel tratto e tutti i dati vengono ricalcolati.
     ============================================================ */
  function trimRawTrack(rawPoints, cutsM) {
    if (!Array.isArray(rawPoints) || rawPoints.length < 4 || !cutsM || !cutsM.length) return null;
    var n = rawPoints.length, cum = [0];
    for (var i = 1; i < n; i++) cum.push(cum[i - 1] + G.distanceM(rawPoints[i - 1], rawPoints[i]));
    var total = cum[n - 1];
    if (!(total > 0)) return null;
    var sorted = cutsM.slice().sort(function (a, b) { return a.startM - b.startM; });
    var keep = [], idx = 0, removed = 0;
    function pushIdx(k) { if (k >= 0 && k < n && keep[keep.length - 1] !== k) keep.push(k); }
    for (var c = 0; c < sorted.length; c++) {
      var s = Math.max(0, Math.min(total, sorted[c].startM));
      var e = Math.max(0, Math.min(total, sorted[c].endM));
      if (!(e > s + 1)) continue;
      if (e >= total - 1) return null; // non tagliare la chiusura dell'ultimo punto
      while (idx < n && cum[idx] < s - 1e-6) { pushIdx(idx); idx++; }
      pushIdx(idx); // punto di giunzione (prima del taglio)
      var j = idx + 1;
      while (j < n && cum[j] < e - 1e-6) j++;
      if (j >= n) return null;
      removed += e - s;
      idx = j;
    }
    while (idx < n) { pushIdx(idx); idx++; }
    if (keep.length < 4) return null;
    return { points: keep.map(function (k) { return rawPoints[k]; }), removedM: removed, totalM: total };
  }

  /* Taglio generico di segmenti lungo la traccia (categoria di fondo o difficoltà MTB):
     `field` è la proprietà da preservare ('cat' oppure 'grade'). */
  function trimTaggedSegments(segments, cutsKm, totalKm, field) {
    if (!Array.isArray(segments) || !segments.length || !(totalKm > 0)) return [];
    var cuts = (cutsKm || []).map(function (c) {
      return { s: Math.max(0, Math.min(totalKm, c.startKm)), e: Math.max(0, Math.min(totalKm, c.endKm)) };
    }).filter(function (c) { return c.e > c.s + 1e-9; }).sort(function (a, b) { return a.s - b.s; });
    function removedBefore(x) {
      var r = 0;
      for (var i = 0; i < cuts.length; i++) {
        if (x <= cuts[i].s) break;
        r += Math.min(x, cuts[i].e) - cuts[i].s;
      }
      return r;
    }
    var pieces = [];
    for (var si = 0; si < segments.length; si++) {
      var seg = segments[si], f = Math.max(0, seg.fromKm), t = Math.min(totalKm, seg.toKm);
      if (!(t > f)) continue;
      var parts = [{ f: f, t: t }];
      for (var ci = 0; ci < cuts.length; ci++) {
        var c = cuts[ci], next = [];
        for (var pi = 0; pi < parts.length; pi++) {
          var p = parts[pi];
          if (c.e <= p.f || c.s >= p.t) { next.push(p); continue; }
          if (c.s > p.f) next.push({ f: p.f, t: c.s });
          if (c.e < p.t) next.push({ f: c.e, t: p.t });
        }
        parts = next;
      }
      for (var qi = 0; qi < parts.length; qi++) {
        var q = parts[qi];
        var nf = q.f - removedBefore(q.f), nt = q.t - removedBefore(q.t);
        if (nt > nf + 1e-9) pieces.push({ fromKm: nf, toKm: nt, key: seg[field] });
      }
    }
    pieces.sort(function (a, b) { return a.fromKm - b.fromKm; });
    var out = [];
    for (var oi = 0; oi < pieces.length; oi++) {
      var pc = pieces[oi];
      if (out.length && out[out.length - 1].key === pc.key) out[out.length - 1].toKm = pc.toKm;
      else out.push(pc);
    }
    return out.map(function (x) {
      var o = { fromKm: +x.fromKm.toFixed(4), toKm: +x.toKm.toFixed(4) };
      o[field] = x.key;
      return o;
    });
  }

  function trimSurfaceSegments(segments, cutsKm, totalKm) {
    return trimTaggedSegments(segments, cutsKm, totalKm, 'cat');
  }

  function trimMtbScaleSegments(segments, cutsKm, totalKm) {
    return trimTaggedSegments(segments, cutsKm, totalKm, 'grade');
  }

  /* v1.22.0 – anche i riferimenti alle way OSM (per mtb:scale nel fallback) seguono il taglio */
  function trimWaySegments(segments, cutsKm, totalKm) {
    return trimTaggedSegments(segments, cutsKm, totalKm, 'wayId');
  }

  /* v1.37.0 – taglio dei segmenti di traffico (cls/cyc/net/track/highway) e ricalcolo dei totali */
  function trafficSegSignature(s) {
    return [s.cls || '', s.cyc ? 1 : 0, s.net ? 1 : 0, s.track ? 1 : 0, s.highway || 'unknown'].join('|');
  }

  function trimTrafficSegments(segments, cutsKm, totalKm) {
    if (!Array.isArray(segments) || !segments.length || !(totalKm > 0)) return [];
    var cuts = (cutsKm || []).map(function (c) {
      return { s: Math.max(0, Math.min(totalKm, c.startKm)), e: Math.max(0, Math.min(totalKm, c.endKm)) };
    }).filter(function (c) { return c.e > c.s + 1e-9; }).sort(function (a, b) { return a.s - b.s; });
    function removedBefore(x) {
      var r = 0;
      for (var i = 0; i < cuts.length; i++) {
        if (x <= cuts[i].s) break;
        r += Math.min(x, cuts[i].e) - cuts[i].s;
      }
      return r;
    }
    var pieces = [];
    for (var si = 0; si < segments.length; si++) {
      var seg = segments[si], f = Math.max(0, seg.fromKm), t = Math.min(totalKm, seg.toKm);
      if (!(t > f)) continue;
      var parts = [{ f: f, t: t }];
      for (var ci = 0; ci < cuts.length; ci++) {
        var c = cuts[ci], next = [];
        for (var pi = 0; pi < parts.length; pi++) {
          var p = parts[pi];
          if (c.e <= p.f || c.s >= p.t) { next.push(p); continue; }
          if (c.s > p.f) next.push({ f: p.f, t: c.s });
          if (c.e < p.t) next.push({ f: c.e, t: p.t });
        }
        parts = next;
      }
      for (var qi = 0; qi < parts.length; qi++) {
        var q = parts[qi];
        var nf = q.f - removedBefore(q.f), nt = q.t - removedBefore(q.t);
        if (nt > nf + 1e-9) {
          pieces.push({
            fromKm: nf, toKm: nt, cls: seg.cls || 'quiet', cyc: seg.cyc ? 1 : 0, net: seg.net ? 1 : 0,
            track: seg.track ? 1 : 0, highway: seg.highway || 'unknown'
          });
        }
      }
    }
    pieces.sort(function (a, b) { return a.fromKm - b.fromKm; });
    var out = [];
    for (var oi = 0; oi < pieces.length; oi++) {
      var pc = pieces[oi];
      var last = out[out.length - 1];
      if (last && trafficSegSignature(last) === trafficSegSignature(pc)) last.toKm = pc.toKm;
      else out.push(pc);
    }
    return out.map(function (x) {
      return { fromKm: +x.fromKm.toFixed(4), toKm: +x.toKm.toFixed(4), cls: x.cls, cyc: x.cyc, net: x.net, track: x.track, highway: x.highway };
    });
  }

  function trafficTotalsFromSegments(segments, totalKm) {
    var busy = 0, medium = 0, quiet = 0, cyc = 0, net = 0, trk = 0, highways = {}, sum = 0, valid = 0;
    for (var i = 0; i < (segments || []).length; i++) {
      var s = segments[i], len = (Number(s.toKm) - Number(s.fromKm));
      if (!(len > 0)) continue;
      valid++; sum += len;
      if (s.cls === 'busy') busy += len; else if (s.cls === 'medium') medium += len; else quiet += len;
      if (s.cyc) cyc += len;
      if (s.net) net += len;
      if (s.track) trk += len;
      var hw = s.highway || 'unknown';
      highways[hw] = (highways[hw] || 0) + len;
    }
    if (!valid || !(sum > 0)) return null;
    var target = (totalKm > 0) ? totalKm : sum;
    var scale = target / sum;
    var hwOut = {};
    Object.keys(highways).forEach(function (k) { hwOut[k] = highways[k] * scale; });
    return { busyKm: busy * scale, mediumKm: medium * scale, quietKm: quiet * scale, cyclewayKm: cyc * scale, cycleNetKm: net * scale, trackKm: trk * scale, highways: hwOut };
  }

  function surfaceTotalsFromSegments(segments) {
    var p = 0, u = 0, o = 0, valid = 0;
    for (var i = 0; i < (segments || []).length; i++) {
      var s = segments[i], len = (Number(s.toKm) - Number(s.fromKm));
      if (!(len > 0)) continue;
      if (s.cat === 'paved') p += len; else if (s.cat === 'unpaved') u += len; else o += len;
      valid++;
    }
    if (!valid) return null;
    return { pavedKm: p, unpavedKm: u, otherKm: o, totalKm: p + u + o };
  }

  /* v1.20.0 – Difficoltà sentiero (Singletrail-Skala S0–S6) per TUTTE le bici.
     v1.26.0 – la scala S è sempre presente sul profilo (fascia grigia piena
     S.N/D quando non ci sono tratti classificati):
     - almeno un tratto classificato → available true, segmenti e km per grado;
     - nessun tratto → available false, un segmento grigio 0–km, reason:
       'osm-unavailable' (dati non rilevabili), 'not-allowed' (nessun livello S
       ammesso per la bici), 'unclassified' (nessuna way con mtb:scale).
     BRouter mtb usa i WayTags; fallback e profili non mtb usano le way OSM. */
  function computeTechScale(profile, engine, stats, totalKm, allowedScales) {
    var isMtb = !!(profile && profile.brouterProfile === 'mtb');
    var allow = normalizeAllowedScales(Array.isArray(allowedScales) ? allowedScales : ((profile && Array.isArray(profile.allowedScales)) ? profile.allowedScales : []));
    var kmByGrade = { S0: 0, S1: 0, S2: 0, S3: 0, S4: 0, S5: 0, S6: 0, ND: 0 };
    var segs = [];
    var km = Number(totalKm);
    if (!(km > 0)) km = 0;
    var hasSegs = !!(stats && Array.isArray(stats.mtbScaleSegments) && stats.mtbScaleSegments.length && km > 0);
    if (hasSegs) {
      var lastTo = Number(stats.mtbScaleSegments[stats.mtbScaleSegments.length - 1].toKm);
      var scale = (lastTo > 0) ? km / lastTo : 1;
      segs = stats.mtbScaleSegments.map(function (s) {
        var grade = (s && s.grade && /^S[0-6]$/.test(s.grade)) ? s.grade : null;
        var f = Math.max(0, Math.min(km, Number(s.fromKm) * scale));
        var t = Math.max(0, Math.min(km, Number(s.toKm) * scale));
        return { fromKm: f, toKm: t, grade: grade };
      }).filter(function (s) { return isFinite(s.fromKm) && isFinite(s.toKm) && s.toKm > s.fromKm + 1e-9; });
      segs = segs.map(function (s) { return { fromKm: +s.fromKm.toFixed(4), toKm: +s.toKm.toFixed(4), grade: s.grade }; });
    }
    segs.forEach(function (s) {
      var key = s.grade || 'ND';
      kmByGrade[key] += (s.toKm - s.fromKm);
    });
    var classifiedKm = 0;
    ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'].forEach(function (k) { classifiedKm += kmByGrade[k] || 0; });
    var source = (isMtb && engine === ENGINE_BROUTER) ? 'osm-mtb-scale' : 'osm-way-tags';
    if (classifiedKm > 0.0005) {
      return {
        applicable: true, available: true, reason: null, engine: engine, source: source,
        allowedScales: allow.slice(),
        totalKm: +km.toFixed(4), classifiedKm: +classifiedKm.toFixed(4), unclassifiedKm: +(kmByGrade.ND || 0).toFixed(4),
        segments: segs, kmByGrade: kmByGrade
      };
    }
    // Nessun tratto classificato: fascia grigia piena S.N/D (o S.N/A in EN)
    var externalLookup = !(isMtb && engine === ENGINE_BROUTER);
    var lookupOk = !externalLookup || !!(stats && stats.mtbScaleLookup === 'ok');
    var reason = 'unclassified';
    if (!lookupOk) reason = 'osm-unavailable';
    else if (allow.length === 0) reason = 'not-allowed';
    var fullNd = km > 0 ? [{ fromKm: 0, toKm: +km.toFixed(4), grade: null }] : [];
    return {
      applicable: true, available: false, reason: reason,
      engine: engine, source: source, allowedScales: allow.slice(),
      totalKm: +km.toFixed(4), classifiedKm: 0, unclassifiedKm: +km.toFixed(4),
      segments: fullNd,
      kmByGrade: { S0: 0, S1: 0, S2: 0, S3: 0, S4: 0, S5: 0, S6: 0, ND: +km.toFixed(4) }
    };
  }

  /* v1.26.0 – dati S (way + gradi OSM) per un candidato, con cache sul risultato:
     BRouter → Valhalla waySegments (edge.way_id); fallback → stats.waySegments;
     poi API OSM (cache di sessione). Riusato da checkScaleLimit e dalla
     costruzione di route.techScale per non ripetere le chiamate. */
  async function loadScaleDataForRes(res, engine) {
    if (!res) return { status: 'failed', waySegments: null, grades: null };
    if (res._scaleData) return res._scaleData;
    var waySegs = null;
    try {
      if (engine === ENGINE_FALLBACK) {
        waySegs = (res.stats && Array.isArray(res.stats.waySegments)) ? res.stats.waySegments : null;
      } else if (P.Valhalla && typeof P.Valhalla.waySegments === 'function') {
        waySegs = await P.Valhalla.waySegments(res.points, res.lengthM || (res.lengthKm ? res.lengthKm * 1000 : 0));
      }
    } catch (e) { waySegs = null; }
    if (!Array.isArray(waySegs) || !waySegs.length) {
      res._scaleData = { status: 'failed', waySegments: null, grades: null };
      return res._scaleData;
    }
    var ids = [], seen = {};
    waySegs.forEach(function (s) {
      var raw = s && s.wayId;
      var id = (raw === null || raw === undefined) ? '' : String(raw).trim();
      if (!/^\d+$/.test(id) || id === '0' || seen[id]) return;
      seen[id] = true; ids.push(id);
    });
    if (!ids.length) {
      res._scaleData = { status: 'no-ways', waySegments: waySegs, grades: null };
      return res._scaleData;
    }
    var grades = null;
    try {
      if (P.OSM && typeof P.OSM.mtbScale === 'function') grades = await P.OSM.mtbScale(ids);
    } catch (e2) { grades = null; }
    if (!grades || typeof grades !== 'object') {
      res._scaleData = { status: 'failed', waySegments: waySegs, grades: null };
      return res._scaleData;
    }
    res._scaleData = { status: 'ok', waySegments: waySegs, grades: grades };
    return res._scaleData;
  }

  async function ensureRouteScaleSegments(res, engine, totalKm) {
    if (!res || !res.stats) return [];
    var data = await loadScaleDataForRes(res, engine);
    var stats = res.stats;
    if (data.status === 'ok') {
      // Nel fallback usa le way dello stats corrente (già tagliate/riscalate da trimLoopRecord);
      // per BRouter usa quelle lette da Valhalla (cache condivisa col limite S).
      var useWaySegs = (engine === ENGINE_FALLBACK && Array.isArray(stats.waySegments) && stats.waySegments.length)
        ? stats.waySegments : data.waySegments;
      stats.mtbScaleSegments = P._mtbScaleSegmentsFromWays(useWaySegs, data.grades || {}, totalKm);
      stats.mtbScaleLookup = 'ok';
    } else {
      stats.mtbScaleSegments = [];
      stats.mtbScaleLookup = data.status === 'no-ways' ? 'no-ways' : 'failed';
    }
    return stats.mtbScaleSegments;
  }

  /* v1.22.0 – difficoltà MTB nel motore di riserva (ora usa la cache dati S). */
  async function ensureFallbackMtbScale(res, totalKm, profile) {
    if (!res || !res.stats || !res._engine || res._engine !== ENGINE_FALLBACK) return null;
    if (!profile || profile.brouterProfile !== 'mtb') return null;
    return ensureRouteScaleSegments(res, ENGINE_FALLBACK, totalKm);
  }

  /* ============================================================
     v1.25.0 – Limite difficoltà sentieri (mtb:scale) per bici
     - allowedScalesFor: insieme ammesso (input.techScaleAllowed dal form
       oppure default del profilo in config.js)
     - checkScaleLimit: verifica le way del candidato (Valhalla way_id +
       API OSM, cache di sessione); se i dati mancano → unverified (si
       prosegue con avviso); se trova un livello non ammesso → violation
     - buildScaleLimitError: messaggio con i livelli visti e il minimo
       che sbloccherebbe un percorso (per il pulsante «Abilita fino a Sx»)
     ============================================================ */
  var ALL_SCALES = ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];
  function normalizeAllowedScales(arr) {
    var out = [];
    if (!Array.isArray(arr)) return out;
    ALL_SCALES.forEach(function (g) { if (arr.indexOf(g) >= 0) out.push(g); });
    return out;
  }
  function allowedScalesFor(profile, input) {
    if (input && Array.isArray(input.techScaleAllowed)) return normalizeAllowedScales(input.techScaleAllowed);
    if (profile && Array.isArray(profile.allowedScales)) return normalizeAllowedScales(profile.allowedScales);
    return ALL_SCALES.slice();
  }
  function scaleRank(g) { return (typeof g === 'string' && /^S[0-6]$/.test(g)) ? Number(g.charAt(1)) : -1; }
  function formatScaleList(list) {
    if (!list || !list.length) return T('perr.scaleNone');
    var contiguous = true;
    for (var i = 0; i < list.length; i++) if (list[i] !== 'S' + i) { contiguous = false; break; }
    if (contiguous) return list.length === 1 ? list[0] : (list[0] + '–' + list[list.length - 1]);
    return list.join(', ');
  }
  function scaleUnverified(allowed) {
    return { status: 'unverified', verified: false, ok: true, allowed: allowed.slice(), observed: [], maxGrade: null, violations: [] };
  }
  async function checkScaleLimit(res, engine, allowed) {
    var allow = normalizeAllowedScales(allowed);
    if (allow.length >= ALL_SCALES.length) {
      return { status: 'not-needed', verified: true, ok: true, allowed: allow, observed: [], maxGrade: null, violations: [] };
    }
    if (!res) return scaleUnverified(allow);
    var data = await loadScaleDataForRes(res, engine);
    if (data.status !== 'ok') return scaleUnverified(allow);
    var waySegs = data.waySegments;
    var grades = data.grades;
    var observed = [], seenGrade = {}, violations = [], maxGrade = null, maxRank = -1;
    waySegs.forEach(function (s) {
      if (!s) return;
      var wid = (s.wayId === null || s.wayId === undefined) ? '' : String(s.wayId).trim();
      var g = (wid && Object.prototype.hasOwnProperty.call(grades, wid)) ? grades[wid] : null;
      if (!g || !/^S[0-6]$/.test(g)) return;
      if (allow.indexOf(g) < 0) {
        violations.push({ grade: g, wayId: wid || null });
        if (!seenGrade[g]) { seenGrade[g] = true; observed.push(g); }
        var rk = scaleRank(g);
        if (rk > maxRank) { maxRank = rk; maxGrade = g; }
      }
    });
    observed.sort(function (a, b) { return scaleRank(a) - scaleRank(b); });
    if (violations.length) {
      return { status: 'violation', verified: true, ok: false, allowed: allow, observed: observed, maxGrade: maxGrade, violations: violations };
    }
    return { status: 'ok', verified: true, ok: true, allowed: allow, observed: [], maxGrade: null, violations: [] };
  }
  function addScaleReject(list, rec, chk, clean) {
    if (!chk || chk.status !== 'violation') return;
    list.push({ maxGrade: chk.maxGrade, observed: (chk.observed || []).slice(), clean: !!clean, anchorDesc: rec && rec.anchorDesc ? rec.anchorDesc : '' });
    if (rec) {
      rec.scaleRejected = true;
      rec.scaleViolation = { observed: (chk.observed || []).slice(), maxGrade: chk.maxGrade };
    }
  }
  function buildScaleLimitError(rejects, allowed) {
    var observedMap = {}, minClean = null, minAny = null;
    (rejects || []).forEach(function (r) {
      (r.observed || []).forEach(function (g) { observedMap[g] = true; });
      var rk = scaleRank(r.maxGrade);
      if (rk >= 0) {
        if (!minAny || rk < minAny.rank) minAny = { grade: r.maxGrade, rank: rk };
        if (r.clean && (!minClean || rk < minClean.rank)) minClean = { grade: r.maxGrade, rank: rk };
      }
    });
    var observed = Object.keys(observedMap).sort(function (a, b) { return scaleRank(a) - scaleRank(b); });
    var pick = minClean || minAny;
    var suggested = pick ? pick.grade : null;
    var allow = normalizeAllowedScales(allowed);
    var vars = { allowed: formatScaleList(allow), observed: observed.length ? observed.join(', ') : '—', suggested: suggested || '', note: '' };
    if (suggested) {
      var sr = scaleRank(suggested);
      var lower = observed.filter(function (g) { return scaleRank(g) < sr; });
      if (lower.length) vars.note = T('perr.scaleLimitLowerNote', { lower: lower.join(', '), suggested: suggested });
    }
    var msg = suggested ? T('perr.scaleLimit', vars) : T('perr.scaleLimitNoSuggestion', vars);
    var e = PlannerError(msg);
    e.scaleLimit = { allowed: allow, observed: observed, suggested: suggested };
    return e;
  }
  /* v1.28.0 – con Pulizia manici attiva nessun anello con manici viene mostrato:
     se anche taglio e soccorso non trovano nulla di pulito si solleva questo errore. */
  function buildNoCleanLoopError(info, requestedKm, minKm, maxKm) {
    var vars = {
      L: fmtD(requestedKm, 0), min: fmtD(minKm, 0), max: fmtD(maxKm, 0),
      km: fmtD(info.retracedKm, 1), len: fmtD(info.km, 1)
    };
    var e = PlannerError(T('perr.noCleanLoop', vars));
    e.code = 'no-clean-loop';
    e.noCleanLoop = {
      requestedKm: requestedKm, minKm: minKm, maxKm: maxKm,
      retracedKm: info.retracedKm, stemKm: info.stemKm, km: info.km, kind: info.kind
    };
    return e;
  }
  /* v1.34.0 – legalità ciclistica: autostrade, tangenziali/extraurbane principali
     e strade con accesso vietato non possono entrare in nessun itinerario. */
  function checkBikeLegalRes(res) {
    if (!res || !res.legal) return { checked: false, ok: true, violations: [] }; // risultati legacy/simulati senza dato
    var lg = res.legal;
    // v1.35.0 – dati non verificati non sono un divieto: il percorso resta valido
    if (lg.checked === false) return { checked: false, ok: true, violations: [] };
    return { checked: true, ok: lg.ok !== false, violations: Array.isArray(lg.violations) ? lg.violations : [] };
  }
  function buildBikeLegalError(rejects) {
    var byKey = {}, list = [];
    (rejects || []).forEach(function (vs) {
      (vs || []).forEach(function (v) {
        if (!v) return;
        var reason = v.reason || 'unknown';
        var hw = v.highway || '';
        var key = reason + '|' + hw;
        if (!byKey[key]) { byKey[key] = { reason: reason, highway: hw, km: 0 }; list.push(byKey[key]); }
        byKey[key].km += Number(v.km) || 0;
      });
    });
    list.forEach(function (v) { v.km = +v.km.toFixed(3); });
    var e = PlannerError(T('perr.bikeLegal'));
    e.code = 'bike-illegal-road';
    e.legalRejects = list;
    return e;
  }

  function trimLoopRecord(rec, cutGroups, zones, ctx) {
    if (!rec || !rec.res || !Array.isArray(rec.res.points) || !rec.points10m || rec.points10m.length < 4) return null;
    if (!cutGroups || !cutGroups.length) return null;
    var raw = rec.res.points, pts = rec.points10m;
    var ptsTotalM = pts[pts.length - 1].d || 0;
    var oldPtsKm = ptsTotalM / 1000;
    var oldResKm = rec.res.lengthKm || (rec.res.lengthM / 1000);
    if (!(oldPtsKm > 0) || !(oldResKm > 0)) return null;
    var rawTotalM = G.totalLengthM(raw);
    if (!(rawTotalM > 0)) return null;
    var rawCuts = [], resCuts = [];
    // I confini del gruppo (startKm, returnEndKm) sono interni al manico di ~50 m
    // per lato (soglia di separazione 100 m): si allarga il taglio di 60 m per
    // arrivare alla giunzione reale ed eliminare anche i raccordi.
    var padKm = 0.06;
    cutGroups.forEach(function (g) {
      var sKm = g.startKm > 0.08 ? g.startKm - padKm : g.startKm;
      var eKm = Math.min(oldPtsKm - 0.01, g.returnEndKm + padKm);
      if (!(eKm > sKm)) return;
      var f0 = Math.max(0, Math.min(1, sKm / oldPtsKm));
      var f1 = Math.max(0, Math.min(1, eKm / oldPtsKm));
      if (!(f1 > f0 + 1e-9)) return;
      rawCuts.push({ startM: f0 * rawTotalM, endM: f1 * rawTotalM });
      resCuts.push({ startKm: f0 * oldResKm, endKm: f1 * oldResKm });
    });
    if (!rawCuts.length) return null;
    var trimmed = trimRawTrack(raw, rawCuts);
    if (!trimmed) return null;
    var newRaw = trimmed.points;
    var newRawM = G.totalLengthM(newRaw);
    if (!(newRawM > 0)) return null;
    var newKm = newRawM / 1000;
    var newPts = G.resamplePath(newRaw, 10);
    if (newPts.length < 4) return null;
    newPts[newPts.length - 1].lat = newPts[0].lat;
    newPts[newPts.length - 1].lon = newPts[0].lon;
    var faCfg = C.fallbackAscent || {};
    var newGain = G.filteredGain(newPts, (typeof faCfg.thresholdM === 'number' && faCfg.thresholdM > 0) ? faCfg.thresholdM : 10);
    var newGeo = G.analyzeGeometry(newPts, { simplifyStepM: C.planner.geometrySimplifyStepM });
    if (!newGeo || !newGeo.valid) return null;
    var newZones = G.zoneStats(newPts, zones, 10);
    var oldStats = rec.res.stats || {};
    var newStats = Object.assign({}, oldStats);
    var newSegs = trimSurfaceSegments(oldStats.surfaceSegments || [], resCuts, oldResKm);
    if (newSegs.length) {
      var segEnd = newSegs[newSegs.length - 1].toKm;
      if (segEnd > 0 && Math.abs(segEnd - newKm) > 0.002) {
        var scSeg = newKm / segEnd;
        newSegs = newSegs.map(function (s) { return { fromKm: +(s.fromKm * scSeg).toFixed(4), toKm: +(s.toKm * scSeg).toFixed(4), cat: s.cat }; });
      }
    }
    newStats.surfaceSegments = newSegs;
    // v1.20.0 – anche i segmenti di difficoltà MTB (mtb:scale) seguono il taglio
    var newMtbSegs = trimMtbScaleSegments(oldStats.mtbScaleSegments || [], resCuts, oldResKm);
    if (newMtbSegs.length) {
      var mtbEnd = newMtbSegs[newMtbSegs.length - 1].toKm;
      if (mtbEnd > 0 && Math.abs(mtbEnd - newKm) > 0.002) {
        var scMtb = newKm / mtbEnd;
        newMtbSegs = newMtbSegs.map(function (s) { return { fromKm: +(s.fromKm * scMtb).toFixed(4), toKm: +(s.toKm * scMtb).toFixed(4), grade: s.grade }; });
      }
    }
    newStats.mtbScaleSegments = newMtbSegs;
    // v1.22.0 – anche le way OSM del fallback seguono il taglio e vengono riscalate sulla nuova lunghezza
    var newWaySegs = trimWaySegments(oldStats.waySegments || [], resCuts, oldResKm);
    if (newWaySegs.length) {
      var wayEnd = newWaySegs[newWaySegs.length - 1].toKm;
      if (wayEnd > 0 && Math.abs(wayEnd - newKm) > 0.002) {
        var scWay = newKm / wayEnd;
        newWaySegs = newWaySegs.map(function (s) { return { fromKm: +(s.fromKm * scWay).toFixed(4), toKm: +(s.toKm * scWay).toFixed(4), wayId: s.wayId }; });
      }
    }
    newStats.waySegments = newWaySegs;
    // v1.37.0 – anche i segmenti di traffico seguono il taglio e i totali vengono ricalcolati
    var newTrafficSegs = trimTrafficSegments(oldStats.trafficSegments || [], resCuts, oldResKm);
    if (newTrafficSegs.length) {
      var trEnd = newTrafficSegs[newTrafficSegs.length - 1].toKm;
      if (trEnd > 0 && Math.abs(trEnd - newKm) > 0.002) {
        var scTr = newKm / trEnd;
        newTrafficSegs = newTrafficSegs.map(function (s) {
          return { fromKm: +(s.fromKm * scTr).toFixed(4), toKm: +(s.toKm * scTr).toFixed(4), cls: s.cls, cyc: s.cyc, net: s.net, track: s.track, highway: s.highway };
        });
      }
      var trTot = trafficTotalsFromSegments(newTrafficSegs, newKm);
      if (trTot) {
        newStats.busyRatio = newKm > 0 ? trTot.busyKm / newKm : 0;
        newStats.mediumRatio = newKm > 0 ? trTot.mediumKm / newKm : 0;
        newStats.quietRatio = newKm > 0 ? trTot.quietKm / newKm : 0;
        newStats.cyclewayRatio = newKm > 0 ? trTot.cyclewayKm / newKm : 0;
        newStats.cycleNetRatio = newKm > 0 ? trTot.cycleNetKm / newKm : 0;
        newStats.highways = trTot.highways;
      }
      newStats.trafficSegments = newTrafficSegs;
    }
    var surfTot = surfaceTotalsFromSegments(newSegs);
    if (surfTot && surfTot.totalKm > 0) {
      newStats.pavedKm = surfTot.pavedKm; newStats.unpavedKm = surfTot.unpavedKm; newStats.otherKm = surfTot.otherKm;
      newStats.pavedRatio = surfTot.pavedKm / newKm;
      newStats.unpavedRatio = surfTot.unpavedKm / newKm;
      newStats.otherRatio = surfTot.otherKm / newKm;
    }
    var ratioNewOld = newKm / oldResKm;
    if (oldStats.surfaces && typeof oldStats.surfaces === 'object') {
      var scaledSurf = {};
      Object.keys(oldStats.surfaces).forEach(function (k) {
        var v = Number(oldStats.surfaces[k]);
        scaledSurf[k] = isFinite(v) ? +(v * ratioNewOld).toFixed(3) : oldStats.surfaces[k];
      });
      newStats.surfaces = scaledSurf;
    }
    var newRes = Object.assign({}, rec.res, {
      points: newRaw,
      lengthM: newRawM,
      lengthKm: newKm,
      durationS: (rec.res.durationS || 0) * ratioNewOld,
      filteredAscent: newGain,
      plainAscent: (rec.res.plainAscent || 0) * ratioNewOld,
      stats: newStats
    });
    var trimmedRec = {
      cand: rec.cand, res: newRes, km: newKm, valid: true,
      anchorDesc: (rec.anchorDesc || '') + ' [taglio]',
      points10m: newPts, zoneStats: newZones, geometry: newGeo,
      trimmed: true, trimRemovedKm: oldResKm - newKm, trimmedGroups: cutGroups.length
    };
    var sc = scoreCandidate(trimmedRec, ctx);
    trimmedRec.score = sc.score;
    trimmedRec.breakdown = sc.breakdown;
    return trimmedRec;
  }

  /* ============================================================
     v1.37.0 – Modifica manuale dei manici (sezione 4)
     - findManualSpurs(route): manici di andata/ritorno rilevati sulla
       traccia (interni eliminabili; accesso partenza/arrivo bloccati).
     - manualTrimLoopResult(result, spur, onProgress, opts): taglia il
       manico dalla traccia e ricalcola l'intero risultato senza nuovo
       routing (fondo, difficoltà S, traffico, waypoint, avvisi).
     ============================================================ */
  function spurPointAtKm(pts, km) {
    if (!Array.isArray(pts) || !pts.length) return null;
    var target = km * 1000, best = pts[0], bestD = Infinity;
    for (var i = 0; i < pts.length; i++) {
      var dd = Math.abs(pts[i].d - target);
      if (dd < bestD) { bestD = dd; best = pts[i]; }
    }
    return best;
  }

  function spurLatLngs(pts, startKm, endKm) {
    if (!Array.isArray(pts) || pts.length < 2) return [];
    var a = startKm * 1000, b = endKm * 1000, out = [];
    for (var i = 0; i < pts.length; i++) {
      var d = pts[i].d;
      if (d < a - 1e-6 || d > b + 1e-6) continue;
      out.push([+pts[i].lat.toFixed(6), +pts[i].lon.toFixed(6)]);
    }
    if (out.length > 600) {
      var step = Math.ceil(out.length / 550), dec = [];
      for (var j = 0; j < out.length; j += step) dec.push(out[j]);
      if (dec[dec.length - 1] !== out[out.length - 1]) dec.push(out[out.length - 1]);
      out = dec;
    }
    return out;
  }

  /* Rileva i manici esterni di un anello chiuso. Restituisce { spurs, removable, locked }:
     ogni spur ha id, kind, removable, legKm, removedKm (stima), newKm (stima), tip, latlngs. */
  function findManualSpurs(route) {
    var res = { spurs: [], removable: 0, locked: 0 };
    if (!route || route.rideType !== 'loop' || !Array.isArray(route.points10m) || route.points10m.length < 4) return res;
    var pts = route.points10m;
    var totalKm = pts[pts.length - 1].d / 1000;
    var oldKm = Number(route.km);
    if (!(totalKm > 0.5) || !(oldKm > 0)) return res;
    var geo = G.analyzeGeometry(pts, { simplifyStepM: C.planner.geometrySimplifyStepM });
    var groups = (geo && geo.retraceGroups) || [];
    var padKm = 0.06;
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (!g) continue;
      var kind = g.kind === 'endpoint' ? 'endpoint' : 'internal';
      var removable = kind === 'internal';
      var cutS = 0, cutE = 0, latlngs = [], tipKm = Number(g.tipKm) || 0;
      if (removable) {
        cutS = Math.max(0, g.startKm > 0.08 ? g.startKm - padKm : g.startKm);
        cutE = Math.min(totalKm, g.returnEndKm + padKm);
        if (!(cutE > cutS + 0.05)) continue;
        // non tagliare un tratto che includa partenza o arrivo
        if (cutS < 0.02 || cutE > totalKm - 0.02) continue;
        latlngs = spurLatLngs(pts, cutS, cutE);
      } else {
        // manico di accesso: evidenzia la gamba di andata (dalla partenza alla giunzione)
        var lockS = Math.max(0, (Number(g.startKm) || 0) - padKm);
        var lockE = Math.min(totalKm, tipKm + padKm);
        if (lockE > lockS + 0.02) latlngs = spurLatLngs(pts, lockS, lockE);
      }
      if (latlngs.length < 2) continue;
      var removedKm = removable ? oldKm * (cutE - cutS) / totalKm : 0;
      var newKm = removable ? oldKm - removedKm : oldKm;
      var tip = spurPointAtKm(pts, tipKm);
      res.spurs.push({
        id: 'spur-' + (res.spurs.length + 1),
        kind: kind,
        removable: removable,
        legKm: Number(g.lengthKm) || 0,
        cutStartKm: removable ? +cutS.toFixed(3) : null,
        cutEndKm: removable ? +cutE.toFixed(3) : null,
        removedKm: +removedKm.toFixed(3),
        newKm: +newKm.toFixed(3),
        tipKm: +tipKm.toFixed(3),
        tip: tip ? { lat: tip.lat, lon: tip.lon } : null,
        latlngs: latlngs,
        group: g
      });
      if (removable) res.removable++; else res.locked++;
    }
    return res;
  }

  /* Ricostruisce un res (con stats complete) dal solo route per risultati legacy/sintetici. */
  function loopEditRes(result, profile) {
    if (!result || !result.route) return null;
    if (result._editRes && result._editRes.stats) return result._editRes;
    var r = result.route;
    if (!Array.isArray(r.points10m) || !(r.km > 0)) return null;
    var surf = r.surfaces || {};
    var segs = Array.isArray(surf.segments) ? surf.segments.map(function (s) { return { fromKm: s.fromKm, toKm: s.toKm, cat: s.cat }; }) : [];
    if (!segs.length) segs = [{ fromKm: 0, toKm: r.km, cat: (surf.unpavedKm || 0) > (surf.pavedKm || 0) ? 'unpaved' : 'paved' }];
    var tech = r.techScale || {};
    var mtbSegs = (tech.available && Array.isArray(tech.segments))
      ? tech.segments.map(function (s) { return { fromKm: s.fromKm, toKm: s.toKm, grade: s.grade }; }) : [];
    var tr = r.traffic || {};
    var durationS = (Number(r.durationMin) > 0) ? (r.durationMin * 60) / ((profile && profile.durationFactor) || 1) : 0;
    var stats = {
      pavedKm: surf.pavedKm || 0, unpavedKm: surf.unpavedKm || 0, otherKm: surf.otherKm || 0,
      pavedRatio: (surf.pavedKm || 0) / r.km, unpavedRatio: (surf.unpavedKm || 0) / r.km, otherRatio: (surf.otherKm || 0) / r.km,
      busyRatio: (tr.busyPct || 0) / 100, mediumRatio: (tr.mediumPct || 0) / 100, quietRatio: (tr.quietPct || 0) / 100,
      cyclewayRatio: (tr.cyclewayPct || 0) / 100, cycleNetRatio: (tr.cycleNetPct || 0) / 100,
      surfaces: surf.detail || {}, highways: tr.highways || {},
      surfaceSegments: segs, trafficSegments: Array.isArray(tr.segments) ? tr.segments.slice() : [],
      mtbScaleSegments: mtbSegs, waySegments: [],
      mtbScaleLookup: tech.reason === 'osm-unavailable' ? 'failed' : 'ok'
    };
    return {
      points: Array.isArray(r.rawPoints) ? r.rawPoints : r.points10m, lengthM: r.lengthM || r.km * 1000, lengthKm: r.km,
      durationS: durationS, filteredAscent: r.dPlus || 0, plainAscent: r.dPlus || 0, stats: stats,
      _engine: r.engine || ENGINE_BROUTER
    };
  }

  async function manualTrimLoopResult(result, spur, onProgress, opts) {
    opts = opts || {};
    var cancelCheck = (typeof opts.isCancelled === 'function') ? opts.isCancelled : null;
    function cancelled() { return !!(cancelCheck && cancelCheck()); }
    function cancelledError() { var ec = new Error('Operazione annullata'); ec.cancelled = true; return ec; }
    function report(p) { if (typeof onProgress === 'function') { try { onProgress(p); } catch (e) { /* ignora */ } } }
    if (!result || !result.route || result.rideType !== 'loop' || result.route.rideType !== 'loop') {
      throw PlannerError(T('perr.manualTrim'));
    }
    var group = spur && (spur.group || spur);
    if (!group || group.kind !== 'internal' || group.kind === 'endpoint') throw PlannerError(T('perr.manualTrim'));
    if (cancelled()) throw cancelledError();
    var route = result.route, input = result.input || {};
    var profile = result.profile || C.profiles[input.bikeType];
    var band = result.requestedBand || C.difficulty[input.difficulty];
    if (!profile || !band) throw PlannerError(T('perr.manualTrim'));
    var baseRes = loopEditRes(result, profile);
    if (!baseRes) throw PlannerError(T('perr.manualTrim'));
    var zones = result.zones || [];
    var oldKm = Number(route.km);
    if (!(oldKm > 0) || !Array.isArray(route.points10m) || route.points10m.length < 4) throw PlannerError(T('perr.manualTrim'));

    report({ stage: 'trim' });
    var rec = {
      res: baseRes, points10m: route.points10m, geometry: route.geometry,
      zoneStats: route.zones || [], cand: null, anchorDesc: 'manuale'
    };
    var ctx = { L: Number(input.distanceKm), zones: zones, profile: profile, band: band, difficultyKey: input.difficulty, rideType: 'loop' };
    var trimmedRec = trimLoopRecord(rec, [group], zones, ctx);
    if (!trimmedRec) throw PlannerError(T('perr.manualTrim'));
    if (cancelled()) throw cancelledError();

    var newRes = trimmedRec.res;
    var newStats = newRes.stats || {};
    var newPts = trimmedRec.points10m;
    var newGeo = trimmedRec.geometry;
    var newKm = newRes.lengthKm;
    if (!(newKm > 0) || newPts.length < 4) throw PlannerError(T('perr.manualTrim'));
    var ratio = newKm / oldKm;

    // Compatibilità con risultati legacy senza segmenti: riproporziona fondo e traffico
    if (!(Array.isArray(newStats.surfaceSegments) && newStats.surfaceSegments.length)) {
      newStats.pavedKm = (newStats.pavedKm || 0) * ratio;
      newStats.unpavedKm = (newStats.unpavedKm || 0) * ratio;
      newStats.otherKm = (newStats.otherKm || 0) * ratio;
      newStats.pavedRatio = newKm > 0 ? newStats.pavedKm / newKm : 0;
      newStats.unpavedRatio = newKm > 0 ? newStats.unpavedKm / newKm : 0;
      newStats.otherRatio = newKm > 0 ? newStats.otherKm / newKm : 0;
      if (newStats.surfaces && typeof newStats.surfaces === 'object') {
        var scaledSurf = {};
        Object.keys(newStats.surfaces).forEach(function (k) { var v = Number(newStats.surfaces[k]); scaledSurf[k] = isFinite(v) ? +(v * ratio).toFixed(3) : newStats.surfaces[k]; });
        newStats.surfaces = scaledSurf;
      }
      newStats.surfaceSegments = [{ fromKm: 0, toKm: +newKm.toFixed(4), cat: newStats.pavedKm >= newStats.unpavedKm && newStats.pavedKm >= newStats.otherKm ? 'paved' : (newStats.unpavedKm >= newStats.otherKm ? 'unpaved' : 'other') }];
    }
    if (!(Array.isArray(newStats.trafficSegments) && newStats.trafficSegments.length)) {
      if (newStats.highways && typeof newStats.highways === 'object') {
        var scaledHw = {};
        Object.keys(newStats.highways).forEach(function (k) { var v = Number(newStats.highways[k]); scaledHw[k] = isFinite(v) ? v * ratio : newStats.highways[k]; });
        newStats.highways = scaledHw;
      }
    }

    var engine = route.engine || ENGINE_BROUTER;
    var allowed = (route.scaleLimit && Array.isArray(route.scaleLimit.allowed)) ? route.scaleLimit.allowed.slice() : allowedScalesFor(profile, input);
    var newRoute = Object.assign({}, route);
    newRoute.rideType = 'loop';
    newRoute.km = newKm;
    newRoute.lengthM = newRes.lengthM;
    newRoute.durationMin = (newRes.durationS / 60) * (profile.durationFactor || 1);
    newRoute.dPlus = Math.round(newRes.filteredAscent);
    newRoute.dPlusPerKm = newKm > 0 ? newRoute.dPlus / newKm : 0;
    var auxElev = G.elevationStats(newPts, 90);
    newRoute.auxGain = auxElev ? auxElev.gain : 0;
    var elesAll = (Array.isArray(newRes.points) ? newRes.points : []).map(function (p) { return p.ele; }).filter(function (v) { return typeof v === 'number' && isFinite(v); });
    newRoute.eleMin = elesAll.length ? Math.round(Math.min.apply(null, elesAll)) : null;
    newRoute.eleMax = elesAll.length ? Math.round(Math.max.apply(null, elesAll)) : null;
    var actualDiff = classifyDifficulty(newRoute.dPlusPerKm);
    newRoute.difficultyKey = actualDiff.key;
    newRoute.difficultyLabel = actualDiff.label;
    newRoute.orientation = newGeo.orientation;
    newRoute.directionLabel = newGeo.orientation === 'CW' ? C.strings.directions.CW : C.strings.directions.CCW;
    if (typeof trimmedRec.score === 'number' && isFinite(trimmedRec.score)) {
      newRoute.score = trimmedRec.score;
      newRoute.breakdown = trimmedRec.breakdown;
    }
    newRoute.rawPoints = newRes.points;
    newRoute.points10m = newPts;
    newRoute.surfaces = {
      pavedKm: newStats.pavedKm || 0, unpavedKm: newStats.unpavedKm || 0, otherKm: newStats.otherKm || 0,
      pavedPct: (newStats.pavedRatio || 0) * 100, unpavedPct: (newStats.unpavedRatio || 0) * 100, otherPct: (newStats.otherRatio || 0) * 100,
      detail: newStats.surfaces || {}, segments: Array.isArray(newStats.surfaceSegments) ? newStats.surfaceSegments : []
    };
    var busyR = Number(newStats.busyRatio) || 0, medR = Number(newStats.mediumRatio) || 0, quietR = Number(newStats.quietRatio) || 0;
    var cycR = Number(newStats.cyclewayRatio) || 0, cycNetR = Number(newStats.cycleNetRatio) || 0;
    newRoute.traffic = {
      busyKm: busyR * newKm, busyPct: busyR * 100, mediumKm: medR * newKm, mediumPct: medR * 100,
      quietPct: quietR * 100, cyclewayPct: cycR * 100, cycleNetPct: cycNetR * 100,
      highways: newStats.highways || {}, segments: Array.isArray(newStats.trafficSegments) ? newStats.trafficSegments : []
    };
    newRoute.zones = trimmedRec.zoneStats;
    newRoute.geometry = newGeo;
    newRoute.techScale = computeTechScale(profile, engine, newStats, newKm, allowed);
    newRoute.scaleLimit = route.scaleLimit ? { allowed: allowed.slice(), verified: !!route.scaleLimit.verified, status: route.scaleLimit.status } : { allowed: allowed.slice(), verified: false, status: 'unverified' };
    newRoute.cleanPriority = null;
    var prevManual = route.manualEdit || null;
    newRoute.manualEdit = {
      count: (prevManual ? prevManual.count : 0) + 1,
      removedKm: +(oldKm - newKm).toFixed(3),
      totalRemovedKm: +(((prevManual && prevManual.totalRemovedKm) || 0) + (oldKm - newKm)).toFixed(3),
      legKm: Number(group.lengthKm) || null
    };

    // Nuovo risultato con avvisi di luogo originali; i waypoint vengono rigenerati
    var baseNotices = (result._baseNotices || []).slice();
    var newResult = Object.assign({}, result, {
      input: input, rideType: 'loop', ref: result.ref, dest: null, zones: zones,
      notices: baseNotices, profile: profile, requestedBand: band, route: newRoute,
      _editRes: newRes, _baseNotices: baseNotices.slice()
    });
    delete newResult._manualSpursCache;
    // v1.39.0 – gli avvisi del terreno vanno ricalcolati sul percorso tagliato
    newResult._terrainComputed = false;
    newRoute.terrain = null;

    var wpRes = await buildWaypoints(newRoute, result.ref, result.ref, zones, true, function (i, k) {
      report({ stage: 'waypoints', i: i, k: k });
    });
    if (cancelled()) throw cancelledError();
    newRoute.waypoints = wpRes.waypoints;
    report({ stage: 'final' });
    var pl = C.planner;
    var tol = pl.tolerance;
    var first = newRoute.points10m[0], last = newRoute.points10m[newRoute.points10m.length - 1];
    newRoute.validations = {
      distanceWithinTolerance: newKm >= ctx.L * (1 - tol) - 0.002 && newKm <= ctx.L * (1 + tol) + 0.002,
      closedLoop: G.distanceM(first, last) <= 2,
      waypointsSpacingOk: newRoute.waypoints.every(function (w, i, arr) {
        if (i === 0) return true;
        var gap = w.km - arr[i - 1].km;
        return gap >= pl.waypointMinGapKm - 0.05 && gap <= pl.waypointMaxGapKm + 0.05;
      }),
      warnings: []
    };
    buildResultNotices(newResult, input, band);
    newResult.notices.unshift({
      type: 'manual-spur-removed', removedKm: newRoute.manualEdit.removedKm,
      fromKm: +oldKm.toFixed(3), toKm: +newKm.toFixed(3), count: newRoute.manualEdit.count
    });
    return newResult;
  }

  /* ============================================================
     v1.39.0 – Avvisi del terreno da tag OpenStreetMap
     - buildTerrainAlertsFromWays(waySegs, wayTags): funzione pura che
       converte i segmenti delle way + i tag OSM in avvisi aggregati.
     - computeTerrainAlerts(result): recupera way (Valhalla se necessario)
       e tag OSM (stessa cache/batch del limite S) e popola route.terrain.
     ============================================================ */
  var TERRAIN_SMOOTHNESS = { bad: 1, very_bad: 1, horrible: 1, very_horrible: 1, impassable: 1 };
  var TERRAIN_TRACKTYPES = { grade3: 1, grade4: 1, grade5: 1 };
  var TERRAIN_SURFACES = { mud: 'surface_mud', sand: 'surface_sand', grass: 'surface_grass', ground: 'surface_ground' };
  var TERRAIN_DISMOUNT_MIN_KM = 0.2;

  function terrainDescriptorsForTags(tags) {
    var out = [];
    if (!tags) return out;
    var sm = String(tags.smoothness || '').toLowerCase();
    if (TERRAIN_SMOOTHNESS[sm]) out.push({ type: 'smoothness', severity: 'warn', detail: null });
    if (String(tags.ford || '').toLowerCase() === 'yes') out.push({ type: 'ford', severity: 'warn', detail: null });
    var tt = String(tags.tracktype || '').toLowerCase();
    if (TERRAIN_TRACKTYPES[tt]) out.push({ type: 'tracktype', severity: 'info', detail: null });
    var sf = String(tags.surface || '').toLowerCase();
    if (TERRAIN_SURFACES[sf]) out.push({ type: TERRAIN_SURFACES[sf], severity: 'info', detail: null });
    var sac = String(tags.sacScale || '').trim();
    if (sac) out.push({ type: 'sac_scale', severity: 'info', detail: sac });
    var seas = String(tags.seasonal || '').trim();
    if (seas && seas.toLowerCase() !== 'no') out.push({ type: 'seasonal', severity: 'info', detail: seas });
    var cond = String(tags.accessConditional || '').trim();
    if (cond) out.push({ type: 'access_conditional', severity: 'info', detail: cond });
    if (String(tags.bicycle || '').toLowerCase() === 'dismount') out.push({ type: 'dismount', severity: 'info', detail: null });
    return out;
  }

  function buildTerrainAlertsFromWays(waySegs, wayTags) {
    var empty = { status: 'ok', alerts: [], segments: [] };
    if (!Array.isArray(waySegs) || !waySegs.length) return empty;
    var raw = [], dismount = [];
    waySegs.forEach(function (s) {
      if (!s) return;
      var f = Number(s.fromKm), t = Number(s.toKm);
      if (!(f >= 0) || !(t > f)) return;
      var id = (s.wayId === null || s.wayId === undefined) ? '' : String(s.wayId).trim();
      var tags = id && wayTags ? wayTags[id] : null;
      if (!tags) return;
      terrainDescriptorsForTags(tags).forEach(function (d) {
        if (d.type === 'dismount') { dismount.push({ fromKm: f, toKm: t }); return; }
        raw.push({ type: d.type, severity: d.severity, detail: d.detail || null, fromKm: f, toKm: t });
      });
    });
    // bicycle=dismount: unisce i tratti contigui e segnala solo quelli lunghi almeno 200 m
    dismount.sort(function (a, b) { return a.fromKm - b.fromKm; });
    var mergedDis = [];
    dismount.forEach(function (s) {
      var last = mergedDis[mergedDis.length - 1];
      if (last && s.fromKm <= last.toKm + 0.01) { if (s.toKm > last.toKm) last.toKm = s.toKm; }
      else mergedDis.push({ fromKm: s.fromKm, toKm: s.toKm });
    });
    mergedDis.forEach(function (s) {
      if (s.toKm - s.fromKm >= TERRAIN_DISMOUNT_MIN_KM - 1e-9) raw.push({ type: 'dismount', severity: 'info', detail: null, fromKm: s.fromKm, toKm: s.toKm });
    });
    function keyOf(s) { return [s.type, s.severity, (s.detail === null || s.detail === undefined) ? '' : s.detail].join('|'); }
    var byKey = {}, order = [];
    raw.forEach(function (s) {
      var k = keyOf(s);
      if (!byKey[k]) { byKey[k] = { type: s.type, severity: s.severity, detail: s.detail, segs: [] }; order.push(k); }
      byKey[k].segs.push({ fromKm: s.fromKm, toKm: s.toKm });
    });
    var groups = order.map(function (k) {
      var g = byKey[k];
      g.segs.sort(function (a, b) { return a.fromKm - b.fromKm; });
      var segs = [];
      g.segs.forEach(function (s) {
        var last = segs[segs.length - 1];
        if (last && s.fromKm <= last.toKm + 0.01) { if (s.toKm > last.toKm) last.toKm = s.toKm; }
        else segs.push({ fromKm: s.fromKm, toKm: s.toKm });
      });
      var km = 0;
      segs.forEach(function (s) { km += Math.max(0, s.toKm - s.fromKm); });
      return { type: g.type, severity: g.severity, detail: g.detail, km: +km.toFixed(3), segments: segs, firstKm: segs[0].fromKm };
    }).filter(function (g) { return g.km > 0.0005; });
    groups.sort(function (a, b) {
      if (a.severity !== b.severity) return a.severity === 'warn' ? -1 : 1;
      return (a.firstKm - b.firstKm) || (a.type < b.type ? -1 : (a.type > b.type ? 1 : 0));
    });
    var alerts = [], segments = [];
    groups.forEach(function (g, idx) {
      var segsOut = [];
      g.segments.forEach(function (s) {
        var f = +(Math.max(0, s.fromKm)).toFixed(4), t = +(s.toKm).toFixed(4);
        segsOut.push({ fromKm: f, toKm: t });
        segments.push({ alertIndex: idx, type: g.type, severity: g.severity, detail: g.detail, fromKm: f, toKm: t });
      });
      alerts.push({
        index: idx, type: g.type, severity: g.severity, detail: g.detail, km: g.km,
        fromKm: segsOut[0].fromKm, toKm: segsOut[segsOut.length - 1].toKm, segments: segsOut
      });
    });
    segments.sort(function (a, b) { return a.fromKm - b.fromKm; });
    return { status: 'ok', alerts: alerts, segments: segments };
  }

  function routeTerrain(result, terrain) {
    if (result) {
      result._terrainComputed = true;
      if (result.route) result.route.terrain = terrain;
    }
    return terrain;
  }

  async function computeTerrainAlerts(result) {
    var unavailable = { status: 'unavailable', alerts: [], segments: [] };
    if (!result || !result.route) return unavailable;
    if (result._terrainComputed && result.route.terrain) return result.route.terrain;
    try {
      var route = result.route;
      var res = result._editRes || result._quickRes || null;
      if (!res) {
        try { res = loopEditRes(result, result.profile || C.profiles[result.input && result.input.bikeType]); } catch (e0) { res = null; }
      }
      var totalKm = Number(route.km);
      if (!(totalKm > 0)) return routeTerrain(result, unavailable);
      var waySegs = null;
      if (res && res._scaleData && Array.isArray(res._scaleData.waySegments) && res._scaleData.waySegments.length) waySegs = res._scaleData.waySegments;
      if ((!waySegs || !waySegs.length) && res && res.stats && Array.isArray(res.stats.waySegments) && res.stats.waySegments.length) waySegs = res.stats.waySegments;
      if (!waySegs || !waySegs.length) {
        if (P.Valhalla && typeof P.Valhalla.waySegments === 'function') {
          var rawPts = (res && Array.isArray(res.points)) ? res.points : (Array.isArray(route.rawPoints) ? route.rawPoints : route.points10m);
          var lenM = (res && Number(res.lengthM) > 0) ? res.lengthM : ((Number(route.lengthM) > 0) ? route.lengthM : totalKm * 1000);
          try { waySegs = await P.Valhalla.waySegments(rawPts, lenM); } catch (eV) { waySegs = null; }
        }
      }
      if (!Array.isArray(waySegs) || !waySegs.length) return routeTerrain(result, unavailable);
      var ids = [], seen = {};
      waySegs.forEach(function (s) {
        var raw = s && s.wayId;
        var id = (raw === null || raw === undefined) ? '' : String(raw).trim();
        if (!/^\d+$/.test(id) || id === '0' || seen[id]) return;
        seen[id] = true; ids.push(id);
      });
      if (!ids.length) return routeTerrain(result, unavailable);
      var tags = null;
      if (P.OSM && typeof P.OSM.wayTags === 'function') {
        try { tags = await P.OSM.wayTags(ids); } catch (eO) { tags = null; }
      }
      if (!tags || typeof tags !== 'object' || !Object.keys(tags).length) return routeTerrain(result, unavailable);
      return routeTerrain(result, buildTerrainAlertsFromWays(waySegs, tags));
    } catch (e) {
      return routeTerrain(result, unavailable);
    }
  }

  /* ============================================================
     ANELLO – generazione completa
     ============================================================ */
  async function generateLoop(input, onProgress, opts) {
    opts = opts || {};
    var quick = !!opts.quick; // v1.29.0 – ricerca rapida su distanza alternativa
    // v1.32.0 – annullamento cooperativo (Home / nuova generazione)
    var cancelCheck = (typeof opts.isCancelled === 'function') ? opts.isCancelled : null;
    function cancelled() { return !!(cancelCheck && cancelCheck()); }
    function cancelledError() { var ec = new Error('Generazione annullata'); ec.cancelled = true; return ec; }
    var pl = C.planner;
    var profile = C.profiles[input.bikeType];
    var band = C.difficulty[input.difficulty];
    var L = Number(input.distanceKm);
    var tol = pl.tolerance;
    var osrmMin = L * Math.min(pl.screenMinFactor, 1 - tol - 0.10);
    var osrmMax = L * Math.max(pl.screenMaxFactor, 1 + tol + 0.04);
    var cleanSpurs = input.cleanSpurs !== false;
    var cleanLimit = cleanSpurs ? cleanRetraceStrictLimit() : cleanRetraceLimit();

    var places = await resolvePlacesCommon(input, onProgress, false);
    var ref = places.start, zones = places.zones, notices = places.notices;

    // Appoggi (griglia polare + punti collinari dentro le zone)
    notify(onProgress, 13, T('prog.anchors', { name: ref.name }));
    var built = buildAnchors(ref, zones, L);
    var anchors = built.anchors;
    var gridPoints = built.gridPoints || [];
    var heightInput = [{ lat: ref.lat, lon: ref.lon }]
      .concat(anchors.map(function (a) { return { lat: a.lat, lon: a.lon }; }))
      .concat(gridPoints.map(function (g) { return { lat: g.lat, lon: g.lon }; }));
    try {
      var hRes = await Promise.allSettled([P.Valhalla.height(heightInput)]);
      if (hRes[0].status === 'fulfilled' && Array.isArray(hRes[0].value)) {
        var hel = hRes[0].value;
        for (var hi = 0; hi < anchors.length; hi++) {
          var ev = hel[1 + hi];
          if (typeof ev === 'number' && isFinite(ev)) anchors[hi].ele = ev;
        }
        for (var gi = 0; gi < gridPoints.length; gi++) {
          var gv = hel[1 + anchors.length + gi];
          if (typeof gv === 'number' && isFinite(gv)) gridPoints[gi].ele = gv;
        }
        pickHillAnchors(anchors, gridPoints, zones, ref);
      }
    } catch (eHeight) { /* le quote degli appoggi sono un supporto */ }

    var allPoints = [{ lat: ref.lat, lon: ref.lon }].concat(anchors.map(function (a) { return { lat: a.lat, lon: a.lon }; }));

    notify(onProgress, 22, T('prog.distances'));
    var matrix;
    try {
      matrix = await P.OSRM.table(allPoints);
    } catch (eOsrm) {
      throw (eOsrm && eOsrm.userMessage) ? eOsrm : PlannerError(T('perr.osrm'));
    }

    notify(onProgress, 32, T('prog.loops'));
    var cands = screenCandidates(anchors, matrix, L, zones, input.difficulty);
    var mainQueue = buildQueue(cands, zones.length).slice(0, 80);
    if (!mainQueue.length) {
      throw PlannerError(T('perr.noLoop', { L: fmtD(L, 0), name: ref.name }));
    }

    var ctx = { L: L, zones: zones, profile: profile, band: band, difficultyKey: input.difficulty, rideType: 'loop' };
    var evaluated = [], valid = [], relaxedValid = [];
    var legalRejects = [], routedLegalCount = 0;
    var repairQueue = [], triedKeys = {};
    var mainCursor = 0, consecutiveErrors = 0, lastErr = null, evalCount = 0;
    var maxLen = L * (1 + pl.tolerance), minLen = L * (1 - pl.tolerance);
    // v1.27.0 – con Pulizia manici attiva un anello senza andate e ritorno ha la
    // precedenza sulla distanza: fascia allargata 60–125% (sempre tra 15 e 300 km).
    var cleanMinF = (typeof pl.cleanPriorityMinFactor === 'number') ? pl.cleanPriorityMinFactor : 0.60;
    var cleanMaxF = (typeof pl.cleanPriorityMaxFactor === 'number') ? pl.cleanPriorityMaxFactor : 1.25;
    var rescueMin = Math.max(pl.minDistanceKm, L * cleanMinF);
    var rescueMax = Math.min(pl.maxDistanceKm, L * cleanMaxF);
    if (!(rescueMax >= rescueMin)) { rescueMin = minLen; rescueMax = maxLen; }

    function keyOfPath(path, ccw) {
      var ids = path.map(function (a) { return a.id; });
      var minPos = 0;
      for (var i = 1; i < ids.length; i++) if (ids[i] < ids[minPos]) minPos = i;
      return (ccw ? 'R:' : 'C:') + ids.slice(minPos).concat(ids.slice(0, minPos)).join(',');
    }
    function anchorDescOf(cand) {
      return cand.path.map(function (a) { return 's' + a.sector + (a.extra ? (a.hill ? 'H' : 'X') : ('ABCD'.charAt(a.ring) || 'Z')); }).join(' ') + (cand.recoveryTag ? (' +' + cand.recoveryTag) : (cand.repaired ? ' *' : ''));
    }
    function pathOsrmKm(path) {
      var total = 0, prev = -1;
      for (var i = 0; i < path.length; i++) { total += matrix.km[prev + 1][path[i].id + 1]; prev = path[i].id; }
      return total + matrix.km[prev + 1][0];
    }
    function maskOfPath(path) {
      var m = 0;
      path.forEach(function (a) { (a.zones || []).forEach(function (zi) { m |= (1 << zi); }); });
      return m;
    }
    function makeVariant(list, base) {
      return { h: base.h, ccw: base.ccw, zc: popcount(maskOfPath(list)), totalOSRM: pathOsrmKm(list), slowness: base.slowness, path: list, repaired: true };
    }
    function makeRepair(cand, km) {
      var path = cand.path;
      var tooLong = km > maxLen, tooShort = km < minLen;
      if (!tooLong && !tooShort) return null;
      var desired = tooLong ? cand.totalOSRM - (km - L * 0.985) / 1.06 : cand.totalOSRM + (L * 0.985 - km) / 1.0;
      var best = null, bestDiff = Infinity;
      var usedIds = {};
      path.forEach(function (a) { usedIds[a.id] = true; });
      if (tooLong && path.length > pl.minAnchors) {
        for (var i = 0; i < path.length; i++) {
          var np = path.slice(0, i).concat(path.slice(i + 1));
          var tot = pathOsrmKm(np);
          if (!isFinite(tot) || tot < osrmMin || tot > osrmMax) continue;
          var diff = Math.abs(tot - desired);
          if (diff < bestDiff) { bestDiff = diff; best = makeVariant(np, cand); }
        }
      }
      for (var j = 0; j < path.length; j++) {
        var a = path[j];
        for (var s = 0; s < anchors.length; s++) {
          var b = anchors[s];
          if (b.sector !== a.sector || usedIds[b.id]) continue;
          if (tooLong && !(b.ring < a.ring && !b.extra)) continue;
          if (tooShort && !(b.ring > a.ring || (b.extra && b.ring >= a.ring))) continue;
          if (b.id === a.id) continue;
          var np2 = path.slice(); np2[j] = b;
          var tot2 = pathOsrmKm(np2);
          if (!isFinite(tot2) || tot2 < osrmMin || tot2 > osrmMax) continue;
          var diff2 = Math.abs(tot2 - desired);
          if (diff2 < bestDiff) { bestDiff = diff2; best = makeVariant(np2, cand); }
        }
      }
      return best;
    }

    /* v1.15.0 – riparazioni mirate per anelli con andata/ritorno: cambiano il primo
       e/o l'ultimo appoggio (o ne rimuovono uno) per far uscire e rientrare l'anello
       da lati diversi rispetto alla partenza. v1.16.0 – con Pulizia manici attiva
       agiscono anche sull'appoggio vicino alla punta di un manico interno.
       Cap: 8 varianti con Pulizia manici attiva, 4 senza (comportamento v1.15). */
    function angleBetweenBearings(a, b) {
      var d = Math.abs(a - b) % 360;
      return d > 180 ? 360 - d : d;
    }
    function makeRetraceRepairs(cand, rec, maxVariants) {
      var path = cand.path || [];
      if (!path.length) return [];
      var cap = maxVariants || 4;
      var usedIds = {};
      path.forEach(function (a) { usedIds[a.id] = true; });
      var seenLocal = {};
      function consider(list, np) {
        if (!np || !np.length) return;
        var key = keyOfPath(np, cand.ccw);
        if (triedKeys[key] || seenLocal[key]) return;
        var tot = pathOsrmKm(np);
        if (!isFinite(tot) || tot < osrmMin || tot > osrmMax) return;
        seenLocal[key] = true;
        list.push({ key: key, np: np });
      }
      var epCands = [], inCands = [];
      var first = path[0], last = path[path.length - 1];

      // Estremità: rimozione o sostituzione di primo/ultimo appoggio (manico di accesso)
      if (path.length > pl.minAnchors) {
        consider(epCands, path.slice(1));
        consider(epCands, path.slice(0, path.length - 1));
      }
      var bFirst = G.bearingDeg(ref, first), bLast = G.bearingDeg(ref, last);
      function alternatives(endAnchor, otherBearing) {
        return anchors.filter(function (a) { return a.id !== endAnchor.id && !usedIds[a.id]; })
          .map(function (a) { return { a: a, sep: angleBetweenBearings(G.bearingDeg(ref, a), otherBearing) }; })
          .sort(function (x, y) { return y.sep - x.sep; })
          .slice(0, 2)
          .map(function (x) { return x.a; });
      }
      var altFirst = alternatives(first, bLast);
      altFirst.forEach(function (a) { var np = path.slice(); np[0] = a; consider(epCands, np); });
      var altLast = alternatives(last, bFirst);
      altLast.forEach(function (a) { var np = path.slice(); np[np.length - 1] = a; consider(epCands, np); });
      if (altFirst.length && altLast.length) {
        var npBoth = path.slice(); npBoth[0] = altFirst[0]; npBoth[npBoth.length - 1] = altLast[0]; consider(epCands, npBoth);
      }

      // v1.16.0 – manici interni: trova l'appoggio sulla punta del manico (anche
      // intermedio) e prova a rimuoverlo o a sostituirlo con uno dello stesso settore.
      var groups = (rec && rec.geometry && rec.geometry.retraceGroups) || [];
      var internal = groups.filter(function (g) { return g.kind === 'internal' && g.lengthKm > 0.05; })
        .sort(function (a, b) { return b.lengthKm - a.lengthKm; });
      if (internal.length && rec && rec.points10m && rec.points10m.length) {
        var pts = rec.points10m;
        var lat0 = pts[0].lat, kx = 111195 * Math.cos(G.toRad(lat0)), ky = 111195;
        var anchorKms = path.map(function (a) {
          var best = Infinity, bestD = 0;
          for (var pi = 0; pi < pts.length; pi += 2) {
            var ddx = (pts[pi].lon - a.lon) * kx, ddy = (pts[pi].lat - a.lat) * ky;
            var d2 = ddx * ddx + ddy * ddy;
            if (d2 < best) { best = d2; bestD = pts[pi].d; }
          }
          return { km: bestD / 1000, distM: Math.sqrt(best) };
        });
        internal.slice(0, 2).forEach(function (g) {
          var offIdx = -1, bestScore = Infinity;
          for (var pi2 = 0; pi2 < path.length; pi2++) {
            if (anchorKms[pi2].distM > 450) continue;
            var sc = Math.abs(anchorKms[pi2].km - g.tipKm) + Math.min(anchorKms[pi2].distM, 300) / 1000 * 0.5;
            if (sc < bestScore) { bestScore = sc; offIdx = pi2; }
          }
          if (offIdx < 0) return;
          var off = path[offIdx];
          if (path.length > pl.minAnchors) {
            consider(inCands, path.slice(0, offIdx).concat(path.slice(offIdx + 1)));
          }
          var repl = anchors.filter(function (a) { return a.sector === off.sector && a.id !== off.id && !usedIds[a.id]; })
            .sort(function (x, y) { return Math.abs(x.ring - off.ring) - Math.abs(y.ring - off.ring); })
            .slice(0, 2);
          repl.forEach(function (a) { var np = path.slice(); np[offIdx] = a; consider(inCands, np); });
        });
      }

      // Con Pulizia manici attiva si alternano varianti interne ed estremità;
      // senza l'opzione restano privilegiate le estremità (comportamento v1.15).
      var merged = [];
      if (cleanSpurs) {
        var ii = 0, ee = 0;
        while (merged.length < cap && (ii < inCands.length || ee < epCands.length)) {
          if (ii < inCands.length && ee < epCands.length) {
            merged.push(ii <= ee ? inCands[ii++] : epCands[ee++]);
          } else if (ii < inCands.length) merged.push(inCands[ii++]);
          else merged.push(epCands[ee++]);
        }
      } else {
        merged = epCands.concat(inCands).slice(0, cap);
      }
      return merged.map(function (x) { return makeVariant(x.np, cand); });
    }

    /* v1.17.0 – appoggi responsabili dei manici: un appoggio vicino alla punta
       (o a una gamba del rientro) costringe BRouter a percorrere quel tratto
       due volte. Restituisce gli appoggi del percorso da escludere quando si
       rigenerano candidati alternativi. */
    function findSpurCulprits(rec) {
      var path = (rec && rec.cand && rec.cand.path) || [];
      var groups = (rec && rec.geometry && rec.geometry.retraceGroups) || [];
      var pts = rec && rec.points10m;
      if (path.length < 2 || !groups.length || !pts || !pts.length) return [];
      var lat0 = pts[0].lat, kx = 111195 * Math.cos(G.toRad(lat0)), ky = 111195;
      var out = [], seen = {};
      groups.slice().sort(function (a, b) { return b.lengthKm - a.lengthKm; }).forEach(function (g) {
        var winStart = Math.max(0, (g.startKm - 0.15) * 1000);
        var winEnd = (g.returnEndKm + 0.15) * 1000;
        var tipPt = null, tbd = Infinity;
        for (var pj = 0; pj < pts.length; pj++) {
          var td = Math.abs(pts[pj].d - g.tipKm * 1000);
          if (td < tbd) { tbd = td; tipPt = pts[pj]; }
        }
        var bestIdx = -1, bestScore = Infinity, bestDist = Infinity, bestTipDist = Infinity;
        for (var ai = 0; ai < path.length; ai++) {
          var a = path[ai];
          var minD = Infinity, tipD = tipPt ? G.distanceM(tipPt, a) : Infinity;
          for (var pi = 0; pi < pts.length; pi += 2) {
            var dd = pts[pi].d;
            if (dd < winStart || dd > winEnd) continue;
            var ddx = (pts[pi].lon - a.lon) * kx, ddy = (pts[pi].lat - a.lat) * ky;
            var d = Math.sqrt(ddx * ddx + ddy * ddy);
            if (d < minD) minD = d;
          }
          if (minD > 450) continue;
          var sc = minD + 0.35 * Math.min(tipD, 600);
          if (sc < bestScore) { bestScore = sc; bestIdx = ai; bestDist = minD; bestTipDist = tipD; }
        }
        if (bestIdx >= 0) {
          var off = path[bestIdx];
          if (!seen[off.id]) {
            seen[off.id] = true;
            out.push({ anchor: off, idx: bestIdx, group: g, distM: bestDist, tipDistM: bestTipDist, score: bestScore });
          }
        }
      });
      out.sort(function (a, b) { return a.score - b.score; });
      return out;
    }

    /* v1.17.0 – rigenerazione candidati senza gli appoggi responsabili dei manici.
       Quando la Pulizia manici è attiva e dopo la ricerca normale non esiste ancora
       un anello pulito, si provano: potatura degli appoggi colpevoli, sostituzioni
       con appoggi liberi dello stesso settore o vicini, candidati già scremati ma
       non valutati e nuove coppie di appoggi (anche più corte, purché entro il ±15%).
       Un anello pulito trovato in questa fase viene scelto e la ricerca si ferma. */
    var synthHillPref = HILL_PREF[input.difficulty] || 0;
    var synthMinKm = L * (pl.retraceRecoveryMinFactor || 0.62);
    var synthMaxKm = L * (pl.retraceRecoveryMaxFactor || 1.32);
    var mD = matrix.km, mT = matrix.sec;
    function synthAnchorWeight(a) {
      var w = 0;
      if (a.zones && a.zones.length) w += 14 * a.zones.length;
      if (typeof a.ele === 'number' && isFinite(a.ele)) w += synthHillPref * Math.max(0, Math.min(650, a.ele)) / 18;
      return w;
    }
    function synthHeuristic(list, total, time, ccw) {
      if (!isFinite(total) || total < synthMinKm || total > synthMaxKm) return null;
      var zc = popcount(maskOfPath(list));
      var h = 0, ringSet = {};
      for (var ii = 0; ii < list.length; ii++) {
        h += synthAnchorWeight(list[ii]);
        ringSet[list[ii].ring] = true;
      }
      if (zones.length > 0) h += zc === zones.length ? 70 : zc * 18;
      h += (Object.keys(ringSet).length - 1) * 3;
      var slowness = total > 0 ? time / total : 0;
      h += (slowness - 190) * 0.10 * synthHillPref;
      h -= Math.abs(total - L * 0.96) * 1.1;
      h -= list.length * 0.25;
      if (ccw) h -= 0.3;
      return { h: h, zc: zc, total: total, slowness: slowness };
    }
    function makeSynthCand(list, ccw, tag, bonus) {
      if (!list || list.length < pl.minAnchors) return null;
      var total = 0, time = 0, prev = -1;
      for (var si = 0; si < list.length; si++) {
        var aa = list[si];
        total += mD[prev + 1][aa.id + 1];
        if (mT) time += mT[prev + 1][aa.id + 1];
        prev = aa.id;
      }
      total += mD[prev + 1][0];
      if (mT) time += mT[prev + 1][0];
      var hv = synthHeuristic(list, total, time, ccw);
      if (!hv) return null;
      var key = 'O:' + list.map(function (x) { return x.id; }).join(',');
      var pr = hv.h + (bonus || 0);
      return {
        key: key, priority: pr,
        cand: { h: pr, ccw: !!ccw, zc: hv.zc, totalOSRM: total, slowness: hv.slowness, path: list, repaired: true, recoveryTag: tag || '' }
      };
    }
    var recoveryBuilt = false, recoveryTargeted = [], recoveryGeneral = [], recoverySeen = {}, recoveryPopped = {};
    var recTIdx = 0, recGIdx = 0, recTurn = 0;
    function recoveryKey(list) { return list.map(function (x) { return x.id; }).join(','); }
    function addRecovery(arr, item) {
      if (!item) return;
      var k = recoveryKey(item.cand.path);
      if (recoverySeen[k]) return;
      if (triedKeys[keyOfPath(item.cand.path, item.cand.ccw)]) return;
      recoverySeen[k] = true;
      arr.push(item);
    }
    function buildRecoveryQueue() {
      recoveryBuilt = true;
      var bases = valid.slice().sort(function (a, b) {
        var ra = loopRetrace(a.geometry), rb = loopRetrace(b.geometry);
        if (Math.abs(ra - rb) > 0.05) return ra - rb;
        var sa = loopStem(a.geometry), sb = loopStem(b.geometry);
        if (Math.abs(sa - sb) > 0.05) return sa - sb;
        return b.score - a.score;
      }).slice(0, 3);
      var banned = {}, bannedCount = 0, baseKept = {}, culpritsByBase = [];
      bases.forEach(function (rec) {
        var culprits = findSpurCulprits(rec);
        culprits.forEach(function (c) {
          if (!banned[c.anchor.id]) { banned[c.anchor.id] = true; bannedCount++; }
        });
        culpritsByBase.push({ rec: rec, culprits: culprits });
      });
      bases.forEach(function (rec) {
        ((rec.cand && rec.cand.path) || []).forEach(function (a) { if (!banned[a.id]) baseKept[a.id] = true; });
      });
      // 1) potatura e sostituzione degli appoggi colpevoli nei percorsi base;
      //    il percorso di fallback (rientro minore) ha la priorità assoluta.
      culpritsByBase.forEach(function (cb, cbi) {
        var rec = cb.rec, bpath = (rec.cand && rec.cand.path) || [];
        var baseTier = (culpritsByBase.length - cbi) * 250;
        if (!cb.culprits.length) return;
        if (bpath.length > pl.minAnchors) {
          var np = bpath.filter(function (a) { return !banned[a.id]; });
          if (np.length >= pl.minAnchors && np.length < bpath.length) {
            var prune = makeSynthCand(np, rec.cand.ccw, 'prune', 100 + baseTier);
            if (prune) addRecovery(recoveryTargeted, prune);
          }
        }
        var used = {};
        bpath.forEach(function (a) { used[a.id] = true; });
        var badPos = [];
        for (var bi = 0; bi < bpath.length; bi++) if (banned[bpath[bi].id]) badPos.push(bi);
        if (!badPos.length) return;
        function pushSwap(pos, xa, bonus) {
          var np2 = bpath.slice(); np2[pos] = xa;
          for (var kk = 0; kk < np2.length; kk++) if (banned[np2[kk].id]) return;
          var sc = makeSynthCand(np2, rec.cand.ccw, 'swap', bonus);
          if (sc) addRecovery(recoveryTargeted, sc);
        }
        if (badPos.length === 1) {
          var off1 = bpath[badPos[0]];
          for (var xi = 0; xi < anchors.length; xi++) {
            var xa1 = anchors[xi];
            if (used[xa1.id] || banned[xa1.id]) continue;
            var sd1 = Math.abs(xa1.sector - off1.sector); if (sd1 > 8) sd1 = 16 - sd1;
            var rd1 = Math.abs(xa1.ring - off1.ring);
            var bonus1 = sd1 === 0 ? 50 : (sd1 <= 1 ? 40 : (sd1 <= 2 ? 25 : 0));
            if (rd1 === 0) bonus1 += 5;
            pushSwap(badPos[0], xa1, bonus1 + baseTier);
          }
        } else {
          // due appoggi colpevoli: sostituzione con appoggi liberi di settori vicini
          var offA = bpath[badPos[0]], offB = bpath[badPos[1]];
          var freeSwap = anchors.filter(function (a) { return !used[a.id] && !banned[a.id]; });
          freeSwap.forEach(function (xaA) {
            var sdA = Math.abs(xaA.sector - offA.sector); if (sdA > 8) sdA = 16 - sdA;
            if (sdA > 2) return;
            freeSwap.forEach(function (xaB) {
              if (xaB.id === xaA.id) return;
              var sdB = Math.abs(xaB.sector - offB.sector); if (sdB > 8) sdB = 16 - sdB;
              if (sdB > 2) return;
              var np3 = bpath.slice(); np3[badPos[0]] = xaA; np3[badPos[1]] = xaB;
              for (var kk2 = 0; kk2 < np3.length; kk2++) if (banned[np3[kk2].id]) return;
              var sc3 = makeSynthCand(np3, rec.cand.ccw, 'swap2', 30 + baseTier);
              if (sc3) addRecovery(recoveryTargeted, sc3);
            });
          });
        }
      });
      // 2) candidati già scremati ma non ancora valutati, senza appoggi colpevoli
      var generalCands = [];
      for (var ck = 0; ck < cands.length; ck++) {
        var c = cands[ck];
        var bad = false;
        for (var ci = 0; ci < c.path.length; ci++) if (banned[c.path[ci].id]) { bad = true; break; }
        if (bad) continue;
        var shared = 0;
        for (var cj = 0; cj < c.path.length; cj++) if (baseKept[c.path[cj].id]) shared++;
        if (bannedCount > 0 && shared === 0) continue;
        generalCands.push({ key: recoveryKey(c.path), cand: c, priority: c.h + shared * 18 });
      }
      generalCands.sort(function (a, b) { return b.priority - a.priority; });
      for (var gm = 0; gm < generalCands.length && gm < 120; gm++) addRecovery(recoveryGeneral, generalCands[gm]);
      // 3) nuove coppie di appoggi (anche più corte) senza appoggi colpevoli
      var freeAnchors = anchors.filter(function (a) { return !banned[a.id]; });
      for (var p1 = 0; p1 < freeAnchors.length; p1++) {
        for (var p2 = 0; p2 < freeAnchors.length; p2++) {
          if (p1 === p2) continue;
          var a1 = freeAnchors[p1], a2 = freeAnchors[p2];
          var rev = a2.sector < a1.sector;
          var pairBonus = (baseKept[a1.id] ? 22 : 0) + (baseKept[a2.id] ? 22 : 0);
          var pairCand = makeSynthCand([a1, a2], rev, 'pair', pairBonus);
          if (pairCand) addRecovery(recoveryGeneral, pairCand);
        }
      }
      recoveryTargeted.sort(function (a, b) { return b.priority - a.priority; });
      recoveryGeneral.sort(function (a, b) { return b.priority - a.priority; });
    }
    function popRecovery() {
      for (var guard = 0; guard < 16; guard++) {
        var tDone = recTIdx >= recoveryTargeted.length, gDone = recGIdx >= recoveryGeneral.length;
        if (tDone && gDone) return null;
        var useT = !tDone && (gDone || (recTurn % 2 === 0));
        recTurn++;
        var it = useT ? recoveryTargeted[recTIdx++] : recoveryGeneral[recGIdx++];
        if (!it) continue;
        if (recoveryPopped[it.key]) continue;
        recoveryPopped[it.key] = true;
        if (triedKeys[keyOfPath(it.cand.path, it.cand.ccw)]) continue;
        return it.cand;
      }
      return null;
    }
    /* v1.27.0 – «soccorso pulito»: se con Pulizia manici attiva non esiste un
       anello senza andate e ritorno entro il ±15%, si provano candidati semplici
       (coppie di appoggi in settori diversi e varianti delle estremità dei
       migliori candidati non puliti) nella fascia allargata 60–125%. */
    var rescueBuilt = false, rescueQueue = [], rescueSeen = {}, rescueIdx = 0;
    var rescueOsrmMin = Math.max(pl.minDistanceKm, L * (cleanMinF - 0.08));
    var rescueOsrmMax = Math.min(pl.maxDistanceKm, L * (cleanMaxF + 0.10));
    function rescueHeuristic(list, total, time, ccw) {
      if (!isFinite(total) || total < rescueOsrmMin || total > rescueOsrmMax) return null;
      var zc = popcount(maskOfPath(list));
      var h = 0, ringSet = {};
      for (var ii = 0; ii < list.length; ii++) {
        h += synthAnchorWeight(list[ii]);
        ringSet[list[ii].ring] = true;
      }
      // v1.28.0 – nel soccorso pulito la copertura delle zone è solo un tie-break:
      // prima vengono vicinanza alla distanza e forma ad ampia separazione angolare
      if (zones.length > 0) h += zc * 4;
      h += (Object.keys(ringSet).length - 1) * 3;
      h -= Math.abs(total - L) * 1.6;
      h -= list.length * 0.25;
      if (list.length >= 2) {
        var sep = angleBetweenBearings(G.bearingDeg(ref, list[0]), G.bearingDeg(ref, list[list.length - 1]));
        if (sep < 45) h -= (45 - sep) * 0.8;
        else h += Math.min(sep, 180) * 0.25;
      }
      if (ccw) h -= 0.3;
      return { h: h, zc: zc, total: total, slowness: total > 0 ? time / total : 0 };
    }
    function makeRescueCand(list, ccw, tag, bonus) {
      if (!list || list.length < pl.minAnchors || list.length > pl.maxAnchors) return null;
      var total = 0, time = 0, prev = -1;
      for (var si = 0; si < list.length; si++) {
        var aa = list[si];
        total += mD[prev + 1][aa.id + 1];
        if (mT) time += mT[prev + 1][aa.id + 1];
        prev = aa.id;
      }
      total += mD[prev + 1][0];
      if (mT) time += mT[prev + 1][0];
      var hv = rescueHeuristic(list, total, time, ccw);
      if (!hv) return null;
      var pr = hv.h + (bonus || 0);
      return {
        key: 'CS:' + keyOfPath(list, ccw), priority: pr,
        cand: { h: pr, ccw: !!ccw, zc: hv.zc, totalOSRM: total, slowness: hv.slowness, path: list, repaired: true, recoveryTag: tag || 'rescue', cleanRescue: true }
      };
    }
    function addRescue(item) {
      if (!item) return;
      if (rescueSeen[item.key]) return;
      if (triedKeys[keyOfPath(item.cand.path, item.cand.ccw)]) return;
      rescueSeen[item.key] = true;
      rescueQueue.push(item);
    }
    function buildCleanRescueQueue() {
      rescueBuilt = true;
      // 1) coppie di appoggi in settori diversi (anelli semplici, senza rientri)
      for (var pi1 = 0; pi1 < anchors.length; pi1++) {
        for (var pi2 = 0; pi2 < anchors.length; pi2++) {
          if (pi1 === pi2) continue;
          var ra1 = anchors[pi1], ra2 = anchors[pi2];
          addRescue(makeRescueCand([ra1, ra2], false, 'rescue', 20));
          addRescue(makeRescueCand([ra2, ra1], true, 'rescue', 20));
        }
      }
      // 1b) terne (3 appoggi) seminate dalle migliori coppie, per anelli più ricchi
      //     senza rientri (v1.28.0)
      var seedPairs = rescueQueue.slice().sort(function (a, b) { return b.priority - a.priority; }).slice(0, 40);
      var tripleItems = [];
      seedPairs.forEach(function (item) {
        var pth = item.cand && item.cand.path;
        if (!pth || pth.length !== 2) return;
        var used = {}; used[pth[0].id] = true; used[pth[1].id] = true;
        for (var ti = 0; ti < anchors.length; ti++) {
          var tc = anchors[ti];
          if (used[tc.id]) continue;
          if (tc.sector === pth[0].sector || tc.sector === pth[1].sector) continue;
          var tr = makeRescueCand([pth[0], pth[1], tc], item.cand.ccw, 'rescue-triple', 5);
          if (tr) tripleItems.push(tr);
        }
      });
      tripleItems.sort(function (a, b) { return b.priority - a.priority; });
      for (var tix = 0; tix < tripleItems.length && tix < 300; tix++) addRescue(tripleItems[tix]);
      // 2) varianti delle estremità dei migliori candidati validi non puliti
      //    (accesso da un lato diverso, anche più corto o più lungo del ±15%)
      var rescueBases = valid.slice().sort(rankFallback).slice(0, 4);
      rescueBases.forEach(function (rec) {
        var bpath = (rec.cand && rec.cand.path) || [];
        if (bpath.length < pl.minAnchors) return;
        var used = {};
        bpath.forEach(function (a) { used[a.id] = true; });
        function pushEnd(list) {
          if (!list || list.length < pl.minAnchors || list.length > pl.maxAnchors) return;
          addRescue(makeRescueCand(list, rec.cand.ccw, 'rescue-end', 80));
        }
        if (bpath.length > pl.minAnchors) {
          pushEnd(bpath.slice(1));
          pushEnd(bpath.slice(0, bpath.length - 1));
        }
        for (var rk = 0; rk < anchors.length; rk++) {
          var fa = anchors[rk];
          if (used[fa.id]) continue;
          var npFirst = bpath.slice(); npFirst[0] = fa; pushEnd(npFirst);
          var npLast = bpath.slice(); npLast[npLast.length - 1] = fa; pushEnd(npLast);
        }
      });
      rescueQueue.sort(function (a, b) { return b.priority - a.priority; });
    }
    function popCleanRescue() {
      while (rescueIdx < rescueQueue.length) {
        var item = rescueQueue[rescueIdx++];
        if (triedKeys[keyOfPath(item.cand.path, item.cand.ccw)]) continue;
        return item.cand;
      }
      return null;
    }
    function hasCleanRelaxed() {
      for (var cr = 0; cr < relaxedValid.length; cr++) {
        if (acceptableGeometry(relaxedValid[cr], 'loop', cleanLimit)) return true;
      }
      return false;
    }
    function validQuality() {
      var bestS = 0, clean = false;
      for (var qv = 0; qv < valid.length; qv++) {
        if (valid[qv].score > bestS) bestS = valid[qv].score;
        if (acceptableGeometry(valid[qv], 'loop', cleanLimit)) clean = true;
      }
      return { best: bestS, clean: clean };
    }
    var mainLimit = quick ? Math.min(pl.evaluateMax, 8) : pl.evaluateMax;
    var retraceBudget = Math.max(0, cleanSpurs ? (pl.retraceStrictExtraMax || pl.retraceExtraMax || 0) : (pl.retraceExtraMax || 0));
    if (quick) retraceBudget = Math.min(retraceBudget, 2);
    var baseLimit = mainLimit + retraceBudget;
    var recoveryLimit = (!quick && cleanSpurs) ? Math.max(0, pl.retraceRecoveryMax || 0) : 0;
    var rescueLimit = cleanSpurs ? Math.max(0, pl.cleanRescueMax || 0) : 0;
    if (quick) rescueLimit = cleanSpurs ? Math.min(rescueLimit, 6) : 0;
    var retraceQueueMax = Math.max(24, retraceBudget * 6);
    var engine = ENGINE_BROUTER;
    var engineSwitched = false;
    var resumeDelays = brouterResumeDelays();
    var resumeCount = 0;
    var allowedScales = allowedScalesFor(profile, input);
    var selectedLoopRec = null, selectedLoopScaleCheck = null;
    var loopScaleRejects = [];
    var sawCleanLoop = false;
    var bestSpurLoop = null;
    function rankFallback(a, b) {
      var ra = loopRetrace(a.geometry), rb = loopRetrace(b.geometry);
      if (Math.abs(ra - rb) > 0.05) return ra - rb;
      var sa = loopStem(a.geometry), sb = loopStem(b.geometry);
      if (Math.abs(sa - sb) > 0.05) return sa - sb;
      return b.score - a.score;
    }
    function internalRetrKm(g) {
      var sum = 0, groups = (g && g.retraceGroups) || [];
      for (var k = 0; k < groups.length; k++) {
        if (groups[k] && groups[k].kind === 'internal' && groups[k].lengthKm > 0) sum += groups[k].lengthKm;
      }
      return sum;
    }
    function isPriorityClean(v) {
      if (!v || !v.geometry) return false;
      return acceptableGeometry(v, 'loop', cleanLimit) || v.cleanByTrim === true;
    }
    // v1.28.0 – taglia i manici interni di un candidato, anche in più passate (max 2)
    // e anche fuori dal ±15% pur restando nella fascia allargata 50–150%.
    function trimInternalCandidate(baseRec) {
      var cur = baseRec, any = false, totalRemoved = 0, totalGroups = 0;
      for (var iter = 0; iter < 2; iter++) {
        var groups = ((cur.geometry && cur.geometry.retraceGroups) || [])
          .filter(function (gg) { return gg.kind === 'internal' && (gg.returnEndKm - gg.startKm) > 0.02; })
          .sort(function (a, b) { return b.lengthKm - a.lengthKm; });
        if (!groups.length) break;
        var oldKm = cur.res.lengthKm;
        var cutsUsed = [], removedEst = 0;
        for (var gi = 0; gi < groups.length; gi++) {
          var gg = groups[gi];
          var spanKm = gg.returnEndKm - gg.startKm + 0.12;
          if (oldKm - (removedEst + spanKm) < rescueMin - 0.002) continue;
          cutsUsed.push(gg);
          removedEst += spanKm;
        }
        if (!cutsUsed.length) break;
        var tr = trimLoopRecord(cur, cutsUsed, zones, ctx);
        if (!tr) break;
        totalRemoved += oldKm - tr.km;
        totalGroups += cutsUsed.length;
        tr.trimRemovedKm = totalRemoved;
        tr.trimmedGroups = totalGroups;
        cur = tr;
        any = true;
      }
      return any ? cur : null;
    }
    var maxEngineTries = 2 + resumeDelays.length;
    // v1.32.0 – budget complessivo di ricerca: evita attese interminabili se BRouter
    // non risponde e il motore di riserva deve valutare molti candidati.
    var searchBudgetMs;
    if (quick) {
      searchBudgetMs = (typeof pl.quickSearchBudgetMs === 'number' && pl.quickSearchBudgetMs > 0) ? pl.quickSearchBudgetMs : 45000;
    } else {
      var budgetBase = (typeof pl.searchBudgetMs === 'number' && pl.searchBudgetMs > 0) ? pl.searchBudgetMs : 120000;
      var budgetMax = (typeof pl.searchBudgetMaxMs === 'number' && pl.searchBudgetMaxMs > 0) ? Math.max(budgetBase, pl.searchBudgetMaxMs) : Math.max(budgetBase, 240000);
      searchBudgetMs = L <= 100 ? budgetBase : Math.round(budgetBase + (budgetMax - budgetBase) * Math.min(1, (L - 100) / 200));
    }
    var searchDeadline = Date.now() + searchBudgetMs;
    function timeUp() { return Date.now() >= searchDeadline; }
    var firstScaleRejectAt = -1;
    function scaleRejectExtra() {
      return (typeof pl.scaleRejectExtraMax === 'number') ? Math.max(0, pl.scaleRejectExtraMax) : 6;
    }
    // Limite effettivo di valutazioni: senza soccorso pulito (o dopo una reiezione S)
    // non si deve restare in attesa di candidati che non verranno mai prodotti.
    function currentMaxEvals() {
      var total = baseLimit + recoveryLimit + ((cleanSpurs && !sawCleanLoop) ? rescueLimit : 0);
      if (firstScaleRejectAt >= 0) total = Math.min(total, firstScaleRejectAt + scaleRejectExtra());
      return total;
    }

    for (var engineTry = 0; engineTry < maxEngineTries; engineTry++) {
      // v1.19.0 – ogni tentativo riparte da zero con un solo motore per tutta la generazione
      // v1.21.0 – engineTry può essere una ripresa BRouter (dalla cache) o il passaggio al fallback
      evaluated = []; valid = []; relaxedValid = [];
      legalRejects = []; routedLegalCount = 0;
      repairQueue = []; triedKeys = {};
      mainCursor = 0; consecutiveErrors = 0; lastErr = null; evalCount = 0;
      firstScaleRejectAt = -1;
      recoveryBuilt = false; recoveryTargeted = []; recoveryGeneral = []; recoverySeen = {}; recoveryPopped = {};
      recTIdx = 0; recGIdx = 0; recTurn = 0;
      rescueBuilt = false; rescueQueue = []; rescueSeen = {}; rescueIdx = 0;
      sawCleanLoop = false;
      var retraceQueue = [], queuedRetrace = {}, queuedRetraceCount = 0;
      var trimAttempted = [];
      var switchToFallback = false;
      var switchErr = null;
      loopScaleRejects = [];
      selectedLoopRec = null; selectedLoopScaleCheck = null;

      evaluationOuter:
      for (;;) {
      var evalAtIterationStart = evalCount;
      while (evalCount < currentMaxEvals()) {
      // v1.32.0 – cede il turno al browser (paint/input) e controlla annullamento e budget
      await sleep(0);
      if (cancelled()) throw cancelledError();
      if (timeUp()) break;
      if (quick && valid.length && validQuality().clean) break; // v1.29.0 – ricerca rapida: basta il primo pulito
      if (evalCount >= pl.evaluateBatch && valid.length >= pl.evaluateMinValid) {
        var qNow = validQuality();
        if (qNow.best >= 55 && qNow.clean) break; // altrimenti continua a cercare un anello migliore
      }
      if (evalCount >= pl.evaluateEarlyBatch && valid.length >= pl.evaluateEarlyValid) {
        var qEarly = validQuality();
        if (qEarly.best >= pl.evaluateEarlyScore && qEarly.clean) break;
      }
      if (evalCount >= baseLimit && validQuality().clean) break; // pulito trovato in rigenerazione: basta
      var cand = null;
      var qState = null;
      function hasClean() {
        if (!qState) qState = validQuality();
        return qState.clean;
      }
      function popRetraceCandidate() {
        // Priorità ai candidati con rientro minore: le riparazioni più promettenti
        // vengono valutate per prime, anche se messe in coda dopo altre.
        var bestQi = -1, bestPri = Infinity;
        for (var qi = 0; qi < retraceQueue.length; qi++) {
          var qItem = retraceQueue[qi];
          if (triedKeys[keyOfPath(qItem.cand.path, qItem.cand.ccw)]) continue;
          if (qItem.priority < bestPri) { bestPri = qItem.priority; bestQi = qi; }
        }
        if (bestQi < 0) return null;
        return retraceQueue.splice(bestQi, 1)[0].cand;
      }
      if (evalCount < baseLimit) {
        if (evalCount < mainLimit) {
          if (evalCount < pl.evaluateBatch) {
            while (mainCursor < mainQueue.length) {
              var mq = mainQueue[mainCursor++];
              if (!triedKeys[keyOfPath(mq.path, mq.ccw)]) { cand = mq; break; }
            }
          }
          // v1.16.0 – finché non c'è un anello pulito, le riparazioni dei manici
          // vengono provate prima delle riparazioni di sola lunghezza.
          if (!cand && !hasClean()) cand = popRetraceCandidate();
          if (!cand) {
            while (repairQueue.length) {
              var rq = repairQueue.shift();
              if (!triedKeys[keyOfPath(rq.path, rq.ccw)]) { cand = rq; break; }
            }
          }
          if (!cand) {
            while (mainCursor < mainQueue.length) {
              var mq2 = mainQueue[mainCursor++];
              if (!triedKeys[keyOfPath(mq2.path, mq2.ccw)]) { cand = mq2; break; }
            }
          }
        }
        if (!cand && !hasClean()) cand = popRetraceCandidate();
      }
      // v1.17.0 – se non c'è ancora un anello pulito, rigenera candidati escludendo
      // gli appoggi che causano i manici (potatura, sostituzioni, coppie, coda residua).
      if (!cand && !hasClean() && recoveryLimit > 0 && evalCount < baseLimit + recoveryLimit) {
        if (!recoveryBuilt) buildRecoveryQueue();
        cand = popRecovery();
      }
      if (!cand && cleanSpurs && rescueLimit > 0 && evalCount < baseLimit + recoveryLimit + rescueLimit && !hasClean() && !hasCleanRelaxed() && !sawCleanLoop) {
        if (!rescueBuilt) buildCleanRescueQueue();
        cand = popCleanRescue();
      }
      if (!cand) break;
      triedKeys[keyOfPath(cand.path, cand.ccw)] = true;
      notify(onProgress, 38 + 34 * Math.min(1, evalCount / Math.max(1, currentMaxEvals())), cand.cleanRescue ? T('prog.cleanRescue') : T('prog.eval', { n: evalCount + 1 }));
      var pts = [{ lat: ref.lat, lon: ref.lon }].concat(cand.path.map(function (a) { return { lat: a.lat, lon: a.lon }; }));
      pts.push({ lat: ref.lat, lon: ref.lon });
      var res;
      try {
        res = await routeWithEngine(engine, pts, profile.brouterProfile);
        consecutiveErrors = 0;
      } catch (e) {
        var action = engineErrorAction(engine, e);
        if (action === 'fallback') { switchToFallback = true; switchErr = e; break; }
        if (action === 'skip') {
          lastErr = e; evalCount++;
          evaluated.push({ cand: cand, res: null, km: NaN, valid: false, anchorDesc: anchorDescOf(cand), error: 'brouter-400' });
          continue;
        }
        lastErr = e; consecutiveErrors++; evalCount++;
        if (consecutiveErrors >= 4) throw e;
        continue;
      }
      evalCount++;
      // v1.34.0 – scarta subito i percorsi con autostrade, tangenziali/extraurbane principali o strade vietate
      var legalRes = checkBikeLegalRes(res);
      if (!legalRes.ok) {
        legalRejects.push(legalRes.violations);
        evaluated.push({ cand: cand, res: res, km: res.lengthKm, valid: false, anchorDesc: anchorDescOf(cand), error: 'bike-illegal', legalViolations: legalRes.violations });
        continue;
      }
      routedLegalCount++;
      var isValid = res.lengthKm >= minLen - 0.002 && res.lengthKm <= maxLen + 0.002;
      // v1.27.0 – fascia allargata per un anello pulito (solo con Pulizia manici attiva)
      var relaxedOk = cleanSpurs && !isValid && res.lengthKm >= rescueMin - 0.002 && res.lengthKm <= rescueMax + 0.002;
      var rec = {
        cand: cand, res: res, km: res.lengthKm, valid: isValid, relaxed: relaxedOk,
        anchorDesc: anchorDescOf(cand)
      };
      if (isValid || relaxedOk) {
        var pts10 = G.resamplePath(res.points, 10);
        if (pts10.length > 1) { pts10[pts10.length - 1].lat = pts10[0].lat; pts10[pts10.length - 1].lon = pts10[0].lon; }
        var zs = G.zoneStats(pts10, zones, 10);
        var geo = G.analyzeGeometry(pts10, { simplifyStepM: pl.geometrySimplifyStepM });
        rec.points10m = pts10;
        rec.zoneStats = zs;
        rec.geometry = geo;
        var sc = scoreCandidate(rec, ctx);
        rec.score = sc.score;
        rec.breakdown = sc.breakdown;
        if (acceptableGeometry(rec, 'loop', cleanLimit)) sawCleanLoop = true;
        if (isValid) {
          valid.push(rec);
          // Anello valido ma con andata/ritorno: mette in coda varianti mirate,
          // ordinate per rientro del candidato di partenza (budget extra dedicato).
          if (evalCount < baseLimit && !acceptableGeometry(rec, 'loop', cleanLimit)) {
            var rvars = makeRetraceRepairs(cand, rec, cleanSpurs ? 8 : 4);
            var basePri = loopRetrace(rec.geometry);
            for (var ri = 0; ri < rvars.length && queuedRetraceCount < retraceQueueMax; ri++) {
              var rkey = keyOfPath(rvars[ri].path, rvars[ri].ccw);
              if (!triedKeys[rkey] && !queuedRetrace[rkey]) {
                queuedRetrace[rkey] = true;
                retraceQueue.push({ cand: rvars[ri], priority: basePri + ri * 0.004 });
                queuedRetraceCount++;
              }
            }
          }
        } else {
          relaxedValid.push(rec);
        }
      } else if (valid.length < pl.evaluateMinValid + 1) {
        var rep = makeRepair(cand, res.lengthKm);
        if (rep && !triedKeys[keyOfPath(rep.path, rep.ccw)]) repairQueue.push(rep);
      }
      evaluated.push(rec);
      }

      if (switchToFallback && engine === ENGINE_BROUTER) break evaluationOuter;
      if (!valid.length) break evaluationOuter;
      if (cancelled()) throw cancelledError();

      // v1.25.0 – scelta del migliore + verifica del limite S; se il candidato
      // supera i livelli ammessi viene scartato e si passa al successivo
      // (se i candidati già valutati finiscono, si riprende la valutazione).
      while (valid.length || relaxedValid.length) {
        // Clean-first: il miglior anello senza rientro; solo se non esiste, quello
        // con rientro totale minimo (a parità, stem minore e punteggio migliore).
        // v1.27.0 – con Pulizia manici attiva, prima di accettare un anello con
        // manici si considerano anche gli anelli puliti fuori dal ±15%.
        // v1.28.0 – fascia 50–150%, taglio manici interni su più candidati e in
        // più passate, accettato anche se restano criteri di forma oltre soglia;
        // con Pulizia attiva non si accetta mai un anello con manici: se non c'è
        // nulla di pulito si solleva un errore dedicato.
        valid.sort(function (a, b) { return b.score - a.score; });
        var cleanLoop = valid.filter(isPriorityClean);
        if (!cleanLoop.length && cleanSpurs && valid.length) {
          // v1.17.0/v1.28.0 – nessun anello pulito: taglia i manici interni alla
          // giunzione sui 3 candidati con rientro minore (fino a 2 passate), poi
          // ricalcola lunghezza, dislivello, fondo, zone, waypoint, geometria, GPX/KML.
          var trimBases = valid.slice().sort(rankFallback).slice(0, 3);
          for (var tbi = 0; tbi < trimBases.length; tbi++) {
            var baseBest = trimBases[tbi];
            if (trimAttempted.indexOf(baseBest) >= 0) continue;
            trimAttempted.push(baseBest);
            var trimmedRec = trimInternalCandidate(baseBest);
            if (!trimmedRec || trimmedRec.km < rescueMin - 0.002 || trimmedRec.km > rescueMax + 0.002) continue;
            var oldRetr = loopRetrace(baseBest.geometry), newRetr = loopRetrace(trimmedRec.geometry);
            var newStem = loopStem(trimmedRec.geometry);
            var newInternal = internalRetrKm(trimmedRec.geometry);
            var trimmedCleanStrict = acceptableGeometry(trimmedRec, 'loop', cleanLimit);
            var spursGone = newRetr <= cleanLimit + 1e-9 && newStem <= cleanLimit + 1e-9;
            var internalGone = newInternal <= cleanLimit + 1e-9 && newRetr < oldRetr - 0.02;
            var trimmedHard = trimmedRec.km >= minLen - 0.002 && trimmedRec.km <= maxLen + 0.002;
            if (!trimmedHard && !(spursGone || internalGone)) continue;
            if (trimmedHard && !(newRetr < oldRetr - 0.02 || spursGone || trimmedCleanStrict)) continue;
            if (spursGone) trimmedRec.cleanByTrim = true;
            else if (internalGone) trimmedRec.internalCleaned = true;
            if (spursGone || trimmedCleanStrict) sawCleanLoop = true;
            if (trimmedHard) {
              valid.push(trimmedRec);
            } else {
              trimmedRec.relaxed = true;
              trimmedRec.cleanPriority = true;
              relaxedValid.push(trimmedRec);
            }
          }
          valid.sort(function (a, b) { return b.score - a.score; });
          cleanLoop = valid.filter(isPriorityClean);
        }
        var cleanRelaxed = cleanSpurs ? relaxedValid.filter(function (v) { return isPriorityClean(v) || v.internalCleaned === true; }) : [];
        cleanRelaxed.sort(function (a, b) {
          var da = Math.abs(a.km - L), db = Math.abs(b.km - L);
          if (Math.abs(da - db) > 0.05) return da - db;
          return b.score - a.score;
        });
        var bestTry = null;
        if (cleanLoop.length) bestTry = cleanLoop[0];
        else if (cleanRelaxed.length) { bestTry = cleanRelaxed[0]; bestTry.cleanPriority = true; }
        else if (!cleanSpurs && valid.length) bestTry = valid.slice().sort(rankFallback)[0];
        if (!bestTry) {
          // Se ci sono candidati scartati dal limite S e budget residuo, riprendi la valutazione.
          // v1.32.0 – non riprendere se il budget di tempo è esaurito o il limite effettivo è raggiunto.
          if (loopScaleRejects.length && !timeUp() && evalCount < currentMaxEvals()) break;
          if (cleanSpurs && valid.length) {
            var spurBest = valid.slice().sort(rankFallback)[0];
            var rkm = loopRetrace(spurBest.geometry), skm = loopStem(spurBest.geometry);
            if (!bestSpurLoop || rkm < bestSpurLoop.retracedKm) {
              bestSpurLoop = { retracedKm: rkm, stemKm: skm, km: spurBest.km, kind: (skm >= rkm * 0.6 ? 'stem' : 'internal') };
            }
          }
          break evaluationOuter;
        }
        var chkLoop = await checkScaleLimit(bestTry.res, engine, allowedScales);
        if (chkLoop.ok) {
          selectedLoopRec = bestTry;
          selectedLoopScaleCheck = chkLoop;
          break evaluationOuter;
        }
        addScaleReject(loopScaleRejects, bestTry, chkLoop, isPriorityClean(bestTry));
        if (firstScaleRejectAt < 0) firstScaleRejectAt = evalCount; // v1.32.0 – limita le valutazioni extra dopo una reiezione S
        valid = valid.filter(function (v) { return v !== bestTry; });
        relaxedValid = relaxedValid.filter(function (v) { return v !== bestTry; });
      }
      // v1.32.0 – uscita garantita: limite effettivo, budget di tempo o nessun nuovo
      // candidato valutato in questo giro (evita il ciclo infinito a 58 candidati).
      if (evalCount >= currentMaxEvals() || timeUp() || evalCount === evalAtIterationStart) break evaluationOuter;
      } // fine evaluationOuter

      if (switchToFallback && engine === ENGINE_BROUTER) {
        var resumeLoop = nextBrouterResume(switchErr, resumeCount, resumeDelays);
        if (resumeLoop) {
          resumeCount++;
          notify(onProgress, 38, resumeLoop.label);
          await sleep(resumeLoop.waitMs);
          P.BRouter.resetCooldown({ keepPace: true });
          continue;
        }
        engine = ENGINE_FALLBACK; engineSwitched = true;
        notify(onProgress, 38, T('prog.fallback'));
        continue;
      }
      break;
    }

    if (!selectedLoopRec) {
      if (loopScaleRejects.length) throw buildScaleLimitError(loopScaleRejects, allowedScales);
      if (legalRejects.length && routedLegalCount === 0) throw buildBikeLegalError(legalRejects);
      if (lastErr && evaluated.length === 0) throw lastErr;
      if (cleanSpurs && bestSpurLoop) throw buildNoCleanLoopError(bestSpurLoop, L, rescueMin, rescueMax);
      throw PlannerError(T('perr.noLoopValid', { L: fmtD(L, 0), tol: tolPct() }));
    }
    var best = selectedLoopRec;
    var bestScaleCheck = selectedLoopScaleCheck;

    // v1.22.0/v1.26.0 – difficoltà sentiero sul percorso finale:
    // MTB BRouter → già nei WayTags; MTB fallback → ensureFallbackMtbScale;
    // altri profili (o fallback non MTB) → way OSM + mtb:scale (cache condivisa col limite S).
    if (!quick) {
      if (profile.brouterProfile === 'mtb') {
        if (engine === ENGINE_FALLBACK) {
          notify(onProgress, 74, T('prog.mtbScale'));
          await ensureFallbackMtbScale(best.res, best.res.lengthKm, profile);
        }
      } else {
        notify(onProgress, 74, T('prog.mtbScale'));
        await ensureRouteScaleSegments(best.res, engine, best.res.lengthKm);
      }
      notify(onProgress, 76, T('prog.waypoints'));
    }
    var resBest = best.res;
    var km = resBest.lengthKm;
    var points10m = best.points10m;
    var dPlus = Math.round(resBest.filteredAscent);
    var durationMin = (resBest.durationS / 60) * (profile.durationFactor || 1);
    var stats = resBest.stats;
    var actualRatio = dPlus / km;
    var actualDiff = classifyDifficulty(actualRatio);
    var elesAll = resBest.points.map(function (p) { return p.ele; }).filter(function (v) { return typeof v === 'number' && isFinite(v); });
    var auxElev = G.elevationStats(points10m, 90);
    var geo = best.geometry;
    var direction = geo.orientation;

    var route = {
      rideType: 'loop',
      km: km, lengthM: resBest.lengthM, durationMin: durationMin,
      dPlus: dPlus, dPlusPerKm: actualRatio, auxGain: auxElev.gain,
      eleMin: elesAll.length ? Math.round(Math.min.apply(null, elesAll)) : null,
      eleMax: elesAll.length ? Math.round(Math.max.apply(null, elesAll)) : null,
      difficultyKey: actualDiff.key, difficultyLabel: actualDiff.label,
      requestedDifficultyKey: input.difficulty, requestedDifficultyLabel: band.label,
      orientation: direction, directionLabel: direction === 'CW' ? C.strings.directions.CW : C.strings.directions.CCW,
      score: best.score, breakdown: best.breakdown,
      rawPoints: resBest.points, points10m: points10m,
      surfaces: {
        pavedKm: stats.pavedKm, unpavedKm: stats.unpavedKm, otherKm: stats.otherKm,
        pavedPct: stats.pavedRatio * 100, unpavedPct: stats.unpavedRatio * 100, otherPct: stats.otherRatio * 100,
        detail: stats.surfaces,
        segments: Array.isArray(stats.surfaceSegments) ? stats.surfaceSegments : []
      },
      traffic: {
        busyKm: stats.busyRatio * km, busyPct: stats.busyRatio * 100,
        mediumKm: stats.mediumRatio * km, mediumPct: stats.mediumRatio * 100,
        quietPct: stats.quietRatio * 100, cyclewayPct: stats.cyclewayRatio * 100, cycleNetPct: stats.cycleNetRatio * 100,
        highways: stats.highways
      },
      zones: best.zoneStats, geometry: geo,
      anchors: best.cand.path.map(function (a) { return { sector: a.sector, ring: a.ring, lat: a.lat, lon: a.lon }; }),
      cleanup: best.trimmed ? { spurTrim: true, removedKm: +best.trimRemovedKm.toFixed(3), groups: best.trimmedGroups } : null,
      cleanPriority: (cleanSpurs && !(km >= minLen - 0.002 && km <= maxLen + 0.002)) ? {
        applied: true, requestedKm: L, actualKm: +km.toFixed(4),
        minKm: +rescueMin.toFixed(4), maxKm: +rescueMax.toFixed(4),
        pct: +(((km - L) / L) * 100).toFixed(2)
      } : null,
      techScale: computeTechScale(profile, engine, stats, km, allowedScales),
      scaleLimit: {
        allowed: allowedScales.slice(),
        verified: !!(bestScaleCheck && bestScaleCheck.verified),
        status: (bestScaleCheck && bestScaleCheck.status) || 'unverified'
      },
      engine: engine,
      fallbackUsed: engine === ENGINE_FALLBACK,
      engineSwitched: !!engineSwitched,
      brouterResumes: resumeCount,
      candidates: {
        screened: cands.length, evaluated: evalCount, valid: valid.length,
        engine: engine,
        queuePreview: mainQueue.slice(0, 40).map(function (c) {
          return { anchors: c.path.map(function (a) { return 's' + a.sector + (a.extra ? (a.hill ? 'H' : 'X') : ('ABCD'.charAt(a.ring) || 'Z')); }).join(' '), osrm: +c.totalOSRM.toFixed(1), h: +c.h.toFixed(1), zc: c.zc };
        }),
        details: evaluated.map(function (r) {
          var o = { anchors: r.anchorDesc, osrmKm: +r.cand.totalOSRM.toFixed(1), km: (typeof r.km === 'number' && isFinite(r.km)) ? +r.km.toFixed(1) : null, valid: r.valid, engine: engineOf(r.res, engine), direction: (r.geometry ? (r.geometry.orientation === 'CW' ? 'orario' : 'antiorario') : null) };
          if (r.error) o.error = r.error;
          if (r.legalViolations) o.legalViolations = r.legalViolations;
          if (r.relaxed) o.relaxed = true;
          if (r.cand && r.cand.cleanRescue) o.cleanRescue = true;
          if (r.scaleRejected) { o.scaleRejected = true; if (r.scaleViolation) o.scaleViolation = r.scaleViolation; }
          if (r.valid || r.relaxed) {
            o.score = +r.score.toFixed(1); o.dPlus = Math.round(r.res.filteredAscent);
            o.unpavedPct = Math.round(r.res.stats.unpavedRatio * 100); o.busyPct = Math.round(r.res.stats.busyRatio * 100);
            o.zones = r.zoneStats.map(function (z) { return z.name + ':' + Math.round(z.kmInside) + 'km'; }).join(' ');
            o.crossings = r.geometry.crossings; o.overlapKm = +r.geometry.overlapKm.toFixed(2); o.reverse = +r.geometry.reverseRatio.toFixed(3);
            o.retracedKm = +loopRetrace(r.geometry).toFixed(2); o.stemKm = +loopStem(r.geometry).toFixed(2); o.clean = acceptableGeometry(r, 'loop', cleanLimit);
            o.trafficEff = +((r.res.stats.busyRatio + 0.3 * r.res.stats.mediumRatio) * 100).toFixed(1);
            o.quiet = +((r.res.stats.cycleNetRatio * 0.7 + r.res.stats.quietRatio * 0.6) * 100).toFixed(0);
            o.durationMin = Math.round((r.res.durationS / 60) * (profile.durationFactor || 1));
          }
          return o;
        })
      }
    };

    if (!quick) {
      var wpRes = await buildWaypoints(route, ref, ref, zones, true, function (i, k) {
        notify(onProgress, 76 + 6 * (i / Math.max(1, k)), T('prog.waypointNames', { i: i, k: Math.max(0, k - 1) }));
      });
      route.waypoints = wpRes.waypoints;
    } else {
      route.waypoints = [];
    }

    if (!quick) notify(onProgress, 84, T('prog.final'));
    var first = route.points10m[0], last = route.points10m[route.points10m.length - 1];
    route.validations = {
      distanceWithinTolerance: route.km >= L * (1 - tol) - 0.002 && route.km <= L * (1 + tol) + 0.002,
      closedLoop: G.distanceM(first, last) <= 2,
      waypointsSpacingOk: route.waypoints.every(function (w, i, arr) {
        if (i === 0) return true;
        var gap = w.km - arr[i - 1].km;
        return gap >= pl.waypointMinGapKm - 0.05 && gap <= pl.waypointMaxGapKm + 0.05;
      }),
      warnings: []
    };

    var loopResult = { input: input, rideType: 'loop', ref: ref, dest: null, zones: zones, notices: notices.slice(), profile: profile, requestedBand: band, route: route };
    // v1.33.0 – la ricerca rapida conserva il risultato router per poterlo completare al volo
    if (quick) loopResult._quickRes = resBest;
    // v1.37.0 – dati base per il taglio manuale dei manici (statistiche complete e avvisi di luogo)
    loopResult._editRes = resBest;
    loopResult._baseNotices = notices.slice();
    buildResultNotices(loopResult, input, band);
    return loopResult;
  }

  /* v1.33.0 – completa un risultato di ricerca rapida (distanza compatibile) senza
     rifare routing né ricerca: dati S per la fascia (dalla cache di checkScaleLimit),
     nomi dei passaggi, validazioni finali. Riusa il risultato già calcolato. */
  async function finalizeQuickLoopResult(loopResult, onProgress, opts) {
    if (!loopResult || !loopResult.route) return loopResult;
    var route = loopResult.route;
    var resBest = loopResult._quickRes;
    if (!resBest) return loopResult; // già completato o risultato non quick
    opts = opts || {};
    var cancelCheck = (typeof opts.isCancelled === 'function') ? opts.isCancelled : null;
    function cancelled() { return !!(cancelCheck && cancelCheck()); }
    function cancelledError() { var ec = new Error('Generazione annullata'); ec.cancelled = true; return ec; }
    if (cancelled()) throw cancelledError();
    var input = loopResult.input || {};
    var profile = loopResult.profile || C.profiles[input.bikeType];
    if (!profile) throw PlannerError(T('perr.bike'));
    var engine = route.engine || ENGINE_BROUTER;
    var pl = C.planner;
    var km = route.km;
    var stats = resBest.stats || {};
    var L = Number(input.distanceKm);
    var tol = pl.tolerance;
    if (profile.brouterProfile === 'mtb') {
      if (engine === ENGINE_FALLBACK) {
        notify(onProgress, 74, T('prog.mtbScale'));
        await ensureFallbackMtbScale(resBest, km, profile);
      }
    } else {
      notify(onProgress, 74, T('prog.mtbScale'));
      await ensureRouteScaleSegments(resBest, engine, km);
    }
    if (cancelled()) throw cancelledError();
    route.techScale = computeTechScale(profile, engine, stats, km, allowedScalesFor(profile, input));
    notify(onProgress, 76, T('prog.waypoints'));
    var wpRes = await buildWaypoints(route, loopResult.ref, loopResult.ref, loopResult.zones || [], true, function (i, k) {
      notify(onProgress, 76 + 6 * (i / Math.max(1, k)), T('prog.waypointNames', { i: i, k: Math.max(0, k - 1) }));
    });
    if (cancelled()) throw cancelledError();
    route.waypoints = wpRes.waypoints;
    notify(onProgress, 84, T('prog.final'));
    var first = route.points10m[0], last = route.points10m[route.points10m.length - 1];
    route.validations = {
      distanceWithinTolerance: route.km >= L * (1 - tol) - 0.002 && route.km <= L * (1 + tol) + 0.002,
      closedLoop: G.distanceM(first, last) <= 2,
      waypointsSpacingOk: route.waypoints.every(function (w, i, arr) {
        if (i === 0) return true;
        var gap = w.km - arr[i - 1].km;
        return gap >= pl.waypointMinGapKm - 0.05 && gap <= pl.waypointMaxGapKm + 0.05;
      }),
      warnings: []
    };
    delete loopResult._quickRes;
    loopResult._quickCompleted = true;
    return loopResult;
  }

  /* ============================================================
     SOLO ANDATA (A→B)
     ============================================================ */

  function buildPointFrame(start, dest) {
    var lat0 = (start.lat + dest.lat) / 2;
    var kx = 111.32 * Math.cos(G.toRad(lat0));
    var ky = 111.32;
    var ax = start.lon * kx, ay = start.lat * ky;
    var bx = dest.lon * kx, by = dest.lat * ky;
    var dx = bx - ax, dy = by - ay;
    var dKm = Math.sqrt(dx * dx + dy * dy);
    var ux = dKm > 0 ? dx / dKm : 1, uy = dKm > 0 ? dy / dKm : 0;
    // versore perpendicolare (sinistra)
    var lx = -uy, ly = ux;
    function toLatLon(x, y) { return { lat: y / ky, lon: x / kx }; }
    function project(lat, lon) {
      var x = lon * kx - ax, y = lat * ky - ay;
      var u = x * ux + y * uy;       // km lungo la direttrice
      var v = x * lx + y * ly;       // km laterali (positivo = sinistra)
      return { u: u, v: v, p: dKm > 0 ? u / dKm : 0 };
    }
    function pointAt(p, lateralKm) {
      var x = ax + ux * (p * dKm) + lx * lateralKm;
      var y = ay + uy * (p * dKm) + ly * lateralKm;
      return toLatLon(x, y);
    }
    return { dKm: dKm, project: project, pointAt: pointAt };
  }

  /* Appoggi a corridoio + punti collinari per il solo andata */
  function buildPointAnchorSet(start, dest, zones, L) {
    var pl = C.planner;
    var frame = buildPointFrame(start, dest);
    var anchors = [];
    var stations = pl.pointStations;
    var lateralFactors = pl.pointLateralFactors;
    var maxStraightVia = L * 1.09;

    function straightVia(p) {
      return (G.distanceM(start, p) + G.distanceM(p, dest)) / 1000;
    }

    for (var si = 0; si < stations.length; si++) {
      var t = stations[si];
      for (var fi = 0; fi < lateralFactors.length; fi++) {
        for (var side = -1; side <= 1; side += 2) {
          var latKm = side * lateralFactors[fi] * L;
          var pt = frame.pointAt(t, latKm);
          if (straightVia(pt) > maxStraightVia) continue;
          var pr = frame.project(pt.lat, pt.lon);
          anchors.push({
            id: anchors.length, station: si, progress: pr.p, lateralKm: latKm, side: side,
            lat: pt.lat, lon: pt.lon, zones: zoneHits(pt.lat, pt.lon, zones), ele: null, kind: 'corridor'
          });
        }
      }
    }

    // griglia dentro le zone per appoggi collinari
    var grid = [];
    for (var zj = 0; zj < zones.length; zj++) {
      var zn = zones[zj];
      if (!zn.bbox) continue;
      var cells = pl.zoneGridCells;
      var w = zn.bbox[0], n = zn.bbox[1], e = zn.bbox[2], so = zn.bbox[3];
      var stepLon = (e - w) / cells, stepLat = (n - so) / cells;
      for (var ix = 0; ix < cells; ix++) {
        for (var iy = 0; iy < cells; iy++) {
          var glat = so + (iy + 0.5) * stepLat, glon = w + (ix + 0.5) * stepLon;
          var prj = frame.project(glat, glon);
          if (prj.p < 0.08 || prj.p > 0.92) continue;
          var sv = straightVia({ lat: glat, lon: glon });
          if (sv > maxStraightVia) continue;
          grid.push({ zoneIndex: zj, lat: glat, lon: glon, progress: prj.p, lateralKm: prj.v, straightViaKm: sv, ele: null });
        }
      }
    }
    return { frame: frame, anchors: anchors, grid: grid };
  }

  function addPointHillAnchors(built, zones, L) {
    var pl = C.planner;
    var anchors = built.anchors;
    var grid = built.grid;
    var maxPerZone = pl.pointHillAnchors || 6;
    for (var zi = 0; zi < zones.length; zi++) {
      var cands = grid.filter(function (g) { return g.zoneIndex === zi && typeof g.ele === 'number' && isFinite(g.ele); })
        .sort(function (a, b) { return b.ele - a.ele; });
      var picked = [];
      for (var c = 0; c < cands.length && picked.length < maxPerZone; c++) {
        var g = cands[c];
        var close = false;
        for (var p = 0; p < picked.length; p++) if (G.distanceM(picked[p], g) / 1000 < 2.4) { close = true; break; }
        if (!close) picked.push(g);
      }
      for (var k = 0; k < picked.length; k++) {
        var gp = picked[k];
        var near = false;
        for (var a = 0; a < anchors.length; a++) if (G.distanceM(anchors[a], gp) / 1000 < 0.9) { near = true; break; }
        if (near) continue;
        var st = Math.min(3, Math.max(0, Math.floor(gp.progress * 4)));
        anchors.push({
          id: anchors.length, station: st, progress: gp.progress, lateralKm: gp.lateralKm, side: gp.lateralKm >= 0 ? 1 : -1,
          lat: gp.lat, lon: gp.lon, zones: zoneHits(gp.lat, gp.lon, zones), ele: gp.ele, kind: 'hill', hill: true
        });
      }
    }
  }

  /* DP a stazioni per il solo andata: sequenze di appoggi con avanzamento crescente */
  function screenPointCandidates(anchors, matrix, L, zones, difficultyKey, startIdx, destIdx) {
    var pl = C.planner;
    var numZones = zones.length;
    var hillPref = HILL_PREF[difficultyKey] || 0;
    var screenMin = L * pl.screenMinFactor;
    var screenMax = L * pl.screenMaxFactor;
    var hardMax = screenMax + 4;
    var bucketCap = Math.ceil((hardMax + 5) * 2);
    var STATE_CAP = 4000;
    var D = matrix.km, T = matrix.sec;
    var nStations = 4;
    var byStation = [];
    for (var s = 0; s < nStations; s++) byStation.push([]);

    function anchorWeight(a) {
      var w = 0;
      if (a.zones.length) w += 14 * a.zones.length;
      if (typeof a.ele === 'number' && isFinite(a.ele)) w += hillPref * Math.max(0, Math.min(650, a.ele)) / 18;
      return w;
    }
    for (var ai = 0; ai < anchors.length; ai++) {
      var a = anchors[ai];
      byStation[a.station].push({
        id: a.id, station: a.station, progress: a.progress, lat: a.lat, lon: a.lon, zones: a.zones, ele: a.ele,
        lateralKm: a.lateralKm, side: a.side, kind: a.kind, hill: !!a.hill, weight: anchorWeight(a),
        mask: a.zones.reduce(function (m, zi) { return m | (1 << zi); }, 0)
      });
    }

    var empty = { score: 0, len: 0, time: 0, lastIdx: -1, mask: 0, parent: null, anchor: null };
    var states = new Map();
    states.set('e', empty);
    for (var st = 0; st < nStations; st++) {
      var list = byStation[st];
      var next = new Map();
      states.forEach(function (state) {
        var keySkip = state.lastIdx < 0 ? 'e' : (state.lastIdx + '|' + Math.min(bucketCap, Math.round(state.len * 2)) + '|' + state.mask);
        var cur = next.get(keySkip);
        if (!cur || state.score > cur.score) next.set(keySkip, state);
        if (!list.length) return;
        for (var li = 0; li < list.length; li++) {
          var an = list[li];
          // avanzamento strettamente crescente rispetto all'appoggio precedente
          if (state.anchor && an.progress <= state.anchor.progress + pl.pointMinProgressGap) continue;
          var fromIdx = state.lastIdx < 0 ? startIdx : state.lastIdx + 1;
          var d = D[fromIdx][an.id + 1];
          if (!isFinite(d)) continue;
          var newLen = state.len + d;
          if (newLen + D[an.id + 1][destIdx] > hardMax) continue;
          var newTime = state.time + T[fromIdx][an.id + 1];
          var bucket = Math.min(bucketCap, Math.round(newLen * 2));
          var newMask = state.mask | an.mask;
          var ns = { score: state.score + an.weight, len: newLen, time: newTime, lastIdx: an.id, mask: newMask, parent: state, anchor: an };
          var key = an.id + '|' + bucket + '|' + newMask;
          var old = next.get(key);
          if (!old || ns.score > old.score) next.set(key, ns);
        }
      });
      if (next.size > STATE_CAP) {
        var arr = Array.from(next.entries());
        arr.sort(function (x, y) { return y[1].score - x[1].score; });
        states = new Map(arr.slice(0, STATE_CAP));
      } else states = next;
    }

    var candidatesMap = new Map();
    states.forEach(function (state) {
      if (state.lastIdx < 0) return;
      var count = 0;
      for (var p = state; p && p.anchor; p = p.parent) count++;
      if (count < 1 || count > 5) return;
      var lastLeg = D[state.lastIdx + 1][destIdx];
      if (!isFinite(lastLeg)) return;
      var totalLen = state.len + lastLeg;
      if (totalLen < screenMin || totalLen > screenMax) return;
      var lastT = T[state.lastIdx + 1][destIdx];
      if (!isFinite(lastT)) return;
      var slowness = (state.time + lastT) / totalLen;
      var path = [];
      for (var q = state; q && q.anchor; q = q.parent) path.unshift(q.anchor);
      var zc = popcount(state.mask);
      var h = state.score;
      if (numZones > 0) h += zc === numZones ? 70 : zc * 18;
      h += (slowness - 190) * 0.10 * hillPref;
      h -= Math.abs(totalLen - L * 0.97) * 1.1;
      h -= path.length * 0.3;
      var key = path.map(function (x) { return x.id; }).join(',');
      var prev = candidatesMap.get(key);
      if (!prev || h > prev.h) {
        candidatesMap.set(key, {
          h: h, zc: zc, totalOSRM: totalLen, slowness: slowness,
          path: path.map(function (x) {
            return { id: x.id, station: x.station, progress: x.progress, lat: x.lat, lon: x.lon, zones: x.zones, ele: x.ele, lateralKm: x.lateralKm, side: x.side, kind: x.kind, hill: !!x.hill, weight: x.weight };
          })
        });
      }
    });
    return Array.from(candidatesMap.values()).sort(function (a, b) { return b.h - a.h; });
  }

  function buildPointQueue(cands, numZones) {
    if (!cands.length) return [];
    if (!numZones) return cands.slice();
    var allZ = cands.filter(function (c) { return c.zc === numZones; });
    var partial = cands.filter(function (c) { return c.zc < numZones; });
    var leanAll = allZ.filter(function (c) { return c.path.length <= 1; });
    var richAll = allZ.filter(function (c) { return c.path.length > 1; });
    var leanPart = partial.filter(function (c) { return c.path.length <= 1; });
    var richPart = partial.filter(function (c) { return c.path.length > 1; });
    var q = [], used = [];
    function take(group, n) {
      var taken = 0;
      for (var i = 0; i < group.length && taken < n; i++) {
        if (used.indexOf(group[i]) >= 0) continue;
        used.push(group[i]); q.push(group[i]); taken++;
      }
    }
    take(leanAll, 4); take(richAll, 3); take(richPart, 2); take(leanPart, 1);
    var rounds = 0;
    while (q.length < cands.length && rounds < 20) {
      var before = q.length;
      take(leanAll, 2); take(richAll, 2); take(partial, 2);
      if (q.length === before) break;
      rounds++;
    }
    return q;
  }

  async function generatePoint(input, onProgress) {
    var pl = C.planner;
    var profile = C.profiles[input.bikeType];
    var band = C.difficulty[input.difficulty];
    var L = Number(input.distanceKm);
    var tol = pl.tolerance;
    var minLen = L * (1 - tol), maxLen = L * (1 + tol);
    var osrmMin = L * Math.min(pl.screenMinFactor, 1 - tol - 0.10);
    var osrmMax = L * Math.max(pl.screenMaxFactor, 1 + tol + 0.04);

    var places = await resolvePlacesCommon(input, onProgress, true);
    var start = places.start, dest = places.dest, zones = places.zones, notices = places.notices;

    // 1) percorso diretto A→B (sempre valutato come riferimento e candidato)
    // v1.19.0 – motore unico: se BRouter non è disponibile si passa all'intera generazione in fallback
    // v1.21.0 – su errore di servizio si riprende BRouter con attese crescenti prima del fallback
    var engine = ENGINE_BROUTER;
    var engineSwitched = false;
    var resumeDelays = brouterResumeDelays();
    var resumeCount = 0;
    function routeDirectWith(eng) {
      return routeWithEngine(eng, [{ lat: start.lat, lon: start.lon }, { lat: dest.lat, lon: dest.lon }], profile.brouterProfile);
    }
    notify(onProgress, 15, T('prog.direct', { start: start.name, finish: dest.name }));
    var direct = null;
    for (;;) {
      try {
        direct = await routeDirectWith(engine);
        break;
      } catch (eDirect) {
        var dAction = engineErrorAction(engine, eDirect);
        var resumeDirect = (engine === ENGINE_BROUTER && dAction === 'fallback') ? nextBrouterResume(eDirect, resumeCount, resumeDelays) : null;
        if (resumeDirect) {
          resumeCount++;
          notify(onProgress, 15, resumeDirect.label);
          await sleep(resumeDirect.waitMs);
          P.BRouter.resetCooldown({ keepPace: true });
          continue;
        }
        if (dAction === 'fallback' || dAction === 'skip') {
          engine = ENGINE_FALLBACK; engineSwitched = true;
          notify(onProgress, 15, T('prog.fallback'));
          try {
            direct = await routeDirectWith(engine);
            break;
          } catch (eFb) {
            throw (eFb && eFb.userMessage) ? eFb : PlannerError(T('perr.direct'));
          }
        } else {
          throw (eDirect && eDirect.userMessage) ? eDirect : PlannerError(T('perr.direct'));
        }
      }
    }
    var D0 = direct.lengthKm;
    if (D0 > maxLen + 0.002) {
      throw PlannerError(T('perr.directTooLong', { start: start.name, finish: dest.name, dist: fmtD(D0, 0), L: fmtD(L, 0), tol: tolPct() }));
    }

    // 2) appoggi a corridoio + collinari
    notify(onProgress, 24, T('prog.detours'));
    var built = buildPointAnchorSet(start, dest, zones, L);
    var anchors = built.anchors;
    var grid = built.grid;
    if (anchors.length) {
      var heightInput = [{ lat: start.lat, lon: start.lon }, { lat: dest.lat, lon: dest.lon }]
        .concat(anchors.map(function (a) { return { lat: a.lat, lon: a.lon }; }))
        .concat(grid.map(function (g) { return { lat: g.lat, lon: g.lon }; }));
      try {
        var hRes = await P.Valhalla.height(heightInput);
        if (Array.isArray(hRes)) {
          for (var hi = 0; hi < anchors.length; hi++) {
            var ev = hRes[2 + hi];
            if (typeof ev === 'number' && isFinite(ev)) anchors[hi].ele = ev;
          }
          for (var gi = 0; gi < grid.length; gi++) {
            var gv = hRes[2 + anchors.length + gi];
            if (typeof gv === 'number' && isFinite(gv)) grid[gi].ele = gv;
          }
          addPointHillAnchors(built, zones, L);
        }
      } catch (eH) { /* quote non disponibili: si prosegue */ }
    }

    var ctx = { L: L, zones: zones, profile: profile, band: band, difficultyKey: input.difficulty, rideType: 'point' };
    var evaluated = [], valid = [];
    var evalCount = 0, consecutiveErrors = 0, lastErr = null;

    function finishPointEntry(rec) {
      var pts = rec.res.points;
      var pts10 = G.resamplePath(pts, 10);
      var zs = G.zoneStats(pts10, zones, 10);
      var geo = G.analyzeGeometry(pts10, { open: true, simplifyStepM: pl.geometrySimplifyStepM });
      var prog = G.axisProgress(pts10, start, dest);
      geo.progress = prog;
      geo.reverseRatio = prog.reverseRatio;
      rec.points10m = pts10;
      rec.zoneStats = zs;
      rec.geometry = geo;
      var sc = scoreCandidate(rec, ctx);
      rec.score = sc.score;
      rec.breakdown = sc.breakdown;
    }

    // candidato diretto (ricreato a ogni tentativo di motore)
    function prepareDirectRec() {
      var directValid = D0 >= minLen - 0.002 && D0 <= maxLen + 0.002;
      var directRec = { cand: { path: [], h: 0, totalOSRM: D0, zc: 0, direct: true }, res: direct, km: D0, valid: directValid, anchorDesc: 'diretto (nessuna deviazione)' };
      // v1.34.0 – anche il percorso diretto deve rispettare la legalità ciclistica
      var directLegal = checkBikeLegalRes(direct);
      if (!directLegal.ok) {
        legalRejectsPoint.push(directLegal.violations);
        directRec.valid = false; directRec.error = 'bike-illegal'; directRec.legalViolations = directLegal.violations;
        evaluated.push(directRec); evalCount++;
        return;
      }
      routedLegalPoint++;
      if (directValid) { finishPointEntry(directRec); valid.push(directRec); }
      evaluated.push(directRec);
      evalCount++;
    }

    var mainQueue = [];
    var matrix = null;
    var destIdx = 0;
    if (anchors.length) {
      var allPoints = [{ lat: start.lat, lon: start.lon }].concat(anchors.map(function (a) { return { lat: a.lat, lon: a.lon }; }));
      allPoints.push({ lat: dest.lat, lon: dest.lon });
      destIdx = allPoints.length - 1;
      notify(onProgress, 32, T('prog.detourDist'));
      try {
        matrix = await P.OSRM.table(allPoints);
      } catch (eOsrm) { matrix = null; }
      if (matrix) {
        var cands = screenPointCandidates(anchors, matrix, L, zones, input.difficulty, 0, destIdx);
        mainQueue = buildPointQueue(cands, zones.length).slice(0, 60);
      }
    }

    if (!mainQueue.length && !(D0 >= minLen - 0.002 && D0 <= maxLen + 0.002)) {
      throw PlannerError(T('perr.directTooShort', { start: start.name, finish: dest.name, dist: fmtD(D0, 0), L: fmtD(L, 0) }));
    }

    // 3) valutazione reale dei candidati con deviazioni
    var repairQueue = [], triedKeys = {};
    function keyOfPointPath(path) { return path.map(function (a) { return a.id; }).join(','); }
    function pointAnchorDesc(cand) {
      return cand.path.map(function (a) { return (a.hill ? 'H' : 's' + a.station) + (a.side > 0 ? '+' : '-') + Math.round(Math.abs(a.lateralKm)); }).join(' ') + (cand.repaired ? ' *' : '');
    }
    function pointOsrm(path) {
      if (!matrix) return Infinity;
      var total = 0, prev = 0; // indice 0 = partenza
      for (var i = 0; i < path.length; i++) { total += matrix.km[prev][path[i].id + 1]; prev = path[i].id + 1; }
      return total + matrix.km[prev][destIdx];
    }
    function pointMask(path) {
      var m = 0;
      path.forEach(function (a) { (a.zones || []).forEach(function (zi) { m |= (1 << zi); }); });
      return m;
    }
    function makePointVariant(list, base) {
      list = list.slice().sort(function (a, b) { return a.station - b.station || a.progress - b.progress; });
      return { h: base.h, zc: popcount(pointMask(list)), totalOSRM: pointOsrm(list), slowness: base.slowness, path: list, repaired: true };
    }
    function makePointRepair(cand, km) {
      if (!matrix) return null;
      var path = cand.path;
      var tooLong = km > maxLen, tooShort = km < minLen;
      if (!tooLong && !tooShort) return null;
      var desired = tooLong ? cand.totalOSRM - (km - L * 0.985) / 1.06 : cand.totalOSRM + (L * 0.985 - km) / 1.0;
      var best = null, bestDiff = Infinity;
      var usedIds = {};
      path.forEach(function (a) { usedIds[a.id] = true; });
      function consider(list) {
        if (!list.length) return;
        var tot = pointOsrm(list);
        if (!isFinite(tot) || tot < osrmMin || tot > osrmMax) return;
        var diff = Math.abs(tot - desired);
        if (diff < bestDiff) { bestDiff = diff; best = makePointVariant(list, cand); }
      }
      if (tooLong && path.length > 1) {
        for (var i = 0; i < path.length; i++) consider(path.slice(0, i).concat(path.slice(i + 1)));
      }
      // cambio appoggio nella stessa stazione (più vicino se lungo, più lontano se corto)
      for (var j = 0; j < path.length; j++) {
        var a = path[j];
        for (var s = 0; s < anchors.length; s++) {
          var b = anchors[s];
          if (b.station !== a.station || usedIds[b.id]) continue;
          if (b.kind !== 'corridor') continue;
          if (tooLong && !(Math.abs(b.lateralKm) < Math.abs(a.lateralKm))) continue;
          if (tooShort && !(b.side === a.side && Math.abs(b.lateralKm) > Math.abs(a.lateralKm))) continue;
          var np = path.slice(); np[j] = b;
          consider(np);
        }
      }
      // aggiunta di un appoggio in una stazione libera (solo se troppo corto)
      if (tooShort) {
        for (var k = 0; k < anchors.length; k++) {
          var an = anchors[k];
          if (usedIds[an.id] || an.kind !== 'corridor') continue;
          var np2 = path.concat([an]);
          // verifica avanzamento monotono
          var ok = true, prev = null;
          for (var z = 0; z < np2.length; z++) {
            if (prev && np2[z].progress <= prev.progress + pl.pointMinProgressGap) { ok = false; break; }
            prev = np2[z];
          }
          if (!ok) continue;
          consider(np2);
        }
      }
      return best;
    }

    var mainCursor = 0;
    var earlyBatch = pl.pointEvaluateEarlyBatch, earlyValid = pl.pointEvaluateEarlyValid, earlyScore = pl.pointEvaluateEarlyScore;
    function validQualityPoint() {
      var bestS = 0, clean = false;
      for (var qv = 0; qv < valid.length; qv++) {
        if (valid[qv].score > bestS) bestS = valid[qv].score;
        if (acceptableGeometry(valid[qv], 'point')) clean = true;
      }
      return { best: bestS, clean: clean };
    }
    var allowedScales = allowedScalesFor(profile, input);
    var selectedPointRec = null, selectedPointScaleCheck = null;
    var pointScaleRejects = [];
    var legalRejectsPoint = [], routedLegalPoint = 0;
    var maxEngineTries = 2 + resumeDelays.length;
    for (var engineTry = 0; engineTry < maxEngineTries; engineTry++) {
      // v1.19.0 – a ogni tentativo si riparte da zero con un solo motore (diretto compreso)
      // v1.21.0 – con engine ancora 'brouter' è una ripresa (diretto già calcolato,
      // i candidati in cache si rigiocano); col fallback si rivaluta anche il diretto.
      if (engineTry > 0 && engine === ENGINE_FALLBACK) {
        try {
          direct = await routeDirectWith(engine);
        } catch (eFb2) {
          throw (eFb2 && eFb2.userMessage) ? eFb2 : PlannerError(T('perr.direct'));
        }
        D0 = direct.lengthKm;
        if (D0 > maxLen + 0.002) {
          throw PlannerError(T('perr.directTooLong', { start: start.name, finish: dest.name, dist: fmtD(D0, 0), L: fmtD(L, 0), tol: tolPct() }));
        }
      }
      evaluated = []; valid = [];
      repairQueue = []; triedKeys = {};
      mainCursor = 0; consecutiveErrors = 0; lastErr = null; evalCount = 0;
      prepareDirectRec();
      var switchToFallback = false;
      var switchErr = null;
      pointScaleRejects = [];
      legalRejectsPoint = []; routedLegalPoint = 0;
      selectedPointRec = null; selectedPointScaleCheck = null;

      evaluationPointOuter:
      for (;;) {
      while (evalCount < pl.pointEvaluateMax) {
        if (evalCount >= pl.pointEvaluateBatch && valid.length >= pl.pointEvaluateMinValid) {
          var qp = validQualityPoint();
          if (qp.best >= 55 && qp.clean) break;
        }
        if (evalCount >= earlyBatch && valid.length >= earlyValid) {
          var qe = validQualityPoint();
          if (qe.best >= earlyScore && qe.clean) break;
        }
        var cand = null;
        if (evalCount < pl.pointEvaluateBatch) {
          while (mainCursor < mainQueue.length) {
            var mq = mainQueue[mainCursor++];
            if (!triedKeys[keyOfPointPath(mq.path)]) { cand = mq; break; }
          }
        }
        if (!cand) {
          while (repairQueue.length) {
            var rq = repairQueue.shift();
            if (!triedKeys[keyOfPointPath(rq.path)]) { cand = rq; break; }
          }
        }
        if (!cand) {
          while (mainCursor < mainQueue.length) {
            var mq2 = mainQueue[mainCursor++];
            if (!triedKeys[keyOfPointPath(mq2.path)]) { cand = mq2; break; }
          }
        }
        if (!cand) break;
        triedKeys[keyOfPointPath(cand.path)] = true;
        notify(onProgress, 40 + 34 * Math.min(1, evalCount / pl.pointEvaluateMax), T('prog.eval', { n: evalCount + 1 }));
        var pts = [{ lat: start.lat, lon: start.lon }].concat(cand.path.map(function (a) { return { lat: a.lat, lon: a.lon }; }));
        pts.push({ lat: dest.lat, lon: dest.lon });
        var res;
        try {
          res = await routeWithEngine(engine, pts, profile.brouterProfile);
          consecutiveErrors = 0;
        } catch (e) {
          var action = engineErrorAction(engine, e);
          if (action === 'fallback') { switchToFallback = true; switchErr = e; break; }
          if (action === 'skip') {
            lastErr = e; evalCount++;
            evaluated.push({ cand: cand, res: null, km: NaN, valid: false, anchorDesc: pointAnchorDesc(cand), error: 'brouter-400' });
            continue;
          }
          lastErr = e; consecutiveErrors++; evalCount++;
          if (consecutiveErrors >= 4) throw e;
          continue;
        }
        evalCount++;
        // v1.34.0 – scarta i percorsi con strade vietate alle biciclette
        var legalPt = checkBikeLegalRes(res);
        if (!legalPt.ok) {
          legalRejectsPoint.push(legalPt.violations);
          evaluated.push({ cand: cand, res: res, km: res.lengthKm, valid: false, anchorDesc: pointAnchorDesc(cand), error: 'bike-illegal', legalViolations: legalPt.violations });
          continue;
        }
        routedLegalPoint++;
        var isValid = res.lengthKm >= minLen - 0.002 && res.lengthKm <= maxLen + 0.002;
        var rec = {
          cand: cand, res: res, km: res.lengthKm, valid: isValid,
          anchorDesc: pointAnchorDesc(cand)
        };
        if (isValid) {
          finishPointEntry(rec);
          valid.push(rec);
        } else if (valid.length < pl.pointEvaluateMinValid + 1) {
          var rep = makePointRepair(cand, res.lengthKm);
          if (rep && !triedKeys[keyOfPointPath(rep.path)]) repairQueue.push(rep);
        }
        evaluated.push(rec);
      }

      if (switchToFallback && engine === ENGINE_BROUTER) break evaluationPointOuter;
      if (!valid.length) break evaluationPointOuter;

      // v1.25.0 – scelta del migliore + verifica limite S; se non passa, successivo
      while (valid.length) {
        valid.sort(function (a, b) { return b.score - a.score; });
        var cleanPoint = valid.filter(function (v) { return acceptableGeometry(v, 'point'); });
        var bestTry = cleanPoint.length ? cleanPoint[0] : valid[0];
        var chkPoint = await checkScaleLimit(bestTry.res, engine, allowedScales);
        if (chkPoint.ok) {
          selectedPointRec = bestTry;
          selectedPointScaleCheck = chkPoint;
          break evaluationPointOuter;
        }
        addScaleReject(pointScaleRejects, bestTry, chkPoint, acceptableGeometry(bestTry, 'point'));
        valid = valid.filter(function (v) { return v !== bestTry; });
      }
      if (evalCount >= pl.pointEvaluateMax) break evaluationPointOuter;
      } // fine evaluationPointOuter

      if (switchToFallback && engine === ENGINE_BROUTER) {
        var resumePoint = nextBrouterResume(switchErr, resumeCount, resumeDelays);
        if (resumePoint) {
          resumeCount++;
          notify(onProgress, 39, resumePoint.label);
          await sleep(resumePoint.waitMs);
          P.BRouter.resetCooldown({ keepPace: true });
          continue;
        }
        engine = ENGINE_FALLBACK; engineSwitched = true;
        notify(onProgress, 39, T('prog.fallback'));
        continue;
      }
      break;
    }

    if (!selectedPointRec) {
      if (pointScaleRejects.length) throw buildScaleLimitError(pointScaleRejects, allowedScales);
      if (legalRejectsPoint.length && routedLegalPoint === 0) throw buildBikeLegalError(legalRejectsPoint);
      if (lastErr && evaluated.length <= 1) throw lastErr;
      throw PlannerError(T('perr.noPointValid', { L: fmtD(L, 0), start: start.name, finish: dest.name, tol: tolPct() }));
    }
    var best = selectedPointRec;
    var bestScaleCheck = selectedPointScaleCheck;

    // v1.22.0/v1.26.0 – difficoltà sentiero sul percorso finale:
    // MTB BRouter → già nei WayTags; MTB fallback → ensureFallbackMtbScale;
    // altri profili (o fallback non MTB) → way OSM + mtb:scale (cache condivisa col limite S).
    if (profile.brouterProfile === 'mtb') {
      if (engine === ENGINE_FALLBACK) {
        notify(onProgress, 74, T('prog.mtbScale'));
        await ensureFallbackMtbScale(best.res, best.res.lengthKm, profile);
      }
    } else {
      notify(onProgress, 74, T('prog.mtbScale'));
      await ensureRouteScaleSegments(best.res, engine, best.res.lengthKm);
    }

    notify(onProgress, 76, T('prog.waypoints'));
    var resBest = best.res;
    var km = resBest.lengthKm;
    var points10m = best.points10m;
    var dPlus = Math.round(resBest.filteredAscent);
    var durationMin = (resBest.durationS / 60) * (profile.durationFactor || 1);
    var stats = resBest.stats;
    var actualRatio = dPlus / km;
    var actualDiff = classifyDifficulty(actualRatio);
    var elesAll = resBest.points.map(function (p) { return p.ele; }).filter(function (v) { return typeof v === 'number' && isFinite(v); });
    var auxElev = G.elevationStats(points10m, 90);
    var geo = best.geometry;

    var route = {
      rideType: 'point',
      km: km, lengthM: resBest.lengthM, durationMin: durationMin,
      dPlus: dPlus, dPlusPerKm: actualRatio, auxGain: auxElev.gain,
      eleMin: elesAll.length ? Math.round(Math.min.apply(null, elesAll)) : null,
      eleMax: elesAll.length ? Math.round(Math.max.apply(null, elesAll)) : null,
      difficultyKey: actualDiff.key, difficultyLabel: actualDiff.label,
      requestedDifficultyKey: input.difficulty, requestedDifficultyLabel: band.label,
      orientation: null, directionLabel: null,
      score: best.score, breakdown: best.breakdown,
      rawPoints: resBest.points, points10m: points10m,
      surfaces: {
        pavedKm: stats.pavedKm, unpavedKm: stats.unpavedKm, otherKm: stats.otherKm,
        pavedPct: stats.pavedRatio * 100, unpavedPct: stats.unpavedRatio * 100, otherPct: stats.otherRatio * 100,
        detail: stats.surfaces,
        segments: Array.isArray(stats.surfaceSegments) ? stats.surfaceSegments : []
      },
      traffic: {
        busyKm: stats.busyRatio * km, busyPct: stats.busyRatio * 100,
        mediumKm: stats.mediumRatio * km, mediumPct: stats.mediumRatio * 100,
        quietPct: stats.quietRatio * 100, cyclewayPct: stats.cyclewayRatio * 100, cycleNetPct: stats.cycleNetRatio * 100,
        highways: stats.highways
      },
      zones: best.zoneStats, geometry: geo, progress: geo.progress,
      directKm: D0,
      anchors: best.cand.path.map(function (a) { return { station: a.station, progress: a.progress, lateralKm: a.lateralKm, lat: a.lat, lon: a.lon, kind: a.kind }; }),
      techScale: computeTechScale(profile, engine, stats, km, allowedScales),
      scaleLimit: {
        allowed: allowedScales.slice(),
        verified: !!(bestScaleCheck && bestScaleCheck.verified),
        status: (bestScaleCheck && bestScaleCheck.status) || 'unverified'
      },
      engine: engine,
      fallbackUsed: engine === ENGINE_FALLBACK,
      engineSwitched: !!engineSwitched,
      brouterResumes: resumeCount,
      candidates: {
        screened: mainQueue.length, evaluated: evalCount, valid: valid.length,
        directKm: +D0.toFixed(1),
        engine: engine,
        details: evaluated.map(function (r) {
          var o = { anchors: r.anchorDesc, osrmKm: r.cand.totalOSRM ? +r.cand.totalOSRM.toFixed(1) : null, km: (typeof r.km === 'number' && isFinite(r.km)) ? +r.km.toFixed(1) : null, valid: r.valid, engine: engineOf(r.res, engine) };
          if (r.error) o.error = r.error;
          if (r.scaleRejected) { o.scaleRejected = true; if (r.scaleViolation) o.scaleViolation = r.scaleViolation; }
          if (r.valid) {
            o.score = +r.score.toFixed(1); o.dPlus = Math.round(r.res.filteredAscent);
            o.unpavedPct = Math.round(r.res.stats.unpavedRatio * 100); o.busyPct = Math.round(r.res.stats.busyRatio * 100);
            o.zones = r.zoneStats.map(function (z) { return z.name + ':' + Math.round(z.kmInside) + 'km'; }).join(' ');
            o.crossings = r.geometry.crossings; o.overlapKm = +r.geometry.overlapKm.toFixed(2); o.reverse = +r.geometry.reverseRatio.toFixed(3);
            o.retracedKm = +(r.geometry.retracedKm || 0).toFixed(2); o.stemKm = +(r.geometry.stemKm || 0).toFixed(2); o.clean = acceptableGeometry(r, 'point');
          }
          return o;
        })
      }
    };

    var wpRes = await buildWaypoints(route, start, dest, zones, false, function (i, k) {
      notify(onProgress, 76 + 6 * (i / Math.max(1, k)), T('prog.waypointNames', { i: i, k: Math.max(0, k - 1) }));
    });
    route.waypoints = wpRes.waypoints;

    notify(onProgress, 84, T('prog.final'));
    var first = route.points10m[0], last = route.points10m[route.points10m.length - 1];
    route.validations = {
      distanceWithinTolerance: route.km >= L * (1 - tol) - 0.002 && route.km <= L * (1 + tol) + 0.002,
      startEndDistinct: G.distanceM(first, last) > 100,
      waypointsSpacingOk: route.waypoints.every(function (w, i, arr) {
        if (i === 0) return true;
        var gap = w.km - arr[i - 1].km;
        return gap >= pl.waypointMinGapKm - 0.05 && gap <= pl.waypointMaxGapKm + 0.05;
      }),
      warnings: []
    };

    var pointResult = { input: input, rideType: 'point', ref: start, dest: dest, zones: zones, notices: notices, profile: profile, requestedBand: band, route: route };
    buildResultNotices(pointResult, input, band);
    return pointResult;
  }

  /* ============================================================
     Dispatcher
     ============================================================ */
  async function generate(input, onProgress, opts) {
    var pl = C.planner;
    var profile = C.profiles[input.bikeType];
    var band = C.difficulty[input.difficulty];
    if (!profile) throw PlannerError(T('perr.bike'));
    if (!band) throw PlannerError(T('perr.diff'));
    var L = Number(input.distanceKm);
    if (!isFinite(L) || L < pl.minDistanceKm || L > pl.maxDistanceKm) {
      throw PlannerError(T('perr.distance', { min: fmtD(pl.minDistanceKm, 0), max: fmtD(pl.maxDistanceKm, 0) }));
    }
    var safeInput = Object.assign({}, input, { rideType: input.rideType === 'point' ? 'point' : 'loop' });
    if (safeInput.rideType === 'point') return generatePoint(safeInput, onProgress);
    return generateLoop(safeInput, onProgress, opts);
  }

  /* v1.29.0 – ricerca su richiesta di una distanza vicina compatibile con i livelli S
     impostati. Prova due distanze (default −20% e +20%, arrotondate a 5 km, nella
     fascia 15–300 km) con ricerca rapida (budget ridotto, senza nomi waypoint né
     seconda lettura della scala S) e restituisce il primo anello compatibile. */
  async function findCompatibleDistance(input, opts) {
    opts = opts || {};
    var pl = C.planner;
    var L = Number(input && input.distanceKm);
    var out = { found: false, tried: [], distanceKm: null, actualKm: null, lastError: null };
    if (!input || !isFinite(L) || L <= 0) return out;
    var rawList = (Array.isArray(opts.distances) && opts.distances.length) ? opts.distances.slice() : [L * 0.8, L * 1.2];
    var tried = [];
    for (var i = 0; i < rawList.length; i++) {
      var raw = Number(rawList[i]);
      if (!isFinite(raw)) continue;
      var d = Math.round(raw / 5) * 5;
      d = Math.max(pl.minDistanceKm, Math.min(pl.maxDistanceKm, d));
      if (!(d > 0) || Math.abs(d - L) < 0.01 || tried.indexOf(d) >= 0) continue;
      tried.push(d);
    }
    out.tried = tried;
    for (var ti = 0; ti < tried.length; ti++) {
      if (typeof opts.isCancelled === 'function' && opts.isCancelled()) break; // v1.32.0 – Home annulla anche la ricerca rapida
      var dCur = tried[ti];
      var altInput = Object.assign({}, input, { distanceKm: dCur });
      var progressWrap = (typeof opts.onProgress === 'function')
        ? (function (d, attempt) {
            return function (p) {
              try { opts.onProgress({ pct: p.pct, label: p.label, detail: p.detail || null, distanceKm: d, attempt: attempt, attempts: tried.length }); } catch (e) { /* ignora */ }
            };
          })(dCur, ti + 1)
        : null;
      try {
        var res = await generate(altInput, progressWrap, { quick: true, isCancelled: opts.isCancelled });
        if (res && res.route) {
          var sl = res.route.scaleLimit;
          // La compatibilità è valida solo se il limite S è stato verificato (o non necessario)
          if (!sl || sl.verified !== true) { out.lastError = 'unverified'; continue; }
          out.found = true;
          out.distanceKm = dCur;
          out.actualKm = res.route.km;
          out.result = res;
          return out;
        }
      } catch (e) {
        out.lastError = (e && (e.userMessage || e.message)) || '';
      }
    }
    return out;
  }

  TP.Planner = {
    findCompatibleDistance: findCompatibleDistance,
    finalizeQuickLoopResult: finalizeQuickLoopResult,
    findManualSpurs: findManualSpurs,
    manualTrimLoopResult: manualTrimLoopResult,
    computeTerrainAlerts: computeTerrainAlerts,
    generate: generate,
    _buildAnchors: buildAnchors,
    _screenCandidates: screenCandidates,
    _scoreCandidate: scoreCandidate,
    _classifyDifficulty: classifyDifficulty,
    _acceptableGeometry: acceptableGeometry,
    _loopRetrace: loopRetrace,
    _loopStem: loopStem,
    _cleanLimitForInput: cleanLimitForInput,
    _trimRawTrack: trimRawTrack,
    _trimSurfaceSegments: trimSurfaceSegments,
    _trimMtbScaleSegments: trimMtbScaleSegments,
    _trimWaySegments: trimWaySegments,
    _trimTrafficSegments: trimTrafficSegments,
    _trimLoopRecord: trimLoopRecord,
    _surfaceTotalsFromSegments: surfaceTotalsFromSegments,
    _trafficTotalsFromSegments: trafficTotalsFromSegments,
    _buildTerrainAlerts: buildTerrainAlertsFromWays,
    _terrainDescriptorsForTags: terrainDescriptorsForTags,
    _computeTechScale: computeTechScale,
    _ensureFallbackMtbScale: ensureFallbackMtbScale,
    _ensureRouteScaleSegments: ensureRouteScaleSegments,
    _loadScaleDataForRes: loadScaleDataForRes,
    _allowedScalesFor: allowedScalesFor,
    _checkBikeLegalRes: checkBikeLegalRes,
    _buildBikeLegalError: buildBikeLegalError,
    _checkScaleLimit: checkScaleLimit,
    _buildScaleLimitError: buildScaleLimitError,
    _buildNoCleanLoopError: buildNoCleanLoopError,
    _formatScaleList: formatScaleList,
    _buildQueue: buildQueue,
    _buildPointFrame: buildPointFrame,
    _buildPointAnchorSet: buildPointAnchorSet,
    _screenPointCandidates: screenPointCandidates,
    _engineErrorAction: engineErrorAction,
    _engineOf: engineOf,
    _buildResultNotices: buildResultNotices,
    _brouterResumeDelays: brouterResumeDelays,
    _nextBrouterResume: nextBrouterResume
  };
})();
