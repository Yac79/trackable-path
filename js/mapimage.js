/* ============================================================
   Trackable Path v1.41.0 – immagine della mappa (PNG) disegnata su canvas
   Modalità (opts.mode): Rilievo (Esri World Street Map con fallback
   OpenTopoMap/OSM), Satellite (Esri World Imagery) e Ibrida
   (World Imagery + etichette Esri World Boundaries and Places).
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
      'mapimg.tileError': { en: 'Could not download the map tiles. Check your internet connection and try again.', it: 'Non è stato possibile scaricare i riquadri della mappa (tile). Controlla la connessione a internet e riprova.' },
      'mapimg.satTileError': { en: 'Could not download the satellite map tiles. Check your internet connection or switch back to Relief and try again.', it: 'Non è stato possibile scaricare i riquadri satellitari della mappa. Controlla la connessione oppure torna a Rilievo e riprova.' },
      'mapimg.gain': { en: 'Elevation gain +{gain}', it: 'Dislivello +{gain}' },
      'mapimg.dir': { en: 'ridden {dir}', it: 'senso {dir}' },
      'mapimg.route': { en: 'Route', it: 'Percorso' },
      'mapimg.waypoints': { en: 'Waypoints', it: 'Passaggi' },
      'mapimg.start': { en: 'Start', it: 'Partenza' },
      'mapimg.finish': { en: 'Finish', it: 'Arrivo' },
      'mapimg.startFinish': { en: 'Start/Finish', it: 'Partenza/Arrivo' },
      'mapimg.markStart': { en: 'S', it: 'P' },
      'mapimg.markEnd': { en: 'F', it: 'A' },
      'mapimg.markStartFinish': { en: 'S/F', it: 'P/A' },
      'mapimg.imageBy': { en: ' · image: Trackable Path', it: ' · immagine: Trackable Path' },
      'app.png.preparing': { en: 'Preparing {mode} PNG…', it: 'Preparazione PNG {mode}…' },
      'app.png.error': { en: 'Could not create the {mode} PNG. Check your connection or switch back to Relief and try again.', it: 'Non è stato possibile creare il PNG {mode}. Controlla la connessione oppure torna a Rilievo e riprova.' }
    });
  }

  var W = 1400, H = 1000, TILE = 256, PAD = 86;
  var FONT = '"Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif';

  function lonToWorldX(lon, scale) { return (lon + 180) / 360 * scale; }
  function latToWorldY(lat, scale) {
    var s = Math.sin(G.toRad(lat));
    s = Math.max(-0.9999, Math.min(0.9999, s));
    return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale;
  }

  function loadImage(url, timeoutMs) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve(null); } }, timeoutMs);
      img.onload = function () { if (!done) { done = true; clearTimeout(timer); resolve(img); } };
      img.onerror = function () { if (!done) { done = true; clearTimeout(timer); resolve(null); } };
      img.src = url;
    });
  }

  function chooseZoom(bbox) {
    for (var z = 16; z >= 5; z--) {
      var scale = TILE * Math.pow(2, z);
      var w = lonToWorldX(bbox.e, scale) - lonToWorldX(bbox.w, scale);
      var h = latToWorldY(bbox.s, scale) - latToWorldY(bbox.n, scale);
      if (w <= W - 2 * PAD && h <= H - 2 * PAD - 20) return z;
    }
    return 5;
  }

  async function loadTilesForSource(source, z, tiles) {
    var results = new Array(tiles.length);
    var cursor = 0;
    async function worker() {
      while (cursor < tiles.length) {
        var i = cursor++;
        var t = tiles[i];
        var img = await loadImage(source.url(z, t.x, t.y), C.timing.tileTimeout);
        results[i] = { tile: t, img: img };
      }
    }
    var workers = [];
    for (var w = 0; w < 6; w++) workers.push(worker());
    await Promise.all(workers);
    var ok = results.filter(function (r) { return r.img; }).length;
    return { results: results, ok: ok, ratio: tiles.length ? ok / tiles.length : 0 };
  }

  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawArrow(ctx, x, y, angle, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    var s = size || 1;
    ctx.beginPath();
    ctx.moveTo(8.5 * s, 0);
    ctx.lineTo(-5.5 * s, -5.6 * s);
    ctx.lineTo(-2.4 * s, 0);
    ctx.lineTo(-5.5 * s, 5.6 * s);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(12, 45, 120, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.lineJoin = 'round';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /* Sorgenti per modalità: relief = tileSources; satellite/ibrida = satelliteTiles
     (+ mapLabelOverlay solo in ibrida). Modalità sconosciuta → relief. */
  function modeInfo(mode) {
    var m = (mode === 'satellite' || mode === 'hybrid') ? mode : 'relief';
    if (m === 'relief') return { mode: 'relief', base: C.tileSources || [], labels: null };
    return { mode: m, base: C.satelliteTiles || [], labels: m === 'hybrid' ? (C.mapLabelOverlay || null) : null };
  }

  function wrapText(ctx, text, maxWidth) {
    var words = String(text || '').split(/\s+/);
    var lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (!w) continue;
      var test = cur ? cur + ' ' + w : w;
      if (!cur || ctx.measureText(test).width <= maxWidth) cur = test;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }

  function overlapArea(a, b) {
    var x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
    var y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    return x * y;
  }
  function circleHitsBox(cx, cy, r, b) {
    var nx = Math.max(b.x, Math.min(cx, b.x + b.w));
    var ny = Math.max(b.y, Math.min(cy, b.y + b.h));
    var dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy < r * r;
  }

  /* ============================================================
     render(result, opts) -> Promise<{dataUrl, canvas, attribution, width, height}>
     ============================================================ */
  async function render(result, opts) {
    opts = opts || {};
    var r = result.route;
    var ref = result.ref;
    var pts10 = r.points10m;
    var bbox = G.bboxOf(pts10);
    var z = chooseZoom(bbox);
    var scale = TILE * Math.pow(2, z);
    var nTiles = Math.pow(2, z);

    var cxWorld = (lonToWorldX(bbox.w, scale) + lonToWorldX(bbox.e, scale)) / 2;
    var cyWorld = (latToWorldY(bbox.n, scale) + latToWorldY(bbox.s, scale)) / 2;
    var left = cxWorld - W / 2;
    var top = cyWorld - H / 2;

    function project(lat, lon) {
      return [lonToWorldX(lon, scale) - left, latToWorldY(lat, scale) - top];
    }

    // Tile necessari per la vista
    var tx0 = Math.floor(left / TILE), tx1 = Math.floor((left + W - 1) / TILE);
    var ty0 = Math.floor(top / TILE), ty1 = Math.floor((top + H - 1) / TILE);
    var tiles = [];
    for (var ty = ty0; ty <= ty1; ty++) {
      if (ty < 0 || ty >= nTiles) continue;
      for (var tx = tx0; tx <= tx1; tx++) {
        var wx = ((tx % nTiles) + nTiles) % nTiles;
        tiles.push({ x: wx, y: ty, sx: tx * TILE - left, sy: ty * TILE - top });
      }
    }

    // Scarica i tile dalla prima sorgente disponibile della modalità richiesta
    var reqMode = (opts.mode === 'satellite' || opts.mode === 'hybrid') ? opts.mode : 'relief';
    var mi = modeInfo(reqMode);
    var tileErrMsg = T(reqMode === 'relief' ? 'mapimg.tileError' : 'mapimg.satTileError');
    if (!mi.base.length) throw new Error(tileErrMsg);
    var bestSet = null, bestSource = null;
    for (var si = 0; si < mi.base.length; si++) {
      var src = mi.base[si];
      if (z > src.maxZoom) continue;
      var attempt = await loadTilesForSource(src, z, tiles);
      if (!bestSet || attempt.ratio > bestSet.ratio) { bestSet = attempt; bestSource = src; }
      if (attempt.ratio >= 0.85) break;
    }
    if (!bestSet || bestSet.ratio < 0.35) {
      throw new Error(tileErrMsg);
    }

    // Etichette trasparenti per la modalità Ibrida (best effort: sotto il 35% resta Satellite)
    var labelSet = null, labelSource = null, effectiveMode = reqMode;
    if (reqMode === 'hybrid') {
      if (mi.labels) {
        var labAttempt = await loadTilesForSource(mi.labels, z, tiles);
        if (labAttempt.ratio >= 0.35) { labelSet = labAttempt; labelSource = mi.labels; }
        else effectiveMode = 'satellite';
      } else {
        effectiveMode = 'satellite';
      }
    }

    // Canvas
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = reqMode === 'relief' ? '#eef1ea' : '#1b2420';
    ctx.fillRect(0, 0, W, H);
    bestSet.results.forEach(function (t) {
      if (t.img) ctx.drawImage(t.img, t.tile.sx, t.tile.sy, TILE, TILE);
    });
    if (labelSet) {
      labelSet.results.forEach(function (t) {
        if (t.img) ctx.drawImage(t.img, t.tile.sx, t.tile.sy, TILE, TILE);
      });
    }
    // Leggera velatura solo sulla mappa di rilievo (su satellite/ibrida l'immagine resta piena)
    if (reqMode === 'relief') {
      ctx.fillStyle = 'rgba(250, 249, 244, 0.10)';
      ctx.fillRect(0, 0, W, H);
    }

    // Pixel del percorso
    var pix = new Array(pts10.length);
    for (var i = 0; i < pts10.length; i++) pix[i] = project(pts10[i].lat, pts10[i].lon);

    // Traccia: alone bianco + linea blu
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pix[0][0], pix[0][1]);
    for (var p = 1; p < pix.length; p++) ctx.lineTo(pix[p][0], pix[p][1]);
    ctx.strokeStyle = 'rgba(255,255,255,0.96)';
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.strokeStyle = '#1a66e0';
    ctx.lineWidth = 7;
    ctx.stroke();

    // Frecce direzione ogni ~4,5 km, lontane dai waypoint
    var wps = r.waypoints;
    var arrowStepKm = 4.5;
    var stepKm = r.km / Math.max(1, pts10.length - 1);
    for (var d = arrowStepKm * 0.55; d < r.km - 1; d += arrowStepKm) {
      var nearWp = false;
      for (var wi = 0; wi < wps.length; wi++) if (Math.abs(wps[wi].km - d) < 0.85) { nearWp = true; break; }
      if (nearWp) continue;
      var idx = Math.round(d / stepKm);
      if (idx < 3 || idx > pts10.length - 4) continue;
      var a = pix[idx - 2], b = pix[idx + 2];
      var ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      drawArrow(ctx, pix[idx][0], pix[idx][1], ang, 1.0);
    }

    // ---------- Pannelli fissi ----------
    var reserved = [];

    // Titolo
    var isPointRoute = r.rideType === 'point' || (result.rideType === 'point');
    var bikeLabel = (result.profile && result.profile.label) || '';
    var titleLine = fmtD(r.km, 1) + ' · ' + (isPointRoute ? C.rideTypes.point.label : C.rideTypes.loop.label) + ' · ' + bikeLabel;
    var gainTxt = T('mapimg.gain', { gain: fmtE(r.dPlus, 0) });
    var subLine = isPointRoute
      ? gainTxt + ' · ' + r.difficultyLabel + (result.ref && result.dest ? ' · ' + result.ref.name + ' → ' + result.dest.name : '')
      : gainTxt + ' · ' + r.difficultyLabel + ' · ' + T('mapimg.dir', { dir: r.directionLabel });
    ctx.font = '700 22px ' + FONT;
    var tw = ctx.measureText(titleLine).width;
    ctx.font = '600 14px ' + FONT;
    var sw = ctx.measureText(subLine).width;
    var cardX = 24, cardY = 24, cardW = Math.max(tw, sw) + 44, cardH = 92;
    ctx.save();
    ctx.shadowColor = 'rgba(15, 30, 25, 0.18)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    roundRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(20, 50, 40, 0.08)';
    ctx.lineWidth = 1;
    roundRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#0e7a5f';
    ctx.font = '700 11px ' + FONT;
    ctx.fillText('TRACKABLE PATH', cardX + 22, cardY + 26);
    ctx.fillStyle = '#14221c';
    ctx.font = '700 22px ' + FONT;
    ctx.fillText(titleLine, cardX + 22, cardY + 53);
    ctx.fillStyle = '#4b5b52';
    ctx.font = '600 14px ' + FONT;
    ctx.fillText(subLine, cardX + 22, cardY + 76);
    reserved.push({ x: cardX, y: cardY, w: cardW, h: cardH });

    // Bussola
    var compX = W - 54, compY = 54;
    ctx.save();
    ctx.shadowColor = 'rgba(15, 30, 25, 0.18)';
    ctx.shadowBlur = 10; ctx.shadowOffsetY = 2;
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.beginPath(); ctx.arc(compX, compY, 23, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(20,50,40,0.12)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(compX, compY, 23, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#1a66e0';
    ctx.beginPath();
    ctx.moveTo(compX, compY - 14); ctx.lineTo(compX + 6, compY + 2); ctx.lineTo(compX, compY - 1); ctx.lineTo(compX - 6, compY + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5b6c63';
    ctx.beginPath();
    ctx.moveTo(compX, compY + 13); ctx.lineTo(compX + 5, compY + 2); ctx.lineTo(compX - 5, compY + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#14221c'; ctx.font = '700 10px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('N', compX, compY - 30);
    reserved.push({ x: compX - 26, y: compY - 40, w: 52, h: 66 });

    // Legenda + scala (in basso a sinistra)
    var legX = 24, legH = 78, legW = isPointRoute ? 482 : 360, legY = H - 24 - legH;
    ctx.save();
    ctx.shadowColor = 'rgba(15, 30, 25, 0.16)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3;
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    roundRect(ctx, legX, legY, legW, legH, 14); ctx.fill();
    ctx.restore();
    // riga legenda
    var ly = legY + 25;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(legX + 16, ly - 4); ctx.lineTo(legX + 50, ly - 4); ctx.stroke();
    ctx.strokeStyle = '#1a66e0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(legX + 16, ly - 4); ctx.lineTo(legX + 50, ly - 4); ctx.stroke();
    ctx.font = '600 13px ' + FONT; ctx.fillStyle = '#14221c'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(T('mapimg.route'), legX + 58, ly - 4);
    // waypoint
    ctx.beginPath(); ctx.arc(legX + 146, ly - 4, 9, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.strokeStyle = '#1a66e0'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#1a66e0'; ctx.font = '700 10px ' + FONT; ctx.textAlign = 'center';
    ctx.fillText('2', legX + 146, ly - 3.5);
    ctx.fillStyle = '#14221c'; ctx.font = '600 13px ' + FONT; ctx.textAlign = 'left';
    ctx.fillText(T('mapimg.waypoints'), legX + 162, ly - 4);
    // partenza / arrivo
    if (isPointRoute) {
      ctx.beginPath(); ctx.arc(legX + 258, ly - 4, 10, 0, Math.PI * 2); ctx.fillStyle = '#15803d'; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = '700 10px ' + FONT; ctx.textAlign = 'center';
      ctx.fillText(T('mapimg.markStart'), legX + 258, ly - 3.5);
      ctx.fillStyle = '#14221c'; ctx.font = '600 13px ' + FONT; ctx.textAlign = 'left';
      ctx.fillText(T('mapimg.start'), legX + 274, ly - 4);
      ctx.beginPath(); ctx.arc(legX + 378, ly - 4, 10, 0, Math.PI * 2); ctx.fillStyle = '#dc2626'; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = '700 10px ' + FONT; ctx.textAlign = 'center';
      ctx.fillText(T('mapimg.markEnd'), legX + 378, ly - 3.5);
      ctx.fillStyle = '#14221c'; ctx.font = '600 13px ' + FONT; ctx.textAlign = 'left';
      ctx.fillText(T('mapimg.finish'), legX + 394, ly - 4);
    } else {
      ctx.beginPath(); ctx.arc(legX + 258, ly - 4, 10, 0, Math.PI * 2); ctx.fillStyle = '#15803d'; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = '700 8px ' + FONT; ctx.textAlign = 'center';
      ctx.fillText(T('mapimg.markStartFinish'), legX + 258, ly - 3.5);
      ctx.fillStyle = '#14221c'; ctx.font = '600 13px ' + FONT; ctx.textAlign = 'left';
      ctx.fillText(T('mapimg.startFinish'), legX + 274, ly - 4);
    }

    // barra di scala (valori tondi nell'unità di misura corrente)
    var metersPerPx = 156543.03392 * Math.cos(G.toRad(bbox.centerLat)) / Math.pow(2, z);
    var imp = !!(U() && U().isImperial());
    var niceVals = imp ? [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50] : [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
    var chosenVal = niceVals[0];
    for (var nk = 0; nk < niceVals.length; nk++) {
      var kmVal = imp ? niceVals[nk] * 1.609344 : niceVals[nk];
      var pxLen = kmVal * 1000 / metersPerPx;
      if (pxLen >= 70 && pxLen <= 170) { chosenVal = niceVals[nk]; break; }
      if (pxLen < 70) chosenVal = niceVals[nk];
    }
    var chosenKm = imp ? chosenVal * 1.609344 : chosenVal;
    var scaleLabel;
    if (imp) scaleLabel = chosenVal < 0.25 ? fmtE(chosenVal * 1609.344, 0) : G.fmtNum(chosenVal, chosenVal < 1 ? 1 : 0) + ' mi';
    else scaleLabel = chosenVal < 1 ? fmtE(chosenVal * 1000, 0) : G.fmtNum(chosenVal, 0) + ' km';
    var scalePx = chosenKm * 1000 / metersPerPx;
    var sbX = legX + 18, sbY = legY + legH - 22;
    ctx.strokeStyle = '#14221c'; ctx.lineWidth = 2.5; ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(sbX, sbY - 6); ctx.lineTo(sbX, sbY); ctx.lineTo(sbX + scalePx, sbY); ctx.lineTo(sbX + scalePx, sbY - 6);
    ctx.stroke();
    ctx.fillStyle = '#14221c'; ctx.font = '600 12px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(scaleLabel, sbX + scalePx + 10, sbY + 1);
    reserved.push({ x: legX, y: legY, w: legW, h: legH });

    // Attribuzione (in basso a destra, su più righe se necessario per non coprire legenda/scala)
    var attrFull = bestSource.attribution + (labelSource ? ' · ' + labelSource.attribution : '') + T('mapimg.imageBy');
    ctx.font = '500 12px ' + FONT;
    var attrPadX = 10, attrPadY = 5, attrLineH = 16;
    var attrBoxMax = Math.max(240, W - 20 - (legX + legW + 12));
    var attrLines = wrapText(ctx, attrFull, attrBoxMax - attrPadX * 2);
    var maxLineW = 0;
    attrLines.forEach(function (line) { maxLineW = Math.max(maxLineW, ctx.measureText(line).width); });
    var attrW = Math.min(attrBoxMax, maxLineW + attrPadX * 2);
    var attrH = attrLines.length * attrLineH + attrPadY * 2;
    var attrX = W - 20 - attrW, attrY = H - 20 - attrH;
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    roundRect(ctx, attrX, attrY, attrW, attrH, 8); ctx.fill();
    ctx.fillStyle = '#33443c'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = '500 12px ' + FONT;
    for (var al = 0; al < attrLines.length; al++) {
      ctx.fillText(attrLines[al], attrX + attrPadX, attrY + attrPadY + attrLineH / 2 + al * attrLineH + 0.5);
    }
    reserved.push({ x: attrX, y: attrY, w: attrW, h: attrH });

    // ---------- Waypoint: etichette e marcatori ----------
    var markers = [];
    for (var k = 0; k < wps.length; k++) {
      var w = wps[k];
      if (w.kind === 'end' && !isPointRoute) continue; // nell'anello l'arrivo coincide con la partenza
      var xy = project(w.lat, w.lon);
      var isEndpoint = w.kind === 'start' || w.kind === 'end';
      markers.push({
        x: xy[0], y: xy[1], label: w.name, kind: w.kind,
        text: w.kind === 'start' ? T(isPointRoute ? 'mapimg.markStart' : 'mapimg.markStartFinish') : (w.kind === 'end' ? T('mapimg.markEnd') : String(w.seq)),
        r: isEndpoint ? 19 : 15
      });
    }

    // collisioni: marcatori tra loro, pannelli riservati
    var labelBoxes = [];
    ctx.font = '600 15px ' + FONT;
    var offsets = [
      [22, 0, 'left'], [-22, 0, 'right'], [0, -26, 'center'], [0, 28, 'center'],
      [20, -19, 'left'], [-20, -19, 'right'], [20, 20, 'left'], [-20, 20, 'right'],
      [36, 0, 'left'], [-36, 0, 'right'], [0, -46, 'center'], [0, 48, 'center']
    ];
    for (var mi = 0; mi < markers.length; mi++) {
      var m = markers[mi];
      ctx.font = '600 15px ' + FONT;
      var textW = ctx.measureText(m.label).width + 12;
      var textH = 22;
      var chosen = null;
      for (var oi = 0; oi < offsets.length; oi++) {
        var off = offsets[oi];
        var bx = off[2] === 'left' ? m.x + off[0] : (off[2] === 'right' ? m.x + off[0] - textW : m.x + off[0] - textW / 2);
        var by = m.y + off[1] - textH / 2;
        var box = { x: bx, y: by, w: textW, h: textH, align: off[2], tx: off[2] === 'left' ? bx + 4 : (off[2] === 'right' ? bx + textW - 4 : bx + textW / 2), ty: m.y + off[1] };
        var ok = bx >= 8 && by >= 8 && bx + textW <= W - 8 && by + textH <= H - 8;
        if (ok) {
          for (var ri = 0; ri < reserved.length; ri++) if (overlapArea(box, reserved[ri]) > 0) { ok = false; break; }
        }
        if (ok) {
          for (var lj = 0; lj < labelBoxes.length; lj++) if (overlapArea(box, labelBoxes[lj]) > 0) { ok = false; break; }
        }
        if (ok) {
          for (var mj = 0; mj < markers.length; mj++) if (circleHitsBox(markers[mj].x, markers[mj].y, markers[mj].r + 3, box)) { ok = false; break; }
        }
        if (ok) { chosen = box; break; }
      }
      if (!chosen) {
        // ripiego: a destra del marcatore, dentro il bordo
        var fb = { x: m.x + 22, y: m.y - textH / 2, w: textW, h: textH, align: 'left', tx: m.x + 26, ty: m.y };
        if (fb.x + fb.w > W - 8) { fb.align = 'right'; fb.x = m.x - 22 - textW; fb.tx = fb.x + textW - 4; }
        if (fb.y < 8) fb.y = 8;
        if (fb.y + fb.h > H - 8) fb.y = H - 8 - fb.h;
        chosen = fb;
      }
      labelBoxes.push(chosen);
      m.labelBox = chosen;
    }

    // Disegna etichette (alone bianco + testo scuro)
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (var li = 0; li < markers.length; li++) {
      var mk = markers[li], lb = mk.labelBox;
      ctx.font = '600 15px ' + FONT;
      ctx.textAlign = lb.align;
      ctx.strokeStyle = 'rgba(255,255,255,0.96)';
      ctx.lineWidth = 4.5;
      ctx.strokeText(mk.label, lb.tx, lb.ty + 1);
      ctx.fillStyle = '#10231a';
      ctx.fillText(mk.label, lb.tx, lb.ty + 1);
    }

    // Disegna marcatori
    for (var m2i = 0; m2i < markers.length; m2i++) {
      var mm = markers[m2i];
      var isEnd = mm.kind === 'end';
      var isStartM = mm.kind === 'start';
      ctx.save();
      ctx.shadowColor = 'rgba(10, 25, 45, 0.35)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
      ctx.beginPath();
      ctx.arc(mm.x, mm.y, mm.r, 0, Math.PI * 2);
      ctx.fillStyle = isStartM ? '#15803d' : (isEnd ? '#dc2626' : '#ffffff');
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(mm.x, mm.y, mm.r, 0, Math.PI * 2);
      ctx.lineWidth = (isStartM || isEnd) ? 4 : 3.5;
      ctx.strokeStyle = (isStartM || isEnd) ? '#ffffff' : '#1a66e0';
      ctx.stroke();
      if (isStartM || isEnd) {
        ctx.beginPath(); ctx.arc(mm.x, mm.y, mm.r + 2.6, 0, Math.PI * 2);
        ctx.strokeStyle = isStartM ? 'rgba(21,128,61,0.55)' : 'rgba(220,38,38,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = (isStartM || isEnd) ? '#ffffff' : '#1a66e0';
      ctx.font = ((isStartM && !isPointRoute) ? '700 12.5px ' : ((isStartM || isEnd) ? '700 15px ' : '700 14px ')) + FONT;
      ctx.fillText(mm.text, mm.x, mm.y + 0.5);
    }

    var dataUrl = canvas.toDataURL('image/png');
    return {
      dataUrl: dataUrl, canvas: canvas,
      attribution: attrFull, tileSource: bestSource.id,
      labelSource: labelSource ? labelSource.id : null,
      mode: reqMode, effectiveMode: effectiveMode,
      zoom: z, width: W, height: H
    };
  }

  TP.MapImage = { render: render, _chooseZoom: chooseZoom, _modeInfo: modeInfo, _wrapText: wrapText };
})();
