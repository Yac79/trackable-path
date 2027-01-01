/* ============================================================
   Trackable Path v1.42.0 – indicazioni di svolta e corso TCX
   Genera le manovre lungo il percorso (Valhalla trace_route con
   fallback geometrico offline), le salva nell'itinerario e crea
   un corso TCX con CoursePoint per Garmin e app compatibili.
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  var G = TP.Geo;
  function T(k, v) { return TP.I18N ? TP.I18N.t(k, v) : k; }
  function L() { return (TP.I18N && TP.I18N.getLang) ? TP.I18N.getLang() : 'en'; }
  function cfg() { return TP.CONFIG || {}; }

  if (TP.I18N && TP.I18N.add) {
    TP.I18N.add({
      'cue.start': { en: 'Start', it: 'Partenza' },
      'cue.startOn': { en: 'Start on {street}', it: 'Partenza su {street}' },
      'cue.finish': { en: 'Arrive at the finish', it: 'Arrivo a destinazione' },
      'cue.left': { en: 'Turn left', it: 'Svolta a sinistra' },
      'cue.right': { en: 'Turn right', it: 'Svolta a destra' },
      'cue.slightLeft': { en: 'Bear left', it: 'Svolta leggermente a sinistra' },
      'cue.slightRight': { en: 'Bear right', it: 'Svolta leggermente a destra' },
      'cue.sharpLeft': { en: 'Sharp left', it: 'Svolta brusca a sinistra' },
      'cue.sharpRight': { en: 'Sharp right', it: 'Svolta brusca a destra' },
      'cue.uturn': { en: 'Make a U-turn', it: 'Fai inversione a U' },
      'cue.straight': { en: 'Continue straight', it: 'Prosegui dritto' },
      'cue.roundabout': { en: 'Enter the roundabout', it: 'Entra nella rotonda' },
      'cue.roundaboutExit': { en: 'Take exit {n} of the roundabout', it: 'Prendi l\'uscita {n} della rotonda' },
      'cue.onto': { en: ' onto {street}', it: ' su {street}' },
      'cue.toward': { en: ' toward {street}', it: ' verso {street}' },
      'cue.short.start': { en: 'Start', it: 'Partenza' },
      'cue.short.finish': { en: 'Finish', it: 'Arrivo' },
      'cue.short.left': { en: 'Turn left', it: 'Sinistra' },
      'cue.short.right': { en: 'Turn right', it: 'Destra' },
      'cue.short.slightLeft': { en: 'Bear left', it: 'Legg. sx' },
      'cue.short.slightRight': { en: 'Bear right', it: 'Legg. dx' },
      'cue.short.sharpLeft': { en: 'Sharp L', it: 'Brusca sx' },
      'cue.short.sharpRight': { en: 'Sharp R', it: 'Brusca dx' },
      'cue.short.uturn': { en: 'U-turn', it: 'Inversione' },
      'cue.short.straight': { en: 'Straight', it: 'Dritto' },
      'cue.short.roundabout': { en: 'Roundab.', it: 'Rotonda' }
    });
  }

  var CUE_TYPES = ['start', 'finish', 'left', 'right', 'slight-left', 'slight-right', 'sharp-left', 'sharp-right', 'uturn', 'straight', 'roundabout'];
  var TYPE_SET = {};
  CUE_TYPES.forEach(function (t) { TYPE_SET[t] = true; });
  var MAX_CUES = 500;
  var MAX_TCX_TRACKPOINTS = 15000;
  var GEOMETRY_THRESHOLD_DEG = 32;
  var GEOMETRY_WINDOW_KM = 0.04;
  var GEOMETRY_MERGE_KM = 0.07;

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function finiteNum(v, def) {
    var n = Number(v);
    return (typeof v !== 'boolean' && v !== null && v !== '' && isFinite(n)) ? n : def;
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function cleanText(v, max) {
    var s = (v === null || v === undefined) ? '' : String(v);
    s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/\s+/g, ' ').trim();
    return s.length > max ? s.slice(0, max) : s;
  }
  function escXml(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }
  function normAngle(a) {
    while (a > 180) a -= 360;
    while (a < -180) a += 360;
    return a;
  }

  /* ---------- Dati percorso: punti, distanze progressive normalizzate ---------- */
  function routeData(result) {
    var r = (result && result.route) || {};
    var raw = Array.isArray(r.points10m) ? r.points10m : [];
    var pts = [], cum = [], cumKm = [];
    var acc = 0, prev = null;
    for (var i = 0; i < raw.length; i++) {
      var p = raw[i];
      if (!p) continue;
      var lat = Number(p.lat), lon = Number(p.lon);
      if (!isFinite(lat) || !isFinite(lon)) continue;
      if (prev) acc += G.distanceM(prev, { lat: lat, lon: lon });
      var ele = Number(p.ele);
      pts.push({ lat: lat, lon: lon, ele: isFinite(ele) ? ele : null });
      cum.push(acc);
      prev = { lat: lat, lon: lon };
    }
    if (pts.length < 2) return null;
    var totalM = acc;
    var totalKm = (isFinite(Number(r.km)) && Number(r.km) > 0) ? Number(r.km) : totalM / 1000;
    if (!(totalKm > 0)) return null;
    var scaleKmPerM = totalKm / totalM;
    for (var j = 0; j < cum.length; j++) cumKm.push(cum[j] * scaleKmPerM);
    cumKm[cumKm.length - 1] = totalKm;
    var lat0 = pts[Math.floor(pts.length / 2)].lat;
    var kLat = 110540;
    var kLon = 111320 * Math.cos(G.toRad(lat0));
    var ys = [], xs = [];
    for (var k = 0; k < pts.length; k++) {
      ys.push(pts[k].lat * kLat);
      xs.push(pts[k].lon * kLon);
    }
    return { pts: pts, cumM: cum, cumKm: cumKm, totalM: totalM, totalKm: totalKm, kLat: kLat, kLon: kLon, xs: xs, ys: ys };
  }

  function pointAtKm(rd, km) {
    if (!rd || !rd.pts.length) return null;
    var target = clamp(km, 0, rd.totalKm);
    var ck = rd.cumKm;
    if (target <= 0) return { lat: rd.pts[0].lat, lon: rd.pts[0].lon, ele: rd.pts[0].ele };
    if (target >= rd.totalKm) {
      var last = rd.pts[rd.pts.length - 1];
      return { lat: last.lat, lon: last.lon, ele: last.ele };
    }
    var lo = 0, hi = ck.length - 1;
    while (hi - lo > 1) {
      var mid = (lo + hi) >> 1;
      if (ck[mid] <= target) lo = mid; else hi = mid;
    }
    var span = ck[hi] - ck[lo];
    var t = span > 0 ? (target - ck[lo]) / span : 0;
    var a = rd.pts[lo], b = rd.pts[hi];
    return {
      lat: a.lat + (b.lat - a.lat) * t,
      lon: a.lon + (b.lon - a.lon) * t,
      ele: (typeof a.ele === 'number' && typeof b.ele === 'number') ? a.ele + (b.ele - a.ele) * t : (typeof a.ele === 'number' ? a.ele : b.ele)
    };
  }

  /* Proietta un punto sulla polilinea e restituisce la distanza progressiva in km */
  function projectKm(lat, lon, rd) {
    if (!rd || !(rd.pts.length >= 2)) return 0;
    var px = lon * rd.kLon, py = lat * rd.kLat;
    var xs = rd.xs, ys = rd.ys, n = xs.length;
    var bestI = 0, bestT = 0, bestD2 = Infinity;
    for (var i = 0; i < n - 1; i++) {
      var ax = xs[i], ay = ys[i];
      var dx = xs[i + 1] - ax, dy = ys[i + 1] - ay;
      var len2 = dx * dx + dy * dy;
      var t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
      t = t < 0 ? 0 : (t > 1 ? 1 : t);
      var qx = ax + dx * t, qy = ay + dy * t;
      var ex = px - qx, ey = py - qy;
      var d2 = ex * ex + ey * ey;
      if (d2 < bestD2) { bestD2 = d2; bestI = i; bestT = t; }
    }
    var km = rd.cumKm[bestI] + (rd.cumKm[bestI + 1] - rd.cumKm[bestI]) * bestT;
    return clamp(km, 0, rd.totalKm);
  }

  /* ---------- Polyline Valhalla (precisione 1e6) ---------- */
  function decodePolyline6(str) {
    var out = [];
    if (typeof str !== 'string' || !str.length) return out;
    var idx = 0, len = str.length, lat = 0, lon = 0;
    while (idx < len) {
      var b, shift = 0, result = 0;
      do {
        b = str.charCodeAt(idx++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20 && idx < len);
      lat += (result & 1) ? ~(result >> 1) : (result >> 1);
      shift = 0; result = 0;
      do {
        b = str.charCodeAt(idx++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20 && idx < len);
      lon += (result & 1) ? ~(result >> 1) : (result >> 1);
      out.push({ lat: lat / 1e6, lon: lon / 1e6 });
    }
    return out;
  }

  /* ---------- Normalizzazione manovre (usata anche dal file itinerario) ---------- */
  function normalizeManeuver(m, totalKm) {
    if (!isObj(m)) return null;
    var type = String(m.type || '');
    if (!TYPE_SET[type]) return null;
    var d = finiteNum(m.d, NaN);
    if (!isFinite(d)) return null;
    d = clamp(d, 0, totalKm);
    var lat = finiteNum(m.lat, NaN), lon = finiteNum(m.lon, NaN);
    if (!isFinite(lat) || !isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    var street = cleanText(m.street, 160);
    var exit = null;
    if (m.exit !== null && m.exit !== undefined && m.exit !== '') {
      var ex = finiteNum(m.exit, NaN);
      if (!isFinite(ex) || ex < 1 || ex > 20 || Math.round(ex) !== ex) return null;
      exit = Math.round(ex);
    }
    return {
      d: Math.round(d * 1000) / 1000,
      lat: Math.round(lat * 1e6) / 1e6,
      lon: Math.round(lon * 1e6) / 1e6,
      type: type,
      street: street,
      exit: exit
    };
  }

  function normalizeManeuvers(raw, totalKm, opts) {
    if (!Array.isArray(raw)) return [];
    var max = (opts && opts.max) || MAX_CUES;
    var out = [];
    for (var i = 0; i < raw.length && out.length < max; i++) {
      var m = normalizeManeuver(raw[i], totalKm);
      if (m) out.push(m);
    }
    return out;
  }

  /* ---------- Valhalla trace_route → manovre canoniche ---------- */
  var VALHALLA_MAP = {
    9: 'slight-right', 10: 'right', 11: 'sharp-right',
    12: 'uturn', 13: 'uturn',
    14: 'sharp-left', 15: 'left', 16: 'slight-left',
    18: 'slight-right', 19: 'slight-left',
    20: 'right', 21: 'left',
    23: 'slight-right', 24: 'slight-left', 25: 'straight',
    37: 'slight-right', 38: 'slight-left'
  };

  function formatStreet(names) {
    if (!Array.isArray(names)) return '';
    var arr = [];
    for (var i = 0; i < names.length; i++) {
      var s = cleanText(names[i], 120);
      if (s && arr.indexOf(s) < 0) arr.push(s);
    }
    if (!arr.length) return '';
    var first = arr[0];
    var second = arr.length > 1 ? arr[1] : '';
    if (second && /^[A-Z]{1,3}[\s-]?\d+[A-Za-z]?$/.test(second)) return cleanText(first + ' (' + second + ')', 160);
    if (second) return cleanText(first + ' / ' + second, 160);
    return first;
  }

  function sampleForTrace(rd) {
    var pts = rd.pts, cum = rd.cumKm;
    var step = Math.max(0.08, rd.totalKm / 2500); // km, almeno ~80 m
    var out = [{ lat: pts[0].lat, lon: pts[0].lon }];
    var next = step;
    for (var i = 1; i < pts.length - 1; i++) {
      if (cum[i] >= next) {
        out.push({ lat: pts[i].lat, lon: pts[i].lon });
        next += step;
      }
    }
    var last = pts[pts.length - 1];
    out.push({ lat: last.lat, lon: last.lon });
    return out;
  }

  function fromValhalla(data, rd) {
    if (!data || !data.trip || !Array.isArray(data.trip.legs) || !data.trip.legs.length) return [];
    var out = [];
    var totalKm = rd.totalKm;
    var distBefore = 0;
    var sawStart = false;
    var sawFinish = false;
    var lastRoundabout = false;
    data.trip.legs.forEach(function (leg) {
      if (!isObj(leg)) return;
      var shape = decodePolyline6(leg.shape || '');
      var mans = Array.isArray(leg.maneuvers) ? leg.maneuvers : [];
      for (var i = 0; i < mans.length; i++) {
        var m = mans[i];
        if (!isObj(m)) continue;
        var vType = Number(m.type);
        var type = null;
        var exit = null;
        var streetNames = m.street_names;
        if (vType === 1 || vType === 2 || vType === 3) {
          if (sawStart) { distBefore += finiteNum(m.length, 0); continue; }
          sawStart = true;
          type = 'start';
        } else if (vType === 4 || vType === 5 || vType === 6) {
          type = 'finish';
          sawFinish = true;
        } else if (vType === 26) {
          type = 'roundabout';
          exit = finiteNum(m.roundabout_exit_count, NaN);
          exit = (isFinite(exit) && exit >= 1 && exit <= 20) ? Math.round(exit) : null;
          if (Array.isArray(m.roundabout_exit_street_names) && m.roundabout_exit_street_names.length) streetNames = m.roundabout_exit_street_names;
        } else if (vType === 27) {
          if (lastRoundabout) { distBefore += finiteNum(m.length, 0); continue; }
          type = 'roundabout';
          if (Array.isArray(m.roundabout_exit_street_names) && m.roundabout_exit_street_names.length) streetNames = m.roundabout_exit_street_names;
        } else if (VALHALLA_MAP[vType]) {
          type = VALHALLA_MAP[vType];
        } else {
          distBefore += finiteNum(m.length, 0);
          continue;
        }

        var d, lat, lon, street = formatStreet(streetNames);
        if (type === 'start') {
          d = 0; lat = rd.pts[0].lat; lon = rd.pts[0].lon;
        } else if (type === 'finish') {
          d = totalKm; lat = rd.pts[rd.pts.length - 1].lat; lon = rd.pts[rd.pts.length - 1].lon; street = '';
        } else {
          var bi = Math.round(finiteNum(m.begin_shape_index, NaN));
          if (shape.length && isFinite(bi)) {
            bi = clamp(bi, 0, shape.length - 1);
            lat = shape[bi].lat; lon = shape[bi].lon;
            d = projectKm(lat, lon, rd);
          } else {
            d = clamp(distBefore, 0, totalKm);
            var p = pointAtKm(rd, d);
            lat = p.lat; lon = p.lon;
          }
        }
        distBefore += finiteNum(m.length, 0);

        // scarta manovre troppo vicine a partenza/arrivo (tranne start/finish)
        if (type !== 'start' && type !== 'finish') {
          if (d < 0.02 || d > totalKm - 0.02) continue;
        }

        var cand = normalizeManeuver({ d: d, lat: lat, lon: lon, type: type, street: street, exit: exit }, totalKm);
        if (!cand) continue;
        var prev = out.length ? out[out.length - 1] : null;
        if (prev) {
          if (cand.type === 'start' && prev.type === 'start') continue;
          if (cand.type === 'finish' && prev.type === 'finish') continue;
          if (cand.type === prev.type && cand.street === prev.street && Math.abs(cand.d - prev.d) < 0.03) continue;
          if (cand.type === 'roundabout' && prev.type === 'roundabout' && Math.abs(cand.d - prev.d) < 0.06) continue;
          if (cand.type === 'finish') {
            // l'arrivo sostituisce l'ultima manovra se praticamente coincidente
            if (prev.type !== 'start' && totalKm - prev.d < 0.015) out.pop();
          }
        }
        out.push(cand);
        lastRoundabout = (type === 'roundabout');
        if (type === 'finish') break;
      }
    });
    if (!out.length) return [];
    if (out[0].type !== 'start') {
      out.unshift(normalizeManeuver({ d: 0, lat: rd.pts[0].lat, lon: rd.pts[0].lon, type: 'start', street: '', exit: null }, totalKm));
    }
    var lastOut = out[out.length - 1];
    if (!sawFinish || lastOut.type !== 'finish') {
      if (lastOut.type === 'finish') out.pop();
      out.push(normalizeManeuver({ d: totalKm, lat: rd.pts[rd.pts.length - 1].lat, lon: rd.pts[rd.pts.length - 1].lon, type: 'finish', street: '', exit: null }, totalKm));
    }
    if (out.length > MAX_CUES) {
      var startCue = out[0], finishCue = out[out.length - 1];
      out = [startCue].concat(out.slice(1, out.length - 1).slice(0, MAX_CUES - 2), [finishCue]);
    }
    return out;
  }

  /* ---------- Fallback geometrico offline (senza nomi strada) ---------- */
  function fromGeometry(rd) {
    var totalKm = rd.totalKm;
    var n = rd.pts.length;
    var ck = rd.cumKm;
    var deltas = new Array(n);
    for (var i = 0; i < n; i++) deltas[i] = 0;
    for (var j = 1; j < n - 1; j++) {
      var km = ck[j];
      if (km <= 0.035 || km >= totalKm - 0.035) continue;
      var a = pointAtKm(rd, km - GEOMETRY_WINDOW_KM);
      var c = pointAtKm(rd, km + GEOMETRY_WINDOW_KM);
      if (!a || !c) continue;
      var b = rd.pts[j];
      var bIn = G.bearingDeg(a, b);
      var bOut = G.bearingDeg(b, c);
      deltas[j] = normAngle(bOut - bIn);
    }
    var peaks = [];
    for (var k = 1; k < n - 1; k++) {
      var d = deltas[k];
      var abs = Math.abs(d);
      if (abs < GEOMETRY_THRESHOLD_DEG) continue;
      if (abs < Math.abs(deltas[k - 1]) || abs < Math.abs(deltas[k + 1])) continue;
      peaks.push({ km: ck[k], delta: d });
    }
    var merged = [];
    for (var q = 0; q < peaks.length; q++) {
      var pk = peaks[q];
      var prevPk = merged.length ? merged[merged.length - 1] : null;
      if (prevPk && pk.km - prevPk.km < GEOMETRY_MERGE_KM) {
        if (Math.abs(pk.delta) > Math.abs(prevPk.delta)) merged[merged.length - 1] = pk;
      } else {
        merged.push(pk);
      }
    }
    var out = [normalizeManeuver({ d: 0, lat: rd.pts[0].lat, lon: rd.pts[0].lon, type: 'start', street: '', exit: null }, totalKm)];
    for (var z = 0; z < merged.length && out.length < MAX_CUES - 1; z++) {
      var ev = merged[z];
      if (ev.km < 0.025 || ev.km > totalKm - 0.025) continue;
      var mag = Math.abs(ev.delta);
      var side = ev.delta > 0 ? 'right' : 'left';
      var type;
      if (mag >= 150) type = 'uturn';
      else if (mag >= 105) type = 'sharp-' + side;
      else if (mag >= 55) type = side;
      else type = 'slight-' + side;
      var p = pointAtKm(rd, ev.km);
      var m = normalizeManeuver({ d: ev.km, lat: p.lat, lon: p.lon, type: type, street: '', exit: null }, totalKm);
      if (m) out.push(m);
    }
    var lastP = rd.pts[rd.pts.length - 1];
    out.push(normalizeManeuver({ d: totalKm, lat: lastP.lat, lon: lastP.lon, type: 'finish', street: '', exit: null }, totalKm));
    return out;
  }

  function storedManeuvers(result) {
    var r = result && result.route;
    if (!r || !Array.isArray(r.maneuvers) || r.maneuvers.length < 2) return null;
    var rd = routeData(result);
    if (!rd) return null;
    var list = normalizeManeuvers(r.maneuvers, rd.totalKm);
    return list.length >= 2 && list[0].type === 'start' && list[list.length - 1].type === 'finish' ? list : null;
  }

  /* Offline: usa le manovre salvate nello snapshot (schema 2) oppure la geometria.
     opts.recompute = true → ricalcola sempre dalla geometria (es. dopo modifica manici). */
  function ensureOffline(result, opts) {
    if (!result || !result.route) return [];
    var r = result.route;
    var recompute = !!(opts && opts.recompute);
    if (!recompute) {
      var stored = storedManeuvers(result);
      if (stored) {
        r.maneuvers = stored;
        if (r.maneuversSource !== 'valhalla' && r.maneuversSource !== 'geometry') r.maneuversSource = 'valhalla';
        return stored;
      }
    }
    var rd = routeData(result);
    if (!rd) { r.maneuvers = []; r.maneuversSource = 'geometry'; return []; }
    var cues = fromGeometry(rd);
    r.maneuvers = cues;
    r.maneuversSource = 'geometry';
    return cues;
  }

  /* Online: Valhalla trace_route sul tracciato finale; fallback geometrico se non disponibile */
  function ensure(result, progressLabel) {
    var r = result && result.route;
    if (!r) return Promise.resolve([]);
    var stored = storedManeuvers(result);
    if (stored && r.maneuversSource === 'valhalla') {
      r.maneuvers = stored;
      return Promise.resolve(stored);
    }
    var rd = routeData(result);
    if (!rd) { r.maneuvers = []; r.maneuversSource = 'geometry'; return Promise.resolve([]); }
    if (!TP.Providers || !TP.Providers.Valhalla || typeof TP.Providers.Valhalla.traceRoute !== 'function') {
      return Promise.resolve(ensureOffline(result, { recompute: true }));
    }
    if (typeof progressLabel === 'function') { try { progressLabel(); } catch (eP) { /* ignora */ } }
    var shape = sampleForTrace(rd);
    return TP.Providers.Valhalla.traceRoute(shape, L()).then(function (data) {
      var rd2 = routeData(result);
      var cues = fromValhalla(data, rd2);
      if (!cues || cues.length < 2) throw new Error('No cues from trace_route');
      r.maneuvers = cues;
      r.maneuversSource = 'valhalla';
      return cues;
    }).catch(function () {
      return ensureOffline(result, { recompute: true });
    });
  }

  /* ---------- Testi e tipi TCX ---------- */
  var BASE_KEY = {
    left: 'cue.left', right: 'cue.right',
    'slight-left': 'cue.slightLeft', 'slight-right': 'cue.slightRight',
    'sharp-left': 'cue.sharpLeft', 'sharp-right': 'cue.sharpRight',
    uturn: 'cue.uturn', straight: 'cue.straight'
  };
  var SHORT_KEY = {
    start: 'cue.short.start', finish: 'cue.short.finish',
    left: 'cue.short.left', right: 'cue.short.right',
    'slight-left': 'cue.short.slightLeft', 'slight-right': 'cue.short.slightRight',
    'sharp-left': 'cue.short.sharpLeft', 'sharp-right': 'cue.short.sharpRight',
    uturn: 'cue.short.uturn', straight: 'cue.short.straight', roundabout: 'cue.short.roundabout'
  };
  var TCX_TYPE = {
    left: 'Left', right: 'Right',
    'slight-left': 'Left', 'slight-right': 'Right',
    'sharp-left': 'Left', 'sharp-right': 'Right',
    straight: 'Straight',
    start: 'Generic', finish: 'Generic', uturn: 'Generic', roundabout: 'Generic'
  };

  function instructionFor(m) {
    var type = m && m.type;
    var street = m && m.street ? m.street : '';
    if (type === 'start') return street ? T('cue.startOn', { street: street }) : T('cue.start');
    if (type === 'finish') return T('cue.finish');
    if (type === 'roundabout') {
      var s = (m.exit && m.exit > 0) ? T('cue.roundaboutExit', { n: m.exit }) : T('cue.roundabout');
      if (street) s += T('cue.toward', { street: street });
      return s;
    }
    var text = T(BASE_KEY[type] || 'cue.straight');
    if (street) text += T('cue.onto', { street: street });
    return text;
  }

  function shortNameFor(m) {
    var key = SHORT_KEY[m && m.type] || 'cue.short.straight';
    var name = cleanText(T(key), 10);
    return name || 'Cue';
  }

  function courseNameFor(result, totalKm) {
    var distStr;
    if (TP.Units && TP.Units.distVal && TP.Units.distUnit) {
      distStr = Math.round(TP.Units.distVal(totalKm)) + TP.Units.distUnit();
    } else {
      distStr = Math.round(totalKm) + 'km';
    }
    var prof = (result.profile && result.profile.label) ? String(result.profile.label) : '';
    var name = cleanText('TP ' + distStr + (prof ? ' ' + prof : ''), 15);
    return name || 'Trackable Path';
  }

  function isoTime(ms) {
    var d = new Date(ms);
    if (!isFinite(d.getTime())) d = new Date(0);
    return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
  }

  function buildTcx(result, opts) {
    opts = opts || {};
    var rd = routeData(result);
    if (!rd) return '';
    var r = result.route || {};
    var cues = storedManeuvers(result);
    if (!cues) cues = fromGeometry(rd);
    var isPoint = result.rideType === 'point' || (result.input && result.input.rideType === 'point');
    var refName = (result.ref && result.ref.name) ? result.ref.name : '';
    var destName = (result.dest && result.dest.name) ? result.dest.name : '';
    var profLabel = (result.profile && result.profile.label) || '';
    var fullTitle = isPoint
      ? 'Trackable Path – ' + refName + ' → ' + destName + ' – ' + rd.totalKm.toFixed(1) + ' km'
      : 'Trackable Path – ' + refName + ' – ' + rd.totalKm.toFixed(1) + ' km';
    var courseName = courseNameFor(result, rd.totalKm);
    var totalSec = finiteNum(r.durationMin, 0) * 60;
    if (!(totalSec > 0)) totalSec = (rd.totalKm / 15) * 3600;
    var startMs = opts.startTime ? new Date(opts.startTime).getTime() : Date.now();
    if (!isFinite(startMs)) startMs = Date.now();
    startMs = Math.floor(startMs / 1000) * 1000;
    function timeAtKm(km) {
      var frac = rd.totalKm > 0 ? clamp(km / rd.totalKm, 0, 1) : 0;
      return isoTime(startMs + Math.round(totalSec * 1000 * frac));
    }

    var out = [];
    out.push('<?xml version="1.0" encoding="UTF-8"?>');
    out.push('<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2 http://www.garmin.com/xmlschemas/TrainingCenterDatabasev2.xsd">');
    out.push('  <Courses>');
    out.push('    <Course>');
    out.push('      <Name>' + escXml(courseName) + '</Name>');

    var first = rd.pts[0], last = rd.pts[rd.pts.length - 1];
    out.push('      <Lap>');
    out.push('        <TotalTimeSeconds>' + totalSec.toFixed(1) + '</TotalTimeSeconds>');
    out.push('        <DistanceMeters>' + (rd.totalKm * 1000).toFixed(1) + '</DistanceMeters>');
    out.push('        <BeginPosition><LatitudeDegrees>' + first.lat.toFixed(6) + '</LatitudeDegrees><LongitudeDegrees>' + first.lon.toFixed(6) + '</LongitudeDegrees></BeginPosition>');
    if (typeof first.ele === 'number') out.push('        <BeginAltitudeMeters>' + first.ele.toFixed(1) + '</BeginAltitudeMeters>');
    out.push('        <EndPosition><LatitudeDegrees>' + last.lat.toFixed(6) + '</LatitudeDegrees><LongitudeDegrees>' + last.lon.toFixed(6) + '</LongitudeDegrees></EndPosition>');
    if (typeof last.ele === 'number') out.push('        <EndAltitudeMeters>' + last.ele.toFixed(1) + '</EndAltitudeMeters>');
    out.push('        <Intensity>Active</Intensity>');
    out.push('      </Lap>');

    out.push('      <Track>');
    var totalPts = rd.pts.length;
    var step = totalPts > MAX_TCX_TRACKPOINTS ? Math.ceil((totalPts - 1) / (MAX_TCX_TRACKPOINTS - 1)) : 1;
    for (var i = 0; i < totalPts; i += step) {
      var p = rd.pts[i], km = rd.cumKm[i];
      out.push('        <Trackpoint>');
      out.push('          <Time>' + timeAtKm(km) + '</Time>');
      out.push('          <Position><LatitudeDegrees>' + p.lat.toFixed(6) + '</LatitudeDegrees><LongitudeDegrees>' + p.lon.toFixed(6) + '</LongitudeDegrees></Position>');
      if (typeof p.ele === 'number') out.push('          <AltitudeMeters>' + p.ele.toFixed(1) + '</AltitudeMeters>');
      out.push('          <DistanceMeters>' + (km * 1000).toFixed(1) + '</DistanceMeters>');
      out.push('        </Trackpoint>');
    }
    if (totalPts > 1 && (totalPts - 1) % step !== 0) {
      var lp = rd.pts[totalPts - 1], lk = rd.cumKm[totalPts - 1];
      out.push('        <Trackpoint>');
      out.push('          <Time>' + timeAtKm(lk) + '</Time>');
      out.push('          <Position><LatitudeDegrees>' + lp.lat.toFixed(6) + '</LatitudeDegrees><LongitudeDegrees>' + lp.lon.toFixed(6) + '</LongitudeDegrees></Position>');
      if (typeof lp.ele === 'number') out.push('          <AltitudeMeters>' + lp.ele.toFixed(1) + '</AltitudeMeters>');
      out.push('          <DistanceMeters>' + (lk * 1000).toFixed(1) + '</DistanceMeters>');
      out.push('        </Trackpoint>');
    }
    out.push('      </Track>');

    var sourceNote = (result.route && result.route.maneuversSource === 'geometry')
      ? 'Approximate cues derived from track geometry (no street names).'
      : 'Turn cues with street names where available.';
    out.push('      <Notes>' + escXml(fullTitle + (profLabel ? ' · ' + profLabel : '') + '. ' + sourceNote + ' Generated by Trackable Path v' + (cfg().version || '') + '. Always verify the route and follow local rules.') + '</Notes>');

    for (var c = 0; c < cues.length; c++) {
      var m = cues[c];
      var lat = m.lat, lon = m.lon, ele = null;
      if (!isFinite(lat) || !isFinite(lon)) {
        var q = pointAtKm(rd, m.d);
        lat = q.lat; lon = q.lon; ele = q.ele;
      } else {
        // quota interpolata dal punto più vicino lungo il percorso
        var qe = pointAtKm(rd, m.d);
        if (qe && typeof qe.ele === 'number') ele = qe.ele;
      }
      var instruction = instructionFor(m);
      out.push('      <CoursePoint>');
      out.push('        <Name>' + escXml(shortNameFor(m)) + '</Name>');
      out.push('        <Time>' + timeAtKm(m.d) + '</Time>');
      out.push('        <Position><LatitudeDegrees>' + Number(lat).toFixed(6) + '</LatitudeDegrees><LongitudeDegrees>' + Number(lon).toFixed(6) + '</LongitudeDegrees></Position>');
      if (typeof ele === 'number' && isFinite(ele)) out.push('        <AltitudeMeters>' + ele.toFixed(1) + '</AltitudeMeters>');
      out.push('        <PointType>' + (TCX_TYPE[m.type] || 'Generic') + '</PointType>');
      out.push('        <Notes>' + escXml(instruction) + '</Notes>');
      out.push('      </CoursePoint>');
    }

    out.push('    </Course>');
    out.push('  </Courses>');
    out.push('</TrainingCenterDatabase>');
    return out.join('\n');
  }

  TP.TurnCues = {
    CUE_TYPES: CUE_TYPES.slice(),
    normalizeManeuvers: normalizeManeuvers,
    normalizeManeuver: normalizeManeuver,
    ensure: ensure,
    ensureOffline: ensureOffline,
    fromValhalla: fromValhalla,
    fromGeometry: function (result) {
      var rd = routeData(result);
      return rd ? fromGeometry(rd) : [];
    },
    instruction: instructionFor,
    shortName: shortNameFor,
    buildTcx: buildTcx,
    _routeData: routeData,
    _decodePolyline6: decodePolyline6,
    _projectKm: projectKm,
    _sampleForTrace: sampleForTrace
  };
})();
