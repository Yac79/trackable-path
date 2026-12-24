/* ============================================================
   Trackable Path v1.3 – compatibilità tra zona, distanza,
   dislivello desiderato, percorso (A/B) e fondo/bici.

   - Controlli geometrici immediati (nessuna rete): distanza minima
     teorica per toccare le zone, stima diretta A→B.
   - Sondaggio quote (Valhalla /height, 1 chiamata, con cache) per
     stimare il dislivello ottenibile nel territorio interessato.
   - Restituisce avvisi "error" (incompatibilità bloccante) o
     "warning" (al limite / improbabile), con azioni rapide.
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  var C = TP.CONFIG, G = TP.Geo;
  function T(k, v) { return TP.I18N ? TP.I18N.t(k, v) : k; }
  function U() { return TP.Units; }
  function fmtD(km, dec) { return U() ? U().fmtDist(km, dec) : G.fmtNum(km, dec || 0) + ' km'; }
  function fmtE(m, dec) { return U() ? U().fmtEle(m, dec || 0) : G.fmtNum(m, dec || 0) + ' m'; }
  function fmtR(v, dec) { return U() ? U().fmtRatio(v, dec === undefined ? 1 : dec) : G.fmtNum(v, dec === undefined ? 1 : dec) + ' m/km'; }
  function tolPct() { return Math.round(((C.planner && C.planner.tolerance) || 0.15) * 100); }

  if (TP.I18N && TP.I18N.add) {
    TP.I18N.add({
      'fix.setDistance': { en: 'Set distance to ~{dist}', it: 'Porta distanza a ~{dist}' },
      'fix.removeZone': { en: 'Remove area', it: 'Rimuovi zona' },
      'fix.removeZones': { en: 'Remove all areas', it: 'Rimuovi tutte le zone' },
      'fix.setDifficulty': { en: 'Set difficulty: {label}', it: 'Imposta difficoltà: {label}' },
      'feas.zoneDistLoop.title': { en: 'Area and distance incompatible', it: 'Zona e distanza incompatibili' },
      'feas.zoneDistLoop.msg': { en: 'For a {L} loop (±{tol}%, maximum {max}), the area {zones} is too far: the shortest route to reach it and come back is about {min}.', it: 'Per un anello di {L} (±{tol}%, massimo {max}) la zona {zones} è troppo lontana: il percorso minimo per raggiungerla e tornare è di circa {min}.' },
      'feas.zoneTightLoop.title': { en: 'Area close to the distance limit', it: 'Zona al limite con la distanza' },
      'feas.zoneTightLoop.msg': { en: 'The area {zones} is close to the limit with {L}: the estimated shortest route is ~{min} out of a maximum of {max} (±{tol}%). It may end up on the edge.', it: 'La zona {zones} è al limite con {L}: il percorso minimo stimato è ~{min} su un massimo di {max} (±{tol}%). Potrebbe restare ai margini.' },
      'feas.directTooLong.title': { en: 'Start and finish too far apart', it: 'Partenza e arrivo troppo lontani' },
      'feas.directTooLong.msg': { en: 'The estimated cycling distance between {start} and {finish} is about {dist}, beyond the maximum of {max} for a {L} itinerary (±{tol}%).', it: 'La distanza in bici stimata tra {start} e {finish} è di circa {dist}, oltre il massimo di {max} per un itinerario di {L} (±{tol}%).' },
      'feas.zoneDistPoint.title': { en: 'Area incompatible with start, finish and distance', it: 'Zona incompatibile con partenza, arrivo e distanza' },
      'feas.zoneDistPoint.msg': { en: 'Starting from {start} and finishing in {finish}, touching {zones} requires at least ~{min}, beyond the maximum of {max} (±{tol}% of {L}).', it: 'Con partenza {start} e arrivo {finish}, per toccare {zones} servono almeno ~{min}, oltre il massimo di {max} (±{tol}% di {L}).' },
      'feas.zoneTightPoint.title': { en: 'Area close to the limit with start, finish and distance', it: 'Zona al limite con partenza, arrivo e distanza' },
      'feas.zoneTightPoint.msg': { en: 'The area {zones} is close to the limit: the shortest route via the area is ~{min} (estimated direct ~{direct}) against a maximum of {max}.', it: 'La zona {zones} è al limite: il percorso minimo via zona è ~{min} (diretto stimato ~{direct}) contro un massimo di {max}.' },
      'feas.terrain.title': { en: 'Desired elevation unlikely', it: 'Dislivello desiderato improbabile' },
      'feas.terrain.msg': { en: 'With {L} and the available terrain (estimated relief ~{relief}, achievable elevation gain ~{gain}) it is unlikely to reach «{band}» (at least {minReq}, {ratio}).{flat} Try a lower difficulty or a hillier area.', it: 'Con {L} e il territorio disponibile (rilievo stimato ~{relief}, dislivello ottenibile ~{gain}) è improbabile raggiungere «{band}» (almeno {minReq}, {ratio}).{flat} Prova una difficoltà inferiore o una zona più collinare.' },
      'feas.terrain.flat': { en: ' The requested area is flat: elevation gain can only come from nearby hills outside the area.', it: ' La zona richiesta è pianeggiante: il dislivello potrà arrivare solo dalle colline vicine, fuori zona.' }
    });
  }

  var DIFF_ORDER = ['facile', 'medio', 'impegnativo', 'molto_impegnativo'];

  function distKm(a, b) { return G.distanceM(a, b) / 1000; }

  function nearestPointOnZone(zone, from) {
    if (zone.bbox) return G.clampToBBox(from.lat, from.lon, zone.bbox);
    return { lat: zone.lat, lon: zone.lon };
  }

  function permutations(n) {
    var idx = [];
    for (var i = 0; i < n; i++) idx.push(i);
    var out = [];
    function rec(cur, rest) {
      if (!rest.length) { out.push(cur.slice()); return; }
      for (var k = 0; k < rest.length; k++) {
        var nextRest = rest.slice(0, k).concat(rest.slice(k + 1));
        cur.push(rest[k]);
        rec(cur, nextRest);
        cur.pop();
      }
    }
    rec([], idx);
    return out;
  }

  /* Miglior ordine di visita delle zone da start a end (distanze in linea d'aria) */
  function bestZoneRoute(start, end, zones) {
    var n = Math.min(zones.length, (C.feasibility && C.feasibility.maxZones) || 5);
    if (!n) return { km: distKm(start, end), order: [] };
    var zs = zones.slice(0, n);
    var perms = permutations(n);
    var best = null;
    for (var p = 0; p < perms.length; p++) {
      var prev = { lat: start.lat, lon: start.lon };
      var km = 0;
      var order = [];
      for (var k = 0; k < perms[p].length; k++) {
        var zi = perms[p][k];
        var pt = nearestPointOnZone(zs[zi], prev);
        km += distKm(prev, pt);
        prev = pt;
        order.push(zi);
      }
      km += distKm(prev, end);
      if (!best || km < best.km) best = { km: km, order: order };
    }
    return best;
  }

  /* Distanza minima stimata (km) per un anello che tocchi tutte le zone */
  function minLoopKm(start, zones) {
    var F = C.feasibility;
    if (!zones || !zones.length) return 0;
    var r = bestZoneRoute(start, start, zones);
    return r.km * F.roadFactor;
  }

  /* Solo andata: diretta stimata e percorso minimo via zone (km) */
  function minPointKm(start, dest, zones) {
    var F = C.feasibility;
    var direct = distKm(start, dest) * F.roadFactor;
    if (!zones || !zones.length) return { directKm: direct, minKm: direct, order: [] };
    var r = bestZoneRoute(start, dest, zones);
    return { directKm: direct, minKm: r.km * F.roadFactor, order: r.order };
  }

  /* Distanza "tonda" (multipli di 5) che rende fattibile il minimo richiesto entro la tolleranza */
  function suggestDistanceKm(minRequiredKm) {
    var F = C.feasibility;
    var pl = C.planner;
    var need = minRequiredKm * F.suggestMargin / (1 + pl.tolerance);
    var v = Math.ceil(need / 5) * 5;
    if (v < pl.minDistanceKm) v = pl.minDistanceKm;
    if (v > pl.maxDistanceKm) return null;
    return v;
  }

  function bandIndex(key) {
    var i = DIFF_ORDER.indexOf(key);
    return i < 0 ? 1 : i;
  }

  /* Difficoltà suggerita (inferiore) in base al potenziale stimato */
  function suggestLowerDifficulty(potentialGain, L, requestedKey) {
    var ratio = L > 0 ? potentialGain / L : 0;
    var chosen = 'facile';
    for (var i = 0; i < DIFF_ORDER.length; i++) {
      var b = C.difficulty[DIFF_ORDER[i]];
      if (b.min <= ratio) chosen = DIFF_ORDER[i];
    }
    if (bandIndex(chosen) >= bandIndex(requestedKey)) {
      var prev = bandIndex(requestedKey) - 1;
      chosen = DIFF_ORDER[Math.max(0, prev)];
    }
    return chosen;
  }

  /* ---------- Controlli geometrici ---------- */

  function zoneFixes(suggestedDist, names) {
    var fixes = [];
    if (suggestedDist) fixes.push({ label: T('fix.setDistance', { dist: fmtD(suggestedDist, 0) }), action: { type: 'setDistance', value: suggestedDist } });
    fixes.push({ label: T(names.length > 1 ? 'fix.removeZones' : 'fix.removeZone'), action: { type: 'removeZone', names: names.slice() } });
    return fixes;
  }

  function checkGeometry(input) {
    var F = C.feasibility;
    var alerts = [];
    var L = Number(input.distanceKm);
    if (!(L > 0) || !input.start) return alerts;
    var maxKm = L * (1 + C.planner.tolerance);
    var ride = input.rideType === 'point' ? 'point' : 'loop';
    var zones = input.zones || [];
    var names = zones.map(function (z) { return z.name; });
    var namesTxt = names.map(function (n) { return '«' + n + '»'; }).join(', ');

    if (ride === 'loop') {
      if (zones.length) {
        var minLoop = minLoopKm(input.start, zones);
        if (minLoop > maxKm + 0.01) {
          var sd = suggestDistanceKm(minLoop);
          alerts.push({
            code: 'zone-distance-loop', severity: 'error', title: T('feas.zoneDistLoop.title'),
            message: T('feas.zoneDistLoop.msg', { L: fmtD(L, 0), max: fmtD(maxKm, 1), zones: namesTxt, min: fmtD(minLoop, 0), tol: tolPct() }),
            fixes: zoneFixes(sd, names)
          });
        } else if (minLoop > L * 0.97) {
          var sd2 = suggestDistanceKm(minLoop);
          alerts.push({
            code: 'zone-tight-loop', severity: 'warning', title: T('feas.zoneTightLoop.title'),
            message: T('feas.zoneTightLoop.msg', { L: fmtD(L, 0), min: fmtD(minLoop, 0), max: fmtD(maxKm, 1), zones: namesTxt, tol: tolPct() }),
            fixes: (sd2 && sd2 > L) ? [{ label: T('fix.setDistance', { dist: fmtD(sd2, 0) }), action: { type: 'setDistance', value: sd2 } }] : []
          });
        }
      }
    } else if (input.dest) {
      var estDirect = distKm(input.start, input.dest) * F.roadFactor;
      if (estDirect > maxKm + 0.01) {
        var sdD = suggestDistanceKm(estDirect);
        alerts.push({
          code: 'direct-too-long', severity: 'error', title: T('feas.directTooLong.title'),
          message: T('feas.directTooLong.msg', { start: input.start.name, finish: input.dest.name, dist: fmtD(estDirect, 0), max: fmtD(maxKm, 1), L: fmtD(L, 0), tol: tolPct() }),
          fixes: sdD ? [{ label: T('fix.setDistance', { dist: fmtD(sdD, 0) }), action: { type: 'setDistance', value: sdD } }] : []
        });
      } else if (zones.length) {
        var rp = minPointKm(input.start, input.dest, zones);
        if (rp.minKm > maxKm + 0.01) {
          var sdP = suggestDistanceKm(rp.minKm);
          alerts.push({
            code: 'zone-distance-point', severity: 'error', title: T('feas.zoneDistPoint.title'),
            message: T('feas.zoneDistPoint.msg', { start: input.start.name, finish: input.dest.name, zones: namesTxt, min: fmtD(rp.minKm, 0), max: fmtD(maxKm, 1), L: fmtD(L, 0), tol: tolPct() }),
            fixes: zoneFixes(sdP, names)
          });
        } else if (rp.minKm > L * 0.97) {
          var sdP2 = suggestDistanceKm(rp.minKm);
          alerts.push({
            code: 'zone-tight-point', severity: 'warning', title: T('feas.zoneTightPoint.title'),
            message: T('feas.zoneTightPoint.msg', { zones: namesTxt, min: fmtD(rp.minKm, 0), direct: fmtD(estDirect, 0), max: fmtD(maxKm, 1) }),
            fixes: (sdP2 && sdP2 > L) ? [{ label: T('fix.setDistance', { dist: fmtD(sdP2, 0) }), action: { type: 'setDistance', value: sdP2 } }] : []
          });
        }
      }
    }
    return alerts;
  }

  /* ---------- Sondaggio quote (rilievo disponibile) ---------- */

  function zoneSamplePoints(zones) {
    var pts = [];
    (zones || []).forEach(function (z) {
      if (z.bbox) {
        var w = z.bbox[0], e = z.bbox[2], n = z.bbox[1], s = z.bbox[3];
        var cx = (w + e) / 2, cy = (n + s) / 2;
        pts.push({ lat: z.lat, lon: z.lon });
        pts.push({ lat: cy + (n - cy) * 0.65, lon: cx + (e - cx) * 0.65 });
        pts.push({ lat: cy + (n - cy) * 0.65, lon: cx - (cx - w) * 0.65 });
        pts.push({ lat: cy - (cy - s) * 0.65, lon: cx + (e - cx) * 0.65 });
        pts.push({ lat: cy - (cy - s) * 0.65, lon: cx - (cx - w) * 0.65 });
        // punti lungo il perimetro (per zone estese)
        pts.push({ lat: n, lon: cx }); pts.push({ lat: s, lon: cx });
        pts.push({ lat: cy, lon: w }); pts.push({ lat: cy, lon: e });
      } else {
        pts.push({ lat: z.lat, lon: z.lon });
      }
    });
    return pts;
  }

  function terrainSamplePoints(input) {
    var L = Number(input.distanceKm) || 0;
    var pts = [];
    if (!input.start || !(L > 0)) return pts;
    pts.push({ lat: input.start.lat, lon: input.start.lon });
    if (input.rideType === 'point' && input.dest) {
      pts.push({ lat: input.dest.lat, lon: input.dest.lon });
      // corridoio A→B: 4 stazioni × 3 offset laterali
      var lat0 = (input.start.lat + input.dest.lat) / 2;
      var kx = 111.32 * Math.cos(G.toRad(lat0)), ky = 111.32;
      var ax = input.start.lon * kx, ay = input.start.lat * ky;
      var bx = input.dest.lon * kx, by = input.dest.lat * ky;
      var dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / d, uy = dy / d, lx = -uy, ly = ux;
      [0.2, 0.4, 0.6, 0.8].forEach(function (t) {
        [-0.26, -0.13, 0, 0.13, 0.26].forEach(function (off) {
          var x = ax + ux * (t * d) + lx * (off * L);
          var y = ay + uy * (t * d) + ly * (off * L);
          pts.push({ lat: y / ky, lon: x / kx });
        });
      });
    } else {
      // anello: 4 anelli × 16 direzioni attorno alla partenza
      [0.12, 0.20, 0.28, 0.36].forEach(function (f) {
        for (var k = 0; k < 16; k++) {
          var brg = k * 22.5 * Math.PI / 180;
          var r = f * L;
          pts.push({
            lat: input.start.lat + r * Math.cos(brg) / 111.32,
            lon: input.start.lon + r * Math.sin(brg) / (111.32 * Math.cos(G.toRad(input.start.lat)))
          });
        }
      });
    }
    zoneSamplePoints(input.zones).forEach(function (p) { pts.push(p); });
    return pts;
  }

  var terrainCache = new Map();

  function terrainKey(input) {
    var s = input.start || {};
    var d = input.dest || {};
    return [input.rideType || 'loop', Math.round(Number(input.distanceKm) * 10) / 10,
      Number(s.lat).toFixed(3), Number(s.lon).toFixed(3),
      input.rideType === 'point' ? Number(d.lat).toFixed(3) + ',' + Number(d.lon).toFixed(3) : '',
      (input.zones || []).map(function (z) { return z.name + '@' + Number(z.lat).toFixed(2) + ',' + Number(z.lon).toFixed(2); }).join('|')
    ].join('~');
  }

  function quantile(sorted, q) {
    if (!sorted.length) return 0;
    var pos = (sorted.length - 1) * q;
    var lo = Math.floor(pos), hi = Math.ceil(pos);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }

  /* Sondaggio quote: 1 chiamata Valhalla /height su ~30–50 punti campione */
  async function probeTerrain(input) {
    if (!input.start || !(Number(input.distanceKm) > 0)) return null;
    var key = terrainKey(input);
    if (terrainCache.has(key)) return terrainCache.get(key);
    var pts = terrainSamplePoints(input);
    if (pts.length < 3) { terrainCache.set(key, null); return null; }
    var heights = null;
    try {
      heights = await TP.Providers.Valhalla.height(pts);
    } catch (e) { heights = null; }
    if (!Array.isArray(heights) || heights.length !== pts.length) {
      terrainCache.set(key, null);
      return null;
    }
    var nums = heights.filter(function (h) { return typeof h === 'number' && isFinite(h); });
    if (nums.length < 3) { terrainCache.set(key, null); return null; }
    nums.sort(function (a, b) { return a - b; });
    // rilievo disponibile: differenza tra la quota massima campionata e il quartile basso
    var p25 = quantile(nums, 0.25);
    var relief = Math.max(0, nums[nums.length - 1] - p25);
    var res = {
      samples: nums.length,
      minEle: Math.round(nums[0]),
      maxEle: Math.round(nums[nums.length - 1]),
      p25: Math.round(p25),
      relief: Math.round(relief),
      potentialGain: Math.round(relief * C.feasibility.potentialFactor)
    };
    terrainCache.set(key, res);
    return res;
  }

  function checkTerrain(input, terrain) {
    var alerts = [];
    if (!terrain || !(terrain.samples > 0)) return alerts;
    var band = input.band || (input.difficulty ? C.difficulty[input.difficulty] : null);
    if (!band || !(band.min > 0)) return alerts;
    var L = Number(input.distanceKm);
    if (!(L > 0)) return alerts;
    var minReq = band.min * L;
    if (terrain.potentialGain < minReq * C.feasibility.terrainWarnRatio) {
      var sugg = suggestLowerDifficulty(terrain.potentialGain, L, input.difficulty);
      var fixes = [];
      if (sugg && C.difficulty[sugg]) fixes.push({ label: T('fix.setDifficulty', { label: C.difficulty[sugg].label }), action: { type: 'setDifficulty', value: sugg } });
      var syntheticOnly = (input.zones && input.zones.length && input.zones.every(function (z) { return z.synthetic; }));
      alerts.push({
        code: 'difficulty-terrain', severity: 'warning', title: T('feas.terrain.title'),
        message: T('feas.terrain.msg', {
          L: fmtD(L, 0), relief: fmtE(terrain.relief, 0), gain: fmtE(terrain.potentialGain, 0),
          band: band.label, minReq: fmtE(minReq, 0), ratio: fmtR(band.min, 1),
          flat: syntheticOnly ? T('feas.terrain.flat') : ''
        }),
        fixes: fixes
      });
    }
    return alerts;
  }

  /* ---------- Compatibilità del fondo con il tipo di bici ---------- */

  function profileKeyOf(profileOrKey) {
    if (!profileOrKey) return null;
    if (typeof profileOrKey === 'string') return C.profiles[profileOrKey] ? profileOrKey : null;
    var keys = Object.keys(C.profiles);
    for (var i = 0; i < keys.length; i++) if (C.profiles[keys[i]] === profileOrKey) return keys[i];
    return null;
  }

  function profileOf(profileOrKey) {
    if (!profileOrKey) return null;
    if (typeof profileOrKey === 'string') return C.profiles[profileOrKey] || null;
    return profileOrKey;
  }

  /* Bici più adatta a una frazione di sterrato (0..1): prima le bici per cui il fondo è ideale,
     poi quelle con la tolleranza/margine più vicino al valore reale. */
  function suggestBikeForSurface(unpavedRatio, currentKey) {
    var r = Math.max(0, Math.min(1, Number(unpavedRatio) || 0));
    var order = C.profileOrder || Object.keys(C.profiles);
    var best = null;
    for (var i = 0; i < order.length; i++) {
      var key = order[i];
      if (key === currentKey) continue;
      var p = C.profiles[key];
      if (!p) continue;
      var lo = p.idealUnpaved[0], hi = p.idealUnpaved[1];
      var suitable = false, score;
      if (p.surfaceMode === 'paved') {
        if (r <= hi + 1e-9) {
          suitable = true;
          score = hi > 0 ? (hi - r) / 0.40 : 0.001;
        } else score = 10 + (r - hi);
      } else {
        var span = hi - lo;
        if (r >= lo - 1e-9 && r <= hi + 1e-9) {
          suitable = true;
          score = 0.85 * Math.abs(r - (lo + hi) / 2) / ((span / 2) || 1);
        } else if (r < lo) score = 10 + (lo - r);
        else score = 10 + (r - hi);
      }
      if (!best || score < best.score - 1e-12) best = { key: key, label: p.label, score: score, suitable: suitable };
    }
    if (!best) return null;
    return { key: best.key, label: best.label, suitable: best.suitable };
  }

  /* Avviso «Fondo poco adatto alla bici»: solo per bici con tolleranza massima (paved).
     Scatta se lo sterrato supera la tolleranza di surfaceMarginPp e c'è almeno surfaceMinKm di sterrato. */
  function checkSurfaceCompat(profileOrKey, surfaces) {
    var prof = profileOf(profileOrKey);
    if (!prof || prof.surfaceMode !== 'paved' || !surfaces) return null;
    var key = profileKeyOf(profileOrKey);
    var hiPct = prof.idealUnpaved[1] * 100;
    var pct = Number(surfaces.unpavedPct) || 0;
    var km = Number(surfaces.unpavedKm) || 0;
    var margin = C.feasibility.surfaceMarginPp;
    var minKm = C.feasibility.surfaceMinKm;
    if (!(pct > hiPct + margin + 1e-9) || !(km >= minKm)) return null;
    var sugg = suggestBikeForSurface(pct / 100, key);
    return {
      type: 'surface-mismatch',
      code: 'surface-mismatch',
      severity: 'warning',
      bikeKey: key,
      bikeLabel: prof.label,
      unpavedPct: Math.round(pct * 10) / 10,
      unpavedKm: Math.round(km * 10) / 10,
      tolerancePct: Math.round(hiPct),
      suggestedKey: sugg ? sugg.key : null,
      suggestedLabel: sugg ? sugg.label : null
    };
  }

  function checkAll(input, terrain) {
    return checkGeometry(input).concat(checkTerrain(input, terrain));
  }

  TP.Feasibility = {
    minLoopKm: minLoopKm,
    minPointKm: minPointKm,
    bestZoneRoute: bestZoneRoute,
    suggestDistanceKm: suggestDistanceKm,
    suggestLowerDifficulty: suggestLowerDifficulty,
    checkGeometry: checkGeometry,
    checkTerrain: checkTerrain,
    checkSurfaceCompat: checkSurfaceCompat,
    suggestBikeForSurface: suggestBikeForSurface,
    checkAll: checkAll,
    terrainSamplePoints: terrainSamplePoints,
    probeTerrain: probeTerrain,
    _clearCache: function () { terrainCache.clear(); }
  };
})();
