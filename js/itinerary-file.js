/* ============================================================
   Trackable Path v1.41.0 - file locale dell'itinerario
   Snapshot JSON versionato dell'itinerario già calcolato:
   esportazione e importazione senza nuovo routing né ricalcolo.
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  var FORMAT = 'trackable-path-itinerary';
  var SCHEMA_VERSION = 2;
  var MAX_FILE_BYTES = 25 * 1024 * 1024;
  var MAX_POINTS = 45000;
  var MAX_RAW_POINTS = 80000;
  var MAX_MAP_DATA_URL = 14 * 1024 * 1024;
  var MAX_NODES = 500000;
  var GRADE_RE = /^S[0-6]$/;

  function T(k, v) { return TP.I18N ? TP.I18N.t(k, v) : k; }
  function cfg() { return TP.CONFIG || {}; }

  if (TP.I18N && TP.I18N.add) {
    TP.I18N.add({
      'itinerary.boxTitle': { en: 'Local itinerary file', it: 'File itinerario locale' },
      'itinerary.boxSub': {
        en: 'Save the calculated itinerary and reopen it later without recalculating it.',
        it: 'Salva l\'itinerario calcolato e riaprilo in seguito senza ricalcolarlo.'
      },
      'itinerary.boxNote': {
        en: 'Snapshot of the calculated data, not recalculated: roads, restrictions, surfaces and warnings may change; check on site.',
        it: 'Istantanea dei dati calcolati, non ricalcolata: strade, divieti, fondo e avvisi possono cambiare; verifica sul posto.'
      },
      'itinerary.save': { en: 'Save itinerary', it: 'Salva itinerario' },
      'itinerary.open': { en: 'Open itinerary', it: 'Apri itinerario' },
      'itinerary.saveTitle': { en: 'Download this itinerary as a local snapshot file', it: 'Scarica questo itinerario come file snapshot locale' },
      'itinerary.openTitle': { en: 'Open a saved itinerary file without recalculating it', it: 'Apri un file itinerario salvato senza ricalcolarlo' },
      'itinerary.importing': { en: 'Opening the saved itinerary…', it: 'Apro l\'itinerario salvato…' },
      'itinerary.fileType': { en: 'Trackable Path itinerary', it: 'Itinerario Trackable Path' },
      'itinerary.exported': { en: 'File saved: {file}', it: 'File salvato: {file}' },
      'itinerary.cancelled': { en: 'Save cancelled.', it: 'Salvataggio annullato.' },
      'itinerary.imported': { en: 'Itinerary loaded from {file}.', it: 'Itinerario caricato da {file}.' },
      'itinerary.importNoticeTitle': {
        en: 'Saved itinerary loaded (snapshot of {date}).',
        it: 'Itinerario salvato caricato (istantanea del {date}).'
      },
      'itinerary.importNoticeBody': {
        en: 'Data not recalculated: roads, restrictions, surfaces and warnings may have changed. Always check the route on site.',
        it: 'Dati non ricalcolati: strade, divieti, fondo e avvisi possono essere cambiati. Verifica sempre il percorso sul posto.'
      },
      'itinerary.fileDisclaimer': {
        en: 'Snapshot of an itinerary calculated with Trackable Path. Data are not recalculated: roads, restrictions, surfaces and warnings may have changed; check on site.',
        it: 'Istantanea di un itinerario calcolato con Trackable Path. I dati non sono ricalcolati: strade, divieti, fondo e avvisi possono essere cambiati; verifica sul posto.'
      },
      'itinerary.err.invalid': { en: 'Invalid or damaged itinerary file.', it: 'File itinerario non valido o danneggiato.' },
      'itinerary.err.format': { en: 'This file is not a Trackable Path itinerary.', it: 'Il file non è un itinerario di Trackable Path.' },
      'itinerary.err.newer': {
        en: 'This file was created by a newer version of Trackable Path.',
        it: 'Il file è stato creato da una versione più recente di Trackable Path.'
      },
      'itinerary.err.tooBig': { en: 'The file is too large to import.', it: 'Il file è troppo grande per essere importato.' },
      'itinerary.err.missing': { en: 'The file does not contain all the itinerary data.', it: 'Il file non contiene tutti i dati dell\'itinerario.' },
      'itinerary.err.points': { en: 'The track in the itinerary is not valid.', it: 'La traccia nell\'itinerario non è valida.' },
      'itinerary.err.map': { en: 'The map image in the itinerary is not valid.', it: 'L\'immagine della mappa nell\'itinerario non è valida.' },
      'itinerary.err.read': { en: 'Unable to read the selected file.', it: 'Impossibile leggere il file selezionato.' },
      'itinerary.err.export': { en: 'Unable to save the itinerary file.', it: 'Impossibile salvare il file dell\'itinerario.' }
    });
  }

  function fail(code) { var e = new Error(code); e.code = code; throw e; }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function finiteNum(v, def) { var n = Number(v); return (typeof v !== 'boolean' && v !== null && v !== '' && isFinite(n)) ? n : def; }
  function finiteOrNull(v) { if (v === null || v === undefined || v === '') return null; var n = Number(v); return (typeof v !== 'boolean' && isFinite(n)) ? n : null; }
  function str(v, max) {
    var s = (v === null || v === undefined) ? '' : String(v);
    return s.length > max ? s.slice(0, max) : s;
  }
  function nullableStr(v, max) { return (v === null || v === undefined) ? null : str(v, max); }
  function isGrade(g) { return typeof g === 'string' && GRADE_RE.test(g); }
  function allowedGrades(raw) {
    if (!Array.isArray(raw)) return [];
    var seen = {}, out = [];
    raw.forEach(function (g) { if (isGrade(g) && !seen[g]) { seen[g] = true; out.push(g); } });
    return out;
  }
  function round(v, dec) { var p = Math.pow(10, dec); return Math.round(v * p) / p; }

  function cloneNode(v, depth, budget) {
    if (v === null) return null;
    var t = typeof v;
    if (t === 'string') return v.length > 5000 ? v.slice(0, 5000) : v;
    if (t === 'number') return isFinite(v) ? v : null;
    if (t === 'boolean') return v;
    if (t !== 'object') return undefined;
    if (budget.count++ > MAX_NODES) fail('tooBig');
    if (depth > 14) return null;
    if (Array.isArray(v)) {
      if (v.length > MAX_RAW_POINTS) fail('tooBig');
      var arr = [];
      for (var i = 0; i < v.length; i++) {
        var cv = cloneNode(v[i], depth + 1, budget);
        if (cv !== undefined) arr.push(cv);
      }
      return arr;
    }
    var out = {};
    Object.keys(v).forEach(function (k) {
      if (k === '__proto__' || k === 'prototype' || k === 'constructor') return;
      var cv = cloneNode(v[k], depth + 1, budget);
      if (cv !== undefined) out[k] = cv;
    });
    return out;
  }
  function safeClone(v) {
    var budget = { count: 0 };
    var out = cloneNode(v, 0, budget);
    return out === undefined ? null : out;
  }

  function normalizePoints(raw) {
    if (!Array.isArray(raw)) fail('points');
    if (raw.length < 4 || raw.length > MAX_POINTS) fail('points');
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var p = raw[i], lat, lon, ele, d;
      if (Array.isArray(p)) {
        if (p.length < 4) fail('points');
        lat = Number(p[0]); lon = Number(p[1]); ele = Number(p[2]); d = Number(p[3]);
      } else if (isObj(p)) {
        lat = Number(p.lat); lon = Number(p.lon); ele = Number(p.ele); d = Number(p.d);
      } else fail('points');
      if (!isFinite(lat) || !isFinite(lon) || !isFinite(ele) || !isFinite(d) ||
          lat < -90 || lat > 90 || lon < -180 || lon > 180 || ele < -2000 || ele > 12000 || d < 0) fail('points');
      out.push({ lat: lat, lon: lon, ele: ele, d: d });
    }
    if (!(out[out.length - 1].d > out[0].d)) fail('points');
    return out;
  }

  function compactPoints(points) {
    var pts = normalizePoints(points);
    return pts.map(function (p) { return [round(p.lat, 7), round(p.lon, 7), round(p.ele, 1), round(p.d, 1)]; });
  }

  function normalizeRef(raw, required) {
    if (!isObj(raw)) { if (required) fail('missing'); return null; }
    var name = str(raw.name, 140).trim();
    var lat = Number(raw.lat), lon = Number(raw.lon);
    if (!name || !isFinite(lat) || !isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      if (required) fail('missing');
      return null;
    }
    return { name: name, lat: lat, lon: lon };
  }

  function normalizeInput(raw, result) {
    raw = isObj(raw) ? raw : {};
    var route = (result && result.route) || {};
    var ref = (result && result.ref) || {};
    var dest = (result && result.dest) || {};
    var km = finiteNum(raw.distanceKm, finiteNum(route.km, 0));
    if (!(km > 0) || km > 2000) fail('missing');
    var rideType = (raw.rideType === 'point' || (result && result.rideType === 'point')) ? 'point' : 'loop';
    var bikeType = str(raw.bikeType, 30) || 'gravel';
    var difficulty = str(raw.difficulty, 30) || str(route.difficultyKey, 30) || 'medio';
    var allowed = Array.isArray(raw.techScaleAllowed) ? allowedGrades(raw.techScaleAllowed)
      : (route.scaleLimit && Array.isArray(route.scaleLimit.allowed) ? allowedGrades(route.scaleLimit.allowed) : []);
    return {
      refText: str(raw.refText, 110) || str(ref.name, 110),
      destText: rideType === 'point' ? (str(raw.destText, 110) || str(dest.name, 110)) : str(raw.destText, 110),
      zoneText: str(raw.zoneText, 300),
      bikeType: bikeType,
      distanceKm: km,
      difficulty: difficulty,
      rideType: rideType,
      techScaleAllowed: allowed,
      cleanSpurs: raw.cleanSpurs !== false
    };
  }

  function normalizeSurfaces(raw, km) {
    var s = isObj(raw) ? raw : {};
    var segs = [];
    if (Array.isArray(s.segments)) {
      s.segments.forEach(function (it) {
        if (!isObj(it)) return;
        var f = finiteNum(it.fromKm, NaN), t = finiteNum(it.toKm, NaN);
        if (!isFinite(f) || !isFinite(t) || t <= f) return;
        f = Math.max(0, Math.min(km, f)); t = Math.max(0, Math.min(km, t));
        if (!(t > f + 1e-9)) return;
        var cat = (it.cat === 'unpaved' || it.cat === 'other') ? it.cat : 'paved';
        segs.push({ fromKm: round(f, 4), toKm: round(t, 4), cat: cat });
      });
    }
    var detail = isObj(s.detail) ? safeClone(s.detail) : {};
    return {
      pavedKm: finiteNum(s.pavedKm, 0), unpavedKm: finiteNum(s.unpavedKm, 0), otherKm: finiteNum(s.otherKm, 0),
      pavedPct: finiteNum(s.pavedPct, 0), unpavedPct: finiteNum(s.unpavedPct, 0), otherPct: finiteNum(s.otherPct, 0),
      detail: isObj(detail) ? detail : {}, segments: segs
    };
  }

  function normalizeTraffic(raw, km) {
    var t = isObj(raw) ? raw : {};
    var segs = [];
    if (Array.isArray(t.segments)) {
      t.segments.forEach(function (it) {
        if (!isObj(it)) return;
        var f = finiteNum(it.fromKm, NaN), e = finiteNum(it.toKm, NaN);
        if (!isFinite(f) || !isFinite(e) || e <= f) return;
        f = Math.max(0, Math.min(km, f)); e = Math.max(0, Math.min(km, e));
        if (!(e > f + 1e-9)) return;
        segs.push({
          fromKm: round(f, 4), toKm: round(e, 4), cls: str(it.cls, 20) || 'quiet',
          cyc: finiteNum(it.cyc, 0), net: finiteNum(it.net, 0), track: finiteNum(it.track, 0), highway: str(it.highway, 60)
        });
      });
    }
    var highways = isObj(t.highways) ? safeClone(t.highways) : {};
    return {
      busyKm: finiteNum(t.busyKm, 0), busyPct: finiteNum(t.busyPct, 0), mediumKm: finiteNum(t.mediumKm, 0), mediumPct: finiteNum(t.mediumPct, 0),
      quietPct: finiteNum(t.quietPct, 0), cyclewayPct: finiteNum(t.cyclewayPct, 0), cycleNetPct: finiteNum(t.cycleNetPct, 0),
      highways: isObj(highways) ? highways : {}, segments: segs
    };
  }

  function normalizeTechScale(raw, km) {
    var t = isObj(raw) ? raw : {};
    var segs = [];
    if (Array.isArray(t.segments)) {
      t.segments.forEach(function (it) {
        if (!isObj(it)) return;
        var f = finiteNum(it.fromKm, NaN), e = finiteNum(it.toKm, NaN);
        if (!isFinite(f) || !isFinite(e) || e <= f) return;
        f = Math.max(0, Math.min(km, f)); e = Math.max(0, Math.min(km, e));
        if (!(e > f + 1e-9)) return;
        segs.push({ fromKm: round(f, 4), toKm: round(e, 4), grade: isGrade(it.grade) ? it.grade : null });
      });
    }
    var kmByGrade = { S0: 0, S1: 0, S2: 0, S3: 0, S4: 0, S5: 0, S6: 0, ND: 0 };
    if (isObj(t.kmByGrade)) {
      Object.keys(kmByGrade).forEach(function (k) { kmByGrade[k] = finiteNum(t.kmByGrade[k], 0); });
    } else {
      segs.forEach(function (s) { kmByGrade[s.grade || 'ND'] += (s.toKm - s.fromKm); });
    }
    var available = !!t.available;
    if (!segs.length) {
      available = false;
      if (km > 0) segs.push({ fromKm: 0, toKm: round(km, 4), grade: null });
      kmByGrade = { S0: 0, S1: 0, S2: 0, S3: 0, S4: 0, S5: 0, S6: 0, ND: finiteNum(km, 0) };
    }
    var reason = nullableStr(t.reason, 30);
    if (!available && reason !== 'not-allowed' && reason !== 'osm-unavailable') reason = 'unclassified';
    var totalKm = finiteNum(t.totalKm, km);
    var classifiedKm = finiteNum(t.classifiedKm, 0);
    return {
      applicable: t.applicable !== false, available: available, reason: available ? null : reason,
      engine: nullableStr(t.engine, 30), source: str(t.source, 40) || 'snapshot',
      allowedScales: allowedGrades(t.allowedScales),
      totalKm: available ? round(totalKm, 4) : round(km, 4),
      classifiedKm: available ? round(classifiedKm, 4) : 0,
      unclassifiedKm: available ? finiteNum(t.unclassifiedKm, 0) : round(km, 4),
      segments: segs, kmByGrade: kmByGrade
    };
  }

  function normalizeTerrainSegments(raw, alertIndex, alert, maxKm) {
    var out = [];
    if (!Array.isArray(raw)) return out;
    raw.forEach(function (it) {
      if (!isObj(it)) return;
      var f = finiteNum(it.fromKm, NaN), t = finiteNum(it.toKm, NaN);
      if (!isFinite(f) || !isFinite(t) || t <= f) return;
      f = Math.max(0, Math.min(maxKm, f)); t = Math.max(0, Math.min(maxKm, t));
      if (!(t > f + 1e-9)) return;
      out.push({ fromKm: round(f, 4), toKm: round(t, 4) });
    });
    return out;
  }

  function normalizeTerrain(raw, km) {
    var t = isObj(raw) ? raw : {};
    var status = t.status === 'ok' ? 'ok' : 'unavailable';
    if (status !== 'ok') return { status: status, alerts: [], segments: [] };
    var alerts = [], rawToNew = {};
    if (Array.isArray(t.alerts)) {
      if (t.alerts.length > 500) fail('tooBig');
      t.alerts.forEach(function (a, idx) {
        if (!isObj(a)) return;
        var type = str(a.type, 40);
        if (!type) return;
        var segs = normalizeTerrainSegments(a.segments, idx, a, km);
        if (!segs.length) return;
        var total = finiteNum(a.km, 0);
        if (!(total > 0)) total = segs.reduce(function (sum, s) { return sum + (s.toKm - s.fromKm); }, 0);
        var detail = nullableStr(a.detail, 200);
        rawToNew[idx] = alerts.length;
        alerts.push({ index: alerts.length, type: type, severity: a.severity === 'warn' ? 'warn' : 'info', detail: detail, km: round(Math.max(0, total), 4), segments: segs });
      });
    }
    // L'ordine degli avvisi è già warn prima, poi per prima occorrenza (come _buildTerrainAlerts).
    var flat = [];
    if (Array.isArray(t.segments)) {
      t.segments.forEach(function (s) {
        if (!isObj(s)) return;
        var rawAi = Math.round(finiteNum(s.alertIndex, -1));
        if (!Object.prototype.hasOwnProperty.call(rawToNew, rawAi)) return;
        var ai = rawToNew[rawAi];
        var f = finiteNum(s.fromKm, NaN), e = finiteNum(s.toKm, NaN);
        if (!isFinite(f) || !isFinite(e) || e <= f) return;
        f = Math.max(0, Math.min(km, f)); e = Math.max(0, Math.min(km, e));
        if (!(e > f + 1e-9)) return;
        var a = alerts[ai];
        flat.push({ alertIndex: ai, type: a.type, severity: a.severity, detail: a.detail, fromKm: round(f, 4), toKm: round(e, 4) });
      });
    }
    if (!flat.length) {
      alerts.forEach(function (a, ai) {
        a.segments.forEach(function (s) {
          flat.push({ alertIndex: ai, type: a.type, severity: a.severity, detail: a.detail, fromKm: s.fromKm, toKm: s.toKm });
        });
      });
    }
    return { status: 'ok', alerts: alerts, segments: flat };
  }

  function normalizeWaypoints(raw) {
    if (!Array.isArray(raw) || raw.length < 1 || raw.length > 500) fail('missing');
    return raw.map(function (w, i) {
      if (!isObj(w)) fail('missing');
      var lat = Number(w.lat), lon = Number(w.lon), km = Number(w.km);
      if (!isFinite(lat) || !isFinite(lon) || !isFinite(km) || lat < -90 || lat > 90 || lon < -180 || lon > 180) fail('missing');
      var kind = (w.kind === 'start' || w.kind === 'end' || w.kind === 'via') ? w.kind : 'via';
      return {
        seq: Math.max(1, Math.round(finiteNum(w.seq, i + 1))),
        kind: kind, km: round(Math.max(0, km), 4), lat: lat, lon: lon,
        ele: finiteOrNull(w.ele), name: str(w.name, 140), zone: nullableStr(w.zone, 140)
      };
    });
  }

  function normalizeScaleLimit(raw) {
    var s = isObj(raw) ? raw : {};
    return { allowed: allowedGrades(s.allowed), verified: !!s.verified, status: str(s.status, 30) || 'unverified' };
  }

  function normalizeEditRes(raw, rideType) {
    if (raw === null || raw === undefined) {
      if (rideType === 'loop') fail('missing');
      return null;
    }
    if (!isObj(raw)) fail('missing');
    var clean = safeClone(raw);
    if (!isObj(clean) || !isObj(clean.stats)) fail('missing');
    var stats = clean.stats;
    ['surfaceSegments', 'trafficSegments', 'mtbScaleSegments', 'waySegments'].forEach(function (k) {
      if (stats[k] !== undefined && !Array.isArray(stats[k])) fail('missing');
      if (!Array.isArray(stats[k])) stats[k] = [];
    });
    if (clean.points !== undefined) {
      if (!Array.isArray(clean.points) || clean.points.length > MAX_RAW_POINTS) fail('points');
      for (var i = 0; i < clean.points.length; i++) {
        var p = clean.points[i];
        if (!isObj(p) || !isFinite(Number(p.lat)) || !isFinite(Number(p.lon))) fail('points');
      }
    }
    return clean;
  }

  function wayIdsFromResult(result) {
    var ids = [], seen = {};
    function add(list) {
      if (!Array.isArray(list)) return;
      list.forEach(function (s) {
        if (!s) return;
        var id = (s.wayId === null || s.wayId === undefined) ? '' : String(s.wayId).trim();
        if (/^\d+$/.test(id) && id !== '0' && !seen[id]) { seen[id] = true; ids.push(id); }
      });
    }
    var er = result && result._editRes;
    if (er) {
      if (er._scaleData) add(er._scaleData.waySegments);
      if (er.stats) add(er.stats.waySegments);
    }
    return ids;
  }

  function snapshotWayTags(result) {
    var ids = wayIdsFromResult(result);
    if (!ids.length || !TP.Providers || !TP.Providers.OSM || typeof TP.Providers.OSM._wayTagsSnapshot !== 'function') return {};
    try { return TP.Providers.OSM._wayTagsSnapshot(ids) || {}; } catch (e) { return {}; }
  }

  function cleanWayTags(raw) {
    var out = {};
    if (!isObj(raw)) return out;
    var keys = Object.keys(raw).slice(0, 2000);
    keys.forEach(function (id) {
      if (!/^\d+$/.test(id) || id === '0') return;
      var v = raw[id];
      if (!isObj(v)) return;
      var o = {
        mtbScale: isGrade(v.mtbScale) ? v.mtbScale : null,
        smoothness: nullableStr(v.smoothness, 80),
        tracktype: nullableStr(v.tracktype, 80),
        surface: nullableStr(v.surface, 80),
        ford: nullableStr(v.ford, 80),
        sacScale: nullableStr(v.sacScale, 120),
        seasonal: nullableStr(v.seasonal, 120),
        accessConditional: nullableStr(v.accessConditional, 200),
        bicycle: nullableStr(v.bicycle, 80)
      };
      out[id] = o;
    });
    return out;
  }

  function normalizeMap(raw) {
    if (!isObj(raw)) fail('map');
    var url = raw.dataUrl;
    var prefix = 'data:image/png;base64,';
    if (typeof url !== 'string' || url.indexOf(prefix) !== 0 || url.length > MAX_MAP_DATA_URL) fail('map');
    var b64 = url.slice(prefix.length);
    if (b64.length < 8 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) fail('map');
    var w = Math.round(Number(raw.width)), h = Math.round(Number(raw.height));
    if (!isFinite(w) || !isFinite(h) || w < 1 || h < 1 || w > 10000 || h > 10000) fail('map');
    return {
      dataUrl: url, width: w, height: h,
      attribution: str(raw.attribution, 500), tileSource: str(raw.tileSource, 300)
    };
  }

  function buildSnapshot(result, opts) {
    opts = opts || {};
    if (!result || !isObj(result) || !isObj(result.route)) fail('missing');
    var route = result.route;
    var km = finiteNum(route.km, NaN);
    if (!isFinite(km) || km <= 0) fail('missing');
    var input = normalizeInput(result.input, result);
    var rideType = result.rideType === 'point' || input.rideType === 'point' ? 'point' : 'loop';
    var profile = isObj(result.profile) ? result.profile : {};
    var form = isObj(opts.form) ? opts.form : {};
    var custom = input.bikeType === 'custom' || !!profile.custom;
    var map = normalizeMap(isObj(opts.map) ? opts.map : {});
    var waypoints = normalizeWaypoints(route.waypoints || []);
    var editRes = result._editRes ? normalizeEditRes(result._editRes, rideType) : null;
    if (rideType === 'loop' && !editRes) fail('missing');
    var terrain = safeClone(route.terrain || { status: 'unavailable', alerts: [], segments: [] }) || { status: 'unavailable', alerts: [], segments: [] };
    var maneuvers = (TP.TurnCues && Array.isArray(route.maneuvers)) ? TP.TurnCues.normalizeManeuvers(route.maneuvers, km) : [];
    var maneuversSource = '';
    if (maneuvers.length) maneuversSource = (route.maneuversSource === 'valhalla') ? 'valhalla' : 'geometry';
    var savedAt = (typeof opts.savedAt === 'string' && opts.savedAt) ? opts.savedAt : new Date().toISOString();
    var snapshot = {
      format: FORMAT,
      schemaVersion: SCHEMA_VERSION,
      appVersion: str((cfg().version) || '', 30),
      savedAt: savedAt,
      disclaimer: T('itinerary.fileDisclaimer'),
      input: input,
      form: {
        customBikeName: str(form.customBikeName, 60) || (custom ? str(profile.label, 60) : ''),
        customBikePct: str(form.customBikePct, 10) || (custom && isFinite(Number(profile.unpavedPct)) ? String(Number(profile.unpavedPct)) : '')
      },
      rideType: rideType,
      ref: normalizeRef(result.ref, true),
      dest: rideType === 'point' ? normalizeRef(result.dest, true) : null,
      zones: Array.isArray(result.zones) ? safeClone(result.zones) : [],
      profile: {
        key: input.bikeType, custom: custom, name: str(profile.label, 80),
        unpavedPct: finiteOrNull(profile.unpavedPct)
      },
      requestedBand: {
        key: str((result.requestedBand && result.requestedBand.key) || input.difficulty, 30),
        label: str(result.requestedBand && result.requestedBand.label, 80)
      },
      notices: Array.isArray(result.notices) ? safeClone(result.notices) : [],
      baseNotices: Array.isArray(result._baseNotices) ? safeClone(result._baseNotices) : [],
      editRes: editRes,
      wayTags: snapshotWayTags(result),
      route: {
        rideType: route.rideType === 'point' ? 'point' : 'loop',
        km: km,
        lengthM: finiteNum(route.lengthM, km * 1000),
        durationMin: finiteNum(route.durationMin, 0),
        dPlus: finiteNum(route.dPlus, 0),
        dPlusPerKm: finiteNum(route.dPlusPerKm, 0),
        auxGain: finiteNum(route.auxGain, 0),
        eleMin: finiteOrNull(route.eleMin), eleMax: finiteOrNull(route.eleMax),
        difficultyKey: str(route.difficultyKey, 30) || input.difficulty,
        requestedDifficultyKey: str(route.requestedDifficultyKey, 30) || input.difficulty,
        orientation: str(route.orientation, 8),
        directionLabel: str(route.directionLabel, 40),
        score: finiteOrNull(route.score),
        breakdown: safeClone(route.breakdown || {}),
        surfaces: safeClone(route.surfaces || {}),
        traffic: safeClone(route.traffic || {}),
        zones: safeClone(route.zones || []),
        anchors: safeClone(route.anchors || []),
        cleanup: safeClone(route.cleanup),
        cleanPriority: safeClone(route.cleanPriority),
        techScale: safeClone(route.techScale || {}),
        scaleLimit: safeClone(route.scaleLimit || {}),
        engine: str(route.engine, 30),
        fallbackUsed: !!route.fallbackUsed,
        engineSwitched: !!route.engineSwitched,
        brouterResumes: finiteNum(route.brouterResumes, 0),
        waypoints: waypoints,
        validations: safeClone(route.validations || {}),
        terrain: terrain,
        maneuvers: maneuvers,
        maneuversSource: maneuversSource,
        manualEdit: safeClone(route.manualEdit),
        points: compactPoints(route.points10m)
      },
      map: map
    };
    return snapshot;
  }

  function serialize(result, opts) {
    return JSON.stringify(buildSnapshot(result, opts));
  }

  function normalizeStoredManeuvers(raw, km) {
    if (raw === undefined || raw === null) return [];
    if (!Array.isArray(raw) || raw.length > 500) fail('missing');
    if (!TP.TurnCues || typeof TP.TurnCues.normalizeManeuver !== 'function') fail('missing');
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var m = TP.TurnCues.normalizeManeuver(raw[i], km);
      if (!m) fail('missing');
      out.push(m);
    }
    return out;
  }

  function normalizeRoute(raw, ctx) {
    if (!isObj(raw)) fail('missing');
    var km = finiteNum(raw.km, NaN);
    if (!isFinite(km) || km <= 0 || km > 2000) fail('missing');
    var points = normalizePoints(raw.points);
    var waypoints = normalizeWaypoints(raw.waypoints);
    var maneuvers = normalizeStoredManeuvers(raw.maneuvers, km);
    var maneuversSource = '';
    if (maneuvers.length) maneuversSource = (raw.maneuversSource === 'valhalla') ? 'valhalla' : 'geometry';
    var zones = [];
    if (Array.isArray(raw.zones)) {
      raw.zones.forEach(function (z) {
        if (!isObj(z)) return;
        var name = str(z.name, 140);
        if (!name) return;
        var clean = safeClone(z);
        if (isObj(clean)) { clean.name = name; clean.kmInside = finiteNum(z.kmInside, 0); zones.push(clean); }
      });
    }
    var techScale = normalizeTechScale(raw.techScale, km);
    return {
      rideType: raw.rideType === 'point' ? 'point' : 'loop',
      km: km, lengthM: finiteNum(raw.lengthM, km * 1000), durationMin: finiteNum(raw.durationMin, 0),
      dPlus: finiteNum(raw.dPlus, 0), dPlusPerKm: finiteNum(raw.dPlusPerKm, 0), auxGain: finiteNum(raw.auxGain, 0),
      eleMin: finiteOrNull(raw.eleMin), eleMax: finiteOrNull(raw.eleMax),
      difficultyKey: str(raw.difficultyKey, 30) || ctx.difficulty,
      requestedDifficultyKey: str(raw.requestedDifficultyKey, 30) || ctx.difficulty,
      orientation: str(raw.orientation, 8), directionLabel: str(raw.directionLabel, 40),
      score: finiteOrNull(raw.score),
      breakdown: isObj(raw.breakdown) ? safeClone(raw.breakdown) : {},
      surfaces: normalizeSurfaces(raw.surfaces, km),
      traffic: normalizeTraffic(raw.traffic, km),
      zones: zones,
      anchors: Array.isArray(raw.anchors) ? safeClone(raw.anchors) : [],
      cleanup: raw.cleanup === null || raw.cleanup === undefined ? null : safeClone(raw.cleanup),
      cleanPriority: raw.cleanPriority === null || raw.cleanPriority === undefined ? null : safeClone(raw.cleanPriority),
      techScale: techScale,
      scaleLimit: normalizeScaleLimit(raw.scaleLimit),
      engine: str(raw.engine, 30),
      fallbackUsed: !!raw.fallbackUsed, engineSwitched: !!raw.engineSwitched,
      brouterResumes: finiteNum(raw.brouterResumes, 0),
      waypoints: waypoints,
      validations: isObj(raw.validations) ? safeClone(raw.validations) : { distanceWithinTolerance: false, closedLoop: false, waypointsSpacingOk: false, warnings: [] },
      terrain: normalizeTerrain(raw.terrain, km),
      maneuvers: maneuvers,
      maneuversSource: maneuversSource,
      manualEdit: raw.manualEdit === null || raw.manualEdit === undefined ? null : safeClone(raw.manualEdit),
      points: points
    };
  }

  function parse(text) {
    if (typeof text !== 'string' || !text.length) fail('invalid');
    if (text.length > MAX_FILE_BYTES) fail('tooBig');
    var raw;
    try { raw = JSON.parse(text); } catch (e) { fail('invalid'); }
    if (!isObj(raw)) fail('invalid');
    if (raw.format !== FORMAT) fail('format');
    var ver = Number(raw.schemaVersion);
    if (!isFinite(ver) || ver < 1) fail('format');
    if (ver > SCHEMA_VERSION) fail('newer');
    if (ver !== 1 && ver !== SCHEMA_VERSION) fail('format');
    if (typeof raw.savedAt !== 'string' || raw.savedAt.length > 40 || !isFinite(new Date(raw.savedAt).getTime())) fail('missing');
    if (!isObj(raw.route)) fail('missing');
    var input = normalizeInput(raw.input, null);
    if (!Array.isArray(raw.route.points)) fail('points');
    var ctx = { difficulty: input.difficulty };
    var route = normalizeRoute(raw.route, ctx);
    if (input.rideType === 'point' && route.rideType !== 'point') route.rideType = 'point';
    var ref = normalizeRef(raw.ref, true);
    var dest = normalizeRef(raw.dest, input.rideType === 'point');
    if (input.rideType === 'loop') dest = null;
    var profileRaw = isObj(raw.profile) ? raw.profile : {};
    var custom = input.bikeType === 'custom' || !!profileRaw.custom;
    var profile = {
      key: input.bikeType, custom: custom,
      name: str(profileRaw.name, 80) || str(raw.form && raw.form.customBikeName, 80),
      unpavedPct: finiteOrNull(profileRaw.unpavedPct)
    };
    var requestedBand = {
      key: str(raw.requestedBand && raw.requestedBand.key, 30) || input.difficulty,
      label: str(raw.requestedBand && raw.requestedBand.label, 80)
    };
    var zones = Array.isArray(raw.zones) ? safeClone(raw.zones) : [];
    if (!Array.isArray(zones)) zones = [];
    var notices = Array.isArray(raw.notices) ? safeClone(raw.notices).slice(0, 100) : [];
    var baseNotices = Array.isArray(raw.baseNotices) ? safeClone(raw.baseNotices).slice(0, 100) : [];
    var editRes = normalizeEditRes(raw.editRes, input.rideType);
    if (input.rideType === 'point' && raw.editRes) editRes = null;
    var map = normalizeMap(raw.map);
    return {
      format: FORMAT, schemaVersion: ver,
      appVersion: str(raw.appVersion, 30),
      savedAt: raw.savedAt,
      disclaimer: str(raw.disclaimer, 600),
      input: input,
      form: {
        customBikeName: str(raw.form && raw.form.customBikeName, 60),
        customBikePct: str(raw.form && raw.form.customBikePct, 10)
      },
      rideType: input.rideType,
      ref: ref, dest: dest, zones: zones,
      profile: profile, requestedBand: requestedBand,
      notices: notices, baseNotices: baseNotices,
      editRes: editRes, wayTags: cleanWayTags(raw.wayTags),
      route: route, map: map
    };
  }

  function currentProfileFor(parsed) {
    var C = cfg();
    var key = parsed.input.bikeType;
    if (parsed.profile.custom || key === 'custom') {
      var name = parsed.profile.name || parsed.form.customBikeName || '';
      var pct = parsed.profile.unpavedPct;
      if (!(typeof pct === 'number' && pct >= 0 && pct <= 100)) pct = Number(parsed.form.customBikePct);
      if (!(isFinite(pct) && pct >= 0 && pct <= 100)) pct = 30;
      if (typeof C.buildCustomProfile === 'function') return C.buildCustomProfile({ name: name, unpavedPct: pct });
      return { custom: true, label: name || 'Custom', unpavedPct: pct, allowedScales: allowedGrades(parsed.route.scaleLimit.allowed) };
    }
    if (C.profiles && C.profiles[key]) return C.profiles[key];
    return { label: parsed.profile.name || key, allowedScales: allowedGrades(parsed.route.scaleLimit.allowed) };
  }

  function resultFromParsed(parsed) {
    var C = cfg();
    var profile = currentProfileFor(parsed);
    var route = parsed.route;
    var pts = route.points;
    route.points10m = pts;
    delete route.points;
    // Etichette e profilo dipendono dalla lingua attiva: si ricostruiscono dai dati correnti.
    var diff = C.difficulty && C.difficulty[route.difficultyKey];
    if (diff && diff.label) route.difficultyLabel = diff.label;
    else route.difficultyLabel = route.difficultyKey;
    var reqDiff = C.difficulty && C.difficulty[route.requestedDifficultyKey];
    route.requestedDifficultyLabel = (reqDiff && reqDiff.label) || parsed.requestedBand.label || route.requestedDifficultyKey;
    var dirs = C.strings && C.strings.directions;
    if (dirs && (route.orientation === 'CW' || route.orientation === 'CCW')) route.directionLabel = dirs[route.orientation] || route.directionLabel;
    route.rawPoints = (parsed.editRes && Array.isArray(parsed.editRes.points) && parsed.editRes.points.length) ? parsed.editRes.points : pts;
    try {
      if (TP.Geo && typeof TP.Geo.analyzeGeometry === 'function') {
        route.geometry = TP.Geo.analyzeGeometry(pts, { simplifyStepM: C.planner && C.planner.geometrySimplifyStepM });
      }
    } catch (eGeo) {
      route.geometry = null;
    }
    if (!route.geometry) fail('points');
    var band = (C.difficulty && C.difficulty[parsed.input.difficulty]) || parsed.requestedBand || null;
    var result = {
      input: parsed.input,
      rideType: parsed.rideType,
      ref: parsed.ref,
      dest: parsed.dest,
      zones: parsed.zones,
      notices: parsed.notices,
      profile: profile,
      requestedBand: band,
      route: route,
      _editRes: parsed.editRes,
      _baseNotices: parsed.baseNotices.slice(),
      _terrainComputed: true,
      _importedSnapshot: {
        savedAt: parsed.savedAt,
        appVersion: parsed.appVersion,
        schemaVersion: parsed.schemaVersion,
        fileName: ''
      },
      _importedForm: parsed.form
    };
    if (parsed.wayTags && TP.Providers && TP.Providers.OSM && typeof TP.Providers.OSM._seedWayTags === 'function') {
      try { TP.Providers.OSM._seedWayTags(parsed.wayTags); } catch (eSeed) { /* ignora */ }
    }
    return result;
  }

  function load(text) {
    var parsed = parse(text);
    var result = resultFromParsed(parsed);
    return { result: result, map: parsed.map, meta: result._importedSnapshot };
  }

  TP.ItineraryFile = {
    FORMAT: FORMAT,
    SCHEMA_VERSION: SCHEMA_VERSION,
    MAX_FILE_BYTES: MAX_FILE_BYTES,
    MAX_POINTS: MAX_POINTS,
    buildSnapshot: buildSnapshot,
    serialize: serialize,
    parse: parse,
    load: load,
    _normalizeMap: normalizeMap,
    _cleanWayTags: cleanWayTags
  };
})();
