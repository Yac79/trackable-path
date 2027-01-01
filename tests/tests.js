/* Test unitari di base – nessuna rete richiesta */
(function () {
  'use strict';
  var G = window.TP.Geo, C = window.TP.CONFIG;
  var results = [];

  function ok(name, cond, info) { results.push({ name: name, pass: !!cond, info: info === undefined ? '' : String(info) }); }
  function approx(a, b, tol) { return Math.abs(a - b) <= (tol === undefined ? 1e-6 : tol); }
  function section(title) { results.push({ section: title }); }

  /* ---------- geo: distanza e azimut ---------- */
  section('Geometria di base');
  ok('distanza 1° di latitudine ≈ 111,2 km', approx(G.distanceM({ lat: 0, lon: 0 }, { lat: 1, lon: 0 }), 111195, 250), G.distanceM({ lat: 0, lon: 0 }, { lat: 1, lon: 0 }).toFixed(1));
  ok('distanza 1° di longitudine all’equatore ≈ 111,2 km', approx(G.distanceM({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }), 111195, 250));
  ok('distanza zero su punto identico', G.distanceM({ lat: 45.3, lon: 11.3 }, { lat: 45.3, lon: 11.3 }) === 0);
  ok('azimut nord = 0', approx(G.bearingDeg({ lat: 0, lon: 0 }, { lat: 1, lon: 0 }), 0, 1e-6));
  ok('azimut est = 90', approx(G.bearingDeg({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }), 90, 1e-6));
  ok('azimut sud = 180', approx(G.bearingDeg({ lat: 0, lon: 0 }, { lat: -1, lon: 0 }), 180, 1e-6));
  ok('azimut ovest = 270', approx(G.bearingDeg({ lat: 0, lon: 0 }, { lat: 0, lon: -1 }), 270, 1e-6));

  /* ---------- geo: ricampionamento 10 m ---------- */
  section('Ricampionamento a passo costante');
  (function () {
    var pts = [];
    var baseLat = 45.3, totalM = 1005;
    for (var i = 0; i <= 30; i++) {
      var f = i / 30;
      pts.push({ lat: baseLat + (totalM * f) / 111195, lon: 11.38, ele: 10 + 100 * f });
    }
    var res = G.resamplePath(pts, 10);
    var maxErr = 0, minD = Infinity, maxD = 0;
    for (var k = 1; k < res.length; k++) {
      var d = G.distanceM(res[k - 1], res[k]);
      minD = Math.min(minD, d); maxD = Math.max(maxD, d);
      maxErr = Math.max(maxErr, Math.abs(d - 10));
    }
    var expectedSteps = Math.round(G.totalLengthM(pts) / 10);
    ok('numero di punti = passi + 1', res.length === expectedSteps + 1, res.length + ' punti');
    ok('primo punto = partenza, ultimo = arrivo', G.distanceM(res[0], pts[0]) < 1e-6 && G.distanceM(res[res.length - 1], pts[pts.length - 1]) < 1e-3);
    ok('passo medio ~10 m (errore max < 0,1 m)', maxErr < 0.1, 'min ' + minD.toFixed(3) + ' max ' + maxD.toFixed(3));
    ok('prima quota = 10', approx(res[0].ele, 10, 0.01), res[0].ele);
    ok('ultima quota = 110', approx(res[res.length - 1].ele, 110, 0.01), res[res.length - 1].ele);
    ok('distanze progressive coerenti', approx(res[res.length - 1].d, G.totalLengthM(pts), 0.01));
  })();

  (function () {
    var pts = [{ lat: 45, lon: 11, ele: 0 }, { lat: 45, lon: 11.001, ele: 20 }, { lat: 45.001, lon: 11.001, ele: 40 }];
    var totalL = G.totalLengthM(pts);
    var expectedStep = totalL / Math.round(totalL / 10);
    var res = G.resamplePath(pts, 10);
    var mono = true, maxErrD = 0, maxChord = 0;
    for (var i = 1; i < res.length; i++) {
      if (res[i].d <= res[i - 1].d) mono = false;
      maxErrD = Math.max(maxErrD, Math.abs((res[i].d - res[i - 1].d) - expectedStep));
      maxChord = Math.max(maxChord, G.distanceM(res[i - 1], res[i]));
    }
    // lungo il percorso il passo è esattamente costante; in curva la corda è poco più corta
    ok('percorso a L: passo lungo il percorso costante ~10 m', mono && maxErrD < 1e-6 && maxChord <= expectedStep + 1e-6 && expectedStep >= 9.5 && expectedStep <= 10.5, 'punti ' + res.length + ', passo ' + expectedStep.toFixed(2) + ' m, corda max ' + maxChord.toFixed(2));
    ok('quota interpolata sul secondo segmento', res[res.length - 1].ele > res[0].ele && res[res.length - 1].ele <= 40);
  })();

  /* ---------- geo: dislivello "morbido" ---------- */
  section('Dislivello');
  (function () {
    var pts = [];
    for (var i = 0; i <= 200; i++) {
      var ele = i <= 100 ? i * 1.0 : 100 - (i - 100) * 0.5;
      pts.push({ lat: 45 + i * 0.00009, lon: 11.4, ele: ele, d: i * 10 });
    }
    var st = G.elevationStats(pts, 90);
    ok('salita 100 m, discesa 50 m (con arrotondamento ai vertici)', approx(st.gain, 100, 6) && approx(st.loss, 50, 6), 'gain ' + st.gain + ' loss ' + st.loss);
    ok('quota massima 100', approx(st.maxEle, 100, 0.01));
  })();

  /* ---------- geo: zone ---------- */
  section('Zone');
  (function () {
    var bbox = [11.45, 45.40, 11.55, 45.30];
    ok('punto dentro il bbox', G.pointInBBox(45.35, 11.50, bbox));
    ok('punto fuori dal bbox', !G.pointInBBox(45.20, 11.50, bbox));
    ok('distanza punto-bbox = 0 se interno', G.distancePointToBBoxKm(45.35, 11.50, bbox) === 0);
    ok('distanza punto-bbox > 0 se esterno', G.distancePointToBBoxKm(45.20, 11.50, bbox) > 10);
    var pts = [];
    for (var i = 0; i <= 200; i++) pts.push({ lat: 45.30 + (i % 100) * 0.0009 > 45.39 ? 45.39 : 45.30 + (i % 100) * 0.0009, lon: 11.45 + Math.floor(i / 100) * 0.05, d: i * 10 });
    var zs = G.zoneStats(pts, [{ name: 'Test', bbox: bbox }], 10);
    ok('zoneStats conta km dentro il bbox', zs[0].kmInside > 0.5 && zs[0].covered, 'kmInside ' + zs[0].kmInside.toFixed(2));
  })();

  /* ---------- geo: analisi geometrica ---------- */
  section('Analisi geometrica');
  function makeCircle(clockwise, radiusM, n) {
    var pts = [];
    var lat0 = 45.31, lon0 = 11.45;
    var d = 0, prev = null;
    for (var i = 0; i <= n; i++) {
      var frac = i / n; // 0..1, chiude il cerchio
      var ang = (clockwise ? 1 : -1) * frac * Math.PI * 2;
      var north = radiusM * Math.cos(ang);
      var east = radiusM * Math.sin(ang);
      var p = { lat: lat0 + north / 111195, lon: lon0 + east / (111195 * Math.cos(G.toRad(lat0))), ele: 10 };
      if (prev) d += G.distanceM(prev, p);
      p.d = d;
      pts.push(p); prev = p;
    }
    return pts;
  }
  (function () {
    var cw = makeCircle(true, 500, 400);
    var g = G.analyzeGeometry(cw, { simplifyStepM: 10 });
    ok('cerchio orario riconosciuto CW', g.orientation === 'CW', 'sweep ' + g.sweepDeg.toFixed(0));
    ok('cerchio: nessuna inversione', g.reverseRatio < 0.03, g.reverseRatio.toFixed(3));
    ok('cerchio: nessun incrocio/ripercorrenza', g.crossings === 0 && g.overlapKm < 0.05, 'cross ' + g.crossings + ' overlap ' + g.overlapKm.toFixed(2));
    var ccw = makeCircle(false, 500, 400);
    var g2 = G.analyzeGeometry(ccw, { simplifyStepM: 10 });
    ok('cerchio antiorario riconosciuto CCW', g2.orientation === 'CCW', 'sweep ' + g2.sweepDeg.toFixed(0));
    ok('area cerchio ~ πr²', approx(g.signedAreaKm2, Math.PI * 0.25, 0.05), g.signedAreaKm2.toFixed(3) + ' km²');
  })();
  (function () {
    // anello a farfalla: il lato Sud-Est → Nord-Ovest incrocia la diagonale Sud-Ovest → Nord-Est
    var pts = [], d = 0, prev = null;
    function add(lat, lon) { var p = { lat: lat, lon: lon, ele: 10 }; if (prev) d += G.distanceM(prev, p); p.d = d; pts.push(p); prev = p; }
    var lat0 = 45.31, lon0 = 11.45, k = 111195, kl = k * Math.cos(G.toRad(lat0));
    function walk(e0, n0, e1, n1, steps) { for (var s = 1; s <= steps; s++) { var f = s / steps; add(lat0 + (n0 + (n1 - n0) * f) / k, lon0 + (e0 + (e1 - e0) * f) / kl); } }
    add(lat0 - 500 / k, lon0 - 500 / kl);
    walk(-500, -500, 520, 520, 61);
    walk(520, 520, 500, -500, 61);
    walk(500, -500, -500, 500, 61);
    walk(-500, 500, -500, -500, 61);
    var g = G.analyzeGeometry(pts, { simplifyStepM: 10 });
    ok('anello intrecciato: incrocio rilevato', g.crossings >= 1, 'crossings ' + g.crossings);
  })();
  (function () {
    // andata e ritorno sulla stessa strada
    var pts = [], d = 0, prev = null;
    for (var i = 0; i <= 80; i++) { var p = { lat: 45.30 + i * 0.00012, lon: 11.45, ele: 10 }; if (prev) d += G.distanceM(prev, p); p.d = d; pts.push(p); prev = p; }
    for (var j = 79; j >= 0; j--) { var q = { lat: 45.30 + j * 0.00012, lon: 11.45001, ele: 10 }; d += G.distanceM(prev, q); q.d = d; pts.push(q); prev = q; }
    var g = G.analyzeGeometry(pts, { simplifyStepM: 10 });
    ok('andata e ritorno: ripercorrenza rilevata', g.overlapKm > 0.5, 'overlap ' + g.overlapKm.toFixed(2) + ' km');
  })();

  /* ---------- geo: utilità ---------- */
  section('Utilità e formattazione');
  ok('pickGapCount 60 km → 8 tratti da 7,5 km', G.pickGapCount(60, 7.5, 5, 10) === 8);
  (function () {
    var good = true, bad = [];
    for (var L = 15; L <= 300; L += 1) {
      var k = G.pickGapCount(L, 7.5, 5, 10);
      var gap = L / k;
      if (gap < 5 - 1e-9 || gap > 10 + 1e-9 || k < 1) { good = false; bad.push(L + '→' + k); }
    }
    ok('spaziatura waypoint sempre in [5,10] km per distanze 15–300 km', good, bad.slice(0, 3).join(', '));
  })();
  ok('formattazione italiana 1234.5 → 1.234,5', G.fmtNum(1234.5, 1) === '1.234,5', G.fmtNum(1234.5, 1));
  ok('durata 200 min → 3 h 20 min', G.fmtDuration(200) === '3 h 20 min', G.fmtDuration(200));
  ok('slugify con accenti', G.slugify('Cologna Venèta') === 'cologna-veneta', G.slugify('Cologna Venèta'));

  /* ---------- configurazione ---------- */
  section('Configurazione');
  (function () {
    var sum = 0; Object.keys(C.weights).forEach(function (k) { sum += C.weights[k]; });
    ok('somma pesi punteggio = 100', sum === 100, sum);
    var keys = ['facile', 'medio', 'impegnativo', 'molto_impegnativo'];
    var ordered = true;
    for (var i = 0; i < keys.length; i++) { var b = C.difficulty[keys[i]]; if (!(b.target >= b.min && b.target <= b.max)) ordered = false; if (i > 0 && !(b.min >= C.difficulty[keys[i - 1]].max)) ordered = false; }
    ok('fasce di difficoltà coerenti e ordinate', ordered);
    ok('9 profili bici definiti', Object.keys(C.profiles).length === 9 && ['corsa', 'road', 'touring', 'city', 'ebike', 'allroad', 'gravel', 'mtb', 'mtb_trail'].every(function (k) { return !!C.profiles[k]; }), Object.keys(C.profiles).join(','));
    var cls = window.TP.Planner._classifyDifficulty(7.8);
    ok('classificazione 7,8 m/km → impegnativo', cls.key === 'impegnativo', cls.label);
  })();

  /* ---------- GPX / KML ---------- */
  section('Esportazione GPX e KML');
  (function () {
    var pts = [];
    var cosL = Math.cos(G.toRad(45.31));
    for (var i = 0; i <= 300; i++) pts.push({ lat: 45.31 + (i * 5) / 111195, lon: 11.38 + (i * 8.66) / (111195 * cosL), ele: 20 + 0.1 * i, d: i * 10 });
    var wps = [
      { seq: 1, kind: 'start', km: 0, lat: pts[0].lat, lon: pts[0].lon, ele: 20, name: 'Cologna Veneta', zone: null },
      { seq: 2, kind: 'via', km: 1, lat: pts[100].lat, lon: pts[100].lon, ele: 30, name: 'Orgiano & Co <test>', zone: 'Colli Berici' },
      { seq: 3, kind: 'via', km: 2, lat: pts[200].lat, lon: pts[200].lon, ele: 40, name: 'Villaga', zone: 'Colli Berici' },
      { seq: 4, kind: 'end', km: 3, lat: pts[300].lat, lon: pts[300].lon, ele: 50, name: 'Cologna Veneta', zone: null }
    ];
    var result = {
      ref: { name: 'Cologna Veneta' }, profile: { label: 'Gravel' },
      route: { km: 3.0, dPlus: 120, directionLabel: 'orario', points10m: pts, waypoints: wps }
    };
    var gpx = window.TP.GPX.buildGPX(result);
    var doc = new DOMParser().parseFromString(gpx, 'application/xml');
    ok('GPX XML ben formato', !doc.querySelector('parsererror'), (doc.querySelector('parsererror') || {}).textContent);
    var ns = 'http://www.topografix.com/GPX/1/1';
    var trkpts = doc.getElementsByTagNameNS(ns, 'trkpt');
    ok('GPX: 301 punti traccia', trkpts.length === 301, trkpts.length);
    ok('GPX: namespace 1.1 e versione', doc.documentElement.getAttribute('version') === '1.1' && doc.documentElement.namespaceURI === ns);
    var wpts = doc.getElementsByTagNameNS(ns, 'wpt');
    ok('GPX: 3 waypoint (arrivo unito alla partenza)', wpts.length === 3, wpts.length);
    ok('GPX: escape dei caratteri speciali', gpx.indexOf('Orgiano &amp; Co &lt;test&gt;') >= 0);
    var prev = null, maxErr = 0;
    for (var k = 0; k < trkpts.length; k++) {
      var p = { lat: parseFloat(trkpts[k].getAttribute('lat')), lon: parseFloat(trkpts[k].getAttribute('lon')) };
      if (prev) maxErr = Math.max(maxErr, Math.abs(G.distanceM(prev, p) - 10));
      prev = p;
    }
    ok('GPX: punti ogni 10 m', maxErr < 0.5, 'errore max ' + maxErr.toFixed(3) + ' m');
    var elems = trkpts[0].getElementsByTagNameNS(ns, 'ele');
    ok('GPX: quota presente', elems.length === 1 && Math.abs(parseFloat(elems[0].textContent) - 20) < 0.01);

    var kml = window.TP.GPX.buildKML(result);
    var kdoc = new DOMParser().parseFromString(kml, 'application/xml');
    ok('KML XML ben formato', !kdoc.querySelector('parsererror'), (kdoc.querySelector('parsererror') || {}).textContent);
    var kns = 'http://www.opengis.net/kml/2.2';
    var line = kdoc.getElementsByTagNameNS(kns, 'LineString')[0];
    var coords = line.getElementsByTagNameNS(kns, 'coordinates')[0].textContent.trim().split(/\s+/);
    ok('KML: traccia semplificata (meno punti del GPX, > 10)', coords.length < 301 && coords.length > 10, coords.length + ' punti');
    ok('KML: waypoint presenti', kdoc.getElementsByTagNameNS(kns, 'Point').length === 3);
    ok('KML: dimensione sotto i 5 MB', kml.length < 5 * 1024 * 1024, Math.round(kml.length / 1024) + ' KB');
    ok('GPX: nome file sensato', /^TrackablePath_cologna-veneta_anello_3km_gravel\.gpx$/.test(window.TP.GPX.fileBaseName(result, 'gpx')), window.TP.GPX.fileBaseName(result, 'gpx'));
    // KML completo (tutti i punti, ogni ~10 m)
    var kmlFull = window.TP.GPX.buildKMLFull(result);
    var kfdoc = new DOMParser().parseFromString(kmlFull, 'application/xml');
    ok('KML completo: XML ben formato', !kfdoc.querySelector('parsererror'), (kfdoc.querySelector('parsererror') || {}).textContent);
    var fline = kfdoc.getElementsByTagNameNS(kns, 'LineString')[0];
    var fcoords = fline.getElementsByTagNameNS(kns, 'coordinates')[0].textContent.trim().split(/\s+/);
    ok('KML completo: tutti i 301 punti traccia', fcoords.length === 301, fcoords.length + ' punti');
    ok('KML completo: waypoint presenti e descrizione «completa»', kfdoc.getElementsByTagNameNS(kns, 'Point').length === 3 && /Traccia completa/.test(kmlFull));
    ok('KML completo: più grande del KML leggero e con quote', kmlFull.length > kml.length && /50\.0$/.test(fcoords[300]), Math.round(kmlFull.length / 1024) + ' KB');
    ok('KML completo: nome file con suffisso _completo', window.TP.GPX.fileBaseName(result, 'kml', 'completo') === 'TrackablePath_cologna-veneta_anello_3km_gravel_completo.kml', window.TP.GPX.fileBaseName(result, 'kml', 'completo'));
  })();

  /* ---------- Report ---------- */
  section('Testi delle sezioni');
  (function () {
    var result = {
      input: { bikeType: 'gravel' }, ref: { name: 'Cologna Veneta' }, profile: { label: 'Gravel' },
      route: {
        km: 60.4, dPlus: 520, dPlusPerKm: 8.6, difficultyLabel: 'Impegnativo', directionLabel: 'orario',
        eleMax: 263, durationMin: 200,
        surfaces: { pavedPct: 76, unpavedPct: 18, otherPct: 6, pavedKm: 45.9, unpavedKm: 10.9, otherKm: 3.6 },
        traffic: { busyPct: 2, busyKm: 1.2, mediumPct: 12, cycleNetPct: 44 },
        zones: [{ name: 'Colli Berici', kmInside: 12, pct: 20, covered: true }],
        waypoints: [
          { seq: 1, kind: 'start', km: 0, name: 'Cologna Veneta', zone: null },
          { seq: 2, kind: 'via', km: 7.5, name: 'Orgiano', zone: 'Colli Berici' },
          { seq: 3, kind: 'via', km: 15, name: 'Poiana', zone: 'Colli Berici' },
          { seq: 4, kind: 'end', km: 60.4, name: 'Cologna Veneta', zone: null }
        ]
      }
    };
    var d = window.TP.Report.buildDescription(result);
    ok('descrizione: cita partenza, km, senso e difficoltà', /Cologna Veneta/.test(d) && /60,4 km/.test(d) && /orario/.test(d) && /impegnativo/i.test(d), d.slice(0, 90));
    ok('descrizione: cita la zona', /Colli Berici/.test(d));
    var items = window.TP.Report.passageItems(result);
    ok('passaggi: 4 elementi in ordine', items.length === 4 && items[0].kind === 'start' && items[3].kind === 'end');
    var html = window.TP.Report.htmlSurfaceDifficulty(result);
    ok('sezione 3: barra fondo, legenda e badge difficoltà', html.indexOf('surface-bar') >= 0 && html.indexOf('Impegnativo') >= 0 && html.indexOf('76%') >= 0 && html.indexOf('520 m') >= 0);
  })();

  /* ---------- v1.1: percorso aperto, indirizzi, grafico, export "Solo andata" ---------- */
  section('v1.1 – Solo andata: avanzamento e geometria aperta');
  (function () {
    var A = { lat: 45.30, lon: 11.38 }, B = { lat: 45.30, lon: 11.68 };
    var pts = [];
    for (var i = 0; i <= 100; i++) pts.push({ lat: 45.30 + (i % 2 ? 0.002 : 0), lon: 11.38 + i * 0.003, d: i * 10, ele: 20 });
    var pr = G.axisProgress(pts, A, B);
    ok('avanzamento diritto A→B: nessun tratto all’indietro', pr.reverseRatio < 0.01, pr.reverseRatio.toFixed(4));
    ok('avanzamento: parte da ~0 e arriva a ~1', Math.abs(pr.firstProgress) < 0.05 && Math.abs(pr.lastProgress - 1) < 0.05, pr.firstProgress.toFixed(2) + '→' + pr.lastProgress.toFixed(2));
    var back = pts.concat([{ lat: 45.30, lon: 11.53, d: 1100, ele: 20 }, { lat: 45.30, lon: 11.68, d: 1200, ele: 20 }]);
    var pr2 = G.axisProgress(back, A, B);
    ok('avanzamento: ritorno indietro rilevato', pr2.reverseRatio > 0.2, pr2.reverseRatio.toFixed(3));
    var g = G.analyzeGeometry(pts, { open: true, simplifyStepM: 10 });
    ok('geometria aperta: nessun orientamento, flag open', g.open === true && g.orientation === null && g.valid === true);
  })();

  section('v1.1 – Indirizzi e zone');
  (function () {
    var v = window.TP.Providers._buildAddressVariants('Bologna via Alfredo Barbacci 40');
    ok('varianti indirizzo: «Bologna, via …»', v.indexOf('Bologna, via Alfredo Barbacci 40') >= 0, v.join(' | '));
    ok('varianti indirizzo: «via …, Bologna»', v.indexOf('via Alfredo Barbacci 40, Bologna') >= 0);
    var v2 = window.TP.Providers._buildAddressVariants('Via Roma 10, Bologna');
    ok('varianti indirizzo con virgola', v2.indexOf('Bologna, Via Roma 10') >= 0, v2.join(' | '));
    var m1 = window.TP.Providers._parseZoneModifier('centro storico di Bologna');
    ok('zona: «centro storico di Bologna»', m1 && m1.type === 'centroStorico' && m1.place === 'Bologna' && m1.radiusKm === 1.4);
    var m2 = window.TP.Providers._parseZoneModifier('Bologna, centro storico');
    ok('zona: «Bologna, centro storico»', m2 && m2.type === 'centroStorico' && /^Bologna/i.test(m2.place));
    var m3 = window.TP.Providers._parseZoneModifier('Colli Berici');
    ok('zona normale: nessun modificatore', m3 === null);
    var bb = window.TP.Providers._bboxFromCenter(44.494, 11.343, 1.4);
    ok('bbox sintetico attorno al centro (≈2,8 km)', bb[2] - bb[0] > 0.03 && bb[2] - bb[0] < 0.05 && bb[0] < 11.343 && bb[2] > 11.343, bb.map(function (x) { return x.toFixed(3); }).join(','));
  })();

  section('v1.1 – Grafico altimetrico');
  (function () {
    ok('niceStep: passo ragionevole', window.TP.Chart.niceStep(300, 4) === 100 && window.TP.Chart.niceStep(60, 7) === 10);
    var pts = [];
    for (var i = 0; i <= 600; i++) pts.push({ lat: 45 + i * 0.00001, lon: 11.4, ele: 50 + 150 * Math.sin(i / 600 * Math.PI), d: i * 10 });
    var wps = [
      { seq: 1, kind: 'start', km: 0, name: 'Partenza' },
      { seq: 2, kind: 'via', km: 3, name: 'Metà' },
      { seq: 3, kind: 'end', km: 6, name: 'Arrivo' }
    ];
    var model = window.TP.Chart.computeModel(pts, wps);
    ok('modello grafico: 6 km, 3 waypoint', model && Math.abs(model.totalKm - 6) < 1e-6 && model.waypoints.length === 3);
    ok('modello grafico: quota max ~200 m e asse Y non negativo', Math.abs(model.maxEle - 200) < 0.01 && model.yMin >= 0 && model.yMax >= 200, 'y ' + model.yMin + '..' + model.yMax);
    ok('modello grafico: tacche X e Y presenti', model.ticksX.length >= 4 && model.ticksY.length >= 3, 'x ' + model.ticksX.join(',') + ' | y ' + model.ticksY.join(','));
    ok('modello grafico: quota del waypoint coerente', Math.abs(model.waypoints[1].ele - 200) < 0.5, model.waypoints[1].ele);
    var modelNull = window.TP.Chart.computeModel([{ lat: 45, lon: 11, d: 0 }], []);
    ok('modello grafico: null senza quote', modelNull === null);
  })();

  section('v1.1 – Export e testi Solo andata');
  (function () {
    var pts = [];
    var cosL = Math.cos(G.toRad(45.31));
    for (var i = 0; i <= 300; i++) pts.push({ lat: 45.31 + (i * 5) / 111195, lon: 11.38 + (i * 8.66) / (111195 * cosL), ele: 20 + 0.1 * i, d: i * 10 });
    var wps = [
      { seq: 1, kind: 'start', km: 0, lat: pts[0].lat, lon: pts[0].lon, ele: 20, name: 'Cologna Veneta', zone: null },
      { seq: 2, kind: 'via', km: 1, lat: pts[100].lat, lon: pts[100].lon, ele: 30, name: 'Orgiano', zone: 'Colli Berici' },
      { seq: 3, kind: 'end', km: 3, lat: pts[300].lat, lon: pts[300].lon, ele: 50, name: 'Este', zone: null }
    ];
    var result = {
      rideType: 'point', input: { rideType: 'point', bikeType: 'gravel' },
      ref: { name: 'Cologna Veneta' }, dest: { name: 'Este' }, profile: { label: 'Gravel' },
      route: {
        rideType: 'point', km: 3.0, dPlus: 120, dPlusPerKm: 40, difficultyLabel: 'Impegnativo', difficultyKey: 'impegnativo',
        eleMax: 50, durationMin: 20, eleMin: 20, auxGain: 50,
        surfaces: { pavedPct: 70, unpavedPct: 25, otherPct: 5, pavedKm: 2.1, unpavedKm: 0.75, otherKm: 0.15 },
        traffic: { busyPct: 1, busyKm: 0.03, mediumPct: 8, quietPct: 91, cycleNetPct: 30, cyclewayPct: 10 },
        zones: [{ name: 'Colli Berici', kmInside: 1.2, pct: 40, covered: true }],
        points10m: pts, waypoints: wps
      }
    };
    var gpx = window.TP.GPX.buildGPX(result);
    var doc = new DOMParser().parseFromString(gpx, 'application/xml');
    var ns = 'http://www.topografix.com/GPX/1/1';
    ok('GPX Solo andata: XML valido', !doc.querySelector('parsererror'));
    var wpts = doc.getElementsByTagNameNS(ns, 'wpt');
    ok('GPX Solo andata: 3 waypoint (arrivo distinto)', wpts.length === 3 && /Este \(arrivo\)/.test(wpts[2].getElementsByTagNameNS(ns, 'name')[0].textContent), wpts.length);
    ok('GPX Solo andata: nomi file con destinazione e «andata»', window.TP.GPX.fileBaseName(result, 'gpx') === 'TrackablePath_cologna-veneta_este_andata_3km_gravel.gpx', window.TP.GPX.fileBaseName(result, 'gpx'));
    var kml = window.TP.GPX.buildKML(result);
    var kdoc = new DOMParser().parseFromString(kml, 'application/xml');
    ok('KML Solo andata: XML valido, 4 placemark (traccia+3 tappe)', !kdoc.querySelector('parsererror') && kdoc.getElementsByTagName('Placemark').length === 4, kdoc.getElementsByTagName('Placemark').length);
    var d = window.TP.Report.buildDescription(result);
    ok('descrizione Solo andata: «da Cologna Veneta a Este»', /da Cologna Veneta a Este/.test(d) && /Itinerario gravel di 3,0 km/.test(d), d.slice(0, 80));
    ok('descrizione Solo andata: nessun «senso orario»', !/senso/.test(d));
    var html = window.TP.Report.htmlSurfaceDifficulty(result);
    ok('sezione 3: contiene il contenitore del grafico', html.indexOf('id="elevationChart"') >= 0 && html.indexOf('Solo andata') >= 0);
    var items = window.TP.Report.passageItems(result);
    ok('passaggi Solo andata: arrivo = Este', items.length === 3 && items[2].kind === 'end' && items[2].name === 'Este');
  })();

  section('v1.2 – Compatibilità zona / distanza / dislivello');
  (function () {
    var F = window.TP.Feasibility;
    var start = { name: 'Cologna Veneta', lat: 45.30988, lon: 11.38458 };
    var dest = { name: 'Este', lat: 45.2201668, lon: 11.6589117 };
    var euganei = { name: 'Colli Euganei', lat: 45.3106, lon: 11.7101, bbox: [11.6111749, 45.3936288, 11.7986291, 45.2207431] };
    var berici = { name: 'Colli Berici', lat: 45.4235, lon: 11.5025, bbox: [11.388055, 45.516322, 11.60683, 45.332834] };
    var loopEug = F.minLoopKm(start, [euganei]);
    ok('distanza minima anello per Colli Euganei ~40 km', loopEug > 36 && loopEug < 45, loopEug.toFixed(1));
    var loopBoth = F.minLoopKm(start, [berici, euganei]);
    ok('distanza minima anello per entrambe le zone < 45 km', loopBoth > 15 && loopBoth < 45, loopBoth.toFixed(1));
    ok('suggestDistanceKm: 41 km → 40 km (multiplo di 5)', F.suggestDistanceKm(41) === 40, F.suggestDistanceKm(41));
    ok('suggestDistanceKm: valore enorme → null', F.suggestDistanceKm(500) === null);
    var g1 = F.checkGeometry({ rideType: 'loop', distanceKm: 15, start: start, zones: [euganei] });
    ok('zona troppo lontana per 15 km → errore con azioni', g1.length === 1 && g1[0].severity === 'error' && g1[0].code === 'zone-distance-loop' && g1[0].fixes.some(function (f) { return f.action.type === 'setDistance'; }) && g1[0].fixes.some(function (f) { return f.action.type === 'removeZone'; }), g1[0] && g1[0].message.slice(0, 60));
    var g2 = F.checkGeometry({ rideType: 'loop', distanceKm: 60, start: start, zones: [euganei] });
    ok('zona compatibile con 60 km → nessun errore', !g2.some(function (a) { return a.severity === 'error'; }), g2.length + ' avvisi');
    var g3 = F.checkGeometry({ rideType: 'loop', distanceKm: 40, start: start, zones: [euganei] });
    ok('zona al limite (40 km, minimo ~41) → avviso ambra o errore', g3.length >= 1, g3[0] && g3[0].code);
    var p1 = F.checkGeometry({ rideType: 'point', distanceKm: 20, start: start, dest: dest, zones: [] });
    ok('Solo andata A→B oltre il massimo → errore diretto', p1.length === 1 && p1[0].severity === 'error' && p1[0].code === 'direct-too-long' && p1[0].fixes.length === 1, p1[0] && p1[0].message.slice(0, 60));
    var p2 = F.checkGeometry({ rideType: 'point', distanceKm: 60, start: start, dest: dest, zones: [euganei] });
    ok('Solo andata 60 km con zona sugli Euganei → compatibile', !p2.some(function (a) { return a.severity === 'error'; }), p2.length + ' avvisi');
    var p3 = F.checkGeometry({ rideType: 'point', distanceKm: 25, start: start, dest: dest, zones: [berici] });
    ok('Solo andata 25 km con zona sui Berici → incompatibile', p3.length === 1 && p3[0].severity === 'error' && p3[0].code === 'zone-distance-point', p3[0] && p3[0].message.slice(0, 60));
    var p3b = F.checkGeometry({ rideType: 'point', distanceKm: 30, start: start, dest: dest, zones: [berici] });
    ok('Solo andata 30 km con zona sui Berici → al limite (ambra)', p3b.length === 1 && p3b[0].severity === 'warning' && p3b[0].code === 'zone-tight-point', p3b[0] && p3b[0].code);
    var t1 = F.checkTerrain({ difficulty: 'impegnativo', band: C.difficulty.impegnativo, distanceKm: 60, zones: [] }, { samples: 30, relief: 20, potentialGain: 40 });
    ok('dislivello improbabile → avviso ambra con difficoltà suggerita', t1.length === 1 && t1[0].severity === 'warning' && t1[0].code === 'difficulty-terrain' && t1[0].fixes.some(function (f) { return f.action.type === 'setDifficulty'; }), t1[0] && t1[0].message.slice(0, 70));
    var t2 = F.checkTerrain({ difficulty: 'impegnativo', band: C.difficulty.impegnativo, distanceKm: 60, zones: [] }, { samples: 30, relief: 220, potentialGain: 440 });
    ok('dislivello plausibile → nessun avviso', t2.length === 0);
    ok('suggestLowerDifficulty: 40 m su 60 km → facile', F.suggestLowerDifficulty(40, 60, 'impegnativo') === 'facile', F.suggestLowerDifficulty(40, 60, 'impegnativo'));
    ok('suggestLowerDifficulty: 300 m su 60 km → medio', F.suggestLowerDifficulty(300, 60, 'impegnativo') === 'medio', F.suggestLowerDifficulty(300, 60, 'impegnativo'));
    var sp = F.terrainSamplePoints({ rideType: 'loop', distanceKm: 60, start: start, zones: [berici, euganei] });
    ok('punti campione rilievo anello: >= 40 punti', sp.length >= 40, sp.length);
    var spp = F.terrainSamplePoints({ rideType: 'point', distanceKm: 60, start: start, dest: dest, zones: [euganei] });
    ok('punti campione rilievo solo andata: >= 20 punti', spp.length >= 20, spp.length);
  })();

  section('v1.3 – Tipi di bici e compatibilità del fondo');
  (function () {
    var F = window.TP.Feasibility;
    var P = C.profiles;
    ok('ordine menu: 9 bici, Gravel compresa', C.profileOrder.length === 9 && C.profileOrder.indexOf('gravel') >= 0 && C.profileOrder.every(function (k) { return !!P[k]; }), C.profileOrder.join(', '));
    ok('Bici da corsa: sterrato 0%', P.corsa.surfaceMode === 'paved' && P.corsa.idealUnpaved[0] === 0 && P.corsa.idealUnpaved[1] === 0 && P.corsa.unpavedText === '0%', P.corsa.menuLabel);
    ok('Bici da strada: tolleranza ≤ 6% (prima 8%)', P.road.idealUnpaved[1] === 0.06 && P.road.unpavedText === '≤ 6%', P.road.unpavedText);
    ok('Cicloturismo ≤ 12%, City ≤ 18%, E-bike ≤ 18%, All-road ≤ 40%', P.touring.unpavedText === '≤ 12%' && P.city.unpavedText === '≤ 18%' && P.ebike.unpavedText === '≤ 18%' && P.allroad.unpavedText === '≤ 40%', [P.touring.unpavedText, P.city.unpavedText, P.ebike.unpavedText, P.allroad.unpavedText].join(' '));
    ok('Gravel 25–65%, MTB 40–85%, MTB Trail 60–90%', P.gravel.unpavedText === '25–65%' && P.mtb.unpavedText === '40–85%' && P.mtb_trail.unpavedText === '60–90%', [P.gravel.unpavedText, P.mtb.unpavedText, P.mtb_trail.unpavedText].join(' '));
    ok('etichette menu con nome e sterrato', P.corsa.menuLabel === 'Bici da corsa — sterrato 0%' && P.gravel.menuLabel === 'Gravel — sterrato 25–65%' && P.allroad.menuLabel === 'All-road / Gravel leggero — sterrato ≤ 40%', P.allroad.menuLabel);
    ok('profili BRouter: corsa/strada low-traffic, touring/city/ebike trekking, allroad/gravel gravel, mtb mtb', P.corsa.brouterProfile === 'fastbike-lowtraffic' && P.road.brouterProfile === 'fastbike-lowtraffic' && P.touring.brouterProfile === 'trekking' && P.city.brouterProfile === 'trekking' && P.ebike.brouterProfile === 'trekking' && P.allroad.brouterProfile === 'gravel' && P.gravel.brouterProfile === 'gravel' && P.mtb.brouterProfile === 'mtb' && P.mtb_trail.brouterProfile === 'mtb');
    ok('tempi stimati: E-bike ×0,85 e Cicloturismo ×1,10', P.ebike.durationFactor === 0.85 && P.touring.durationFactor === 1.1 && P.gravel.durationFactor === 1.0);

    // Soglie avviso «Fondo poco adatto alla bici»
    ok('Corsa: 14% sterrato (8,4 km) → avviso con suggerimento', (function () { var n = F.checkSurfaceCompat('corsa', { unpavedPct: 14, unpavedKm: 8.4 }); return n && n.type === 'surface-mismatch' && n.severity === 'warning' && n.bikeLabel === 'Bici da corsa' && n.tolerancePct === 0 && n.suggestedKey === 'city'; })(), JSON.stringify(F.checkSurfaceCompat('corsa', { unpavedPct: 14, unpavedKm: 8.4 })));
    ok('Corsa: 2% sterrato (1,2 km) → nessun avviso', F.checkSurfaceCompat('corsa', { unpavedPct: 2, unpavedKm: 1.2 }) === null);
    ok('Corsa: 4% ma solo 0,8 km → nessun avviso (min 1,5 km)', F.checkSurfaceCompat('corsa', { unpavedPct: 4, unpavedKm: 0.8 }) === null);
    ok('Strada: 8% sterrato → nessun avviso (entro 6% + 3 pp)', F.checkSurfaceCompat('road', { unpavedPct: 8, unpavedKm: 4.8 }) === null);
    ok('Strada: 10% sterrato (6 km) → avviso, suggerisce Bici da cicloturismo (≤ 12%)', (function () { var n = F.checkSurfaceCompat('road', { unpavedPct: 10, unpavedKm: 6 }); return n && n.suggestedKey === 'touring'; })(), JSON.stringify(F.checkSurfaceCompat('road', { unpavedPct: 10, unpavedKm: 6 })));
    ok('Strada: 14% sterrato (8,4 km) → avviso, suggerisce City / Trekking (≤ 18%)', (function () { var n = F.checkSurfaceCompat('road', { unpavedPct: 14, unpavedKm: 8.4 }); return n && n.suggestedKey === 'city'; })(), JSON.stringify(F.checkSurfaceCompat('road', { unpavedPct: 14, unpavedKm: 8.4 })));
    ok('All-road: 44% sterrato (26 km) → avviso, suggerisce Gravel', (function () { var n = F.checkSurfaceCompat('allroad', { unpavedPct: 44, unpavedKm: 26 }); return n && n.suggestedKey === 'gravel'; })(), JSON.stringify(F.checkSurfaceCompat('allroad', { unpavedPct: 44, unpavedKm: 26 })));
    ok('Gravel/MTB/MTB Trail: nessun avviso «fondo inadatto» (sterrato = terreno preferito)', F.checkSurfaceCompat('gravel', { unpavedPct: 90, unpavedKm: 54 }) === null && F.checkSurfaceCompat('mtb', { unpavedPct: 10, unpavedKm: 6 }) === null && F.checkSurfaceCompat('mtb_trail', { unpavedPct: 10, unpavedKm: 6 }) === null);

    // Suggerimento bici in base allo sterrato
    function sugg(r, cur) { var s = F.suggestBikeForSurface(r, cur); return s ? s.key : null; }
    ok('suggestBike: 10% da Corsa → touring', sugg(0.10, 'corsa') === 'touring', sugg(0.10, 'corsa'));
    ok('suggestBike: 14% da Strada → city', sugg(0.14, 'road') === 'city', sugg(0.14, 'road'));
    ok('suggestBike: 25% da City → allroad', sugg(0.25, 'city') === 'allroad', sugg(0.25, 'city'));
    ok('suggestBike: 50% da allroad → gravel', sugg(0.50, 'allroad') === 'gravel', sugg(0.50, 'allroad'));
    ok('suggestBike: 70% da City → mtb', sugg(0.70, 'city') === 'mtb', sugg(0.70, 'city'));
    ok('suggestBike: 80% da Gravel → mtb_trail', sugg(0.80, 'gravel') === 'mtb_trail', sugg(0.80, 'gravel'));

    // Testi guidati dal profilo
    var baseRes = {
      input: { bikeType: 'corsa' }, profile: P.corsa, ref: { name: 'Cologna Veneta' },
      route: {
        km: 60, dPlus: 500, dPlusPerKm: 8.3, difficultyLabel: 'Impegnativo', directionLabel: 'orario', eleMax: 200, durationMin: 180,
        surfaces: { pavedPct: 100, unpavedPct: 0, otherPct: 0, pavedKm: 60, unpavedKm: 0, otherKm: 0 },
        traffic: { busyPct: 1, busyKm: 0.6, mediumPct: 10, cycleNetPct: 30 },
        zones: [], waypoints: []
      }
    };
    var dCorsa = window.TP.Report.buildDescription(baseRes);
    ok('descrizione: «in bici da corsa»', /in bici da corsa/.test(dCorsa), dCorsa.slice(0, 70));
    var s3Corsa = window.TP.Report.htmlSurfaceDifficulty(baseRes);
    ok('sezione 3: nota fondo per Bici da corsa', /Fondo scorrevole, adatto a bici da corsa\./.test(s3Corsa));
    var resE = JSON.parse(JSON.stringify(baseRes)); resE.input.bikeType = 'ebike'; resE.profile = P.ebike;
    resE.route.surfaces = { pavedPct: 70, unpavedPct: 25, otherPct: 5, pavedKm: 42, unpavedKm: 15, otherKm: 3 };
    ok('descrizione: «in e-bike»', /in e-bike/.test(window.TP.Report.buildDescription(resE)));
    ok('sezione 3: nota fondo per E-bike', /Fondo comodo, adatto a e-bike e pedalata assistita\./.test(window.TP.Report.htmlSurfaceDifficulty(resE)));
    var resG = JSON.parse(JSON.stringify(baseRes)); resG.input.bikeType = 'gravel'; resG.profile = P.gravel;
    resG.route.surfaces = { pavedPct: 90, unpavedPct: 8, otherPct: 2, pavedKm: 54, unpavedKm: 4.8, otherKm: 1.2 };
    ok('sezione 3: Gravel con poco sterrato → nota «in prevalenza asfaltato»', /Fondo in prevalenza asfaltato/.test(window.TP.Report.htmlSurfaceDifficulty(resG)));
    resG.route.surfaces = { pavedPct: 60, unpavedPct: 40, otherPct: 0, pavedKm: 36, unpavedKm: 24, otherKm: 0 };
    ok('sezione 3: Gravel con 40% sterrato → nota «Buona presenza di sterrato»', /Buona presenza di sterrato/.test(window.TP.Report.htmlSurfaceDifficulty(resG)));
  })();

  section('v1.5.0 – Bici personalizzata');
  (function () {
    var F = window.TP.Feasibility;
    var build = C.buildCustomProfile;
    var p35 = build({ name: '  La mia   bici ', unpavedPct: 35 });
    ok('custom 35%: nome normalizzato', p35.label === 'La mia bici' && p35.custom === true && p35.unpavedPct === 35, p35.label);
    ok('custom 35%: fascia ideale 25–45% in modalità unpaved', p35.surfaceMode === 'unpaved' && p35.idealUnpaved[0] === 0.25 && p35.idealUnpaved[1] === 0.45 && p35.unpavedText === '25–45%', p35.unpavedText);
    ok('custom 35%: routing gravel, tempo ×1', p35.brouterProfile === 'gravel' && p35.durationFactor === 1.0, p35.brouterProfile);
    ok('custom 35%: frase, note e descrizione', p35.phrase === 'con la bici «La mia bici»' && /25–45%/.test(p35.note) && /25–45%/.test(p35.noteLow), p35.phrase);
    var pDef = build({ name: '   ', unpavedPct: 10 });
    ok('custom: nome vuoto → «Bici personalizzata»', pDef.label === 'Bici personalizzata', pDef.label);
    var pLong = build({ name: 'Una bicicletta con un nome davvero lunghissimo oltre il limite', unpavedPct: 20 });
    ok('custom: nome troncato a 28 caratteri', pLong.label.length <= 28 && pLong.label.length > 10, pLong.label.length + ' «' + pLong.label + '»');
    var p0 = build({ name: 'Solo asfalto', unpavedPct: 0 });
    ok('custom 0%: solo asfalto (paved, 0%, routing strada veloce)', p0.surfaceMode === 'paved' && p0.idealUnpaved[0] === 0 && p0.idealUnpaved[1] === 0 && p0.unpavedText === '0%' && p0.brouterProfile === 'fastbike-lowtraffic', p0.unpavedText);
    var sc0 = F.checkSurfaceCompat(p0, { unpavedPct: 14, unpavedKm: 8.4 });
    ok('custom 0%: 14% sterrato → avviso «Fondo poco adatto» con bici preimpostata suggerita', !!sc0 && sc0.type === 'surface-mismatch' && sc0.bikeLabel === 'Solo asfalto' && !!sc0.suggestedKey && sc0.suggestedKey !== 'custom', sc0 && sc0.suggestedKey);
    ok('custom 0%: 2% sterrato → nessun avviso', F.checkSurfaceCompat(p0, { unpavedPct: 2, unpavedKm: 1.2 }) === null);
    var p5 = build({ name: 'X', unpavedPct: 5 });
    ok('custom 5%: fascia 0–15% unpaved, routing strada veloce', p5.surfaceMode === 'unpaved' && p5.idealUnpaved[0] === 0 && p5.idealUnpaved[1] === 0.15 && p5.unpavedText === '0–15%' && p5.brouterProfile === 'fastbike-lowtraffic', p5.unpavedText);
    var p100 = build({ name: 'X', unpavedPct: 100 });
    ok('custom 100%: fascia 90–100%, routing mtb', p100.surfaceMode === 'unpaved' && p100.idealUnpaved[0] === 0.90 && p100.idealUnpaved[1] === 1 && p100.unpavedText === '90–100%' && p100.brouterProfile === 'mtb', p100.unpavedText);
    function rk(v) { return build({ name: 'X', unpavedPct: v }).brouterProfile; }
    ok('custom: soglie routing automatico (6/7, 20/21, 55/56)', rk(6) === 'fastbike-lowtraffic' && rk(7) === 'trekking' && rk(20) === 'trekking' && rk(21) === 'gravel' && rk(55) === 'gravel' && rk(56) === 'mtb', [rk(6), rk(7), rk(20), rk(21), rk(55), rk(56)].join(' '));
    ok('custom: percentuale fuori range → clamp 0..100 e arrotondamento', build({ name: 'X', unpavedPct: 150 }).unpavedPct === 100 && build({ name: 'X', unpavedPct: -5 }).unpavedPct === 0 && build({ name: 'X', unpavedPct: 35.6 }).unpavedPct === 36, 'ok');
    ok('custom: percentuale non numerica → 0', build({ name: 'X', unpavedPct: 'abc' }).unpavedPct === 0);
    var s = C.buildSavedBikeScript({ name: 'La mia "bici"', unpavedPct: 35 });
    ok('script salvato: window.TP_SAVED_BIKE con dati validi', s.indexOf('window.TP_SAVED_BIKE = ') >= 0 && s.indexOf('"name":"La mia \\"bici\\""') >= 0 && s.indexOf('"unpavedPct":35') >= 0 && s.indexOf('"version":1') >= 0, s.split('\n').slice(-2, -1)[0]);
    var sv = C._sanitizeSavedBike({ name: '  Bici USB ', unpavedPct: '42' });
    ok('dato salvato valido → nome e percentuale normalizzati', !!sv && sv.name === 'Bici USB' && sv.unpavedPct === 42, JSON.stringify(sv));
    ok('dato salvato non valido → null', C._sanitizeSavedBike(null) === null && C._sanitizeSavedBike('x') === null && C._sanitizeSavedBike({ name: 'X', unpavedPct: 'nope' }) === null);
    ok('suggestBike ignora la bici personalizzata (solo bici preimpostate)', !!F.suggestBikeForSurface(0.5, 'custom') && F.suggestBikeForSurface(0.5, 'custom').key === 'gravel', JSON.stringify(F.suggestBikeForSurface(0.5, 'custom')));
    var baseRes = {
      input: { bikeType: 'custom' }, profile: p35, ref: { name: 'Cologna Veneta' },
      route: {
        km: 60, dPlus: 500, dPlusPerKm: 8.3, difficultyLabel: 'Impegnativo', difficultyKey: 'impegnativo', directionLabel: 'orario', eleMax: 200, durationMin: 180,
        surfaces: { pavedPct: 65, unpavedPct: 35, otherPct: 0, pavedKm: 39, unpavedKm: 21, otherKm: 0 },
        traffic: { busyPct: 1, busyKm: 0.6, mediumPct: 10, cycleNetPct: 30 }, zones: [], waypoints: []
      }
    };
    var d = window.TP.Report.buildDescription(baseRes);
    ok('descrizione con bici personalizzata: «con la bici «La mia bici»»', /con la bici «La mia bici»/.test(d), d.slice(0, 80));
    var h3 = window.TP.Report.htmlSurfaceDifficulty(baseRes);
    ok('sezione 3: nome bici personalizzata e nota fondo', /Bici: <strong>La mia bici<\/strong>/.test(h3) && /Fondo coerente con la bici «La mia bici» \(sterrato ideale 25–45%\)/.test(h3));
  })();

  section('v1.6/v1.7 – KML, sezioni 4/5 scambiate, puntino sincronizzato grafico → mappa');
  (function () {
    var res = { rideType: 'loop', input: { rideType: 'loop', bikeType: 'gravel' }, ref: { name: 'Cologna Veneta' }, profile: { label: 'Gravel' }, route: { km: 60, dPlus: 500, directionLabel: 'orario', points10m: [], waypoints: [] } };
    var out = window.TP.Report.htmlGPX(res, {
      gpxName: 'TrackablePath_test.gpx', gpxSizeBytes: 4096,
      kmlName: 'TrackablePath_test.kml', kmlSizeBytes: 40000,
      kmlFullName: 'TrackablePath_test_completo.kml', kmlFullSizeBytes: 220000,
      kmlPoints: 700, kmlFullPoints: 6000
    });
    ok('sezione 5 (tracce): riga GPX + riga KML con due pulsanti', out.indexOf('id="btnGpx"') >= 0 && out.indexOf('id="btnKml"') >= 0 && out.indexOf('id="btnKmlFull"') >= 0 && out.indexOf('Scarica KML completo') >= 0 && out.indexOf('Scarica KML (Google My Maps)') >= 0 && out.indexOf('btnKmlSec4') < 0);
    ok('sezione 5 (tracce): nome KML e metadati leggero/completo', out.indexOf('TrackablePath_test.kml') >= 0 && /leggero/.test(out) && /completo/.test(out) && /punti/.test(out) && /KB/.test(out));
    var map = window.TP.Report.htmlMap(res, {});
    ok('sezione 4 (mappa): solo pulsante PNG, nessun pulsante KML', map.indexOf('id="btnPng"') >= 0 && map.indexOf('btnKml"') < 0 && map.indexOf('Scarica KML per Google My Maps') < 0, 'ok');
    ok('sezione 4 (mappa): la nota rimanda alla sezione 5 per i KML e cita il puntino sincronizzato', /KML[\s\S]*sezione 5/.test(map) && /Google My Maps/.test(map) && /puntino/.test(map));

    // MapView senza Leaflet: setHoverKm è un no-op sicuro
    ok('MapView.setHoverKm è un no-op sicuro senza mappa attiva', (function () {
      try { TP.MapView.setHoverKm(12.5); TP.MapView.clearHover(); return TP.MapView.getHoverPoint() === null; } catch (e) { return false; }
    })());

    // Grafico: callback onHover con eventi pointer sintetici
    var box = document.createElement('div');
    box.style.width = '640px';
    document.body.appendChild(box);
    var events = [];
    var pts = [];
    for (var i = 0; i <= 200; i++) pts.push({ lat: 45.3, lon: 11.4, ele: 50 + i * 0.5, d: i * 10 }); // 2 km
    var fake = { route: { points10m: pts, waypoints: [], dPlus: 100, dPlusPerKm: 50 } };
    var model = TP.Chart.render(box, fake, { onHover: function (info) { events.push(info); } });
    var overlay = box.querySelector('.ec-overlay');
    ok('grafico: render con callback onHover restituisce il modello', !!model && events.length === 0 && !!overlay);
    var rect = overlay.getBoundingClientRect();
    function pev(type, frac) { return new PointerEvent(type, { clientX: rect.left + rect.width * frac, clientY: rect.top + rect.height * 0.5, bubbles: false }); }
    overlay.dispatchEvent(pev('pointermove', 0.5));
    ok('grafico → mappa: hover a metà grafico → km ~1,0', events.length === 1 && !!events[0] && Math.abs(events[0].km - 1.0) < 0.08, events[0] && events[0].km.toFixed(2));
    overlay.dispatchEvent(pev('pointermove', 0.501));
    ok('grafico → mappa: stesso campione → nessuna nuova notifica', events.length === 1, events.length);
    overlay.dispatchEvent(pev('pointermove', 0.9));
    ok('grafico → mappa: hover al 90% → km ~1,8', events.length === 2 && Math.abs(events[1].km - 1.8) < 0.08, events[1] && events[1].km.toFixed(2));
    overlay.dispatchEvent(new PointerEvent('pointerleave', { bubbles: false }));
    ok('grafico → mappa: uscita dal grafico → notifica null', events.length === 3 && events[2] === null, events.length);
    box.parentNode.removeChild(box);
    var box2 = document.createElement('div'); box2.style.width = '500px'; document.body.appendChild(box2);
    ok('grafico: render senza opzioni continua a funzionare', !!TP.Chart.render(box2, fake));
    box2.parentNode.removeChild(box2);
  })();

  section('v1.8.0 – Tratti di massima pendenza e pendenza in % e gradi');
  (function () {
    var Ch = TP.Chart;
    var f0 = Ch.formatSlope(0);
    ok('formatSlope 0% → 0,0% (0,0°)', f0.text === '0,0% (0,0°)' && f0.pct === 0 && f0.deg === 0, f0.text);
    var f10 = Ch.formatSlope(10);
    ok('formatSlope 10% → +10,0% (5,7°), abs 10,0% (5,7°)', f10.text === '+10,0% (5,7°)' && f10.absText === '10,0% (5,7°)' && f10.deg === 5.7, f10.text);
    var fm = Ch.formatSlope(-10);
    ok('formatSlope −10% → −10,0% (−5,7°)', fm.text === '−10,0% (−5,7°)' && fm.absText === '10,0% (−5,7°)', fm.text);
    ok('formatSlope 100% → 45,0°', Ch.formatSlope(100).absText === '100,0% (45,0°)', Ch.formatSlope(100).absText);
    ok('formatSlope non numerico → –', Ch.formatSlope('x').text === '–');
    ok('config grafico: finestra 200 m, soglia 5%, max 3 tratti', C.chart && C.chart.steepWindowM === 200 && C.chart.steepMinSlopePct === 5 && C.chart.steepMaxSegments === 3, JSON.stringify(C.chart));

    // profilo sintetico: tre salite di 200 m separate (12%, 8%, 6%) su 3 km
    function eleAt(dm) {
      if (dm <= 500) return 100;
      if (dm <= 700) return 100 + (dm - 500) * 0.12;
      if (dm <= 1200) return 124;
      if (dm <= 1400) return 124 + (dm - 1200) * 0.08;
      if (dm <= 2000) return 140;
      if (dm <= 2200) return 140 + (dm - 2000) * 0.06;
      return 152;
    }
    var steepPts = [];
    for (var i = 0; i <= 300; i++) steepPts.push({ lat: 45.3, lon: 11.4, ele: +eleAt(i * 10).toFixed(3), d: i * 10 });
    var r1 = Ch.computeSteepSegments(steepPts);
    ok('tratti ripidi: 3 tratti selezionati e numerati', r1.segments.length === 3 && r1.segments[0].rank === 1 && r1.segments[1].rank === 2 && r1.segments[2].rank === 3, r1.segments.length);
    ok('tratto 1: 12,0% su 200 m tra km 0,5 e 0,7 (+24 m)', Math.abs(r1.segments[0].slopePct - 12) < 0.01 && Math.abs(r1.segments[0].startKm - 0.5) < 1e-9 && Math.abs(r1.segments[0].endKm - 0.7) < 1e-9 && Math.abs(r1.segments[0].lengthM - 200) < 0.01 && Math.abs(r1.segments[0].gainM - 24) < 0.01, JSON.stringify(r1.segments[0]));
    ok('tratto 2: 8,0% tra km 1,2 e 1,4 (+16 m)', Math.abs(r1.segments[1].slopePct - 8) < 0.01 && Math.abs(r1.segments[1].startKm - 1.2) < 1e-9 && Math.abs(r1.segments[1].endKm - 1.4) < 1e-9 && Math.abs(r1.segments[1].gainM - 16) < 0.01, JSON.stringify(r1.segments[1]));
    ok('tratto 3: 6,0% tra km 2,0 e 2,2 (+12 m)', Math.abs(r1.segments[2].slopePct - 6) < 0.01 && Math.abs(r1.segments[2].startKm - 2.0) < 1e-9 && Math.abs(r1.segments[2].endKm - 2.2) < 1e-9 && Math.abs(r1.segments[2].gainM - 12) < 0.01, JSON.stringify(r1.segments[2]));
    ok('pendenza max su 200 m = 12,0%', Math.abs(r1.maxSlopePct - 12) < 0.01, r1.maxSlopePct);
    var flatPts = []; for (var k = 0; k <= 100; k++) flatPts.push({ lat: 45, lon: 11, ele: 100, d: k * 10 });
    var rf = Ch.computeSteepSegments(flatPts);
    ok('profilo piatto: nessun tratto e max null', rf.segments.length === 0 && rf.maxSlopePct === null, JSON.stringify(rf.segments));
    var descPts = []; for (var k2 = 0; k2 <= 100; k2++) descPts.push({ lat: 45, lon: 11, ele: 200 - k2 * 0.5, d: k2 * 10 });
    var rd = Ch.computeSteepSegments(descPts);
    ok('profilo in discesa: nessun tratto, max null', rd.segments.length === 0 && rd.maxSlopePct === null);
    var gentlePts = []; for (var k3 = 0; k3 <= 300; k3++) gentlePts.push({ lat: 45, lon: 11, ele: 100 + k3 * 0.3, d: k3 * 10 }); // 3%
    var rg = Ch.computeSteepSegments(gentlePts);
    ok('profilo dolce (3%): nessun tratto, ma max 3,0% per intestazione', rg.segments.length === 0 && Math.abs(rg.maxSlopePct - 3) < 0.01, rg.maxSlopePct);
    // 4 salite ripide da 200 m: si ferma a 3 tratti non sovrapposti
    var manyPts = [];
    for (var mm = 0; mm <= 4000; mm += 10) {
      var block = Math.floor(mm / 1000), inner = mm % 1000;
      manyPts.push({ lat: 45, lon: 11, ele: block * 30 + Math.min(inner, 300) * 0.1, d: mm });
    }
    var rmany = Ch.computeSteepSegments(manyPts);
    ok('4 salite ripide → massimo 3 tratti non sovrapposti', rmany.segments.length === 3 && Math.abs(rmany.segments[0].startKm - 0) < 1e-9 && Math.abs(rmany.segments[1].startKm - 1) < 1e-9 && Math.abs(rmany.segments[2].startKm - 2) < 1e-9, rmany.segments.map(function (s) { return s.startKm; }).join(','));

    ok('slopeAtKm: metà salita 12% → ~12%', Math.abs(Ch.slopeAtKm(steepPts, 0.6) - 12) < 0.05, Ch.slopeAtKm(steepPts, 0.6));
    ok('slopeAtKm: tratto piano → 0%', Math.abs(Ch.slopeAtKm(steepPts, 1.0)) < 0.05, Ch.slopeAtKm(steepPts, 1.0));
    ok('slopeAtKm: discesa −5%', Math.abs(Ch.slopeAtKm(descPts, 0.5) + 5) < 0.05, Ch.slopeAtKm(descPts, 0.5));

    // render: bande, badge grandi, etichetta max solo su hover, legenda, intestazione, tooltip con pendenza
    var box = document.createElement('div'); box.style.width = '680px'; document.body.appendChild(box);
    var fake = { route: { points10m: steepPts, waypoints: [], dPlus: 52, dPlusPerKm: 17.3 } };
    Ch.render(box, fake);
    var html = box.innerHTML;
    var overlay = box.querySelector('.ec-overlay');
    var tip = box.querySelector('.chart-tooltip');
    ok('grafico: 3 bande e 3 badge tratti ripidi (r=12)', box.querySelectorAll('.ec-steep-band').length === 3 && box.querySelectorAll('.ec-steep-badge').length === 3 && box.querySelector('.ec-steep-badge circle').getAttribute('r') === '12', box.querySelectorAll('.ec-steep-band').length);
    ok('grafico: nessuna etichetta fissa accanto ai badge', box.querySelector('.ec-steep-tag') === null && box.querySelector('.chart-marktip').hidden === true && !/max 12,0%/.test(html));
    ok('grafico: legenda «Tratti più ripidi» con km, %, gradi e dislivello', /Tratti più ripidi/.test(html) && /km 0,5–0,7/.test(html) && /12,0% \(6,8°\)/.test(html) && /dislivello \+24 m/.test(html) && !/200 m \(\+24 m\)/.test(html));
    ok('grafico: intestazione con pendenza max in % e gradi, finestra 200 m solo nel title', /12,0% \(6,8°\)<\/strong> pendenza max<\/span>/.test(html) && !/pendenza max \(200 m\)/.test(html) && /title="Pendenza media massima calcolata su una finestra di 200 m"/.test(html));
    var rc = overlay.getBoundingClientRect();
    overlay.dispatchEvent(new PointerEvent('pointermove', { clientX: rc.left + rc.width * 0.2, clientY: rc.top + rc.height * 0.5, bubbles: true }));
    ok('tooltip: mostra la pendenza locale in % e gradi', !tip.hidden && /pendenza \+12,0% \(6,8°\)/.test(tip.innerHTML), tip.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 90));
    // l'etichetta «max …» compare solo passando sul badge 1
    var b1r = box.querySelector('.ec-steep-badge-1 circle').getBoundingClientRect();
    overlay.dispatchEvent(new PointerEvent('pointermove', { clientX: b1r.left + b1r.width / 2, clientY: b1r.top + b1r.height / 2, bubbles: true }));
    var mkt = box.querySelector('.chart-marktip');
    ok('badge 1: etichetta «max 12,0% (6,8°)» solo al passaggio del mouse', !mkt.hidden && /max 12,0% \(6,8°\)/.test(mkt.textContent) && !/200 m/.test(mkt.textContent) && tip.hidden, mkt.textContent);
    box._tpChartCleanup && box._tpChartCleanup();
    box.parentNode.removeChild(box);
  })();

  section('v1.9.0 – Badge leggibili, etichette su hover, zoom del grafico');
  (function () {
    var Ch = TP.Chart;
    function eleAt(dm) {
      if (dm <= 500) return 100;
      if (dm <= 700) return 100 + (dm - 500) * 0.12;
      if (dm <= 1200) return 124;
      if (dm <= 1400) return 124 + (dm - 1200) * 0.08;
      if (dm <= 2000) return 140;
      if (dm <= 2200) return 140 + (dm - 2000) * 0.06;
      return 152;
    }
    var steepPts = [];
    for (var i = 0; i <= 300; i++) steepPts.push({ lat: 45.3, lon: 11.4, ele: +eleAt(i * 10).toFixed(3), d: i * 10 });

    ok('config: zoomMinSpanKm 0,5', C.chart && C.chart.zoomMinSpanKm === 0.5, C.chart && C.chart.zoomMinSpanKm);

    // zoomRange: funzione pura per + / − / rotella
    var z1 = Ch.zoomRange(60, 0.5, 0, 60, 0.5, 30);
    ok('zoomRange: + dal pieno dimezza attorno all\'ancora', z1 && Math.abs(z1.startKm - 15) < 1e-9 && Math.abs(z1.endKm - 45) < 1e-9 && Math.abs(z1.spanKm - 30) < 1e-9, JSON.stringify(z1));
    var z2 = Ch.zoomRange(60, 0.5, 10, 20, 0.5, 13);
    ok('zoomRange: l\'ancora resta nella stessa posizione relativa (30%)', z2 && Math.abs(z2.spanKm - 5) < 1e-9 && Math.abs((13 - z2.startKm) / z2.spanKm - 0.3) < 1e-9, JSON.stringify(z2));
    ok('zoomRange: già all\'ampiezza minima 0,5 km → nessun cambiamento', Ch.zoomRange(3, 0.5, 1.25, 1.75, 0.5, 1.5) === null);
    var z4 = Ch.zoomRange(3, 0.5, 2.0, 2.6, 0.5, 2.3);
    ok('zoomRange: clamp all\'ampiezza minima 0,5 km', z4 && Math.abs(z4.spanKm - 0.5) < 1e-9, JSON.stringify(z4));
    ok('zoomRange: − già al pieno → null', Ch.zoomRange(60, 0.5, 0, 60, 2, 30) === null);
    var z6 = Ch.zoomRange(60, 0.5, 14, 44, 2, 29);
    ok('zoomRange: − dal 50% torna al percorso intero', z6 && z6.startKm === 0 && z6.endKm === 60 && z6.spanKm === 60, JSON.stringify(z6));
    var z7 = Ch.zoomRange(60, 0.5, 10, 20, 0.5, null);
    ok('zoomRange: senza ancora usa il centro della vista', z7 && Math.abs(z7.startKm - 12.5) < 1e-9 && Math.abs(z7.endKm - 17.5) < 1e-9, JSON.stringify(z7));
    var z8 = Ch.zoomRange(60, 0.5, 0.5, 4.5, 2, 4.4);
    ok('zoomRange: − vicino al bordo sinistro rientra nel percorso (0–8 km)', z8 && z8.startKm === 0 && Math.abs(z8.endKm - 8) < 1e-9, JSON.stringify(z8));

    // modello con finestra zoomata: scala Y automatica, tacche, bande/badge ritagliati, waypoint e max filtrati
    var wps = [{ seq: 1, kind: 'via', km: 0.5, name: 'A' }, { seq: 2, kind: 'via', km: 1.5, name: 'B' }, { seq: 3, kind: 'via', km: 2.5, name: 'C' }];
    var v1 = Ch.computeModel(steepPts, wps, { startKm: 1.0, endKm: 1.8 });
    ok('vista zoomata: finestra 1,0–1,8 km con tacche X nella finestra', v1 && v1.zoomed && Math.abs(v1.spanKm - 0.8) < 1e-9 && v1.ticksX.length >= 4 && v1.ticksX.every(function (v) { return v >= 1 - 1e-9 && v <= 1.8 + 1e-9; }), v1 && v1.ticksX.join(','));
    ok('vista zoomata: solo il tratto ripido 2 è visibile (legenda globale con 3 tratti)', v1.badges.length === 1 && v1.badges[0].rank === 2 && v1.steep.segments.length === 3, v1.badges.map(function (b) { return b.rank; }).join(','));
    ok('vista zoomata: scala Y automatica sulla finestra (120–145 m)', v1.minEle === 124 && v1.maxEle === 140 && v1.yMin === 120 && v1.yMax === 145, v1.yMin + '..' + v1.yMax);
    ok('vista zoomata: punto massimo fuori finestra assente, solo il waypoint visibile', v1.maxPoint === null && v1.waypoints.length === 1 && v1.waypoints[0].name === 'B');
    var v2 = Ch.computeModel(steepPts, wps, { startKm: 1.3, endKm: 1.8 });
    ok('vista zoomata: banda tagliata al bordo sinistro (da 1,3 a 1,4 km)', v2.badges.length === 1 && Math.abs(v2.badges[0].x1 - v2.pad.l) < 1e-6 && Math.abs(v2.badges[0].width - 0.1 / 0.5 * v2.plotW) < 1e-6, v2.badges[0] && ('x1 ' + v2.badges[0].x1.toFixed(1) + ' w ' + v2.badges[0].width.toFixed(1)));
    var vFlat = Ch.computeModel(steepPts, wps, { startKm: 0.0, endKm: 0.5 });
    ok('vista zoomata senza tratti né massimo: nessun badge, nessun punto massimo', vFlat.zoomed && vFlat.badges.length === 0 && vFlat.maxPoint === null, vFlat.badges.length);

    // anti-sovrapposizione: due tratti ripidi adiacenti su un percorso di 30 km → badge su righe diverse
    var rampPts = [];
    for (var r = 0; r <= 3000; r++) {
      var dmr = r * 10;
      rampPts.push({ lat: 45, lon: 11, ele: 100 + Math.max(0, Math.min(400, dmr - 10000)) * 0.1, d: dmr });
    }
    var mRamp = Ch.computeModel(rampPts, []);
    ok('badge vicini: due tratti adiacenti (10,0–10,2 e 10,2–10,4 km) su righe diverse', mRamp.steep.segments.length === 2 && mRamp.badges.length === 2 && Math.abs(mRamp.badges[0].bx - mRamp.badges[1].bx) < 27 && mRamp.badges[0].row === 0 && mRamp.badges[1].row === 1 && mRamp.badges[1].by - mRamp.badges[0].by === 28, JSON.stringify(mRamp.badges.map(function (b) { return { bx: +b.bx.toFixed(1), row: b.row, by: b.by }; })));

    // render: badge grandi, etichette solo su hover/tocco, tooltip nascosto sui marker
    var box = document.createElement('div'); box.style.width = '680px'; document.body.appendChild(box);
    var events = [];
    var fake = { route: { points10m: steepPts, waypoints: [{ seq: 2, kind: 'via', km: 1.5, name: 'Metà' }], dPlus: 52, dPlusPerKm: 17.3 } };
    Ch.render(box, fake, { onHover: function (info) { events.push(info); } });
    var wrap = box.querySelector('.chart-wrap');
    var tip = box.querySelector('.chart-tooltip');
    var mkt = box.querySelector('.chart-marktip');
    var svg = box.querySelector('.ec-svg');
    var btnIn = box.querySelector('[data-zoom="in"]'), btnOut = box.querySelector('[data-zoom="out"]'), btnFit = box.querySelector('[data-zoom="fit"]');
    function liveOverlay() { return box.querySelector('.ec-overlay'); }
    function centerOf(sel) { var rc = box.querySelector(sel).getBoundingClientRect(); return { x: rc.left + rc.width / 2, y: rc.top + rc.height / 2 }; }
    function pev(type, x, y, extra) {
      var init = { clientX: x, clientY: y, bubbles: true, pointerId: 3, pointerType: 'mouse', buttons: 0 };
      if (extra) for (var k in extra) init[k] = extra[k];
      return new PointerEvent(type, init);
    }
    ok('v1.9: badge r=12, nessuna etichetta fissa, tooltip marker nascosto', box.querySelector('.ec-steep-badge circle').getAttribute('r') === '12' && box.querySelector('.ec-steep-tag') === null && mkt.hidden && mkt.innerHTML === '', box.querySelector('.ec-steep-badge circle').getAttribute('r'));
    ok('v1.9: controlli zoom iniziali: + attivo, − e fit disabilitati, finestra intera', !btnIn.disabled && btnOut.disabled && btnFit.disabled && svg.getAttribute('data-start-km') === '0' && svg.getAttribute('data-end-km') === '3', svg.getAttribute('data-start-km') + '–' + svg.getAttribute('data-end-km'));

    var p2 = centerOf('.ec-steep-badge-2 circle');
    liveOverlay().dispatchEvent(pev('pointermove', p2.x, p2.y));
    ok('v1.9: hover sul badge 2 → etichetta «8,0% (4,6°)», tooltip standard nascosto', !mkt.hidden && /8,0% \(4,6°\)/.test(mkt.textContent) && !/200 m/.test(mkt.textContent) && tip.hidden && wrap.classList.contains('ec-over-marker'), mkt.textContent);
    ok('v1.9: hover sul badge 2 → onHover al km del badge (1,3 km, 132 m)', events.length === 1 && Math.abs(events[0].km - 1.3) < 0.02 && Math.abs(events[0].ele - 132) < 0.5, JSON.stringify(events[events.length - 1]));
    liveOverlay().dispatchEvent(pev('pointermove', p2.x + 1, p2.y + 1));
    ok('v1.9: restare sullo stesso badge non genera nuove notifiche', events.length === 1, events.length);
    var p1 = centerOf('.ec-steep-badge-1 circle');
    liveOverlay().dispatchEvent(pev('pointermove', p1.x, p1.y));
    ok('v1.9: hover sul badge 1 → etichetta «max 12,0% (6,8°)» e onHover a km 0,6', !mkt.hidden && /max 12,0% \(6,8°\)/.test(mkt.textContent) && !/200 m/.test(mkt.textContent) && events.length === 2 && Math.abs(events[1].km - 0.6) < 0.02, mkt.textContent);
    var pm = centerOf('.ec-max-dot');
    liveOverlay().dispatchEvent(pev('pointermove', pm.x, pm.y));
    ok('v1.9: hover sul punto di quota massima → «Quota max 152 m · km 2,2», tooltip nascosto', !mkt.hidden && /Quota max 152 m · km 2,2/.test(mkt.textContent) && tip.hidden && events.length === 3 && Math.abs(events[2].km - 2.2) < 0.02, mkt.textContent);
    var orc = liveOverlay().getBoundingClientRect();
    liveOverlay().dispatchEvent(pev('pointermove', orc.left + orc.width * 0.5, orc.top + orc.height * 0.7));
    ok('v1.9: lontano dai marker torna il tooltip standard con waypoint e cursore', mkt.hidden && !tip.hidden && /km 1,5/.test(tip.textContent) && /Metà · passaggio 2/.test(tip.textContent) && box.querySelector('.ec-cursor').style.display !== 'none' && !wrap.classList.contains('ec-over-marker') && tip.textContent.indexOf('pendenza') >= 0, tip.textContent.replace(/\s+/g, ' ').slice(0, 80));
    var evBeforeLeave = events.length;
    liveOverlay().dispatchEvent(new PointerEvent('pointerleave', { bubbles: false, pointerType: 'mouse' }));
    ok('v1.9: uscita dal grafico → etichette nascoste e onHover(null)', mkt.hidden && tip.hidden && events.length === evBeforeLeave + 1 && events[events.length - 1] === null, events.length);

    // zoom con pulsanti + − fit
    btnIn.click();
    svg = box.querySelector('.ec-svg');
    ok('v1.9: + dal pieno → finestra 0,75–2,25 km (metà, centrata), − e fit attivi', Math.abs(parseFloat(svg.getAttribute('data-start-km')) - 0.75) < 1e-6 && Math.abs(parseFloat(svg.getAttribute('data-end-km')) - 2.25) < 1e-6 && !btnOut.disabled && !btnFit.disabled && !btnIn.disabled && !box.querySelector('.chart-range').hidden, svg.getAttribute('data-start-km') + '–' + svg.getAttribute('data-end-km'));
    var yLabels = Array.prototype.map.call(box.querySelectorAll('.ec-y'), function (t) { return t.textContent; });
    var xLabels = Array.prototype.map.call(box.querySelectorAll('.ec-x'), function (t) { return t.textContent; });
    ok('v1.9: tacche ricalcolate e scala Y automatica sulla finestra (sparisce 80 m)', /vista km 0,8–2,3/.test(box.querySelector('.chart-range').textContent) && yLabels.indexOf('80') < 0 && yLabels.indexOf('120') >= 0 && xLabels.length >= 4 && xLabels[0] === '0,8', box.querySelector('.chart-range').textContent + ' | x ' + xLabels.join(',') + ' | y ' + yLabels.join(','));
    btnIn.click(); btnIn.click();
    svg = box.querySelector('.ec-svg');
    ok('v1.9: + fino al minimo 0,5 km, poi il pulsante si disabilita', Math.abs(parseFloat(svg.getAttribute('data-span-km')) - 0.5) < 1e-6 && btnIn.disabled && !btnOut.disabled, svg.getAttribute('data-span-km'));
    btnOut.click(); svg = box.querySelector('.ec-svg');
    ok('v1.9: − raddoppia l\'ampiezza (0,5 → 1,0 km)', Math.abs(parseFloat(svg.getAttribute('data-span-km')) - 1) < 1e-6 && !btnIn.disabled, svg.getAttribute('data-span-km'));
    btnFit.click(); svg = box.querySelector('.ec-svg');
    ok('v1.9: fit torna a tutto il percorso, − e fit disabilitati', parseFloat(svg.getAttribute('data-start-km')) === 0 && Math.abs(parseFloat(svg.getAttribute('data-end-km')) - 3) < 1e-6 && btnOut.disabled && btnFit.disabled && !btnIn.disabled && box.querySelector('.chart-range').hidden, svg.getAttribute('data-start-km') + '–' + svg.getAttribute('data-end-km'));

    // rotella: zoom ancorato al puntatore, hover/tooltip coerenti, limiti
    var ov = liveOverlay(); var orc2 = ov.getBoundingClientRect();
    var wx = orc2.left + orc2.width * 0.75, wy = orc2.top + orc2.height * 0.5;
    var evIn = new WheelEvent('wheel', { deltaY: -100, clientX: wx, clientY: wy, bubbles: true, cancelable: true });
    var notCancelledIn = ov.dispatchEvent(evIn);
    svg = box.querySelector('.ec-svg');
    var ws = parseFloat(svg.getAttribute('data-start-km')), we = parseFloat(svg.getAttribute('data-end-km'));
    ok('v1.9: rotella su → zoom verso il puntatore (ancora a 2,25 km resta al 75%)', notCancelledIn === false && Math.abs((ws + 0.75 * (we - ws)) - 2.25) < 0.01 && Math.abs((we - ws) - 1.5) < 1e-6, 'start ' + ws.toFixed(3) + ' end ' + we.toFixed(3));
    tip = box.querySelector('.chart-tooltip'); mkt = box.querySelector('.chart-marktip');
    ok('v1.9: dopo la rotella tooltip, quota e pendenza restano coerenti col puntatore', !tip.hidden && mkt.hidden && /km 2,3/.test(tip.textContent) && /152 m/.test(tip.textContent) && tip.textContent.indexOf('pendenza') >= 0, tip.textContent.replace(/\s+/g, ' ').slice(0, 80));
    var ov2 = liveOverlay();
    var notCancelledOut = ov2.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, clientX: wx, clientY: wy, bubbles: true, cancelable: true }));
    svg = box.querySelector('.ec-svg');
    ok('v1.9: rotella giù → torna al percorso intero', notCancelledOut === false && parseFloat(svg.getAttribute('data-start-km')) === 0 && Math.abs(parseFloat(svg.getAttribute('data-end-km')) - 3) < 1e-6, svg.getAttribute('data-start-km') + '–' + svg.getAttribute('data-end-km'));
    var notCancelledFull = liveOverlay().dispatchEvent(new WheelEvent('wheel', { deltaY: 100, clientX: wx, clientY: wy, bubbles: true, cancelable: true }));
    ok('v1.9: rotella giù già al pieno → nessuno zoom e la pagina può scorrere', notCancelledFull === true && Math.abs(parseFloat(liveOverlay().ownerSVGElement.getAttribute('data-span-km')) - 3) < 1e-6, notCancelledFull);

    // trascinamento orizzontale quando zoomati
    liveOverlay().dispatchEvent(new PointerEvent('pointerleave', { bubbles: false, pointerType: 'mouse' }));
    btnIn.click(); // 0,75–2,25 km, span 1,5
    svg = box.querySelector('.ec-svg');
    var dr = svg.getBoundingClientRect();
    var cx0 = dr.left + dr.width * 0.6, cy0 = dr.top + dr.height * 0.5;
    var dxPx = -80;
    wrap.dispatchEvent(pev('pointerdown', cx0, cy0, { pointerId: 21, button: 0, buttons: 1 }));
    wrap.dispatchEvent(pev('pointermove', cx0 + dxPx, cy0, { pointerId: 21, button: 0, buttons: 1 }));
    svg = box.querySelector('.ec-svg'); tip = box.querySelector('.chart-tooltip'); mkt = box.querySelector('.chart-marktip');
    var ds = parseFloat(svg.getAttribute('data-start-km')), de = parseFloat(svg.getAttribute('data-end-km'));
    var expectDelta = (-dxPx) / (dr.width / 1000) / 922 * 1.5;
    ok('v1.9: trascinamento a sinistra → la finestra scorre avanti (stessa ampiezza)', (ds - 0.75) > 0.05 && Math.abs((ds - 0.75) - expectDelta) < 0.01 && Math.abs((de - ds) - 1.5) < 1e-6 && wrap.classList.contains('ec-dragging') && tip.hidden && mkt.hidden, 'start ' + ds.toFixed(3) + ' atteso +' + expectDelta.toFixed(3));
    ok('v1.9: durante il trascinamento il puntino sulla mappa viene rimosso', events.length > 0 && events[events.length - 1] === null, JSON.stringify(events[events.length - 1]));
    wrap.dispatchEvent(pev('pointerup', cx0 + dxPx, cy0, { pointerId: 21, button: 0, buttons: 0 }));
    ok('v1.9: fine trascinamento → classe rimossa e finestra mantenuta', !wrap.classList.contains('ec-dragging') && Math.abs(parseFloat(box.querySelector('.ec-svg').getAttribute('data-start-km')) - ds) < 1e-6, box.querySelector('.ec-svg').getAttribute('data-start-km'));
    btnFit.click();
    svg = box.querySelector('.ec-svg'); dr = svg.getBoundingClientRect();
    wrap.dispatchEvent(pev('pointerdown', dr.left + dr.width * 0.5, dr.top + dr.height * 0.5, { pointerId: 22, button: 0, buttons: 1 }));
    wrap.dispatchEvent(pev('pointermove', dr.left + dr.width * 0.5 - 80, dr.top + dr.height * 0.5, { pointerId: 22, button: 0, buttons: 1 }));
    wrap.dispatchEvent(pev('pointerup', dr.left + dr.width * 0.5 - 80, dr.top + dr.height * 0.5, { pointerId: 22, button: 0, buttons: 0 }));
    svg = box.querySelector('.ec-svg');
    ok('v1.9: al pieno il trascinamento non sposta la vista', parseFloat(svg.getAttribute('data-start-km')) === 0 && Math.abs(parseFloat(svg.getAttribute('data-end-km')) - 3) < 1e-6 && !wrap.classList.contains('ec-dragging'));

    // tocco su un badge: etichetta visibile anche dopo il rilascio; si chiude toccando fuori
    var p1t = centerOf('.ec-steep-badge-1 circle');
    var ovt = liveOverlay();
    ovt.dispatchEvent(new PointerEvent('pointerdown', { clientX: p1t.x - 1, clientY: p1t.y - 1, bubbles: true, pointerId: 31, pointerType: 'touch', button: 0, buttons: 1 }));
    ovt.dispatchEvent(new PointerEvent('pointerup', { clientX: p1t.x - 1, clientY: p1t.y - 1, bubbles: true, pointerId: 31, pointerType: 'touch', button: 0, buttons: 0 }));
    ovt.dispatchEvent(new PointerEvent('pointerleave', { bubbles: false, pointerType: 'touch' }));
    mkt = box.querySelector('.chart-marktip');
    ok('v1.9: tocco su un badge → etichetta visibile anche dopo il rilascio', !mkt.hidden && /max 12,0% \(6,8°\)/.test(mkt.textContent) && !/200 m/.test(mkt.textContent), mkt.textContent);
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 32, pointerType: 'mouse', button: 0 }));
    ok('v1.9: tocco fuori dal grafico → etichetta nascosta e onHover(null)', mkt.hidden && events[events.length - 1] === null, mkt.textContent);
    box._tpChartCleanup && box._tpChartCleanup();
    box.parentNode.removeChild(box);
  })();

  section('v1.9.1 – Legenda chiara, pendenza max senza finestra visibile');
  (function () {
    function eleAt(dm) {
      if (dm <= 500) return 100;
      if (dm <= 700) return 100 + (dm - 500) * 0.12;
      if (dm <= 1200) return 124;
      if (dm <= 1400) return 124 + (dm - 1200) * 0.08;
      if (dm <= 2000) return 140;
      if (dm <= 2200) return 140 + (dm - 2000) * 0.06;
      return 152;
    }
    var steepPts = [];
    for (var i = 0; i <= 300; i++) steepPts.push({ lat: 45.3, lon: 11.4, ele: +eleAt(i * 10).toFixed(3), d: i * 10 });
    var box = document.createElement('div'); box.style.width = '680px'; document.body.appendChild(box);
    TP.Chart.render(box, { route: { points10m: steepPts, waypoints: [], dPlus: 52, dPlusPerKm: 17.3 } });
    var legend = box.querySelector('.steep-legend');
    var lt = legend.textContent.replace(/\s+/g, ' ');
    ok('legenda: «dislivello +24 m» esplicito e nessun «200 m»', /km 0,5–0,7 · 12,0% \(6,8°\) · dislivello \+24 m/.test(lt) && !/200 m/.test(lt), lt.slice(0, 120));
    var stats = box.querySelector('.chart-stats');
    var stat = stats.querySelector('span[title]');
    ok('intestazione: «pendenza max» senza «(200 m)», metodo nel title', !!stat && /12,0% \(6,8°\) pendenza max$/.test(stat.textContent.trim()) && stat.getAttribute('title') === 'Pendenza media massima calcolata su una finestra di 200 m' && !/\(200 m\)/.test(stats.textContent), stat && stat.getAttribute('title'));
    var bTitle = box.querySelector('.ec-steep-badge-1 title').textContent;
    ok('badge: title con km e dislivello, senza «su 200 m»', /Tratto più ripido: 12,0% \(6,8°\), km 0,5–0,7, dislivello \+24 m/.test(bTitle) && !/200 m/.test(bTitle), bTitle);
    var br = box.querySelector('.ec-steep-badge-1 circle').getBoundingClientRect();
    var overlay = box.querySelector('.ec-overlay');
    overlay.dispatchEvent(new PointerEvent('pointermove', { clientX: br.left + br.width / 2, clientY: br.top + br.height / 2, bubbles: true, pointerType: 'mouse' }));
    var mk = box.querySelector('.chart-marktip');
    ok('hover badge 1: «max 12,0% (6,8°)» senza «200 m»', !mk.hidden && /1 max 12,0% \(6,8°\)$/.test(mk.textContent.trim()) && !/200 m/.test(mk.textContent), mk.textContent);
    var br2 = box.querySelector('.ec-steep-badge-2 circle').getBoundingClientRect();
    overlay.dispatchEvent(new PointerEvent('pointermove', { clientX: br2.left + br2.width / 2, clientY: br2.top + br2.height / 2, bubbles: true, pointerType: 'mouse' }));
    ok('hover badge 2: «8,0% (4,6°)» senza prefisso «max» né «200 m»', !mk.hidden && /^2 8,0% \(4,6°\)$/.test(mk.textContent.trim()) && !/200 m/.test(mk.textContent), mk.textContent);
    ok('finestra di calcolo interna invariata: 200 m', C.chart.steepWindowM === 200 && TP.Chart.computeSteepSegments(steepPts).windowM === 200);
    box._tpChartCleanup && box._tpChartCleanup();
    box.parentNode.removeChild(box);
  })();

  section('v1.9.2 – Robustezza: escape output, nota percorso piatto');
  (function () {
    var R = TP.Report, Ch = TP.Chart;

    // 1) percorso piatto: nota «Percorso senza pendenze rilevanti.» e nessuna legenda
    var flat = [];
    for (var i = 0; i <= 100; i++) flat.push({ lat: 45, lon: 11, ele: 100, d: i * 10 });
    var box = document.createElement('div'); box.style.width = '680px'; document.body.appendChild(box);
    Ch.render(box, { route: { points10m: flat, waypoints: [], dPlus: 0, dPlusPerKm: 0 } });
    var note = box.querySelector('.steep-empty-note');
    ok('percorso piatto: nota «Percorso senza pendenze rilevanti.» e nessuna legenda', !!note && note.textContent === 'Percorso senza pendenze rilevanti.' && !box.querySelector('.steep-legend') && box.querySelectorAll('.ec-steep-band').length === 0 && box.querySelectorAll('.ec-steep-badge').length === 0, note && note.textContent);
    ok('percorso piatto: intestazione «– pendenza max»', /–<\/strong> pendenza max/.test(box.querySelector('.chart-stats').innerHTML));
    box._tpChartCleanup && box._tpChartCleanup(); box.parentNode.removeChild(box);

    // 2) escape del nome bici personalizzata nella sezione 3 (nota e noteLow)
    var evilName = '<img src=x onerror=alert(1)>';
    var profX = C.buildCustomProfile({ name: evilName, unpavedPct: 40 });
    ok('nome bici personalizzata conservato (28 caratteri) per il test di escape', profX.label === evilName && profX.label.length === 28, profX.label);
    function htmlFor(prof, unpavedPct) {
      return R.htmlSurfaceDifficulty({
        rideType: 'loop', input: { bikeType: 'custom' }, profile: prof,
        route: {
          km: 60, dPlus: 500, dPlusPerKm: 8.3, difficultyLabel: 'Impegnativo', difficultyKey: 'impegnativo', directionLabel: 'orario', eleMax: 200, durationMin: 180,
          surfaces: { pavedPct: 100 - unpavedPct, unpavedPct: unpavedPct, otherPct: 0, pavedKm: 60 * (100 - unpavedPct) / 100, unpavedKm: 60 * unpavedPct / 100, otherKm: 0 },
          traffic: { busyPct: 1, busyKm: 0.6, mediumPct: 10, cycleNetPct: 30 }
        }
      });
    }
    var hx = htmlFor(profX, 35);
    ok('escape sezione 3: nome bici con HTML non interpretato (nota normale)', hx.indexOf('&lt;img src=x onerror=alert(1)&gt;') >= 0 && hx.indexOf('<img') < 0, 'ok');
    var hx2 = htmlFor(profX, 5);
    ok('escape sezione 3: nome bici con HTML non interpretato (notaLow)', hx2.indexOf('&lt;img src=x onerror=alert(1)&gt;') >= 0 && hx2.indexOf('<img') < 0, 'ok');

    // 3) escape nomi località/waypoint in passaggi, GPX, KML, mappa
    var bad = '<b>Comune</b> & "X"';
    var wpsBad = [
      { seq: 1, kind: 'start', km: 0, lat: 45, lon: 11, name: bad, zone: null },
      { seq: 2, kind: 'end', km: 1, lat: 45.01, lon: 11, name: bad, zone: '<i>Zona</i>' }
    ];
    var resBad = {
      rideType: 'loop', input: { rideType: 'loop', bikeType: 'gravel' }, ref: { name: bad }, dest: null, profile: { label: 'Gravel', phrase: 'gravel' },
      route: { km: 1, dPlus: 10, dPlusPerKm: 10, directionLabel: 'orario', difficultyKey: 'facile', difficultyLabel: 'Facile', waypoints: wpsBad, points10m: [{ lat: 45, lon: 11, ele: 10, d: 0 }, { lat: 45.01, lon: 11, ele: 20, d: 1000 }] }
    };
    var hp = R.htmlPassages(resBad);
    ok('escape passaggi: nome waypoint non interpretato', hp.indexOf('&lt;b&gt;Comune&lt;/b&gt; &amp; &quot;X&quot;') >= 0 && hp.indexOf('<b>Comune') < 0 && hp.indexOf('<i>Zona') < 0);
    var filesBad = { gpxName: 'x.gpx', gpxSizeBytes: 100, kmlName: 'x.kml', kmlSizeBytes: 100, kmlFullName: 'x_c.kml', kmlFullSizeBytes: 100, kmlPoints: 2, kmlFullPoints: 2 };
    var gpxBad = TP.GPX.buildGPX(resBad);
    var kmlBad = TP.GPX.buildKML(resBad);
    ok('escape GPX/KML: nomi con HTML escapati', gpxBad.indexOf('&lt;b&gt;Comune&lt;/b&gt; &amp; &quot;X&quot;') >= 0 && gpxBad.indexOf('<b>Comune') < 0 && kmlBad.indexOf('&lt;b&gt;Comune&lt;/b&gt; &amp; &quot;X&quot;') >= 0 && kmlBad.indexOf('<b>Comune') < 0);
    var mapBad = R.htmlMap(resBad, filesBad);
    ok('escape mappa: alt con nome località escapato', mapBad.indexOf('&lt;b&gt;Comune&lt;/b&gt; &amp; &quot;X&quot;') >= 0 && mapBad.indexOf('<b>Comune') < 0);

    // 4) escape del tooltip del grafico con nome waypoint malevolo
    var ptsBad = [];
    for (var k = 0; k <= 200; k++) ptsBad.push({ lat: 45.3, lon: 11.4, ele: 100, d: k * 10 });
    var box2 = document.createElement('div'); box2.style.width = '680px'; document.body.appendChild(box2);
    Ch.render(box2, { route: { points10m: ptsBad, waypoints: [{ seq: 2, kind: 'via', km: 1.0, name: '<img src=x onerror=1>' }], dPlus: 0, dPlusPerKm: 0 } });
    var ov2 = box2.querySelector('.ec-overlay'); var rr = ov2.getBoundingClientRect();
    ov2.dispatchEvent(new PointerEvent('pointermove', { clientX: rr.left + rr.width * 0.5, clientY: rr.top + rr.height * 0.6, bubbles: true, pointerType: 'mouse' }));
    var tipEl = box2.querySelector('.chart-tooltip');
    ok('escape tooltip grafico: nome waypoint non interpretato', tipEl.innerHTML.indexOf('&lt;img src=x onerror=1&gt;') >= 0 && tipEl.innerHTML.indexOf('<img') < 0 && tipEl.textContent.indexOf('<img src=x onerror=1>') >= 0, tipEl.textContent.slice(0, 90));
    box2._tpChartCleanup && box2._tpChartCleanup(); box2.parentNode.removeChild(box2);
  })();

  section('v1.10.0 – Inglese di default, italiano, unità metriche/imperiali, Lightning');
  (function () {
    var Ch = TP.Chart, R = TP.Report;
    var keys = Object.keys(TP.I18N._dict);
    var missing = keys.filter(function (k) {
      var e = TP.I18N._dict[k];
      return !e || typeof e.en !== 'string' || !e.en.length || typeof e.it !== 'string' || !e.it.length;
    });
    ok('dizionario i18n: tutte le chiavi hanno testo EN e IT', keys.length > 150 && missing.length === 0, missing.slice(0, 5).join(','));
    ok('unità: default dalla lingua del browser (indipendente dalla lingua dell\'app)', TP.Units.defaultUnitsForLanguage('it') === 'metric' && TP.Units.defaultUnitsForLanguage('it-IT') === 'metric' && TP.Units.defaultUnitsForLanguage('en-US') === 'imperial' && TP.Units.defaultUnitsForLanguage('fr-FR') === 'imperial' && TP.Units._resolve(null, 'it-IT') === 'metric' && TP.Units._resolve(null, 'en-US') === 'imperial' && TP.Units._resolve('imperial', 'it-IT') === 'imperial' && TP.Units._resolve('metric', 'en-US') === 'metric');
    ok('i18n: interpolazione e chiave mancante', TP.I18N.t('nav.langSwitch.it') === 'Passa all\'italiano' && TP.I18N.t('non.esiste') === 'non.esiste');

    // Passa a inglese + imperiale
    TP.I18N.setLang('en', { reload: false });
    TP.Units.setUnits('imperial', { reload: false });
    ok('inglese: lingua e unità correnti', TP.I18N.getLang() === 'en' && TP.Units.get() === 'imperial' && document.documentElement.getAttribute('data-lang') === 'en' && document.documentElement.getAttribute('data-units') === 'imperial');
    ok('numeri EN: 1,234.5 (mentre IT usa 1.234,5)', G.fmtNum(1234.5, 1) === '1,234.5' && TP.I18N.t('nav.theme.dark') === 'Dark theme');
    ok('unità imperiali: conversioni e formattazione', TP.Units.fmtDist(100, 1) === '62.1 mi' && TP.Units.fmtEle(100, 0) === '328 ft' && TP.Units.fmtRatio(10, 1) === '52.8 ft/mi' && Math.abs(TP.Units.toKmFromInput('40') - 64.37376) < 1e-6);
    var limImp = TP.Units.limits();
    ok('limiti distanza in miglia: 9.4–186.4 mi, default 60 km → 37.3 mi', limImp.min === 9.4 && limImp.max === 186.4 && TP.Units.fromKm(60, limImp.decimals) === 37.3, JSON.stringify(limImp));
    ok('config EN: bici, difficoltà, tipi di giro', C.profiles.gravel.label === 'Gravel' && C.profiles.corsa.label === 'Road racing bike' && C.difficulty.facile.label === 'Easy' && C.difficulty.molto_impegnativo.label === 'Very challenging' && C.rideTypes.loop.label === 'Loop' && C.rideTypes.point.label === 'One way' && C.rideTypes.point.fileSlug === 'oneway' && C.strings.directions.CW === 'clockwise');
    var customEn = C.buildCustomProfile({ name: '', unpavedPct: 40 });
    ok('bici personalizzata EN: nome predefinito, nota e frase in inglese', customEn.label === 'Custom bike' && /ideal unpaved 30–50%/.test(customEn.note) && /«Custom bike»/.test(customEn.phrase) && customEn.routingLabel === 'gravel', customEn.note);
    ok('config: indirizzo Lightning esatto', C.lightningAddress === 'albatross@cake.cash');

    // Risultato sintetico (anello 60 km, 500 m D+, Impegnativo)
    var wps = [
      { seq: 1, kind: 'start', km: 0, lat: 45.31, lon: 11.38, ele: 20, name: 'Cologna Veneta', zone: null },
      { seq: 2, kind: 'via', km: 20, lat: 45.42, lon: 11.5, ele: 80, name: 'Lonigo', zone: 'Colli Berici' },
      { seq: 3, kind: 'end', km: 60, lat: 45.31, lon: 11.38, ele: 20, name: 'Cologna Veneta', zone: '' }
    ];
    var pts = [{ lat: 45.31, lon: 11.38, ele: 20, d: 0 }, { lat: 45.35, lon: 11.44, ele: 120, d: 30000 }, { lat: 45.31, lon: 11.38, ele: 20, d: 60000 }];
    var routeEn = {
      km: 60, dPlus: 500, dPlusPerKm: 8.3, difficultyKey: 'impegnativo', difficultyLabel: C.difficulty.impegnativo.label,
      directionLabel: C.strings.directions.CW, eleMax: 200, durationMin: 180, rideType: 'loop',
      surfaces: { pavedPct: 85, unpavedPct: 15, otherPct: 0, pavedKm: 51, unpavedKm: 9, otherKm: 0 },
      traffic: { busyPct: 5, busyKm: 3, mediumPct: 10, cycleNetPct: 30 },
      zones: [{ name: 'Colli Berici', kmInside: 20, covered: true, pct: 33, distKm: 0 }],
      waypoints: wps, points10m: pts
    };
    var resEn = { rideType: 'loop', input: { rideType: 'loop', bikeType: 'gravel', distanceKm: 60 }, ref: { name: 'Cologna Veneta' }, dest: null, profile: C.profiles.gravel, route: routeEn, zones: routeEn.zones, notices: [] };
    var descEn = R.buildDescription(resEn);
    ok('descrizione EN imperiale: frase naturale con mi, ft, ft/mi', /^Gravel loop of 37\.3 mi starting and ending in Cologna Veneta, ridden clockwise\./.test(descEn) && /The route crosses Colli Berici, passing through Lonigo\./.test(descEn) && /elevation gain \(43\.8 ft\/mi\) and challenging difficulty/.test(descEn) && /climbs to about 656 ft/.test(descEn), descEn.slice(0, 160));
    var htmlEn = R.htmlSurfaceDifficulty(resEn);
    ok('sezione 3 EN: titoli, unità ft/ft-mi e etichette inglesi', /Surface type/.test(htmlEn) && /Difficulty/.test(htmlEn) && /Bike: <strong>Gravel<\/strong> · 43\.8 ft\/mi of elevation gain/.test(htmlEn) && /1,640 ft/.test(htmlEn) && /656 ft/.test(htmlEn) && /31\.7 mi/.test(htmlEn) && /Busy roads:/.test(htmlEn) && htmlEn.indexOf('Scarica') < 0);
    var passEn = R.htmlPassages(resEn);
    ok('passaggi EN: tag Start/Finish e distanze in mi', /<span class="tag tag-green">Start<\/span>/.test(passEn) && /<span class="tag tag-green">Finish<\/span>/.test(passEn) && /37\.3 mi/.test(passEn) && /12\.4 mi/.test(passEn), 'ok');
    var filesEn = { gpxName: 'TrackablePath_cologna-veneta_loop_37mi_gravel.gpx', gpxSizeBytes: 4096, kmlName: 'TrackablePath_cologna-veneta_loop_37mi_gravel.kml', kmlSizeBytes: 40000, kmlFullName: 'TrackablePath_cologna-veneta_loop_37mi_gravel_full.kml', kmlFullSizeBytes: 220000, kmlPoints: 700, kmlFullPoints: 6000 };
    var gpxHtmlEn = R.htmlGPX(resEn, filesEn);
    ok('sezione 5 EN: pulsanti e metadati in inglese', /Download GPX/.test(gpxHtmlEn) && /Download KML \(Google My Maps\)/.test(gpxHtmlEn) && /Download full KML/.test(gpxHtmlEn) && /<strong>Light<\/strong>/.test(gpxHtmlEn) && /<strong>Full<\/strong>/.test(gpxHtmlEn) && /track points/.test(gpxHtmlEn) && gpxHtmlEn.indexOf('Scarica') < 0);
    var mapEn = R.htmlMap(resEn, filesEn);
    ok('sezione 4 EN: download PNG, alt e nota in inglese con mi', /Download PNG image/.test(mapEn) && /alt="Route map: 37\.3 mi loop starting and ending in Cologna Veneta"/.test(mapEn) && /Interactive map/.test(mapEn) && mapEn.indexOf('Scarica') < 0);

    // GPX / KML / nomi file in inglese + imperiale
    var gpxEn = TP.GPX.buildGPX(resEn);
    var kmlFullEn = TP.GPX.buildKMLFull(resEn);
    ok('GPX EN: metadati in inglese/imperiali', /Trackable Path – Cologna Veneta – 37\.3 mi/.test(gpxEn) && /Loop Gravel of 37\.3 mi, direction: clockwise, elevation gain about 1,640 ft/.test(gpxEn) && /Cologna Veneta \(start\/finish\)/.test(gpxEn));
    ok('KML completo EN: nome, descrizione e suffisso _full', /Full route \(37\.3 mi\)/.test(kmlFullEn) && /Loop Gravel, 37\.3 mi, elevation gain \+1,640 ft\. Full track/.test(kmlFullEn) && /Cologna Veneta \(start\/finish\)/.test(kmlFullEn));
    ok('nomi file EN/imperiali: _loop_..._mi_ e _full.kml', TP.GPX.fileBaseName(resEn, 'gpx') === 'TrackablePath_cologna-veneta_loop_37mi_gravel.gpx' && TP.GPX.fileBaseName(resEn, 'kml', 'completo') === 'TrackablePath_cologna-veneta_loop_37mi_gravel_full.kml', TP.GPX.fileBaseName(resEn, 'gpx') + ' | ' + TP.GPX.fileBaseName(resEn, 'kml', 'completo'));

    // Grafico EN imperiale
    function eleAt(dm) {
      if (dm <= 500) return 100;
      if (dm <= 700) return 100 + (dm - 500) * 0.12;
      if (dm <= 1200) return 124;
      if (dm <= 1400) return 124 + (dm - 1200) * 0.08;
      if (dm <= 2000) return 140;
      if (dm <= 2200) return 140 + (dm - 2000) * 0.06;
      return 152;
    }
    var steepPts = [];
    for (var i = 0; i <= 300; i++) steepPts.push({ lat: 45.3, lon: 11.4, ele: +eleAt(i * 10).toFixed(3), d: i * 10 });
    var box = document.createElement('div'); box.style.width = '680px'; document.body.appendChild(box);
    Ch.render(box, { route: { points10m: steepPts, waypoints: [], dPlus: 52, dPlusPerKm: 17.3 } });
    var axes = Array.prototype.map.call(box.querySelectorAll('.ec-axis-label'), function (t) { return t.textContent; });
    var xLabels = Array.prototype.map.call(box.querySelectorAll('.ec-x'), function (t) { return t.textContent; });
    var yLabels = Array.prototype.map.call(box.querySelectorAll('.ec-y'), function (t) { return t.textContent; });
    var statsTxt = box.querySelector('.chart-stats').textContent;
    var legendTxt = box.querySelector('.steep-legend').textContent.replace(/\s+/g, ' ');
    ok('grafico EN imperiale: titolo, assi mi/ft e tacche con punto decimale', box.querySelector('.chart-title').textContent === 'Elevation profile' && axes.indexOf('distance (mi)') >= 0 && axes.indexOf('elevation (ft)') >= 0 && xLabels.some(function (v) { return v.indexOf('.') >= 0; }) && yLabels.indexOf('400') >= 0 && yLabels.indexOf('600') >= 0, axes.join(',') + ' | y ' + yLabels.join(','));
    ok('grafico EN imperiale: statistiche ft e ft/mi, pendenza max', /171 ft/.test(statsTxt) && /499 ft/.test(statsTxt) && /91\.3 ft\/mi/.test(statsTxt) && /12\.0% \(6\.8°\) max gradient/.test(statsTxt) && box.querySelector('.chart-stats span[title]').getAttribute('title') === 'Maximum average gradient calculated over a 656 ft window', statsTxt);
    ok('grafico EN imperiale: legenda in mi/ft e pendenza con punto', /0\.3–0\.4 mi · 12\.0% \(6\.8°\) · elevation gain \+79 ft/.test(legendTxt), legendTxt.slice(0, 120));
    ok('grafico EN: suggerimenti zoom in inglese', /Elevation chart zoom/.test(box.innerHTML) && /Zoom in on the chart/.test(box.innerHTML) && /Show the whole profile/.test(box.innerHTML));
    var ov = box.querySelector('.ec-overlay'); var rc = ov.getBoundingClientRect();
    ov.dispatchEvent(new PointerEvent('pointermove', { clientX: rc.left + rc.width * 0.2, clientY: rc.top + rc.height * 0.6, bubbles: true, pointerType: 'mouse' }));
    var tip = box.querySelector('.chart-tooltip');
    ok('tooltip EN imperiale: mi, ft e gradient in % e gradi', /0\.4 mi/.test(tip.textContent) && /367 ft/.test(tip.textContent) && /gradient \+12\.0% \(6\.8°\)/.test(tip.textContent), tip.textContent.replace(/\s+/g, ' ').slice(0, 90));
    box.querySelector('[data-zoom="in"]').click();
    var svgEn = box.querySelector('.ec-svg'); var rangeTxt = box.querySelector('.chart-range').textContent;
    var xZoom = Array.prototype.map.call(box.querySelectorAll('.ec-x'), function (t) { return t.textContent; });
    ok('zoom EN imperiale: intervallo in mi e tacche ricalcolate', /^view 0\.2–1\.1 mi$/.test(rangeTxt) && xZoom.length >= 3, rangeTxt + ' | ' + xZoom.join(','));
    box._tpChartCleanup && box._tpChartCleanup(); box.parentNode.removeChild(box);
    var flatPtsEn = []; for (var f = 0; f <= 100; f++) flatPtsEn.push({ lat: 45, lon: 11, ele: 100, d: f * 10 });
    var boxF = document.createElement('div'); boxF.style.width = '600px'; document.body.appendChild(boxF);
    Ch.render(boxF, { route: { points10m: flatPtsEn, waypoints: [], dPlus: 0, dPlusPerKm: 0 } });
    ok('grafico EN: nota percorso senza pendenze in inglese', boxF.querySelector('.steep-empty-note').textContent === 'Route with no significant gradients.', boxF.querySelector('.steep-empty-note').textContent);
    boxF._tpChartCleanup && boxF._tpChartCleanup(); boxF.parentNode.removeChild(boxF);

    // Avvisi di compatibilità EN imperiali
    var alertsEn = TP.Feasibility.checkGeometry({
      rideType: 'loop', distanceKm: 15, difficulty: 'facile',
      start: { name: 'Cologna Veneta', lat: 45.30988, lon: 11.38458 },
      zones: [{ name: 'Colli Euganei', lat: 45.31063, lon: 11.71008, bbox: [11.611, 45.394, 11.799, 45.221] }]
    });
    ok('avvisi EN imperiali: titolo, messaggio in mi e azione «Set distance»', alertsEn.length === 1 && alertsEn[0].title === 'Area and distance incompatible' && /mi/.test(alertsEn[0].message) && /^Set distance to ~\d+ mi$/.test(alertsEn[0].fixes[0].label), alertsEn[0] && (alertsEn[0].title + ' | ' + alertsEn[0].fixes[0].label));
    ok('avvisi EN: fix «Remove area»', alertsEn[0].fixes[1].label === 'Remove area');

    // Combinazioni: EN metrico e IT imperiale
    TP.Units.setUnits('metric', { reload: false });
    ok('EN metrico: distanze in km, lingua restata inglese', TP.Units.fmtDist(100, 1) === '100.0 km' && TP.I18N.t('nav.guide') === 'Quick guide' && TP.Units.fmtEle(100, 0) === '100 m');
    TP.I18N.setLang('it', { reload: false });
    TP.Units.setUnits('imperial', { reload: false });
    var descItImp = R.buildDescription(resEn);
    ok('IT imperiale: descrizione italiana con mi e ft', /^Anello gravel di 37,3 mi/.test(descItImp) && /1\.640 ft di dislivello positivo \(43,8 ft\/mi\)/.test(descItImp) && /656 ft di quota/.test(descItImp), descItImp.slice(0, 130));
    ok('numeri IT: 1.234,5', G.fmtNum(1234.5, 1) === '1.234,5');

    // Ripristina italiano + metrico per i test successivi
    TP.I18N.setLang('it', { reload: false });
    TP.Units.setUnits('metric', { reload: false });
    ok('ripristino IT metrico: unità e lingua', TP.Units.fmtDist(100, 1) === '100,0 km' && TP.I18N.t('nav.guide') === 'Guida rapida' && C.rideTypes.loop.label === 'Anello');
  })();

  section('v1.11.0 – Preferenze indipendenti: lingua, unità, tema');
  (function () {
    var I = TP.I18N, U = TP.Units;
    // Default unità dalla lingua del browser (non dalla lingua dell'app)
    var cases = [['it', 'metric'], ['it-IT', 'metric'], ['it-CH', 'metric'], ['IT', 'metric'], ['en', 'imperial'], ['en-US', 'imperial'], ['fr-FR', 'imperial'], ['de', 'imperial'], ['', 'imperial'], [undefined, 'imperial']];
    ok('defaultUnitsForLanguage: it* → metrico, tutti gli altri → imperiale', cases.every(function (c) { return U.defaultUnitsForLanguage(c[0]) === c[1]; }), cases.map(function (c) { return String(c[0]) + '→' + U.defaultUnitsForLanguage(c[0]); }).join(' '));
    ok('getDefault(): coerente con navigator.language / navigator.languages[0]', U.getDefault() === U.defaultUnitsForLanguage((navigator.languages && navigator.languages[0]) || navigator.language || 'en'), U.getDefault() + ' | ' + ((navigator.languages && navigator.languages[0]) || navigator.language));
    ok('chiavi i18n dei nuovi selettori presenti in EN e IT', ['nav.theme.group', 'nav.lang.group', 'nav.lang.itLabel', 'nav.lang.enLabel'].every(function (k) { var e = I._dict[k]; return e && e.en && e.it; }));
    ok('etichette selettori EN/IT', I.t('nav.lang.itLabel') === 'Italiano' && I.t('nav.lang.enLabel') === 'Inglese' && I.t('nav.theme.group') === 'Tema');

    // Stato di partenza controllato: IT + metrico, entrambe le preferenze salvate
    I.setLang('it', { reload: false });
    U.setUnits('metric', { reload: false });
    // Cambiare lingua NON cambia le unità
    I.setLang('en', { reload: false });
    ok('cambio lingua IT→EN: unità invariate (resta metrico) e tp-units intatto', U.get() === 'metric' && localStorage.getItem('tp-units') === 'metric' && localStorage.getItem('tp-lang') === 'en' && U.fmtDist(10, 0) === '10 km');
    // Cambiare unità NON cambia la lingua
    U.setUnits('imperial', { reload: false });
    ok('cambio unità metrico→imperiale: lingua invariata (resta inglese) e tp-lang intatto', I.getLang() === 'en' && localStorage.getItem('tp-lang') === 'en' && localStorage.getItem('tp-units') === 'imperial' && I.t('nav.guide') === 'Quick guide' && U.fmtDist(10, 1) === '6.2 mi');
    I.setLang('it', { reload: false });
    ok('cambio lingua EN→IT con unità imperiali esplicite: restano imperiali', U.get() === 'imperial' && localStorage.getItem('tp-units') === 'imperial' && I.getLang() === 'it' && U.fmtDist(10, 1) === '6,2 mi');
    U.setUnits('metric', { reload: false });
    ok('cambio unità imperiale→metrico: lingua resta italiana', I.getLang() === 'it' && localStorage.getItem('tp-lang') === 'it' && U.get() === 'metric' && I.t('nav.guide') === 'Guida rapida');
    // Senza tp-units, onLanguageChange non altera le unità correnti (indipendenza anche senza scelta esplicita)
    try { localStorage.removeItem('tp-units'); } catch (e) {}
    U.onLanguageChange('en');
    ok('onLanguageChange non modifica le unità correnti (nessuna dipendenza dalla lingua)', U.get() === 'metric');
    // Chiavi separate: il tema non viene toccato da lingua/unità
    var thBefore = localStorage.getItem('tp-theme');
    I.setLang('en', { reload: false });
    U.setUnits('imperial', { reload: false });
    ok('tema non modificato da lingua/unità', localStorage.getItem('tp-theme') === thBefore);

    // Ripristino IT + metrico
    I.setLang('it', { reload: false });
    U.setUnits('metric', { reload: false });
    ok('ripristino finale IT metrico', I.getLang() === 'it' && U.get() === 'metric' && I.t('nav.theme.group') === 'Tema');
  })();

  section('v1.12.0 – Tasto Home, etichette home e hint dinamici');
  (function () {
    var I = TP.I18N, U = TP.Units;

    // Etichette localizzate del tasto Home e pill aggiornate dello stato vuoto
    I.setLang('it', { reload: false });
    ok('v1.12: etichetta Home IT', I.t('nav.home') === 'Torna alla schermata iniziale', I.t('nav.home'));
    ok('v1.12: pill home aggiornate IT (mappa interattiva, GPX, KML e TCX)', I.t('empty.pill.map') === 'Mappa interattiva (+ PNG)' && I.t('empty.pill.gpx') === 'GPX, KML e TCX' && I.t('empty.pill.desc') === 'Descrizione' && I.t('empty.pill.chart') === 'Grafico altimetrico' && I.t('empty.pill.ride') === 'Anello o Solo andata' && !I.has('empty.pill.png'), I.t('empty.pill.map') + ' | ' + I.t('empty.pill.gpx'));
    I.setLang('en', { reload: false });
    ok('v1.12: etichetta Home EN e pill home aggiornate EN', I.t('nav.home') === 'Back to start' && I.t('empty.pill.map') === 'Interactive map (+ PNG)' && I.t('empty.pill.gpx') === 'GPX, KML and TCX' && I.t('empty.pill.wps') === 'Waypoints every 5–10 km' && I.t('empty.pill.surface') === 'Surface & difficulty', I.t('nav.home') + ' | ' + I.t('empty.pill.map') + ' | ' + I.t('empty.pill.gpx'));

    // Hint distanza e difficoltà nelle quattro combinazioni lingua/unità
    I.setLang('it', { reload: false });
    U.setUnits('metric', { reload: false });
    ok('v1.12: hint distanza IT metrico (aggiornato a 300 km / ±15%)', U.distanceHint() === '15–300 km · ±15%', U.distanceHint());
    ok('v1.12: hint difficoltà IT metrico (tutte le fasce)', U.difficultyBandHint('facile') === 'Facile: 0–3 m/km (≈ 0,0–15,8 ft/mi)' && U.difficultyBandHint('medio') === 'Medio: 3–6 m/km (≈ 15,8–31,7 ft/mi)' && U.difficultyBandHint('impegnativo') === 'Impegnativo: 6–11 m/km (≈ 31,7–58,1 ft/mi)' && U.difficultyBandHint('molto_impegnativo') === 'Molto impegnativo: 11–18 m/km (≈ 58,1–95,0 ft/mi)', U.difficultyBandHint('impegnativo') + ' | ' + U.difficultyBandHint('molto_impegnativo'));

    I.setLang('en', { reload: false });
    U.setUnits('metric', { reload: false });
    ok('v1.12: hint distanza EN metrico (aggiornato a 300 km / ±15%)', U.distanceHint() === '15–300 km · ±15%', U.distanceHint());
    ok('v1.12: hint difficoltà EN metrico', U.difficultyBandHint('impegnativo') === 'Challenging: 6–11 m/km (≈ 31.7–58.1 ft/mi)' && U.difficultyBandHint('facile') === 'Easy: 0–3 m/km (≈ 0.0–15.8 ft/mi)', U.difficultyBandHint('impegnativo'));

    I.setLang('en', { reload: false });
    U.setUnits('imperial', { reload: false });
    ok('v1.12: hint distanza EN imperiale (aggiornato a 186.4 mi / ±15%)', U.distanceHint() === '9.4–186.4 mi · ±15%', U.distanceHint());
    ok('v1.12: hint difficoltà EN imperiale (unità attiva primaria, tutte le fasce)', U.difficultyBandHint('facile') === 'Easy: 0.0–15.8 ft/mi (≈ 0–3 m/km)' && U.difficultyBandHint('medio') === 'Medium: 15.8–31.7 ft/mi (≈ 3–6 m/km)' && U.difficultyBandHint('impegnativo') === 'Challenging: 31.7–58.1 ft/mi (≈ 6–11 m/km)' && U.difficultyBandHint('molto_impegnativo') === 'Very challenging: 58.1–95.0 ft/mi (≈ 11–18 m/km)', U.difficultyBandHint('impegnativo') + ' | ' + U.difficultyBandHint('molto_impegnativo'));

    I.setLang('it', { reload: false });
    U.setUnits('imperial', { reload: false });
    ok('v1.12: hint distanza IT imperiale (virgola decimale, aggiornato a 186,4 mi / ±15%)', U.distanceHint() === '9,4–186,4 mi · ±15%', U.distanceHint());
    ok('v1.12: hint difficoltà IT imperiale (unità attiva primaria)', U.difficultyBandHint('impegnativo') === 'Impegnativo: 31,7–58,1 ft/mi (≈ 6–11 m/km)' && U.difficultyBandHint('facile') === 'Facile: 0,0–15,8 ft/mi (≈ 0–3 m/km)', U.difficultyBandHint('impegnativo'));
    ok('v1.12: hint difficoltà con chiave non valida vuoto', U.difficultyBandHint('inesistente') === '' && U.difficultyBandHint('') === '', U.difficultyBandHint('inesistente'));

    // Ripristino IT + metrico
    I.setLang('it', { reload: false });
    U.setUnits('metric', { reload: false });
    ok('v1.12: ripristino IT metrico', I.getLang() === 'it' && U.get() === 'metric' && U.distanceHint() === '15–300 km · ±15%');
  })();

  section('v1.13.0 – Intervalli di fondo, puntini colorati e riga «Fondo» nel tooltip');
  (function () {
    var P = TP.Providers, Ch = TP.Chart;

    // Costruzione intervalli: normalizzazione, unione categorie adiacenti, scarto voci non valide
    var built = P._buildSurfaceSegments([
      { length: 1, cat: 'paved' }, { length: 1, cat: 'paved' },
      { length: 2, cat: 'unpaved' }, { length: 1, cat: 'other' },
      { length: 0, cat: 'paved' }, { length: -3, cat: 'unpaved' }
    ], 10);
    var builtBad = P._buildSurfaceSegments([{ length: 1, cat: 'paved' }, { length: 1, cat: 'boh' }], 2);
    ok('v1.13: buildSurfaceSegments unisce categorie adiacenti, normalizza a totalKm e tratta categorie ignote come other',
      built.length === 3 && built[0].fromKm === 0 && built[0].toKm === 4 && built[0].cat === 'paved' &&
      built[1].fromKm === 4 && built[1].toKm === 8 && built[1].cat === 'unpaved' &&
      built[2].fromKm === 8 && built[2].toKm === 10 && built[2].cat === 'other' &&
      builtBad.length === 2 && builtBad[0].cat === 'paved' && builtBad[1].cat === 'other' && builtBad[1].toKm === 2,
      JSON.stringify(built) + ' | ' + JSON.stringify(builtBad));
    ok('v1.13: buildSurfaceSegments vuoto su input non valido', P._buildSurfaceSegments([], 10).length === 0 && P._buildSurfaceSegments(null, 10).length === 0 && P._buildSurfaceSegments([{ length: 0, cat: 'paved' }], 10).length === 0);

    // Segmentazione da messaggi BRouter (Distance = lunghezza segmento, WayTags come da risposta reale)
    var header = ['Longitude', 'Latitude', 'Elevation', 'Distance', 'CostPerKm', 'ElevCost', 'TurnCost', 'NodeCost', 'InitialCost', 'WayTags'];
    var brouterMsgs = [
      header,
      [11.38, 45.31, 20, 300, 1, 0, 0, 0, 0, 'highway=residential surface=asphalt'],
      [11.381, 45.311, 21, 200, 1, 0, 0, 0, 0, 'highway=residential surface=asphalt'],
      [11.385, 45.315, 22, 500, 1, 0, 0, 0, 0, 'highway=track surface=gravel'],
      [11.39, 45.32, 23, 100, 1, 0, 0, 0, 0, 'highway=residential surface=sett'],
      [11.391, 45.321, 24, 100, 1, 0, 0, 0, 0, 'highway=path']
    ];
    var bSeg = P._surfaceSegmentsFromMessages(brouterMsgs, 1.2);
    ok('v1.13: segmenti da messaggi BRouter (paved/unpaved/other, uniti e allineati)',
      bSeg.length === 4 &&
      bSeg[0].cat === 'paved' && Math.abs(bSeg[0].toKm - 0.5) < 1e-9 &&
      bSeg[1].cat === 'unpaved' && Math.abs(bSeg[1].fromKm - 0.5) < 1e-9 && Math.abs(bSeg[1].toKm - 1.0) < 1e-9 &&
      bSeg[2].cat === 'other' && Math.abs(bSeg[2].fromKm - 1.0) < 1e-9 && Math.abs(bSeg[2].toKm - 1.1) < 1e-9 &&
      bSeg[3].cat === 'unpaved' && Math.abs(bSeg[3].fromKm - 1.1) < 1e-9 && Math.abs(bSeg[3].toKm - 1.2) < 1e-9,
      JSON.stringify(bSeg));
    ok('v1.13: segmenti da messaggi BRouter vuoti se mancano righe', P._surfaceSegmentsFromMessages(null, 1).length === 0 && P._surfaceSegmentsFromMessages([header], 1).length === 0);

    // Segmentazione da edge Valhalla (ordinamento per begin_shape_index e categoria)
    var vEdges = [
      { length: 1, surface: 'gravel', use: 'track', begin_shape_index: 10 },
      { length: 1, surface: 'asphalt', use: 'road', begin_shape_index: 0 },
      { length: 1, surface: 'sett', use: 'road', begin_shape_index: 20 },
      { length: 1, surface: '', use: 'cycleway', begin_shape_index: 30 }
    ];
    var vSeg = P._surfaceSegmentsFromValhallaEdges(vEdges, 4);
    ok('v1.13: segmenti da edge Valhalla ordinati per begin_shape_index',
      vSeg.length === 4 && vSeg[0].cat === 'paved' && vSeg[0].toKm === 1 && vSeg[1].cat === 'unpaved' && vSeg[1].fromKm === 1 && vSeg[1].toKm === 2 && vSeg[2].cat === 'other' && vSeg[2].fromKm === 2 && vSeg[2].toKm === 3 && vSeg[3].cat === 'paved' && vSeg[3].fromKm === 3 && vSeg[3].toKm === 4,
      JSON.stringify(vSeg));
    var vSegNoIdx = P._surfaceSegmentsFromValhallaEdges([{ length: 2, surface: 'gravel' }, { length: 2, surface: 'asphalt' }], 5);
    ok('v1.13: segmenti Valhalla senza indici mantengono l\'ordine e normalizzano la lunghezza', vSegNoIdx.length === 2 && vSegNoIdx[0].cat === 'unpaved' && Math.abs(vSegNoIdx[0].toKm - 2.5) < 1e-9 && vSegNoIdx[1].cat === 'paved' && Math.abs(vSegNoIdx[1].toKm - 5) < 1e-9, JSON.stringify(vSegNoIdx));
    ok('v1.13: segmenti Valhalla vuoti su input non valido', P._surfaceSegmentsFromValhallaEdges(null, 4).length === 0 && P._surfaceSegmentsFromValhallaEdges([{ length: 0, surface: 'asphalt' }], 4).length === 0);

    // Ricerca della categoria al km (confini, estremi, fuori intervallo, buchi, dati assenti)
    var gSeg = [{ fromKm: 0, toKm: 0.5, cat: 'paved' }, { fromKm: 0.5, toKm: 1.0, cat: 'unpaved' }, { fromKm: 1.0, toKm: 1.2, cat: 'other' }];
    ok('v1.13: surfaceCategoryAt ai confini (il km di confine appartiene al segmento successivo)',
      G.surfaceCategoryAt(gSeg, 0) === 'paved' && G.surfaceCategoryAt(gSeg, 0.49) === 'paved' && G.surfaceCategoryAt(gSeg, 0.5) === 'unpaved' && G.surfaceCategoryAt(gSeg, 0.75) === 'unpaved' && G.surfaceCategoryAt(gSeg, 1.0) === 'other' && G.surfaceCategoryAt(gSeg, 1.2) === 'other',
      [0, 0.49, 0.5, 0.75, 1.0, 1.2].map(function (k) { return k + ':' + G.surfaceCategoryAt(gSeg, k); }).join(' '));
    ok('v1.13: surfaceCategoryAt → unknown per dati assenti, fuori intervallo, buchi o categoria non valida',
      G.surfaceCategoryAt(null, 0.2) === 'unknown' && G.surfaceCategoryAt([], 0.2) === 'unknown' && G.surfaceCategoryAt(gSeg, -0.1) === 'unknown' && G.surfaceCategoryAt(gSeg, 1.3) === 'unknown' && G.surfaceCategoryAt(gSeg, NaN) === 'unknown' &&
      G.surfaceCategoryAt([{ fromKm: 0, toKm: 1, cat: 'paved' }, { fromKm: 2, toKm: 3, cat: 'other' }], 1.5) === 'unknown' &&
      G.surfaceCategoryAt([{ fromKm: 0, toKm: 1, cat: 'boh' }], 0.5) === 'unknown');

    // Grafico: pallino del cursore e riga «Fondo: …» nel tooltip, sincronizzati con il campione
    var pts = [];
    for (var i = 0; i <= 200; i++) pts.push({ lat: 45.3, lon: 11.4, ele: 100 + i * 0.2, d: i * 10 }); // 2 km
    var box = document.createElement('div'); box.style.width = '640px'; document.body.appendChild(box);
    var resSeg = { route: { points10m: pts, waypoints: [], dPlus: 40, dPlusPerKm: 20, surfaces: { segments: [{ fromKm: 0, toKm: 0.7, cat: 'paved' }, { fromKm: 0.7, toKm: 1.4, cat: 'unpaved' }, { fromKm: 1.4, toKm: 2, cat: 'other' }] } } };
    Ch.render(box, resSeg);
    var ov = box.querySelector('.ec-overlay'); var rc = ov.getBoundingClientRect();
    function hoverFrac(f) { ov.dispatchEvent(new PointerEvent('pointermove', { clientX: rc.left + rc.width * f, clientY: rc.top + rc.height * 0.5, bubbles: false })); }
    function curClass() { return box.querySelector('.ec-cursor-dot').getAttribute('class'); }
    function tipSurface() { return box.querySelector('.tip-surface').textContent.replace(/\s+/g, ' ').trim(); }
    hoverFrac(0.15);
    var c1 = curClass(), s1 = tipSurface(), d1 = box.querySelector('.tip-surf-dot').getAttribute('class');
    hoverFrac(0.5);
    var c2 = curClass(), s2 = tipSurface(), d2 = box.querySelector('.tip-surf-dot').getAttribute('class');
    hoverFrac(0.85);
    var c3 = curClass(), s3 = tipSurface(), d3 = box.querySelector('.tip-surf-dot').getAttribute('class');
    ok('v1.13: grafico IT – pallino e riga Fondo seguono il fondo del campione (asfalto → sterrato → altro)',
      /surf-paved/.test(c1) && s1 === 'Fondo: Asfalto' && /surf-paved/.test(d1) &&
      /surf-unpaved/.test(c2) && s2 === 'Fondo: Sterrato / ghiaia' && /surf-unpaved/.test(d2) &&
      /surf-other/.test(c3) && s3 === 'Fondo: Altro' && /surf-other/.test(d3) && !box.querySelector('.chart-tooltip').hidden,
      [c1, s1, c2, s2, c3, s3].join(' | '));
    TP.I18N.setLang('en', { reload: false });
    hoverFrac(0.85); var sEnOther = tipSurface();
    hoverFrac(0.5); var sEnUnp = tipSurface();
    hoverFrac(0.15); var sEnPav = tipSurface();
    ok('v1.13: grafico EN – riga Surface con etichette inglesi', sEnPav === 'Surface: Asphalt' && sEnUnp === 'Surface: Unpaved / gravel' && sEnOther === 'Surface: Other', [sEnPav, sEnUnp, sEnOther].join(' | '));
    TP.I18N.setLang('it', { reload: false });
    box._tpChartCleanup && box._tpChartCleanup(); box.parentNode.removeChild(box);

    // Senza intervalli di fondo: pallino verde storico e riga «Fondo: non disponibile»
    var boxU = document.createElement('div'); boxU.style.width = '640px'; document.body.appendChild(boxU);
    Ch.render(boxU, { route: { points10m: pts, waypoints: [], dPlus: 40, dPlusPerKm: 20 } });
    var ovU = boxU.querySelector('.ec-overlay'); var rcU = ovU.getBoundingClientRect();
    ovU.dispatchEvent(new PointerEvent('pointermove', { clientX: rcU.left + rcU.width * 0.5, clientY: rcU.top + rcU.height * 0.5, bubbles: false }));
    var cU = boxU.querySelector('.ec-cursor-dot').getAttribute('class');
    var sU = boxU.querySelector('.tip-surface').textContent.replace(/\s+/g, ' ').trim();
    var dU = boxU.querySelector('.tip-surf-dot').getAttribute('class');
    ok('v1.13: grafico senza dati di fondo – pallino unknown e riga «Fondo: non disponibile»', /surf-unknown/.test(cU) && sU === 'Fondo: non disponibile' && /surf-unknown/.test(dU), cU + ' | ' + sU);
    boxU._tpChartCleanup && boxU._tpChartCleanup(); boxU.parentNode.removeChild(boxU);

    // Chiavi i18n della riga Fondo (EN/IT)
    var keys13 = ['chart.tipSurface', 'chart.surf.paved', 'chart.surf.unpaved', 'chart.surf.other', 'chart.surf.unknown'];
    ok('v1.13: chiavi i18n riga Fondo presenti in EN e IT', keys13.every(function (k) { var e = TP.I18N._dict[k]; return e && typeof e.en === 'string' && e.en.length && typeof e.it === 'string' && e.it.length; }));
  })();

  section('v1.14.0 – Distanza massima 300 km e limiti dinamici da config');
  (function () {
    var I = TP.I18N, U = TP.Units, F = TP.Feasibility;

    ok('v1.14: config – distanza 15–300 km', C.planner.minDistanceKm === 15 && C.planner.maxDistanceKm === 300, C.planner.minDistanceKm + '–' + C.planner.maxDistanceKm);
    I.setLang('it', { reload: false });
    U.setUnits('metric', { reload: false });
    var lm = U.limits();
    ok('v1.14: limiti metrici 15–300 km (step 1, 0 decimali)', lm.min === 15 && lm.max === 300 && lm.step === 1 && lm.decimals === 0, JSON.stringify(lm));
    ok('v1.14: hint distanza IT metrico aggiornato', U.distanceHint() === '15–300 km · ±15%', U.distanceHint());
    U.setUnits('imperial', { reload: false });
    var li = U.limits();
    ok('v1.14: limiti imperiali 9.4–186.4 mi (step 0.1, 1 decimale)', li.min === 9.4 && li.max === 186.4 && li.step === 0.1 && li.decimals === 1, JSON.stringify(li));
    ok('v1.14: 300 km → 186.4 mi e conversione input coerente col limite', U.fromKm(300, li.decimals) === 186.4 && Math.abs(U.toKmFromInput('186.4') - 299.98) < 0.02 && U.toKmFromInput('186.4') <= 300 && U.toKmFromInput('186.5') > 300, U.toKmFromInput('186.4').toFixed(3) + ' km');
    ok('v1.14: hint distanza IT imperiale aggiornato', U.distanceHint() === '9,4–186,4 mi · ±15%', U.distanceHint());
    I.setLang('en', { reload: false });
    U.setUnits('imperial', { reload: false });
    ok('v1.14: hint distanza EN imperiale aggiornato', U.distanceHint() === '9.4–186.4 mi · ±15%', U.distanceHint());
    U.setUnits('metric', { reload: false });
    ok('v1.14: hint distanza EN metrico aggiornato', U.distanceHint() === '15–300 km · ±15%', U.distanceHint());

    // I limiti leggono dinamicamente config.js (unica fonte): prova temporanea con 250 km
    var oldMax = C.planner.maxDistanceKm;
    C.planner.maxDistanceKm = 250;
    var dynMetric = U.limits();
    U.setUnits('imperial', { reload: false });
    var dynImp = U.limits();
    I.setLang('it', { reload: false });
    var dynHint = U.distanceHint();
    C.planner.maxDistanceKm = oldMax;
    I.setLang('it', { reload: false });
    U.setUnits('metric', { reload: false });
    ok('v1.14: limits() e distanceHint() derivano da config.planner.maxDistanceKm', dynMetric.max === 250 && dynImp.max === 155.3 && dynHint === '9,4–155,3 mi · ±15%' && U.limits().max === 300 && U.distanceHint() === '15–300 km · ±15%', JSON.stringify(dynMetric) + ' | ' + JSON.stringify(dynImp) + ' | ' + dynHint);

    // Suggerimento distanza e waypoint al nuovo limite (tolleranza ±15% da v1.15)
    ok('v1.14: suggestDistanceKm – 320 km richiesti → 290, 335 km → null (oltre il massimo)', F.suggestDistanceKm(320) === 290 && F.suggestDistanceKm(335) === null, F.suggestDistanceKm(320) + ' | ' + F.suggestDistanceKm(335));
    var k300 = G.pickGapCount(300, C.planner.waypointIdealGapKm, C.planner.waypointMinGapKm, C.planner.waypointMaxGapKm);
    var gap300 = 300 / k300;
    ok('v1.14: 300 km → 37 tratte (38 waypoint) con passo ~8,1 km in [5,10]', k300 === 37 && gap300 >= 5 && gap300 <= 10, k300 + ' tratte, passo ' + gap300.toFixed(2) + ' km');
    ok('v1.14: form.hint cita i percorsi oltre 200 km in EN e IT', (function () {
      I.setLang('en', { reload: false });
      var en = I.t('form.hint');
      I.setLang('it', { reload: false });
      var it = I.t('form.hint');
      return en.indexOf('over 200 km') >= 0 && it.indexOf('oltre 200 km') >= 0;
    })());
    ok('v1.14: ripristino IT metrico', I.getLang() === 'it' && U.get() === 'metric' && U.limits().max === 300);
  })();

  section('v1.15.0 – Anelli senza andata/ritorno, tolleranza ±15% e nuovi avvisi');
  (function () {
    var I = TP.I18N, U = TP.Units, F = TP.Feasibility, P = TP.Planner;

    // Configurazione e hint dinamici
    ok('v1.15: config – tolleranza ±15%, comfort ±10%, rientro pulito 300 m, screening 1.18',
      C.planner.tolerance === 0.15 && C.planner.comfortTolerance === 0.10 && C.planner.cleanRetraceKm === 0.30 && C.planner.retraceExtraMax >= 4 && C.planner.screenMaxFactor >= 1.18,
      JSON.stringify({ tol: C.planner.tolerance, comfort: C.planner.comfortTolerance, clean: C.planner.cleanRetraceKm, screenMax: C.planner.screenMaxFactor }));
    I.setLang('it', { reload: false }); U.setUnits('metric', { reload: false });
    var hItMet = U.distanceHint();
    U.setUnits('imperial', { reload: false });
    var hItImp = U.distanceHint();
    I.setLang('en', { reload: false });
    var hEnImp = U.distanceHint();
    U.setUnits('metric', { reload: false });
    var hEnMet = U.distanceHint();
    ok('v1.15: hint distanza ±15% nelle quattro combinazioni',
      hItMet === '15–300 km · ±15%' && hItImp === '9,4–186,4 mi · ±15%' && hEnImp === '9.4–186.4 mi · ±15%' && hEnMet === '15–300 km · ±15%',
      [hItMet, hItImp, hEnImp, hEnMet].join(' | '));

    // Tolleranza dinamica: prova temporanea a ±12% (hint e messaggi)
    var oldTol = C.planner.tolerance;
    C.planner.tolerance = 0.12;
    I.setLang('it', { reload: false }); U.setUnits('metric', { reload: false });
    var h12m = U.distanceHint();
    U.setUnits('imperial', { reload: false });
    var h12i = U.distanceHint();
    var msgNoLoop = I.t('perr.noLoopValid', { L: '60 km', tol: Math.round(C.planner.tolerance * 100) });
    var msgFeas = I.t('feas.zoneDistLoop.msg', { L: '60 km', max: '67,2 km', zones: 'X', min: '70 km', tol: Math.round(C.planner.tolerance * 100) });
    C.planner.tolerance = oldTol;
    I.setLang('it', { reload: false }); U.setUnits('metric', { reload: false });
    ok('v1.15: tolleranza dinamica in hint, errori planner e avvisi compatibilità (±12%)',
      h12m === '15–300 km · ±12%' && h12i === '9,4–186,4 mi · ±12%' && msgNoLoop.indexOf('±12%') >= 0 && msgFeas.indexOf('±12%') >= 0 && U.distanceHint() === '15–300 km · ±15%',
      [h12m, h12i, msgNoLoop.slice(0, 55), msgFeas.slice(0, 55)].join(' | '));

    // Compatibilità: suggerimenti e messaggi col nuovo ±15%
    ok('v1.15: suggestDistanceKm con ±15% – 330 → 300, 335 → null',
      F.suggestDistanceKm(330) === 300 && F.suggestDistanceKm(335) === null, F.suggestDistanceKm(330) + ' | ' + F.suggestDistanceKm(335));
    var stC = { name: 'Cologna Veneta', lat: 45.30988, lon: 11.38458 };
    var stE = { name: 'Este', lat: 45.2201668, lon: 11.6589117 };
    var zoneEug = { name: 'Colli Euganei', lat: 45.3106, lon: 11.7101, bbox: [11.6111749, 45.3936288, 11.7986291, 45.2207431] };
    var gLoop = F.checkGeometry({ rideType: 'loop', distanceKm: 15, start: stC, zones: [zoneEug] });
    var gPoint = F.checkGeometry({ rideType: 'point', distanceKm: 20, start: stC, dest: stE, zones: [] });
    ok('v1.15: messaggi di compatibilità citano ±15% (non più ±10%)',
      gLoop.length === 1 && gLoop[0].severity === 'error' && gLoop[0].message.indexOf('±15%') >= 0 && gLoop[0].message.indexOf('±10%') < 0 &&
      gPoint.length === 1 && gPoint[0].code === 'direct-too-long' && gPoint[0].message.indexOf('±15%') >= 0 && gPoint[0].message.indexOf('±10%') < 0,
      gLoop[0].message.slice(0, 65) + ' | ' + gPoint[0].message.slice(0, 65));

    // Geometria: anello pulito, lollipop con "manico" lungo, lollipop corto
    function makeLollipop(stemM, radiusM, nStem, nCirc) {
      var pts = [], d = 0, prev = null, lat0 = 45.31, lon0 = 11.45, k = 111195, kl = k * Math.cos(G.toRad(lat0));
      function add(lat, lon) { var p = { lat: lat, lon: lon, ele: 10 }; if (prev) d += G.distanceM(prev, p); p.d = d; pts.push(p); prev = p; }
      add(lat0, lon0);
      for (var i = 1; i <= nStem; i++) add(lat0 + (stemM * i / nStem) / k, lon0);
      var cN = stemM + radiusM;
      for (var j = 1; j <= nCirc; j++) {
        var ang = Math.PI + (j / nCirc) * Math.PI * 2;
        add(lat0 + (cN + radiusM * Math.cos(ang)) / k, lon0 + (radiusM * Math.sin(ang)) / kl);
      }
      for (var r = nStem - 1; r >= 0; r--) add(lat0 + (stemM * r / nStem) / k, lon0);
      return pts;
    }
    var circ = makeCircle(true, 500, 400);
    var gClean = G.analyzeGeometry(circ, { simplifyStepM: 10 });
    ok('v1.15: anello pulito – retracedKm e stemKm ~0, accettabile',
      gClean.retracedKm < 0.05 && gClean.stemKm < 0.05 && P._acceptableGeometry({ geometry: gClean }, 'loop') === true && P._acceptableGeometry({ geometry: gClean, breakdown: { geometry: { score: 0.1 } } }, 'loop') === true,
      'retr ' + gClean.retracedKm.toFixed(3) + ' stem ' + gClean.stemKm.toFixed(3));
    var lolli = makeLollipop(900, 500, 60, 160);
    var gLolli = G.analyzeGeometry(lolli, { simplifyStepM: 10 });
    ok('v1.15: lollipop 900 m – rientro e manico rilevati (~0,9–1,1 km), non pulito',
      gLolli.retracedKm > 0.8 && gLolli.retracedKm < 1.2 && gLolli.stemKm > 0.8 && gLolli.stemKm < 1.2 && P._acceptableGeometry({ geometry: gLolli }, 'loop') === false,
      'retr ' + gLolli.retracedKm.toFixed(3) + ' stem ' + gLolli.stemKm.toFixed(3) + ' overlap ' + gLolli.overlapKm.toFixed(3));
    var lolliShort = makeLollipop(100, 400, 10, 120);
    var gShort = G.analyzeGeometry(lolliShort, { simplifyStepM: 10 });
    ok('v1.15: lollipop corto 100 m – sotto soglia 300 m, accettabile',
      gShort.retracedKm > 0.1 && gShort.retracedKm <= 0.30 && gShort.stemKm <= 0.30 && P._acceptableGeometry({ geometry: gShort }, 'loop') === true,
      'retr ' + gShort.retracedKm.toFixed(3) + ' stem ' + gShort.stemKm.toFixed(3));
    ok('v1.15: un alto score Geometria non rende pulito un lollipop; stem oltre soglia non è pulito; fallback overlapKm',
      P._acceptableGeometry({ geometry: { retracedKm: 0.8, stemKm: 0.8, overlapKm: 0.8, crossings: 0, reverseRatio: 0.05 }, breakdown: { geometry: { score: 0.9 } } }, 'loop') === false &&
      P._acceptableGeometry({ geometry: { retracedKm: 0.1, stemKm: 0.5, overlapKm: 0.1, crossings: 0, reverseRatio: 0.05 } }, 'loop') === false &&
      P._acceptableGeometry({ geometry: { overlapKm: 0.5, crossings: 0, reverseRatio: 0.05 } }, 'loop') === false &&
      P._acceptableGeometry({ geometry: { overlapKm: 0.8, crossings: 2, reverseRatio: 0.10 }, breakdown: { geometry: { score: 0.6 } } }, 'point') === true);

    // Messaggi di errore/avviso delle unità caricate nei test unitari: segnaposto {tol} e resa ±15%
    var tolKeys = ['perr.noLoopValid', 'perr.directTooLong', 'perr.noPointValid', 'feas.zoneDistLoop.msg', 'feas.zoneTightLoop.msg', 'feas.directTooLong.msg', 'feas.zoneDistPoint.msg'];
    ok('v1.15: messaggi planner/feasibility con {tol} in EN e IT e resa ±15%',
      tolKeys.every(function (k) { var e = I._dict[k]; return e && e.en.indexOf('{tol}') >= 0 && e.it.indexOf('{tol}') >= 0; }) &&
      I.t('perr.noLoopValid', { L: '60 km', tol: 15 }) === 'Non sono riuscito a trovare un anello entro il ±15% di 60 km con questi criteri. Prova a modificare leggermente la distanza, il punto di partenza o la zona.' &&
      I.t('feas.zoneDistPoint.msg', { start: 'A', finish: 'B', zones: 'Z', min: '40 km', max: '69 km', L: '60 km', tol: 15 }).indexOf('±15% di 60 km') >= 0,
      I.t('perr.noLoopValid', { L: '60 km', tol: 15 }).slice(0, 65));
  })();

  section('v1.16.0 – Opzione «Pulizia manici», gruppi di rientro e soglia severa');
  (function () {
    var I = TP.I18N, P = TP.Planner;

    ok('v1.16: config – soglia severa 80 m, budget extra 10, soglia normale 300 m',
      C.planner.cleanRetraceStrictKm === 0.08 && C.planner.retraceStrictExtraMax === 10 && C.planner.cleanRetraceKm === 0.30,
      JSON.stringify({ strict: C.planner.cleanRetraceStrictKm, extra: C.planner.retraceStrictExtraMax, normal: C.planner.cleanRetraceKm }));
    ok('v1.16: soglia pulizia – default e cleanSpurs true = 80 m; cleanSpurs false = 300 m',
      P._cleanLimitForInput({}) === C.planner.cleanRetraceStrictKm &&
      P._cleanLimitForInput({ cleanSpurs: true }) === C.planner.cleanRetraceStrictKm &&
      P._cleanLimitForInput({ cleanSpurs: false }) === C.planner.cleanRetraceKm);
    ok('v1.16: chiavi i18n opzione Pulizia manici in EN e IT',
      I._dict['form.cleanSpurs.label'] && I._dict['form.cleanSpurs.label'].en === 'Remove out-and-back spurs' && I._dict['form.cleanSpurs.label'].it === 'Pulizia manici' &&
      I._dict['form.cleanSpurs.hint'] && I._dict['form.cleanSpurs.hint'].en.length > 20 && I._dict['form.cleanSpurs.hint'].it.length > 20);

    // Cerchio pulito: nessun gruppo di rientro
    var circ = makeCircle(true, 500, 400);
    var gClean = G.analyzeGeometry(circ, { simplifyStepM: 10 });
    ok('v1.16: cerchio pulito – nessun gruppo di rientro', gClean.retraceGroups.length === 0 && gClean.retracedKm < 0.05 && gClean.stemKm < 0.05, JSON.stringify(gClean.retraceGroups));

    // Lollipop (manico di accesso alla partenza): gruppo endpoint
    function makeLollipop(stemM, radiusM, nStem, nCirc) {
      var pts = [], d = 0, prev = null, lat0 = 45.31, lon0 = 11.45, k = 111195, kl = k * Math.cos(G.toRad(lat0));
      function add(lat, lon) { var p = { lat: lat, lon: lon, ele: 10 }; if (prev) d += G.distanceM(prev, p); p.d = d; pts.push(p); prev = p; }
      add(lat0, lon0);
      for (var i = 1; i <= nStem; i++) add(lat0 + (stemM * i / nStem) / k, lon0);
      var cN = stemM + radiusM;
      for (var j = 1; j <= nCirc; j++) { var ang = Math.PI + (j / nCirc) * Math.PI * 2; add(lat0 + (cN + radiusM * Math.cos(ang)) / k, lon0 + (radiusM * Math.sin(ang)) / kl); }
      for (var r = nStem - 1; r >= 0; r--) add(lat0 + (stemM * r / nStem) / k, lon0);
      return pts;
    }
    var gL900 = G.analyzeGeometry(makeLollipop(900, 500, 60, 160), { simplifyStepM: 10 });
    ok('v1.16: lollipop 900 m – gruppo endpoint con lunghezza ~0,9 km e punta vicino al bordo del cappio',
      gL900.retraceGroups.length === 1 && gL900.retraceGroups[0].kind === 'endpoint' && gL900.retraceGroups[0].lengthKm > 0.8 && gL900.retraceGroups[0].lengthKm < 1.2 && gL900.retraceGroups[0].tipKm > 0.7 && gL900.retraceGroups[0].tipKm < 1.2 && gL900.stemKm > 0.8,
      JSON.stringify(gL900.retraceGroups));
    var gL100 = G.analyzeGeometry(makeLollipop(100, 400, 10, 120), { simplifyStepM: 10 });
    ok('v1.16: lollipop 100 m – gruppo endpoint, pulito con soglia normale ma non con soglia severa (80 m)',
      gL100.retraceGroups.length === 1 && gL100.retraceGroups[0].kind === 'endpoint' && gL100.retraceGroups[0].lengthKm > 0.1 && gL100.retraceGroups[0].lengthKm <= 0.30 &&
      P._acceptableGeometry({ geometry: gL100 }, 'loop', C.planner.cleanRetraceKm) === true &&
      P._acceptableGeometry({ geometry: gL100 }, 'loop', C.planner.cleanRetraceStrictKm) === false,
      JSON.stringify(gL100.retraceGroups) + ' | ' + gL100.stemKm.toFixed(3));
    // Manovra di giunzione molto corta (60 m di collo su percorso ricampionato a 10 m): ignorata
    var gL60 = G.analyzeGeometry(G.resamplePath(makeLollipop(60, 400, 6, 160), 10), { simplifyStepM: 25 });
    var gL120 = G.analyzeGeometry(G.resamplePath(makeLollipop(120, 400, 12, 160), 10), { simplifyStepM: 25 });
    ok('v1.16: manovra corta 60 m ignorata; manico 120 m rilevato come endpoint (~0,10 km) e non pulito con soglia 80 m',
      gL60.retraceGroups.length === 0 && gL60.retracedKm === 0 && gL60.stemKm === 0 &&
      P._acceptableGeometry({ geometry: gL60 }, 'loop', C.planner.cleanRetraceStrictKm) === true &&
      gL120.retraceGroups.length === 1 && gL120.retraceGroups[0].kind === 'endpoint' && gL120.retraceGroups[0].lengthKm >= 0.08 && gL120.retraceGroups[0].lengthKm <= 0.20 &&
      P._acceptableGeometry({ geometry: gL120 }, 'loop', C.planner.cleanRetraceStrictKm) === false &&
      P._acceptableGeometry({ geometry: gL120 }, 'loop', C.planner.cleanRetraceKm) === true,
      JSON.stringify(gL60.retraceGroups) + ' | ' + JSON.stringify(gL120.retraceGroups));

    // Anello pulito con un manico INTERNO (pollice): giunzione a metà percorso, punta a nord, ritorno alla giunzione
    function makeInternalSpur() {
      var pts = [], d = 0, prev = null, lat0 = 45.31, lon0 = 11.45, k = 111195, kl = k * Math.cos(G.toRad(lat0));
      function add(lat, lon) { var p = { lat: lat, lon: lon, ele: 10 }; if (prev) d += G.distanceM(prev, p); p.d = d; pts.push(p); prev = p; }
      function walk(e0, n0, e1, n1, steps) { for (var s = 1; s <= steps; s++) { var f = s / steps; add(lat0 + (n0 + (n1 - n0) * f) / k, lon0 + (e0 + (e1 - e0) * f) / kl); } }
      add(lat0, lon0);
      walk(0, 0, 1000, 0, 40);        // start → giunzione A (1 km a est)
      walk(1000, 0, 1000, 500, 20);   // manico: A → punta a nord (500 m)
      walk(1000, 500, 1000, 0, 20);   // manico: ritorno alla giunzione A
      walk(1000, 0, 1000, -500, 20);  // giro: A → sud
      walk(1000, -500, 0, -500, 40);  // ovest
      walk(0, -500, 0, 0, 20);        // nord → partenza
      return pts;
    }
    var gInt = G.analyzeGeometry(makeInternalSpur(), { simplifyStepM: 10 });
    ok('v1.16: manico interno 500 m – gruppo internal, stemKm 0, rientro ~0,5 km, non pulito né con soglia 300 m',
      gInt.retraceGroups.length === 1 && gInt.retraceGroups[0].kind === 'internal' && gInt.retraceGroups[0].lengthKm > 0.4 && gInt.retraceGroups[0].lengthKm < 0.65 &&
      gInt.retraceGroups[0].tipKm > 1.2 && gInt.retraceGroups[0].tipKm < 1.8 && gInt.retraceGroups[0].returnStartKm > 1.4 && gInt.retraceGroups[0].returnStartKm < 2.0 &&
      gInt.stemKm < 0.05 && gInt.retracedKm > 0.4 &&
      P._acceptableGeometry({ geometry: gInt }, 'loop', C.planner.cleanRetraceKm) === false &&
      P._acceptableGeometry({ geometry: gInt }, 'loop', C.planner.cleanRetraceStrictKm) === false,
      JSON.stringify(gInt.retraceGroups) + ' | stem ' + gInt.stemKm.toFixed(3) + ' retr ' + gInt.retracedKm.toFixed(3));

    // Soglia severa passata come terzo parametro a _acceptableGeometry
    var gMid = { retracedKm: 0.22, stemKm: 0.0, overlapKm: 0.22, crossings: 0, reverseRatio: 0.05 };
    ok('v1.16: _acceptableGeometry – 220 m pulito con soglia 300 m, non pulito con soglia 80 m; 50 m pulito con entrambe',
      P._acceptableGeometry({ geometry: gMid }, 'loop') === true &&
      P._acceptableGeometry({ geometry: gMid }, 'loop', 0.30) === true &&
      P._acceptableGeometry({ geometry: gMid }, 'loop', 0.08) === false &&
      P._acceptableGeometry({ geometry: { retracedKm: 0.05, stemKm: 0.02, overlapKm: 0.05, crossings: 0, reverseRatio: 0.05 } }, 'loop', 0.08) === true);
  })();

  section('v1.17.0 – Rigenerazione senza manici e taglio coerente dei manici interni');

  (function () {
    var P = TP.Planner, G = TP.Geo;

    ok('v1.17: config – recovery 20 valutazioni, finestra OSRM 0.62–1.32, soglia severa 80 m',
      C.planner.retraceRecoveryMax === 20 && C.planner.retraceRecoveryMinFactor === 0.62 && C.planner.retraceRecoveryMaxFactor === 1.32 &&
      C.planner.cleanRetraceStrictKm === 0.08 && C.planner.retraceStrictExtraMax === 10,
      JSON.stringify({ rec: C.planner.retraceRecoveryMax, min: C.planner.retraceRecoveryMinFactor, max: C.planner.retraceRecoveryMaxFactor }));

    // Segmenti di fondo: taglio di un intervallo [18, 22] km su 40 km
    var segs = [
      { fromKm: 0, toKm: 10, cat: 'paved' },
      { fromKm: 10, toKm: 20, cat: 'unpaved' },
      { fromKm: 20, toKm: 30, cat: 'other' },
      { fromKm: 30, toKm: 40, cat: 'paved' }
    ];
    var cutSegs = P._trimSurfaceSegments(segs, [{ startKm: 18, endKm: 22 }], 40);
    var segSum = cutSegs.reduce(function (s, x) { return s + (x.toKm - x.fromKm); }, 0);
    ok('v1.17: taglio segmenti di fondo – 40→36 km, categorie e confini coerenti, copertura continua',
      cutSegs.length === 4 && Math.abs(segSum - 36) < 1e-6 &&
      cutSegs[0].cat === 'paved' && Math.abs(cutSegs[0].fromKm - 0) < 1e-6 && Math.abs(cutSegs[0].toKm - 10) < 1e-6 &&
      cutSegs[1].cat === 'unpaved' && Math.abs(cutSegs[1].fromKm - 10) < 1e-6 && Math.abs(cutSegs[1].toKm - 18) < 1e-6 &&
      cutSegs[2].cat === 'other' && Math.abs(cutSegs[2].fromKm - 18) < 1e-6 && Math.abs(cutSegs[2].toKm - 26) < 1e-6 &&
      cutSegs[3].cat === 'paved' && Math.abs(cutSegs[3].fromKm - 26) < 1e-6 && Math.abs(cutSegs[3].toKm - 36) < 1e-6,
      JSON.stringify(cutSegs));

    var mergedSegs = P._trimSurfaceSegments([
      { fromKm: 0, toKm: 10, cat: 'paved' },
      { fromKm: 10, toKm: 40, cat: 'unpaved' }
    ], [{ startKm: 20, endKm: 22 }], 40);
    ok('v1.17: taglio segmenti – pezzi adiacenti della stessa categoria uniti (10→38 km)',
      mergedSegs.length === 2 && Math.abs(mergedSegs[1].fromKm - 10) < 1e-6 && Math.abs(mergedSegs[1].toKm - 38) < 1e-6 &&
      mergedSegs[1].cat === 'unpaved', JSON.stringify(mergedSegs));
    var totSegs = P._surfaceTotalsFromSegments(cutSegs);
    ok('v1.17: totali fondo dai segmenti tagliati – 20 km asfalto, 8 km sterrato, 8 km altro, 36 km',
      totSegs && Math.abs(totSegs.pavedKm - 20) < 1e-6 && Math.abs(totSegs.unpavedKm - 8) < 1e-6 && Math.abs(totSegs.otherKm - 8) < 1e-6 && Math.abs(totSegs.totalKm - 36) < 1e-6,
      JSON.stringify(totSegs));

    // Traccia grezza: 30 m a est, manico di 20 m a nord e ritorno, poi 50 m a est
    // (120 m totali). Il taglio [30, 70] m elimina il manico: restano 80 m.
    var lat0 = 45.31, lon0 = 11.45, k = 111195;
    var mLon = 1 / (k * Math.cos(G.toRad(lat0)));
    var rawPath = [[0, 0], [5, 0], [10, 0], [15, 0], [20, 0], [25, 0], [30, 0],
      [30, 5], [30, 10], [30, 15], [30, 20], [30, 15], [30, 10], [30, 5], [30, 0],
      [35, 0], [40, 0], [45, 0], [50, 0], [55, 0], [60, 0], [65, 0], [70, 0], [75, 0], [80, 0]];
    var rawLine = rawPath.map(function (en) { return { lat: lat0 + en[1] / k, lon: lon0 + en[0] * mLon, ele: 10 }; });
    var tr = P._trimRawTrack(rawLine, [{ startM: 30, endM: 70 }]);
    ok('v1.17: taglio traccia grezza – manico di 40 m (andata+ritorno) eliminato, da 120 m a 80 m, estremi conservati',
      !!tr && Math.abs(tr.removedM - 40) < 0.5 && Math.abs(tr.totalM - 120) < 0.5 &&
      Math.abs(G.totalLengthM(tr.points) - 80) < 0.5 && tr.points.length < rawLine.length &&
      Math.abs(G.distanceM(tr.points[0], rawLine[0])) < 0.01 &&
      Math.abs(G.distanceM(tr.points[tr.points.length - 1], rawLine[rawLine.length - 1])) < 0.01,
      tr ? ('removed ' + tr.removedM.toFixed(1) + ' total ' + tr.totalM.toFixed(1) + ' new ' + G.totalLengthM(tr.points).toFixed(1) + ' n ' + tr.points.length) : 'null');

    // Anello quadrato 1 km × 1 km con manico interno di 300 m sul lato est
    function makeSpurLoop() {
      var pts = [], d = 0, prev = null;
      function add(lat, lon) { var p = { lat: lat, lon: lon, ele: 10 }; if (prev) d += G.distanceM(prev, p); p.d = d; pts.push(p); prev = p; }
      function walk(e0, n0, e1, n1, stepM) {
        var len = Math.max(Math.abs(e1 - e0), Math.abs(n1 - n0));
        var steps = Math.max(1, Math.round(len / stepM));
        for (var s = 1; s <= steps; s++) {
          var f = s / steps;
          add(lat0 + (n0 + (n1 - n0) * f) / k, lon0 + (e0 + (e1 - e0) * f) / (k * Math.cos(G.toRad(lat0))));
        }
      }
      add(lat0, lon0);
      walk(0, 0, 1000, 0, 10);          // lato sud
      walk(1000, 0, 1000, 500, 10);     // metà lato est
      walk(1000, 500, 1300, 500, 10);   // manico: giunzione → punta (300 m)
      walk(1300, 500, 1000, 500, 10);   // manico: ritorno
      walk(1000, 500, 1000, 1000, 10);  // resto del lato est
      walk(1000, 1000, 0, 1000, 10);    // lato nord
      walk(0, 1000, 0, 0, 10);          // lato ovest → partenza
      return pts;
    }
    var spurPts = makeSpurLoop();
    var rawSpur = spurPts.map(function (p) { return { lat: p.lat, lon: p.lon, ele: p.ele }; });
    var gSpur = G.analyzeGeometry(spurPts, { simplifyStepM: 25 });
    var intGroups = gSpur.retraceGroups.filter(function (g) { return g.kind === 'internal'; });
    var oldKm = spurPts[spurPts.length - 1].d / 1000;
    var recSpur = {
      cand: { id: 0, sector: 0, ring: 0, lat: lat0, lon: lon0, zones: [], path: [], ccw: false, totalOSRM: oldKm, h: 0, zc: 0 },
      res: {
        points: rawSpur, lengthM: spurPts[spurPts.length - 1].d, lengthKm: oldKm, durationS: 600, filteredAscent: 120, plainAscent: 130,
        stats: {
          pavedKm: oldKm, unpavedKm: 0, otherKm: 0, pavedRatio: 1, unpavedRatio: 0, otherRatio: 0,
          busyRatio: 0.02, mediumRatio: 0.03, quietRatio: 0.5, cyclewayRatio: 0.1, cycleNetRatio: 0.3,
          surfaces: { asphalt: oldKm }, highways: {},
          surfaceSegments: [{ fromKm: 0, toKm: +oldKm.toFixed(4), cat: 'paved' }]
        }
      },
      km: oldKm, valid: true, points10m: spurPts, zoneStats: [], geometry: gSpur,
      anchorDesc: 'test', score: 0, breakdown: {}
    };
    var ctxLoop = { L: 4, zones: [], profile: C.profiles.gravel, band: C.difficulty.medio, difficultyKey: 'medio', rideType: 'loop' };
    var trimmedRec = P._trimLoopRecord(recSpur, intGroups, [], ctxLoop);
    ok('v1.17: taglio manico interno su anello sintetico – da ~4,6 km a ~4,0 km, nessun gruppo, fondo e dati ricalcolati',
      !!trimmedRec && intGroups.length === 1 && Math.abs(trimmedRec.km - 4.0) < 0.08 &&
      Math.abs(trimmedRec.trimRemovedKm - 0.6) < 0.08 && trimmedRec.trimmedGroups === 1 &&
      trimmedRec.geometry.retraceGroups.length === 0 && trimmedRec.geometry.retracedKm === 0 && trimmedRec.geometry.stemKm === 0 &&
      Math.abs(trimmedRec.res.stats.pavedKm - trimmedRec.km) < 0.02 && Math.abs(trimmedRec.res.stats.unpavedRatio) < 1e-6 &&
      trimmedRec.res.stats.surfaceSegments.length === 1 && Math.abs(trimmedRec.res.stats.surfaceSegments[0].toKm - trimmedRec.km) < 0.01 &&
      isFinite(trimmedRec.score) && trimmedRec.res.points.length < rawSpur.length &&
      Math.abs(G.distanceM(trimmedRec.points10m[0], trimmedRec.points10m[trimmedRec.points10m.length - 1])) < 2,
      (trimmedRec ? ('km ' + trimmedRec.km.toFixed(3) + ' removed ' + trimmedRec.trimRemovedKm.toFixed(3) + ' retr ' + trimmedRec.geometry.retracedKm + ' paved ' + trimmedRec.res.stats.pavedKm.toFixed(3) + ' score ' + trimmedRec.score.toFixed(1) + ' segs ' + JSON.stringify(trimmedRec.res.stats.surfaceSegments)) : 'null') +
      ' | old ' + oldKm.toFixed(3) + ' groups ' + JSON.stringify(intGroups.map(function (x) { return x.startKm + '→' + x.returnEndKm; })));
  })();

  section('v1.17.1 – Autocomplete multi-zona e chiarimento ordine di visita');

  (function () {
    var A = TP.Autocomplete, I = TP.I18N;
    ok('v1.17.1: autocomplete – helper segmento zona disponibili',
      A && typeof A._zoneSegmentInfo === 'function' && typeof A._zoneReplaceSegment === 'function');

    var val = 'Colli Berici e Colli Euganei';
    var seg = A._zoneSegmentInfo(val, val.length);
    ok('v1.17.1: due zone con «e» – il segmento corrente è solo la seconda zona (non l’intera stringa)',
      seg.start === 15 && seg.end === val.length && seg.text === 'Colli Euganei' && seg.before === 'Colli Euganei',
      JSON.stringify(seg));

    var r1 = A._zoneReplaceSegment('Bologna e Ferr', 14, 'Ferrara');
    ok('v1.17.1: scelta del suggerimento sulla seconda zona con «e» – conserva la prima zona',
      r1.value === 'Bologna e Ferrara' && r1.caret === 17, JSON.stringify(r1));
    var r2 = A._zoneReplaceSegment('Bologna, Ferr', 13, 'Ferrara');
    ok('v1.17.1: scelta del suggerimento sulla seconda zona con virgola – conserva la prima zona',
      r2.value === 'Bologna, Ferrara' && r2.caret === 16, JSON.stringify(r2));
    var r3 = A._zoneReplaceSegment('Bologna,Ferr', 12, 'Ferrara');
    ok('v1.17.1: virgola senza spazio – aggiunge lo spazio dopo la virgola',
      r3.value === 'Bologna, Ferrara' && r3.caret === 16, JSON.stringify(r3));
    var r4 = A._zoneReplaceSegment('Bologna e ', 10, 'Ferrara');
    ok('v1.17.1: separatore «e» già digitato – aggiunge la zona senza duplicare il separatore',
      r4.value === 'Bologna e Ferrara' && r4.caret === 17, JSON.stringify(r4));
    var r5 = A._zoneReplaceSegment('Bologna, Ferrara', 3, 'Modena');
    ok('v1.17.1: modifica della prima zona – conserva la seconda zona',
      r5.value === 'Modena, Ferrara' && r5.caret === 6, JSON.stringify(r5));

    var seg2 = A._zoneSegmentInfo('Colli Berici; Colli Euganei', 'Colli Berici; Colli Euganei'.length);
    var seg3 = A._zoneSegmentInfo('Colli Berici and Colli Euganei', 'Colli Berici and Colli Euganei'.length);
    var seg4 = A._zoneSegmentInfo('Colli Euganei', 13);
    ok('v1.17.1: separatori ; e and e nome con «e» interna – segmento e sostituzione corretti',
      seg2.text === 'Colli Euganei' && seg3.text === 'Colli Euganei' && seg4.start === 0 && seg4.text === 'Colli Euganei' &&
      A._zoneReplaceSegment('Colli Berici; Colli', 19, 'Colli Euganei').value === 'Colli Berici; Colli Euganei' &&
      A._zoneReplaceSegment('Colli Berici and Colli', 22, 'Colli Euganei').value === 'Colli Berici and Colli Euganei',
      JSON.stringify([seg2, seg3, seg4]));

    ok('v1.17.1: suggerimento campo zona cita l’ordine di digitazione (non ordine di visita) in EN e IT',
      I._dict['form.zone.hint'] && /visit order/i.test(I._dict['form.zone.hint'].en) && /ordine di visita/i.test(I._dict['form.zone.hint'].it),
      JSON.stringify(I._dict['form.zone.hint']));
  })();

  section('v1.18.0/v1.18.1 – Area del profilo altimetrica colorata per fondo con sfumatura locale');

  (function () {
    var Ch = TP.Chart;
    ok('v1.18.0: helper _surfaceAreaIntervals disponibile', Ch && typeof Ch._surfaceAreaIntervals === 'function');

    var segs = [
      { fromKm: 0, toKm: 10, cat: 'paved' },
      { fromKm: 10, toKm: 20, cat: 'unpaved' },
      { fromKm: 20, toKm: 30, cat: 'other' }
    ];
    var iv = Ch._surfaceAreaIntervals(segs, 0, 30);
    ok('v1.18.0: intervalli fondo – tre categorie contigue 0–10–20–30',
      iv.length === 3 && iv[0].cat === 'paved' && iv[0].fromKm === 0 && iv[0].toKm === 10 &&
      iv[1].cat === 'unpaved' && iv[1].fromKm === 10 && iv[1].toKm === 20 &&
      iv[2].cat === 'other' && iv[2].fromKm === 20 && iv[2].toKm === 30,
      JSON.stringify(iv));
    var ivView = Ch._surfaceAreaIntervals(segs, 5, 25);
    ok('v1.18.0: intervalli fondo – finestra zoomata taglia e ritaglia le categorie',
      ivView.length === 3 && ivView[0].cat === 'paved' && ivView[0].fromKm === 5 && ivView[0].toKm === 10 &&
      ivView[1].cat === 'unpaved' && ivView[1].fromKm === 10 && ivView[1].toKm === 20 &&
      ivView[2].cat === 'other' && ivView[2].fromKm === 20 && ivView[2].toKm === 25,
      JSON.stringify(ivView));
    var ivGap = Ch._surfaceAreaIntervals([{ fromKm: 0, toKm: 5, cat: 'paved' }, { fromKm: 10, toKm: 15, cat: 'other' }], 0, 20);
    ok('v1.18.0: intervalli fondo – buchi e dati mancanti diventano unknown',
      ivGap.length === 4 && ivGap[0].cat === 'paved' && ivGap[0].fromKm === 0 && Math.abs(ivGap[0].toKm - 5) < 1e-9 &&
      ivGap[1].cat === 'unknown' && Math.abs(ivGap[1].fromKm - 5) < 1e-9 && Math.abs(ivGap[1].toKm - 10) < 1e-9 &&
      ivGap[2].cat === 'other' && Math.abs(ivGap[2].fromKm - 10) < 1e-9 && Math.abs(ivGap[2].toKm - 15) < 1e-9 &&
      ivGap[3].cat === 'unknown' && Math.abs(ivGap[3].fromKm - 15) < 1e-9 && ivGap[3].toKm === 20,
      JSON.stringify(ivGap));
    var ivEmpty = Ch._surfaceAreaIntervals([], 0, 12);
    ok('v1.18.0: intervalli fondo – nessun dato → un solo intervallo unknown',
      ivEmpty.length === 1 && ivEmpty[0].cat === 'unknown' && ivEmpty[0].fromKm === 0 && ivEmpty[0].toKm === 12,
      JSON.stringify(ivEmpty));
    var ivMerge = Ch._surfaceAreaIntervals([{ fromKm: 0, toKm: 5, cat: 'paved' }, { fromKm: 5, toKm: 10, cat: 'paved' }], 0, 10);
    ok('v1.18.0: intervalli fondo – segmenti adiacenti della stessa categoria uniti',
      ivMerge.length === 1 && ivMerge[0].cat === 'paved' && ivMerge[0].fromKm === 0 && ivMerge[0].toKm === 10,
      JSON.stringify(ivMerge));
    var ivBad = Ch._surfaceAreaIntervals(segs, 10, 10);
    ok('v1.18.0: intervalli fondo – finestra nulla → nessun intervallo', ivBad.length === 0, JSON.stringify(ivBad));

    // Render SVG: percorso di 30 km con tre categorie di fondo
    var box = document.createElement('div'); box.style.width = '720px'; document.body.appendChild(box);
    var pts = [];
    for (var i = 0; i <= 600; i++) pts.push({ lat: 45.3, lon: 11.4, ele: 100 + 40 * Math.sin(i / 80), d: i * 50 });
    var routeMix = { points10m: pts, waypoints: [], dPlus: 120, dPlusPerKm: 4, dPlus: 0, surfaces: { segments: segs } };
    var modelMix = Ch.render(box, { route: routeMix });
    var areas = box.querySelectorAll('.ec-area');
    var pPaved = box.querySelector('.ec-area-paved');
    var pUnp = box.querySelector('.ec-area-unpaved');
    var pOther = box.querySelector('.ec-area-other');
    var mask1 = box.querySelector('mask#tpElevGradMask');
    var maskPaths = mask1 ? mask1.querySelectorAll('path') : [];
    var maskFilter = box.querySelector('filter#tpElevGradMaskBlur feGaussianBlur');
    function topY(pathEl) {
      var nums = (pathEl.getAttribute('d') || '').match(/-?\d+(?:\.\d+)?/g) || [], ys = [];
      for (var q = 1; q < nums.length; q += 2) ys.push(Number(nums[q]));
      return ys.length ? Math.min.apply(null, ys) : 0;
    }
    var topFirst = maskPaths.length ? topY(maskPaths[0]) : 0;
    var topLast = maskPaths.length ? topY(maskPaths[maskPaths.length - 1]) : 0;
    ok('v1.18.1: grafico con fondo misto – tre path area (paved/unpaved/other) nel gruppo con maschera locale, nessun gradiente, colore via CSS',
      !!modelMix && areas.length === 3 && !!pPaved && !!pUnp && !!pOther && !box.querySelector('.ec-area-unknown') &&
      /url\(#.*ClipPaved\)/.test(pPaved.getAttribute('clip-path') || '') && /url\(#.*ClipUnpaved\)/.test(pUnp.getAttribute('clip-path') || '') &&
      /url\(#.*ClipOther\)/.test(pOther.getAttribute('clip-path') || '') &&
      pPaved.parentNode === pUnp.parentNode && pPaved.parentNode === pOther.parentNode &&
      pPaved.parentNode.getAttribute('mask') === 'url(#tpElevGradMask)' &&
      !box.querySelector('linearGradient') && !pPaved.getAttribute('fill') && !pUnp.getAttribute('fill') && !pOther.getAttribute('fill') &&
      !!box.querySelector('clipPath[id$="ClipPaved"] rect') && box.querySelectorAll('clipPath[id$="ClipPaved"] rect').length === 1,
      'areas ' + areas.length + ' mask ' + (pPaved && pPaved.parentNode.getAttribute('mask')));
    ok('v1.18.1: maschera di sfumatura locale – 12 copie rastremate dell’area (opacità 0,08), blur 2,6 e cima che scende verso la base',
      !!mask1 && maskPaths.length === 12 && maskPaths[0].getAttribute('fill-opacity') === '0.08' && maskPaths[11].getAttribute('fill-opacity') === '0.08' &&
      maskPaths[0].getAttribute('d') !== maskPaths[11].getAttribute('d') && topLast > topFirst + 5 &&
      !!maskFilter && Number(maskFilter.getAttribute('stdDeviation')) === 2.6 && mask1.getAttribute('maskUnits') === 'userSpaceOnUse',
      'n ' + maskPaths.length + ' topFirst ' + topFirst.toFixed(1) + ' topLast ' + topLast.toFixed(1));
    var cumTop = 1 - Math.pow(1 - 0.08, 12);
    ok('v1.18.1: opacità cumulata in cima ≈ 0,63 (più intensa del vecchio 0,42–0,45)',
      cumTop > 0.60 && cumTop < 0.66, cumTop.toFixed(3));

    // Zoom: l'area per fondo e la maschera locale vengono ridisegnate sulla finestra corrente
    var btnIn = box.querySelector('[data-zoom="in"]');
    btnIn.click();
    var svgZ = box.querySelector('.ec-svg');
    var pPavedZ = box.querySelector('.ec-area-paved');
    var pUnpZ = box.querySelector('.ec-area-unpaved');
    var clipPz = box.querySelector('clipPath[id$="ClipPaved"] rect');
    var clipUz = box.querySelector('clipPath[id$="ClipUnpaved"] rect');
    var startZ = Number(svgZ.getAttribute('data-start-km')), endZ = Number(svgZ.getAttribute('data-end-km'));
    ok('v1.18.1: zoom – area per fondo e maschera ridisegnate sulla finestra (paved tagliato, unpaved intero, 12 copie)',
      !!pPavedZ && !!pUnpZ && startZ > 0 && endZ < 30 && endZ - startZ < 30 && !!clipPz && !!clipUz &&
      endZ >= 20 && startZ < 10 && Number(clipUz.getAttribute('width')) > Number(clipPz.getAttribute('width')) * 1.5 &&
      Math.abs(Number(clipUz.getAttribute('width')) / Number(clipPz.getAttribute('width')) - 10 / (10 - startZ)) < 0.3 &&
      pPavedZ.parentNode.getAttribute('mask') === 'url(#tpElevGradMask)' && box.querySelectorAll('mask#tpElevGradMask path').length === 12,
      'view ' + startZ + '–' + endZ + ' clipP ' + (clipPz && clipPz.getAttribute('width')) + ' clipU ' + (clipUz && clipUz.getAttribute('width')));
    box.parentNode.removeChild(box);

    // Senza dati di fondo: un solo path unknown (verde via CSS) con la stessa maschera locale
    var box2 = document.createElement('div'); box2.style.width = '720px'; document.body.appendChild(box2);
    var routeNoSurf = { points10m: pts, waypoints: [], dPlus: 120, dPlusPerKm: 4, dPlus: 0, surfaces: { segments: [] } };
    Ch.render(box2, { route: routeNoSurf });
    var areas2 = box2.querySelectorAll('.ec-area');
    var pUnk = box2.querySelector('.ec-area-unknown');
    ok('v1.18.1: grafico senza dati di fondo – un solo path unknown nel gruppo con maschera locale (verde via CSS), nessun gradiente',
      areas2.length === 1 && !!pUnk && pUnk.parentNode.getAttribute('mask') === 'url(#tpElevGradMask)' &&
      !box2.querySelector('linearGradient') && !pUnk.getAttribute('fill') &&
      !!box2.querySelector('mask#tpElevGradMask') && box2.querySelectorAll('mask#tpElevGradMask path').length === 12 &&
      !box2.querySelector('.ec-area-paved'),
      'areas ' + areas2.length + ' mask ' + (pUnk && pUnk.parentNode.getAttribute('mask')));
    box2.parentNode.removeChild(box2);
  })();

  section('v1.18.2 – Pill «Traccia GPX ogni 10 m»');

  (function () {
    var I = TP.I18N;
    ok('v1.18.2: chiave i18n empty.pill.track in IT e EN',
      I._dict['empty.pill.track'] && I._dict['empty.pill.track'].it === 'Traccia GPX ogni 10 m' && I._dict['empty.pill.track'].en === 'GPX track every 10 m',
      JSON.stringify(I._dict['empty.pill.track']));
    var pillKeys = Object.keys(I._dict).filter(function (k) { return k.indexOf('empty.pill.') === 0; });
    ok('v1.18.2: 8 pill empty.pill.* con testo IT e EN (inclusa empty.pill.track)',
      pillKeys.length === 8 && ['desc', 'wps', 'surface', 'chart', 'map', 'gpx', 'track', 'ride'].every(function (k) {
        var e = I._dict['empty.pill.' + k]; return e && e.en && e.it;
      }),
      pillKeys.join(','));
  })();

  section('v1.18.3 – Sezione donazioni nella guida rapida');

  (function () {
    var I = TP.I18N;
    ok('v1.18.3: chiavi i18n donazioni (support, btc, lightning, copia) in IT e EN',
      ['footer.support', 'footer.btc', 'footer.lightning', 'footer.copyBtc', 'footer.copyLn', 'footer.copied', 'footer.copyFailed'].every(function (k) {
        var e = I._dict[k]; return e && e.en && e.it;
      }));
    ok('v1.18.3: guida rapida e footer allineati alla versione corrente in IT e EN',
      I._dict['guide.eyebrow'] && I._dict['guide.eyebrow'].en === 'Quick guide · v' + C.version && I._dict['guide.eyebrow'].it === 'Guida rapida · v' + C.version &&
      I._dict['footer.credits'].en.indexOf('Trackable Path v' + C.version) === 0 && I._dict['footer.credits'].it.indexOf('Trackable Path v' + C.version) === 0,
      JSON.stringify(I._dict['guide.eyebrow']));
    ok('v1.18.3: indirizzi donazione config esatti (BTC e Lightning)',
      TP.CONFIG.btcAddress === 'bc1qegh76fj6e7jew4vuvt2ga0ugmu3yzqmtxjuxnk' && TP.CONFIG.lightningAddress === 'albatross@cake.cash');
  })();

  section('v1.19.0 – Motore unico per generazione, motore di riserva e cache');

  (function () {
    var PL = TP.Planner;
    var act = PL._engineErrorAction;
    ok('v1.19.0: engineErrorAction – BRouter serviceUnavailable → fallback, candidateError → skip, altro → error',
      act('brouter', { serviceUnavailable: true }) === 'fallback' &&
      act('brouter', { candidateError: true }) === 'skip' &&
      act('brouter', new Error('x')) === 'error' &&
      act('osrm+valhalla', { serviceUnavailable: true }) === 'error' &&
      act('osrm+valhalla', { candidateError: true }) === 'error');
    ok('v1.19.0: engineOf usa _engine del risultato o il motore della generazione',
      PL._engineOf({ _engine: 'brouter' }, 'osrm+valhalla') === 'brouter' &&
      PL._engineOf({ _engine: 'osrm+valhalla' }, 'brouter') === 'osrm+valhalla' &&
      PL._engineOf(null, 'osrm+valhalla') === 'osrm+valhalla');
    function fakeResult(engine, zones) {
      return {
        rideType: 'loop', profile: C.profiles.gravel, notices: [],
        route: { engine: engine, zones: zones || [], difficultyKey: 'facile', dPlusPerKm: 1, km: 20, surfaces: { unpavedPct: 0, unpavedKm: 0, pavedPct: 100, pavedKm: 20 }, geometry: null }
      };
    }
    var inp = { difficulty: 'facile', distanceKm: 20, bikeType: 'gravel', cleanSpurs: true };
    var resFb = fakeResult('osrm+valhalla');
    PL._buildResultNotices(resFb, inp, C.difficulty.facile);
    var resBr = fakeResult('brouter');
    PL._buildResultNotices(resBr, inp, C.difficulty.facile);
    ok('v1.19.0: avviso engine-fallback solo quando route.engine è osrm+valhalla',
      resFb.notices.length === 1 && resFb.notices[0].type === 'engine-fallback' && resBr.notices.length === 0,
      resFb.notices.map(function (n) { return n.type; }).join(',') + ' | ' + resBr.notices.length);
    var resFbZone = fakeResult('osrm+valhalla', [{ name: 'Colli Euganei', covered: false, distKm: 2, kmInside: 0, pct: 0 }]);
    PL._buildResultNotices(resFbZone, inp, C.difficulty.facile);
    ok('v1.19.0: engine-fallback è il primo avviso (prima di zona non raggiunta)',
      resFbZone.notices.length === 2 && resFbZone.notices[0].type === 'engine-fallback' && resFbZone.notices[1].type === 'zone-not-covered',
      resFbZone.notices.map(function (n) { return n.type; }).join(','));
    ok('v1.19.0: config – BRouter 1 s tra chiamate, retry 1,5 s, cooldown 90 s',
      C.timing.brouterInterval === 1000 && C.timing.brouterRetryDelayMs === 1500 && C.timing.fallbackCooldownMs === 90000,
      C.timing.brouterInterval + '/' + C.timing.brouterRetryDelayMs + '/' + C.timing.fallbackCooldownMs);
    ok('v1.19.0: chiave i18n prog.fallback in IT e EN',
      TP.I18N._dict['prog.fallback'] && TP.I18N._dict['prog.fallback'].it.indexOf('motore di riserva') >= 0 && TP.I18N._dict['prog.fallback'].en.indexOf('backup engine') >= 0,
      JSON.stringify(TP.I18N._dict['prog.fallback']));
  })();

  section('v1.19.1 – Dislivello filtrato del motore di riserva (isteresi)');

  (function () {
    var fg = G.filteredGain;
    function ptsFromEles(eles) { return eles.map(function (e, i) { return { lat: 45, lon: 11, ele: e, d: i * 10 }; }); }
    // salita pulita di 200 m in 1,5 km, poi discesa
    var clean = [];
    for (var i = 0; i <= 300; i++) { var d = i * 10; clean.push(d <= 1500 ? 100 + 200 * d / 1500 : 300 - 200 * (d - 1500) / 1500); }
    ok('v1.19.1: filteredGain salita pulita di 200 m → 200 m', fg(ptsFromEles(clean), 10) === 200, fg(ptsFromEles(clean), 10));
    var noisy = clean.map(function (e, i) { return e + Math.sin(i * 1.7) * 1.5 + Math.cos(i * 0.9) * 0.9; });
    var gNoisy = fg(ptsFromEles(noisy), 10);
    ok('v1.19.1: filteredGain salita rumorosa ±1,5 m → ~200 m (198–202)', gNoisy >= 198 && gNoisy <= 202, gNoisy);
    var flat = [];
    for (var j = 0; j <= 300; j++) flat.push(100 + Math.sin(j * 1.3) * 1.5 + Math.cos(j * 2.1) * 0.8);
    var gFlat = fg(ptsFromEles(flat), 10);
    ok('v1.19.1: filteredGain pianura rumorosa ±1,5 m → 0', gFlat === 0, gFlat);
    var two = ptsFromEles([100, 150, 200, 150, 100, 50, 100, 150, 200, 200, 200, 150, 100, 50]);
    ok('v1.19.1: filteredGain due salite (100 m + 150 m) separate da discesa → 250 m', fg(two, 10) === 250, fg(two, 10));
    var down = ptsFromEles([300, 290, 280, 270, 260, 250, 240, 230, 220, 210, 200]);
    ok('v1.19.1: filteredGain sola discesa → 0', fg(down, 10) === 0, fg(down, 10));
    var bumps = ptsFromEles([100, 106, 100, 107, 100, 108, 100, 106, 100]);
    ok('v1.19.1: filteredGain micro-oscillazioni → 0 con soglia 10, >0 con soglia 3',
      fg(bumps, 10) === 0 && fg(bumps, 3) > 0, fg(bumps, 10) + ' / ' + fg(bumps, 3));
    ok('v1.19.1: filteredGain input vuoto/1 punto/quote non valide → 0',
      fg([], 10) === 0 && fg([{ ele: 100 }], 10) === 0 && fg([{ ele: null }, { ele: NaN }, { ele: 100 }], 10) === 0);
    ok('v1.19.1: config fallbackAscent (ricampionamento 10 m, soglia 10 m)',
      C.fallbackAscent && C.fallbackAscent.resampleM === 10 && C.fallbackAscent.thresholdM === 10,
      JSON.stringify(C.fallbackAscent));
  })();

  section('v1.20.0 – Difficoltà MTB (mtb:scale S0–S6) nel profilo');

  (function () {
    var P = TP.Providers, PL = TP.Planner, Ch = TP.Chart, I = TP.I18N;
    // 1) parsing mtb:scale
    ok('v1.20.0: parseMtbScale – valori 0–6 con varianti +/−, valori non validi ignorati',
      P._parseMtbScale({ 'mtb:scale': '0' }) === 'S0' &&
      P._parseMtbScale({ 'mtb:scale': '1+' }) === 'S1' &&
      P._parseMtbScale({ 'mtb:scale': '3-' }) === 'S3' &&
      P._parseMtbScale({ 'mtb:scale': '6' }) === 'S6' &&
      P._parseMtbScale({ 'mtb:scale': '7' }) === null &&
      P._parseMtbScale({ 'mtb:scale': '-1' }) === null &&
      P._parseMtbScale({ surface: 'asphalt' }) === null &&
      P._parseMtbScale(null) === null);
    // 2) segmenti da messaggi BRouter
    var header = ['Longitude', 'Latitude', 'Elevation', 'Distance', 'Cost', 'Time', 'Shortcut', 'Marker', 'Street', 'WayTags'];
    var msgs = [header,
      ['', '', '', '500', '', '', '', '', '', 'highway=path mtb:scale=1'],
      ['', '', '', '300', '', '', '', '', '', 'highway=path mtb:scale=1+'],
      ['', '', '', '700', '', '', '', '', '', 'highway=track'],
      ['', '', '', '500', '', '', '', '', '', 'highway=path mtb:scale=3'],
      ['', '', '', '1000', '', '', '', '', '', 'highway=residential']
    ];
    var segs = P._mtbScaleSegmentsFromMessages(msgs, 3);
    ok('v1.20.0: mtbScaleSegmentsFromMessages – 4 segmenti contigui (S1 uniti, ND, S3, ND) normalizzati su 3 km',
      segs.length === 4 &&
      Math.abs(segs[0].fromKm) < 1e-9 && Math.abs(segs[0].toKm - 0.8) < 1e-9 && segs[0].grade === 'S1' &&
      Math.abs(segs[1].fromKm - 0.8) < 1e-9 && Math.abs(segs[1].toKm - 1.5) < 1e-9 && segs[1].grade === null &&
      Math.abs(segs[2].fromKm - 1.5) < 1e-9 && Math.abs(segs[2].toKm - 2.0) < 1e-9 && segs[2].grade === 'S3' &&
      Math.abs(segs[3].fromKm - 2.0) < 1e-9 && Math.abs(segs[3].toKm - 3.0) < 1e-9 && segs[3].grade === null,
      JSON.stringify(segs));
    ok('v1.20.0: mtbScaleSegmentsFromMessages – dati assenti → nessun segmento',
      P._mtbScaleSegmentsFromMessages(null, 3).length === 0 && P._mtbScaleSegmentsFromMessages([header], 3).length === 0);
    // 3) computeTechScale: scala S per TUTTE le bici (v1.26.0), fallback e non classificato
    var tsGravel = PL._computeTechScale(C.profiles.gravel, 'brouter', { mtbScaleSegments: segs }, 3);
    ok('v1.26.0: computeTechScale – profilo gravel con tratti S: available true, allowedScales S0–S1, source osm-way-tags, km S1 0,8 / S3 0,5',
      tsGravel && tsGravel.available === true && tsGravel.reason === null && tsGravel.engine === 'brouter' && tsGravel.source === 'osm-way-tags' &&
      tsGravel.allowedScales.join(',') === 'S0,S1' &&
      Math.abs(tsGravel.kmByGrade.S1 - 0.8) < 1e-6 && Math.abs(tsGravel.kmByGrade.S3 - 0.5) < 1e-6 && Math.abs(tsGravel.kmByGrade.ND - 1.7) < 1e-6 && tsGravel.segments.length === 4,
      JSON.stringify(tsGravel && { reason: tsGravel.reason, km: tsGravel.kmByGrade }));
    var ts = PL._computeTechScale(C.profiles.mtb, 'brouter', { mtbScaleSegments: segs }, 3);
    ok('v1.20.0: computeTechScale – MTB con dati: available, km per grado S1 0,8 / S3 0,5 / ND 1,7, classificati 1,3',
      ts && ts.available === true && ts.reason === null && ts.engine === 'brouter' &&
      Math.abs(ts.kmByGrade.S1 - 0.8) < 1e-6 && Math.abs(ts.kmByGrade.S3 - 0.5) < 1e-6 && Math.abs(ts.kmByGrade.ND - 1.7) < 1e-6 &&
      Math.abs(ts.classifiedKm - 1.3) < 1e-6 && ts.segments.length === 4,
      JSON.stringify(ts && ts.kmByGrade));
    var allNd = P._mtbScaleSegmentsFromMessages([header, ['', '', '', '1000', '', '', '', '', '', 'highway=residential']], 1);
    var tsUn = PL._computeTechScale(C.profiles.mtb, 'brouter', { mtbScaleSegments: allNd }, 1);
    ok('v1.20.0/v1.26.0: computeTechScale – MTB senza mtb:scale: available false, reason unclassified, ND = totale, un segmento grigio pieno 0–1',
      tsUn && tsUn.available === false && tsUn.reason === 'unclassified' && Math.abs(tsUn.kmByGrade.ND - 1) < 1e-6 &&
      tsUn.segments.length === 1 && tsUn.segments[0].grade === null && tsUn.segments[0].fromKm === 0 && Math.abs(tsUn.segments[0].toKm - 1) < 1e-6,
      JSON.stringify(tsUn && { reason: tsUn.reason, segs: tsUn.segments }));
    var tsFb = PL._computeTechScale(C.profiles.mtb, 'osrm+valhalla', null, 2.5);
    ok('v1.22.0/v1.26.0: computeTechScale – fallback su MTB senza dati way: available false, reason osm-unavailable, ND = totale, segmento grigio pieno',
      tsFb && tsFb.available === false && tsFb.reason === 'osm-unavailable' && tsFb.source === 'osm-way-tags' && Math.abs(tsFb.kmByGrade.ND - 2.5) < 1e-6 &&
      tsFb.segments.length === 1 && tsFb.segments[0].grade === null && Math.abs(tsFb.segments[0].toKm - 2.5) < 1e-6,
      JSON.stringify({ reason: tsFb && tsFb.reason, source: tsFb && tsFb.source, segs: tsFb && tsFb.segments }));
    var tsFbOk = PL._computeTechScale(C.profiles.mtb, 'osrm+valhalla', { mtbScaleSegments: segs, mtbScaleLookup: 'ok' }, 3);
    ok('v1.22.0: computeTechScale – fallback con way OSM classificate: available true, engine osrm+valhalla, source osm-way-tags',
      tsFbOk && tsFbOk.available === true && tsFbOk.reason === null && tsFbOk.engine === 'osrm+valhalla' && tsFbOk.source === 'osm-way-tags' &&
      Math.abs(tsFbOk.kmByGrade.S1 - 0.8) < 1e-6 && Math.abs(tsFbOk.kmByGrade.S3 - 0.5) < 1e-6 && Math.abs(tsFbOk.kmByGrade.ND - 1.7) < 1e-6,
      JSON.stringify(tsFbOk && tsFbOk.kmByGrade));
    var tsFbUn = PL._computeTechScale(C.profiles.mtb, 'osrm+valhalla', { mtbScaleSegments: allNd, mtbScaleLookup: 'ok' }, 1);
    ok('v1.22.0: computeTechScale – fallback con way lette ma nessun mtb:scale: reason unclassified',
      tsFbUn && tsFbUn.available === false && tsFbUn.reason === 'unclassified' && Math.abs(tsFbUn.kmByGrade.ND - 1) < 1e-6);
    var tsFbFail = PL._computeTechScale(C.profiles.mtb, 'osrm+valhalla', { mtbScaleSegments: [], mtbScaleLookup: 'failed' }, 2);
    ok('v1.22.0: computeTechScale – fallback con lettura tag fallita: reason osm-unavailable',
      tsFbFail && tsFbFail.available === false && tsFbFail.reason === 'osm-unavailable' && Math.abs(tsFbFail.kmByGrade.ND - 2) < 1e-6);
    var tsRoadNd = PL._computeTechScale(C.profiles.road, 'brouter', { mtbScaleSegments: allNd, mtbScaleLookup: 'ok' }, 1.5);
    ok('v1.26.0: computeTechScale – bici da strada (nessuna S ammessa) senza tratti classificati: not-allowed, fascia grigia piena S.N/D, allowedScales vuoto',
      tsRoadNd && tsRoadNd.available === false && tsRoadNd.reason === 'not-allowed' && tsRoadNd.allowedScales.length === 0 &&
      tsRoadNd.segments.length === 1 && tsRoadNd.segments[0].grade === null && Math.abs(tsRoadNd.segments[0].toKm - 1.5) < 1e-6 &&
      Math.abs(tsRoadNd.kmByGrade.ND - 1.5) < 1e-6,
      JSON.stringify(tsRoadNd && { reason: tsRoadNd.reason, segs: tsRoadNd.segments, allow: tsRoadNd.allowedScales }));
    var tsGravelOk = PL._computeTechScale(C.profiles.gravel, 'brouter', { mtbScaleSegments: allNd, mtbScaleLookup: 'ok' }, 2);
    ok('v1.26.0: computeTechScale – gravel con way lette e nessun mtb:scale: unclassified, un segmento grigio pieno 0–2',
      tsGravelOk && tsGravelOk.available === false && tsGravelOk.reason === 'unclassified' &&
      tsGravelOk.segments.length === 1 && Math.abs(tsGravelOk.segments[0].toKm - 2) < 1e-6 && Math.abs(tsGravelOk.kmByGrade.ND - 2) < 1e-6,
      JSON.stringify(tsGravelOk && { reason: tsGravelOk.reason, segs: tsGravelOk.segments }));
    var custom70 = C.buildCustomProfile({ name: 'Trail', unpavedPct: 70 });
    var custom55 = C.buildCustomProfile({ name: 'Gravel', unpavedPct: 55 });
    ok('v1.20.0/v1.26.0: bici personalizzata 56–100% (mtb) e 55% (gravel) – entrambe con scala S (available true), non più null',
      PL._computeTechScale(custom70, 'brouter', { mtbScaleSegments: segs }, 3).available === true &&
      PL._computeTechScale(custom55, 'brouter', { mtbScaleSegments: segs }, 3).available === true &&
      PL._computeTechScale(custom55, 'brouter', { mtbScaleSegments: allNd, mtbScaleLookup: 'ok' }, 1).reason === 'unclassified');
    // 4) taglio segmenti S dopo il taglio dei manici
    var trS = PL._trimMtbScaleSegments(
      [{ fromKm: 0, toKm: 2, grade: 'S1' }, { fromKm: 2, toKm: 4, grade: 'S3' }, { fromKm: 4, toKm: 5, grade: null }],
      [{ startKm: 1, endKm: 2.5 }], 5);
    ok('v1.20.0: trimMtbScaleSegments – taglio [1, 2.5] su 5 km → S1 0–1, S3 1–2.5, ND 2.5–3.5',
      trS.length === 3 && Math.abs(trS[0].toKm - 1) < 1e-3 && trS[0].grade === 'S1' &&
      Math.abs(trS[1].fromKm - 1) < 1e-3 && Math.abs(trS[1].toKm - 2.5) < 1e-3 && trS[1].grade === 'S3' &&
      Math.abs(trS[2].fromKm - 2.5) < 1e-3 && Math.abs(trS[2].toKm - 3.5) < 1e-3 && trS[2].grade === null,
      JSON.stringify(trS));
    // 5) helper grafico
    ok('v1.20.0: techBandIntervals – ritaglio sulla finestra e grado null conservato',
      (function () {
        var iv = Ch._techBandIntervals(segs, 1, 2.2);
        return iv.length === 3 && Math.abs(iv[0].fromKm - 1) < 1e-9 && Math.abs(iv[0].toKm - 1.5) < 1e-9 && iv[0].grade === null &&
          iv[1].grade === 'S3' && Math.abs(iv[1].fromKm - 1.5) < 1e-9 && Math.abs(iv[1].toKm - 2) < 1e-9 &&
          iv[2].grade === null && Math.abs(iv[2].toKm - 2.2) < 1e-9;
      })());
    ok('v1.20.0: techGradeAt – grado al km, confini e fuori intervallo',
      Ch._techGradeAt(segs, 0.4) === 'S1' && Ch._techGradeAt(segs, 1.0) === null &&
      Ch._techGradeAt(segs, 1.8) === 'S3' && Ch._techGradeAt(segs, 2.5) === null &&
      Ch._techGradeAt(segs, 3.0) === null && Ch._techGradeAt([], 1) === null);
    ok('v1.20.0: chiavi i18n difficoltà MTB (S.N/D IT, S.N/A EN)',
      I._dict['chart.techND'] && I._dict['chart.techND'].it === 'S.N/D' && I._dict['chart.techND'].en === 'S.N/A' &&
      I._dict['chart.tipTech'] && I._dict['chart.tipTech'].it.indexOf('{grade}') >= 0 && I._dict['chart.tipTech'].en.indexOf('{grade}') >= 0 &&
      I._dict['chart.techLegendTitle'] && I._dict['chart.techLegendTitle'].it && I._dict['chart.techLegendTitle'].en,
      JSON.stringify(I._dict['chart.techND']));

    // 6) rendering grafico + legenda + tooltip + zoom
    var pts = [];
    for (var i = 0; i <= 600; i++) pts.push({ lat: 45.3, lon: 11.4, ele: 100 + 40 * Math.sin(i / 70), d: i * 10 });
    var tech = {
      applicable: true, available: true, reason: null, engine: 'brouter', source: 'osm-mtb-scale', totalKm: 6,
      classifiedKm: 5, unclassifiedKm: 1,
      segments: [{ fromKm: 0, toKm: 1.5, grade: 'S1' }, { fromKm: 1.5, toKm: 2.5, grade: null }, { fromKm: 2.5, toKm: 4, grade: 'S3' }, { fromKm: 4, toKm: 6, grade: 'S5' }],
      kmByGrade: { S0: 0, S1: 1.5, S2: 0, S3: 1.5, S4: 0, S5: 2, S6: 0, ND: 1 }
    };
    var box = document.createElement('div'); box.style.width = '720px'; document.body.appendChild(box);
    Ch.render(box, { route: { points10m: pts, waypoints: [], dPlus: 120, dPlusPerKm: 20, surfaces: { segments: [] }, techScale: tech } });
    var bands = Array.prototype.slice.call(box.querySelectorAll('.ec-sband'));
    var bandGrades = bands.map(function (r) { return r.getAttribute('data-grade'); });
    var bandCls = bands.map(function (r) { return r.getAttribute('class'); });
    var bandLabels = Array.prototype.map.call(box.querySelectorAll('.ec-sband-label'), function (t) { return t.textContent; });
    var legendTxt = box.querySelector('.tech-legend').textContent.replace(/\s+/g, ' ');
    ok('v1.20.0: fascia S nel grafico – 4 segmenti (S1, ND, S3, S5) con classi colore e etichette',
      !!box.querySelector('.ec-sband-group') && bands.length === 4 &&
      bandGrades.join(',') === 'S1,ND,S3,S5' &&
      /tech-s1/.test(bandCls[0]) && /tech-nd/.test(bandCls[1]) && /tech-s3/.test(bandCls[2]) && /tech-s5/.test(bandCls[3]) &&
      bandLabels.indexOf('S1') >= 0 && bandLabels.indexOf('S3') >= 0 && bandLabels.indexOf('N/D') >= 0,
      bandGrades.join(',') + ' | labels ' + bandLabels.join(','));
    ok('v1.20.0/v1.26.0: legenda difficoltà sentiero con gradi, km e nota OSM; S.N/D per i tratti non classificati',
      /Difficoltà sentiero \(S0–S6\)/.test(legendTxt) && /S1/.test(legendTxt) && /S3/.test(legendTxt) && /S5/.test(legendTxt) &&
      /S\.N\/D/.test(legendTxt) && /1,5 km/.test(legendTxt) && /1,0 km/.test(legendTxt) && /2,0 km/.test(legendTxt) &&
      /mtb:scale/.test(legendTxt) && !!box.querySelector('.tech-chip.tech-s3') && !!box.querySelector('.tech-chip.tech-nd'),
      legendTxt.slice(0, 160));
    function hoverAtKm(km) {
      var ov = box.querySelector('.ec-overlay'); var rc = ov.getBoundingClientRect();
      var frac = (56 + (km / 6) * 922) / 1000;
      ov.dispatchEvent(new PointerEvent('pointermove', { clientX: rc.left + rc.width * frac, clientY: rc.top + rc.height * 0.5, bubbles: true, pointerType: 'mouse' }));
      return box.querySelector('.chart-tooltip');
    }
    var tipS3 = hoverAtKm(3.0);
    ok('v1.20.0/v1.26.0: tooltip su tratto S3 – «Difficoltà sentiero: S3 (mtb:scale 3)» con pallino colorato',
      /Difficoltà sentiero: S3 \(mtb:scale 3\)/.test(tipS3.textContent) && !!tipS3.querySelector('.tip-tech-dot.tech-s3'),
      tipS3.textContent.replace(/\s+/g, ' ').slice(0, 140));
    var tipNd = hoverAtKm(2.0);
    ok('v1.20.0/v1.26.0: tooltip su tratto non classificato – «Difficoltà sentiero: S.N/D» con pallino grigio',
      /Difficoltà sentiero: S\.N\/D/.test(tipNd.textContent) && !!tipNd.querySelector('.tip-tech-dot.tech-nd'),
      tipNd.textContent.replace(/\s+/g, ' ').slice(0, 140));
    // zoom: la fascia viene ridisegnata e ritagliata sulla finestra corrente
    var fullWidths = bands.map(function (r) { return Number(r.getAttribute('width')); });
    box.querySelector('[data-zoom="in"]').click();
    var bandsZ = Array.prototype.slice.call(box.querySelectorAll('.ec-sband'));
    var gradesZ = bandsZ.map(function (r) { return r.getAttribute('data-grade'); });
    var svgZ = box.querySelector('.ec-svg');
    var zs = Number(svgZ.getAttribute('data-start-km')), ze = Number(svgZ.getAttribute('data-end-km'));
    var zw = bandsZ.map(function (r) { return Number(r.getAttribute('width')); });
    ok('v1.20.0: zoom – fascia S ridisegnata e ritagliata sulla finestra (segmenti più stretti, estremi tagliati)',
      ze - zs < 6 - 1e-6 && bandsZ.length >= 3 && gradesZ.indexOf('S1') >= 0 && gradesZ.indexOf('S3') >= 0 &&
      zw.every(function (w) { return w <= 922 + 1e-6; }) &&
      (zs > 0.01 ? zw[0] < fullWidths[0] - 1 : true) && (ze < 5.99 ? zw[zw.length - 1] < fullWidths[fullWidths.length - 1] - 1 : true),
      'view ' + zs + '–' + ze + ' | ' + gradesZ.join(',') + ' w ' + zw.join('/') + ' vs ' + fullWidths.join('/'));
    box.querySelector('[data-zoom="fit"]').click();
    ok('v1.20.0: fit – torna la fascia completa a 4 segmenti', box.querySelectorAll('.ec-sband').length === 4);
    box._tpChartCleanup && box._tpChartCleanup(); box.parentNode.removeChild(box);

    // 7) v1.22.0 – fallback senza dati OSM: nessuna fascia, S.N/D in legenda e tooltip, nota dati non recuperati
    var tsFbChart = { applicable: true, available: false, reason: 'osm-unavailable', engine: 'osrm+valhalla', source: 'osm-way-tags', totalKm: 6, classifiedKm: 0, unclassifiedKm: 6, segments: [], kmByGrade: { S0: 0, S1: 0, S2: 0, S3: 0, S4: 0, S5: 0, S6: 0, ND: 6 } };
    var box2 = document.createElement('div'); box2.style.width = '720px'; document.body.appendChild(box2);
    Ch.render(box2, { route: { points10m: pts, waypoints: [], dPlus: 120, dPlusPerKm: 20, surfaces: { segments: [] }, techScale: tsFbChart } });
    var leg2 = box2.querySelector('.tech-legend').textContent.replace(/\s+/g, ' ');
    var ov2 = box2.querySelector('.ec-overlay'); var rc2 = ov2.getBoundingClientRect();
    ov2.dispatchEvent(new PointerEvent('pointermove', { clientX: rc2.left + rc2.width * 0.5, clientY: rc2.top + rc2.height * 0.5, bubbles: true, pointerType: 'mouse' }));
    var tip2 = box2.querySelector('.chart-tooltip');
    var bands2 = box2.querySelectorAll('.ec-sband');
    var leg2Chip = box2.querySelector('.tech-chip.tech-nd');
    ok('v1.26.0: dati S non disponibili – fascia grigia piena S.N/D (1 segmento, etichetta N/D), chip S.N/D con km, nota OpenStreetMap, tooltip S.N/D',
      !!box2.querySelector('.ec-sband-group') && bands2.length === 1 && /tech-nd/.test(bands2[0].getAttribute('class')) &&
      bands2[0].getAttribute('data-grade') === 'ND' && /N\/D/.test(box2.querySelector('.ec-sband-label').textContent) &&
      !!leg2Chip && /S\.N\/D/.test(leg2) && /6,0 km/.test(leg2) && /OpenStreetMap/.test(leg2) && !/motore di riserva/.test(leg2) &&
      /Difficoltà sentiero: S\.N\/D/.test(tip2.textContent) && !!tip2.querySelector('.tip-tech-dot.tech-nd'),
      leg2.slice(0, 160) + ' | ' + tip2.textContent.replace(/\s+/g, ' ').slice(0, 90));
    box2._tpChartCleanup && box2._tpChartCleanup(); box2.parentNode.removeChild(box2);

    // 7b) v1.22.0 – fallback CON dati OSM: fascia S, legenda con km per grado e tooltip classificato
    var techFb = { applicable: true, available: true, reason: null, engine: 'osrm+valhalla', source: 'osm-way-tags', totalKm: 6, classifiedKm: 5, unclassifiedKm: 1, segments: tech.segments, kmByGrade: tech.kmByGrade };
    var boxFb = document.createElement('div'); boxFb.style.width = '720px'; document.body.appendChild(boxFb);
    Ch.render(boxFb, { route: { points10m: pts, waypoints: [], dPlus: 120, dPlusPerKm: 20, surfaces: { segments: [] }, techScale: techFb } });
    var legFb = boxFb.querySelector('.tech-legend').textContent.replace(/\s+/g, ' ');
    var bandsFb = boxFb.querySelectorAll('.ec-sband');
    var ovFb = boxFb.querySelector('.ec-overlay'); var rcFb = ovFb.getBoundingClientRect();
    ovFb.dispatchEvent(new PointerEvent('pointermove', { clientX: rcFb.left + rcFb.width * ((56 + 3 / 6 * 922) / 1000), clientY: rcFb.top + rcFb.height * 0.5, bubbles: true, pointerType: 'mouse' }));
    var tipFb = boxFb.querySelector('.chart-tooltip');
    ok('v1.22.0/v1.26.0: fallback con dati OSM – fascia S (4 segmenti), legenda con gradi e km, tooltip S3',
      bandsFb.length === 4 && /S1/.test(legFb) && /S3/.test(legFb) && /S\.N\/D/.test(legFb) && /mtb:scale/.test(legFb) &&
      /Difficoltà sentiero: S3 \(mtb:scale 3\)/.test(tipFb.textContent) && !!tipFb.querySelector('.tip-tech-dot.tech-s3'),
      'bands ' + bandsFb.length + ' | ' + legFb.slice(0, 120) + ' | ' + tipFb.textContent.replace(/\s+/g, ' ').slice(0, 90));
    boxFb._tpChartCleanup && boxFb._tpChartCleanup(); boxFb.parentNode.removeChild(boxFb);

    // 8) v1.26.0 – percorso senza dati S (techScale assente): fascia grigia piena, legenda S e tooltip S sempre presenti
    var box3 = document.createElement('div'); box3.style.width = '720px'; document.body.appendChild(box3);
    Ch.render(box3, { route: { points10m: pts, waypoints: [], dPlus: 120, dPlusPerKm: 20, surfaces: { segments: [] } } });
    var ov3 = box3.querySelector('.ec-overlay'); var rc3 = ov3.getBoundingClientRect();
    ov3.dispatchEvent(new PointerEvent('pointermove', { clientX: rc3.left + rc3.width * 0.5, clientY: rc3.top + rc3.height * 0.5, bubbles: true, pointerType: 'mouse' }));
    var tip3 = box3.querySelector('.chart-tooltip');
    var bands3 = box3.querySelectorAll('.ec-sband');
    var leg3 = box3.querySelector('.tech-legend') ? box3.querySelector('.tech-legend').textContent.replace(/\s+/g, ' ') : '';
    ok('v1.26.0: percorso senza dati S – fascia grigia piena S.N/D, legenda S.N/D con nota dati non recuperati e tooltip S.N/D',
      bands3.length === 1 && /tech-nd/.test(bands3[0].getAttribute('class')) && bands3[0].getAttribute('data-grade') === 'ND' &&
      /N\/D/.test(box3.querySelector('.ec-sband-label').textContent) &&
      /Difficoltà sentiero \(S0–S6\)/.test(leg3) && /S\.N\/D/.test(leg3) && /6,0 km/.test(leg3) && /OpenStreetMap/.test(leg3) &&
      /Difficoltà sentiero: S\.N\/D/.test(tip3.textContent) && !!tip3.querySelector('.tip-tech-dot.tech-nd'),
      'bands ' + bands3.length + ' | ' + leg3.slice(0, 160) + ' | ' + tip3.textContent.replace(/\s+/g, ' ').slice(0, 90));
    box3._tpChartCleanup && box3._tpChartCleanup(); box3.parentNode.removeChild(box3);

    // 8b) v1.26.0 – motivo not-allowed (nessun livello S ammesso per la bici): nota dedicata e chip S.N/D
    var techNoAllow = { applicable: true, available: false, reason: 'not-allowed', engine: 'brouter', source: 'osm-way-tags', allowedScales: [], totalKm: 6, classifiedKm: 0, unclassifiedKm: 6, segments: [{ fromKm: 0, toKm: 6, grade: null }], kmByGrade: { S0: 0, S1: 0, S2: 0, S3: 0, S4: 0, S5: 0, S6: 0, ND: 6 } };
    var box4 = document.createElement('div'); box4.style.width = '720px'; document.body.appendChild(box4);
    Ch.render(box4, { route: { points10m: pts, waypoints: [], dPlus: 120, dPlusPerKm: 20, surfaces: { segments: [] }, techScale: techNoAllow } });
    var leg4 = box4.querySelector('.tech-legend').textContent.replace(/\s+/g, ' ');
    ok('v1.26.0: bici senza livelli S ammessi – legenda con chip S.N/D, 6,0 km e nota «Nessun livello S ammesso per questa bici»',
      /S\.N\/D/.test(leg4) && /6,0 km/.test(leg4) && /Nessun livello S ammesso per questa bici/.test(leg4) &&
      box4.querySelectorAll('.ec-sband').length === 1,
      leg4.slice(0, 200));
    box4._tpChartCleanup && box4._tpChartCleanup(); box4.parentNode.removeChild(box4);

    // 8c) v1.26.0 – bici non MTB con tratti S classificati (es. gravel su sentiero S1): fascia colorata e legenda per grado
    var techGravel = { applicable: true, available: true, reason: null, engine: 'brouter', source: 'osm-way-tags', allowedScales: ['S0', 'S1'], totalKm: 6, classifiedKm: 5, unclassifiedKm: 1, segments: tech.segments, kmByGrade: tech.kmByGrade };
    var box5 = document.createElement('div'); box5.style.width = '720px'; document.body.appendChild(box5);
    Ch.render(box5, { route: { points10m: pts, waypoints: [], dPlus: 120, dPlusPerKm: 20, surfaces: { segments: [] }, techScale: techGravel } });
    var leg5 = box5.querySelector('.tech-legend').textContent.replace(/\s+/g, ' ');
    ok('v1.26.0: bici non MTB con tratti classificati – fascia S colorata (4 segmenti), legenda con gradi e km',
      box5.querySelectorAll('.ec-sband').length === 4 && /S1/.test(leg5) && /S3/.test(leg5) && /S5/.test(leg5) && /S\.N\/D/.test(leg5) && /mtb:scale/.test(leg5),
      leg5.slice(0, 160));
    box5._tpChartCleanup && box5._tpChartCleanup(); box5.parentNode.removeChild(box5);

    // 8d) v1.26.0 – chiavi i18n: titolo e tooltip generici «sentiero» e nota not-allowed
    ok('v1.26.0: chiavi i18n – titolo «Difficoltà sentiero (S0–S6)» / «Trail difficulty (S0–S6)», tooltip «Difficoltà sentiero», nota not-allowed e sigla N/A in EN',
      I._dict['chart.techLegendTitle'].it === 'Difficoltà sentiero (S0–S6)' && I._dict['chart.techLegendTitle'].en === 'Trail difficulty (S0–S6)' &&
      I._dict['chart.tipTech'].it.indexOf('Difficoltà sentiero') === 0 && I._dict['chart.tipTech'].en.indexOf('Trail difficulty') === 0 &&
      !!I._dict['chart.techNotAllowedNote'] && I._dict['chart.techNotAllowedNote'].it.indexOf('Nessun livello S ammesso') === 0 &&
      I._dict['chart.techNDShort'] && I._dict['chart.techNDShort'].it === 'N/D' && I._dict['chart.techNDShort'].en === 'N/A',
      JSON.stringify(I._dict['chart.techLegendTitle']));
  })();

  section('v1.22.0 – Difficoltà MTB nel motore di riserva (way OSM + mtb:scale)');

  (function () {
    var P = TP.Providers, PL = TP.Planner, I = TP.I18N;
    ok('v1.22.0: config – endpoint OSM ways, tempi osmInterval/osmTimeout e blocco maxWaysPerRequest',
      C.services.osmWays === 'https://api.openstreetmap.org/api/0.6/ways' &&
      C.timing.osmInterval === 250 && C.timing.osmTimeout === 8000 &&
      C.fallbackMtbScale && C.fallbackMtbScale.maxWaysPerRequest === 200,
      JSON.stringify({ osmWays: C.services.osmWays, interval: C.timing.osmInterval, max: C.fallbackMtbScale && C.fallbackMtbScale.maxWaysPerRequest }));
    ok('v1.22.0: chiavi i18n prog.mtbScale e chart.techOsmNote in IT e EN (nota vecchio motore di riserva rimossa)',
      I._dict['prog.mtbScale'] && I._dict['prog.mtbScale'].it.indexOf('OpenStreetMap') >= 0 && I._dict['prog.mtbScale'].en.indexOf('OpenStreetMap') >= 0 &&
      I._dict['chart.techOsmNote'] && I._dict['chart.techOsmNote'].it.indexOf('OpenStreetMap') >= 0 && I._dict['chart.techOsmNote'].en.indexOf('OpenStreetMap') >= 0 &&
      !I._dict['chart.techEngineNote'] && typeof P.OSM.mtbScale === 'function' && typeof PL._ensureFallbackMtbScale === 'function',
      JSON.stringify(I._dict['chart.techOsmNote']));

    // 1) parsing XML API OSM
    var xml = '<?xml version="1.0" encoding="UTF-8"?>' +
      '<osm version="0.6" generator="test">' +
      '<way id="101" visible="true"><nd ref="1"/><tag k="highway" v="path"/><tag k="mtb:scale" v="3"/></way>' +
      '<way id="102" visible="true"><nd ref="2"/><tag k="highway" v="track"/></way>' +
      '<way id="103" visible="true"><nd ref="3"/><tag k="highway" v="path"/><tag k="mtb:scale" v="1+"/></way>' +
      '<way id="104" visible="true"><tag k="mtb:scale" v="9"/></way>' +
      '</osm>';
    var parsedOsm = P._parseOsmWaysMtbScale(xml);
    ok('v1.22.0: parseOsmWaysMtbScale – S3, nessun tag → null, variante 1+ → S1, valore non valido → null',
      parsedOsm['101'] === 'S3' && parsedOsm['102'] === null && parsedOsm['103'] === 'S1' && parsedOsm['104'] === null &&
      Object.keys(parsedOsm).length === 4,
      JSON.stringify(parsedOsm));
    var badXmlThrown = false;
    try { P._parseOsmWaysMtbScale('<osm><way id="1">'); } catch (e) { badXmlThrown = true; }
    ok('v1.22.0: parseOsmWaysMtbScale – XML non valido o vuoto → errore (gestito dal planner)',
      badXmlThrown && (function () { try { P._parseOsmWaysMtbScale(''); return false; } catch (e) { return true; } })());

    // 2) way OSM dagli edge Valhalla
    var edges = [
      { length: 1, way_id: 101, begin_shape_index: 4 },
      { length: 0.5, way_id: 101, begin_shape_index: 0 },
      { length: 0.5, way_id: 101, begin_shape_index: 2 },
      { length: 1, way_id: 102, begin_shape_index: 6 },
      { length: 1, way_id: null, begin_shape_index: 8 }
    ];
    var ws = P._waySegmentsFromValhallaEdges(edges, 4);
    ok('v1.22.0: waySegmentsFromValhallaEdges – ordina per begin_shape_index, unisce way consecutive e normalizza sulla lunghezza',
      ws.length === 3 && ws[0].wayId === '101' && Math.abs(ws[0].fromKm) < 1e-9 && Math.abs(ws[0].toKm - 2) < 1e-9 &&
      ws[1].wayId === '102' && Math.abs(ws[1].fromKm - 2) < 1e-9 && Math.abs(ws[1].toKm - 3) < 1e-9 &&
      ws[2].wayId === null && Math.abs(ws[2].fromKm - 3) < 1e-9 && Math.abs(ws[2].toKm - 4) < 1e-9,
      JSON.stringify(ws));
    var wsNoIdx = P._waySegmentsFromValhallaEdges([
      { length: 1, way_id: 201 }, { length: 1, way_id: 201 }, { length: 2, way_id: 202 }
    ], 4);
    ok('v1.22.0: waySegmentsFromValhallaEdges – senza indici mantiene l\'ordine restituito e scarta way_id non validi',
      wsNoIdx.length === 2 && wsNoIdx[0].wayId === '201' && Math.abs(wsNoIdx[0].toKm - 2) < 1e-9 &&
      wsNoIdx[1].wayId === '202' && Math.abs(wsNoIdx[1].fromKm - 2) < 1e-9 && Math.abs(wsNoIdx[1].toKm - 4) < 1e-9,
      JSON.stringify(wsNoIdx));

    // 3) segmenti S da way OSM + gradi
    var waySegs = [
      { fromKm: 0, toKm: 1, wayId: '101' }, { fromKm: 1, toKm: 2, wayId: '102' }, { fromKm: 2, toKm: 3, wayId: '103' },
      { fromKm: 3, toKm: 4, wayId: '104' }, { fromKm: 4, toKm: 5, wayId: null }
    ];
    var sWays = P._mtbScaleSegmentsFromWays(waySegs, { '101': 'S3', '102': 'S1', '103': 'S1', '104': null }, 10);
    ok('v1.22.0: mtbScaleSegmentsFromWays – gradi mappati, adiacenti uguali uniti (S1 102+103, null 104+assente), scala su 10 km',
      sWays.length === 3 && sWays[0].grade === 'S3' && Math.abs(sWays[0].fromKm) < 1e-9 && Math.abs(sWays[0].toKm - 2) < 1e-9 &&
      sWays[1].grade === 'S1' && Math.abs(sWays[1].fromKm - 2) < 1e-9 && Math.abs(sWays[1].toKm - 6) < 1e-9 &&
      sWays[2].grade === null && Math.abs(sWays[2].fromKm - 6) < 1e-9 && Math.abs(sWays[2].toKm - 10) < 1e-9,
      JSON.stringify(sWays));
    ok('v1.22.0: mtbScaleSegmentsFromWays – dati assenti o gradi non validi → tratti non classificati',
      P._mtbScaleSegmentsFromWays(null, {}, 5).length === 0 &&
      P._mtbScaleSegmentsFromWays([{ fromKm: 0, toKm: 1, wayId: '101' }], { '101': 'S9' }, 1)[0].grade === null);

    // 4) taglio way OSM dopo il taglio dei manici
    var trW = PL._trimWaySegments([
      { fromKm: 0, toKm: 1, wayId: '101' }, { fromKm: 1, toKm: 2, wayId: '102' },
      { fromKm: 2, toKm: 4, wayId: '103' }, { fromKm: 4, toKm: 5, wayId: null }
    ], [{ startKm: 1, endKm: 2.5 }], 5);
    ok('v1.22.0: trimWaySegments – taglio [1, 2.5] su 5 km → way 101 0–1, way 103 1–2,5, way assente 2,5–3,5',
      trW.length === 3 && trW[0].wayId === '101' && Math.abs(trW[0].toKm - 1) < 1e-3 &&
      trW[1].wayId === '103' && Math.abs(trW[1].fromKm - 1) < 1e-3 && Math.abs(trW[1].toKm - 2.5) < 1e-3 &&
      trW[2].wayId === null && Math.abs(trW[2].fromKm - 2.5) < 1e-3 && Math.abs(trW[2].toKm - 3.5) < 1e-3,
      JSON.stringify(trW));
  })();

  section('v1.23.0 – Selettore mappa di base: Rilievo, Satellite, Ibrida');

  (function () {
    var I = TP.I18N, MV = TP.MapView;
    var sat = C.satelliteTiles && C.satelliteTiles[0];
    var lab = C.mapLabelOverlay;
    ok('v1.23.0: config – Esri World Imagery ({z}/{y}/{x}, zoom 18, attribuzione Esri) per la modalità Satellite',
      !!sat && sat.id === 'esri-imagery' && sat.maxZoom === 18 &&
      sat.leafletUrl === 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' &&
      sat.url('14', '8571', '5946') === 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/14/5946/8571' &&
      /Esri/.test(sat.attribution) && /Earthstar Geographics/.test(sat.attribution),
      JSON.stringify(sat && { id: sat.id, url: sat.leafletUrl, attribution: sat.attribution }));
    ok('v1.23.0: config – layer etichette Esri World Boundaries and Places per la modalità Ibrida',
      !!lab && lab.id === 'esri-labels' && lab.maxZoom === 18 &&
      lab.leafletUrl === 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}' &&
      lab.url('14', '8571', '5946') === 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/14/5946/8571' &&
      /Esri/.test(lab.attribution) && /OpenStreetMap/.test(lab.attribution),
      JSON.stringify(lab && { id: lab.id, url: lab.leafletUrl, attribution: lab.attribution }));
    ok('v1.23.0: chiavi i18n del selettore mappa (Mappa di base, Rilievo, Satellite, Ibrida, suggerimenti) in IT e EN',
      I._dict['mapv.layers'].it === 'Mappa di base' && I._dict['mapv.layers'].en === 'Base map' &&
      I._dict['mapv.layerRelief'].it === 'Rilievo' && I._dict['mapv.layerRelief'].en === 'Relief' &&
      I._dict['mapv.layerSatellite'].it === 'Satellite' && I._dict['mapv.layerSatellite'].en === 'Satellite' &&
      I._dict['mapv.layerHybrid'].it === 'Ibrida' && I._dict['mapv.layerHybrid'].en === 'Hybrid' &&
      ['mapv.layerReliefHint', 'mapv.layerSatelliteHint', 'mapv.layerHybridHint'].every(function (k) { return I._dict[k] && I._dict[k].it && I._dict[k].en; }),
      JSON.stringify(I._dict['mapv.layerHybrid']));
    ok('v1.23.0: MapView – getBaseMode parte da relief, setBaseMode senza mappa attiva restituisce false',
      MV.getBaseMode() === 'relief' && MV.setBaseMode('satellite') === false && MV.setBaseMode('hybrid') === false && MV.getBaseMode() === 'relief',
      MV.getBaseMode());
  })();

  section('v1.24.0 – PNG della mappa nella modalità attiva (Rilievo, Satellite, Ibrida)');

  (function () {
    var M = TP.MapImage, I = TP.I18N, R = TP.Report;
    var miRel = M._modeInfo('relief'), miSat = M._modeInfo('satellite'), miHyb = M._modeInfo('hybrid'), miX = M._modeInfo('boh');
    ok('v1.24.0: MapImage._modeInfo – sorgenti base per modalità (relief=tileSources, satellite/ibrida=satelliteTiles, etichette solo in ibrida, fallback relief)',
      miRel.mode === 'relief' && miRel.base === C.tileSources && miRel.labels === null &&
      miSat.mode === 'satellite' && miSat.base === C.satelliteTiles && miSat.labels === null &&
      miHyb.mode === 'hybrid' && miHyb.base === C.satelliteTiles && miHyb.labels === C.mapLabelOverlay &&
      miX.mode === 'relief' && miX.base === C.tileSources,
      [miRel.mode, miSat.mode, miHyb.mode, miX.mode].join(','));
    var cv = document.createElement('canvas'); cv.width = 400; cv.height = 100;
    var ctx = cv.getContext('2d'); ctx.font = '500 12px sans-serif';
    var attr = 'Tiles © Esri — Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community · Labels © Esri, HERE, Garmin, © OpenStreetMap contributors, GIS user community · image: Trackable Path';
    var lines = M._wrapText(ctx, attr, 220);
    ok('v1.24.0: MapImage._wrapText – attribuzione ibrida su più righe senza perdere parole',
      lines.length >= 2 && lines.join(' ') === attr && lines.every(function (l) { return ctx.measureText(l).width <= 220; }),
      lines.length + ' righe: ' + lines.join(' | ').slice(0, 120));
    var fakeRes = { rideType: 'loop', input: { rideType: 'loop' }, ref: { name: 'Cologna Veneta' }, profile: { label: 'Gravel' }, route: { km: 60 } };
    var itPng = TP.GPX.fileBaseName(fakeRes, 'png'), itSat = TP.GPX.fileBaseName(fakeRes, 'png', 'satellite'), itHyb = TP.GPX.fileBaseName(fakeRes, 'png', 'ibrida');
    I.setLang('en', { reload: false }); C.applyLanguage('en');
    var enPng = TP.GPX.fileBaseName(fakeRes, 'png'), enHyb = TP.GPX.fileBaseName(fakeRes, 'png', 'ibrida');
    I.setLang('it', { reload: false }); C.applyLanguage('it');
    ok('v1.24.0: nomi file PNG – Rilievo senza suffisso, Satellite _satellite, Ibrida _ibrida (IT) / _hybrid (EN)',
      /_anello_60km_gravel\.png$/.test(itPng) && /_anello_60km_gravel_satellite\.png$/.test(itSat) && /_anello_60km_gravel_ibrida\.png$/.test(itHyb) &&
      /_loop_60km_gravel\.png$/.test(enPng) && /_loop_60km_gravel_hybrid\.png$/.test(enHyb),
      [itPng, itSat, itHyb, enHyb].join(' | '));
    var mapHtml = R.htmlMap(fakeRes, {});
    ok('v1.24.0: Report.htmlMap – pulsante PNG con titolo localizzato e area feedback #pngFeedback per preparazione/errore',
      mapHtml.indexOf('id="pngFeedback"') >= 0 && /role="status"/.test(mapHtml) && /aria-live="polite"/.test(mapHtml) &&
      /Scarica un PNG della mappa di base attualmente visualizzata/.test(mapHtml) && /Scarica immagine PNG/.test(mapHtml),
      mapHtml.slice(0, 220));
    ok('v1.24.0: chiavi i18n PNG (preparazione, errore, tile satellitari, titolo pulsante) in IT e EN',
      ['app.png.preparing', 'app.png.error', 'mapimg.satTileError', 'rep.dl.pngTitle'].every(function (k) { var e = I._dict[k]; return e && e.it && e.en; }) &&
      /satellite map tiles/.test(I._dict['mapimg.satTileError'].en) && /riquadri satellitari/.test(I._dict['mapimg.satTileError'].it),
      JSON.stringify(I._dict['mapimg.satTileError']));
  })();

  section('v1.25.0 – Limite S per bici, caselle progressive e riga informativa');

  (function () {
    var PL = TP.Planner, R = TP.Report, I = TP.I18N;
    var all = C.ALL_SCALES.slice();
    var joined = function (a) { return (a || []).join(','); };
    ok('v1.25.0: default S per profili – corsa/strada/touring/city nessuna, ebike/allroad S0, gravel S0–S1, MTB/MTB Trail S0–S6',
      joined(C.profiles.corsa.allowedScales) === '' && joined(C.profiles.road.allowedScales) === '' &&
      joined(C.profiles.touring.allowedScales) === '' && joined(C.profiles.city.allowedScales) === '' &&
      joined(C.profiles.ebike.allowedScales) === 'S0' && joined(C.profiles.allroad.allowedScales) === 'S0' &&
      joined(C.profiles.gravel.allowedScales) === 'S0,S1' &&
      joined(C.profiles.mtb.allowedScales) === joined(all) && joined(C.profiles.mtb_trail.allowedScales) === joined(all),
      [joined(C.profiles.gravel.allowedScales), joined(C.profiles.mtb.allowedScales), joined(C.profiles.ebike.allowedScales)].join(' | '));
    ok('v1.25.0: bici personalizzata – 0–20 nessuna, 21–40 S0, 41–55 S0–S1, 56–100 S0–S6, anche in buildCustomProfile',
      joined(C._customAllowedScales(0)) === '' && joined(C._customAllowedScales(20)) === '' &&
      joined(C._customAllowedScales(21)) === 'S0' && joined(C._customAllowedScales(40)) === 'S0' &&
      joined(C._customAllowedScales(41)) === 'S0,S1' && joined(C._customAllowedScales(55)) === 'S0,S1' &&
      joined(C._customAllowedScales(56)) === joined(all) && joined(C._customAllowedScales(100)) === joined(all) &&
      joined(C.buildCustomProfile({ name: 'X', unpavedPct: 35 }).allowedScales) === 'S0' &&
      joined(C.buildCustomProfile({ name: 'X', unpavedPct: 70 }).allowedScales) === joined(all),
      [21, 40, 41, 55, 56].map(function (p) { return p + ':' + joined(C._customAllowedScales(p)); }).join(' | '));
    ok('v1.29.1: caselle S come livello massimo – clic su Sx (anche se già acceso) ammette sempre S0-Sx; nessun clic spegne la casella',
      joined(C._progressiveScaleClick([], 'S0')) === 'S0' &&
      joined(C._progressiveScaleClick(['S0'], 'S1')) === 'S0,S1' &&
      joined(C._progressiveScaleClick(['S0', 'S1', 'S2'], 'S1')) === 'S0,S1' &&
      joined(C._progressiveScaleClick(['S0'], 'S0')) === 'S0' &&
      joined(C._progressiveScaleClick(['S0', 'S1'], 'S3')) === 'S0,S1,S2,S3' &&
      joined(C._progressiveScaleClick(['S0', 'S1'], 'boh')) === 'S0,S1',
      [C._progressiveScaleClick(['S0', 'S1'], 'S3'), C._progressiveScaleClick(['S0', 'S1', 'S2'], 'S1')].map(joined).join(' | '));
    ok('v1.25.0: planner allowedScalesFor – input techScaleAllowed prevale sul default, valori normalizzati/ordinati, default profilo altrimenti',
      joined(PL._allowedScalesFor(C.profiles.gravel, {})) === 'S0,S1' &&
      joined(PL._allowedScalesFor(C.profiles.gravel, { techScaleAllowed: [] })) === '' &&
      joined(PL._allowedScalesFor(C.profiles.gravel, { techScaleAllowed: ['S2', 'S1'] })) === 'S1,S2' &&
      joined(PL._allowedScalesFor(C.profiles.mtb, {})) === joined(all) &&
      joined(PL._allowedScalesFor(null, {})) === joined(all),
      joined(PL._allowedScalesFor(C.profiles.gravel, { techScaleAllowed: ['S2', 'S1'] })));
    ok('v1.25.0: formatScaleList e buildScaleLimitError – elenco osservato, minimo che sblocca (preferisce candidati puliti), dati per il pulsante',
      PL._formatScaleList([]) === 'nessuna S' && PL._formatScaleList(['S0']) === 'S0' && PL._formatScaleList(['S0', 'S1', 'S2']) === 'S0–S2' &&
      PL._formatScaleList(['S0', 'S2']) === 'S0, S2' &&
      (function () {
        var e1 = PL._buildScaleLimitError([{ maxGrade: 'S2', observed: ['S1', 'S2'], clean: false }, { maxGrade: 'S0', observed: ['S0'], clean: true }], ['S0', 'S1']);
        var e2 = PL._buildScaleLimitError([{ maxGrade: 'S3', observed: ['S3'], clean: false }, { maxGrade: 'S2', observed: ['S1', 'S2'], clean: false }], ['S0', 'S1']);
        return e1.scaleLimit && e1.scaleLimit.suggested === 'S0' && joined(e1.scaleLimit.observed) === 'S0,S1,S2' && joined(e1.scaleLimit.allowed) === 'S0,S1' &&
          /S0/.test(e1.userMessage) && e1.userMessage.indexOf('S0–S1') >= 0 &&
          e2.scaleLimit && e2.scaleLimit.suggested === 'S2' && joined(e2.scaleLimit.observed) === 'S1,S2,S3' && /S2/.test(e2.userMessage);
      })());
    ok('v1.28.1: buildScaleLimitError – con observed S1,S2 e suggested S2 il messaggio spiega che i livelli più bassi (S1) compaiono solo con S2 e non bastano; con un candidato S1 il suggerimento è S1 senza nota',
      (function () {
        var eLower = PL._buildScaleLimitError([{ maxGrade: 'S2', observed: ['S1', 'S2'], clean: true }], ['S0']);
        var eOne = PL._buildScaleLimitError([{ maxGrade: 'S1', observed: ['S1'], clean: true }, { maxGrade: 'S2', observed: ['S1', 'S2'], clean: true }], ['S0']);
        return eLower.scaleLimit.suggested === 'S2' && /percorso valutato più vicino alla conformità richiede fino a S2/.test(eLower.userMessage) &&
          /livelli più bassi come S1/.test(eLower.userMessage) && /non bastano/.test(eLower.userMessage) &&
          eOne.scaleLimit.suggested === 'S1' && /richiede fino a S1/.test(eOne.userMessage) && eOne.userMessage.indexOf('livelli più bassi') < 0;
      })());
    var fakeRoute = {
      km: 20, dPlus: 200, dPlusPerKm: 10, difficultyKey: 'impegnativo', difficultyLabel: C.difficulty.impegnativo.label,
      eleMax: 250, durationMin: 60, rideType: 'loop', directionLabel: 'orario',
      surfaces: { pavedPct: 80, unpavedPct: 20, otherPct: 0, pavedKm: 16, unpavedKm: 4, otherKm: 0 },
      traffic: { busyPct: 5, busyKm: 1, mediumPct: 10, cycleNetPct: 30 },
      techScale: null, scaleLimit: { allowed: ['S0', 'S1'], verified: true, status: 'ok' }
    };
    var fakeRes = { profile: C.profiles.gravel, input: { bikeType: 'gravel' }, route: fakeRoute };
    var htmlOk = R.htmlSurfaceDifficulty(fakeRes);
    fakeRoute.scaleLimit = { allowed: [], verified: false, status: 'unverified' };
    var htmlUn = R.htmlSurfaceDifficulty(fakeRes);
    ok('v1.25.0: Report.htmlSurfaceDifficulty – riga «Livelli S ammessi» con stato verificato/non verificabile (classe unverified)',
      htmlOk.indexOf('id="scaleLimitLine"') >= 0 && /Livelli S ammessi:<\/strong> S0–S1 · verificato/.test(htmlOk) &&
      htmlUn.indexOf('id="scaleLimitLine"') >= 0 && /scale-limit-line unverified/.test(htmlUn) && /Livelli S ammessi:<\/strong> Nessuna S · non verificabile/.test(htmlUn) &&
      I._dict['rep.scale.label'] && I._dict['rep.scale.label'].it && I._dict['rep.scale.label'].en &&
      I._dict['rep.scale.unverified'] && I._dict['rep.scale.unverified'].en === 'not verifiable' &&
      I._dict['perr.scaleLimit'] && I._dict['perr.scaleLimit'].it && I._dict['perr.scaleLimit'].en,
      htmlOk.slice(-260));
  })();

  section('v1.27.0/v1.28.0 - Pulizia manici prioritaria sulla distanza (config e i18n)');

  (function () {
    var I = TP.I18N;
    ok('v1.28.0: config planner – fascia pulita 50–150% (cleanPriorityMinFactor 0.50, cleanPriorityMaxFactor 1.50) e soccorso pulito (cleanRescueMax 30)',
      C.planner.cleanPriorityMinFactor === 0.50 && C.planner.cleanPriorityMaxFactor === 1.50 && C.planner.cleanRescueMax === 30,
      JSON.stringify({ min: C.planner.cleanPriorityMinFactor, max: C.planner.cleanPriorityMaxFactor, rescue: C.planner.cleanRescueMax }));
    ok('v1.27.0: chiave i18n prog.cleanRescue in IT e EN',
      I._dict['prog.cleanRescue'] && I._dict['prog.cleanRescue'].it.indexOf('senza andate e ritorno') >= 0 &&
      I._dict['prog.cleanRescue'].en.indexOf('without out-and-back') >= 0,
      JSON.stringify(I._dict['prog.cleanRescue']));
    ok('v1.27.0: hint Pulizia manici aggiornato (preferisce un anello senza andate e ritorno anche fuori dalla distanza richiesta)',
      I._dict['form.cleanSpurs.hint'] && I._dict['form.cleanSpurs.hint'].it.indexOf('fuori dalla distanza richiesta') >= 0 &&
      I._dict['form.cleanSpurs.hint'].en.indexOf('outside the requested distance') >= 0,
      JSON.stringify(I._dict['form.cleanSpurs.hint']));
  })();

  section('v1.20.1 – Legende e nota sopra il grafico (profilo vicino alla mappa)');

  (function () {
    var Ch = TP.Chart;
    var pts = [];
    for (var i = 0; i <= 300; i++) pts.push({ lat: 45.3, lon: 11.4, ele: 100 + 30 * Math.sin(i / 40), d: i * 10 });
    var tech = {
      applicable: true, available: true, reason: null, engine: 'brouter', totalKm: 3, classifiedKm: 1.5, unclassifiedKm: 1.5,
      segments: [{ fromKm: 0, toKm: 1, grade: 'S1' }, { fromKm: 1, toKm: 2, grade: null }, { fromKm: 2, toKm: 3, grade: 'S3' }],
      kmByGrade: { S0: 0, S1: 1, S2: 0, S3: 1, S4: 0, S5: 0, S6: 0, ND: 1 }
    };
    var box = document.createElement('div'); box.style.width = '720px'; document.body.appendChild(box);
    Ch.render(box, { route: { points10m: pts, waypoints: [], dPlus: 60, dPlusPerKm: 20, surfaces: { segments: [] }, techScale: tech } });
    var kids = Array.prototype.slice.call(box.children);
    function idxOf(sel) { var el = box.querySelector(sel); return el ? kids.indexOf(el) : -1; }
    var iTech = idxOf('.tech-legend'), iSteep = idxOf('.steep-legend'), iHint = idxOf('.chart-hint'), iHead = idxOf('.chart-head'), iWrap = idxOf('.chart-wrap'), iPlaybar = idxOf('.chart-playbar');
    ok('v1.20.1: ordine DOM (MTB) – legenda difficoltà → legenda tratti ripidi → nota → intestazione → grafico → barra di riproduzione',
      kids.length === 6 && iTech === 0 && iSteep === 1 && iHint === 2 && iHead === 3 && iWrap === 4 && iPlaybar === 5,
      'tech ' + iTech + ' steep ' + iSteep + ' hint ' + iHint + ' head ' + iHead + ' wrap ' + iWrap + ' playbar ' + iPlaybar);
    ok('v1.20.1: il grafico (.chart-wrap) con SVG e fascia S è seguito dalla barra di riproduzione (ultimo blocco)',
      box.lastElementChild === box.querySelector('.chart-playbar') && !!box.querySelector('.chart-wrap .ec-svg') && !!box.querySelector('.chart-wrap .ec-sband-group'),
      'last ' + (box.lastElementChild && box.lastElementChild.className));
    box._tpChartCleanup && box._tpChartCleanup(); box.parentNode.removeChild(box);

    var box2 = document.createElement('div'); box2.style.width = '720px'; document.body.appendChild(box2);
    Ch.render(box2, { route: { points10m: pts, waypoints: [], dPlus: 60, dPlusPerKm: 20, surfaces: { segments: [] } } });
    var kids2 = Array.prototype.slice.call(box2.children);
    var jTech = kids2.indexOf(box2.querySelector('.tech-legend'));
    var jSteep = kids2.indexOf(box2.querySelector('.steep-legend')), jHint = kids2.indexOf(box2.querySelector('.chart-hint')), jHead = kids2.indexOf(box2.querySelector('.chart-head')), jWrap = kids2.indexOf(box2.querySelector('.chart-wrap')), jPlaybar = kids2.indexOf(box2.querySelector('.chart-playbar'));
    ok('v1.20.1/v1.26.0: ordine DOM (senza dati S) – legenda sentiero S → legenda tratti ripidi → nota → intestazione → grafico → barra di riproduzione (6 blocchi)',
      kids2.length === 6 && jTech === 0 && jSteep === 1 && jHint === 2 && jHead === 3 && jWrap === 4 && jPlaybar === 5,
      'tech ' + jTech + ' steep ' + jSteep + ' hint ' + jHint + ' head ' + jHead + ' wrap ' + jWrap + ' playbar ' + jPlaybar);
    box2._tpChartCleanup && box2._tpChartCleanup(); box2.parentNode.removeChild(box2);

    var flat = []; for (var f = 0; f <= 100; f++) flat.push({ lat: 45, lon: 11, ele: 100, d: f * 10 });
    var box3 = document.createElement('div'); box3.style.width = '720px'; document.body.appendChild(box3);
    Ch.render(box3, { route: { points10m: flat, waypoints: [], dPlus: 0, dPlusPerKm: 0 } });
    var kids3 = Array.prototype.slice.call(box3.children);
    ok('v1.20.1/v1.26.0: percorso piatto – legenda sentiero S → nota «nessuna pendenza» → nota grafico → intestazione → grafico → barra di riproduzione',
      kids3.length === 6 && kids3[0].classList.contains('tech-legend') && kids3[1].classList.contains('steep-empty-note') && kids3[2].classList.contains('chart-hint') && kids3[3].classList.contains('chart-head') && kids3[4].classList.contains('chart-wrap') && kids3[5].classList.contains('chart-playbar'),
      kids3.map(function (el) { return el.className; }).join(' | '));
    box3._tpChartCleanup && box3._tpChartCleanup(); box3.parentNode.removeChild(box3);
  })();

  section('v1.21.0 – BRouter più resiliente: retry, backoff, ripresa con cache');

  (function () {
    var t = C.timing;
    ok('v1.21.0: config – retry 403/429 [2000, 3000] ms con spaziatura adattiva 500 → 2000 ms',
      Array.isArray(t.brouterRateLimitDelaysMs) && t.brouterRateLimitDelaysMs[0] === 2000 && t.brouterRateLimitDelaysMs[1] === 3000 &&
      t.brouterRateLimitStepMs === 500 && t.brouterRateLimitIntervalMs === 2000,
      JSON.stringify(t.brouterRateLimitDelaysMs) + ' / ' + t.brouterRateLimitStepMs + ' / ' + t.brouterRateLimitIntervalMs);
    ok('v1.21.0: config – retry servizio [1500, 3000] ms, retry HTTP 400 1200 ms, base 1000 ms, cooldown 90 s',
      Array.isArray(t.brouterRetryDelaysMs) && t.brouterRetryDelaysMs[0] === 1500 && t.brouterRetryDelaysMs[1] === 3000 &&
      t.brouter400RetryDelayMs === 1200 && t.brouterInterval === 1000 && t.fallbackCooldownMs === 90000,
      JSON.stringify(t.brouterRetryDelaysMs) + ' / ' + t.brouter400RetryDelayMs);
    ok('v1.21.0: config planner – riprese automatiche BRouter [3000, 5000] ms',
      Array.isArray(C.planner.brouterResumeDelaysMs) && C.planner.brouterResumeDelaysMs[0] === 3000 && C.planner.brouterResumeDelaysMs[1] === 5000 &&
      TP.Planner._brouterResumeDelays().length === 2 && TP.Planner._brouterResumeDelays()[0] === 3000,
      JSON.stringify(C.planner.brouterResumeDelaysMs));
    ok('v1.21.0: chiave i18n prog.brouterRetry in IT e EN',
      TP.I18N._dict['prog.brouterRetry'] && TP.I18N._dict['prog.brouterRetry'].it.indexOf('{s}') >= 0 && TP.I18N._dict['prog.brouterRetry'].it.indexOf('motore principale') >= 0 &&
      TP.I18N._dict['prog.brouterRetry'].en.indexOf('{s}') >= 0 && TP.I18N._dict['prog.brouterRetry'].en.indexOf('primary engine') >= 0,
      JSON.stringify(TP.I18N._dict['prog.brouterRetry']));
    ok('v1.21.0: helper provider BRouter esposti (_paceMs, _currentIntervalMs, resetCooldown)',
      typeof TP.Providers.BRouter._paceMs === 'function' && typeof TP.Providers.BRouter._currentIntervalMs === 'function' && typeof TP.Providers.BRouter.resetCooldown === 'function');
    var nr = TP.Planner._nextBrouterResume, delays = [3000, 5000];
    ok('v1.21.0: nextBrouterResume – attese 3000/5000 ms, null se cooldown o tentativi esauriti',
      nr({ serviceUnavailable: true }, 0, delays) && nr({ serviceUnavailable: true }, 0, delays).waitMs === 3000 && nr({ serviceUnavailable: true }, 0, delays).index === 0 &&
      nr({ serviceUnavailable: true }, 1, delays) && nr({ serviceUnavailable: true }, 1, delays).waitMs === 5000 && nr({ serviceUnavailable: true }, 1, delays).index === 1 &&
      nr({ serviceUnavailable: true }, 2, delays) === null &&
      nr({ serviceUnavailable: true, cooldown: true }, 0, delays) === null &&
      nr(null, 0, delays) === null && nr({ serviceUnavailable: true }, 0, []) === null,
      JSON.stringify(nr({ serviceUnavailable: true }, 0, delays)));
  })();

  section('v1.1/v1.2/v1.3/v1.4/v1.5/v1.6/v1.7/v1.8/v1.9/v1.9.1/v1.9.2/v1.10/v1.11/v1.12/v1.13/v1.14/v1.15/v1.16/v1.17/v1.17.1/v1.18/v1.18.1/v1.18.2/v1.18.3/v1.19.0/v1.19.1/v1.20.0/v1.20.1/v1.21.0/v1.22.0/v1.22.1/v1.23.0/v1.24.0/v1.25.0/v1.26.0/v1.26.1/v1.27.0/v1.28.0/v1.28.1/v1.29.0/v1.29.1/v1.29.2/v1.30.0/v1.31.0/v1.32.0/v1.33.0/v1.34.0/v1.35.0/v1.36.0/v1.37.0/v1.37.1/v1.38.0/v1.39.0/v1.39.1/v1.40.0/v1.40.1/v1.40.2/v1.41.0/v1.42.0 - Configurazione, crediti e donazioni');
  ok('versione 1.42.0', C.version === '1.42.0', C.version);
  ok('configurazione compatibilità presente', C.feasibility && C.feasibility.roadFactor === 1.15);
  ok('sorgenti tile con URL Leaflet', C.tileSources.every(function (t) { return typeof t.leafletUrl === 'string' && t.leafletUrl.indexOf('{z}') >= 0; }));
  ok('TP.MapView disponibile (render, destroy, getMap)', !!(window.TP.MapView && typeof TP.MapView.render === 'function' && typeof TP.MapView.destroy === 'function' && typeof TP.MapView.getMap === 'function'));
  ok('mappa interattiva senza Leaflet → null (fallback immagine PNG)', TP.MapView.render(document.createElement('div'), { route: { points10m: [] } }) === null);
  ok('credito GitHub di Ya³c', C.author && C.author.name === 'Ya³c' && C.author.github === 'https://github.com/Yac79');
  ok('indirizzo BTC esatto', C.btcAddress === 'bc1qegh76fj6e7jew4vuvt2ga0ugmu3yzqmtxjuxnk');
  ok('tipi di giro: Anello e Solo andata', C.rideTypes && C.rideTypes.loop && C.rideTypes.point && C.rideTypes.point.label === 'Solo andata');
  ok('geometria accettabile: funzione disponibile', typeof window.TP.Planner._classifyDifficulty === 'function');

  /* ---------- v1.19.0 – test asincroni provider (fetch simulato, nessuna rete) ---------- */
  async function runAsyncV1190() {
    section('v1.19.0 – BRouter: cache di sessione, 403, cooldown, motore di riserva (fetch simulato)');
    var P = TP.Providers;
    var origFetch = window.fetch;
    var origInterval = C.timing.brouterInterval;
    var origRetry = C.timing.brouterRetryDelayMs;
    var origRetryDelays = C.timing.brouterRetryDelaysMs;
    var origRateDelays = C.timing.brouterRateLimitDelaysMs;
    var origRateInterval = C.timing.brouterRateLimitIntervalMs;
    var origRateStep = C.timing.brouterRateLimitStepMs;
    var orig400 = C.timing.brouter400RetryDelayMs;
    var origCooldown = C.timing.fallbackCooldownMs;
    var origRetryBase = C.timing.retryBaseDelay;
    var origOsmInterval = C.timing.osmInterval;
    var origOsmTimeout = C.timing.osmTimeout;
    var origOsmMax = C.fallbackMtbScale.maxWaysPerRequest;
    var calls = [];
    function resp(status, body, headers) {
      var hs = headers || {};
      return Promise.resolve({
        ok: status >= 200 && status < 300, status: status,
        headers: { get: function (k) { return hs[String(k).toLowerCase()] || null; } },
        text: function () { return Promise.resolve(body); }
      });
    }
    function brouterGeoJSON(lenM, asc) {
      var msgs = [
        ['Longitude', 'Latitude', 'Elevation', 'Distance', 'Cost', 'Time', 'Shortcut', 'Marker', 'Street', 'WayTags'],
        ['11.38', '45.31', '20', '1000', '0', '0', '0', '0', '', 'highway=track surface=gravel'],
        ['11.40', '45.32', '25', '2000', '0', '0', '0', '0', '', 'highway=residential surface=asphalt'],
        ['11.38', '45.31', '20', '3000', '0', '0', '0', '0', '', 'highway=residential surface=asphalt']
      ];
      return JSON.stringify({
        type: 'FeatureCollection',
        features: [{
          geometry: { type: 'LineString', coordinates: [[11.38, 45.31, 20], [11.40, 45.32, 25], [11.42, 45.33, 22], [11.38, 45.31, 20]] },
          properties: { 'track-length': String(lenM), 'total-time': '3600', 'filtered ascend': String(asc), 'plain-ascent': String(asc), messages: msgs }
        }]
      });
    }
    var ptsA = [{ lat: 45.31, lon: 11.38 }, { lat: 45.32, lon: 11.40 }, { lat: 45.31, lon: 11.38 }];
    var ptsB = [{ lat: 45.41, lon: 11.48 }, { lat: 45.42, lon: 11.50 }, { lat: 45.41, lon: 11.48 }];
    try {
      P._resetSessionCache(); P.BRouter.resetCooldown();
      C.timing.brouterInterval = 1;
      C.timing.brouterRetryDelayMs = 2;
      C.timing.brouterRetryDelaysMs = [2, 2];
      C.timing.brouterRateLimitDelaysMs = [2, 2];
      C.timing.brouterRateLimitIntervalMs = 10;
      C.timing.brouterRateLimitStepMs = 2;
      C.timing.brouter400RetryDelayMs = 2;
      C.timing.fallbackCooldownMs = 90000;

      // 1) successo + cache di sessione
      calls = [];
      window.fetch = function (url) { calls.push(String(url)); return resp(200, brouterGeoJSON(60000, 420)); };
      var r1 = await P.BRouter.route(ptsA, 'gravel');
      var r2 = await P.BRouter.route(ptsA, 'gravel');
      ok('v1.19.0: BRouter route → _engine brouter, km/D+/fondo coerenti',
        r1._engine === 'brouter' && Math.abs(r1.lengthKm - 60) < 1e-6 && r1.filteredAscent === 420 && Math.abs(r1.stats.pavedKm - 50) < 1e-6 && Math.abs(r1.stats.unpavedKm - 10) < 1e-6,
        r1._engine + ' ' + r1.lengthKm + ' km, paved ' + r1.stats.pavedKm + ', unpaved ' + r1.stats.unpavedKm);
      ok('v1.19.0: cache di sessione – stessa richiesta non ripete fetch e dà lo stesso risultato',
        calls.length === 1 && r2.lengthKm === r1.lengthKm && r2.filteredAscent === r1.filteredAscent && P._cacheStats().brouter === 1,
        'fetch ' + calls.length + ', cache ' + P._cacheStats().brouter);

      // 2) HTTP 400 = possibile errore del candidato: un retry breve, poi candidateError,
      //    nessun fallback, nessun cooldown, cache negativa (v1.21.0)
      calls = [];
      window.fetch = function (url) { calls.push(String(url)); return resp(400, 'bad candidate'); };
      var err400 = null;
      try { await P.BRouter.route(ptsB, 'gravel'); } catch (e) { err400 = e; }
      var err400b = null;
      try { await P.BRouter.route(ptsB, 'gravel'); } catch (e2) { err400b = e2; }
      ok('v1.21.0: HTTP 400 ripetuto → 1 retry poi candidateError, nessun cooldown, cache negativa (2 fetch totali)',
        !!err400 && err400.candidateError === true && !err400.serviceUnavailable && P.BRouter._cooldownRemainingMs() === 0 && calls.length === 2 && !!err400b && err400b.candidateError === true && P._cacheStats().brouter === 2 && P.BRouter._paceMs() === 0,
        'fetch ' + calls.length + ', cache ' + P._cacheStats().brouter);
      // 2b) HTTP 400 transitorio (400 → 200): il candidato non va perso né in cache negativa
      var ptsC = [{ lat: 45.51, lon: 11.58 }, { lat: 45.52, lon: 11.60 }, { lat: 45.51, lon: 11.58 }];
      calls = [];
      var fetched400 = 0;
      window.fetch = function (url) {
        calls.push(String(url));
        if (fetched400++ === 0) return resp(400, 'transient');
        return resp(200, brouterGeoJSON(45000, 350));
      };
      var r400ok = await P.BRouter.route(ptsC, 'gravel');
      ok('v1.21.0: HTTP 400 transitorio → retry riuscito, candidato valido e messo in cache positiva',
        r400ok._engine === 'brouter' && r400ok.lengthKm === 45 && calls.length === 2 && P._cacheStats().brouter === 3,
        'fetch ' + calls.length + ', km ' + r400ok.lengthKm + ', cache ' + P._cacheStats().brouter);

      // 3) HTTP 403 ripetuto = servizio non disponibile: 3 tentativi con backoff,
      //    spaziatura adattiva, cooldown 90 s, poi salta senza fetch
      P._resetSessionCache(); P.BRouter.resetCooldown();
      calls = [];
      window.fetch = function (url) { calls.push(String(url)); return resp(403, 'rate limit'); };
      var err403 = null;
      try { await P.BRouter.route(ptsA, 'gravel'); } catch (e3) { err403 = e3; }
      var cdMs = P.BRouter._cooldownRemainingMs();
      var callsAfter403 = calls.length;
      var paceAfter403 = P.BRouter._paceMs();
      var errCooldown = null;
      try { await P.BRouter.route(ptsB, 'gravel'); } catch (e4) { errCooldown = e4; }
      ok('v1.21.0: HTTP 403 → 3 tentativi, spaziatura adattiva (1→3→5→7 ms nel test), serviceUnavailable e cooldown ~90 s',
        !!err403 && err403.serviceUnavailable === true && !err403.candidateError && !err403.cooldown && callsAfter403 === 3 && paceAfter403 === 7 && cdMs > 80000 && cdMs <= 90000 && P._cacheStats().brouter === 0,
        'fetch ' + callsAfter403 + ', pace ' + paceAfter403 + ' ms, cooldown ' + Math.round(cdMs / 1000) + ' s');
      ok('v1.21.0: in cooldown una nuova richiesta non chiama BRouter, segnala serviceUnavailable e cooldown: true',
        !!errCooldown && errCooldown.serviceUnavailable === true && errCooldown.cooldown === true && calls.length === 3, 'fetch ' + calls.length + ', cooldownFlag ' + (errCooldown && errCooldown.cooldown));
      P.BRouter.resetCooldown({ keepPace: true });
      window.fetch = function (url) { calls.push(String(url)); return resp(200, brouterGeoJSON(50000, 300)); };
      var r3 = await P.BRouter.route(ptsA, 'gravel');
      ok('v1.21.0: resetCooldown({keepPace:true}) riabilita BRouter mantenendo la spaziatura rallentata',
        r3._engine === 'brouter' && r3.lengthKm === 50 && calls.length === 4 && P.BRouter._paceMs() === 7 && P.BRouter._currentIntervalMs() === 7,
        'fetch ' + calls.length + ', pace ' + P.BRouter._paceMs() + ', interval ' + P.BRouter._currentIntervalMs());
      P.BRouter.resetCooldown();
      ok('v1.21.0: resetCooldown() azzera anche la spaziatura adattiva', P.BRouter._paceMs() === 0 && P.BRouter._currentIntervalMs() === C.timing.brouterInterval, 'pace ' + P.BRouter._paceMs());

      // 3b) 403 transitorio (2 × 403 poi 200): retry paziente riuscito, spaziatura aumentata
      P._resetSessionCache(); P.BRouter.resetCooldown();
      calls = [];
      var rlCount = 0;
      window.fetch = function (url) {
        calls.push(String(url));
        if (rlCount++ < 2) return resp(403, 'rate limit');
        return resp(200, brouterGeoJSON(52000, 310));
      };
      var rRateOk = await P.BRouter.route(ptsA, 'gravel');
      ok('v1.21.0: 403 transitorio (2 → 200) → successo al 3° tentativo, spaziatura adattiva a 5 ms nel test',
        rRateOk._engine === 'brouter' && rRateOk.lengthKm === 52 && calls.length === 3 && P.BRouter._paceMs() === 5 && P.BRouter._cooldownRemainingMs() === 0 && P._cacheStats().brouter === 1,
        'fetch ' + calls.length + ', pace ' + P.BRouter._paceMs() + ', cache ' + P._cacheStats().brouter);

      // 3c) errori 5xx transitori (2 × 503 poi 200): due retry con pause crescenti, nessun rallentamento
      P._resetSessionCache(); P.BRouter.resetCooldown();
      calls = [];
      var err5Count = 0;
      window.fetch = function (url) {
        calls.push(String(url));
        if (err5Count++ < 2) return resp(503, 'busy');
        return resp(200, brouterGeoJSON(48000, 290));
      };
      var r503ok = await P.BRouter.route(ptsA, 'gravel');
      ok('v1.21.0: 5xx transitorio (2 × 503 → 200) → successo al 3° tentativo, spaziatura invariata',
        r503ok._engine === 'brouter' && r503ok.lengthKm === 48 && calls.length === 3 && P.BRouter._paceMs() === 0 && P.BRouter._cooldownRemainingMs() === 0,
        'fetch ' + calls.length + ', pace ' + P.BRouter._paceMs());

      // 4) fallbackRoute: motore di riserva marcato osrm+valhalla (OSRM + Valhalla simulati)
      P._resetSessionCache(); P.BRouter.resetCooldown();
      var traceBody = '';
      window.fetch = function (url, init) {
        var u = String(url);
        if (u.indexOf('/route/v1/') >= 0) {
          return resp(200, JSON.stringify({ code: 'Ok', routes: [{ distance: 6000, duration: 1200, geometry: { coordinates: [[11.38, 45.31], [11.39, 45.315], [11.40, 45.32], [11.39, 45.315], [11.38, 45.31]] } }] }));
        }
        if (u.indexOf('/height') >= 0) return resp(200, JSON.stringify({ range_height: [[0, 10], [0, 20], [0, 60], [0, 40], [0, 10]] }));
        if (u.indexOf('/trace_attributes') >= 0) {
          traceBody = String((init && init.body) || '');
          return resp(200, JSON.stringify({ edges: [
            { length: 3, surface: 'paved', road_class: 'residential', use: 'road', speed: 30, begin_shape_index: 0, end_shape_index: 2, way_id: 501 },
            { length: 3, surface: 'gravel', road_class: 'residential', use: 'road', speed: 20, begin_shape_index: 2, end_shape_index: 4, way_id: 502 }
          ] }));
        }
        return resp(500, 'unexpected');
      };
      var fb = await P.BRouter.fallback(ptsA);
      ok('v1.19.0: fallback → _engine osrm+valhalla, _fallback true, fondo e D+ filtrato (v1.19.1: 50 m da +50/−50)',
        fb._engine === 'osrm+valhalla' && fb._fallback === true && Math.abs(fb.lengthKm - 6) < 1e-6 && Math.abs(fb.stats.pavedKm - 3) < 1e-6 && Math.abs(fb.stats.unpavedKm - 3) < 1e-6 && fb.filteredAscent === 50,
        fb._engine + ' ' + fb.lengthKm + ' km, D+ ' + fb.filteredAscent + ', paved ' + fb.stats.pavedKm + ', unpaved ' + fb.stats.unpavedKm);
      ok('v1.22.0: fallback – trace_attributes chiede edge.way_id e stats.waySegments conserva le way OSM (501 0–3, 502 3–6), stato lettura null',
        traceBody.indexOf('edge.way_id') >= 0 && fb.stats.waySegments.length === 2 &&
        fb.stats.waySegments[0].wayId === '501' && Math.abs(fb.stats.waySegments[0].toKm - 3) < 1e-6 &&
        fb.stats.waySegments[1].wayId === '502' && Math.abs(fb.stats.waySegments[1].fromKm - 3) < 1e-6 && Math.abs(fb.stats.waySegments[1].toKm - 6) < 1e-6 &&
        Array.isArray(fb.stats.mtbScaleSegments) && fb.stats.mtbScaleSegments.length === 0 && fb.stats.mtbScaleLookup === null,
        'body ' + traceBody.slice(0, 200) + ' | ' + JSON.stringify(fb.stats.waySegments));

      // 4b) v1.34.0 – legalità: fallback con edge trunk (tangenziale/extraurbana principale) e BRouter con WayTags trunk
      window.fetch = function (url) {
        var u = String(url);
        if (u.indexOf('/route/v1/') >= 0) return resp(200, JSON.stringify({ code: 'Ok', routes: [{ distance: 6000, duration: 1200, geometry: { coordinates: [[11.38, 45.31], [11.39, 45.315], [11.40, 45.32], [11.39, 45.315], [11.38, 45.31]] } }] }));
        if (u.indexOf('/height') >= 0) return resp(200, JSON.stringify({ range_height: [[0, 10], [0, 20], [0, 60], [0, 40], [0, 10]] }));
        if (u.indexOf('/trace_attributes') >= 0) return resp(200, JSON.stringify({ edges: [
          { length: 2, surface: 'paved', road_class: 'trunk', use: 'road', speed: 90, begin_shape_index: 0, end_shape_index: 2, way_id: 601 },
          { length: 4, surface: 'paved', road_class: 'residential', use: 'road', speed: 30, begin_shape_index: 2, end_shape_index: 4, way_id: 602 }
        ] }));
        return resp(500, 'unexpected');
      };
      var fbIllegal = await P.BRouter.fallback(ptsA);
      ok('v1.34.0 fallback legalità: edge trunk segnalato in legal.violations (2 km), ok false; residential non genera violazioni',
        fbIllegal.legal && fbIllegal.legal.checked === true && fbIllegal.legal.ok === false && fbIllegal.legal.violations.length === 1 &&
        fbIllegal.legal.violations[0].reason === 'trunk' && Math.abs(fbIllegal.legal.violations[0].km - 2) < 1e-6,
        JSON.stringify(fbIllegal.legal));
      var trunkGeo = JSON.stringify({ type: 'FeatureCollection', features: [{
        geometry: { type: 'LineString', coordinates: [[11.68, 45.61, 20], [11.70, 45.62, 25], [11.68, 45.61, 20]] },
        properties: { 'track-length': '5000', 'total-time': '600', 'filtered ascend': '50', 'plain-ascent': '50', messages: [
          ['Longitude', 'Latitude', 'Elevation', 'Distance', 'Cost', 'Time', 'Shortcut', 'Marker', 'Street', 'WayTags'],
          ['', '', '', '3000', '', '', '', '', '', 'highway=trunk'],
          ['', '', '', '2000', '', '', '', '', '', 'highway=residential surface=asphalt']
        ] }
      }] });
      var ptsE = [{ lat: 45.61, lon: 11.68 }, { lat: 45.62, lon: 11.70 }, { lat: 45.61, lon: 11.68 }];
      window.fetch = function () { return resp(200, trunkGeo); };
      var rTrunk = await P.BRouter.route(ptsE, 'gravel');
      ok('v1.34.0 BRouter route legalità: WayTags highway=trunk → legal.checked true, ok false, violazione trunk 3 km su 5',
        rTrunk.legal && rTrunk.legal.checked === true && rTrunk.legal.ok === false && rTrunk.legal.violations.length === 1 &&
        rTrunk.legal.violations[0].reason === 'trunk' && Math.abs(rTrunk.legal.violations[0].km - 3) < 1e-6,
        JSON.stringify(rTrunk.legal));

      // 5) cache OSRM table / Valhalla height: seconda chiamata senza fetch, matrice clonata
      P._resetSessionCache();
      var tCalls = 0;
      window.fetch = function (url) {
        tCalls++;
        var u = String(url);
        if (u.indexOf('/table/') >= 0) return resp(200, JSON.stringify({ code: 'Ok', distances: [[0, 1000], [1000, 0]], durations: [[0, 100], [100, 0]] }));
        return resp(200, JSON.stringify({ range_height: [[0, 10], [0, 20]] }));
      };
      var qPts = [{ lat: 45.3, lon: 11.3 }, { lat: 45.31, lon: 11.31 }];
      var t1 = await P.OSRM.table(qPts);
      var t2 = await P.OSRM.table(qPts);
      var h1 = await P.Valhalla.height(qPts);
      var h2 = await P.Valhalla.height(qPts);
      t1.km[0][1] = 999; // la copia restituita non deve alterare la cache
      var t3 = await P.OSRM.table(qPts);
      ok('v1.19.0: cache OSRM table e Valhalla height (nessun nuovo fetch, matrice clonata)',
        tCalls === 2 && t2.km[0][1] === 1 && t3.km[0][1] === 1 && h1[1] === 20 && h2[1] === 20 && P._cacheStats().osrmTable === 1 && P._cacheStats().valhallaHeight === 1,
        'fetch ' + tCalls + ', cache ' + JSON.stringify(P._cacheStats()));

      // ---------- v1.22.0 – OSM API: tag mtb:scale delle way (fetch simulato, cache, blocchi, errori) ----------
      section('v1.22.0 – OSM API: lettura mtb:scale delle way, cache di sessione e blocchi (fetch simulato)');
      function osmXml(entries) {
        return '<?xml version="1.0" encoding="UTF-8"?><osm version="0.6" generator="test">' +
          entries.map(function (e) {
            return '<way id="' + e.id + '" visible="true"><nd ref="1"/>' +
              (e.scale !== null && e.scale !== undefined ? '<tag k="mtb:scale" v="' + e.scale + '"/>' : '<tag k="highway" v="path"/>') + '</way>';
          }).join('') + '</osm>';
      }
      P._resetSessionCache();
      C.timing.osmInterval = 1; C.timing.osmTimeout = 200;
      var osmCalls = [];
      window.fetch = function (url) {
        var u = String(url); osmCalls.push(u);
        if (/ways=101,102$/.test(u)) return resp(200, osmXml([{ id: 101, scale: '2' }, { id: 102, scale: null }]));
        if (/ways=103$/.test(u)) return resp(200, osmXml([{ id: 103, scale: '1+' }]));
        return resp(404, '');
      };
      var og1 = await P.OSM.mtbScale([101, 102, 101]);
      ok('v1.22.0 OSM API: una richiesta batch (way deduplicate), gradi da mtb:scale, assenza tag → null, cache di sessione',
        osmCalls.length === 1 && /ways=101,102$/.test(osmCalls[0]) && og1['101'] === 'S2' && og1['102'] === null &&
        P._cacheStats().osmWays === 2 && P._cacheStats().brouter === 0,
        'fetch ' + osmCalls.length + ' | ' + osmCalls[0] + ' | ' + JSON.stringify(og1));
      var og2 = await P.OSM.mtbScale(['101', '103', '103']);
      ok('v1.22.0 OSM API: seconda chiamata – way 101 dalla cache, nuova richiesta solo per la 103',
        osmCalls.length === 2 && /ways=103$/.test(osmCalls[1]) && og2['101'] === 'S2' && og2['103'] === 'S1' && P._cacheStats().osmWays === 3,
        'fetch ' + osmCalls.length + ' | ' + osmCalls[1] + ' | ' + JSON.stringify(og2));
      var og3 = await P.OSM.mtbScale([0, null, 'abc']);
      ok('v1.22.0 OSM API: id non validi ignorati senza richieste di rete',
        osmCalls.length === 2 && Object.keys(og3).length === 0, 'fetch ' + osmCalls.length + ' | ' + JSON.stringify(og3));

      P._resetSessionCache(); osmCalls = [];
      C.fallbackMtbScale.maxWaysPerRequest = 2;
      window.fetch = function (url) {
        var u = String(url); osmCalls.push(u);
        var m = u.match(/ways=([0-9,]+)/);
        var ids = m ? m[1].split(',') : [];
        return resp(200, osmXml(ids.map(function (id) { return { id: id, scale: null }; })));
      };
      var ogChunk = await P.OSM.mtbScale([201, 202, 203, 204, 205]);
      var osmQueries = osmCalls.map(function (u) { return (u.match(/ways=([0-9,]+)/) || [])[1]; });
      ok('v1.22.0 OSM API: oltre maxWaysPerRequest – blocchi da 2 (201,202 | 203,204 | 205), tutti in cache',
        osmQueries.join('|') === '201,202|203,204|205' && P._cacheStats().osmWays === 5 && ogChunk['205'] === null && osmCalls.length === 3,
        osmQueries.join('|') + ' | cache ' + P._cacheStats().osmWays);
      C.fallbackMtbScale.maxWaysPerRequest = origOsmMax;

      P._resetSessionCache(); osmCalls = [];
      C.timing.retryBaseDelay = 2;
      window.fetch = function (url) { osmCalls.push(String(url)); return resp(503, 'busy'); };
      var osmErr = null;
      try { await P.OSM.mtbScale([301, 302]); } catch (eOsm) { osmErr = eOsm; }
      ok('v1.22.0 OSM API: errore 503 – un retry (2 fetch), errore restituito al planner, nessuna cache',
        !!osmErr && osmCalls.length === 2 && P._cacheStats().osmWays === 0,
        'fetch ' + osmCalls.length + ', err ' + (osmErr && osmErr.message));
      C.timing.retryBaseDelay = origRetryBase;

      // ---------- v1.25.0 – checkScaleLimit (Valhalla waySegments + OSM mtbScale simulati) ----------
      section('v1.25.0 – Limite S: checkScaleLimit (provider simulati)');
      var PLs = TP.Planner;
      var origWS = P.Valhalla.waySegments, origScaleOsm = P.OSM.mtbScale;
      try {
        var wsCalls = 0, wOsmCalls = 0, wOsmIds = [];
        P.Valhalla.waySegments = function () { wsCalls++; return Promise.resolve([{ fromKm: 0, toKm: 1, wayId: '11' }, { fromKm: 1, toKm: 2, wayId: '12' }]); };
        P.OSM.mtbScale = function (ids) { wOsmCalls++; wOsmIds = ids.slice(); return Promise.resolve({ '11': 'S2', '12': null }); };
        var chkAll = await PLs._checkScaleLimit({ points: [], lengthM: 1000 }, 'brouter', C.ALL_SCALES.slice());
        ok('v1.25.0 checkScaleLimit: tutti i livelli S0–S6 ammessi → not-needed, nessuna chiamata Valhalla/OSM',
          chkAll.status === 'not-needed' && chkAll.verified === true && chkAll.ok === true && wsCalls === 0 && wOsmCalls === 0,
          chkAll.status + ' ws ' + wsCalls + ' osm ' + wOsmCalls);
        var chkViol = await PLs._checkScaleLimit({ points: [], lengthM: 1000 }, 'brouter', ['S0', 'S1']);
        ok('v1.25.0 checkScaleLimit: BRouter – way 11 S2 non ammessa (S0–S1) → violation, observed S2, way 12 senza tag ignorata',
          chkViol.status === 'violation' && chkViol.verified === true && chkViol.ok === false && chkViol.maxGrade === 'S2' &&
          chkViol.observed.join(',') === 'S2' && chkViol.violations.length === 1 && wsCalls === 1 && wOsmCalls === 1 && wOsmIds.join(',') === '11,12',
          JSON.stringify({ status: chkViol.status, observed: chkViol.observed, max: chkViol.maxGrade, ws: wsCalls, osm: wOsmCalls }));
        var chkOk = await PLs._checkScaleLimit({ points: [], lengthM: 1000 }, 'brouter', ['S0', 'S1', 'S2']);
        ok('v1.25.0 checkScaleLimit: BRouter – S2 ammessa (S0–S2) → ok, verified true',
          chkOk.status === 'ok' && chkOk.verified === true && chkOk.ok === true && chkOk.violations.length === 0, chkOk.status);
        wsCalls = 0; wOsmCalls = 0;
        var fbRes = { _engine: 'osrm+valhalla', stats: { waySegments: [{ fromKm: 0, toKm: 1, wayId: '11' }, { fromKm: 1, toKm: 2, wayId: '12' }] } };
        var chkFb = await PLs._checkScaleLimit(fbRes, 'osrm+valhalla', ['S0', 'S1']);
        ok('v1.25.0 checkScaleLimit: fallback – usa stats.waySegments senza chiamare Valhalla, rileva S2 non ammessa',
          chkFb.status === 'violation' && chkFb.observed.join(',') === 'S2' && wsCalls === 0 && wOsmCalls === 1,
          'ws ' + wsCalls + ' osm ' + wOsmCalls + ' status ' + chkFb.status);
        P.Valhalla.waySegments = function () { return Promise.reject(new Error('valhalla down')); };
        var chkNoV = await PLs._checkScaleLimit({ points: [], lengthM: 1000 }, 'brouter', []);
        ok('v1.25.0 checkScaleLimit: Valhalla non disponibile → unverified ma ok (si prosegue con avviso)',
          chkNoV.status === 'unverified' && chkNoV.verified === false && chkNoV.ok === true, JSON.stringify(chkNoV));
        P.Valhalla.waySegments = function () { return Promise.resolve([{ fromKm: 0, toKm: 1, wayId: '11' }]); };
        P.OSM.mtbScale = function () { return Promise.reject(new Error('osm down')); };
        var chkNoO = await PLs._checkScaleLimit({ points: [], lengthM: 1000 }, 'brouter', ['S0']);
        ok('v1.25.0 checkScaleLimit: OSM non disponibile → unverified ma ok',
          chkNoO.status === 'unverified' && chkNoO.verified === false && chkNoO.ok === true, JSON.stringify(chkNoO));
        wOsmCalls = 0;
        P.Valhalla.waySegments = function () { return Promise.resolve([{ fromKm: 0, toKm: 1, wayId: null }]); };
        P.OSM.mtbScale = function () { wOsmCalls++; return Promise.resolve({}); };
        var chkNoW = await PLs._checkScaleLimit({ points: [], lengthM: 1000 }, 'brouter', []);
        ok('v1.25.0 checkScaleLimit: nessuna way_id valida → unverified senza chiamare OSM',
          chkNoW.status === 'unverified' && chkNoW.ok === true && wOsmCalls === 0, chkNoW.status + ' osm ' + wOsmCalls);
      } finally {
        P.Valhalla.waySegments = origWS; P.OSM.mtbScale = origScaleOsm;
      }

      // ---------- v1.21.0 – planner: ripresa automatica BRouter con cache prima del fallback ----------
      section('v1.21.0 – Planner: ripresa automatica BRouter dopo errore di servizio (provider simulati)');
      var PL = TP.Planner, PR = P;
      var orig = {
        table: PR.OSRM.table, height: PR.Valhalla.height, waySegments: PR.Valhalla.waySegments, route: PR.BRouter.route, fallback: PR.BRouter.fallback,
        reverse: PR.Photon.reverse, reverseLocality: PR.Photon.reverseLocality, resetCooldown: PR.BRouter.resetCooldown,
        osm: PR.OSM && PR.OSM.mtbScale,
        earlyBatch: C.planner.evaluateEarlyBatch, earlyValid: C.planner.evaluateEarlyValid, earlyScore: C.planner.evaluateEarlyScore,
        batch: C.planner.evaluateBatch, minValid: C.planner.evaluateMinValid, resume: C.planner.brouterResumeDelaysMs,
        ptEarlyBatch: C.planner.pointEvaluateEarlyBatch, ptEarlyValid: C.planner.pointEvaluateEarlyValid, ptEarlyScore: C.planner.pointEvaluateEarlyScore,
        maxEval: C.planner.evaluateMax, retraceStrict: C.planner.retraceStrictExtraMax, retraceExtra: C.planner.retraceExtraMax, retraceRec: C.planner.retraceRecoveryMax,
        cleanRescue: C.planner.cleanRescueMax, cleanMin: C.planner.cleanPriorityMinFactor, cleanMax: C.planner.cleanPriorityMaxFactor,
        scaleRejectExtra: C.planner.scaleRejectExtraMax, searchBudget: C.planner.searchBudgetMs, searchBudgetMax: C.planner.searchBudgetMaxMs, quickBudget: C.planner.quickSearchBudgetMs
      };
      function makePointResult(start, finish, waySegments) {
        var pts = [], N = 80;
        for (var i = 0; i <= N; i++) {
          var t = i / N;
          pts.push({ lat: start.lat + (finish.lat - start.lat) * t, lon: start.lon + (finish.lon - start.lon) * t, ele: 100 + 10 * Math.sin(t * Math.PI) });
        }
        var lenKm = G.totalLengthM(pts) / 1000;
        return {
          points: pts, lengthM: lenKm * 1000, lengthKm: lenKm, durationS: 2400,
          filteredAscent: 80, plainAscent: 80, _engine: 'osrm+valhalla', _fallback: true,
          stats: {
            pavedKm: lenKm * 0.7, unpavedKm: lenKm * 0.3, otherKm: 0,
            pavedRatio: 0.7, unpavedRatio: 0.3, otherRatio: 0,
            busyRatio: 0.05, mediumRatio: 0.15, quietRatio: 0.5, cyclewayRatio: 0.2, cycleNetRatio: 0.3,
            surfaces: { asphalt: lenKm * 0.7, gravel: lenKm * 0.3 }, highways: {},
            surfaceSegments: [{ fromKm: 0, toKm: +(lenKm * 0.7).toFixed(4), cat: 'paved' }, { fromKm: +(lenKm * 0.7).toFixed(4), toKm: +lenKm.toFixed(4), cat: 'unpaved' }],
            mtbScaleSegments: [], waySegments: Array.isArray(waySegments) ? waySegments : [], mtbScaleLookup: null
          }
        };
      }
      function makeLoopResult(ref, L, engine, waySegments) {
        var radiusKm = L / (2 * Math.PI);
        var pts = [], N = 240;
        for (var i = 0; i <= N; i++) {
          var ang = (i % N) / N * 2 * Math.PI;
          var lat = ref.lat + (radiusKm * Math.cos(ang)) / 111.32;
          var lon = ref.lon + (radiusKm * Math.sin(ang)) / (111.32 * Math.cos(ref.lat * Math.PI / 180));
          pts.push({ lat: lat, lon: lon, ele: 100 + 20 * Math.sin(ang * 2) });
        }
        var lenKm = G.totalLengthM(pts) / 1000;
        return {
          points: pts, lengthM: lenKm * 1000, lengthKm: lenKm, durationS: 3600,
          filteredAscent: 150, plainAscent: 150, _engine: engine, _fallback: engine === 'osrm+valhalla',
          stats: {
            pavedKm: lenKm * 0.85, unpavedKm: lenKm * 0.15, otherKm: 0,
            pavedRatio: 0.85, unpavedRatio: 0.15, otherRatio: 0,
            busyRatio: 0.05, mediumRatio: 0.15, quietRatio: 0.5, cyclewayRatio: 0.2, cycleNetRatio: 0.3,
            surfaces: { asphalt: lenKm * 0.85, gravel: lenKm * 0.15 }, highways: {},
            surfaceSegments: [{ fromKm: 0, toKm: +(lenKm * 0.85).toFixed(4), cat: 'paved' }, { fromKm: +(lenKm * 0.85).toFixed(4), toKm: +lenKm.toFixed(4), cat: 'unpaved' }],
            mtbScaleSegments: [],
            waySegments: Array.isArray(waySegments) ? waySegments : [],
            mtbScaleLookup: null
          }
        };
      }
      function makeStatsForLoop(lenKm, waySegments) {
        return {
          pavedKm: lenKm * 0.85, unpavedKm: lenKm * 0.15, otherKm: 0,
          pavedRatio: 0.85, unpavedRatio: 0.15, otherRatio: 0,
          busyRatio: 0.05, mediumRatio: 0.15, quietRatio: 0.5, cyclewayRatio: 0.2, cycleNetRatio: 0.3,
          surfaces: { asphalt: lenKm * 0.85, gravel: lenKm * 0.15 }, highways: {},
          surfaceSegments: [{ fromKm: 0, toKm: +(lenKm * 0.85).toFixed(4), cat: 'paved' }, { fromKm: +(lenKm * 0.85).toFixed(4), toKm: +lenKm.toFixed(4), cat: 'unpaved' }],
          mtbScaleSegments: [], waySegments: Array.isArray(waySegments) ? waySegments : [], mtbScaleLookup: null
        };
      }
      // v1.27.0 – anello con manico di ACCESSO (partenza/arrivo sulla stessa strada):
      // stelo di stemKm all'andata + anello di loopKm + stelo al ritorno.
      function makeStemLoopResult(ref, loopKm, stemKm, engine) {
        var cosLat = Math.cos(ref.lat * Math.PI / 180);
        var pts = [], stepM = 25;
        var nStem = Math.max(2, Math.round(stemKm * 1000 / stepM));
        for (var si = 0; si <= nStem; si++) {
          var ds = stemKm * si / nStem;
          pts.push({ lat: ref.lat, lon: ref.lon + ds / (111.32 * cosLat), ele: 100 });
        }
        var junc = pts[pts.length - 1];
        var radiusKm = loopKm / (2 * Math.PI);
        var N = 240;
        for (var i = 0; i <= N; i++) {
          var ang = Math.PI + (i / N) * 2 * Math.PI;
          var lat = junc.lat + (radiusKm * Math.sin(ang)) / 111.32;
          var lon = junc.lon + (radiusKm * (1 + Math.cos(ang))) / (111.32 * cosLat);
          pts.push({ lat: lat, lon: lon, ele: 100 });
        }
        for (var sb = nStem - 1; sb >= 0; sb--) {
          var db = stemKm * sb / nStem;
          pts.push({ lat: ref.lat, lon: ref.lon + db / (111.32 * cosLat), ele: 100 });
        }
        var lenKm = G.totalLengthM(pts) / 1000;
        return {
          points: pts, lengthM: lenKm * 1000, lengthKm: lenKm, durationS: 3600,
          filteredAscent: 150, plainAscent: 150, _engine: engine, _fallback: engine === 'osrm+valhalla',
          stats: makeStatsForLoop(lenKm, null)
        };
      }
      // v1.27.0 – anello con manico INTERNO (pollice): anello di loopKm + stelo di
      // spurKm all'andata e ritorno a metà percorso (rimovibile con il taglio manici).
      function makeInternalSpurLoopResult(ref, loopKm, spurKm, engine) {
        var cosLat = Math.cos(ref.lat * Math.PI / 180);
        var radiusKm = loopKm / (2 * Math.PI);
        var pts = [], N = 240;
        for (var i = 0; i <= N / 2; i++) {
          var ang = Math.PI + (i / N) * 2 * Math.PI;
          var lat = ref.lat + (radiusKm * Math.sin(ang)) / 111.32;
          var lon = ref.lon + (radiusKm * (1 + Math.cos(ang))) / (111.32 * cosLat);
          pts.push({ lat: lat, lon: lon, ele: 100 });
        }
        var junc = pts[pts.length - 1];
        var stepM = 25, nSpur = Math.max(2, Math.round(spurKm * 1000 / stepM));
        for (var so = 1; so <= nSpur; so++) {
          var d = spurKm * so / nSpur;
          pts.push({ lat: junc.lat, lon: junc.lon + d / (111.32 * cosLat), ele: 100 });
        }
        for (var sbi = nSpur - 1; sbi >= 0; sbi--) {
          var db = spurKm * sbi / nSpur;
          pts.push({ lat: junc.lat, lon: junc.lon + db / (111.32 * cosLat), ele: 100 });
        }
        for (var i2 = N / 2 + 1; i2 <= N; i2++) {
          var ang2 = Math.PI + (i2 / N) * 2 * Math.PI;
          var lat2 = ref.lat + (radiusKm * Math.sin(ang2)) / 111.32;
          var lon2 = ref.lon + (radiusKm * (1 + Math.cos(ang2))) / (111.32 * cosLat);
          pts.push({ lat: lat2, lon: lon2, ele: 100 });
        }
        var lenKm = G.totalLengthM(pts) / 1000;
        return {
          points: pts, lengthM: lenKm * 1000, lengthKm: lenKm, durationS: 3600,
          filteredAscent: 150, plainAscent: 150, _engine: engine, _fallback: engine === 'osrm+valhalla',
          stats: makeStatsForLoop(lenKm, null)
        };
      }
      try {
        C.planner.evaluateEarlyBatch = 1; C.planner.evaluateEarlyValid = 1; C.planner.evaluateEarlyScore = 0;
        C.planner.evaluateBatch = 1; C.planner.evaluateMinValid = 1; C.planner.brouterResumeDelaysMs = [1, 1];
        PR.OSRM.table = function (points) {
          var n = points.length, km = [], sec = [];
          for (var i = 0; i < n; i++) {
            km.push([]); sec.push([]);
            for (var j = 0; j < n; j++) {
              var d = i === j ? 0 : G.distanceM(points[i], points[j]) / 1000;
              km[i].push(d); sec[i].push(d * 240);
            }
          }
          return Promise.resolve({ km: km, sec: sec });
        };
        PR.Valhalla.height = function (points) { return Promise.resolve(points.map(function () { return 100; })); };
        PR.Valhalla.waySegments = function () { return Promise.resolve(null); };
        PR.Photon.reverse = function () { return Promise.resolve(null); };
        PR.Photon.reverseLocality = function () { return Promise.resolve(null); };
        var refT = { name: 'Test', lat: 45.3, lon: 11.4 };
        var inputT = { refText: 'Test', destText: '', zoneText: '', bikeType: 'gravel', distanceKm: 30, difficulty: 'medio', rideType: 'loop', cleanSpurs: true, _preResolved: { start: refT, zones: [], unresolved: [] } };
        var resetCallsG = [], routeCallsG = 0, fallbackCallsG = 0, labelsG = [];
        PR.BRouter.resetCooldown = function (opts) { resetCallsG.push(opts || null); };
        PR.BRouter.route = function () {
          routeCallsG++;
          if (routeCallsG === 1) { var e1 = new Error('down'); e1.serviceUnavailable = true; return Promise.reject(e1); }
          return Promise.resolve(makeLoopResult(refT, 30, 'brouter'));
        };
        PR.BRouter.fallback = function () { fallbackCallsG++; return Promise.resolve(makeLoopResult(refT, 30, 'osrm+valhalla')); };
        var resG1 = await PL.generate(inputT, function (p) { labelsG.push(p.label); });
        ok('v1.21.0 planner: errore servizio BRouter → ripresa con attesa e resetCooldown keepPace, risultato brouter senza fallback',
          resG1.route.engine === 'brouter' && resG1.route.brouterResumes === 1 && resG1.route.engineSwitched === false &&
          routeCallsG === 2 && fallbackCallsG === 0 && resetCallsG.length === 1 && resetCallsG[0] && resetCallsG[0].keepPace === true &&
          labelsG.some(function (l) { return l.indexOf('BRouter') >= 0 && l.indexOf('nuovo tentativo') >= 0; }) &&
          !(resG1.notices || []).some(function (n) { return n.type === 'engine-fallback'; }),
          'engine ' + resG1.route.engine + ' resumes ' + resG1.route.brouterResumes + ' calls ' + routeCallsG + ' fallback ' + fallbackCallsG + ' reset ' + JSON.stringify(resetCallsG));

        resetCallsG = []; routeCallsG = 0; fallbackCallsG = 0; labelsG = [];
        PR.BRouter.route = function () { routeCallsG++; var e2 = new Error('down'); e2.serviceUnavailable = true; return Promise.reject(e2); };
        PR.BRouter.fallback = function () { fallbackCallsG++; return Promise.resolve(makeLoopResult(refT, 30, 'osrm+valhalla')); };
        var resG2 = await PL.generate(inputT, function (p) { labelsG.push(p.label); });
        ok('v1.21.0 planner: errore persistente → 2 riprese (3 chiamate BRouter) poi fallback, engine osrm+valhalla e avviso',
          resG2.route.engine === 'osrm+valhalla' && resG2.route.engineSwitched === true && resG2.route.brouterResumes === 2 &&
          routeCallsG === 3 && fallbackCallsG === 1 && resetCallsG.length === 2 &&
          (resG2.notices || []).some(function (n) { return n.type === 'engine-fallback'; }),
          'engine ' + resG2.route.engine + ' resumes ' + resG2.route.brouterResumes + ' calls ' + routeCallsG + ' fallback ' + fallbackCallsG);

        resetCallsG = []; routeCallsG = 0; fallbackCallsG = 0;
        PR.BRouter.route = function () { routeCallsG++; var e3 = new Error('cooldown'); e3.serviceUnavailable = true; e3.cooldown = true; return Promise.reject(e3); };
        PR.BRouter.fallback = function () { fallbackCallsG++; return Promise.resolve(makeLoopResult(refT, 30, 'osrm+valhalla')); };
        var resG3 = await PL.generate(inputT, function () {});
        ok('v1.21.0 planner: cooldown già attivo → fallback immediato senza riprese né attese',
          resG3.route.engine === 'osrm+valhalla' && resG3.route.brouterResumes === 0 && routeCallsG === 1 && fallbackCallsG === 1 && resetCallsG.length === 0,
          'engine ' + resG3.route.engine + ' resumes ' + resG3.route.brouterResumes + ' calls ' + routeCallsG + ' fallback ' + fallbackCallsG);

        // ---------- v1.22.0 – planner: difficoltà MTB nel fallback (una lettura OSM sul percorso finale) ----------
        var osmPlannerCalls = [], osmPlannerIds = [];
        PR.OSM.mtbScale = function (ids) {
          osmPlannerCalls.push(ids.slice());
          ids.forEach(function (id) { if (osmPlannerIds.indexOf(String(id)) < 0) osmPlannerIds.push(String(id)); });
          return Promise.resolve({ '101': 'S3', '102': null });
        };
        C.planner.evaluateBatch = 3; C.planner.evaluateMinValid = 3;
        C.planner.evaluateEarlyBatch = 2; C.planner.evaluateEarlyValid = 1; C.planner.evaluateEarlyScore = 0;
        resetCallsG = []; routeCallsG = 0; fallbackCallsG = 0; labelsG = [];
        var fbWaySegs = [{ fromKm: 0, toKm: 15, wayId: '101' }, { fromKm: 15, toKm: 30, wayId: '102' }];
        var failFastMtb = function () { routeCallsG++; var e4 = new Error('down'); e4.serviceUnavailable = true; e4.cooldown = true; return Promise.reject(e4); };
        var fallbackMtb = function () { fallbackCallsG++; return Promise.resolve(makeLoopResult(refT, 30, 'osrm+valhalla', fbWaySegs)); };
        PR.BRouter.route = failFastMtb;
        PR.BRouter.fallback = fallbackMtb;
        var inputMtb = { refText: 'Test', destText: '', zoneText: '', bikeType: 'mtb', distanceKm: 30, difficulty: 'medio', rideType: 'loop', cleanSpurs: true, _preResolved: { start: refT, zones: [], unresolved: [] } };
        var resMtbFb = await PL.generate(inputMtb, function (p) { labelsG.push(p.label); });
        var tsMtbFb = resMtbFb.route.techScale;
        ok('v1.22.0 planner: fallback MTB – 2 candidati valutati ma una sola lettura OSM sul percorso finale, techScale S3/ND e sorgente way OSM',
          resMtbFb.route.engine === 'osrm+valhalla' && fallbackCallsG === 2 && osmPlannerCalls.length === 1 &&
          osmPlannerIds.sort().join(',') === '101,102' && osmPlannerCalls[0].length === 2 &&
          tsMtbFb && tsMtbFb.available === true && tsMtbFb.engine === 'osrm+valhalla' && tsMtbFb.source === 'osm-way-tags' &&
          Math.abs(tsMtbFb.kmByGrade.S3 - resMtbFb.route.km / 2) < 1e-3 && Math.abs(tsMtbFb.kmByGrade.ND - resMtbFb.route.km / 2) < 1e-3 && tsMtbFb.segments.length === 2 &&
          labelsG.some(function (l) { return l.indexOf('OpenStreetMap') >= 0; }),
          'fallback ' + fallbackCallsG + ', osm ' + JSON.stringify(osmPlannerCalls) + ', tech ' + JSON.stringify(tsMtbFb && tsMtbFb.kmByGrade) + ', labels ' + labelsG.join(' | '));

        osmPlannerCalls = []; fallbackCallsG = 0; routeCallsG = 0;
        C.planner.evaluateBatch = 1; C.planner.evaluateMinValid = 1;
        C.planner.evaluateEarlyBatch = 1; C.planner.evaluateEarlyValid = 1; C.planner.evaluateEarlyScore = 0;
        PR.BRouter.fallback = function () { fallbackCallsG++; return Promise.resolve(makeLoopResult(refT, 30, 'osrm+valhalla', [])); };
        var resGravelFb = await PL.generate(inputT, function () {});
        var tsGravelFb = resGravelFb.route.techScale;
        ok('v1.22.0/v1.26.0 planner: fallback con bici non MTB (gravel) e nessuna way OSM – nessuna chiamata OSM, techScale non null: fascia grigia piena S.N/D (osm-unavailable)',
          resGravelFb.route.engine === 'osrm+valhalla' && fallbackCallsG === 1 && osmPlannerCalls.length === 0 &&
          tsGravelFb && tsGravelFb.available === false && tsGravelFb.reason === 'osm-unavailable' &&
          tsGravelFb.segments.length === 1 && tsGravelFb.segments[0].grade === null &&
          Math.abs(tsGravelFb.kmByGrade.ND - resGravelFb.route.km) < 1e-3,
          'engine ' + resGravelFb.route.engine + ', osm ' + osmPlannerCalls.length + ', tech ' + JSON.stringify(tsGravelFb && { reason: tsGravelFb.reason, segs: tsGravelFb.segments }));

        osmPlannerCalls = []; fallbackCallsG = 0; routeCallsG = 0;
        PR.OSM.mtbScale = function (ids) { osmPlannerCalls.push(ids.slice()); return Promise.reject(new Error('OSM down')); };
        PR.BRouter.fallback = fallbackMtb;
        var resMtbFail = await PL.generate(inputMtb, function () {});
        var tsFail = resMtbFail.route.techScale;
        ok('v1.22.0/v1.26.0 planner: fallback MTB con OSM non disponibile – percorso creato, techScale osm-unavailable, ND = totale, un segmento grigio pieno',
          resMtbFail.route.engine === 'osrm+valhalla' && fallbackCallsG === 1 && osmPlannerCalls.length === 1 && tsFail &&
          tsFail.available === false && tsFail.reason === 'osm-unavailable' && tsFail.segments.length === 1 && tsFail.segments[0].grade === null &&
          Math.abs(tsFail.kmByGrade.ND - resMtbFail.route.km) < 1e-3,
          'osm ' + osmPlannerCalls.length + ', tech ' + JSON.stringify(tsFail && { reason: tsFail.reason, ND: tsFail.kmByGrade.ND, km: resMtbFail.route.km }));

        osmPlannerCalls = []; fallbackCallsG = 0; routeCallsG = 0;
        PR.OSM.mtbScale = function (ids) { osmPlannerCalls.push(ids.slice()); return Promise.resolve({}); };
        PR.BRouter.fallback = function () { fallbackCallsG++; return Promise.resolve(makeLoopResult(refT, 30, 'osrm+valhalla', [])); };
        var resMtbNoWays = await PL.generate(inputMtb, function () {});
        ok('v1.22.0 planner: fallback MTB senza way_id – nessuna chiamata OSM, techScale osm-unavailable',
          resMtbNoWays.route.engine === 'osrm+valhalla' && fallbackCallsG === 1 && osmPlannerCalls.length === 0 &&
          resMtbNoWays.route.techScale && resMtbNoWays.route.techScale.available === false && resMtbNoWays.route.techScale.reason === 'osm-unavailable',
          'osm ' + osmPlannerCalls.length + ', tech ' + JSON.stringify(resMtbNoWays.route.techScale && resMtbNoWays.route.techScale.reason));

        // Solo andata: stesso arricchimento OSM dopo la scelta del percorso (qui il diretto A→B)
        osmPlannerCalls = []; fallbackCallsG = 0; routeCallsG = 0;
        PR.OSM.mtbScale = function (ids) { osmPlannerCalls.push(ids.slice()); return Promise.resolve({ '201': 'S1', '202': 'S4' }); };
        C.planner.pointEvaluateEarlyBatch = 1; C.planner.pointEvaluateEarlyValid = 1; C.planner.pointEvaluateEarlyScore = 0;
        var destT = { name: 'Arrivo', lat: 45.4, lon: 11.5 };
        PR.BRouter.fallback = function () {
          fallbackCallsG++;
          return Promise.resolve(makePointResult(refT, destT, [{ fromKm: 0, toKm: 6.8, wayId: '201' }, { fromKm: 6.8, toKm: 13.6, wayId: '202' }]));
        };
        var inputPt = {
          refText: 'Test', destText: 'Arrivo', zoneText: '', bikeType: 'mtb', distanceKm: 15, difficulty: 'facile', rideType: 'point', cleanSpurs: true,
          _preResolved: { start: refT, dest: destT, zones: [], unresolved: [] }
        };
        var resPt = await PL.generate(inputPt, function () {});
        var tsPt = resPt.route.techScale;
        ok('v1.22.0 planner: Solo andata fallback MTB – lettura OSM anche sul percorso diretto, techScale S1/S4, sorgente way OSM',
          resPt.route.engine === 'osrm+valhalla' && fallbackCallsG === 1 && osmPlannerCalls.length === 1 &&
          osmPlannerCalls[0].slice().sort().join(',') === '201,202' &&
          tsPt && tsPt.available === true && tsPt.engine === 'osrm+valhalla' && tsPt.source === 'osm-way-tags' &&
          tsPt.kmByGrade.S1 > 0 && tsPt.kmByGrade.S4 > 0 &&
          Math.abs(tsPt.kmByGrade.S1 + tsPt.kmByGrade.S4 - tsPt.classifiedKm) < 1e-6 && Math.abs(tsPt.classifiedKm - resPt.route.km) < 1e-3,
          'fallback ' + fallbackCallsG + ', osm ' + JSON.stringify(osmPlannerCalls) + ', km ' + resPt.route.km + ', tech ' + JSON.stringify(tsPt && tsPt.kmByGrade));

        // ---------- v1.25.0 – planner: limite S, scarto candidati, errore con suggerimento, non verificabile ----------
        C.planner.evaluateMax = 2; C.planner.retraceStrictExtraMax = 0; C.planner.retraceExtraMax = 0; C.planner.retraceRecoveryMax = 0;
        C.planner.evaluateBatch = 1; C.planner.evaluateMinValid = 1;
        C.planner.evaluateEarlyBatch = 1; C.planner.evaluateEarlyValid = 1; C.planner.evaluateEarlyScore = 0;
        var osmScaleCalls = [], fbScaleCalls = 0;
        var failScale = function () { var eS = new Error('down'); eS.serviceUnavailable = true; eS.cooldown = true; return Promise.reject(eS); };
        PR.BRouter.route = failScale;
        PR.OSM.mtbScale = function (ids) {
          osmScaleCalls.push(ids.slice());
          var out = {};
          ids.forEach(function (id) { out[String(id)] = String(id) === '201' ? 'S2' : 'S1'; });
          return Promise.resolve(out);
        };
        PR.BRouter.fallback = function () {
          fbScaleCalls++;
          var segs = fbScaleCalls === 1 ? [{ fromKm: 0, toKm: 30, wayId: '201' }] : [{ fromKm: 0, toKm: 30, wayId: '202' }];
          return Promise.resolve(makeLoopResult(refT, 30, 'osrm+valhalla', segs));
        };
        var resScaleOk = await PL.generate(inputT, function () {});
        ok('v1.25.0 planner: Gravel – primo candidato con S2 scartato, secondo con S1 accettato; scala verificata e candidato tracciato',
          resScaleOk.route.engine === 'osrm+valhalla' && fbScaleCalls === 2 && osmScaleCalls.length === 2 &&
          resScaleOk.route.scaleLimit && resScaleOk.route.scaleLimit.allowed.join(',') === 'S0,S1' && resScaleOk.route.scaleLimit.verified === true && resScaleOk.route.scaleLimit.status === 'ok' &&
          resScaleOk.route.candidates.details.some(function (d) { return d.scaleRejected === true && d.scaleViolation && d.scaleViolation.maxGrade === 'S2'; }) &&
          !(resScaleOk.notices || []).some(function (n) { return n.type === 'scale-limit-unverified'; }),
          'fb ' + fbScaleCalls + ', osm ' + osmScaleCalls.length + ', limit ' + JSON.stringify(resScaleOk.route.scaleLimit));

        osmScaleCalls = []; fbScaleCalls = 0;
        PR.OSM.mtbScale = function (ids) {
          osmScaleCalls.push(ids.slice());
          var out = {};
          ids.forEach(function (id) { out[String(id)] = String(id) === '201' ? 'S2' : 'S3'; });
          return Promise.resolve(out);
        };
        PR.BRouter.fallback = function () {
          fbScaleCalls++;
          return Promise.resolve(makeLoopResult(refT, 30, 'osrm+valhalla', [{ fromKm: 0, toKm: 30, wayId: fbScaleCalls === 1 ? '201' : '202' }]));
        };
        var scaleErr = null;
        try { await PL.generate(inputT, function () {}); } catch (eScale) { scaleErr = eScale; }
        ok('v1.25.0 planner: nessun candidato entro il limite – errore con scaleLimit (allowed S0–S1, observed S2,S3, suggested S2) e 2 candidati verificati',
          !!scaleErr && !!scaleErr.scaleLimit && scaleErr.scaleLimit.allowed.join(',') === 'S0,S1' &&
          scaleErr.scaleLimit.observed.join(',') === 'S2,S3' && scaleErr.scaleLimit.suggested === 'S2' &&
          fbScaleCalls === 2 && osmScaleCalls.length === 2 && /S0–S1/.test(scaleErr.userMessage) && /S2/.test(scaleErr.userMessage),
          'fb ' + fbScaleCalls + ', osm ' + osmScaleCalls.length + ', err ' + JSON.stringify(scaleErr && scaleErr.scaleLimit));

        osmScaleCalls = []; fbScaleCalls = 0;
        PR.OSM.mtbScale = function (ids) { osmScaleCalls.push(ids.slice()); return Promise.resolve({ '201': 'S2' }); };
        PR.BRouter.fallback = function () { fbScaleCalls++; return Promise.resolve(makeLoopResult(refT, 30, 'osrm+valhalla', [{ fromKm: 0, toKm: 30, wayId: '201' }])); };
        var inputScaleCustom = { refText: 'Test', destText: '', zoneText: '', bikeType: 'gravel', distanceKm: 30, difficulty: 'medio', rideType: 'loop', cleanSpurs: true, techScaleAllowed: ['S0', 'S1', 'S2'], _preResolved: { start: refT, zones: [], unresolved: [] } };
        var resScaleCustom = await PL.generate(inputScaleCustom, function () {});
        ok('v1.25.0 planner: limite personalizzato S0–S2 – candidato con S2 accettato, scala verificata, nessun avviso non verificabile',
          resScaleCustom.route.scaleLimit && resScaleCustom.route.scaleLimit.allowed.join(',') === 'S0,S1,S2' && resScaleCustom.route.scaleLimit.verified === true &&
          resScaleCustom.route.scaleLimit.status === 'ok' && fbScaleCalls === 1 && osmScaleCalls.length === 1 &&
          !(resScaleCustom.notices || []).some(function (n) { return n.type === 'scale-limit-unverified'; }),
          'fb ' + fbScaleCalls + ', osm ' + osmScaleCalls.length + ', limit ' + JSON.stringify(resScaleCustom.route.scaleLimit));

        osmScaleCalls = []; fbScaleCalls = 0;
        PR.BRouter.fallback = function () { fbScaleCalls++; return Promise.resolve(makeLoopResult(refT, 30, 'osrm+valhalla', [])); };
        var resScaleUnv = await PL.generate(inputT, function () {});
        ok('v1.25.0 planner: way assenti/Valhalla-OSM non disponibili – percorso accettato con scaleLimit.verified false e avviso scale-limit-unverified',
          resScaleUnv.route.scaleLimit && resScaleUnv.route.scaleLimit.verified === false && resScaleUnv.route.scaleLimit.status === 'unverified' &&
          osmScaleCalls.length === 0 && (resScaleUnv.notices || []).some(function (n) { return n.type === 'scale-limit-unverified' && n.allowed.join(',') === 'S0,S1'; }),
          'fb ' + fbScaleCalls + ', osm ' + osmScaleCalls.length + ', notices ' + (resScaleUnv.notices || []).map(function (n) { return n.type; }).join(','));

        osmScaleCalls = []; fbScaleCalls = 0;
        PR.OSM.mtbScale = function (ids) { osmScaleCalls.push(ids.slice()); return Promise.resolve({}); };
        PR.BRouter.fallback = function () { fbScaleCalls++; return Promise.resolve(makeLoopResult(refT, 30, 'osrm+valhalla', [{ fromKm: 0, toKm: 30, wayId: '201' }])); };
        var inputScaleAll = Object.assign({}, inputT, { techScaleAllowed: C.ALL_SCALES.slice() });
        var resScaleAll = await PL.generate(inputScaleAll, function () {});
        var tsScaleAll = resScaleAll.route.techScale;
        ok('v1.25.0/v1.26.0 planner: tutti i livelli S0–S6 ammessi – limite not-needed senza verifica; una sola lettura OSM per la fascia S (S.N/D, unclassified)',
          resScaleAll.route.scaleLimit && resScaleAll.route.scaleLimit.status === 'not-needed' && resScaleAll.route.scaleLimit.verified === true &&
          fbScaleCalls === 1 && osmScaleCalls.length === 1 &&
          tsScaleAll && tsScaleAll.available === false && tsScaleAll.reason === 'unclassified' && tsScaleAll.segments.length === 1 &&
          tsScaleAll.allowedScales.join(',') === 'S0,S1,S2,S3,S4,S5,S6',
          'fb ' + fbScaleCalls + ', osm ' + osmScaleCalls.length + ', limit ' + JSON.stringify(resScaleAll.route.scaleLimit) + ', tech ' + JSON.stringify(tsScaleAll && { reason: tsScaleAll.reason, allow: tsScaleAll.allowedScales }));

        // ---------- v1.26.0 – scala S sempre visibile: dati S anche per bici non MTB e motivi S.N/D ----------
        osmScaleCalls = []; fbScaleCalls = 0;
        PR.OSM.mtbScale = function (ids) { osmScaleCalls.push(ids.slice()); return Promise.resolve({ '301': 'S1' }); };
        PR.BRouter.fallback = function () { fbScaleCalls++; return Promise.resolve(makeLoopResult(refT, 30, 'osrm+valhalla', [{ fromKm: 0, toKm: 30, wayId: '301' }])); };
        var resScaleGravelBand = await PL.generate(inputT, function () {});
        var tsGravelBand = resScaleGravelBand.route.techScale;
        ok('v1.26.0 planner: gravel nel fallback con way S1 – un solo caricamento OSM (condiviso col limite), techScale available true con fascia S1 e km = percorso',
          resScaleGravelBand.route.engine === 'osrm+valhalla' && osmScaleCalls.length === 1 && tsGravelBand &&
          tsGravelBand.available === true && tsGravelBand.reason === null && tsGravelBand.engine === 'osrm+valhalla' && tsGravelBand.source === 'osm-way-tags' &&
          tsGravelBand.allowedScales.join(',') === 'S0,S1' && Math.abs(tsGravelBand.kmByGrade.S1 - resScaleGravelBand.route.km) < 1e-3 &&
          resScaleGravelBand.route.scaleLimit.status === 'ok' && resScaleGravelBand.route.scaleLimit.verified === true,
          'osm ' + osmScaleCalls.length + ', tech ' + JSON.stringify(tsGravelBand && { avail: tsGravelBand.available, reason: tsGravelBand.reason, km: tsGravelBand.kmByGrade }));

        osmScaleCalls = []; fbScaleCalls = 0;
        PR.OSM.mtbScale = function (ids) { osmScaleCalls.push(ids.slice()); return Promise.resolve({}); };
        PR.BRouter.fallback = function () { fbScaleCalls++; return Promise.resolve(makeLoopResult(refT, 30, 'osrm+valhalla', [{ fromKm: 0, toKm: 30, wayId: '401' }])); };
        var inputRoadFb = { refText: 'Test', destText: '', zoneText: '', bikeType: 'road', distanceKm: 30, difficulty: 'medio', rideType: 'loop', cleanSpurs: true, _preResolved: { start: refT, zones: [], unresolved: [] } };
        var resRoadFb = await PL.generate(inputRoadFb, function () {});
        var tsRoadFb = resRoadFb.route.techScale;
        ok('v1.26.0 planner: bici da strada senza tratti classificati – una lettura OSM, techScale fascia grigia piena S.N/D (not-allowed), stato limite ok',
          resRoadFb.route.engine === 'osrm+valhalla' && osmScaleCalls.length === 1 && tsRoadFb &&
          tsRoadFb.available === false && tsRoadFb.reason === 'not-allowed' && tsRoadFb.allowedScales.length === 0 &&
          tsRoadFb.segments.length === 1 && tsRoadFb.segments[0].grade === null &&
          Math.abs(tsRoadFb.kmByGrade.ND - resRoadFb.route.km) < 1e-3 &&
          resRoadFb.route.scaleLimit.status === 'ok' && resRoadFb.route.scaleLimit.verified === true,
          'osm ' + osmScaleCalls.length + ', tech ' + JSON.stringify(tsRoadFb && { reason: tsRoadFb.reason, allow: tsRoadFb.allowedScales, segs: tsRoadFb.segments }));

        // BRouter non MTB: dati S dal percorso finale via Valhalla waySegments + OSM (cache condivisa col limite)
        var wsBandCalls = 0;
        PR.BRouter.route = function () { return Promise.resolve(makeLoopResult(refT, 30, 'brouter')); };
        PR.Valhalla.waySegments = function () { wsBandCalls++; return Promise.resolve([{ fromKm: 0, toKm: 30, wayId: '501' }]); };
        PR.OSM.mtbScale = function (ids) { osmScaleCalls.push(ids.slice()); return Promise.resolve({ '501': 'S1' }); };
        osmScaleCalls = [];
        var resScaleBrouter = await PL.generate(inputT, function () {});
        var tsBrouterBand = resScaleBrouter.route.techScale;
        ok('v1.26.0 planner: gravel BRouter con way S1 – Valhalla waySegments e OSM usati sia per il limite sia per la fascia (una sola volta), techScale available true',
          resScaleBrouter.route.engine === 'brouter' && wsBandCalls === 1 && osmScaleCalls.length === 1 && tsBrouterBand &&
          tsBrouterBand.available === true && tsBrouterBand.engine === 'brouter' && tsBrouterBand.source === 'osm-way-tags' &&
          Math.abs(tsBrouterBand.kmByGrade.S1 - resScaleBrouter.route.km) < 1e-3 &&
          resScaleBrouter.route.scaleLimit.status === 'ok' && resScaleBrouter.route.scaleLimit.verified === true,
          'ws ' + wsBandCalls + ', osm ' + osmScaleCalls.length + ', tech ' + JSON.stringify(tsBrouterBand && { avail: tsBrouterBand.available, km: tsBrouterBand.kmByGrade }));
        PR.Valhalla.waySegments = function () { return Promise.resolve(null); };

        // ---------- v1.27.0/v1.28.0 - Pulizia manici prioritaria sulla distanza (50-150%, taglio multi-passata, errore no-clean-loop) ----------
        C.planner.evaluateMax = 2; C.planner.evaluateBatch = 1; C.planner.evaluateMinValid = 1;
        C.planner.evaluateEarlyBatch = 1; C.planner.evaluateEarlyValid = 1; C.planner.evaluateEarlyScore = 0;
        C.planner.retraceStrictExtraMax = 0; C.planner.retraceExtraMax = 0; C.planner.retraceRecoveryMax = 0; C.planner.cleanRescueMax = 0;
        var inputCleanPrio = Object.assign({}, inputT, { distanceKm: 90, cleanSpurs: true, techScaleAllowed: C.ALL_SCALES.slice(), _preResolved: { start: refT, zones: [], unresolved: [] } });
        var cleanPrioCalls = 0;
        PR.BRouter.route = function () {
          cleanPrioCalls++;
          if (cleanPrioCalls === 1) return Promise.resolve(makeStemLoopResult(refT, 80, 5, 'brouter'));
          return Promise.resolve(makeLoopResult(refT, 65, 'brouter'));
        };
        var resCleanPrio = await PL.generate(inputCleanPrio, function () {});
        var rCP = resCleanPrio.route, nCP = resCleanPrio.notices || [];
        ok('v1.27.0 planner: Pulizia manici attiva – anello pulito di 65 km fuori dal ±15% preferito al 90 km con manico; cleanPriority, avviso distanza, nessun out-and-back',
          cleanPrioCalls === 2 && Math.abs(rCP.km - 65) < 0.1 && rCP.cleanPriority && rCP.cleanPriority.applied === true &&
          Math.abs(rCP.cleanPriority.actualKm - 65) < 0.1 && rCP.cleanPriority.pct < -25 &&
          nCP.some(function (n) { return n.type === 'clean-distance-priority'; }) &&
          !nCP.some(function (n) { return n.type === 'out-and-back'; }) &&
          !nCP.some(function (n) { return n.type === 'distance-extended'; }) &&
          rCP.candidates.details.some(function (d) { return d.relaxed === true && d.clean === true; }),
          'calls ' + cleanPrioCalls + ', km ' + rCP.km + ', cleanPriority ' + JSON.stringify(rCP.cleanPriority) + ', notices ' + nCP.map(function (n) { return n.type; }).join(','));

        cleanPrioCalls = 0;
        PR.BRouter.route = function () {
          cleanPrioCalls++;
          if (cleanPrioCalls === 1) return Promise.resolve(makeStemLoopResult(refT, 80, 5, 'brouter'));
          return Promise.resolve(makeLoopResult(refT, 65, 'brouter'));
        };
        var inputCleanOff = Object.assign({}, inputCleanPrio, { cleanSpurs: false });
        var resCleanOff = await PL.generate(inputCleanOff, function () {});
        var rCO = resCleanOff.route, nCO = resCleanOff.notices || [];
        ok('v1.27.0 planner: Pulizia manici disattivata – resta la priorità alla distanza: scelto il 90 km con manico (out-and-back, clean:false), nessun clean-distance-priority, cleanPriority null',
          cleanPrioCalls === 2 && Math.abs(rCO.km - 90) < 0.5 && rCO.cleanPriority == null &&
          !nCO.some(function (n) { return n.type === 'clean-distance-priority'; }) &&
          nCO.some(function (n) { return n.type === 'out-and-back' && n.clean === false; }),
          'calls ' + cleanPrioCalls + ', km ' + rCO.km + ', notices ' + nCO.map(function (n) { return n.type + (n.clean === undefined ? '' : ':' + n.clean); }).join(','));

        // soccorso pulito: dopo 2 candidati con manico, il 3° (coppia di appoggi) è pulito a 65 km
        C.planner.cleanRescueMax = 3;
        var rescueCalls = 0, rescueLabels = [];
        PR.BRouter.route = function () {
          rescueCalls++;
          if (rescueCalls <= 2) return Promise.resolve(makeStemLoopResult(refT, 80, 5, 'brouter'));
          return Promise.resolve(makeLoopResult(refT, 65, 'brouter'));
        };
        var resRescue = await PL.generate(inputCleanPrio, function (p) { rescueLabels.push(p.label); });
        var rRS = resRescue.route, nRS = resRescue.notices || [];
        ok('v1.27.0 planner: soccorso pulito – 3° candidato (cleanRescue) pulito a 65 km fuori dal ±15%: scelto con cleanPriority, dettagli cleanRescue+relaxed, avviso clean-distance-priority, progresso dedicato',
          rescueCalls === 3 && Math.abs(rRS.km - 65) < 0.1 && rRS.cleanPriority && rRS.cleanPriority.applied === true &&
          nRS.some(function (n) { return n.type === 'clean-distance-priority'; }) &&
          !nRS.some(function (n) { return n.type === 'out-and-back'; }) &&
          rRS.candidates.details.some(function (d) { return d.cleanRescue === true && d.relaxed === true && d.clean === true; }) &&
          rescueLabels.some(function (l) { return l.indexOf('senza andate e ritorno') >= 0; }),
          'calls ' + rescueCalls + ', km ' + rRS.km + ', details ' + JSON.stringify(rRS.candidates.details.map(function (d) { return { km: d.km, clean: d.clean, relaxed: d.relaxed, cr: d.cleanRescue }; })) + ', labels ' + rescueLabels.join(' | '));

        // taglio manico interno: 70 km di anello + 10 km di stelo interno (totale ~90) → tagliato a ~70 km pulito, fuori dal ±15%
        C.planner.cleanRescueMax = 0;
        var trimCalls = 0;
        PR.BRouter.route = function () { trimCalls++; return Promise.resolve(makeInternalSpurLoopResult(refT, 70, 10, 'brouter')); };
        var resTrimCP = await PL.generate(inputCleanPrio, function () {});
        var rTC = resTrimCP.route, nTC = resTrimCP.notices || [];
        ok('v1.27.0 planner: taglio manico interno fuori dal ±15% – da ~90 km con stelo interno a ~70 km pulito (fascia 60–125%), cleanPriority, cleanup.spurTrim, avviso clean-distance-priority',
          trimCalls === 2 && Math.abs(rTC.km - 70) < 1.2 && rTC.cleanup && rTC.cleanup.spurTrim === true &&
          rTC.cleanPriority && rTC.cleanPriority.applied === true && rTC.cleanPriority.pct < -20 &&
          nTC.some(function (n) { return n.type === 'clean-distance-priority'; }) &&
          !nTC.some(function (n) { return n.type === 'out-and-back'; }) &&
          rTC.validations && rTC.validations.distanceWithinTolerance === false,
          'calls ' + trimCalls + ', km ' + rTC.km + ', cleanup ' + JSON.stringify(rTC.cleanup) + ', cleanPriority ' + JSON.stringify(rTC.cleanPriority) + ', notices ' + nTC.map(function (n) { return n.type; }).join(','));

        // v1.28.0 – taglio manico interno con anello risultante al ~52% della distanza (fascia 50–150%)
        C.planner.cleanRescueMax = 0;
        var trim52Calls = 0;
        PR.BRouter.route = function () { trim52Calls++; return Promise.resolve(makeInternalSpurLoopResult(refT, 48, 17, 'brouter')); };
        var resTrim52 = await PL.generate(inputCleanPrio, function () {});
        var rT52 = resTrim52.route, nT52 = resTrim52.notices || [];
        ok('v1.28.0 planner: taglio manico interno fino al ~53% della distanza (fascia 50–150%) – da ~82 km con stelo interno a ~48 km pulito, cleanPriority e avviso clean-distance-priority',
          trim52Calls === 2 && Math.abs(rT52.km - 48) < 1.2 && rT52.cleanup && rT52.cleanup.spurTrim === true &&
          rT52.cleanPriority && rT52.cleanPriority.applied === true &&
          nT52.some(function (n) { return n.type === 'clean-distance-priority'; }) &&
          !nT52.some(function (n) { return n.type === 'out-and-back'; }),
          'calls ' + trim52Calls + ', km ' + rT52.km + ', cleanPriority ' + JSON.stringify(rT52.cleanPriority) + ', notices ' + nT52.map(function (n) { return n.type; }).join(','));

        // v1.28.0 – nessun anello pulito nemmeno col soccorso: con Pulizia attiva errore no-clean-loop, nessun percorso con manici
        C.planner.cleanRescueMax = 2;
        var noCleanCalls = 0;
        PR.BRouter.route = function () { noCleanCalls++; return Promise.resolve(makeStemLoopResult(refT, 80, 5, 'brouter')); };
        var noCleanErr = null, resNoClean = null;
        try { resNoClean = await PL.generate(inputCleanPrio, function () {}); } catch (eNC) { noCleanErr = eNC; }
        ok('v1.28.0 planner: nessun anello pulito nemmeno col soccorso – con Pulizia attiva errore no-clean-loop (nessun percorso con manici), richiesta/min/max e km ripercorsi',
          noCleanCalls === 4 && resNoClean === null && !!noCleanErr && noCleanErr.code === 'no-clean-loop' && !!noCleanErr.noCleanLoop &&
          noCleanErr.noCleanLoop.requestedKm === 90 && noCleanErr.noCleanLoop.minKm === 45 && noCleanErr.noCleanLoop.maxKm === 135 &&
          noCleanErr.noCleanLoop.retracedKm > 4.5 && noCleanErr.noCleanLoop.kind === 'stem' &&
          noCleanErr.userMessage.indexOf('45') >= 0 && noCleanErr.userMessage.indexOf('135') >= 0,
          'calls ' + noCleanCalls + ', err ' + (noCleanErr ? JSON.stringify({ code: noCleanErr.code, info: noCleanErr.noCleanLoop }) : 'none') + ', res ' + (resNoClean ? resNoClean.route.km : 'null'));

        // ---------- v1.29.0 - ricerca su richiesta di una distanza compatibile con S ----------
        C.planner.evaluateMax = 1; C.planner.retraceStrictExtraMax = 0; C.planner.cleanRescueMax = 0;
        C.planner.evaluateBatch = 1; C.planner.evaluateMinValid = 1; C.planner.evaluateEarlyBatch = 1; C.planner.evaluateEarlyValid = 1; C.planner.evaluateEarlyScore = 0;
        var fcCalls = 0, fcProgress = [];
        PR.BRouter.route = function () { fcCalls++; return Promise.resolve(makeLoopResult(refT, fcCalls === 1 ? 75 : 110, 'brouter')); };
        PR.Valhalla.waySegments = function () { return Promise.resolve([{ fromKm: 0, toKm: 30, wayId: fcCalls === 1 ? '601' : '602' }]); };
        PR.OSM.mtbScale = function (ids) { var out = {}; ids.forEach(function (id) { out[String(id)] = String(id) === '601' ? 'S2' : 'S0'; }); return Promise.resolve(out); };
        var inputCompat = Object.assign({}, inputT, { distanceKm: 91, techScaleAllowed: ['S0'], cleanSpurs: true, _preResolved: { start: refT, zones: [], unresolved: [] } });
        var compatRes = await PL.findCompatibleDistance(inputCompat, { onProgress: function (p) { fcProgress.push(p); } });
        ok('v1.29.0 findCompatibleDistance: prova ~75 km (S2 non ammesso) e poi ~110 km (S0 compatibile) con ricerca rapida – trovato 110 km, senza waypoint, scala verificata',
          compatRes && compatRes.found === true && compatRes.tried.join(',') === '75,110' && compatRes.distanceKm === 110 &&
          Math.abs(compatRes.actualKm - 110) < 0.2 && compatRes.result && compatRes.result.route.waypoints.length === 0 &&
          compatRes.result.route.scaleLimit.status === 'ok' && compatRes.result.route.scaleLimit.verified === true &&
          fcCalls === 2 && fcProgress.some(function (p) { return p.distanceKm === 75; }) && fcProgress.some(function (p) { return p.distanceKm === 110; }),
          'found ' + (compatRes && compatRes.found) + ', tried ' + (compatRes && compatRes.tried) + ', d ' + (compatRes && compatRes.distanceKm) + ', actual ' + (compatRes && compatRes.actualKm) + ', calls ' + fcCalls + ', wp ' + (compatRes && compatRes.result && compatRes.result.route.waypoints.length));
        // nessuna distanza compatibile: sempre S2 → found false, tentativi 75 e 110
        fcCalls = 0; fcProgress = [];
        PR.BRouter.route = function () { fcCalls++; return Promise.resolve(makeLoopResult(refT, fcCalls === 1 ? 75 : 110, 'brouter')); };
        PR.Valhalla.waySegments = function () { return Promise.resolve([{ fromKm: 0, toKm: 30, wayId: '601' }]); };
        PR.OSM.mtbScale = function (ids) { var out = {}; ids.forEach(function (id) { out[String(id)] = 'S2'; }); return Promise.resolve(out); };
        var compatNone = await PL.findCompatibleDistance(inputCompat, {});
        ok('v1.29.0 findCompatibleDistance: nessuna distanza compatibile con S0 - found false, tentativi 75 e 110, ultimo errore limite S',
          compatNone && compatNone.found === false && compatNone.tried.join(',') === '75,110' && fcCalls === 2 && !!compatNone.lastError && /S0/.test(compatNone.lastError),
          'none ' + JSON.stringify({ found: compatNone && compatNone.found, tried: compatNone && compatNone.tried, calls: fcCalls, err: compatNone && compatNone.lastError }));

        // ---------- v1.32.0 - protezione contro il ciclo infinito, tetto dopo reiezione S, budget di tempo e annullamento ----------
        ok('v1.32.0: config planner - scaleRejectExtraMax 6, budget ricerca 120000/240000 ms, ricerca rapida 45000 ms',
          C.planner.scaleRejectExtraMax === 6 && C.planner.searchBudgetMs === 120000 && C.planner.searchBudgetMaxMs === 240000 && C.planner.quickSearchBudgetMs === 45000,
          JSON.stringify({ extra: C.planner.scaleRejectExtraMax, budget: C.planner.searchBudgetMs, max: C.planner.searchBudgetMaxMs, quick: C.planner.quickSearchBudgetMs }));

        // Regressione: un anello pulito viene scartato dal limite S, poi restano solo anelli con manico.
        // Prima della v1.32.0 si entrava in un ciclo sincrono infinito a evalCount = base + recovery.
        C.planner.evaluateMax = 2; C.planner.retraceStrictExtraMax = 0; C.planner.retraceExtraMax = 0; C.planner.retraceRecoveryMax = 2; C.planner.cleanRescueMax = 5;
        C.planner.evaluateBatch = 1; C.planner.evaluateMinValid = 1; C.planner.evaluateEarlyBatch = 1; C.planner.evaluateEarlyValid = 1; C.planner.evaluateEarlyScore = 0;
        C.planner.scaleRejectExtraMax = 6; C.planner.searchBudgetMs = 120000; C.planner.searchBudgetMaxMs = 240000;
        var dlCalls = 0;
        PR.BRouter.route = function () { dlCalls++; return Promise.resolve(dlCalls === 1 ? makeLoopResult(refT, 30, 'brouter') : makeStemLoopResult(refT, 28, 3, 'brouter')); };
        PR.Valhalla.waySegments = function () { return Promise.resolve([{ fromKm: 0, toKm: 30, wayId: '701' }]); };
        PR.OSM.mtbScale = function () { return Promise.resolve({ '701': 'S2' }); };
        var dlInput = Object.assign({}, inputT, { distanceKm: 30, cleanSpurs: true, techScaleAllowed: ['S0'] });
        var dlErr = null, dlRes = null, dlT0 = Date.now();
        try { dlRes = await PL.generate(dlInput, function () {}); } catch (eDl) { dlErr = eDl; }
        ok('v1.32.0 regressione: pulito scartato dal limite S + anelli con manico - nessun ciclo infinito, esce con errore limite S (S2 suggerito)',
          dlRes === null && !!dlErr && !!dlErr.scaleLimit && dlErr.scaleLimit.allowed.join(',') === 'S0' && dlErr.scaleLimit.suggested === 'S2' &&
          dlCalls >= 2 && dlCalls <= 4 && (Date.now() - dlT0) < 1500,
          'calls ' + dlCalls + ', ms ' + (Date.now() - dlT0) + ', err ' + (dlErr ? JSON.stringify(dlErr.scaleLimit) : 'none'));

        // Dopo la prima reiezione S si prosegue al massimo per scaleRejectExtraMax valutazioni extra.
        C.planner.evaluateMax = 10; C.planner.retraceStrictExtraMax = 0; C.planner.retraceExtraMax = 0; C.planner.retraceRecoveryMax = 0; C.planner.cleanRescueMax = 0;
        C.planner.evaluateBatch = 1; C.planner.evaluateMinValid = 1; C.planner.evaluateEarlyBatch = 1; C.planner.evaluateEarlyValid = 1; C.planner.evaluateEarlyScore = 0;
        C.planner.scaleRejectExtraMax = 3;
        var capCalls = 0, capPcts = [];
        PR.BRouter.route = function () { capCalls++; return Promise.resolve(makeLoopResult(refT, 30, 'brouter')); };
        PR.Valhalla.waySegments = function () { return Promise.resolve([{ fromKm: 0, toKm: 30, wayId: '702' }]); };
        PR.OSM.mtbScale = function () { return Promise.resolve({ '702': 'S2' }); };
        var capErr = null, capRes = null;
        try { capRes = await PL.generate(dlInput, function (p) { capPcts.push(p.pct); }); } catch (eCap) { capErr = eCap; }
        ok('v1.32.0: reiezione S - al massimo 3 valutazioni extra (4 totali), errore limite S e progresso oltre il vecchio tetto del 48%',
          capRes === null && !!capErr && !!capErr.scaleLimit && capCalls === 4 && capPcts.some(function (p) { return p > 50 && p < 74; }),
          'calls ' + capCalls + ', pcts ' + capPcts.join(','));

        // Budget di tempo: con candidati lenti la ricerca si ferma e restituisce il miglior valido già trovato.
        C.planner.evaluateMax = 50; C.planner.retraceStrictExtraMax = 0; C.planner.retraceExtraMax = 0; C.planner.retraceRecoveryMax = 0; C.planner.cleanRescueMax = 0;
        C.planner.evaluateBatch = 999; C.planner.evaluateMinValid = 1; C.planner.evaluateEarlyBatch = 999; C.planner.evaluateEarlyValid = 1; C.planner.evaluateEarlyScore = 0;
        C.planner.searchBudgetMs = 30; C.planner.searchBudgetMaxMs = 30;
        var budCalls = 0, budT0 = Date.now();
        PR.BRouter.route = function () { budCalls++; return new Promise(function (resolve) { setTimeout(function () { resolve(makeLoopResult(refT, 30, 'brouter')); }, 12); }); };
        PR.Valhalla.waySegments = function () { return Promise.resolve(null); };
        var budInput = Object.assign({}, inputT, { distanceKm: 30, cleanSpurs: false, techScaleAllowed: C.ALL_SCALES.slice() });
        var budRes = await PL.generate(budInput, function () {});
        ok('v1.32.0: budget di tempo - con 50 candidati lenti la ricerca si ferma presto e restituisce comunque un percorso valido',
          !!budRes && !!budRes.route && budCalls >= 1 && budCalls <= 4 && budRes.route.candidates.evaluated === budCalls && (Date.now() - budT0) < 1200,
          'calls ' + budCalls + ', evaluated ' + (budRes && budRes.route && budRes.route.candidates.evaluated) + ', ms ' + (Date.now() - budT0));

        // Annullamento cooperativo: dopo la prima valutazione il token risulta annullato e il planner si ferma.
        C.planner.searchBudgetMs = 120000; C.planner.searchBudgetMaxMs = 240000;
        C.planner.evaluateMax = 10; C.planner.evaluateBatch = 999; C.planner.evaluateEarlyBatch = 999;
        var cancelCalls = 0, cancelFlag = false;
        PR.BRouter.route = function () { cancelCalls++; cancelFlag = true; return Promise.resolve(makeLoopResult(refT, 30, 'brouter')); };
        var cancelErr = null, cancelRes = null;
        try { cancelRes = await PL.generate(budInput, function () {}, { isCancelled: function () { return cancelFlag; } }); } catch (eCan) { cancelErr = eCan; }
        ok('v1.32.0: annullamento cooperativo - il planner si ferma dopo la prima valutazione con errore cancelled',
          cancelRes === null && !!cancelErr && cancelErr.cancelled === true && cancelCalls === 1,
          'calls ' + cancelCalls + ', cancelled ' + !!(cancelErr && cancelErr.cancelled));

        // ---------- v1.33.0 - caricamento diretto del risultato quick (distanza compatibile) ----------
        C.planner.evaluateMax = 1; C.planner.retraceStrictExtraMax = 0; C.planner.retraceExtraMax = 0; C.planner.retraceRecoveryMax = 0; C.planner.cleanRescueMax = 0;
        C.planner.evaluateBatch = 1; C.planner.evaluateMinValid = 1; C.planner.evaluateEarlyBatch = 1; C.planner.evaluateEarlyValid = 1; C.planner.evaluateEarlyScore = 0;
        C.planner.searchBudgetMs = 120000; C.planner.searchBudgetMaxMs = 240000; C.planner.scaleRejectExtraMax = 6;
        var finRouteCalls = 0, finWsCalls = 0, finOsmCalls = 0, finRevCalls = 0, finProgress = [];
        PR.BRouter.route = function () { finRouteCalls++; return Promise.resolve(makeLoopResult(refT, 70, 'brouter')); };
        PR.Valhalla.waySegments = function () { finWsCalls++; return Promise.resolve([{ fromKm: 0, toKm: 70, wayId: '801' }]); };
        PR.OSM.mtbScale = function (ids) { finOsmCalls++; var out = {}; ids.forEach(function (id) { out[String(id)] = 'S1'; }); return Promise.resolve(out); };
        PR.Photon.reverse = function () { finRevCalls++; return Promise.resolve({ name: 'Luogo ' + finRevCalls }); };
        PR.Photon.reverseLocality = function () { return Promise.resolve(null); };
        var finInput = Object.assign({}, inputT, { distanceKm: 70, cleanSpurs: true, techScaleAllowed: ['S0', 'S1', 'S2'] });
        var quickRes = await PL.generate(finInput, function () {}, { quick: true });
        var quickInfo = { wpPre: quickRes.route.waypoints.length, hasRes: !!quickRes._quickRes, routeCalls: finRouteCalls, wsPre: finWsCalls, osmPre: finOsmCalls };
        var finalized = await PL.finalizeQuickLoopResult(quickRes, function (p) { finProgress.push(p); });
        var fRoute = finalized.route;
        ok('v1.33.0 finalizeQuickLoopResult: completa il risultato quick senza rifare routing (passaggi, scala S dalla cache, validazioni)',
          quickInfo.wpPre === 0 && quickInfo.hasRes && quickInfo.wsPre === 1 && quickInfo.osmPre === 1 &&
          finalized === quickRes && !finalized._quickRes && fRoute.waypoints.length > 2 && finRevCalls === fRoute.waypoints.length - 2 &&
          fRoute.waypoints[0].name === 'Test' && fRoute.waypoints[fRoute.waypoints.length - 1].name === 'Test' &&
          fRoute.validations && fRoute.validations.waypointsSpacingOk === true &&
          fRoute.techScale && fRoute.techScale.available === true && fRoute.techScale.kmByGrade.S1 > 0 &&
          finRouteCalls === 1 && finWsCalls === 1 && finOsmCalls === 1 &&
          finProgress.some(function (p) { return /passaggi|waypoint/i.test(p.label); }),
          JSON.stringify({ wpPre: quickInfo.wpPre, hasRes: quickInfo.hasRes, routeCalls: finRouteCalls, ws: finWsCalls, osm: finOsmCalls, rev: finRevCalls, wp: fRoute.waypoints.length, tech: fRoute.techScale && fRoute.techScale.reason }));
        var finCallsBefore = { r: finRouteCalls, w: finWsCalls, o: finOsmCalls, p: finRevCalls };
        var finalizedAgain = await PL.finalizeQuickLoopResult(finalized, function () {});
        ok('v1.33.0 finalizeQuickLoopResult: idempotente - una seconda chiamata non ripete chiamate né passaggi',
          finalizedAgain === finalized && finRouteCalls === finCallsBefore.r && finWsCalls === finCallsBefore.w && finOsmCalls === finCallsBefore.o && finRevCalls === finCallsBefore.p,
          JSON.stringify({ r: finRouteCalls, w: finWsCalls, o: finOsmCalls, p: finRevCalls }));
        var q2 = await PL.generate(finInput, function () {}, { quick: true });
        var finCancelErr = null;
        try { await PL.finalizeQuickLoopResult(q2, function () {}, { isCancelled: function () { return true; } }); } catch (eFin) { finCancelErr = eFin; }
        ok('v1.33.0 finalizeQuickLoopResult: annullamento cooperativo con errore cancelled', !!finCancelErr && finCancelErr.cancelled === true, String(finCancelErr && finCancelErr.message));

        // ---------- v1.34.0 - legalità ciclistica: autostrade, tangenziali/extraurbane principali, strade vietate ----------
        ok('v1.34.0/v1.35.0 bikeLegalViolation: vieta motorway/trunk/motorroad, bicycle=no/private/use_sidepath, access=no/private; ammette bicycle=dismount, primary e cycleway con bici consentita',
          PR._bikeLegalViolation({ highway: 'motorway' }) === 'motorway' &&
          PR._bikeLegalViolation({ highway: 'motorway_link' }) === 'motorway' &&
          PR._bikeLegalViolation({ highway: 'trunk' }) === 'trunk' &&
          PR._bikeLegalViolation({ highway: 'trunk_link' }) === 'trunk' &&
          PR._bikeLegalViolation({ highway: 'trunk', bicycle: 'yes' }) === 'trunk' &&
          PR._bikeLegalViolation({ highway: 'primary', motorroad: 'yes' }) === 'motorroad' &&
          PR._bikeLegalViolation({ highway: 'residential', bicycle: 'no' }) === 'bicycle=no' &&
          PR._bikeLegalViolation({ highway: 'path', bicycle: 'use_sidepath' }) === 'bicycle=use_sidepath' &&
          PR._bikeLegalViolation({ highway: 'track', access: 'private' }) === 'access=private' &&
          PR._bikeLegalViolation({ highway: 'footway', bicycle: 'dismount', footway: 'crossing' }) === null &&
          PR._bikeLegalViolation({ highway: 'primary', bicycle: 'yes' }) === null &&
          PR._bikeLegalViolation({ highway: 'residential', access: 'private', bicycle: 'yes' }) === null &&
          PR._bikeLegalViolation({ highway: 'cycleway' }) === null,
          'violation helper');
        var legalMsgs = [
          ['Longitude', 'Latitude', 'Elevation', 'Distance', 'Cost', 'Time', 'Shortcut', 'Marker', 'Street', 'WayTags'],
          ['', '', '', '1000', '', '', '', '', '', 'highway=trunk'],
          ['', '', '', '500', '', '', '', '', '', 'highway=residential bicycle=no'],
          ['', '', '', '500', '', '', '', '', '', 'highway=track surface=gravel']
        ];
        var lgM = PR._bikeLegalFromMessages(legalMsgs, 2);
        ok('v1.34.0 bikeLegalFromMessages: checked true, ok false, violazioni trunk e bicycle=no normalizzate su 2 km; messaggi assenti → checked false',
          lgM.checked === true && lgM.ok === false && lgM.violations.length === 2 &&
          lgM.violations.some(function (v) { return v.reason === 'trunk' && v.highway === 'trunk' && Math.abs(v.km - 1) < 1e-6; }) &&
          lgM.violations.some(function (v) { return v.reason === 'bicycle=no' && v.highway === 'residential' && Math.abs(v.km - 0.5) < 1e-6; }) &&
          PR._bikeLegalFromMessages(null, 2).checked === false && PR._bikeLegalFromMessages(null, 2).ok === true,
          JSON.stringify(lgM));
        var legalCrossMsgs = [
          ['Longitude', 'Latitude', 'Elevation', 'Distance', 'Cost', 'Time', 'Shortcut', 'Marker', 'Street', 'WayTags'],
          ['', '', '', '800', '', '', '', '', '', 'highway=residential surface=asphalt'],
          ['', '', '', '200', '', '', '', '', '', 'highway=footway surface=asphalt bicycle=dismount footway=crossing'],
          ['', '', '', '700', '', '', '', '', '', 'highway=track surface=gravel']
        ];
        var lgCross = PR._bikeLegalFromMessages(legalCrossMsgs, 1.7);
        ok('v1.35.0 regressione: attraversamenti pedonali con bicycle=dismount (BRouter gravel) non sono illegali - checked true, ok true, nessuna violazione',
          lgCross.checked === true && lgCross.ok === true && lgCross.violations.length === 0,
          JSON.stringify(lgCross));
        var chkNoLegal = PL._checkBikeLegalRes({ _engine: 'brouter' });
        var chkUnv = PL._checkBikeLegalRes({ legal: { checked: false, ok: true, violations: [] } });
        var chkBad = PL._checkBikeLegalRes({ legal: { checked: true, ok: false, violations: [{ reason: 'trunk', highway: 'trunk', km: 1 }] } });
        ok('v1.34.0/v1.35.0 checkBikeLegalRes: risultato legacy senza legal → ok; legal.checked false (non verificato) → ok; legal.ok false → non ok con violazioni',
          chkNoLegal.ok === true && chkUnv.ok === true && chkUnv.checked === false && chkBad.ok === false && chkBad.violations[0].reason === 'trunk',
          JSON.stringify({ no: chkNoLegal, unv: chkUnv, bad: chkBad }));

        C.planner.evaluateMax = 2; C.planner.retraceStrictExtraMax = 0; C.planner.retraceExtraMax = 0; C.planner.retraceRecoveryMax = 0; C.planner.cleanRescueMax = 0;
        C.planner.evaluateBatch = 1; C.planner.evaluateMinValid = 1; C.planner.evaluateEarlyBatch = 1; C.planner.evaluateEarlyValid = 1; C.planner.evaluateEarlyScore = 0;
        C.planner.searchBudgetMs = 120000; C.planner.searchBudgetMaxMs = 240000; C.planner.scaleRejectExtraMax = 6;
        var inputLegal = Object.assign({}, inputT, { distanceKm: 30, cleanSpurs: true, techScaleAllowed: C.ALL_SCALES.slice() });
        var legalCalls = 0;
        PR.BRouter.route = function () {
          legalCalls++;
          var r = makeLoopResult(refT, 30, 'brouter');
          r.legal = { checked: true, ok: false, violations: [{ reason: 'trunk', highway: 'trunk', km: 2.5 }] };
          return Promise.resolve(r);
        };
        var legalErr = null, legalRes = null;
        try { legalRes = await PL.generate(inputLegal, function () {}); } catch (eLeg) { legalErr = eLeg; }
        ok('v1.34.0 planner anello: tutti i candidati su strade vietate → errore bike-illegal-road con legalRejects, nessun percorso restituito',
          legalRes === null && !!legalErr && legalErr.code === 'bike-illegal-road' && Array.isArray(legalErr.legalRejects) &&
          legalErr.legalRejects.some(function (v) { return v.reason === 'trunk' && Math.abs(v.km - 5) < 1e-6; }) &&
          /tangenzial|extraurbane|bicycle-legal|bicicletta/i.test(legalErr.userMessage) && legalCalls === 2,
          'calls ' + legalCalls + ', err ' + (legalErr && legalErr.code) + ' ' + JSON.stringify(legalErr && legalErr.legalRejects));
        var mixCalls = 0;
        PR.BRouter.route = function () {
          mixCalls++;
          var r = makeLoopResult(refT, 30, 'brouter');
          r.legal = mixCalls === 1
            ? { checked: true, ok: false, violations: [{ reason: 'motorway', highway: 'motorway', km: 1.2 }] }
            : { checked: true, ok: true, violations: [] };
          return Promise.resolve(r);
        };
        var mixRes = await PL.generate(inputLegal, function () {});
        ok('v1.34.0 planner anello: candidato illegale scartato, secondo legale scelto; dettaglio con error bike-illegal e legalViolations',
          !!mixRes && !!mixRes.route && mixCalls === 2 &&
          mixRes.route.candidates.details.some(function (d) { return d.error === 'bike-illegal' && d.legalViolations && d.legalViolations[0].reason === 'motorway'; }) &&
          mixRes.route.candidates.details.some(function (d) { return !d.error; }),
          'calls ' + mixCalls + ', details ' + JSON.stringify(mixRes && mixRes.route.candidates.details.map(function (d) { return { e: d.error, lv: d.legalViolations }; })));

        C.planner.pointEvaluateMax = 2; C.planner.pointEvaluateBatch = 1; C.planner.pointEvaluateMinValid = 1;
        C.planner.pointEvaluateEarlyBatch = 1; C.planner.pointEvaluateEarlyValid = 1; C.planner.pointEvaluateEarlyScore = 0;
        var destL = { name: 'Arrivo', lat: 45.4, lon: 11.5 };
        var ptL = makePointResult(refT, destL, []);
        ptL._engine = 'brouter'; ptL._fallback = false;
        ptL.legal = { checked: true, ok: false, violations: [{ reason: 'motorway', highway: 'motorway', km: 3 }] };
        PR.BRouter.route = function () { return Promise.resolve(ptL); };
        PR.BRouter.fallback = function () { return Promise.resolve(ptL); };
        var legalPtInput = { refText: 'Test', destText: 'Arrivo', zoneText: '', bikeType: 'gravel', distanceKm: 15, difficulty: 'facile', rideType: 'point', cleanSpurs: true, techScaleAllowed: C.ALL_SCALES.slice(), _preResolved: { start: refT, dest: destL, zones: [], unresolved: [] } };
        var legalPtErr = null, legalPtRes = null;
        try { legalPtRes = await PL.generate(legalPtInput, function () {}); } catch (ePl) { legalPtErr = ePl; }
        ok('v1.34.0 planner solo andata: percorso diretto e candidati su strade vietate → errore bike-illegal-road',
          legalPtRes === null && !!legalPtErr && legalPtErr.code === 'bike-illegal-road' && legalPtErr.legalRejects.some(function (v) { return v.reason === 'motorway'; }),
          'err ' + (legalPtErr && legalPtErr.code) + ' ' + JSON.stringify(legalPtErr && legalPtErr.legalRejects));
      } finally {
        PR.OSRM.table = orig.table; PR.Valhalla.height = orig.height; PR.Valhalla.waySegments = orig.waySegments; PR.BRouter.route = orig.route; PR.BRouter.fallback = orig.fallback;
        PR.Photon.reverse = orig.reverse; PR.Photon.reverseLocality = orig.reverseLocality; PR.BRouter.resetCooldown = orig.resetCooldown;
        if (orig.osm) PR.OSM.mtbScale = orig.osm;
        C.planner.evaluateEarlyBatch = orig.earlyBatch; C.planner.evaluateEarlyValid = orig.earlyValid; C.planner.evaluateEarlyScore = orig.earlyScore;
        C.planner.evaluateBatch = orig.batch; C.planner.evaluateMinValid = orig.minValid; C.planner.brouterResumeDelaysMs = orig.resume;
        C.planner.pointEvaluateEarlyBatch = orig.ptEarlyBatch; C.planner.pointEvaluateEarlyValid = orig.ptEarlyValid; C.planner.pointEvaluateEarlyScore = orig.ptEarlyScore;
        C.planner.evaluateMax = orig.maxEval; C.planner.retraceStrictExtraMax = orig.retraceStrict; C.planner.retraceExtraMax = orig.retraceExtra; C.planner.retraceRecoveryMax = orig.retraceRec;
        C.planner.cleanRescueMax = orig.cleanRescue; C.planner.cleanPriorityMinFactor = orig.cleanMin; C.planner.cleanPriorityMaxFactor = orig.cleanMax;
        C.planner.scaleRejectExtraMax = orig.scaleRejectExtra; C.planner.searchBudgetMs = orig.searchBudget; C.planner.searchBudgetMaxMs = orig.searchBudgetMax; C.planner.quickSearchBudgetMs = orig.quickBudget;
      }
    } finally {
      window.fetch = origFetch;
      C.timing.brouterInterval = origInterval;
      C.timing.brouterRetryDelayMs = origRetry;
      C.timing.brouterRetryDelaysMs = origRetryDelays;
      C.timing.brouterRateLimitDelaysMs = origRateDelays;
      C.timing.brouterRateLimitIntervalMs = origRateInterval;
      C.timing.brouterRateLimitStepMs = origRateStep;
      C.timing.brouter400RetryDelayMs = orig400;
      C.timing.fallbackCooldownMs = origCooldown;
      C.timing.retryBaseDelay = origRetryBase;
      C.timing.osmInterval = origOsmInterval;
      C.timing.osmTimeout = origOsmTimeout;
      C.fallbackMtbScale.maxWaysPerRequest = origOsmMax;
      P._resetSessionCache(); P.BRouter.resetCooldown();
    }
  }

  /* ---------- v1.36.0: riproduzione del profilo altimetrico ---------- */
  section('v1.36.0 - Riproduzione del profilo altimetrico (Play/Pausa, Stop, Loop, velocità)');
  (function () {
    var Ch = TP.Chart;
    ok('playback: velocità 0,25×-4× con passo 0,25×', Ch.PLAYBACK_MIN_SPEED === 0.25 && Ch.PLAYBACK_MAX_SPEED === 4 && Ch.PLAYBACK_SPEED_STEP === 0.25);
    ok('playback: velocità normalizzata e limitata', Ch.playbackSpeedValue(0.1) === 0.25 && Ch.playbackSpeedValue(10) === 4 && Ch.playbackSpeedValue(0.5) === 0.5 && Ch.playbackSpeedValue(2.75) === 2.75 && Ch.playbackSpeedValue(1.37) === 1.25 && Ch.playbackSpeedValue('x') === 1);
    ok('playback: durata base 1× tra 20 e 60 s', Ch.playbackDurationSec(8) === 20 && Math.abs(Ch.playbackDurationSec(100) - 43) < 1e-9 && Ch.playbackDurationSec(300) === 60 && Ch.playbackDurationSec(0) === 30);
    var a1 = Ch.playbackAdvance(0, 1000, 100, 1, false, 50);
    ok('playback: avanzamento 1× (base 50 s su 100 km = 2 km/s)', Math.abs(a1.km - 2) < 1e-9 && a1.ended === false, a1.km);
    var a2 = Ch.playbackAdvance(0, 1000, 100, 2, false, 50);
    ok('playback: velocità 2× raddoppia l\'avanzamento', Math.abs(a2.km - 4) < 1e-9, a2.km);
    var a3 = Ch.playbackAdvance(0, 1000, 100, 0.25, false, 40);
    ok('playback: velocità 0,25× = un quarto', Math.abs(a3.km - 0.625) < 1e-9, a3.km);
    var a4 = Ch.playbackAdvance(99.5, 1000, 100, 1, false, 50);
    ok('playback: fine percorso senza Loop si ferma in pausa su totalKm', a4.km === 100 && a4.ended === true, JSON.stringify(a4));
    var a5 = Ch.playbackAdvance(99.5, 1000, 100, 1, true, 50);
    ok('playback: fine percorso con Loop riparte dall\'inizio', Math.abs(a5.km - 1.5) < 1e-9 && a5.ended === false, JSON.stringify(a5));
    var a6 = Ch.playbackAdvance(0, -500, 100, 1, false, 50);
    ok('playback: dt negativo o nullo non avanza', a6.km === 0 && a6.ended === false, JSON.stringify(a6));
    var a7 = Ch.playbackAdvance(5, 1000, 0, 1, false, 50);
    ok('playback: percorso di lunghezza zero non avanza', a7.km === 0 && a7.ended === false, JSON.stringify(a7));
    ok('playback: etichette velocità 0,25× 0,5× 1× 2,75×', Ch.formatPlaybackSpeed(0.25) === '0,25×' && Ch.formatPlaybackSpeed(0.5) === '0,5×' && Ch.formatPlaybackSpeed(1) === '1×' && Ch.formatPlaybackSpeed(2.75) === '2,75×', Ch.formatPlaybackSpeed(0.25) + ' ' + Ch.formatPlaybackSpeed(2.75));

    // DOM: controlli presenti, stato Loop, slider velocità, Play/Pausa e Stop
    var box = document.createElement('div');
    box.style.width = '640px';
    document.body.appendChild(box);
    var evs = [];
    var pts = [];
    for (var i = 0; i <= 200; i++) pts.push({ lat: 45.3, lon: 11.4, ele: 50 + i * 0.5, d: i * 10 });
    var fake = { route: { points10m: pts, waypoints: [], dPlus: 100, dPlusPerKm: 50 } };
    TP.Chart.render(box, fake, { onHover: function (info) { evs.push(info); } });
    var playbar = box.querySelector('.chart-playbar');
    ok('playback DOM: barra con Play, Stop, Loop e slider 0,25-4 passo 0,25', !!playbar && !!box.querySelector('[data-play="toggle"]') && !!box.querySelector('[data-play="stop"]') && !!box.querySelector('[data-play="loop"]') && (function () { var r = box.querySelector('.ec-play-range'); return !!r && r.min === '0.25' && r.max === '4' && r.step === '0.25' && r.value === '1'; })());
    var loopBtn = box.querySelector('[data-play="loop"]');
    loopBtn.click();
    var loopOn = loopBtn.getAttribute('aria-pressed') === 'true' && loopBtn.classList.contains('is-on');
    loopBtn.click();
    ok('playback DOM: Loop è un interruttore aria-pressed', loopOn && loopBtn.getAttribute('aria-pressed') === 'false' && !loopBtn.classList.contains('is-on'));
    var range = box.querySelector('.ec-play-range');
    range.value = '2.5';
    range.dispatchEvent(new Event('input', { bubbles: true }));
    ok('playback DOM: slider aggiorna etichetta 2,5× e aria-valuetext', box.querySelector('.ec-play-speed-val').textContent === '2,5×' && range.getAttribute('aria-valuetext') === '2,5×', box.querySelector('.ec-play-speed-val').textContent);
    var toggle = box.querySelector('[data-play="toggle"]');
    var lblPlay = TP.I18N.t('chart.play'), lblPause = TP.I18N.t('chart.pause');
    toggle.click();
    var playingNow = toggle.classList.contains('is-playing') && toggle.getAttribute('aria-label') === lblPause;
    toggle.click();
    var pausedNow = !toggle.classList.contains('is-playing') && toggle.getAttribute('aria-label') === lblPlay;
    ok('playback DOM: Play/Pausa cambia icona, classe e aria-label', playingNow && pausedNow, toggle.getAttribute('aria-label'));
    box.querySelector('[data-play="stop"]').click();
    ok('playback DOM: Stop nasconde il cursore e azzera la lettura', box.querySelector('.ec-cursor').style.display === 'none' && /^0,0 \/ 2,0 km/.test(box.querySelector('.ec-play-km').textContent), box.querySelector('.ec-play-km').textContent);
    if (typeof box._tpChartCleanup === 'function') box._tpChartCleanup();
    box.parentNode.removeChild(box);
  })();

  async function runAsyncV1360() {
    section('v1.36.0 - Riproduzione: movimento, zoom libero, hover e ritorno al cursore');
    function sleep(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
    var box = document.createElement('div');
    box.style.width = '640px';
    document.body.appendChild(box);
    var evs = [];
    var evTimes = [];
    var pts = [];
    for (var i = 0; i <= 200; i++) pts.push({ lat: 45.3 + i * 0.0001, lon: 11.4, ele: 50 + i * 0.5, d: i * 10 });
    var fake = { route: { points10m: pts, waypoints: [], dPlus: 100, dPlusPerKm: 50 } };
    TP.Chart.render(box, fake, { onHover: function (info) { evs.push(info); evTimes.push(Math.round(performance.now())); } });
    var toggle = box.querySelector('[data-play="toggle"]');
    var range = box.querySelector('.ec-play-range');
    range.value = '4';
    range.dispatchEvent(new Event('input', { bubbles: true }));
    toggle.click();
    await sleep(350);
    var movingEvs = evs.filter(function (e) { return e && e.km > 0; });
    var kmAfterPlay = movingEvs.length ? movingEvs[movingEvs.length - 1].km : 0;
    var cursorVisible = box.querySelector('.ec-cursor').style.display !== 'none';
    var tipVisible = !box.querySelector('.chart-tooltip').hidden;
    ok('playback: Play muove cursore, tooltip e pallino mappa (onHover km crescente)', kmAfterPlay > 0.01 && kmAfterPlay < 1 && cursorVisible && tipVisible, kmAfterPlay.toFixed(3));
    ok('playback: lettura corrente aggiornata durante la riproduzione', /^0,[0-9]+ \/ 2,0 km/.test(box.querySelector('.ec-play-km').textContent) && / m$/.test(box.querySelector('.ec-play-ele').textContent), box.querySelector('.ec-play-km').textContent + box.querySelector('.ec-play-ele').textContent);

    // Zoom e Fit restano liberi durante la riproduzione; il cursore viene ridisegnato
    var btnIn = box.querySelector('[data-zoom="in"]');
    btnIn.click();
    await sleep(20);
    var zoomedNow = !btnIn.disabled && !box.querySelector('[data-zoom="fit"]').disabled;
    ok('playback: zoom consentito durante Play (pulsanti zoom/fit attivi)', zoomedNow && box.querySelector('.ec-svg') !== null);
    var evCount = evs.length;
    await sleep(160);
    ok('playback: la riproduzione continua dopo lo zoom', evs.length > evCount, 'ev ' + evCount + ' -> ' + evs.length + ' readout ' + box.querySelector('.ec-play-km').textContent + ' times ' + JSON.stringify(evTimes.slice(-8)) + ' kms ' + JSON.stringify(evs.slice(-8).map(function (e) { return e ? e.km : null; })));
    box.querySelector('[data-zoom="fit"]').click();
    await sleep(30);
    ok('playback: Fit torna alla vista completa e il cursore resta visibile', box.querySelector('[data-zoom="fit"]').disabled && box.querySelector('.ec-cursor').style.display !== 'none');

    // Hover manuale ha la precedenza; all'uscita torna il cursore di riproduzione
    var overlay = box.querySelector('.ec-overlay');
    var rect = overlay.getBoundingClientRect();
    overlay.dispatchEvent(new PointerEvent('pointermove', { clientX: rect.left + rect.width * 0.5, clientY: rect.top + rect.height * 0.5, bubbles: false }));
    var lastHover = evs[evs.length - 1];
    var hoverOk = !!lastHover && Math.abs(lastHover.km - 1.0) < 0.1;
    overlay.dispatchEvent(new PointerEvent('pointerleave', { bubbles: false }));
    await sleep(20);
    var lastBack = evs[evs.length - 1];
    var backOk = !!lastBack && lastBack.km > 0.01 && Math.abs(lastBack.km - 1.0) > 0.1;
    ok('playback: hover manuale mostra il punto sotto il puntatore', hoverOk, lastHover && lastHover.km.toFixed(3));
    ok('playback: uscendo dal grafico il cursore torna alla posizione di riproduzione', backOk, lastBack && lastBack.km.toFixed(3));

    // Pausa congela la posizione; Stop azzera e rimuove il pallino dalla mappa
    toggle.click();
    var kmPaused = parseFloat(box.querySelector('.ec-play-km').textContent.replace(',', '.'));
    var evPaused = evs.length;
    await sleep(160);
    ok('playback: Pausa congela il cursore e non invia nuovi aggiornamenti', evs.length === evPaused && !toggle.classList.contains('is-playing'));
    box.querySelector('[data-play="stop"]').click();
    await sleep(20);
    ok('playback: Stop azzera lettura, nasconde il cursore e invia null alla mappa', box.querySelector('.ec-cursor').style.display === 'none' && evs[evs.length - 1] === null && /^0,0 \/ 2,0 km/.test(box.querySelector('.ec-play-km').textContent), box.querySelector('.ec-play-km').textContent);

    // Loop attivo: a fine percorso riparte (profilo breve con durata minima)
    box.querySelector('[data-play="loop"]').click();
    range.value = '4';
    range.dispatchEvent(new Event('input', { bubbles: true }));
    toggle.click();
    await sleep(120);
    var startedAgain = box.querySelector('.ec-cursor').style.display !== 'none';
    // pulizia: ferma il ciclo di animazione
    if (typeof box._tpChartCleanup === 'function') box._tpChartCleanup();
    ok('playback: riavvio con Loop attivo e cursore visibile', startedAgain && box.querySelector('[data-play="loop"]').getAttribute('aria-pressed') === 'true');
    box.parentNode.removeChild(box);
  }

  /* ---------- v1.37.0: modifica manuale dei manici ---------- */
  function makeManualSpurLoopPts() {
    var lat0 = 45.31, lon0 = 11.45, k = 111195, kl = k * Math.cos(G.toRad(lat0));
    var pts = [], d = 0, prev = null;
    function add(lat, lon) { var p = { lat: lat, lon: lon, ele: 10 + d * 0.002 }; if (prev) d += G.distanceM(prev, p); p.d = d; pts.push(p); prev = p; }
    function walk(e0, n0, e1, n1, stepM) {
      var len = Math.max(Math.abs(e1 - e0), Math.abs(n1 - n0));
      var steps = Math.max(1, Math.round(len / stepM));
      for (var s = 1; s <= steps; s++) {
        var f = s / steps;
        add(lat0 + (n0 + (n1 - n0) * f) / k, lon0 + (e0 + (e1 - e0) * f) / kl);
      }
    }
    add(lat0, lon0);
    walk(0, 0, 0, 600, 10);            // manico di accesso: partenza → giunzione
    walk(0, 600, 1500, 600, 10);       // lato sud
    walk(1500, 600, 1500, 1100, 10);   // lato est, tratto basso
    walk(1500, 1100, 1800, 1100, 10);  // manico interno 1: andata
    walk(1800, 1100, 1500, 1100, 10);  // manico interno 1: ritorno
    walk(1500, 1100, 1500, 1600, 10);  // lato est, tratto alto
    walk(1500, 1600, 750, 1600, 10);   // lato nord, tratto est
    walk(750, 1600, 750, 1900, 10);    // manico interno 2: andata
    walk(750, 1900, 750, 1600, 10);    // manico interno 2: ritorno
    walk(750, 1600, 0, 1600, 10);      // lato nord, tratto ovest
    walk(0, 1600, 0, 600, 10);         // lato ovest
    walk(0, 600, 0, 0, 10);            // manico di accesso: ritorno
    return { pts: pts, lat0: lat0, lon0: lon0, totalKm: pts[pts.length - 1].d / 1000 };
  }

  section('v1.37.0 - Modifica manuale dei manici: rilevamento, segmenti traffico, taglio');
  (function () {
    var P = TP.Planner, G2 = TP.Geo, PR = TP.Providers;
    var msg = [
      ['Longitude', 'Latitude', 'Elevation', 'Distance', 'Cost', 'Time', 'Shortcut', 'Marker', 'Street', 'WayTags'],
      ['11.4', '45.3', '10', '1000', '0', '0', '0', '0', '', 'highway=primary surface=asphalt'],
      ['11.4', '45.3', '10', '2000', '0', '0', '0', '0', '', 'highway=secondary maxspeed=40 surface=asphalt'],
      ['11.4', '45.3', '10', '3000', '0', '0', '0', '0', '', 'highway=tertiary surface=asphalt'],
      ['11.4', '45.3', '10', '1000', '0', '0', '0', '0', '', 'highway=residential surface=asphalt'],
      ['11.4', '45.3', '10', '1000', '0', '0', '0', '0', '', 'highway=cycleway route_bicycle_ncn=yes surface=asphalt'],
      ['11.4', '45.3', '10', '2000', '0', '0', '0', '0', '', 'highway=track surface=gravel']
    ];
    var ts = PR._trafficSegmentsFromMessages(msg, 10);
    ok('v1.37.0 segmenti traffico BRouter: 6 tratti contigui, copertura 0–10 km',
      ts.length === 6 && approx(ts[0].fromKm, 0) && approx(ts[ts.length - 1].toKm, 10) && approx(ts.reduce(function (s, x) { return s + x.toKm - x.fromKm; }, 0), 10),
      JSON.stringify(ts));
    ok('v1.37.0 segmenti traffico BRouter: classi e flag corretti',
      ts[0].cls === 'busy' && ts[0].highway === 'primary' && ts[1].cls === 'medium' && ts[1].highway === 'secondary' &&
      ts[2].cls === 'medium' && ts[2].highway === 'tertiary' && ts[3].cls === 'quiet' && ts[3].highway === 'residential' &&
      ts[4].cls === 'quiet' && ts[4].cyc === 1 && ts[4].net === 1 && ts[5].cls === 'quiet' && ts[5].track === 1 && ts[5].highway === 'track',
      JSON.stringify(ts.map(function (x) { return [x.cls, x.highway, x.cyc, x.net, x.track]; })));
    var tt = P._trafficTotalsFromSegments(ts, 10);
    ok('v1.37.0 totali traffico da segmenti BRouter: busy 1, medium 5, quiet 4, ciclabile 1, rete 1, track 2',
      !!tt && approx(tt.busyKm, 1) && approx(tt.mediumKm, 5) && approx(tt.quietKm, 4) && approx(tt.cyclewayKm, 1) && approx(tt.cycleNetKm, 1) && approx(tt.trackKm, 2) && approx(tt.highways.primary, 1) && approx(tt.highways.cycleway, 1),
      JSON.stringify(tt));
    var edges = [
      { length: 1, begin_shape_index: 0, road_class: 'primary', use: 'road', surface: 'paved', speed: 60 },
      { length: 2, begin_shape_index: 1, road_class: 'secondary', use: 'road', surface: 'paved', speed: 40 },
      { length: 1, begin_shape_index: 2, road_class: 'cycleway', use: 'cycleway', surface: 'paved', cycle_lane: 'lane', speed: 15 },
      { length: 1, begin_shape_index: 3, road_class: 'residential', use: 'track', surface: 'gravel', speed: 20 }
    ];
    var tv = PR._trafficSegmentsFromValhallaEdges(edges, 5);
    var ttv = P._trafficTotalsFromSegments(tv, 5);
    ok('v1.37.0 segmenti traffico Valhalla: 4 tratti, totali busy 1, medium 2, quiet 2, ciclabile 1, track 1',
      tv.length === 4 && approx(tv[tv.length - 1].toKm, 5) && !!ttv && approx(ttv.busyKm, 1) && approx(ttv.mediumKm, 2) && approx(ttv.quietKm, 2) && approx(ttv.cyclewayKm, 1) && approx(ttv.cycleNetKm, 1) && approx(ttv.trackKm, 1),
      JSON.stringify({ tv: tv, ttv: ttv }));
    var cutT = P._trimTrafficSegments(ts, [{ startKm: 2, endKm: 6 }], 10);
    var ctt = P._trafficTotalsFromSegments(cutT, 6);
    ok('v1.37.0 trimTrafficSegments: taglio [2,6] km su 10 → 6 km, totali coerenti (busy 1, medium 1, quiet 4, niente tertiary)',
      cutT.length >= 4 && approx(cutT[cutT.length - 1].toKm, 6) && !!ctt && approx(ctt.busyKm, 1) && approx(ctt.mediumKm, 1) && approx(ctt.quietKm, 4) && approx(ctt.cyclewayKm, 1) && approx(ctt.trackKm, 2) && !ctt.highways.tertiary,
      JSON.stringify({ segs: cutT, tot: ctt }));

    var loop = makeManualSpurLoopPts();
    var det = P.findManualSpurs({ rideType: 'loop', km: loop.totalKm, points10m: loop.pts });
    var rem = det.spurs.filter(function (s) { return s.removable; });
    var lock = det.spurs.filter(function (s) { return !s.removable; });
    ok('v1.37.0 findManualSpurs: due manici interni eliminabili e un manico di accesso bloccato',
      det.removable === 2 && det.locked === 1 && rem.length === 2 && lock.length === 1 && det.spurs.length === 3,
      JSON.stringify({ r: det.removable, l: det.locked, kinds: det.spurs.map(function (s) { return s.kind; }) }));
    ok('v1.37.0 findManualSpurs: manici interni con estremi di taglio, stima rimozione e nuovo km',
      rem.every(function (s) {
        return s.kind === 'internal' && s.cutEndKm > s.cutStartKm && s.removedKm > 0.5 && s.newKm < loop.totalKm && s.latlngs.length >= 2 && !!s.tip;
      }),
      JSON.stringify(rem.map(function (s) { return { cut: [s.cutStartKm, s.cutEndKm], rem: s.removedKm, newKm: s.newKm }; })));
    ok('v1.37.0 findManualSpurs: manico di accesso bloccato (endpoint) con traccia per la mappa',
      lock.length === 1 && lock[0].kind === 'endpoint' && lock[0].removable === false && lock[0].removedKm === 0 &&
      lock[0].newKm === +loop.totalKm.toFixed(3) && lock[0].latlngs.length >= 2,
      JSON.stringify(lock.map(function (s) { return { kind: s.kind, cut: [s.cutStartKm, s.cutEndKm], rem: s.removedKm, n: s.latlngs.length }; })));

    var lat0 = loop.lat0, lon0 = loop.lon0, k = 111195, kl = k * Math.cos(G2.toRad(lat0));
    var cp = [], cd = 0, cpPrev = null;
    function cadd(lat, lon) { var p = { lat: lat, lon: lon, ele: 10 }; if (cpPrev) cd += G2.distanceM(cpPrev, p); p.d = cd; cp.push(p); cpPrev = p; }
    function cwalk(e0, n0, e1, n1) { var steps = Math.max(1, Math.round(Math.max(Math.abs(e1 - e0), Math.abs(n1 - n0)) / 25)); for (var s = 1; s <= steps; s++) { var f = s / steps; cadd(lat0 + (n0 + (n1 - n0) * f) / k, lon0 + (e0 + (e1 - e0) * f) / kl); } }
    cadd(lat0, lon0);
    cwalk(0, 0, 1000, 0); cwalk(1000, 0, 1000, 1000); cwalk(1000, 1000, 0, 1000); cwalk(0, 1000, 0, 0);
    var cleanDet = P.findManualSpurs({ rideType: 'loop', km: cp[cp.length - 1].d / 1000, points10m: cp });
    ok('v1.37.0 findManualSpurs: anello pulito → nessun manico',
      cleanDet.spurs.length === 0 && cleanDet.removable === 0 && cleanDet.locked === 0, cleanDet.spurs.length);
    ok('v1.37.0 findManualSpurs: solo andata (non anello) → nessun manico',
      P.findManualSpurs({ rideType: 'point', km: loop.totalKm, points10m: loop.pts }).spurs.length === 0);

    var mapLoop = TP.Report.htmlMap({ rideType: 'loop', ref: { name: 'Test' }, route: { km: 50, rideType: 'loop' }, input: { distanceKm: 60 } }, {});
    ok('v1.37.0 htmlMap anello: pulsante forbice, pannello, conferma, undo e ripristina',
      mapLoop.indexOf('id="btnSpurEdit"') >= 0 && mapLoop.indexOf('id="spurEditPanel"') >= 0 && mapLoop.indexOf('id="spurList"') >= 0 &&
      mapLoop.indexOf('id="btnSpurConfirmDelete"') >= 0 && mapLoop.indexOf('id="btnSpurCancel"') >= 0 &&
      mapLoop.indexOf('id="btnSpurUndo"') >= 0 && mapLoop.indexOf('id="btnSpurRestore"') >= 0 &&
      mapLoop.indexOf('id="btnPng"') >= 0 && mapLoop.indexOf('aria-pressed="false"') >= 0);
    var mapPoint = TP.Report.htmlMap({ rideType: 'point', ref: { name: 'Test' }, dest: { name: 'Arrivo' }, route: { km: 30, rideType: 'point' }, input: { distanceKm: 30 } }, {});
    ok('v1.37.0 htmlMap solo andata: nessuna barra forbice, PNG invariato',
      mapPoint.indexOf('btnSpurEdit') < 0 && mapPoint.indexOf('spurEditPanel') < 0 && mapPoint.indexOf('id="btnPng"') >= 0);
    var i18nSpur = ['spur.btn', 'spur.btnTitle', 'spur.undo', 'spur.restore', 'spur.hint', 'spur.listAria', 'spur.itemName', 'spur.itemMeta', 'spur.empty', 'spur.lockedNote',
      'spur.confirmAria', 'spur.confirmTitle', 'spur.confirmBody', 'spur.confirmDelete', 'spur.cancel', 'spur.selectFirst', 'spur.updating', 'spur.updatingWaypoints',
      'spur.removedStatus', 'spur.lockedStatus', 'spur.error', 'notice.manualSpurTitle', 'notice.manualSpurBody', 'rep.map.noteSpur', 'spur.mapLabel', 'spur.mapLocked', 'spur.mapTip', 'spur.mapLockedTip'];
    ok('v1.37.0 chiavi i18n EN/IT dei manici presenti e non vuote',
      i18nSpur.every(function (k) { var d = TP.I18N._dict[k]; return d && typeof d.en === 'string' && d.en.length > 0 && typeof d.it === 'string' && d.it.length > 0; }),
      i18nSpur.filter(function (k) { var d = TP.I18N._dict[k]; return !(d && d.en && d.it); }).join(', '));
  })();

  async function runAsyncV1370() {
    section('v1.37.0 - Taglio manuale: ricalcolo risultato, secondo taglio, manico bloccato');
    var P = TP.Planner, G2 = TP.Geo, PR = TP.Providers;
    var origReverse = PR.Photon.reverse, origRevLoc = PR.Photon.reverseLocality;
    var revN = 0;
    PR.Photon.reverse = function () { revN++; return Promise.resolve({ name: 'Località ' + revN }); };
    PR.Photon.reverseLocality = function () { return Promise.resolve(null); };
    try {
      var loop = makeManualSpurLoopPts();
      var oldKm = loop.totalKm;
      var det = P.findManualSpurs({ rideType: 'loop', km: oldKm, points10m: loop.pts });
      var rem = det.spurs.filter(function (s) { return s.removable; });
      ok('v1.37.0 async: due manici eliminabili rilevati', rem.length === 2, det.spurs.length);
      var spur1 = rem[0], s1 = spur1.cutStartKm, e1 = spur1.cutEndKm;
      var allowed = ['S0', 'S1'], profile = C.profiles.gravel;
      var surfSegs = [{ fromKm: 0, toKm: s1, cat: 'paved' }, { fromKm: s1, toKm: e1, cat: 'unpaved' }, { fromKm: e1, toKm: oldKm, cat: 'paved' }];
      var trSegs = [
        { fromKm: 0, toKm: s1, cls: 'quiet', cyc: 0, net: 0, track: 0, highway: 'residential' },
        { fromKm: s1, toKm: e1, cls: 'busy', cyc: 1, net: 1, track: 0, highway: 'primary' },
        { fromKm: e1, toKm: oldKm, cls: 'quiet', cyc: 0, net: 0, track: 0, highway: 'residential' }
      ];
      var mtbSegs = [{ fromKm: 0, toKm: s1, grade: 'S1' }, { fromKm: s1, toKm: e1, grade: 'S3' }, { fromKm: e1, toKm: oldKm, grade: null }];
      var pavedKm0 = s1 + (oldKm - e1), unpavedKm0 = e1 - s1;
      var trT = P._trafficTotalsFromSegments(trSegs, oldKm);
      var stats = {
        pavedKm: pavedKm0, unpavedKm: unpavedKm0, otherKm: 0,
        pavedRatio: pavedKm0 / oldKm, unpavedRatio: unpavedKm0 / oldKm, otherRatio: 0,
        busyRatio: trT.busyKm / oldKm, mediumRatio: trT.mediumKm / oldKm, quietRatio: trT.quietKm / oldKm,
        cyclewayRatio: trT.cyclewayKm / oldKm, cycleNetRatio: trT.cycleNetKm / oldKm,
        surfaces: { asphalt: pavedKm0, gravel: unpavedKm0 }, highways: trT.highways,
        surfaceSegments: surfSegs, trafficSegments: trSegs, mtbScaleSegments: mtbSegs, waySegments: [], mtbScaleLookup: 'ok'
      };
      var rawPts = loop.pts.map(function (p) { return { lat: p.lat, lon: p.lon, ele: p.ele }; });
      var res = { points: rawPts, lengthM: oldKm * 1000, lengthKm: oldKm, durationS: 1200, filteredAscent: 160, plainAscent: 170, stats: stats, _engine: 'brouter' };
      var geo = G2.analyzeGeometry(loop.pts, { simplifyStepM: C.planner.geometrySimplifyStepM });
      var tech0 = P._computeTechScale(profile, 'brouter', stats, oldKm, allowed);
      var result = {
        input: { rideType: 'loop', bikeType: 'gravel', difficulty: 'medio', distanceKm: 8, cleanSpurs: false },
        rideType: 'loop', ref: { name: 'Test', lat: loop.pts[0].lat, lon: loop.pts[0].lon }, dest: null, zones: [], notices: [],
        profile: profile, requestedBand: C.difficulty.medio,
        route: {
          rideType: 'loop', km: oldKm, lengthM: oldKm * 1000, durationMin: 20, dPlus: 160, dPlusPerKm: 160 / oldKm,
          eleMin: 10, eleMax: 30, difficultyKey: 'medio', difficultyLabel: 'Media', orientation: geo.orientation, directionLabel: 'orario',
          score: 80, breakdown: {}, rawPoints: rawPts, points10m: loop.pts,
          surfaces: { pavedKm: pavedKm0, unpavedKm: unpavedKm0, otherKm: 0, pavedPct: stats.pavedRatio * 100, unpavedPct: stats.unpavedRatio * 100, otherPct: 0, detail: stats.surfaces, segments: surfSegs },
          traffic: { busyKm: trT.busyKm, busyPct: stats.busyRatio * 100, mediumKm: trT.mediumKm, mediumPct: stats.mediumRatio * 100, quietPct: stats.quietRatio * 100, cyclewayPct: stats.cyclewayRatio * 100, cycleNetPct: stats.cycleNetRatio * 100, highways: trT.highways, segments: trSegs },
          zones: [], geometry: geo, anchors: [], cleanup: null, cleanPriority: null, techScale: tech0,
          scaleLimit: { allowed: allowed.slice(), verified: true, status: 'ok' }, engine: 'brouter', fallbackUsed: false, engineSwitched: false, brouterResumes: 0,
          candidates: {}, waypoints: [{ seq: 1, kind: 'start', km: 0, lat: loop.pts[0].lat, lon: loop.pts[0].lon, ele: 10, name: 'Test', zone: null }], validations: {}
        },
        _editRes: res, _baseNotices: []
      };
      ok('v1.37.0 async: risultato iniziale con manico S3/busy/sterrato',
        tech0.available && Math.abs(tech0.kmByGrade.S3 - unpavedKm0) < 0.02 && stats.busyRatio > 0.02 && stats.unpavedRatio > 0.02,
        JSON.stringify({ s1: s1, e1: e1 }));
      var prog = [];
      var nr = await P.manualTrimLoopResult(result, spur1, function (p) { prog.push(p && p.stage); }, {});
      var r1 = nr.route;
      ok('v1.37.0 async: taglio del primo manico – km ridotti, anello chiuso, resta un solo manico interno',
        r1.km < oldKm - 0.5 && r1.km > oldKm - 1.0 &&
        r1.geometry.retraceGroups.filter(function (g) { return g.kind === 'internal'; }).length === 1 &&
        Math.abs(G2.distanceM(r1.points10m[0], r1.points10m[r1.points10m.length - 1])) <= 2,
        'km ' + r1.km.toFixed(3) + ' old ' + oldKm.toFixed(3) + ' groups ' + JSON.stringify(r1.geometry.retraceGroups.map(function (g) { return g.kind; })));
      ok('v1.37.0 async: risultato ricalcolato – fondo, difficoltà S, traffico e waypoint',
        Math.abs(r1.surfaces.unpavedKm) < 0.08 && Math.abs(r1.surfaces.pavedKm - r1.km) < 0.08 &&
        r1.techScale.available && !(r1.techScale.kmByGrade.S3 > 0) && r1.techScale.kmByGrade.S1 > 1 &&
        Math.abs(r1.traffic.busyPct) < 1 && r1.traffic.quietPct > 99 &&
        r1.waypoints.length >= 2 && r1.waypoints[0].kind === 'start' && r1.waypoints[r1.waypoints.length - 1].kind === 'end' &&
        r1.validations.closedLoop === true && r1.manualEdit && r1.manualEdit.count === 1,
        JSON.stringify({ unp: r1.surfaces.unpavedKm, tech: r1.techScale.kmByGrade, busy: r1.traffic.busyPct, wp: r1.waypoints.length }));
      ok('v1.37.0 async: avviso manual-spur-removed in testa e _editRes aggiornato',
        nr.notices[0] && nr.notices[0].type === 'manual-spur-removed' && nr.notices[0].count === 1 &&
        Math.abs(nr.notices[0].toKm - r1.km) < 0.002 && nr._editRes && Math.abs(nr._editRes.lengthKm - r1.km) < 1e-9 &&
        prog.indexOf('trim') >= 0 && prog.indexOf('final') >= 0 && nr._baseNotices.length === 0,
        JSON.stringify(nr.notices.map(function (n) { return n.type; })) + ' prog ' + JSON.stringify(prog));
      var det2 = P.findManualSpurs(r1);
      var rem2 = det2.spurs.filter(function (s) { return s.removable; });
      ok('v1.37.0 async: dopo il primo taglio resta un solo manico eliminabile + accesso bloccato',
        rem2.length === 1 && det2.locked === 1, JSON.stringify({ r: rem2.length, l: det2.locked }));
      var nr2 = await P.manualTrimLoopResult(nr, rem2[0], null, {});
      ok('v1.37.0 async: secondo taglio – km ancora ridotti, conteggio 2, nessun manico interno',
        nr2.route.km < r1.km - 0.4 && nr2.route.manualEdit.count === 2 &&
        nr2.route.geometry.retraceGroups.filter(function (g) { return g.kind === 'internal'; }).length === 0 &&
        nr2.notices[0].type === 'manual-spur-removed' && nr2.notices[0].count === 2,
        'km ' + nr2.route.km.toFixed(3) + ' count ' + nr2.route.manualEdit.count);
      var lockedSpur = det2.spurs.filter(function (s) { return !s.removable; })[0];
      var lockErr = null;
      try { await P.manualTrimLoopResult(nr, lockedSpur, null, {}); } catch (eL) { lockErr = eL; }
      ok('v1.37.0 async: il manico di accesso partenza/arrivo viene rifiutato', !!lockErr && !!lockErr.userMessage, lockErr && lockErr.userMessage);
      var cancelErr = null;
      try { await P.manualTrimLoopResult(result, spur1, null, { isCancelled: function () { return true; } }); } catch (eC) { cancelErr = eC; }
      ok('v1.37.0 async: taglio annullabile (isCancelled)', !!cancelErr && cancelErr.cancelled === true);
      var legacy = Object.assign({}, result); delete legacy._editRes;
      var nrLegacy = await P.manualTrimLoopResult(legacy, spur1, null, {});
      ok('v1.37.0 async: risultato legacy senza _editRes – taglio e ricalcolo funzionano',
        nrLegacy.route.km < oldKm - 0.5 && !!nrLegacy._editRes && Math.abs(nrLegacy.route.surfaces.pavedKm + nrLegacy.route.surfaces.unpavedKm - nrLegacy.route.km) < 0.12,
        nrLegacy.route.km.toFixed(3));
    } finally {
      PR.Photon.reverse = origReverse;
      PR.Photon.reverseLocality = origRevLoc;
    }
  }

  /* ---------- v1.39.0: avvisi del terreno OpenStreetMap ---------- */
  section('v1.39.0 - Avvisi del terreno: parser OSM, aggregazione, blocco sezione 3, overlay grafico');
  (function () {
    var P = TP.Planner, PR = TP.Providers;
    var xml = '<osm>' +
      '<way id="101"><tag k="highway" v="track"/><tag k="smoothness" v="bad"/><tag k="tracktype" v="grade4"/><tag k="surface" v="mud"/><tag k="ford" v="yes"/><tag k="sac_scale" v="mountain_hiking"/><tag k="seasonal" v="wet"/><tag k="access:conditional" v="no @ (Nov-Apr)"/><tag k="bicycle" v="dismount"/><tag k="mtb:scale" v="2+"/></way>' +
      '<way id="102"><tag k="highway" v="residential"/></way>' +
      '<way id="103"><tag k="seasonal" v="no"/><tag k="ford" v="no"/></way>' +
      '<way id="bad"><tag k="smoothness" v="horrible"/></way>' +
      '</osm>';
    var parsed = PR._parseOsmWaysTags(xml);
    var t101 = parsed['101'] || {};
    ok('v1.39.0 parser OSM multi-tag: estrae smoothness/tracktype/surface/ford/sac_scale/seasonal/access:conditional/bicycle/mtb:scale',
      t101.mtbScale === 'S2' && t101.smoothness === 'bad' && t101.tracktype === 'grade4' && t101.surface === 'mud' &&
      t101.ford === 'yes' && t101.sacScale === 'mountain_hiking' && t101.seasonal === 'wet' &&
      t101.accessConditional === 'no @ (Nov-Apr)' && t101.bicycle === 'dismount' && Object.keys(parsed).length === 3,
      JSON.stringify(parsed));
    ok('v1.39.0 parser OSM multi-tag: way senza tag → campi null; seasonal=no e ford=no → null',
      parsed['102'] && parsed['102'].mtbScale === null && parsed['102'].smoothness === null && parsed['102'].accessConditional === null &&
      parsed['103'] && parsed['103'].seasonal === null && parsed['103'].ford === null);
    var grades = PR._parseOsmWaysMtbScale(xml);
    ok('v1.39.0 parser OSM: wrapper mtbScale resta compatibile ({101:S2, 102:null})',
      grades['101'] === 'S2' && Object.prototype.hasOwnProperty.call(grades, '102') && grades['102'] === null && !Object.prototype.hasOwnProperty.call(grades, 'bad'));

    var waySegs = [
      { fromKm: 0, toKm: 1, wayId: 1 }, { fromKm: 1, toKm: 2, wayId: 2 },
      { fromKm: 2, toKm: 3, wayId: 3 }, { fromKm: 3, toKm: 4, wayId: 4 },
      { fromKm: 4, toKm: 5, wayId: 5 }, { fromKm: 5, toKm: 15, wayId: 99 },
      { fromKm: 15, toKm: 15.1, wayId: 6 }, { fromKm: 15.2, toKm: 15.45, wayId: 7 },
      { fromKm: 15.45, toKm: 16.5, wayId: 8 }, { fromKm: 16.5, toKm: 17, wayId: 9 },
      { fromKm: 17, toKm: 18, wayId: 10 }, { fromKm: 18, toKm: 19, wayId: 11 },
      { fromKm: 19, toKm: 20, wayId: 12 },
      { fromKm: 20, toKm: 21, wayId: 13 }, { fromKm: 21, toKm: 22, wayId: 14 },
      { fromKm: 22, toKm: 23, wayId: 15 }, { fromKm: 23, toKm: 24, wayId: 16 }
    ];
    function wt(o) { var b = { mtbScale: null, smoothness: null, tracktype: null, surface: null, ford: null, sacScale: null, seasonal: null, accessConditional: null, bicycle: null }; Object.keys(o).forEach(function (k) { b[k] = o[k]; }); return b; }
    var tags = {
      '1': wt({ smoothness: 'bad' }), '2': wt({ smoothness: 'very_bad' }),
      '3': wt({ ford: 'yes' }), '4': wt({ tracktype: 'grade4' }), '5': wt({ tracktype: 'grade5' }),
      '6': wt({ bicycle: 'dismount' }), '7': wt({ bicycle: 'dismount' }),
      '8': wt({ sacScale: 'mountain_hiking' }), '9': wt({ seasonal: 'wet' }),
      '10': wt({ accessConditional: 'no @ (Nov-Apr)' }),
      '11': wt({ mtbScale: 'S4', smoothness: 'good', tracktype: 'grade1', surface: 'asphalt', ford: 'no', bicycle: 'yes' }),
      '12': wt({ ford: 'yes' }), '13': wt({ surface: 'mud' }), '14': wt({ surface: 'sand' }),
      '15': wt({ surface: 'grass' }), '16': wt({ surface: 'ground' })
    };
    var terr = P._buildTerrainAlerts(waySegs, tags);
    function find(type, detail) { return terr.alerts.filter(function (a) { return a.type === type && (detail === undefined || a.detail === detail); })[0]; }
    ok('v1.39.0 avvisi del terreno: stato ok e 11 avvisi (2 warn + 9 info), ordinati warn prima',
      terr.status === 'ok' && terr.alerts.length === 11 && terr.alerts[0].type === 'smoothness' && terr.alerts[0].severity === 'warn' &&
      terr.alerts[1].type === 'ford' && terr.alerts[1].severity === 'warn' &&
      terr.alerts.slice(2).every(function (a) { return a.severity === 'info'; }),
      JSON.stringify(terr.alerts.map(function (a) { return [a.type, a.severity, a.km, a.detail]; })));
    var sm = find('smoothness'), fd = find('ford'), tt = find('tracktype');
    ok('v1.39.0 avvisi del terreno: smoothness contiguo unito (2 km), ford in 2 segmenti (2 km), tracktype grade4+grade5 unito (2 km)',
      sm && Math.abs(sm.km - 2) < 1e-6 && sm.segments.length === 1 && fd && Math.abs(fd.km - 2) < 1e-6 && fd.segments.length === 2 &&
      tt && Math.abs(tt.km - 2) < 1e-6 && tt.segments.length === 1 && Math.abs(tt.segments[0].fromKm - 3) < 1e-6 && Math.abs(tt.segments[0].toKm - 5) < 1e-6,
      JSON.stringify({ sm: sm, fd: fd, tt: tt }));
    ok('v1.39.0 avvisi del terreno: surface mud/sand/grass/ground separati (1 km ciascuno)',
      ['surface_mud', 'surface_sand', 'surface_grass', 'surface_ground'].every(function (tp) { var a = find(tp); return a && Math.abs(a.km - 1) < 1e-6 && a.severity === 'info'; }));
    var dis = find('dismount');
    ok('v1.39.0 avvisi del terreno: bicycle=dismount solo se contiguo ≥ 200 m (0,1 km scartato, 0,25 km segnalato)',
      dis && Math.abs(dis.km - 0.25) < 1e-6 && Math.abs(dis.segments[0].fromKm - 15.2) < 1e-6 && Math.abs(dis.segments[0].toKm - 15.45) < 1e-6,
      JSON.stringify(dis));
    var sac = find('sac_scale'), seas = find('seasonal'), cond = find('access_conditional');
    ok('v1.39.0 avvisi del terreno: sac_scale, seasonal e access:conditional con valore originale OSM',
      sac && sac.detail === 'mountain_hiking' && Math.abs(sac.km - 1.05) < 1e-6 &&
      seas && seas.detail === 'wet' && Math.abs(seas.km - 0.5) < 1e-6 &&
      cond && cond.detail === 'no @ (Nov-Apr)' && Math.abs(cond.km - 1) < 1e-6);
    ok('v1.39.0 avvisi del terreno: way con solo mtb:scale e tag buoni non genera avvisi; segments coerenti con alerts',
      terr.segments.length === 12 && terr.segments.every(function (s) { return terr.alerts[s.alertIndex] && s.toKm > s.fromKm; }) &&
      terr.alerts.length === 11, terr.segments.length);
    var emptyT = P._buildTerrainAlerts([{ fromKm: 0, toKm: 5, wayId: 11 }], tags);
    ok('v1.39.0 avvisi del terreno: nessun tag critico → stato ok senza avvisi', emptyT.status === 'ok' && emptyT.alerts.length === 0 && emptyT.segments.length === 0);

    var tbOk = TP.Report.terrainBlockHtml({ route: { terrain: { status: 'ok', alerts: [
      { index: 0, type: 'ford', severity: 'warn', detail: null, km: 0.3, segments: [{ fromKm: 1, toKm: 1.3 }] },
      { index: 1, type: 'sac_scale', severity: 'info', detail: 'mountain_hiking', km: 1, segments: [{ fromKm: 2, toKm: 3 }] }
    ], segments: [] } } });
    ok('v1.39.0 blocco sezione 3: avvisi presenti, toggle attivo non premuto, righe pulsanti con label e km',
      tbOk.indexOf('id="btnTerrainProfile"') >= 0 && tbOk.indexOf('disabled') < 0 && tbOk.indexOf('aria-pressed="false"') >= 0 &&
      tbOk.indexOf('data-alert-index="0"') >= 0 && tbOk.indexOf('data-alert-index="1"') >= 0 &&
      tbOk.indexOf('Guado') >= 0 && tbOk.indexOf('Sentiero escursionistico (sac_scale: mountain_hiking)') >= 0 &&
      tbOk.indexOf('terrain-item is-warn') >= 0 && tbOk.indexOf('terrain-item is-info') >= 0,
      tbOk.slice(0, 380));
    var tbEmpty = TP.Report.terrainBlockHtml({ route: { terrain: { status: 'ok', alerts: [], segments: [] } } });
    ok('v1.39.0 blocco sezione 3: nessun avviso → toggle presente ma disabilitato con motivo',
      tbEmpty.indexOf('id="btnTerrainProfile"') >= 0 && /id="btnTerrainProfile"[^>]*disabled/.test(tbEmpty) &&
      tbEmpty.indexOf('Nessun avviso del terreno da mostrare sul profilo') >= 0 && tbEmpty.indexOf('Nessun avviso del terreno rilevato.') >= 0);
    var tbUn = TP.Report.terrainBlockHtml({ route: { terrain: { status: 'unavailable', alerts: [], segments: [] } } });
    ok('v1.39.0 blocco sezione 3: dati OSM non disponibili → toggle disabilitato con motivo diverso e messaggio dedicato',
      tbUn.indexOf('id="btnTerrainProfile"') >= 0 && /id="btnTerrainProfile"[^>]*disabled/.test(tbUn) &&
      tbUn.indexOf('Dati OpenStreetMap non disponibili') >= 0 && tbUn.indexOf('Avvisi del terreno non disponibili') >= 0 &&
      tbUn.indexOf('Nessun avviso del terreno rilevato') < 0);
    var terrainKeys = ['rep.terrain.title', 'rep.terrain.showProfile', 'rep.terrain.hideProfile', 'rep.terrain.disabledEmpty', 'rep.terrain.disabledUnavailable',
      'rep.terrain.empty', 'rep.terrain.unavailable', 'rep.terrain.sourceNote', 'terrain.smoothness', 'terrain.ford', 'terrain.tracktype',
      'terrain.surface_mud', 'terrain.surface_sand', 'terrain.surface_grass', 'terrain.surface_ground', 'terrain.dismount', 'terrain.sac_scale',
      'terrain.seasonal', 'terrain.access_conditional', 'rep.terrain.rowTitle', 'chart.tipTerrain', 'chart.tipTerrains'];
    ok('v1.39.0 chiavi i18n EN/IT degli avvisi del terreno presenti e non vuote',
      terrainKeys.every(function (k) { var d = TP.I18N._dict[k]; return d && typeof d.en === 'string' && d.en.length > 0 && typeof d.it === 'string' && d.it.length > 0; }),
      terrainKeys.filter(function (k) { var d = TP.I18N._dict[k]; return !(d && d.en && d.it); }).join(', '));

    // v1.39.1 – Grafico: bande verticali tratteggiate degli avvisi (a tutta altezza,
    // senza spostare i badge) e tooltip arricchito solo con overlay acceso.
    var cbox = document.createElement('div'); cbox.style.width = '720px'; document.body.appendChild(cbox);
    function cEle(d) { return d <= 500 ? 100 : (d <= 700 ? 100 + (d - 500) * 0.12 : 124); }
    var cpts = []; for (var ci = 0; ci <= 200; ci++) cpts.push({ lat: 45.3, lon: 11.4, ele: cEle(ci * 10), d: ci * 10 });
    var calerts = [
      { index: 0, type: 'ford', severity: 'warn', detail: null, km: 0.5, segments: [{ fromKm: 0.5, toKm: 1.0 }] },
      { index: 1, type: 'surface_mud', severity: 'info', detail: null, km: 0.5, segments: [{ fromKm: 1.0, toKm: 1.5 }] },
      { index: 2, type: 'smoothness', severity: 'warn', detail: 'horrible', km: 0.2, segments: [{ fromKm: 0.6, toKm: 0.8 }] }
    ];
    var croute = {
      points10m: cpts, waypoints: [], dPlus: 24, dPlusPerKm: 8, surfaces: { segments: [] },
      terrain: {
        status: 'ok', alerts: calerts,
        segments: [
          { alertIndex: 0, type: 'ford', severity: 'warn', detail: null, fromKm: 0.5, toKm: 1.0 },
          { alertIndex: 1, type: 'surface_mud', severity: 'info', detail: null, fromKm: 1.0, toKm: 1.5 },
          { alertIndex: 2, type: 'smoothness', severity: 'warn', detail: 'horrible', fromKm: 0.6, toKm: 0.8 }
        ]
      }
    };
    TP.Chart.render(cbox, { route: croute });
    var tipEl = cbox.querySelector('.chart-tooltip');
    function liveOverlay() { return cbox.querySelector('.ec-overlay'); }
    function hoverKm(km) {
      var ov = liveOverlay(), sr = cbox.querySelector('.ec-svg').getBoundingClientRect();
      var xSvg = 56 + (km / 2) * (1000 - 56 - 22), ySvg = 22 + 0.5 * (330 - 22 - 38);
      ov.dispatchEvent(new PointerEvent('pointermove', { clientX: sr.left + xSvg / 1000 * sr.width, clientY: sr.top + ySvg / 330 * sr.height, bubbles: true, pointerId: 5, pointerType: 'mouse', buttons: 0 }));
    }
    function badgeCy() { var b = cbox.querySelector('.ec-steep-badge circle'); return b ? Number(b.getAttribute('cy')) : null; }
    var badgeCy0 = badgeCy();
    var segsOff = cbox.querySelectorAll('.ec-terrain-seg');
    ok('v1.39.1 grafico: overlay spento di default (nessun .ec-terrain-seg né pattern), badge dei tratti ripidi presente',
      segsOff.length === 0 && cbox.querySelectorAll('pattern[id*="Terrain"]').length === 0 && typeof cbox._tpSetTerrainOverlay === 'function' && badgeCy0 !== null,
      'segs ' + segsOff.length + ' cy ' + badgeCy0);
    hoverKm(0.65);
    ok('v1.39.1 tooltip overlay spento: nessuna riga avvisi del terreno',
      !tipEl.hidden && tipEl.querySelector('.tip-terrain') === null && tipEl.textContent.indexOf('Avviso del terreno') < 0,
      tipEl.textContent.slice(0, 80));
    cbox._tpSetTerrainOverlay(true, 0);
    var segsOn = cbox.querySelectorAll('.ec-terrain-seg');
    var segWarn0 = cbox.querySelector('.ec-terrain-seg[data-alert-index="0"]');
    var segInfo1 = cbox.querySelector('.ec-terrain-seg[data-alert-index="1"]');
    var segWarn2 = cbox.querySelector('.ec-terrain-seg[data-alert-index="2"]');
    var tGroup = cbox.querySelector('.ec-terrain-group');
    var tClip = cbox.querySelector('clipPath[id="tpElevGradTerrainClip"] path');
    var tClipD = tClip ? (tClip.getAttribute('d') || '') : '';
    ok('v1.39.1 grafico: overlay acceso → 3 bande con pattern warn/info, ritagliate fino alla linea del profilo (clip TerrainClip), selezione 0, badge fermi',
      segsOn.length === 3 && !!segWarn0 && !!segInfo1 && !!segWarn2 &&
      !!tGroup && tGroup.getAttribute('clip-path') === 'url(#tpElevGradTerrainClip)' &&
      /^M56\.0 22\.0 L978\.0 22\.0 L/.test(tClipD) && tClipD.length > 100 && / Z$/.test(tClipD) &&
      Number(segWarn0.getAttribute('y')) === 22 && Number(segWarn0.getAttribute('height')) === 270 &&
      segWarn0.getAttribute('fill') === 'url(#tpElevGradTerrainWarnSel)' &&
      segInfo1.getAttribute('fill') === 'url(#tpElevGradTerrainInfo)' && segWarn2.getAttribute('fill') === 'url(#tpElevGradTerrainWarn)' &&
      segWarn0.classList.contains('is-selected') && !segInfo1.classList.contains('is-selected') &&
      segWarn0.querySelector('title').textContent.indexOf('Guado') >= 0 &&
      cbox.querySelectorAll('pattern[id*="Terrain"]').length === 4 &&
      Math.abs(badgeCy() - badgeCy0) < 0.01,
      'n ' + segsOn.length + ' fill ' + (segWarn0 && segWarn0.getAttribute('fill')) + ' cy ' + badgeCy0 + '->' + badgeCy());
    cbox._tpSetTerrainOverlay(true, 1);
    var segWarn0b = cbox.querySelector('.ec-terrain-seg[data-alert-index="0"]');
    var segInfo1b = cbox.querySelector('.ec-terrain-seg[data-alert-index="1"]');
    ok('v1.39.1 grafico: selezione avviso 1 → la banda info passa al pattern selezionato e warn torna normale',
      !segWarn0b.classList.contains('is-selected') && segWarn0b.getAttribute('fill') === 'url(#tpElevGradTerrainWarn)' &&
      segInfo1b.classList.contains('is-selected') && segInfo1b.getAttribute('fill') === 'url(#tpElevGradTerrainInfoSel)');
    hoverKm(0.65);
    var tipTerr2 = tipEl.querySelector('.tip-terrain');
    ok('v1.39.1 tooltip overlay acceso: punto con due avvisi (Guado + Fondo molto sconnesso), 2 pallini warn e testo plurale',
      !tipEl.hidden && !!tipTerr2 && tipTerr2.textContent.indexOf('Avvisi del terreno: Guado · Fondo molto sconnesso') >= 0 &&
      tipTerr2.querySelectorAll('.tip-terrain-dot.is-warn').length === 2 && tipTerr2.querySelectorAll('.tip-terrain-dot.is-info').length === 0,
      tipTerr2 && tipTerr2.textContent);
    hoverKm(1.25);
    var tipTerr1 = tipEl.querySelector('.tip-terrain');
    ok('v1.39.1 tooltip overlay acceso: punto con un solo avviso info (Fango), 1 pallino info e testo singolare',
      !!tipTerr1 && tipTerr1.textContent.indexOf('Avviso del terreno: Fango') >= 0 &&
      tipTerr1.querySelectorAll('.tip-terrain-dot.is-info').length === 1 && tipTerr1.querySelectorAll('.tip-terrain-dot.is-warn').length === 0,
      tipTerr1 && tipTerr1.textContent);
    hoverKm(0.2);
    ok('v1.39.1 tooltip overlay acceso: punto senza avvisi → nessuna riga terreno',
      !tipEl.hidden && tipEl.querySelector('.tip-terrain') === null && tipEl.textContent.indexOf('Avviso del terreno') < 0,
      tipEl.textContent.slice(0, 80));
    hoverKm(0.65);
    cbox._tpSetTerrainOverlay(true, 2);
    ok('v1.39.1 selezione altro avviso con overlay acceso: tooltip torna nascosto e banda selezionata aggiornata',
      tipEl.hidden && cbox.querySelectorAll('.ec-terrain-seg.is-selected').length === 1 &&
      cbox.querySelector('.ec-terrain-seg.is-selected').getAttribute('data-alert-index') === '2');
    cbox._tpSetTerrainOverlay(false);
    hoverKm(0.65);
    ok('v1.39.1 overlay spento: nessun segmento/pattern e tooltip di nuovo senza riga avvisi',
      cbox.querySelectorAll('.ec-terrain-seg').length === 0 && cbox.querySelectorAll('pattern[id*="Terrain"]').length === 0 &&
      !tipEl.hidden && tipEl.querySelector('.tip-terrain') === null && Math.abs(badgeCy() - badgeCy0) < 0.01);
    cbox._tpSetTerrainOverlay(true, 0);
    cbox.querySelector('[data-zoom="in"]').click();
    var segsZoom = cbox.querySelectorAll('.ec-terrain-seg');
    ok('v1.39.1 zoom con overlay acceso: bande presenti, ritagliate nell\'area del grafico e fino alla linea del profilo (TerrainClip aggiornato)',
      segsZoom.length >= 1 && Array.prototype.every.call(segsZoom, function (r) {
        var x = Number(r.getAttribute('x')), w = Number(r.getAttribute('width'));
        return x >= 56 - 0.1 && x + w <= 978 + 1.1 && Number(r.getAttribute('height')) === 270;
      }) && !!cbox.querySelector('.ec-terrain-group[clip-path="url(#tpElevGradTerrainClip)"]') &&
      !!cbox.querySelector('clipPath[id="tpElevGradTerrainClip"] path'), segsZoom.length);
    cbox._tpChartCleanup && cbox._tpChartCleanup(); cbox.parentNode.removeChild(cbox);
  })();

  async function runAsyncV1390() {
    section('v1.39.0 - Avvisi del terreno: provider OSM, computeTerrainAlerts, cache');
    var P = TP.Planner, PR = TP.Providers;
    var origFetch = window.fetch, origOsmInterval = C.timing.osmInterval;
    try {
      PR._resetSessionCache();
      C.timing.osmInterval = 0;
      var calls = [];
      var xml = '<osm><way id="501"><tag k="smoothness" v="horrible"/><tag k="mtb:scale" v="2"/></way><way id="502"><tag k="ford" v="yes"/></way><way id="503"><tag k="highway" v="residential"/></way></osm>';
      window.fetch = function (url) {
        calls.push(String(url));
        return Promise.resolve({ ok: true, status: 200, headers: { get: function () { return null; } }, text: function () { return Promise.resolve(xml); } });
      };
      var tags = await PR.OSM.wayTags(['501', '502', '503']);
      ok('v1.39.0 OSM.wayTags: batch unico, tag multipli e cache di sessione',
        calls.length === 1 && tags['501'] && tags['501'].smoothness === 'horrible' && tags['501'].mtbScale === 'S2' &&
        tags['502'] && tags['502'].ford === 'yes' && tags['503'] && tags['503'].smoothness === null && PR._cacheStats().osmWays === 3,
        'calls ' + calls.length + ' cache ' + PR._cacheStats().osmWays);
      var grades = await PR.OSM.mtbScale(['501', '502', '503']);
      ok('v1.39.0 OSM.mtbScale riusa la cache di wayTags senza nuove richieste',
        calls.length === 1 && grades['501'] === 'S2' && grades['502'] === null && grades['503'] === null, 'calls ' + calls.length);

      var result = {
        route: { km: 3, rideType: 'loop', points10m: [{ lat: 45, lon: 11, d: 0 }, { lat: 45, lon: 11.001, d: 3000 }], rawPoints: [], terrain: null },
        _editRes: { stats: { waySegments: [{ fromKm: 0, toKm: 1, wayId: '501' }, { fromKm: 1, toKm: 2, wayId: '502' }, { fromKm: 2, toKm: 3, wayId: '503' }] } }
      };
      var terr = await P.computeTerrainAlerts(result);
      ok('v1.39.0 computeTerrainAlerts: usa waySegments + OSM.wayTags, popola route.terrain con 2 avvisi',
        terr.status === 'ok' && result.route.terrain === terr && result._terrainComputed === true && terr.alerts.length === 2 &&
        terr.alerts[0].type === 'smoothness' && terr.alerts[0].severity === 'warn' && Math.abs(terr.alerts[0].km - 1) < 1e-6 &&
        terr.alerts[1].type === 'ford' && terr.alerts[1].severity === 'warn' && calls.length === 1,
        JSON.stringify({ st: terr.status, n: terr.alerts.length, calls: calls.length }));
      var terr2 = await P.computeTerrainAlerts(result);
      ok('v1.39.0 computeTerrainAlerts: seconda chiamata sullo stesso risultato → cache, nessuna nuova richiesta',
        terr2 === terr && calls.length === 1, 'calls ' + calls.length);

      // fallback Valhalla per waySegments (risultato senza stats.waySegments)
      var origWS = PR.Valhalla.waySegments;
      try {
        PR.Valhalla.waySegments = function () { return Promise.resolve([{ fromKm: 0, toKm: 1, wayId: '501' }]); };
        var resV = { route: { km: 1, rideType: 'loop', points10m: [{ lat: 45, lon: 11, d: 0 }, { lat: 45, lon: 11.001, d: 1000 }], rawPoints: [], terrain: null }, _editRes: { stats: { waySegments: [] } } };
        var terrV = await P.computeTerrainAlerts(resV);
        ok('v1.39.0 computeTerrainAlerts: senza waySegments chiede Valhalla.waySegments e riusa i tag OSM in cache',
          terrV.status === 'ok' && terrV.alerts.length === 1 && terrV.alerts[0].type === 'smoothness' && calls.length === 1,
          JSON.stringify({ st: terrV.status, n: terrV.alerts.length, calls: calls.length }));
        PR.Valhalla.waySegments = function () { return Promise.resolve(null); };
        var resU = { route: { km: 1, rideType: 'loop', points10m: [{ lat: 45, lon: 11, d: 0 }, { lat: 45, lon: 11.001, d: 1000 }], rawPoints: [], terrain: null }, _editRes: { stats: { waySegments: [] } } };
        var terrU = await P.computeTerrainAlerts(resU);
        ok('v1.39.0 computeTerrainAlerts: way non disponibili → status unavailable, nessun avviso',
          terrU.status === 'unavailable' && terrU.alerts.length === 0 && resU.route.terrain === terrU);
      } finally { PR.Valhalla.waySegments = origWS; }

      // OSM.wayTags in errore → unavailable
      var origWT = PR.OSM.wayTags;
      try {
        PR.OSM.wayTags = function () { return Promise.reject(new Error('OSM down')); };
        var resE = { route: { km: 1, rideType: 'loop', points10m: [{ lat: 45, lon: 11, d: 0 }, { lat: 45, lon: 11.001, d: 1000 }], rawPoints: [], terrain: null }, _editRes: { stats: { waySegments: [{ fromKm: 0, toKm: 1, wayId: '999' }] } } };
        var terrE = await P.computeTerrainAlerts(resE);
        ok('v1.39.0 computeTerrainAlerts: OSM.wayTags in errore → status unavailable senza eccezioni',
          terrE.status === 'unavailable' && terrE.alerts.length === 0 && resE.route.terrain === terrE);
      } finally { PR.OSM.wayTags = origWT; }
    } finally {
      window.fetch = origFetch;
      C.timing.osmInterval = origOsmInterval;
      PR._resetSessionCache();
    }
  }

  section('v1.40.0 - File locale itinerario: snapshot, validazione, ripristino');
  (function () {
    var IF = TP.ItineraryFile, PR = TP.Providers;
    var PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    function makeSample() {
      var pts = [], raw = [];
      for (var i = 0; i <= 100; i++) {
        var d = i * 10;
        var ele = 100 + (d <= 500 ? d * 0.04 : 20);
        var p = { lat: 45.3 + i * 0.00002, lon: 11.4 + i * 0.00001, ele: ele, d: d };
        pts.push(p);
        raw.push({ lat: p.lat, lon: p.lon, ele: ele });
      }
      var waypoints = [
        { seq: 1, kind: 'start', km: 0, lat: pts[0].lat, lon: pts[0].lon, ele: 100, name: 'Partenza', zone: null },
        { seq: 2, kind: 'via', km: 0.5, lat: pts[50].lat, lon: pts[50].lon, ele: 120, name: 'Passaggio', zone: 'Zona Test' },
        { seq: 3, kind: 'end', km: 1, lat: pts[100].lat, lon: pts[100].lon, ele: 120, name: 'Partenza', zone: null }
      ];
      var alerts = [
        { index: 0, type: 'smoothness', severity: 'warn', detail: 'horrible', km: 0.2, segments: [{ fromKm: 0.2, toKm: 0.4 }] },
        { index: 1, type: 'ford', severity: 'warn', detail: null, km: 0.2, segments: [{ fromKm: 0.4, toKm: 0.6 }] },
        { index: 2, type: 'surface_mud', severity: 'info', detail: null, km: 0.2, segments: [{ fromKm: 0.6, toKm: 0.8 }] }
      ];
      var terrain = { status: 'ok', alerts: alerts, segments: [
        { alertIndex: 0, type: 'smoothness', severity: 'warn', detail: 'horrible', fromKm: 0.2, toKm: 0.4 },
        { alertIndex: 1, type: 'ford', severity: 'warn', detail: null, fromKm: 0.4, toKm: 0.6 },
        { alertIndex: 2, type: 'surface_mud', severity: 'info', detail: null, fromKm: 0.6, toKm: 0.8 }
      ] };
      var waySegments = [{ fromKm: 0, toKm: 0.4, wayId: '101' }, { fromKm: 0.4, toKm: 0.6, wayId: '102' }, { fromKm: 0.6, toKm: 1, wayId: '103' }];
      var editRes = {
        lengthM: 1000, lengthKm: 1, durationS: 300, filteredAscent: 20, plainAscent: 20, points: raw,
        stats: {
          pavedKm: 1, unpavedKm: 0, otherKm: 0, pavedRatio: 1, unpavedRatio: 0, otherRatio: 0,
          busyRatio: 0, mediumRatio: 0, quietRatio: 1, cyclewayRatio: 0, cycleNetRatio: 0,
          surfaces: { asphalt: 1 }, highways: { residential: 1 },
          surfaceSegments: [{ fromKm: 0, toKm: 1, cat: 'paved' }],
          trafficSegments: [{ fromKm: 0, toKm: 1, cls: 'quiet', cyc: 0, net: 0, track: 0, highway: 'residential' }],
          mtbScaleSegments: [{ fromKm: 0, toKm: 0.5, grade: 'S1' }, { fromKm: 0.5, toKm: 1, grade: 'S2' }],
          waySegments: waySegments, mtbScaleLookup: 'ok'
        },
        _engine: 'brouter'
      };
      var route = {
        rideType: 'loop', km: 1, lengthM: 1000, durationMin: 5, dPlus: 20, dPlusPerKm: 20, auxGain: 20, eleMin: 100, eleMax: 120,
        difficultyKey: 'medio', requestedDifficultyKey: 'medio', orientation: 'CW', directionLabel: 'orario',
        score: 80, breakdown: { total: 80 }, rawPoints: raw, points10m: pts,
        surfaces: { pavedKm: 1, unpavedKm: 0, otherKm: 0, pavedPct: 100, unpavedPct: 0, otherPct: 0, detail: { asphalt: 1 }, segments: [{ fromKm: 0, toKm: 1, cat: 'paved' }] },
        traffic: { busyKm: 0, busyPct: 0, mediumKm: 0, mediumPct: 0, quietPct: 100, cyclewayPct: 0, cycleNetPct: 0, highways: { residential: 1 } },
        zones: [{ name: 'Colli Test', kmInside: 1, pct: 100 }],
        geometry: TP.Geo.analyzeGeometry(pts, { simplifyStepM: TP.CONFIG.planner.geometrySimplifyStepM }),
        anchors: [{ sector: 0, ring: 0, lat: 45.3, lon: 11.4 }], cleanup: null, cleanPriority: null,
        techScale: { applicable: true, available: true, reason: null, engine: 'brouter', source: 'osm-way-tags', allowedScales: ['S0', 'S1'], totalKm: 1, classifiedKm: 1, unclassifiedKm: 0, segments: [{ fromKm: 0, toKm: 1, grade: 'S1' }], kmByGrade: { S0: 0, S1: 1, S2: 0, S3: 0, S4: 0, S5: 0, S6: 0, ND: 0 } },
        scaleLimit: { allowed: ['S0', 'S1'], verified: true, status: 'ok' },
        engine: 'brouter', fallbackUsed: false, engineSwitched: false, brouterResumes: 0,
        waypoints: waypoints, validations: { distanceWithinTolerance: true, closedLoop: true, waypointsSpacingOk: true, warnings: [] },
        terrain: terrain
      };
      return {
        input: { refText: 'Partenza', destText: '', zoneText: 'Colli Test', bikeType: 'gravel', distanceKm: 60, difficulty: 'medio', rideType: 'loop', techScaleAllowed: ['S0', 'S1'], cleanSpurs: true },
        rideType: 'loop', ref: { name: 'Partenza', lat: pts[0].lat, lon: pts[0].lon }, dest: null,
        zones: [{ name: 'Colli Test', lat: 45.3, lon: 11.4, bbox: { w: 11, e: 12, n: 46, s: 45 } }],
        notices: [{ type: 'compat-distance-loaded', requestedKm: 60, actualKm: 1, distanceKm: 1 }],
        profile: TP.CONFIG.profiles.gravel, requestedBand: TP.CONFIG.difficulty.medio,
        route: route, _editRes: editRes, _baseNotices: []
      };
    }
    function mapOpts() { return { dataUrl: PNG, width: 1400, height: 1000, attribution: 'OSM test', tileSource: 'relief-test' }; }
    PR._resetSessionCache();
    PR.OSM._seedWayTags({ '101': { smoothness: 'horrible' }, '102': { ford: 'yes' }, '103': {} });
    var base = makeSample();
    var snapOpts = { map: mapOpts(), savedAt: '2026-12-24T10:00:00.000Z', form: { customBikeName: '', customBikePct: '' } };
    var snapObj = IF.buildSnapshot(base, snapOpts);
    ok('v1.40.0 snapshot: formato/versione/data, punti compatti, mappa PNG e wayTags inclusi',
      snapObj.format === IF.FORMAT && snapObj.schemaVersion === 2 && snapObj.appVersion === TP.CONFIG.version &&
      snapObj.savedAt === '2026-12-24T10:00:00.000Z' && !!snapObj.disclaimer &&
      Array.isArray(snapObj.route.points) && snapObj.route.points.length === 101 && Array.isArray(snapObj.route.points[0]) && snapObj.route.points[0].length === 4 &&
      snapObj.map.dataUrl === PNG && snapObj.map.width === 1400 && snapObj.map.attribution === 'OSM test' &&
      snapObj.wayTags && snapObj.wayTags['101'] && snapObj.wayTags['101'].smoothness === 'horrible' && snapObj.wayTags['102'].ford === 'yes' &&
      snapObj.input.refText === 'Partenza' && snapObj.input.distanceKm === 60 && snapObj.route.waypoints.length === 3,
      JSON.stringify({ p: snapObj.route && snapObj.route.points && snapObj.route.points.length, wt: snapObj.wayTags && Object.keys(snapObj.wayTags) }));
    var text = JSON.stringify(snapObj);
    var parsed = IF.parse(text);
    ok('v1.40.0 parse: round-trip di input, punti, passaggi, terreno, scala S, editRes e mappa',
      parsed.format === IF.FORMAT && parsed.schemaVersion === 2 && parsed.savedAt === '2026-12-24T10:00:00.000Z' &&
      parsed.input.bikeType === 'gravel' && parsed.input.distanceKm === 60 && parsed.input.techScaleAllowed.length === 2 &&
      parsed.route.points.length === 101 && Math.abs(parsed.route.points[100].d - 1000) < 0.01 && Math.abs(parsed.route.points[50].lat - base.route.points10m[50].lat) < 1e-7 &&
      parsed.route.waypoints.length === 3 && parsed.route.waypoints[1].name === 'Passaggio' && parsed.route.waypoints[1].zone === 'Zona Test' &&
      parsed.route.terrain.status === 'ok' && parsed.route.terrain.alerts.length === 3 && parsed.route.terrain.alerts[0].type === 'smoothness' &&
      parsed.route.terrain.alerts[1].type === 'ford' && parsed.route.terrain.alerts[2].type === 'surface_mud' && parsed.route.terrain.segments.length === 3 &&
      parsed.route.terrain.segments[1].alertIndex === 1 && parsed.route.techScale.available === true && parsed.route.techScale.segments.length === 1 &&
      parsed.editRes && parsed.editRes.stats.waySegments.length === 3 && parsed.editRes.points.length === 101 &&
      parsed.map.dataUrl === PNG && parsed.wayTags['101'].smoothness === 'horrible',
      JSON.stringify({ pts: parsed.route.points.length, al: parsed.route.terrain.alerts.length, ed: parsed.editRes && parsed.editRes.stats.waySegments.length }));
    ok('v1.40.0 parse: superfici, traffico, zone, avvisi e validazioni conservati',
      parsed.route.surfaces.segments.length === 1 && parsed.route.surfaces.pavedPct === 100 && parsed.route.traffic.quietPct === 100 &&
      parsed.route.zones.length === 1 && parsed.route.zones[0].name === 'Colli Test' && parsed.route.scaleLimit.allowed.join(',') === 'S0,S1' &&
      parsed.route.validations.closedLoop === true && parsed.notices.length === 1 && parsed.notices[0].type === 'compat-distance-loaded');

    // load: ricostruzione risultato, cache OSM seminata, etichette dalla lingua/config corrente
    PR._resetSessionCache();
    var oldDiffLabel = TP.CONFIG.difficulty.medio.label, oldDirLabel = TP.CONFIG.strings.directions.CW;
    TP.CONFIG.difficulty.medio.label = 'TEST-DIFF';
    TP.CONFIG.strings.directions.CW = 'TEST-DIR';
    var loaded;
    try { loaded = IF.load(text); } finally {
      TP.CONFIG.difficulty.medio.label = oldDiffLabel;
      TP.CONFIG.strings.directions.CW = oldDirLabel;
    }
    var lr = loaded.result, lroute = lr.route;
    ok('v1.40.0 load: risultato pronto, geometria ricalcolata, terreno in cache e wayTags seminati',
      lr.route.geometry && lr.route.geometry.orientation && lr.route.points10m.length === 101 &&
      Math.abs(lr.route.points10m[100].d - 1000) < 0.01 && lroute.terrain && lroute.terrain.status === 'ok' && lroute.terrain.alerts.length === 3 &&
      lr._terrainComputed === true && lr._importedSnapshot.savedAt === '2026-12-24T10:00:00.000Z' &&
      lroute.terrain.alerts[0].type === 'smoothness' && lroute.terrain.segments.length === 3 &&
      lr._editRes && lr._editRes.stats.waySegments.length === 3 && lr.route.rawPoints.length === 101 &&
      PR._cacheStats().osmWays === 3 && lroute.surfaces.segments.length === 1 && lroute.traffic.highways.residential === 1,
      JSON.stringify({ g: !!lr.route.geometry, t: lroute.terrain && lroute.terrain.status, cache: PR._cacheStats().osmWays }));
    ok('v1.40.0 load: etichette difficoltà e senso ricavate dal profilo/config corrente (non dal file)',
      lroute.difficultyLabel === 'TEST-DIFF' && lroute.directionLabel === 'TEST-DIR' && lroute.requestedDifficultyLabel === 'TEST-DIFF' &&
      lr.profile === TP.CONFIG.profiles.gravel && lr.requestedBand === TP.CONFIG.difficulty.medio,
      lroute.difficultyLabel + '/' + lroute.directionLabel);

    // profilo personalizzato ricostruito
    var customBase = makeSample();
    customBase.input.bikeType = 'custom';
    customBase.input.techScaleAllowed = [];
    customBase.profile = TP.CONFIG.buildCustomProfile({ name: 'Bici Test', unpavedPct: 30 });
    customBase.route.scaleLimit.allowed = [];
    var customSnap = IF.buildSnapshot(customBase, { map: mapOpts(), form: { customBikeName: 'Bici Test', customBikePct: '30' } });
    var customLoaded = IF.load(JSON.stringify(customSnap));
    ok('v1.40.0 load: bici personalizzata ricostruita con nome e sterrato ideale',
      customLoaded.result.profile.custom === true && customLoaded.result.profile.label === 'Bici Test' &&
      customLoaded.result.profile.unpavedPct === 30 && customLoaded.result.input.bikeType === 'custom' &&
      customSnap.form.customBikeName === 'Bici Test' && customSnap.form.customBikePct === '30',
      JSON.stringify({ l: customLoaded.result.profile.label, p: customLoaded.result.profile.unpavedPct }));

    // itinerario solo andata (senza editRes)
    var pointBase = makeSample();
    pointBase.rideType = 'point'; pointBase.input.rideType = 'point'; pointBase.input.destText = 'Arrivo';
    pointBase.dest = { name: 'Arrivo', lat: 45.4, lon: 11.5 };
    pointBase.route.rideType = 'point';
    pointBase.route.waypoints[2] = { seq: 3, kind: 'end', km: 1, lat: 45.4, lon: 11.5, ele: 120, name: 'Arrivo', zone: null };
    pointBase._editRes = null;
    var pointSnap = IF.buildSnapshot(pointBase, { map: mapOpts() });
    var pointLoaded = IF.load(JSON.stringify(pointSnap));
    ok('v1.40.0 solo andata: destinazione, waypoint finale e nessun editRes conservati',
      pointSnap.input.destText === 'Arrivo' && pointLoaded.result.rideType === 'point' &&
      pointLoaded.result.dest && pointLoaded.result.dest.name === 'Arrivo' &&
      pointLoaded.result.route.waypoints[2].kind === 'end' && pointLoaded.result.route.waypoints[2].name === 'Arrivo' &&
      pointLoaded.result._editRes === null && pointLoaded.result.route.points10m.length === 101,
      JSON.stringify({ rt: pointLoaded.result.rideType, dest: pointLoaded.result.dest && pointLoaded.result.dest.name }));

    // validazione file non validi
    function failCode(txt) { try { IF.parse(txt); return null; } catch (e) { return e && e.code; } }
    function mod(fn) { var c = JSON.parse(text); fn(c); return JSON.stringify(c); }
    ok('v1.40.0 validazione: JSON corrotto, formato errato, versione futura, dati mancanti',
      failCode('{non-json') === 'invalid' && failCode('null') === 'invalid' && failCode('{}') === 'format' &&
      failCode(mod(function (c) { c.format = 'altro'; })) === 'format' &&
      failCode(mod(function (c) { c.schemaVersion = 3; })) === 'newer' &&
      failCode(mod(function (c) { c.schemaVersion = 0; })) === 'format' &&
      failCode(mod(function (c) { delete c.savedAt; })) === 'missing' &&
      failCode(mod(function (c) { delete c.route; })) === 'missing' &&
      failCode(mod(function (c) { delete c.input; })) === 'missing');
    ok('v1.40.0 validazione: traccia/waypoint/mappa/modifica manici non validi',
      failCode(mod(function (c) { c.route.points[0][0] = 200; })) === 'points' &&
      failCode(mod(function (c) { c.route.points = [[1, 2, 3, 4]]; })) === 'points' &&
      failCode(mod(function (c) { c.route.waypoints = []; })) === 'missing' &&
      failCode(mod(function (c) { c.route.waypoints[0].lat = 'x'; })) === 'missing' &&
      failCode(mod(function (c) { c.map.dataUrl = 'http://example.test/map.png'; })) === 'map' &&
      failCode(mod(function (c) { c.map.width = 0; })) === 'map' &&
      failCode(mod(function (c) { delete c.editRes; })) === 'missing' &&
      failCode(mod(function (c) { c.editRes.stats.waySegments = 'x'; })) === 'missing');
    var evilText = text.replace('"input":{', '"input":{"__proto__":{"polluted":true},');
    var evilLoaded = IF.load(evilText);
    ok('v1.40.0 validazione: chiave __proto__ ignorata, nessun inquinamento di prototipo',
      ({}).polluted === undefined && evilLoaded.result.input && evilLoaded.result.input.bikeType === 'gravel' &&
      evilLoaded.result.input.refText === 'Partenza');
    ok('v1.40.0 file serializzato: JSON senza funzioni, dimensione contenuta',
      typeof text === 'string' && text.length > 1000 && text.length < 500000 && text.indexOf('function') < 0, text.length);

    // sezione 5: blocco file locale con i due pulsanti
    var html5 = TP.Report.htmlGPX(base, { gpxSizeBytes: 1200, kmlSizeBytes: 400, kmlFullSizeBytes: 5000, kmlPoints: 20, kmlFullPoints: 101 });
    ok('v1.40.0 sezione 5: blocco file locale con Salva itinerario e Apri itinerario',
      html5.indexOf('itinerary-io-output') >= 0 && html5.indexOf('data-itinerary-action="export"') >= 0 && html5.indexOf('data-itinerary-action="import"') >= 0 &&
      html5.indexOf(TP.I18N.t('itinerary.save')) >= 0 && html5.indexOf(TP.I18N.t('itinerary.open')) >= 0 &&
      html5.indexOf(TP.I18N.t('itinerary.boxNote')) >= 0 && html5.indexOf('data-itinerary-feedback') >= 0);
    var itKeys = ['itinerary.boxTitle', 'itinerary.boxSub', 'itinerary.boxNote', 'itinerary.save', 'itinerary.open',
      'itinerary.saveTitle', 'itinerary.openTitle', 'itinerary.importing', 'itinerary.fileType', 'itinerary.exported', 'itinerary.cancelled', 'itinerary.imported',
      'itinerary.importNoticeTitle', 'itinerary.importNoticeBody', 'itinerary.fileDisclaimer',
      'itinerary.err.invalid', 'itinerary.err.format', 'itinerary.err.newer', 'itinerary.err.tooBig', 'itinerary.err.missing',
      'itinerary.err.points', 'itinerary.err.map', 'itinerary.err.read', 'itinerary.err.export'];
    ok('v1.40.0 chiavi i18n EN/IT del file itinerario presenti e non vuote',
      itKeys.every(function (k) { var d = TP.I18N._dict[k]; return d && typeof d.en === 'string' && d.en.length > 0 && typeof d.it === 'string' && d.it.length > 0; }),
      itKeys.filter(function (k) { var d = TP.I18N._dict[k]; return !(d && d.en && d.it); }).join(', '));

    // v1.41.0 – schema 2: manovre di svolta nel file itinerario, compatibilità con schema 1
    var turnBase = makeSample();
    turnBase.route.maneuvers = [
      { d: 0, lat: turnBase.route.points10m[0].lat, lon: turnBase.route.points10m[0].lon, type: 'start', street: 'Via Partenza', exit: null },
      { d: 0.5, lat: turnBase.route.points10m[50].lat, lon: turnBase.route.points10m[50].lon, type: 'right', street: 'Via Destra', exit: null },
      { d: 0.8, lat: turnBase.route.points10m[80].lat, lon: turnBase.route.points10m[80].lon, type: 'roundabout', street: 'Via Rotonda', exit: 2 },
      { d: 1, lat: turnBase.route.points10m[100].lat, lon: turnBase.route.points10m[100].lon, type: 'finish', street: '', exit: null }
    ];
    turnBase.route.maneuversSource = 'valhalla';
    var turnSnap = IF.buildSnapshot(turnBase, snapOpts);
    var turnText = JSON.stringify(turnSnap);
    var turnParsed = IF.parse(turnText);
    var turnLoaded = IF.load(turnText);
    ok('v1.41.0 schema 2: manovre e fonte salvate e ripristinate nel file itinerario',
      turnSnap.schemaVersion === 2 && turnSnap.route.maneuvers.length === 4 && turnSnap.route.maneuversSource === 'valhalla' &&
      turnParsed.route.maneuvers.length === 4 && turnParsed.route.maneuvers[1].type === 'right' && turnParsed.route.maneuvers[1].street === 'Via Destra' &&
      turnParsed.route.maneuvers[2].type === 'roundabout' && turnParsed.route.maneuvers[2].exit === 2 &&
      turnLoaded.result.route.maneuvers.length === 4 && turnLoaded.result.route.maneuversSource === 'valhalla' &&
      turnLoaded.result._importedSnapshot.schemaVersion === 2,
      JSON.stringify({ n: turnSnap.route.maneuvers && turnSnap.route.maneuvers.length, src: turnSnap.route.maneuversSource }));

    var oldObj = JSON.parse(turnText);
    oldObj.schemaVersion = 1;
    delete oldObj.route.maneuvers;
    delete oldObj.route.maneuversSource;
    var oldText = JSON.stringify(oldObj);
    var oldParsed = IF.parse(oldText);
    var oldLoaded = IF.load(oldText);
    var origFetchOld = window.fetch;
    var oldFetchCalls = 0;
    window.fetch = function () { oldFetchCalls++; return Promise.reject(new Error('rete non disponibile')); };
    var oldCues;
    try { oldCues = TP.TurnCues.ensureOffline(oldLoaded.result); } finally { window.fetch = origFetchOld; }
    ok('v1.41.0 schema 1: file precedente ancora accettato, manovre ricavate dalla geometria offline senza rete',
      oldParsed.schemaVersion === 1 && oldParsed.route.maneuvers.length === 0 && oldLoaded.result._importedSnapshot.schemaVersion === 1 &&
      oldFetchCalls === 0 && oldCues.length >= 2 && oldLoaded.result.route.maneuversSource === 'geometry' &&
      oldCues[0].type === 'start' && oldCues[oldCues.length - 1].type === 'finish',
      JSON.stringify({ cues: oldCues.length, src: oldLoaded.result.route.maneuversSource, fetch: oldFetchCalls }));

    ok('v1.41.0 schema 2: manovre non valide rifiutate con errore chiaro',
      failCode(mod(function (c) { c.route.maneuvers = 'x'; })) === 'missing' &&
      failCode(mod(function (c) { c.route.maneuvers = [{ d: 0, lat: 45.3, lon: 11.4, type: 'fly', street: '', exit: null }]; })) === 'missing' &&
      failCode(mod(function (c) { c.route.maneuvers = [{ d: 'x', lat: 45.3, lon: 11.4, type: 'left', street: '', exit: null }]; })) === 'missing' &&
      failCode(mod(function (c) { c.route.maneuvers = [{ d: 0.2, lat: 200, lon: 11.4, type: 'left', street: '', exit: null }]; })) === 'missing' &&
      failCode(mod(function (c) { c.route.maneuvers = [{ d: 0.2, lat: 45.3, lon: 11.4, type: 'left', street: '', exit: 99 }]; })) === 'missing');
    PR._resetSessionCache();
  })();

  async function runAsyncV1400() {
    section('v1.40.0 - File locale itinerario: cache OSM e avvisi offline');
    var PR = TP.Providers, P = TP.Planner;
    var origFetch = window.fetch;
    try {
      PR._resetSessionCache();
      PR.OSM._seedWayTags({ '201': { smoothness: 'bad' }, '202': { ford: 'yes' }, '203': { surface: 'mud' } });
      var snap = PR.OSM._wayTagsSnapshot(['201', '202', '203', '999', 'bad']);
      var snapOk = snap['201'] && snap['201'].smoothness === 'bad' && snap['202'] && snap['202'].ford === 'yes' &&
        snap['203'] && snap['203'].surface === 'mud' && !snap['999'] && !snap['bad'];
      PR._resetSessionCache();
      var fetchCalls = 0;
      window.fetch = function () { fetchCalls++; return Promise.reject(new Error('rete non disponibile')); };
      var seeded = PR.OSM._seedWayTags(snap);
      var pts = []; for (var i = 0; i <= 200; i++) pts.push({ lat: 45.3, lon: 11.4, d: i * 10 });
      var res = {
        route: { km: 2, rideType: 'loop', points10m: pts, rawPoints: [], terrain: null },
        _editRes: { stats: { waySegments: [{ fromKm: 0, toKm: 0.7, wayId: '201' }, { fromKm: 0.7, toKm: 1.4, wayId: '202' }, { fromKm: 1.4, toKm: 2, wayId: '203' }] } }
      };
      var terr = await P.computeTerrainAlerts(res);
      ok('v1.40.0 cache OSM: snapshot dei soli way usati, seed e ricalcolo avvisi offline senza fetch',
        snapOk && seeded === 3 && fetchCalls === 0 && terr.status === 'ok' && terr.alerts.length === 3 &&
        terr.alerts[0].type === 'smoothness' && terr.alerts[0].severity === 'warn' &&
        terr.alerts[1].type === 'ford' && terr.alerts[2].type === 'surface_mud' &&
        res.route.terrain === terr && res._terrainComputed === true,
        JSON.stringify({ snapOk: snapOk, seeded: seeded, fetch: fetchCalls, status: terr.status, n: terr.alerts.length }));
      var terr2 = await P.computeTerrainAlerts(res);
      ok('v1.40.0 cache OSM: seconda chiamata usa _terrainComputed senza nuove richieste', terr2 === terr && fetchCalls === 0);
    } finally {
      window.fetch = origFetch;
      PR._resetSessionCache();
    }
  }

  /* ---------- v1.41.0: indicazioni di svolta e corso TCX ---------- */
  section('v1.41.0 - Indicazioni di svolta, fallback geometrico e corso TCX');
  (function () {
    var TC = TP.TurnCues;
    var lat0 = 45.3, lon0 = 11.4;
    var stepLat = 10 / 111195;
    var stepLon = 10 / (111195 * Math.cos(G.toRad(lat0)));
    var pts = [];
    for (var i = 0; i <= 100; i++) pts.push({ lat: lat0 + i * stepLat, lon: lon0, ele: 100 + i * 0.1, d: i * 10 });
    for (var j = 1; j <= 100; j++) pts.push({ lat: lat0 + 100 * stepLat, lon: lon0 + j * stepLon, ele: 110 + j * 0.1, d: 1000 + j * 10 });
    var wps = [
      { seq: 1, kind: 'start', km: 0, lat: pts[0].lat, lon: pts[0].lon, ele: 100, name: 'Cologna Veneta', zone: null },
      { seq: 2, kind: 'end', km: 2, lat: pts[200].lat, lon: pts[200].lon, ele: 120, name: 'Cologna Veneta', zone: null }
    ];
    var turnResult = {
      rideType: 'loop',
      ref: { name: 'Cologna Veneta' }, profile: { label: 'Gravel' }, input: { rideType: 'loop' },
      route: { km: 2.0, durationMin: 8, dPlus: 12, directionLabel: 'orario', points10m: pts, waypoints: wps }
    };

    var dec = TC._decodePolyline6('_q{kuA_sxvTo}@_|Bn}@~{B');
    ok('v1.41.0 polyline Valhalla: decodifica 3 punti a 6 decimali',
      dec.length === 3 && approx(dec[0].lat, 45.3, 1e-6) && approx(dec[0].lon, 11.4, 1e-6) &&
      approx(dec[1].lat, 45.301, 1e-6) && approx(dec[1].lon, 11.402, 1e-6) &&
      approx(dec[2].lat, 45.3, 1e-6) && approx(dec[2].lon, 11.4, 1e-6),
      JSON.stringify(dec[1]));

    var rd = TC._routeData(turnResult);
    ok('v1.41.0 dati percorso: 201 punti, 2 km normalizzati, proiezione coerente',
      rd && rd.pts.length === 201 && approx(rd.totalKm, 2.0, 1e-6) &&
      Math.abs(TC._projectKm(pts[100].lat, pts[100].lon, rd) - 1.0) < 0.03 &&
      TC._sampleForTrace(rd).length >= 2 && TC._sampleForTrace(rd)[0].lat === pts[0].lat,
      rd ? ('total ' + rd.totalKm.toFixed(3) + ' sample ' + TC._sampleForTrace(rd).length) : 'no rd');

    var geo = TC.fromGeometry(turnResult);
    var geoRights = geo.filter(function (m) { return m.type === 'right'; });
    ok('v1.41.0 fallback geometrico: start, svolta a destra a ~1 km e finish',
      geo.length >= 3 && geo[0].type === 'start' && geo[geo.length - 1].type === 'finish' &&
      geoRights.length >= 1 && Math.abs(geoRights[0].d - 1.0) < 0.08 &&
      geo.every(function (m) { return m.street === '' && m.exit === null; }),
      JSON.stringify(geo.map(function (m) { return m.type + '@' + m.d.toFixed(2); })));

    var origFetch = window.fetch;
    var fetchCalls = 0;
    window.fetch = function () { fetchCalls++; return Promise.reject(new Error('rete non disponibile')); };
    var offCues;
    try { offCues = TC.ensureOffline(turnResult, { recompute: true }); } finally { window.fetch = origFetch; }
    ok('v1.41.0 ensureOffline: geometria, fonte geometry e nessuna richiesta di rete',
      fetchCalls === 0 && offCues.length === geo.length && turnResult.route.maneuversSource === 'geometry' &&
      turnResult.route.maneuvers === offCues && offCues[0].type === 'start' && offCues[offCues.length - 1].type === 'finish',
      JSON.stringify({ cues: offCues.length, fetch: fetchCalls }));

    var fakeTrace = { trip: { legs: [{ shape: '', maneuvers: [
      { type: 1, street_names: ['Via Partenza'], length: 0.2, begin_shape_index: 0 },
      { type: 10, street_names: ['Via Verdi', 'SP1'], length: 0.5, begin_shape_index: 1 },
      { type: 8, street_names: ['Via Verdi'], length: 0.1, begin_shape_index: 2 },
      { type: 26, street_names: ['Via Rotonda'], roundabout_exit_count: 2, roundabout_exit_street_names: ['Via Uscita'], length: 0.2, begin_shape_index: 3 },
      { type: 27, street_names: ['Via Uscita'], length: 0.1, begin_shape_index: 4 },
      { type: 16, street_names: null, length: 0.5, begin_shape_index: 5 },
      { type: 4, street_names: ['Via Fine'], length: 0, begin_shape_index: 6 }
    ] }] } };
    var vc = TC.fromValhalla(fakeTrace, rd);
    ok('v1.41.0 Valhalla: mappa tipi, nomi strada, rotonda con uscita, scarta continue/exit ridondante',
      vc.length === 5 && vc[0].type === 'start' && vc[0].street === 'Via Partenza' &&
      vc[1].type === 'right' && vc[1].d === 0.2 && vc[1].street === 'Via Verdi (SP1)' &&
      vc[2].type === 'roundabout' && vc[2].d === 0.8 && vc[2].exit === 2 && vc[2].street === 'Via Uscita' &&
      vc[3].type === 'slight-left' && vc[3].d === 1.1 && vc[3].street === '' &&
      vc[4].type === 'finish' && vc[4].d === 2.0 && vc[4].street === '',
      JSON.stringify(vc.map(function (m) { return m.type + '@' + m.d + ':' + m.street; })));

    turnResult.route.maneuvers = vc;
    turnResult.route.maneuversSource = 'valhalla';
    var kept = TC.ensureOffline(turnResult);
    ok('v1.41.0 ensureOffline: manovre salvate (schema 2) riutilizzate senza ricalcolo',
      kept.length === 5 && kept[1].street === 'Via Verdi (SP1)' && turnResult.route.maneuversSource === 'valhalla');

    var oldLang = TP.I18N.getLang();
    TP.I18N.setLang('it', { reload: false });
    var itRight = TC.instruction({ type: 'right', street: 'Via Roma', exit: null });
    var itRound = TC.instruction({ type: 'roundabout', street: 'Via Uscita', exit: 2 });
    TP.I18N.setLang('en', { reload: false });
    var enRight = TC.instruction({ type: 'right', street: 'Via Roma', exit: null });
    var enStart = TC.instruction({ type: 'start', street: 'Via Partenza', exit: null });
    TP.I18N.setLang(oldLang, { reload: false });
    ok('v1.41.0 istruzioni localizzate IT/EN con nomi strada e rotonda',
      itRight === 'Svolta a destra su Via Roma' && /uscita 2/.test(itRound) && /Via Uscita/.test(itRound) &&
      enRight === 'Turn right onto Via Roma' && enStart === 'Start on Via Partenza',
      itRight + ' | ' + enRight + ' | ' + itRound);

    TP.I18N.setLang('it', { reload: false });
    var tcx = TC.buildTcx(turnResult, { startTime: '2026-12-27T10:00:00Z' });
    TP.I18N.setLang('en', { reload: false });
    var tcxEn = TC.buildTcx(turnResult, { startTime: '2026-12-27T10:00:00Z' });
    TP.I18N.setLang('it', { reload: false });
    var xdoc = new DOMParser().parseFromString(tcx, 'application/xml');
    var tns = 'http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2';
    ok('v1.41.0 TCX: XML ben formato e namespace TrainingCenterDatabase v2',
      !xdoc.querySelector('parsererror') && xdoc.documentElement.namespaceURI === tns &&
      xdoc.getElementsByTagNameNS(tns, 'Courses').length === 1 && xdoc.getElementsByTagNameNS(tns, 'Course').length === 1,
      (xdoc.querySelector('parsererror') || {}).textContent || '');
    var course = xdoc.getElementsByTagNameNS(tns, 'Course')[0];
    var cname = course.getElementsByTagNameNS(tns, 'Name')[0].textContent;
    var laps = course.getElementsByTagNameNS(tns, 'Lap');
    var trkpts = course.getElementsByTagNameNS(tns, 'Trackpoint');
    var cpEls = course.getElementsByTagNameNS(tns, 'CoursePoint');
    var firstTp = trkpts[0].getElementsByTagNameNS(tns, 'Time')[0].textContent;
    var lastTp = trkpts[trkpts.length - 1].getElementsByTagNameNS(tns, 'Time')[0].textContent;
    var lastDist = parseFloat(trkpts[trkpts.length - 1].getElementsByTagNameNS(tns, 'DistanceMeters')[0].textContent);
    ok('v1.41.0 TCX: nome corso <= 15 caratteri, Lap 480 s / 2000 m, 201 trackpoint con orari sintetici',
      cname.length >= 1 && cname.length <= 15 && laps.length === 1 &&
      approx(parseFloat(laps[0].getElementsByTagNameNS(tns, 'TotalTimeSeconds')[0].textContent), 480, 0.01) &&
      approx(parseFloat(laps[0].getElementsByTagNameNS(tns, 'DistanceMeters')[0].textContent), 2000, 0.1) &&
      trkpts.length === 201 && firstTp === '2026-12-27T10:00:00Z' && lastTp === '2026-12-27T10:08:00Z' &&
      approx(lastDist, 2000, 0.1) && trkpts[0].getElementsByTagNameNS(tns, 'Position').length === 1 &&
      trkpts[0].getElementsByTagNameNS(tns, 'AltitudeMeters').length === 1,
      cname + ' | ' + trkpts.length + ' | ' + firstTp + ' -> ' + lastTp + ' | ' + lastDist);
    var cpList = [];
    var cpValid = true;
    var allowedTypes = { Generic: 1, Left: 1, Right: 1, Straight: 1 };
    for (var c = 0; c < cpEls.length; c++) {
      var nm = cpEls[c].getElementsByTagNameNS(tns, 'Name')[0].textContent;
      var pt = cpEls[c].getElementsByTagNameNS(tns, 'PointType')[0].textContent;
      cpList.push({ name: nm, type: pt, notes: cpEls[c].getElementsByTagNameNS(tns, 'Notes')[0].textContent });
      if (!(nm.length >= 1 && nm.length <= 10) || !allowedTypes[pt]) cpValid = false;
    }
    ok('v1.41.0 TCX: 5 CoursePoint (start, destra, rotonda, leggera sinistra, arrivo) con PointType e Notes',
      cpEls.length === 5 && cpValid &&
      cpList[0].type === 'Generic' && cpList[1].type === 'Right' && cpList[2].type === 'Generic' &&
      cpList[3].type === 'Left' && cpList[4].type === 'Generic' &&
      /Svolta a destra su Via Verdi \(SP1\)/.test(cpList[1].notes) &&
      /uscita 2/.test(cpList[2].notes) && /Via Uscita/.test(cpList[2].notes) &&
      /Arrivo a destinazione/.test(cpList[4].notes) &&
      /Turn right onto Via Verdi \(SP1\)/.test(tcxEn) && /Turn right/.test(tcxEn),
      JSON.stringify(cpList.map(function (x) { return x.name + ':' + x.type; })));

    turnResult.route.maneuvers[1].street = 'Via <Roma> & "Test"';
    var tcxEsc = TC.buildTcx(turnResult, { startTime: '2026-12-27T10:00:00Z' });
    var exdoc = new DOMParser().parseFromString(tcxEsc, 'application/xml');
    var enotes = exdoc.getElementsByTagNameNS(tns, 'CoursePoint')[1].getElementsByTagNameNS(tns, 'Notes')[0].textContent;
    ok('v1.41.0 TCX: escape XML di nomi strada con caratteri speciali',
      !exdoc.querySelector('parsererror') && enotes.indexOf('Via <Roma> & "Test"') >= 0 && tcxEsc.indexOf('&lt;Roma&gt;') >= 0, enotes);
    turnResult.route.maneuvers[1].street = 'Via Verdi (SP1)';

    ok('v1.41.0 TCX: nome file .tcx coerente con gli altri export',
      TP.GPX.fileBaseName(turnResult, 'tcx') === 'TrackablePath_cologna-veneta_anello_2km_gravel.tcx',
      TP.GPX.fileBaseName(turnResult, 'tcx'));

    var tcxKeys = ['rep.dl.tcx', 'rep.dl.tcxTitle', 'rep.tcx.meta', 'rep.tcx.metaGeometry', 'rep.tcx.metaNoCues', 'rep.tcx.note',
      'cue.start', 'cue.startOn', 'cue.finish', 'cue.left', 'cue.right', 'cue.slightLeft', 'cue.slightRight',
      'cue.sharpLeft', 'cue.sharpRight', 'cue.uturn', 'cue.straight', 'cue.roundabout', 'cue.roundaboutExit', 'cue.onto', 'cue.toward'];
    ok('v1.41.0 chiavi i18n EN/IT di corso TCX e indicazioni presenti e non vuote',
      tcxKeys.every(function (k) { var d = TP.I18N._dict[k]; return d && typeof d.en === 'string' && d.en.length > 0 && typeof d.it === 'string' && d.it.length > 0; }),
      tcxKeys.filter(function (k) { var d = TP.I18N._dict[k]; return !(d && d.en && d.it); }).join(', '));

    var filesTcx = { gpxName: 'x.gpx', gpxSizeBytes: 100, kmlName: 'x.kml', kmlSizeBytes: 100, kmlFullName: 'x_full.kml', kmlFullSizeBytes: 100, kmlPoints: 2, kmlFullPoints: 201,
      tcxName: 'x.tcx', tcxSizeBytes: 2048, maneuverCount: 5, maneuversSource: 'valhalla' };
    var htmlTcx = TP.Report.htmlGPX(turnResult, filesTcx);
    TP.I18N.setLang('en', { reload: false });
    var htmlTcxEn = TP.Report.htmlGPX(turnResult, filesTcx);
    var htmlTcxGeo = TP.Report.htmlGPX(turnResult, { gpxName: 'x.gpx', gpxSizeBytes: 100, kmlName: 'x.kml', kmlSizeBytes: 100, kmlFullName: 'x_full.kml', kmlFullSizeBytes: 100, kmlPoints: 2, kmlFullPoints: 201, tcxName: 'x.tcx', tcxSizeBytes: 2048, maneuverCount: 5, maneuversSource: 'geometry' });
    TP.I18N.setLang('it', { reload: false });
    ok('v1.41.0 sezione 5: riga TCX con pulsante, conteggio indicazioni e nota (IT/EN, fonte geometria)',
      htmlTcx.indexOf('id="btnTcx"') >= 0 && htmlTcx.indexOf('x.tcx') >= 0 && /5 indicazioni/.test(htmlTcx) &&
      /Scarica corso TCX/.test(htmlTcx) && htmlTcx.indexOf(TP.I18N.t('rep.tcx.note')) >= 0 &&
      /Download TCX course/.test(htmlTcxEn) && /5 turn cues with street names/.test(htmlTcxEn) &&
      /approximate cues/.test(htmlTcxGeo), '');
  })();

  async function runAsyncV1410() {
    section('v1.41.0 - Provider Valhalla trace_route, ensure e fallback');
    var V = TP.Providers.Valhalla, TC = TP.TurnCues;
    var origTrace = V.traceRoute, origFetch = window.fetch;
    function makeRes() {
      var lat0 = 45.3, lon0 = 11.4;
      var stepLat = 10 / 111195;
      var stepLon = 10 / (111195 * Math.cos(TP.Geo.toRad(lat0)));
      var pts = [];
      for (var i = 0; i <= 100; i++) pts.push({ lat: lat0 + i * stepLat, lon: lon0, ele: 100 + i * 0.1, d: i * 10 });
      for (var j = 1; j <= 100; j++) pts.push({ lat: lat0 + 100 * stepLat, lon: lon0 + j * stepLon, ele: 110 + j * 0.1, d: 1000 + j * 10 });
      return { rideType: 'loop', ref: { name: 'Test' }, profile: { label: 'Gravel' }, input: { rideType: 'loop' },
        route: { km: 2.0, durationMin: 8, dPlus: 10, points10m: pts, waypoints: [] } };
    }
    try {
      var req = null;
      window.fetch = async function (url, opts) {
        req = { url: url, method: opts.method, headers: opts.headers, body: opts.body };
        return { ok: true, status: 200, text: async function () { return JSON.stringify({ trip: { legs: [] } }); } };
      };
      var tr = await V.traceRoute([{ lat: 45.3, lon: 11.4 }, { lat: 45.31, lon: 11.41 }], 'en');
      var body = req ? JSON.parse(req.body) : {};
      window.fetch = origFetch;
      ok('v1.41.0 provider Valhalla traceRoute: POST JSON su /trace_route, costing bicycle, map_snap, nessun ricalcolo',
        !!req && req.url === TP.CONFIG.services.valhallaBase + '/trace_route' && req.method === 'POST' && !!tr && !!tr.trip &&
        body.costing === 'bicycle' && body.shape_match === 'map_snap' && body.shape.length === 2 &&
        body.directions_options && body.directions_options.units === 'kilometers',
        req ? req.url : 'no request');

      var calls = 0;
      var fake = { trip: { legs: [{ shape: '', maneuvers: [
        { type: 1, street_names: ['Via A'], length: 0.2 },
        { type: 10, street_names: ['Via B'], length: 0.8 },
        { type: 4, street_names: ['Via C'], length: 0 }
      ] }] } };
      V.traceRoute = async function () { calls++; return fake; };
      var r1 = makeRes();
      var cues1 = await TC.ensure(r1);
      ok('v1.41.0 ensure: usa Valhalla trace_route, salva manovre e fonte valhalla',
        calls === 1 && cues1.length === 3 && r1.route.maneuversSource === 'valhalla' &&
        r1.route.maneuvers === cues1 && cues1[1].street === 'Via B' && cues1[2].type === 'finish',
        JSON.stringify({ calls: calls, n: cues1.length, src: r1.route.maneuversSource }));

      V.traceRoute = async function () { calls += 10; return fake; };
      var beforeCalls = calls;
      var cues1b = await TC.ensure(r1);
      ok('v1.41.0 ensure: manovre Valhalla già presenti riutilizzate senza nuova chiamata',
        calls === beforeCalls && cues1b.length === cues1.length && cues1b[1].street === 'Via B' && r1.route.maneuversSource === 'valhalla', calls + ' vs ' + beforeCalls);

      V.traceRoute = async function () { throw new Error('servizio non disponibile'); };
      var r2 = makeRes();
      var cues2 = await TC.ensure(r2);
      ok('v1.41.0 ensure: errore trace_route → fallback geometrico senza eccezioni',
        r2.route.maneuversSource === 'geometry' && cues2.length >= 3 && cues2[0].type === 'start' &&
        cues2[cues2.length - 1].type === 'finish' && r2.route.maneuvers === cues2,
        JSON.stringify(cues2.map(function (m) { return m.type + '@' + m.d.toFixed(2); })));

      V.traceRoute = undefined;
      var r3 = makeRes();
      var cues3 = await TC.ensure(r3);
      ok('v1.41.0 ensure: provider assente → fallback geometrico',
        r3.route.maneuversSource === 'geometry' && cues3.length >= 3 && cues3[0].type === 'start' && cues3[cues3.length - 1].type === 'finish',
        JSON.stringify({ n: cues3.length, src: r3.route.maneuversSource }));

      V.traceRoute = origTrace;
      var cues4 = await Promise.resolve(TC.ensureOffline(r1, { recompute: true }));
      ok('v1.41.0 ensureOffline recompute: ricalcola dalla geometria e imposta fonte geometry',
        r1.route.maneuversSource === 'geometry' && cues4.length >= 3 && cues4 !== cues1, JSON.stringify({ n: cues4.length, src: r1.route.maneuversSource }));
    } finally {
      V.traceRoute = origTrace;
      window.fetch = origFetch;
    }
  }

  /* ---------- v1.42.0: autocomplete prossimità, disambiguazione e icone ---------- */
  section('v1.42.0 - Autocomplete: prossimità, disambiguazione e icone');
  (function () {
    var PR = TP.Providers, A = TP.Autocomplete, I = TP.I18N;
    function pf(over) {
      var base = { name: 'Via Carlo Marx', street: '', lat: 44.7356, lon: 10.5786, bbox: null, kind: 'street', osmKey: 'highway', osmValue: 'residential', osmId: 1, housenumber: '', city: 'Reggio Emilia', county: '', state: '', country: 'Italia', district: 'Roncocesi', locality: 'Roncocesi', suburb: '', municipality: '', postcode: '42023' };
      if (over) Object.keys(over).forEach(function (k) { base[k] = over[k]; });
      return base;
    }
    var ron1 = pf({});
    var ron2 = pf({ lat: 44.7336, lon: 10.5776, locality: 'Il Carrobbio', district: 'Roncocesi', osmValue: 'unclassified', osmId: 2 });
    var pieve = pf({ lat: 44.7183, lon: 10.5745, locality: 'Il Cantone di Pieve Modolena', district: 'Pieve Modolena', postcode: '42124', osmValue: 'tertiary', osmId: 3 });
    var cad = pf({ lat: 44.7493, lon: 10.5898, city: 'Cadelbosco di Sopra', locality: '', district: 'Cadelbosco di Sopra', postcode: '42023', osmValue: 'tertiary', osmId: 4 });
    var house = pf({ name: 'Via Roma', street: 'Via Roma', housenumber: '10', osmKey: 'building', osmValue: 'house', kind: 'house', locality: 'Roncocesi', district: 'Roncocesi', postcode: '42023', lat: 44.735, lon: 10.578 });
    var place = pf({ name: 'Reggio Emilia', osmKey: 'place', osmValue: 'city', kind: 'city', city: 'Reggio Emilia', locality: '', district: '', postcode: '', state: 'Emilia-Romagna', lat: 44.698, lon: 10.631 });

    ok('v1.42.0 Photon: classificazione via, civico, località',
      PR._photonKind(ron1) === 'street' && PR._photonKind(house) === 'address' && PR._photonKind(place) === 'locality',
      [PR._photonKind(ron1), PR._photonKind(house), PR._photonKind(place)].join('/'));

    ok('v1.42.0 etichette: frazione/district e civico, senza duplicare città o paese Italia',
      PR._photonLabel(ron1) === 'Via Carlo Marx, Roncocesi, Reggio Emilia' &&
      PR._photonLabel(pieve) === 'Via Carlo Marx, Pieve Modolena, Reggio Emilia' &&
      PR._photonLabel(house) === 'Via Roma 10, Roncocesi, Reggio Emilia' &&
      PR._photonLabel(place) === 'Reggio Emilia, Emilia-Romagna' &&
      PR._photonDisplayName(ron1) === 'Via Carlo Marx, Roncocesi' &&
      PR._photonDisplayName(pieve) === 'Via Carlo Marx, Pieve Modolena' &&
      PR._photonMainName(house) === 'Via Roma 10' &&
      PR._photonMainName(ron1) === 'Via Carlo Marx',
      [PR._photonLabel(ron1), '|', PR._photonLabel(pieve), '|', PR._photonLabel(house), '|', PR._photonLabel(place)].join(' '));

    var oldLang = I.getLang();
    I.setLang('en', { reload: false });
    var detEn = [PR._photonDetail(ron1), PR._photonDetail(house), PR._photonDetail(place)];
    I.setLang('it', { reload: false });
    var detIt = [PR._photonDetail(ron1), PR._photonDetail(house), PR._photonDetail(place)];
    I.setLang(oldLang, { reload: false });
    ok('v1.42.0 dettagli localizzati IT/EN con CAP per via e civico',
      detEn[0] === 'Street · 42023' && detEn[1] === 'Address · 42023' && detEn[2] === 'Locality' &&
      detIt[0] === 'Via / strada · 42023' && detIt[1] === 'Indirizzo · 42023' && detIt[2] === 'Località',
      detEn.join(' | ') + ' // ' + detIt.join(' | '));

    var clustered = PR._clusterPhotonFeatures([ron1, ron2, pieve, cad, house, place]);
    ok('v1.42.0 cluster: unisce i due tratti Roncocesi (stesso CAP, ~241 m), separa Pieve Modolena e Cadelbosco',
      clustered.length === 5 &&
      clustered.filter(function (x) { return PR._photonMainName(x) === 'Via Carlo Marx' && x.city === 'Reggio Emilia' && x.postcode === '42023'; }).length === 1 &&
      clustered.filter(function (x) { return x.postcode === '42124'; }).length === 1 &&
      clustered.filter(function (x) { return x.city === 'Cadelbosco di Sopra'; }).length === 1 &&
      clustered.some(function (x) { return x.osmId === 1; }) &&
      !clustered.some(function (x) { return x.osmId === 2; }),
      clustered.map(function (x) { return x.osmId + ':' + PR._photonLabel(x); }).join(' ; '));

    var aReg = { lat: 44.735, lon: 10.578 };
    var aMil = { lat: 45.475, lon: 9.11 };
    var bol = { lat: 44.4839, lon: 11.3946 };
    var mil = { lat: 45.4753, lon: 9.1107 };
    ok('v1.42.0 prossimità: boost morbido entro 15/40/80 km, zero oltre e senza ancora',
      PR._proximityScore(ron1.lat, ron1.lon, aReg) === 2.5 &&
      PR._proximityScore(cad.lat, cad.lon, aReg) === 2.5 &&
      PR._proximityScore(bol.lat, bol.lon, aReg) === 0.4 &&
      PR._proximityScore(mil.lat, mil.lon, aReg) === 0 &&
      PR._proximityScore(ron1.lat, ron1.lon, null) === 0 &&
      PR._validAnchor(aReg) && PR._validAnchor({ lat: 'x', lon: 1 }) === null &&
      PR._validAnchor({ lat: 200, lon: 10 }) === null,
      [PR._proximityScore(ron1.lat, ron1.lon, aReg), PR._proximityScore(bol.lat, bol.lon, aReg), PR._proximityScore(mil.lat, mil.lon, aReg)].join('/'));

    ok('v1.42.0 Nominatim: tipo e dettaglio localizzati (civico, strada, località)',
      PR._nominatimKind({ category: 'highway', address: {} }) === 'street' &&
      PR._nominatimKind({ category: 'building', address: { house_number: '10', postcode: '42100' } }) === 'address' &&
      PR._nominatimKind({ category: 'place', address: {} }) === 'locality' &&
      /10|42100/.test(PR._nominatimDetail({ category: 'building', address: { house_number: '10', postcode: '42100' } })),
      PR._nominatimDetail({ category: 'highway', address: { postcode: '42023' } }));

    ok('v1.42.0 icone: set distinto per strada, civico, luogo, zona, ricerca; niente vecchia icona ambigua',
      Object.keys(A._icons).sort().join(',') === 'address,place,search,street,zone' &&
      A._icons.address.indexOf('M4 19 9 5') < 0 &&
      A._iconForItem({ kind: 'street' }, false) === A._icons.street &&
      A._iconForItem({ kind: 'address' }, false) === A._icons.address &&
      A._iconForItem({ kind: 'locality' }, false) === A._icons.place &&
      A._iconForItem({ kind: 'locality' }, true) === A._icons.zone &&
      A._iconForItem({ action: 'lookup' }, false) === A._icons.search &&
      A._icons.street.indexOf('width="18"') >= 0 && A._icons.street.indexOf('viewBox="0 0 24 24"') >= 0 &&
      A._icons.street.indexOf('aria-hidden') < 0,
      Object.keys(A._icons).join(','));

    ok('v1.42.0 inputDisplayValue: usa displayName (nome + località) per le vie',
      A._inputDisplayValue({ displayName: 'Via Carlo Marx, Roncocesi', name: 'Via Carlo Marx', kind: 'street' }) === 'Via Carlo Marx, Roncocesi' &&
      A._inputDisplayValue({ name: 'Via Roma 10', kind: 'address' }) === 'Via Roma 10' &&
      A._inputDisplayValue({ name: 'Reggio Emilia', kind: 'locality' }) === 'Reggio Emilia',
      A._inputDisplayValue({ displayName: 'Via Carlo Marx, Roncocesi', name: 'Via Carlo Marx', kind: 'street' }));

    var keys142 = ['ac.kind.address', 'ac.kind.street', 'ac.kind.locality', 'ac.kind.place', 'ac.kind.zone'];
    ok('v1.42.0 chiavi i18n ac.kind.* EN/IT presenti',
      keys142.every(function (k) { var d = I._dict[k]; return d && d.en && d.it; }) &&
      I._dict['ac.kind.street'].en === 'Street' && I._dict['ac.kind.street'].it === 'Via / strada',
      keys142.map(function (k) { return k + '=' + I._dict[k].en + '/' + I._dict[k].it; }).join(' | '));
  })();

  async function runAsyncV1420() {
    section('v1.42.0 - Autocomplete: Photon con bias morbido, cluster e ranking');
    var PR = TP.Providers, I = TP.I18N;
    var origFetch = window.fetch, oldLang = I.getLang();
    function feature(osmId, props, lon, lat) {
      var p = { name: 'Via Carlo Marx', type: 'street', osm_key: 'highway', osm_value: 'residential', city: 'Reggio Emilia', country: 'Italia', district: '', locality: '', postcode: '', street: '', housenumber: '' };
      Object.keys(props || {}).forEach(function (k) { p[k] = props[k]; });
      p.osm_id = osmId;
      return { type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: p };
    }
    var photonData = { type: 'FeatureCollection', features: [
      feature(142059659, { locality: 'Roncocesi', district: 'Roncocesi', postcode: '42023', osm_value: 'residential' }, 10.5785624, 44.7356217),
      feature(388260188, { locality: 'Il Carrobbio', district: 'Roncocesi', postcode: '42023', osm_value: 'unclassified' }, 10.5776499, 44.7335501),
      feature(477672013, { locality: 'Il Cantone di Pieve Modolena', district: 'Pieve Modolena', postcode: '42124', osm_value: 'tertiary' }, 10.5744568, 44.7183472),
      feature(587450558, { city: 'Cadelbosco di Sopra', locality: '', district: 'Cadelbosco di Sopra', postcode: '42023', osm_value: 'tertiary' }, 10.5897656, 44.7492941),
      feature(1018744766, { city: 'Milano', locality: 'Quarto Cagnino', district: 'Municipio 7', postcode: '20153', osm_value: 'residential' }, 9.1106738, 45.4752716)
    ] };
    var omData = { results: [
      { name: 'Reggio Emilia', admin1: 'Emilia-Romagna', admin2: 'Reggio Emilia', country: 'Italia', countryCode: 'IT', latitude: 44.698, longitude: 10.631, population: 170000 },
      { name: 'Milano', admin1: 'Lombardia', admin2: 'Milano', country: 'Italia', countryCode: 'IT', latitude: 45.464, longitude: 9.19, population: 1300000 }
    ] };
    try {
      I.setLang('it', { reload: false });
      var urls = [];
      window.fetch = async function (url) {
        urls.push(String(url));
        if (String(url).indexOf('photon.komoot.io') >= 0) return { ok: true, status: 200, text: async function () { return JSON.stringify(photonData); } };
        if (String(url).indexOf('open-meteo') >= 0) return { ok: true, status: 200, text: async function () { return JSON.stringify(omData); } };
        return { ok: true, status: 200, text: async function () { return '{}'; } };
      };
      var res = await PR.Places.suggest('via carlo marx', { anchor: { lat: 44.735, lon: 10.578 } });
      var photonUrl = urls.filter(function (u) { return u.indexOf('photon.komoot.io') >= 0; })[0] || '';
      var carlo = res.filter(function (it) { return it.kind === 'street' && it.name === 'Via Carlo Marx'; });
      var ron = carlo.filter(function (it) { return /Roncocesi/.test(it.label); });
      var pie = carlo.filter(function (it) { return /Pieve Modolena/.test(it.label); });
      ok('v1.42.0 suggest con ancora: URL Photon con lat/lon/zoom=8/location_bias_scale=0.2',
        photonUrl.indexOf('lat=44.735000') >= 0 && photonUrl.indexOf('lon=10.578000') >= 0 &&
        photonUrl.indexOf('zoom=8') >= 0 && photonUrl.indexOf('location_bias_scale=0.2') >= 0 &&
        photonUrl.indexOf('q=via%20carlo%20marx') >= 0,
        photonUrl);
      ok('v1.42.0 suggest con ancora Reggio: cluster Roncocesi, Pieve Modolena distinta, niente doppioni',
        res.length >= 3 && ron.length === 1 && pie.length === 1 &&
        /Via Carlo Marx, Roncocesi, Reggio Emilia/.test(ron[0].label) &&
        /Via Carlo Marx, Pieve Modolena, Reggio Emilia/.test(pie[0].label) &&
        ron[0].displayName === 'Via Carlo Marx, Roncocesi' &&
        ron[0].detail === 'Via / strada · 42023' && pie[0].detail === 'Via / strada · 42124' &&
        ron[0].kind === 'street' && pie[0].kind === 'street' &&
        !carlo.some(function (it) { return /Il Carrobbio/.test(it.label); }),
        res.map(function (it) { return it.label + ' [' + it.kind + ']'; }).join(' ; '));
      ok('v1.42.0 suggest con ancora: risultati locali in cima e Milano non prima dei Reggio',
        res.length > 0 && res[0].lat > 44.65 && res[0].lat < 44.80 && res[0].lon > 10.50 && res[0].lon < 10.70 &&
        res.some(function (it) { return it.kind === 'locality' && it.name === 'Reggio Emilia' && it.detail === 'Località'; }) &&
        (res.findIndex(function (it) { return /Reggio Emilia/.test(it.label); }) < res.findIndex(function (it) { return /Milano/.test(it.label); })),
        res.map(function (it) { return it.label + ' @' + Number(it.lat).toFixed(2); }).join(' ; '));

      // senza ancora: nessun parametro di bias
      urls = [];
      var resNo = await PR.Places.suggest('via carlo marx', {});
      var photonUrlNo = urls.filter(function (u) { return u.indexOf('photon.komoot.io') >= 0; })[0] || '';
      ok('v1.42.0 suggest senza ancora: URL Photon senza parametri di bias, risultati globali',
        photonUrlNo.length > 0 && photonUrlNo.indexOf('lat=') < 0 && photonUrlNo.indexOf('lon=') < 0 &&
        photonUrlNo.indexOf('location_bias_scale') < 0 && photonUrlNo.indexOf('zoom=') < 0 &&
        resNo.some(function (it) { return /Milano/.test(it.label); }) && resNo.some(function (it) { return /Bologna|Roncocesi|Pieve/.test(it.label) || it.kind === 'locality'; }),
        photonUrlNo);
    } finally {
      window.fetch = origFetch;
      I.setLang(oldLang, { reload: false });
    }
  }

  /* ---------- output ---------- */
  function renderResults() {
    var passed = 0, failed = 0;
    var list = document.getElementById('list');
    var html = '';
    results.forEach(function (r) {
      if (r.section) { html += '<li style="list-style:none;margin-top:12px;font-weight:700;color:#0e7a5f">' + r.section + '</li>'; return; }
      if (r.pass) passed++; else failed++;
      html += '<li class="' + (r.pass ? 'pass' : 'fail') + '">' + (r.pass ? '✔' : '✘') + ' ' + r.name + (r.info ? ' <span class="info">[' + String(r.info).replace(/</g, '&lt;') + ']</span>' : '') + '</li>';
    });
    list.innerHTML = html;
    var summary = document.getElementById('summary');
    summary.textContent = (failed === 0 ? 'TUTTI I TEST SUPERATI' : 'TEST FALLITI') + ': ' + passed + '/' + (passed + failed);
    summary.className = 'summary ' + (failed === 0 ? 'ok' : 'ko');
    document.title = (failed === 0 ? 'PASS' : 'FAIL') + ' ' + passed + '/' + (passed + failed);
  }
  runAsyncV1190().catch(function (e) {
    ok('v1.19.0: test asincroni senza errori imprevisti', false, String(e && e.stack || e));
  }).then(runAsyncV1360).catch(function (e) {
    ok('v1.36.0: test asincroni senza errori imprevisti', false, String(e && e.stack || e));
  }).then(runAsyncV1370).catch(function (e) {
    ok('v1.37.0: test asincroni senza errori imprevisti', false, String(e && e.stack || e));
  }).then(runAsyncV1390).catch(function (e) {
    ok('v1.39.0: test asincroni senza errori imprevisti', false, String(e && e.stack || e));
  }).then(runAsyncV1400).catch(function (e) {
    ok('v1.40.0: test asincroni senza errori imprevisti', false, String(e && e.stack || e));
  }).then(runAsyncV1410).catch(function (e) {
    ok('v1.41.0: test asincroni senza errori imprevisti', false, String(e && e.stack || e));
  }).then(runAsyncV1420).catch(function (e) {
    ok('v1.42.0: test asincroni senza errori imprevisti', false, String(e && e.stack || e));
  }).then(renderResults);
})();
