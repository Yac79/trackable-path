/* ============================================================
   Trackable Path – esportazione GPX (punti ogni 10 m) e KML
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  var G = TP.Geo;
  function T(k, v) { return TP.I18N ? TP.I18N.t(k, v) : k; }
  function fmtD(km, dec) { return TP.Units ? TP.Units.fmtDist(km, dec === undefined ? 1 : dec) : G.fmtNum(km, dec === undefined ? 1 : dec) + ' km'; }
  function fmtE(m, dec) { return TP.Units ? TP.Units.fmtEle(m, dec === undefined ? 0 : dec) : G.fmtNum(m, dec === undefined ? 0 : dec) + ' m'; }
  if (TP.I18N && TP.I18N.add) {
    TP.I18N.add({
      'gpx.descLoop': { en: 'Loop {profile} of {km}, direction: {dir}, elevation gain about {gain}. Track points every 10 metres.', it: 'Anello {profile} di {km}, senso {dir}, dislivello positivo circa {gain}. Punti traccia ogni 10 metri.' },
      'gpx.descPoint': { en: 'One way {profile} of {km}, from {ref} to {dest}, elevation gain about {gain}. Track points every 10 metres.', it: 'Solo andata {profile} di {km}, da {ref} a {dest}, dislivello positivo circa {gain}. Punti traccia ogni 10 metri.' },
      'gpx.wp.startLoop': { en: ' (start/finish)', it: ' (partenza/arrivo)' },
      'gpx.wp.start': { en: ' (start)', it: ' (partenza)' },
      'gpx.wp.end': { en: ' (finish)', it: ' (arrivo)' },
      'gpx.kml.fullDesc': { en: 'Full track with all points (every ~{step}) for Google Earth and compatible devices.', it: 'Traccia completa con tutti i punti (ogni ~{step}) per Google Earth e dispositivi compatibili.' },
      'gpx.kml.lightDesc': { en: 'Simplified track (points every ~{step}) for Google My Maps.', it: 'Traccia semplificata (punti ogni ~{step}) per Google My Maps.' },
      'gpx.kml.fullName': { en: 'Full route', it: 'Percorso completo' },
      'gpx.kml.routeName': { en: 'Route', it: 'Percorso' },
      'gpx.kml.oneWay': { en: 'One way · ', it: 'Solo andata · ' },
      'gpx.kml.direction': { en: 'Direction: {dir} · ', it: 'Senso {dir} · ' },
      'gpx.oneWayPrefix': { en: 'One way ', it: 'Solo andata ' },
      'gpx.loopPrefix': { en: 'Loop ', it: 'Anello ' },
      'gpx.gainLabel': { en: 'elevation gain +{gain}.', it: 'dislivello +{gain}.' }
    });
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  function lat(v) { return Number(v).toFixed(7); }
  function lon(v) { return Number(v).toFixed(7); }
  function ele(v) { return (typeof v === 'number' && isFinite(v)) ? Number(v).toFixed(1) : '0.0'; }

  function fileBaseName(result, ext, suffix) {
    var r = result.route, ref = result.ref;
    var prof = (result.profile && result.profile.label) || '';
    var isPoint = result.rideType === 'point' || (result.input && result.input.rideType === 'point');
    var base = 'TrackablePath_' + G.slugify(ref.name);
    if (isPoint && result.dest) base += '_' + G.slugify(result.dest.name);
    var ride = isPoint ? 'point' : 'loop';
    var rideSlug = (TP.CONFIG && TP.CONFIG.rideTypes && TP.CONFIG.rideTypes[ride] && TP.CONFIG.rideTypes[ride].fileSlug) || (isPoint ? 'andata' : 'anello');
    var lang = (TP.I18N && TP.I18N.getLang) ? TP.I18N.getLang() : 'it';
    var suffixOut = suffix;
    if (lang === 'en' && suffix === 'completo') suffixOut = 'full';
    if (lang === 'en' && suffix === 'ibrida') suffixOut = 'hybrid';
    var distVal = TP.Units ? TP.Units.distVal(r.km) : r.km;
    return base + '_' + rideSlug + '_' + Math.round(distVal) + (TP.Units ? TP.Units.distUnit() : 'km') + '_' + G.slugify(prof) + (suffixOut ? '_' + G.slugify(suffixOut) : '') + '.' + ext;
  }

  function isPointResult(result) {
    return result.rideType === 'point' || (result.input && result.input.rideType === 'point');
  }

  /* GPX 1.1: waypoint principali + traccia con un punto ogni 10 metri */
  function buildGPX(result) {
    var r = result.route;
    var point = isPointResult(result);
    var destName = result.dest ? result.dest.name : (r.waypoints.length ? r.waypoints[r.waypoints.length - 1].name : '');
    var profLabel = (result.profile && result.profile.label) || '';
    var name = point
      ? 'Trackable Path – ' + result.ref.name + ' → ' + destName + ' – ' + fmtD(r.km, 1)
      : 'Trackable Path – ' + result.ref.name + ' – ' + fmtD(r.km, 1);
    var desc = point
      ? T('gpx.descPoint', { profile: profLabel, km: fmtD(r.km, 1), ref: result.ref.name, dest: destName, gain: fmtE(r.dPlus, 0) })
      : T('gpx.descLoop', { profile: profLabel, km: fmtD(r.km, 1), dir: r.directionLabel, gain: fmtE(r.dPlus, 0) });
    var out = [];
    out.push('<?xml version="1.0" encoding="UTF-8"?>');
    out.push('<gpx version="1.1" creator="Trackable Path ' + TP.CONFIG.version + '" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">');
    out.push('  <metadata>');
    out.push('    <name>' + esc(name) + '</name>');
    out.push('    <desc>' + esc(desc) + '</desc>');
    out.push('    <time>' + new Date().toISOString() + '</time>');
    out.push('  </metadata>');

    // Waypoint principali: per l'anello l'arrivo coincide con la partenza; per il solo andata è distinto
    var wps = r.waypoints.filter(function (w) { return point ? true : w.kind !== 'end'; });
    wps.forEach(function (w) {
      var suffix = '';
      if (w.kind === 'start') suffix = T(point ? 'gpx.wp.start' : 'gpx.wp.startLoop');
      else if (w.kind === 'end') suffix = T('gpx.wp.end');
      out.push('  <wpt lat="' + lat(w.lat) + '" lon="' + lon(w.lon) + '">');
      if (typeof w.ele === 'number') out.push('    <ele>' + ele(w.ele) + '</ele>');
      out.push('    <name>' + esc(w.seq + '. ' + w.name + suffix) + '</name>');
      if (w.zone) out.push('    <desc>' + esc(w.zone) + '</desc>');
      out.push('  </wpt>');
    });

    out.push('  <trk>');
    out.push('    <name>' + esc(name) + '</name>');
    out.push('    <type>cycling</type>');
    out.push('    <trkseg>');
    var pts = r.points10m;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      out.push('      <trkpt lat="' + lat(p.lat) + '" lon="' + lon(p.lon) + '"><ele>' + ele(p.ele) + '</ele></trkpt>');
    }
    out.push('    </trkseg>');
    out.push('  </trk>');
    out.push('</gpx>');
    return out.join('\n');
  }

  /* KML: full=false → versione leggera (punti ogni ~45 m) per Google My Maps;
     full=true → traccia completa con tutti i punti (ogni ~10 m) per Google Earth e dispositivi compatibili. */
  function buildKMLInternal(result, full) {
    var r = result.route;
    var point = isPointResult(result);
    var destName = result.dest ? result.dest.name : '';
    var profLabel = (result.profile && result.profile.label) || '';
    var name = point
      ? 'Trackable Path – ' + result.ref.name + ' → ' + destName + ' – ' + fmtD(r.km, 1)
      : 'Trackable Path – ' + result.ref.name + ' – ' + fmtD(r.km, 1);
    var desc = (point ? T('gpx.oneWayPrefix') : T('gpx.loopPrefix')) + profLabel + ', ' + fmtD(r.km, 1) + ', ' + T('gpx.gainLabel', { gain: fmtE(r.dPlus, 0) }) + ' ' +
      (full ? T('gpx.kml.fullDesc', { step: fmtE(10, 0) }) : T('gpx.kml.lightDesc', { step: fmtE(45, 0) }));
    var pts = full ? r.points10m : G.thinByDistance(r.points10m, 45);
    var coords = pts.map(function (p) {
      return Number(p.lon).toFixed(6) + ',' + Number(p.lat).toFixed(6) + ',' + ele(p.ele);
    }).join(' ');
    var out = [];
    out.push('<?xml version="1.0" encoding="UTF-8"?>');
    out.push('<kml xmlns="http://www.opengis.net/kml/2.2">');
    out.push('<Document>');
    out.push('  <name>' + esc(name) + '</name>');
    out.push('  <description>' + esc(desc) + '</description>');
    out.push('  <Style id="percorso"><LineStyle><color>ffe0661a</color><width>4</width></LineStyle></Style>');
    out.push('  <Style id="tappa"><IconStyle><color>ff1ca6e0</color><scale>1.1</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/cycling.png</href></Icon></IconStyle></Style>');
    out.push('  <Style id="partenza"><IconStyle><color>ff3a8a1f</color><scale>1.25</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/flag.png</href></Icon></IconStyle></Style>');
    out.push('  <Style id="arrivo"><IconStyle><color>ff1a1ae6</color><scale>1.25</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/flag.png</href></Icon></IconStyle></Style>');
    out.push('  <Placemark>');
    out.push('    <name>' + esc((full ? T('gpx.kml.fullName') : T('gpx.kml.routeName')) + ' (' + fmtD(r.km, 1) + ')') + '</name>');
    out.push('    <description>' + esc((point ? T('gpx.kml.oneWay') : T('gpx.kml.direction', { dir: r.directionLabel })) + profLabel) + '</description>');
    out.push('    <styleUrl>#percorso</styleUrl>');
    out.push('    <LineString>');
    out.push('      <tessellate>1</tessellate>');
    out.push('      <altitudeMode>clampToGround</altitudeMode>');
    out.push('      <coordinates>' + coords + '</coordinates>');
    out.push('    </LineString>');
    out.push('  </Placemark>');

    var wps = r.waypoints.filter(function (w) { return point ? true : w.kind !== 'end'; });
    wps.forEach(function (w) {
      var isStart = w.kind === 'start', isEnd = w.kind === 'end';
      var suffix = '';
      if (isStart) suffix = T(point ? 'gpx.wp.start' : 'gpx.wp.startLoop');
      else if (isEnd) suffix = T('gpx.wp.end');
      var style = isStart ? 'partenza' : (isEnd ? 'arrivo' : 'tappa');
      out.push('  <Placemark>');
      out.push('    <name>' + esc(w.seq + '. ' + w.name + suffix) + '</name>');
      out.push('    <description>' + esc(fmtD(w.km, 1) + (w.zone ? ' · ' + w.zone : '')) + '</description>');
      out.push('    <styleUrl>#' + style + '</styleUrl>');
      out.push('    <Point><coordinates>' + Number(w.lon).toFixed(6) + ',' + Number(w.lat).toFixed(6) + ',' + ele(w.ele) + '</coordinates></Point>');
      out.push('  </Placemark>');
    });
    out.push('</Document>');
    out.push('</kml>');
    return out.join('\n');
  }

  /* KML leggero (punti ogni ~45 m) per Google My Maps */
  function buildKML(result) { return buildKMLInternal(result, false); }
  /* KML completo (tutti i punti, ogni ~10 m) per Google Earth e dispositivi compatibili */
  function buildKMLFull(result) { return buildKMLInternal(result, true); }

  TP.GPX = {
    buildGPX: buildGPX,
    buildKML: buildKML,
    buildKMLFull: buildKMLFull,
    fileBaseName: fileBaseName,
    _esc: esc
  };
})();
