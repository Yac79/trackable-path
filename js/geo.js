/* ============================================================
   Trackable Path v1.19.1 – geometria e analisi del percorso
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  var R_EARTH = 6371008.8;

  function toRad(deg) { return deg * Math.PI / 180; }
  function toDeg(rad) { return rad * 180 / Math.PI; }

  function normPoint(p) {
    if (Array.isArray(p)) return { lat: p[0], lon: p[1], ele: p[2] };
    return p;
  }

  /* Distanza geodetica in metri (haversine) */
  function distanceM(a, b) {
    a = normPoint(a); b = normPoint(b);
    var lat1 = toRad(a.lat), lat2 = toRad(b.lat);
    var dLat = lat2 - lat1;
    var dLon = toRad(b.lon - a.lon);
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(s)));
  }

  /* Azimut in gradi (0 = nord, 90 = est) */
  function bearingDeg(a, b) {
    a = normPoint(a); b = normPoint(b);
    var lat1 = toRad(a.lat), lat2 = toRad(b.lat);
    var dLon = toRad(b.lon - a.lon);
    var y = Math.sin(dLon) * Math.cos(lat2);
    var x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
  }

  function cumulativeMeters(points) {
    var out = [0];
    for (var i = 1; i < points.length; i++) {
      out.push(out[i - 1] + distanceM(points[i - 1], points[i]));
    }
    return out;
  }

  function totalLengthM(points) {
    var cum = cumulativeMeters(points);
    return cum.length ? cum[cum.length - 1] : 0;
  }

  /* Ricampiona una polilinea a passo costante (es. 10 m), interpolando anche la quota.
     Restituisce [{lat, lon, ele, d}] con primo punto a d=0 e ultimo a d=lunghezza totale. */
  function resamplePath(points, stepMeters) {
    if (!points || points.length < 2) {
      var p = points && points.length ? points[0] : null;
      return p ? [{ lat: p.lat, lon: p.lon, ele: p.ele, d: 0 }] : [];
    }
    var cum = cumulativeMeters(points);
    var total = cum[cum.length - 1];
    if (!(total > 0)) {
      return [{ lat: points[0].lat, lon: points[0].lon, ele: points[0].ele, d: 0 }];
    }
    var n = Math.max(1, Math.round(total / stepMeters));
    var ds = total / n;
    var out = [];
    var seg = 0;
    for (var k = 0; k <= n; k++) {
      var target = k === n ? total : k * ds;
      while (seg < points.length - 2 && cum[seg + 1] < target) seg++;
      var a = points[seg], b = points[seg + 1];
      var segLen = cum[seg + 1] - cum[seg];
      var t = segLen > 0 ? (target - cum[seg]) / segLen : 0;
      if (t < 0) t = 0; if (t > 1) t = 1;
      var ele = null;
      if (typeof a.ele === 'number' && typeof b.ele === 'number' && isFinite(a.ele) && isFinite(b.ele)) {
        ele = a.ele + (b.ele - a.ele) * t;
      } else if (typeof a.ele === 'number') {
        ele = a.ele;
      }
      out.push({
        lat: a.lat + (b.lat - a.lat) * t,
        lon: a.lon + (b.lon - a.lon) * t,
        ele: ele,
        d: target
      });
    }
    return out;
  }

  /* Statistiche altimetriche "morbide" (media mobile + somma salite).
     Usate come controllo/indicazione secondaria: il D+ ufficiale arriva da BRouter. */
  function elevationStats(points, windowMeters) {
    var withEle = points.filter(function (p) { return typeof p.ele === 'number' && isFinite(p.ele); });
    if (withEle.length < 2) return { gain: 0, loss: 0, minEle: null, maxEle: null, hasEle: false };
    var w = windowMeters || 90;
    var total = withEle[withEle.length - 1].d - withEle[0].d;
    var avg = total / Math.max(1, withEle.length - 1);
    var half = Math.max(0, Math.round(w / Math.max(avg, 0.1) / 2));
    var sm = [];
    var sum = 0;
    var lo = 0, hi = -1;
    for (var i = 0; i < withEle.length; i++) {
      var wantLo = Math.max(0, i - half), wantHi = Math.min(withEle.length - 1, i + half);
      while (hi < wantHi) { hi++; sum += withEle[hi].ele; }
      while (lo < wantLo) { sum -= withEle[lo].ele; lo++; }
      sm.push(sum / (hi - lo + 1));
    }
    var gain = 0, loss = 0;
    for (var j = 1; j < sm.length; j++) {
      var diff = sm[j] - sm[j - 1];
      if (diff > 0) gain += diff; else loss -= diff;
    }
    var eles = withEle.map(function (p) { return p.ele; });
    return {
      gain: Math.round(gain), loss: Math.round(loss),
      minEle: Math.min.apply(null, eles), maxEle: Math.max.apply(null, eles),
      hasEle: true
    };
  }

  /* Dislivello positivo filtrato (v1.19.1): isteresi sulle quote per ignorare
     micro-oscillazioni e rumore, mantenendo le salite reali. Restituisce metri
     interi (0 se meno di 2 quote valide). È usato dal motore di riserva e dal
     ricalcolo dopo il taglio dei manici per avvicinare il D+ al "filtered ascend"
     di BRouter, che in quei casi non è disponibile. */
  function filteredGain(points, thresholdMeters) {
    if (!points || points.length < 2) return 0;
    var thr = (typeof thresholdMeters === 'number' && isFinite(thresholdMeters) && thresholdMeters > 0) ? thresholdMeters : 10;
    var eles = [];
    for (var i = 0; i < points.length; i++) {
      var e = points[i] && points[i].ele;
      if (typeof e === 'number' && isFinite(e)) eles.push(e);
    }
    if (eles.length < 2) return 0;
    var anchor = eles[0], ext = eles[0], dir = 0, gain = 0;
    for (var j = 1; j < eles.length; j++) {
      var v = eles[j];
      if (dir === 0) {
        if (v > anchor + thr) { dir = 1; ext = v; }
        else if (v < anchor - thr) { dir = -1; ext = v; }
      } else if (dir === 1) {
        if (v > ext) ext = v;
        else if (v < ext - thr) { gain += ext - anchor; dir = -1; anchor = ext; ext = v; }
      } else {
        if (v < ext) ext = v;
        else if (v > ext + thr) { dir = 1; anchor = ext; ext = v; }
      }
    }
    if (dir === 1 && ext > anchor) gain += ext - anchor;
    return Math.round(gain);
  }

  /* ---------- Zone (bbox [ovest, nord, est, sud]) ---------- */

  function pointInBBox(lat, lon, bbox, padDeg) {
    if (!bbox) return false;
    var p = padDeg || 0;
    return lon >= bbox[0] - p && lon <= bbox[2] + p && lat <= bbox[1] + p && lat >= bbox[3] - p;
  }

  function clampToBBox(lat, lon, bbox) {
    return {
      lat: Math.min(bbox[1], Math.max(bbox[3], lat)),
      lon: Math.min(bbox[2], Math.max(bbox[0], lon))
    };
  }

  function distancePointToBBoxKm(lat, lon, bbox) {
    if (!bbox || pointInBBox(lat, lon, bbox)) return 0;
    var c = clampToBBox(lat, lon, bbox);
    return distanceM({ lat: lat, lon: lon }, c) / 1000;
  }

  /* Copertura delle zone: km percorsi dentro ogni bbox */
  function zoneStats(points, zones, stepMeters) {
    var total = points.length ? points[points.length - 1].d - points[0].d : 0;
    var step = stepMeters || (points.length > 1 ? total / (points.length - 1) : 10);
    return (zones || []).map(function (z) {
      var count = 0, minDist = Infinity;
      for (var i = 0; i < points.length; i++) {
        var p = points[i];
        if (z.bbox) {
          if (pointInBBox(p.lat, p.lon, z.bbox)) {
            count++;
            minDist = 0;
          } else if (minDist > 0) {
            var d = distancePointToBBoxKm(p.lat, p.lon, z.bbox);
            if (d < minDist) minDist = d;
          }
        } else {
          var dc = distanceM(p, z) / 1000;
          if (dc < minDist) minDist = dc;
          if (dc <= 1.5) count++;
        }
      }
      var kmInside = count * step / 1000;
      return {
        name: z.name,
        kmInside: kmInside,
        pct: total > 0 ? Math.min(100, 100 * (count * step) / total) : 0,
        covered: z.bbox ? kmInside >= 1 : (minDist <= 1.5),
        distKm: minDist === Infinity ? null : minDist
      };
    });
  }

  /* ---------- Analisi geometrica (zig-zag, incroci, ripercorrenze) ---------- */

  function signedAreaM2(points) {
    var lat0 = points[0].lat;
    var kx = 111320 * Math.cos(toRad(lat0));
    var ky = 111320;
    var area = 0;
    for (var i = 0; i < points.length; i++) {
      var a = points[i], b = points[(i + 1) % points.length];
      var ax = a.lon * kx, ay = a.lat * ky;
      var bx = b.lon * kx, by = b.lat * ky;
      area += ax * by - bx * ay;
    }
    return area / 2;
  }

  function segmentsIntersect(a, b, c, d) {
    function cross(o, p, q) {
      return (p.lon - o.lon) * (q.lat - o.lat) - (p.lat - o.lat) * (q.lon - o.lon);
    }
    var d1 = cross(c, d, a), d2 = cross(c, d, b);
    var d3 = cross(a, b, c), d4 = cross(a, b, d);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }

  /* points: percorso ricampionato (es. 10 m) con proprietà d.
     opts.simplifyStepM: passo di riduzione per l'analisi (default 25 m). */
  function analyzeGeometry(points, opts) {
    opts = opts || {};
    var isOpen = !!opts.open;
    var empty = isOpen
      ? { orientation: null, sweepDeg: 0, reverseRatio: 0, crossings: 0, crossingSamples: [], overlapKm: 0, retracedKm: 0, stemKm: 0, retraceGroups: [], signedAreaKm2: 0, valid: false, open: true }
      : { orientation: 'CW', sweepDeg: 0, reverseRatio: 0, crossings: 0, crossingSamples: [], overlapKm: 0, retracedKm: 0, stemKm: 0, retraceGroups: [], signedAreaKm2: 0, valid: false, open: false };
    if (!points || points.length < 4) return empty;
    var total = points[points.length - 1].d - points[0].d;
    if (!(total > 0)) return empty;

    // Campionamento per incroci/ripercorrenze
    var stepM = opts.simplifyStepM || 25;
    var avg = total / (points.length - 1);
    var stride = Math.max(1, Math.round(stepM / Math.max(avg, 0.1)));
    var poly = [];
    for (var i = 0; i < points.length; i += stride) poly.push(points[i]);
    if (poly[poly.length - 1] !== points[points.length - 1]) poly.push(points[points.length - 1]);

    // Orientamento (area con segno) e sweep angolare attorno al baricentro (solo anelli)
    var area2 = 0, orientation = null, sweepDeg = 0, reverseRatio = 0;
    if (!isOpen) {
      area2 = signedAreaM2(poly);
      orientation = area2 < 0 ? 'CW' : 'CCW'; // area negativa = senso orario (piano x=est, y=nord)
      var cx = 0, cy = 0;
      for (var c = 0; c < poly.length; c++) { cx += poly[c].lon; cy += poly[c].lat; }
      cx /= poly.length; cy /= poly.length;
      var sweep = 0, reverse = 0, prev = null;
      for (var k = 0; k < poly.length; k++) {
        var brg = Math.atan2(poly[k].lon - cx, poly[k].lat - cy); // radianti, 0=nord, senso orario
        if (prev !== null) {
          var delta = brg - prev;
          while (delta > Math.PI) delta -= 2 * Math.PI;
          while (delta < -Math.PI) delta += 2 * Math.PI;
          sweep += delta;
          if (orientation === 'CW' && delta < 0) reverse += -delta;
          if (orientation === 'CCW' && delta > 0) reverse += delta;
        }
        prev = brg;
      }
      sweepDeg = toDeg(sweep);
      var reverseDeg = toDeg(reverse);
      reverseRatio = reverseDeg + Math.abs(sweepDeg) > 0 ? reverseDeg / (reverseDeg + Math.abs(sweepDeg)) : 0;
    }

    // Incroci a X tra segmenti non adiacenti e lontani lungo il percorso
    var crossings = 0;
    var crossingSamples = [];
    var nSeg = poly.length - 1;
    for (var s1 = 0; s1 < nSeg; s1++) {
      var a = poly[s1], b = poly[s1 + 1];
      var minLon = Math.min(a.lon, b.lon), maxLon = Math.max(a.lon, b.lon);
      var minLat = Math.min(a.lat, b.lat), maxLat = Math.max(a.lat, b.lat);
      for (var s2 = s1 + 4; s2 < nSeg; s2++) {
        var c2 = poly[s2], d2 = poly[s2 + 1];
        if (Math.max(c2.lon, d2.lon) < minLon || Math.min(c2.lon, d2.lon) > maxLon) continue;
        if (Math.max(c2.lat, d2.lat) < minLat || Math.min(c2.lat, d2.lat) > maxLat) continue;
        if (!isOpen && a.d < 180 && total - d2.d < 180) continue; // chiusura dell'anello
        if (Math.abs(d2.d - b.d) < 250) continue;      // tornanti/curve strette
        if (segmentsIntersect(a, b, c2, d2)) {
          crossings++;
          if (crossingSamples.length < 12) {
            crossingSamples.push({
              d1: Math.round(b.d) / 1000, d2: Math.round(d2.d) / 1000,
              lat: +((b.lat + c2.lat) / 2).toFixed(4), lon: +((b.lon + c2.lon) / 2).toFixed(4),
              sepM: Math.round(Math.abs(d2.d - b.d))
            });
          }
        }
      }
    }

    // Ripercorrenze: punti vicini (< 16 m) ma lontani lungo il percorso (> 500 m).
    // v1.16.0: retracedKm = somma dei gruppi significativi di andata/ritorno in senso
    // opposto; stemKm = somma dei soli gruppi endpoint (manico vicino a partenza/arrivo).
    var cellLat = 25 / 111320;
    var cosLat0 = Math.cos(toRad(poly[0].lat));
    var cellLon = 25 / (111320 * cosLat0);
    var tx = [], ty = [];
    for (var ti = 0; ti < poly.length; ti++) {
      var pa = poly[Math.max(0, ti - 2)], pb = poly[Math.min(poly.length - 1, ti + 2)];
      var vx = (pb.lon - pa.lon) * cosLat0, vy = pb.lat - pa.lat;
      var vl = Math.sqrt(vx * vx + vy * vy) || 1;
      tx.push(vx / vl); ty.push(vy / vl);
    }
    // v1.16.0 – un rientro conta solo se le due gambe sono vicine (< 22 m) ma
    // separate lungo il percorso di almeno 100 m: così non vengono scambiate per
    // manici le piccole manovre di giunzione (collo di un incrocio o di una
    // rotonda). I gruppi più corti di 80 m vengono ignorati.
    var RETRACE_DIST_M = 22, RETRACE_MIN_SEP_M = 100, RETRACE_MIN_GROUP_M = 80;
    var endThreshM = Math.max(120, total * 0.03);
    var grid = new Map();
    var overlapped = 0;
    var retraceHits = [];
    for (var p = 0; p < poly.length; p++) {
      var pt = poly[p];
      var gx = Math.floor(pt.lon / cellLon), gy = Math.floor(pt.lat / cellLat);
      var hit = false, hitRetrace = false, matchOtherD = null;
      var nearClosure = !isOpen && total - pt.d < 160;
      for (var dx = -1; dx <= 1; dx++) {
        for (var dy = -1; dy <= 1; dy++) {
          var bucket = grid.get((gx + dx) + ',' + (gy + dy));
          if (!bucket) continue;
          for (var q = 0; q < bucket.length; q++) {
            var item = bucket[q], other = item.p;
            var sep = Math.abs(pt.d - other.d);
            var dM = distanceM(pt, other);
            // overlapKm storico: punti vicini (<16 m) ma lontani lungo il percorso (>500 m)
            if (!hit && sep >= 500 && dM < 16 && !(nearClosure && other.d < 160)) hit = true;
            if (hitRetrace) continue;
            if (sep >= RETRACE_MIN_SEP_M && dM < RETRACE_DIST_M && !(nearClosure && other.d < 25)) {
              if (tx[p] * tx[item.i] + ty[p] * ty[item.i] < -0.2) {
                hitRetrace = true;
                matchOtherD = other.d;
              }
            }
          }
        }
      }
      if (hit) overlapped++;
      if (hitRetrace) retraceHits.push({ d: pt.d, od: matchOtherD });
      var key = gx + ',' + gy;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push({ p: pt, i: p });
    }
    var avgPolyStep = total / Math.max(1, poly.length - 1);
    var overlapKm = overlapped * avgPolyStep / 1000;

    // v1.16.0 – gruppi di rientro: ogni gruppo è un tratto percorso due volte in senso
    // opposto (uscita, punta, ritorno). kind 'endpoint' = manico di accesso alla partenza
    // (uscita all'inizio e ritorno alla fine); kind 'internal' = manico interno (pollice).
    // retracedKm e stemKm sommano solo i gruppi significativi (≥ 80 m).
    var groupsRaw = [];
    var grp = null;
    for (var rh = 0; rh < retraceHits.length; rh++) {
      var hh = retraceHits[rh];
      if (!grp || (hh.d - grp.lastD) > 90 || hh.od > grp.lastOd + 50) {
        grp = { hits: [hh], lastD: hh.d, lastOd: hh.od };
        groupsRaw.push(grp);
      } else {
        grp.hits.push(hh); grp.lastD = hh.d; grp.lastOd = hh.od;
      }
    }
    var retraceGroups = [], stemM = 0, retracedM = 0;
    for (var gi = 0; gi < groupsRaw.length; gi++) {
      var hits = groupsRaw[gi].hits;
      if (hits.length < 2) continue;
      var lengthM = hits.length * avgPolyStep;
      if (!(lengthM >= RETRACE_MIN_GROUP_M)) continue;
      var retStart = hits[0].d, retEnd = hits[hits.length - 1].d;
      var odMin = Infinity, odMax = -Infinity;
      for (var hi2 = 0; hi2 < hits.length; hi2++) {
        if (hits[hi2].od < odMin) odMin = hits[hi2].od;
        if (hits[hi2].od > odMax) odMax = hits[hi2].od;
      }
      var isEndpoint = (odMin <= endThreshM) && (total - retEnd <= endThreshM);
      retraceGroups.push({
        startKm: +(odMin / 1000).toFixed(3),
        tipKm: +(odMax / 1000).toFixed(3),
        returnStartKm: +(retStart / 1000).toFixed(3),
        returnEndKm: +(retEnd / 1000).toFixed(3),
        lengthKm: +(lengthM / 1000).toFixed(3),
        kind: isEndpoint ? 'endpoint' : 'internal'
      });
      retracedM += lengthM;
      if (isEndpoint) stemM += lengthM;
    }
    var retracedKm = retracedM / 1000;
    var stemKm = stemM / 1000;

    return {
      orientation: orientation,
      sweepDeg: sweepDeg,
      reverseRatio: reverseRatio,
      crossings: crossings,
      crossingSamples: crossingSamples,
      overlapKm: overlapKm,
      retracedKm: retracedKm,
      stemKm: stemKm,
      retraceGroups: retraceGroups,
      signedAreaKm2: Math.abs(area2) / 1e6,
      open: isOpen,
      valid: true
    };
  }

  /* Avanzamento lungo la direttrice A→B per percorsi aperti ("Solo andata").
     Restituisce quanto del percorso "torna indietro" rispetto alla direzione di arrivo. */
  function axisProgress(points, A, B) {
    if (!points || points.length < 2) return { reverseRatio: 1, forwardKm: 0, backwardKm: 0, firstProgress: 0, lastProgress: 0 };
    var lat0 = (A.lat + B.lat) / 2;
    var kx = 111.32 * Math.cos(toRad(lat0));
    var ky = 111.32;
    var ax = A.lon * kx, ay = A.lat * ky, bx = B.lon * kx, by = B.lat * ky;
    var dx = bx - ax, dy = by - ay;
    var D2 = dx * dx + dy * dy;
    if (D2 < 1e-9) return { reverseRatio: 1, forwardKm: 0, backwardKm: 0, firstProgress: 0, lastProgress: 0 };
    var prevU = null, fwd = 0, back = 0;
    function proj(p) { return ((p.lon * kx - ax) * dx + (p.lat * ky - ay) * dy) / D2; }
    var firstU = proj(points[0]), lastU = firstU;
    for (var i = 0; i < points.length; i++) {
      var u = proj(points[i]);
      if (prevU !== null) {
        var du = u - prevU;
        if (du > 0) fwd += du; else back -= du;
      }
      prevU = u;
      lastU = u;
    }
    var totalU = fwd + back;
    return {
      reverseRatio: totalU > 0 ? back / totalU : 1,
      forwardKm: fwd * Math.sqrt(D2),
      backwardKm: back * Math.sqrt(D2),
      firstProgress: firstU,
      lastProgress: lastU
    };
  }

  /* ---------- Utilità ---------- */

  function bboxOf(points) {
    var w = Infinity, e = -Infinity, n = -Infinity, s = Infinity;
    for (var i = 0; i < points.length; i++) {
      var p = points[i];
      if (p.lon < w) w = p.lon;
      if (p.lon > e) e = p.lon;
      if (p.lat > n) n = p.lat;
      if (p.lat < s) s = p.lat;
    }
    return { w: w, e: e, n: n, s: s, centerLat: (n + s) / 2, centerLon: (w + e) / 2 };
  }

  /* Riduce la traccia mantenendo un punto ogni minStepM metri (primo e ultimo sempre inclusi) */
  function thinByDistance(points, minStepM) {
    if (!points || points.length <= 2) return (points || []).slice();
    var out = [points[0]];
    var lastD = points[0].d || 0;
    for (var i = 1; i < points.length - 1; i++) {
      var d = typeof points[i].d === 'number' ? points[i].d : null;
      if (d !== null) {
        if (d - lastD >= minStepM) { out.push(points[i]); lastD = d; }
      } else if (distanceM(out[out.length - 1], points[i]) >= minStepM) {
        out.push(points[i]);
      }
    }
    out.push(points[points.length - 1]);
    return out;
  }

  function pickGapCount(totalKm, idealGapKm, minGapKm, maxGapKm) {
    if (!(totalKm > 0)) return 1;
    var kMin = Math.max(1, Math.ceil(totalKm / maxGapKm - 1e-9));
    var kMax = Math.max(1, Math.floor(totalKm / minGapKm + 1e-9));
    var kIdeal = Math.max(1, Math.round(totalKm / idealGapKm));
    if (kMin <= kMax) return Math.min(kMax, Math.max(kMin, kIdeal));
    return kIdeal;
  }

  function slugify(text) {
    return String(text || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'percorso';
  }

  function capitalize(text) {
    if (!text) return '';
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  /* Formattazione numerica legata alla lingua:
     EN 1234.5 -> "1,234.5" · IT 1234.5 -> "1.234,5" */
  function fmtNum(value, decimals) {
    var n = Number(value);
    if (!isFinite(n)) return '–';
    var d = typeof decimals === 'number' ? decimals : 0;
    var neg = n < 0;
    var s = Math.abs(n).toFixed(d);
    if (Number(s) === 0) neg = false;
    var parts = s.split('.');
    var lang = (TP.I18N && TP.I18N.getLang) ? TP.I18N.getLang() : 'it';
    if (lang === 'en') {
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return (neg ? '-' : '') + parts[0] + (parts.length > 1 ? '.' + parts[1] : '');
    }
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + parts[0] + (parts.length > 1 ? ',' + parts[1] : '');
  }

  function fmtKm(km, decimals) {
    return fmtNum(km, typeof decimals === 'number' ? decimals : 1) + ' km';
  }

  function fmtDuration(minutes) {
    var m = Math.round(minutes);
    if (m < 60) return m + ' min';
    var h = Math.floor(m / 60), r = m % 60;
    return h + ' h' + (r > 0 ? ' ' + (r < 10 ? '0' : '') + r + ' min' : '');
  }

  /* v1.13.0 – Categoria del fondo al km indicato.
     segments: [{ fromKm, toKm, cat: 'paved' | 'unpaved' | 'other' }, ...] ordinati.
     Restituisce 'paved' | 'unpaved' | 'other' | 'unknown' (nessun dato o fuori intervallo). */
  function surfaceCategoryAt(segments, km) {
    if (!Array.isArray(segments) || !segments.length) return 'unknown';
    var x = Number(km);
    if (!isFinite(x)) return 'unknown';
    var eps = 1e-6;
    var lo = 0, hi = segments.length - 1, idx = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      var s = segments[mid];
      var from = s ? Number(s.fromKm) : NaN;
      if (isFinite(from) && from <= x + eps) { idx = mid; lo = mid + 1; }
      else hi = mid - 1;
    }
    if (idx < 0) return 'unknown';
    var seg = segments[idx];
    var to = Number(seg.toKm);
    if (!isFinite(to) || x > to + eps) return 'unknown';
    return (seg.cat === 'paved' || seg.cat === 'unpaved' || seg.cat === 'other') ? seg.cat : 'unknown';
  }

  TP.Geo = {
    surfaceCategoryAt: surfaceCategoryAt,
    toRad: toRad,
    toDeg: toDeg,
    normPoint: normPoint,
    distanceM: distanceM,
    bearingDeg: bearingDeg,
    cumulativeMeters: cumulativeMeters,
    totalLengthM: totalLengthM,
    resamplePath: resamplePath,
    elevationStats: elevationStats,
    filteredGain: filteredGain,
    pointInBBox: pointInBBox,
    clampToBBox: clampToBBox,
    distancePointToBBoxKm: distancePointToBBoxKm,
    zoneStats: zoneStats,
    analyzeGeometry: analyzeGeometry,
    axisProgress: axisProgress,
    bboxOf: bboxOf,
    thinByDistance: thinByDistance,
    pickGapCount: pickGapCount,
    slugify: slugify,
    capitalize: capitalize,
    fmtNum: fmtNum,
    fmtKm: fmtKm,
    fmtDuration: fmtDuration
  };
})();
