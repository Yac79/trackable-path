/* ============================================================
   Trackable Path v1.42.0 – servizi online
   Ricerca luoghi: Nominatim (indirizzi/zone), Open-Meteo (località),
   Photon (riserva e suggerimenti), BigDataCloud (nomi in reverse).
   Percorsi: BRouter · Matrice distanze: OSRM · Quote appoggi: Valhalla.
   Tag OSM (mtb:scale per il motore di riserva): OSM API.
   Tutte chiamate dal browser, senza chiavi.
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  var C = TP.CONFIG;
  if (TP.I18N && TP.I18N.add) {
    TP.I18N.add({
      'prov.err.BRouter': { en: 'The route calculation service (BRouter) is not responding. Check your internet connection and try again shortly.', it: 'Il servizio di calcolo dei percorsi (BRouter) non risponde. Controlla la connessione a internet e riprova tra poco.' },
      'prov.err.OSRM': { en: 'The distance calculation service (OSRM) is not responding. Check your internet connection and try again shortly.', it: 'Il servizio di calcolo distanze (OSRM) non risponde. Controlla la connessione a internet e riprova tra poco.' },
      'prov.err.Photon': { en: 'The place search service (Photon) is not responding. Check your internet connection and try again shortly.', it: 'Il servizio di ricerca luoghi (Photon) non risponde. Controlla la connessione a internet e riprova tra poco.' },
      'prov.err.Nominatim': { en: 'The address search service (Nominatim) is not responding. Check your internet connection and try again shortly.', it: 'Il servizio di ricerca indirizzi (Nominatim) non risponde. Controlla la connessione a internet e riprova tra poco.' },
      'prov.err.OpenMeteo': { en: 'The place lookup service (Open-Meteo) is not responding. Check your internet connection and try again shortly.', it: 'Il servizio di ricerca località (Open-Meteo) non risponde. Controlla la connessione a internet e riprova tra poco.' },
      'prov.err.Valhalla': { en: 'The elevation service (Valhalla) is not responding.', it: 'Il servizio quote (Valhalla) non risponde.' },
      'prov.err.OSM': { en: 'The OpenStreetMap data service is not responding.', it: 'Il servizio dati OpenStreetMap non risponde.' },
      'prov.err.generic': { en: 'Online service unavailable. Check your connection and try again.', it: 'Servizio online non raggiungibile. Controlla la connessione e riprova.' },
      'prov.err.inputRef': { en: 'Enter a valid start point (at least 2 characters).', it: 'Inserisci un punto di partenza valido (almeno 2 caratteri).' },
      'prov.err.geoUnreachable': { en: 'Cannot reach the address search service and do not recognise "{q}". Check your internet connection and try again.', it: 'Non riesco a raggiungere il servizio di ricerca indirizzi e non riconosco "{q}". Controlla la connessione a internet e riprova.' },
      'prov.err.geoNotFound': { en: 'Place "{q}" not found. Try a format like «Via Roma 10, Bologna» or just the town name.', it: 'Località "{q}" non trovata. Prova con un formato come «Via Roma 10, Bologna» oppure con il solo nome della città.' },
      'prov.err.osrmInvalid': { en: 'The distance calculation service returned an invalid response. Try again shortly.', it: 'Il servizio di calcolo distanze ha restituito una risposta non valida. Riprova tra poco.' },
      'prov.err.osrmNoRoute': { en: 'The fallback routing service could not find a route.', it: 'Il servizio di percorso alternativo non ha trovato il percorso.' },
      'prov.err.brouterDown': { en: 'The route calculation service is not reachable right now. Check your internet connection and try again shortly.', it: 'Il servizio di calcolo dei percorsi non è raggiungibile in questo momento. Controlla la connessione a internet e riprova tra poco.' },
      'zone.historic': { en: 'Historic centre of', it: 'Centro storico di' },
      'zone.centre': { en: 'Centre of', it: 'Centro di' },
      'zone.around': { en: 'Around', it: 'Dintorni di' },
      'ac.kind.address': { en: 'Address', it: 'Indirizzo' },
      'ac.kind.street': { en: 'Street', it: 'Via / strada' },
      'ac.kind.locality': { en: 'Locality', it: 'Località' },
      'ac.kind.place': { en: 'Place', it: 'Luogo' },
      'ac.kind.zone': { en: 'Area', it: 'Zona' }
    });
  }
  function T(k, v) { return TP.I18N ? TP.I18N.t(k, v) : k; }

  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

  function makeError(provider, userMessage, detail) {
    var e = new Error(userMessage);
    e.provider = provider;
    e.userMessage = userMessage;
    e.detail = detail || null;
    return e;
  }

  /* ---------- Rate limiter + richieste HTTP con timeout e retry ---------- */

  var queueTail = {};
  var lastCallEnd = {};

  /* v1.19.0 – cache di sessione (in memoria, si azzera a ogni ricaricamento).
     Si memorizzano solo risposte riuscite di BRouter e dati di supporto
     (matrice OSRM, quote Valhalla); i percorsi del motore di riserva non
     vengono mai messi in cache. */
  var brouterCache = new Map();        // chiave profilo|lonlats -> { text } | { candidateError: true }
  var osrmTableCache = new Map();      // chiave coordinate -> { km, sec }
  var valhallaHeightCache = new Map(); // chiave coordinate -> [quote...]
  var osmWayCache = new Map();         // v1.22.0 – wayId OSM -> grado S0..S6 | null (senza mtb:scale)
  function resetSessionCaches() {
    brouterCache.clear();
    osrmTableCache.clear();
    valhallaHeightCache.clear();
    osmWayCache.clear();
  }
  function sessionCacheStats() {
    return { brouter: brouterCache.size, osrmTable: osrmTableCache.size, valhallaHeight: valhallaHeightCache.size, osmWays: osmWayCache.size };
  }

  function schedule(key, intervalMs, task) {
    var prev = queueTail[key] || Promise.resolve();
    var run = prev.then(function () {
      var wait = Math.max(0, (lastCallEnd[key] || 0) + intervalMs - Date.now());
      return sleep(wait).then(task);
    });
    queueTail[key] = run.then(function () {}, function () {});
    return run.then(function (v) { lastCallEnd[key] = Date.now(); return v; },
      function (e) { lastCallEnd[key] = Date.now(); throw e; });
  }

  async function request(url, options) {
    var messages = {
      BRouter: T('prov.err.BRouter'),
      OSRM: T('prov.err.OSRM'),
      Photon: T('prov.err.Photon'),
      Nominatim: T('prov.err.Nominatim'),
      OpenMeteo: T('prov.err.OpenMeteo'),
      Valhalla: T('prov.err.Valhalla'),
      OSM: T('prov.err.OSM')
    };
    var opts = options || {};
    var timeout = opts.timeout || 15000;
    var retries = typeof opts.retries === 'number' ? opts.retries : C.timing.retries;
    var provider = opts.provider || 'Servizio';
    var lastErr = null;
    for (var attempt = 0; attempt <= retries; attempt++) {
      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, timeout);
      try {
        var fetchOpts = { method: opts.method || 'GET', headers: opts.headers || {}, signal: controller.signal };
        if (opts.body) fetchOpts.body = opts.body;
        var res = await fetch(url, fetchOpts);
        var text = await res.text();
        clearTimeout(timer);
        var retryable = res.status === 429 || res.status >= 500;
        if (!res.ok) {
          lastErr = new Error('HTTP ' + res.status + ': ' + text.slice(0, 160));
          lastErr.status = res.status;
          var retryAfter = (res.headers && typeof res.headers.get === 'function') ? res.headers.get('retry-after') : null;
          if (retryAfter) lastErr.retryAfter = retryAfter;
          if (!retryable) break;
        } else {
          if (opts.expect === 'text') return text;
          try {
            return JSON.parse(text);
          } catch (parseErr) {
            lastErr = new Error('Risposta non valida: ' + text.slice(0, 160));
          }
        }
      } catch (e) {
        clearTimeout(timer);
        lastErr = e;
        if (e && e.name === 'AbortError') lastErr = new Error('Timeout dopo ' + timeout + ' ms');
      }
      if (attempt < retries) await sleep(C.timing.retryBaseDelay * Math.pow(2, attempt));
    }
    var reqErr = makeError(provider, messages[provider] || T('prov.err.generic'), lastErr);
    if (lastErr && lastErr.status) reqErr.status = lastErr.status;
    if (lastErr && lastErr.retryAfter) reqErr.retryAfter = lastErr.retryAfter;
    throw reqErr;
  }

  function normalize(str) {
    return String(str || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function titleCase(str) {
    return String(str || '').toLowerCase().replace(/(^|[\s'’\-])([a-zàèéìòù])/g, function (m, a, b) { return a + b.toUpperCase(); });
  }

  function uniqPush(arr, v) {
    if (v && arr.indexOf(v) < 0) arr.push(v);
  }

  /* ============================================================
     GEODATA – utilità indirizzi
     ============================================================ */

  var STREET_RE = /\b(via|viale|piazzale|piazza|corso|vicolo|largo|strada|salita|discesa|contrada|borgo|lungomare|molo|calle|campo|rua|loc\.|localit[aà])\b/i;

  function looksLikeAddress(text) {
    return STREET_RE.test(text) || /\b\d{1,4}[a-zA-Z]?\b/.test(text);
  }

  function stripNoise(text) {
    return String(text || '')
      .replace(/\b\d{5}\b/g, ' ')
      .replace(/\([A-Z]{2}\)\s*$/i, ' ')
      .replace(/[,;]+$/g, '')
      .replace(/\s+/g, ' ').trim();
  }

  /* Varianti di una query di indirizzo: "Bologna via X 40" ↔ "via X 40, Bologna" */
  function buildAddressVariants(text) {
    var clean = String(text || '').replace(/\s+/g, ' ').trim();
    var out = [];
    uniqPush(out, clean);
    var caps = stripNoise(clean);
    var m = caps.match(STREET_RE);
    if (m && m.index > 2) {
      var city = caps.slice(0, m.index).replace(/[,;\-]+$/g, '').trim();
      var street = caps.slice(m.index).trim();
      if (city && street && city.split(/\s+/).length <= 4 && !/\d/.test(city)) {
        uniqPush(out, city + ', ' + street);
        uniqPush(out, street + ', ' + city);
      }
    }
    var parts = caps.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    if (parts.length === 2) {
      uniqPush(out, parts[1] + ', ' + parts[0]);
    } else if (parts.length >= 3) {
      uniqPush(out, parts[parts.length - 1] + ', ' + parts.slice(0, parts.length - 1).join(', '));
    }
    return out.slice(0, 4);
  }

  /* Possibili nomi di città/paese contenuti in una frase con indirizzo */
  function extractPlaceCandidates(text) {
    var out = [];
    var clean = String(text || '').replace(/\s+/g, ' ').trim();
    var caps = stripNoise(clean);
    var parts = caps.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    if (parts.length >= 2) {
      uniqPush(out, parts[parts.length - 1]);
      if (parts.length >= 3) uniqPush(out, parts[parts.length - 2]);
    }
    var m = caps.match(STREET_RE);
    if (m && m.index > 2) {
      var prefix = caps.slice(0, m.index).replace(/[,;\-]+$/g, '').trim();
      if (prefix && prefix.split(/\s+/).length <= 4 && !/\d/.test(prefix)) uniqPush(out, prefix);
    }
    if (!STREET_RE.test(clean)) uniqPush(out, clean);
    return out.filter(function (p) { return p.length >= 2 && p.length <= 60 && /[a-zA-Zàèéìòù]/i.test(p); });
  }

  function bboxFromCenter(lat, lon, radiusKm) {
    var dLat = radiusKm / 111.32;
    var dLon = radiusKm / (111.32 * Math.max(0.2, Math.cos(lat * Math.PI / 180)));
    return [lon - dLon, lat + dLat, lon + dLon, lat - dLat];
  }

  /* ============================================================
     NOMINATIM – indirizzi, luoghi e zone (ricerca esplicita)
     ============================================================ */

  function mapNominatim(r) {
    var bb = Array.isArray(r.boundingbox) && r.boundingbox.length === 4 ? r.boundingbox.map(Number) : null;
    return {
      name: r.name || (r.display_name ? String(r.display_name).split(',')[0].trim() : ''),
      label: r.display_name || r.name || '',
      lat: parseFloat(r.lat),
      lon: parseFloat(r.lon),
      bbox: bb ? [bb[2], bb[1], bb[3], bb[0]] : null, // [ovest, nord, est, sud]
      category: r.category || '',
      type: r.type || '',
      addresstype: r.addresstype || '',
      placeRank: r.place_rank || 0,
      importance: r.importance || 0,
      address: r.address || {},
      source: 'nominatim'
    };
  }

  function nominatimSearch(query, opts) {
    opts = opts || {};
    var url = C.services.nominatim + '?format=jsonv2&addressdetails=1&limit=' + (opts.limit || 5) + '&accept-language=it&q=' + encodeURIComponent(query);
    return schedule('nominatim', C.timing.nominatimInterval, function () {
      return request(url, { provider: 'Nominatim', timeout: C.timing.nominatimTimeout, retries: 1 });
    }).then(function (data) {
      return (Array.isArray(data) ? data : []).map(mapNominatim).filter(function (f) {
        return isFinite(f.lat) && isFinite(f.lon) && (f.name || f.label);
      });
    });
  }

  function pickNominatim(feats, query, mode) {
    if (!feats || !feats.length) return null;
    var key = normalize(query);
    var best = null, bestScore = -Infinity;
    for (var i = 0; i < feats.length; i++) {
      var f = feats[i], s = 0;
      var nm = normalize(f.name);
      var addr = f.address || {};
      var isItalian = (addr.country_code || '').toLowerCase() === 'it' || /italia/i.test(f.label || '');
      if (isItalian) s += 4; else s -= 0.5;
      if (mode === 'address') {
        if (addr.house_number) s += 2.5;
        if (f.category === 'highway' || addr.road) s += 2.5;
        if (f.category === 'building' || f.addresstype === 'house' || f.addresstype === 'building') s += 1.5;
        if (/^(city|town|village|hamlet|administrative|municipality)$/.test(f.addresstype)) s += 0.8;
        if (STREET_RE.test(key) && STREET_RE.test(f.name || '')) s += 1;
      } else {
        if (f.category === 'place' || /^(city|town|village|hamlet|locality|municipality|suburb)$/.test(f.addresstype)) s += 3;
        if (/^(region|county|state)$/.test(f.addresstype)) s += 1;
        if (f.category === 'highway' || f.category === 'building' || f.category === 'waterway') s -= 2;
      }
      if (nm && key === nm) s += 5;
      else if (nm && (key.indexOf(nm) >= 0)) s += 2;
      else {
        var tokens = key.split(/\s+/).filter(function (t) { return t.length > 2 && !STREET_RE.test(t); });
        var hits = 0;
        tokens.forEach(function (t) { if (nm.indexOf(t) === 0 || f.label && normalize(f.label).indexOf(t) >= 0) hits++; });
        if (tokens.length) s += 2.5 * hits / tokens.length;
      }
      s += Math.min(0.8, (f.importance || 0));
      if (s > bestScore) { bestScore = s; best = f; }
    }
    return best;
  }

  function shortLabelFromNominatim(f) {
    var addr = f.address || {};
    var city = addr.city || addr.town || addr.village || addr.municipality || '';
    if (addr.road || f.category === 'highway') {
      var road = (f.name && f.category === 'highway') ? f.name : (addr.road || f.name || '');
      var hn = addr.house_number ? ' ' + addr.house_number : '';
      return (road + hn + (city ? ', ' + city : '')).trim();
    }
    if (f.name) {
      if (city && normalize(f.name) !== normalize(city) && (/^(city|town|village|hamlet|municipality|suburb|quarter|neighbourhood)$/.test(f.addresstype) === false) && f.category !== 'place') {
        return f.name + ', ' + city;
      }
      return f.name;
    }
    return f.label;
  }

  function refFromNominatim(f, source) {
    return {
      name: shortLabelFromNominatim(f),
      label: f.label || shortLabelFromNominatim(f),
      lat: f.lat, lon: f.lon,
      bbox: f.bbox,
      source: source || 'nominatim',
      approximate: false
    };
  }

  /* ============================================================
     OPEN-METEO – località (GeoNames) e suggerimenti
     ============================================================ */

  function openMeteoSearch(query, opts) {
    opts = opts || {};
    var count = opts.limit || 8;
    var url = C.services.openMeteoGeo + '?name=' + encodeURIComponent(query) + '&count=' + count + '&language=it&format=json';
    return schedule('openmeteo', C.timing.openMeteoInterval, function () {
      return request(url, { provider: 'OpenMeteo', timeout: opts.timeout || C.timing.openMeteoTimeout, retries: opts.retries === undefined ? 1 : opts.retries });
    }).then(function (data) {
      var res = (data && data.results ? data.results : []).filter(function (r) {
        return r && r.name && isFinite(r.latitude) && isFinite(r.longitude);
      });
      return res.map(function (r) {
        return { name: r.name, lat: r.latitude, lon: r.longitude, country: r.country || '', countryCode: r.country_code || '', admin1: r.admin1 || '', admin2: r.admin2 || '', feature: r.feature_code || '', population: r.population || 0 };
      });
    });
  }

  function pickOpenMeteo(list, key) {
    var best = null, bestScore = -Infinity;
    for (var i = 0; i < list.length; i++) {
      var r = list[i], sc = 0;
      if (r.countryCode === 'IT' || /italia/i.test(r.country)) sc += 2.5;
      if (normalize(r.name) === key) sc += 4;
      else if (normalize(r.name).indexOf(key) >= 0 || key.indexOf(normalize(r.name)) >= 0) sc += 1.5;
      if (/^PPL/.test(r.feature)) sc += 1;
      sc += Math.min(1.5, Math.log10(Math.max(10, r.population)) / 4);
      if (sc > bestScore) { bestScore = sc; best = r; }
    }
    return best;
  }

  function refFromOpenMeteo(r, approximate, originalQuery, reason) {
    return {
      name: r.name,
      label: r.name + (r.admin1 ? ', ' + r.admin1 : ''),
      lat: r.lat, lon: r.lon,
      state: r.admin1,
      source: 'open-meteo',
      approximate: !!approximate,
      originalQuery: originalQuery || r.name,
      reason: reason || null
    };
  }

  /* ============================================================
     PHOTON – riserva e suggerimenti (con cooldown se non risponde)
     ============================================================ */

  var photonDownUntil = 0;
  var PHOTON_BIAS_ZOOM = 8;
  var PHOTON_BIAS_SCALE = 0.2;
  var PHOTON_CLUSTER_METERS = 300;

  function validAnchor(a) {
    if (!a) return null;
    var lat = Number(a.lat), lon = Number(a.lon);
    if (!isFinite(lat) || !isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    return { lat: lat, lon: lon };
  }

  function mapPhotonFeature(f) {
    var p = f.properties || {};
    var lonlat = f.geometry && f.geometry.coordinates || [null, null];
    return {
      name: p.name || p.street || '',
      lat: lonlat[1],
      lon: lonlat[0],
      bbox: Array.isArray(p.extent) && p.extent.length === 4 ? p.extent.slice() : null,
      kind: p.type || '',
      osmKey: p.osm_key || '',
      osmValue: p.osm_value || '',
      osmId: p.osm_id || null,
      housenumber: p.housenumber || '',
      city: p.city || p.town || p.village || '',
      county: p.county || '',
      state: p.state || '',
      country: p.country || '',
      district: p.district || '',
      locality: p.locality || '',
      suburb: p.suburb || '',
      municipality: p.municipality || '',
      street: p.street || '',
      postcode: p.postcode || ''
    };
  }

  function photonSearch(query, opts) {
    opts = opts || {};
    cleanPhotonCooldown();
    if (Date.now() < photonDownUntil) return Promise.resolve([]);
    var limit = opts.limit || 6;
    var url = C.services.photon + '/api/?q=' + encodeURIComponent(query) + '&limit=' + limit;
    var anchor = validAnchor(opts.anchor);
    if (anchor) {
      url += '&lat=' + anchor.lat.toFixed(6) + '&lon=' + anchor.lon.toFixed(6) +
        '&zoom=' + PHOTON_BIAS_ZOOM + '&location_bias_scale=' + PHOTON_BIAS_SCALE;
    }
    var key = opts.suggest ? 'photon-suggest' : 'photon';
    var interval = opts.suggest ? 250 : C.timing.photonInterval;
    return schedule(key, interval, function () {
      return request(url, { provider: 'Photon', timeout: opts.timeout || C.timing.photonSearchTimeout, retries: 0 });
    }).then(function (data) {
      return (data && data.features ? data.features : []).map(mapPhotonFeature).filter(function (f) {
        return f.name && isFinite(f.lat) && isFinite(f.lon);
      });
    }).catch(function () {
      photonDownUntil = Date.now() + C.timing.photonCooldownMs;
      return [];
    });
  }

  function cleanPhotonCooldown() { /* segnaposto per chiarezza */ }

  function photonKind(f) {
    if (!f) return 'place';
    if (f.housenumber || f.osmKey === 'building' || f.kind === 'house' || f.osmValue === 'house' || f.osmValue === 'building') return 'address';
    if (f.osmKey === 'highway' || f.kind === 'street') return 'street';
    if (f.osmKey === 'place') return 'locality';
    return 'place';
  }

  function photonMainName(f) {
    if (!f) return '';
    var kind = photonKind(f);
    if (kind === 'address') {
      var street = f.street || f.name || '';
      if (f.housenumber && normalize(street).indexOf(normalize(f.housenumber)) < 0) street = (street + ' ' + f.housenumber).trim();
      return street;
    }
    return f.name || f.street || '';
  }

  function photonSubLocality(f) {
    if (!f) return '';
    var loc = f.locality || '';
    var dist = f.district || '';
    var city = f.city || '';
    var sub = loc || dist || f.suburb || f.municipality || '';
    // Se la locality contiene il district (es. "Il Cantone di Pieve Modolena" vs "Pieve Modolena"), usa il district più breve.
    if (dist && loc && normalize(loc).indexOf(normalize(dist)) >= 0 && dist.length < loc.length) sub = dist;
    if (sub && (normalize(sub) === normalize(city) || normalize(sub) === normalize(f.name || f.street || ''))) return '';
    return sub;
  }

  function photonDisplayName(f) {
    var main = photonMainName(f);
    var kind = photonKind(f);
    if (kind === 'street' || kind === 'address') {
      var sub = photonSubLocality(f);
      return sub ? main + ', ' + sub : main;
    }
    return main;
  }

  function photonLabel(f) {
    var main = photonMainName(f);
    var kind = photonKind(f);
    var city = f.city || '';
    var bits = [main];
    if (kind === 'street' || kind === 'address') {
      var sub = photonSubLocality(f);
      if (sub) bits.push(sub);
      if (city && normalize(city) !== normalize(main) && normalize(city) !== normalize(sub)) bits.push(city);
    } else {
      var loc = f.locality || '';
      var dist = f.district || '';
      if (loc && normalize(loc) !== normalize(main) && normalize(loc) !== normalize(city)) bits.push(loc);
      else if (dist && normalize(dist) !== normalize(main) && normalize(dist) !== normalize(city)) bits.push(dist);
      if (city && normalize(city) !== normalize(main) && normalize(city) !== normalize(loc)) bits.push(city);
      else if (f.state && normalize(f.state) !== normalize(main) && normalize(f.state) !== normalize(city) && normalize(f.state) !== normalize(loc)) bits.push(f.state);
    }
    if (normalize(f.country) && !/italia/i.test(f.country)) bits.push(f.country);
    var out = [];
    bits.forEach(function (b) {
      if (!b) return;
      var nb = normalize(b);
      if (!out.some(function (x) { return normalize(x) === nb; })) out.push(b);
    });
    return out.join(', ');
  }

  function photonKindDetail(kind) {
    var key = kind === 'address' ? 'ac.kind.address' : (kind === 'street' ? 'ac.kind.street' : (kind === 'locality' ? 'ac.kind.locality' : (kind === 'zone' ? 'ac.kind.zone' : 'ac.kind.place')));
    return T(key);
  }

  function photonDetail(f) {
    var kind = photonKind(f);
    var parts = [photonKindDetail(kind)];
    var pc = String(f && f.postcode || '').trim();
    if (pc) parts.push(pc);
    return parts.join(' · ');
  }

  function clusterPhotonFeatures(list) {
    if (!Array.isArray(list)) return [];
    var used = new Array(list.length);
    var out = [];
    for (var i = 0; i < list.length; i++) {
      if (used[i]) continue;
      var f = list[i];
      var kind = photonKind(f);
      if (kind !== 'street' && kind !== 'address') { used[i] = true; out.push(f); continue; }
      used[i] = true;
      var group = [f];
      var nameKey = normalize(photonMainName(f));
      var cityKey = normalize(f.city || '');
      var pcF = normalize(f.postcode || '');
      for (var j = i + 1; j < list.length; j++) {
        if (used[j]) continue;
        var g = list[j];
        if (photonKind(g) !== kind) continue;
        if (normalize(photonMainName(g)) !== nameKey) continue;
        if (normalize(g.city || '') !== cityKey) continue;
        var pcG = normalize(g.postcode || '');
        if (pcF && pcG) {
          if (pcF !== pcG) continue;
        } else {
          var dF = normalize(f.district || f.locality || '');
          var dG = normalize(g.district || g.locality || '');
          if (!dF || !dG || dF !== dG) continue;
        }
        var dist = (TP.Geo && TP.Geo.distanceM) ? TP.Geo.distanceM({ lat: f.lat, lon: f.lon }, { lat: g.lat, lon: g.lon }) : Infinity;
        if (!(dist <= PHOTON_CLUSTER_METERS)) continue;
        group.push(g);
        used[j] = true;
      }
      // rappresentante: locality = district, poi classe stradale più importante, poi il primo
      var rep = group[0], best = -Infinity;
      group.forEach(function (x) {
        var score = 0;
        if (x.locality && x.district && normalize(x.locality) === normalize(x.district)) score += 20;
        var hw = String(x.osmValue || '');
        if (hw === 'secondary' || hw === 'secondary_link') score += 4;
        else if (hw === 'tertiary' || hw === 'tertiary_link') score += 3;
        else if (hw === 'unclassified') score += 2;
        else if (hw === 'residential') score += 1;
        if (score > best) { best = score; rep = x; }
      });
      out.push(rep);
    }
    return out;
  }

  function proximityScore(lat, lon, anchor) {
    var a = validAnchor(anchor);
    if (!a) return 0;
    var la = Number(lat), lo = Number(lon);
    if (!isFinite(la) || !isFinite(lo)) return 0;
    var d = (TP.Geo && TP.Geo.distanceM) ? TP.Geo.distanceM({ lat: a.lat, lon: a.lon }, { lat: la, lon: lo }) : Infinity;
    if (!isFinite(d)) return 0;
    if (d <= 15000) return 2.5;
    if (d <= 40000) return 1.2;
    if (d <= 80000) return 0.4;
    return 0;
  }

  function nominatimKind(f) {
    if (f && f.address && f.address.house_number) return 'address';
    if (f && f.category === 'highway') return 'street';
    if (f && (f.category === 'place' || f.category === 'boundary')) return 'locality';
    return 'place';
  }
  function nominatimDetail(f) {
    var parts = [photonKindDetail(nominatimKind(f))];
    var pc = String(f && f.address && f.address.postcode || '').trim();
    if (pc) parts.push(pc);
    return parts.join(' · ');
  }

  /* ============================================================
     BIGDATACLOUD – geocodifica inversa (nomi delle località)
     ============================================================ */

  function bigDataCloudReverse(lat, lon) {
    var url = C.services.bigDataCloud + '?latitude=' + lat.toFixed(6) + '&longitude=' + lon.toFixed(6) + '&localityLanguage=it';
    return schedule('bdc', C.timing.bdcInterval, function () {
      return request(url, { provider: 'BDC', timeout: C.timing.bdcTimeout, retries: 1 });
    }).then(function (data) {
      if (!data) return null;
      var name = data.city || data.locality || '';
      if (!name && data.localityInfo && data.localityInfo.administrative && data.localityInfo.administrative.length) {
        var adm = data.localityInfo.administrative;
        for (var i = adm.length - 1; i >= 0; i--) {
          if (adm[i].name && adm[i].adminLevel >= 8) { name = adm[i].name; break; }
        }
      }
      return name ? { name: name, props: { source: 'bigdatacloud', city: data.city, locality: data.locality }, lat: lat, lon: lon } : null;
    });
  }

  async function photonReverse(lat, lon) {
    try {
      var alt = await bigDataCloudReverse(lat, lon);
      if (alt && alt.name) return alt;
    } catch (e) { /* prova con Photon */ }
    if (Date.now() < photonDownUntil) return null;
    var url = C.services.photon + '/reverse?lat=' + lat.toFixed(6) + '&lon=' + lon.toFixed(6) + '&limit=1';
    try {
      var data = await schedule('photon', C.timing.photonInterval, function () {
        return request(url, { provider: 'Photon', timeout: 6000, retries: 0 });
      });
      if (data && data.features && data.features.length) {
        var props = data.features[0].properties || {};
        var name = '';
        if (props.osm_key === 'place' && props.name) name = props.name;
        else name = props.city || props.town || props.village || props.municipality || props.district || props.locality || props.name || '';
        if (name) return { name: name, props: {}, lat: lat, lon: lon };
      }
    } catch (e2) { photonDownUntil = Date.now() + C.timing.photonCooldownMs; }
    return null;
  }

  /* Nome più specifico (frazione/località) per un punto: usato solo quando il
     comune restituito da BigDataCloud si ripete lungo il percorso. */
  async function photonLocalityReverse(lat, lon) {
    if (Date.now() < photonDownUntil) return null;
    var url = C.services.photon + '/reverse?lat=' + lat.toFixed(6) + '&lon=' + lon.toFixed(6) + '&limit=1';
    try {
      var data = await schedule('photon', 400, function () {
        return request(url, { provider: 'Photon', timeout: 5000, retries: 0 });
      });
      if (!data || !data.features || !data.features.length) return null;
      var p = data.features[0].properties || {};
      if (p.osm_key === 'place' && p.name) return { name: p.name };
      var cand = p.locality || p.district || p.suburb || p.city_district || p.hamlet || p.quarter || p.neighbourhood || '';
      if (cand) return { name: cand };
      return null;
    } catch (e) {
      photonDownUntil = Date.now() + C.timing.photonCooldownMs;
      return null;
    }
  }

  /* ============================================================
     Risoluzione di un punto (partenza / arrivo)
     ============================================================ */

  async function resolveReference(text, pick) {
    var clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean.length < 2) throw makeError('Input', T('prov.err.inputRef'));
    // 0) suggerimento scelto dall'utente: coordinate già certe
    if (pick && isFinite(pick.lat) && isFinite(pick.lon)) {
      return { name: pick.name || pick.label || clean, label: pick.label || pick.name || clean, lat: Number(pick.lat), lon: Number(pick.lon), source: pick.source || 'suggerimento', approximate: false };
    }
    var key = normalize(clean);
    var fb = C.fallbackPlaces[key];
    if (fb && typeof fb.lat === 'number' && !fb.bbox) {
      return { name: fb.name, label: fb.name, lat: fb.lat, lon: fb.lon, source: 'locale', approximate: false };
    }
    var isAddr = looksLikeAddress(clean);

    // 1) Nominatim: indirizzi, vie, piazze, città
    var nominatimErr = null;
    var variants = buildAddressVariants(clean);
    var tries = Math.min(variants.length, 2);
    for (var vi = 0; vi < tries; vi++) {
      var feats = [];
      try {
        feats = await nominatimSearch(variants[vi], { limit: 5 });
      } catch (e) {
        nominatimErr = e;
        break;
      }
      if (feats.length) {
        var best = pickNominatim(feats, clean, isAddr ? 'address' : 'reference');
        if (best) return refFromNominatim(best, 'nominatim');
      }
    }

    // 2) Open-Meteo: città/località (anche estraendo la città da un indirizzo)
    var omQueries = [];
    uniqPush(omQueries, clean);
    extractPlaceCandidates(clean).forEach(function (p) { uniqPush(omQueries, p); });
    if (isAddr) {
      // prova prima i nomi di città più plausibili, poi la stringa intera
      omQueries = omQueries.slice(1).concat(omQueries.slice(0, 1));
    }
    for (var qi = 0; qi < Math.min(omQueries.length, 3); qi++) {
      var alt = [];
      try { alt = await openMeteoSearch(omQueries[qi], { timeout: C.timing.openMeteoSearchTimeout, limit: 6 }); } catch (eAlt) { alt = []; }
      if (!alt.length) continue;
      var chosen = pickOpenMeteo(alt, normalize(omQueries[qi]));
      if (chosen) {
        var approx = isAddr || normalize(omQueries[qi]) !== key;
        return refFromOpenMeteo(chosen, approx, clean, approx ? 'city-fallback' : (nominatimErr ? 'nominatim-unavailable' : null));
      }
    }

    // 3) Photon: ultimo tentativo (se raggiungibile)
    var ph = await photonSearch(clean, { timeout: C.timing.photonSearchTimeout, limit: 5 });
    if (ph.length) {
      var f0 = ph[0];
      return { name: f0.name || clean, label: photonLabel(f0), lat: f0.lat, lon: f0.lon, source: 'photon', approximate: false };
    }

    if (nominatimErr && !isAddr) {
      throw makeError('Geocoding', T('prov.err.geoUnreachable', { q: clean }), nominatimErr);
    }
    throw makeError('Geocoding', T('prov.err.geoNotFound', { q: clean }));
  }

  /* ============================================================
     Risoluzione delle zone (anche descrittive: "centro storico di X")
     ============================================================ */

  function parseZoneModifier(part) {
    var t = String(part || '').trim();
    var m;
    var zh = T('zone.historic'), zc = T('zone.centre'), za = T('zone.around');
    if ((m = t.match(/^(?:(?:il|lo)\s+)?centro\s+storico\s+(?:di|del|della|dei|degli|delle|d['’]|in)\s+(.+)$/i)) ||
        (m = t.match(/^(.+?)[,\s]+centro\s+storico$/i)) ||
        (m = t.match(/^(?:the\s+)?historic\s+cent(?:re|er)\s+of\s+(.+)$/i)) ||
        (m = t.match(/^(.+?)[,\s]+historic\s+cent(?:re|er)$/i))) {
      return { type: 'centroStorico', place: m[1].trim(), radiusKm: C.zoneRadiiKm.centroStorico, prefix: zh + ' ' };
    }
    if ((m = t.match(/^(?:(?:il|lo)\s+)?centro\s+(?:di|del|della|dei|degli|delle|d['’])\s+(.+)$/i)) ||
        (m = t.match(/^(?:the\s+)?cent(?:re|er)\s+of\s+(.+)$/i))) {
      return { type: 'centro', place: m[1].trim(), radiusKm: C.zoneRadiiKm.centro, prefix: zc + ' ' };
    }
    if ((m = t.match(/^(?:i\s+|le\s+|gli\s+)?dintorni\s+di\s+(.+)$/i)) ||
        (m = t.match(/^(?:the\s+)?(?:outskirts|around|near)\s+(?:of\s+)?(.+)$/i))) {
      return { type: 'dintorni', place: m[1].trim(), radiusKm: C.zoneRadiiKm.dintorni, prefix: za + ' ' };
    }
    return null;
  }

  async function resolvePlaceCenter(name) {
    var clean = String(name || '').trim();
    var key = normalize(clean);
    var fb = C.fallbackPlaces[key];
    if (fb) return { name: fb.name, lat: fb.lat, lon: fb.lon };
    try {
      var feats = await nominatimSearch(clean, { limit: 3 });
      if (feats.length) {
        var best = pickNominatim(feats, clean, 'reference');
        if (best) return { name: best.name || clean, lat: best.lat, lon: best.lon };
      }
    } catch (e) { /* riserva Open-Meteo */ }
    try {
      var alt = await openMeteoSearch(clean, { timeout: C.timing.openMeteoSearchTimeout, limit: 5 });
      var chosen = pickOpenMeteo(alt, key);
      if (chosen) return { name: chosen.name, lat: chosen.lat, lon: chosen.lon };
    } catch (e2) { /* nessun risultato */ }
    return null;
  }

  function makeSyntheticZone(mod, center) {
    var placeName = center.name || mod.place;
    return {
      name: mod.prefix + titleCase(placeName),
      lat: center.lat, lon: center.lon,
      bbox: bboxFromCenter(center.lat, center.lon, mod.radiusKm),
      source: 'sintetica',
      synthetic: true
    };
  }

  function pickZoneNominatim(feats, part) {
    if (!feats || !feats.length) return null;
    var key = normalize(part);
    var best = null, bestScore = -Infinity;
    for (var i = 0; i < feats.length; i++) {
      var f = feats[i], s = 0;
      var addr = f.address || {};
      if ((addr.country_code || '').toLowerCase() === 'it' || /italia/i.test(f.label || '')) s += 3; else s -= 1;
      if (f.bbox) s += 4;
      if (f.category === 'place') s += 2.5;
      if (/^(region|county|city|town|village|hamlet|municipality|suburb|island)$/.test(f.addresstype) || /^(region|county|city|town|village|hamlet|municipality|suburb|island)$/.test(f.type)) s += 2.5;
      if (f.category === 'natural' || /mountain_range|peak|wood|valley|hill/.test(f.type)) s += 2;
      if (f.category === 'leisure' || f.category === 'boundary') s += 2;
      if ((f.category === 'highway' || f.category === 'building' || f.category === 'amenity') && !f.bbox) s -= 2;
      if (normalize(f.name) === key) s += 4;
      else if (normalize(f.name).indexOf(key) >= 0 || key.indexOf(normalize(f.name)) >= 0) s += 2;
      if (f.bbox && f.bbox[2] - f.bbox[0] > 4) s -= 2.5; // bbox troppo enormi (es. regioni vastissime)
      if (s > bestScore) { bestScore = s; best = f; }
    }
    return best;
  }

  async function resolveZonesDetailed(text) {
    var clean = String(text || '').trim()
      .replace(/,\s*(centro\s+storico|centro|historic\s+cent(?:re|er))\b/gi, ' $1'); // "Bologna, centro storico" → "Bologna centro storico"
    if (clean.length < 2) return { zones: [], unresolved: [] };
    var parts = clean.split(/\s+(?:e|and)\s+|\s*,\s*|\s*;\s*/i).map(function (s) { return s.trim(); }).filter(function (s) { return s.length >= 2; });
    if (!parts.length) parts = [clean];
    var zones = [], unresolved = [], seen = {};

    function addZone(z) {
      var nk = normalize(z.name) + '|' + z.lat.toFixed(2) + ',' + z.lon.toFixed(2);
      if (!seen[nk]) { seen[nk] = true; zones.push(z); }
    }

    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      var mod = parseZoneModifier(part);
      if (mod) {
        var center = await resolvePlaceCenter(mod.place);
        if (center) { addZone(makeSyntheticZone(mod, center)); continue; }
        unresolved.push(part);
        continue;
      }
      // 1) fallback locali (es. Colli Berici, Colli Euganei)
      var key = normalize(part);
      var fb = C.fallbackPlaces[key];
      if (fb && fb.bbox) {
        addZone({ name: fb.name, lat: fb.lat, lon: fb.lon, bbox: fb.bbox.slice(), source: 'locale' });
        continue;
      }
      // 2) Nominatim (zone, parchi, città, comprensori)
      var found = false;
      try {
        var feats = await nominatimSearch(part, { limit: 5 });
        var bz = pickZoneNominatim(feats, part);
        if (bz) {
          var r2 = C.zoneRadiiKm.fallback;
          addZone({
            name: bz.name || titleCase(part),
            lat: bz.lat, lon: bz.lon,
            bbox: bz.bbox || bboxFromCenter(bz.lat, bz.lon, r2),
            source: 'nominatim'
          });
          found = true;
        }
      } catch (e) { /* riserva Open-Meteo */ }
      if (found) continue;
      // 3) Open-Meteo (solo località; area sintetica attorno al centro)
      try {
        var alt = await openMeteoSearch(part, { timeout: C.timing.openMeteoSearchTimeout, limit: 5 });
        var chosen = pickOpenMeteo(alt, key);
        if (chosen && (normalize(chosen.name).indexOf(key) >= 0 || key.indexOf(normalize(chosen.name)) >= 0)) {
          addZone({
            name: chosen.name, lat: chosen.lat, lon: chosen.lon,
            bbox: bboxFromCenter(chosen.lat, chosen.lon, C.zoneRadiiKm.fallback),
            source: 'open-meteo',
            synthetic: true
          });
          continue;
        }
      } catch (e2) { /* ignora */ }
      unresolved.push(part);
    }
    return { zones: zones, unresolved: unresolved };
  }

  /* ============================================================
     SUGGERIMENTI (autocompletamento) e ricerca esatta indirizzo
     ============================================================ */

  async function suggest(query, opts) {
    opts = opts || {};
    var clean = String(query || '').replace(/\s+/g, ' ').trim();
    if (clean.length < 2) return [];
    var anchor = validAnchor(opts.anchor);
    var res = await Promise.all([
      openMeteoSearch(clean, { timeout: C.timing.openMeteoSearchTimeout, limit: 6, retries: 0 }).catch(function () { return []; }),
      photonSearch(clean, { suggest: true, timeout: C.timing.photonSuggestTimeout, limit: 6, anchor: anchor }).catch(function () { return []; })
    ]);
    var om = res[0] || [], ph = clusterPhotonFeatures(res[1] || []);
    var out = [];
    function push(it) {
      var loc = (it.kind === 'locality' || it.kind === 'place');
      it._key = loc ? ('loc:' + normalize(it.label)) : (normalize(it.label) + '|' + Number(it.lat).toFixed(3) + ',' + Number(it.lon).toFixed(3));
      out.push(it);
    }
    var key = normalize(clean);
    function relevance(name, kind, italian, extra) {
      var n = normalize(name || '');
      var s = 0;
      if (n === key) s += 10;
      else if (n.indexOf(key) === 0) s += 6;
      else if (new RegExp('(^|[\\s,])' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(n)) s += 3.5;
      else if (n.indexOf(key) >= 0) s += 1.5;
      if (italian) s += 3;
      if (kind === 'address') s += 1.2;
      return s + (extra || 0);
    }
    // Photon (vie, civici, luoghi) quando disponibile
    ph.forEach(function (f) {
      var kind = photonKind(f);
      var isAddress = (kind === 'address' || kind === 'street');
      var italian = /italia/i.test(f.country || '') || f.country === '';
      var label = photonLabel(f);
      var primary = photonMainName(f);
      var sc = relevance(primary, isAddress ? 'address' : 'place', italian, 0) - (italian ? 0 : 2) + proximityScore(f.lat, f.lon, anchor);
      if (!isAddress && f.osmKey === 'place') sc += 0.4;
      push({
        label: label, name: primary, displayName: photonDisplayName(f), detail: photonDetail(f),
        kind: kind, lat: f.lat, lon: f.lon, bbox: f.bbox, source: 'photon', _score: sc
      });
    });
    om.forEach(function (r) {
      var label = r.name + (r.admin1 ? ', ' + r.admin1 : '') + (r.country && !/italia/i.test(r.country) ? ', ' + r.country : '');
      var italian = r.countryCode === 'IT' || /italia/i.test(r.country);
      var sc = relevance(r.name, 'place', italian, Math.min(1.2, Math.log10(Math.max(10, r.population)) / 5)) - (italian ? 0 : 2) + proximityScore(r.lat, r.lon, anchor);
      push({
        label: label, name: r.name,
        detail: photonKindDetail('locality') + (r.admin2 && r.admin2 !== r.name ? ' · ' + r.admin2 : ''),
        kind: 'locality', lat: r.lat, lon: r.lon, bbox: null, source: 'open-meteo', _score: sc
      });
    });
    out.sort(function (a, b) { return (b._score || 0) - (a._score || 0); });
    var seen = {}, uniq = [];
    out.forEach(function (it) {
      if (seen[it._key]) return;
      seen[it._key] = true;
      uniq.push(it);
    });
    return uniq.slice(0, 7).map(function (it) { delete it._score; delete it._key; return it; });
  }

  /* Ricerca esatta (esplicita) di un indirizzo con Nominatim */
  async function lookupAddress(query) {
    var clean = String(query || '').replace(/\s+/g, ' ').trim();
    if (clean.length < 3) return [];
    var variants = buildAddressVariants(clean);
    var feats = [];
    var lastErr = null;
    for (var vi = 0; vi < Math.min(variants.length, 2); vi++) {
      try { feats = await nominatimSearch(variants[vi], { limit: 6 }); } catch (e) { lastErr = e; break; }
      if (feats.length) break;
    }
    if (lastErr && !feats.length) throw lastErr;
    var isAddr = looksLikeAddress(clean);
    // ordina: prima i più pertinenti
    var sorted = feats.slice().sort(function (a, b) {
      var sa = 0, sb = 0;
      if (isAddr) {
        if (a.address && a.address.house_number) sa += 2; if (b.address && b.address.house_number) sb += 2;
        if (a.category === 'highway') sa += 1.5; if (b.category === 'highway') sb += 1.5;
      } else {
        if (a.category === 'place') sa += 2; if (b.category === 'place') sb += 2;
      }
      return sb - sa;
    });
    return sorted.slice(0, 6).map(function (f) {
      return {
        label: f.label, name: shortLabelFromNominatim(f),
        detail: nominatimDetail(f),
        kind: nominatimKind(f), lat: f.lat, lon: f.lon, bbox: f.bbox, source: 'nominatim'
      };
    });
  }

  /* ============================================================
     Facciata "Photon" (nome storico) usata dal planner
     ============================================================ */

  var Photon = {
    search: photonSearch,
    reverse: photonReverse,
    reverseLocality: photonLocalityReverse,
    resolveReference: resolveReference,
    resolveZones: async function (text) {
      var r = await resolveZonesDetailed(text);
      return r.zones;
    },
    resolveZonesDetailed: resolveZonesDetailed
  };

  /* ============================================================
     OSRM – matrice distanze/tempi bici (screening dei candidati)
     ============================================================ */

  function cloneMatrix(m) {
    return {
      km: m.km.map(function (row) { return row.slice(); }),
      sec: m.sec.map(function (row) { return row.slice(); })
    };
  }

  function osrmTable(points) {
    var coords = points.map(function (p) { return p.lon.toFixed(5) + ',' + p.lat.toFixed(5); }).join(';');
    if (osrmTableCache.has(coords)) return Promise.resolve(cloneMatrix(osrmTableCache.get(coords)));
    var url = C.services.osrmTable + '/' + coords + '?annotations=distance,duration';
    return schedule('osrm', C.timing.osrmInterval, function () {
      return request(url, { provider: 'OSRM', timeout: C.timing.osrmTimeout });
    }).then(function (data) {
      if (!data || data.code !== 'Ok' || !Array.isArray(data.distances)) {
        throw makeError('OSRM', T('prov.err.osrmInvalid'), data && data.message);
      }
      var km = data.distances.map(function (row) {
        return row.map(function (v) { return v === null || v === undefined ? Infinity : v / 1000; });
      });
      var sec = data.durations.map(function (row) {
        return row.map(function (v) { return v === null || v === undefined ? Infinity : v; });
      });
      var out = { km: km, sec: sec };
      osrmTableCache.set(coords, out);
      return cloneMatrix(out);
    });
  }

  /* ============================================================
     VALHALLA – quote puntuali degli appoggi (servizio di supporto)
     ============================================================ */

  function valhallaHeight(points) {
    var key = points.map(function (p) { return Number(p.lat).toFixed(6) + ',' + Number(p.lon).toFixed(6); }).join(';');
    if (valhallaHeightCache.has(key)) return Promise.resolve(valhallaHeightCache.get(key).slice());
    var body = JSON.stringify({ shape: points.map(function (p) { return { lat: p.lat, lon: p.lon }; }), range: true });
    return request(C.services.valhallaHeight, {
      provider: 'Valhalla', method: 'POST', timeout: C.timing.valhallaTimeout, retries: 1,
      headers: { 'Content-Type': 'application/json' }, body: body
    }).then(function (data) {
      if (!data || !Array.isArray(data.range_height)) return null;
      var out = data.range_height.map(function (x) { return x[1]; });
      valhallaHeightCache.set(key, out.slice());
      return out;
    });
  }

  /* ============================================================
     VALHALLA – indicazioni di svolta lungo la traccia finale (v1.41.0)
     Restituisce la risposta trace_route (trip.legs[].maneuvers + shape)
     senza mai ricalcolare il percorso scelto da Trackable Path.
     ============================================================ */
  async function valhallaTraceRoute(points, lang) {
    if (!Array.isArray(points) || points.length < 2) return null;
    var body = JSON.stringify({
      shape: points.map(function (p) { return { lat: p.lat, lon: p.lon }; }),
      costing: 'bicycle',
      shape_match: 'map_snap',
      filters: { attributes: ['edge.names', 'edge.way_id', 'shape'], action: 'include' },
      directions_options: { units: 'kilometers', language: lang === 'it' ? 'it-IT' : 'en-US' }
    });
    var data = await request(C.services.valhallaBase + '/trace_route', {
      provider: 'Valhalla', method: 'POST',
      timeout: C.timing.valhallaTraceTimeout || 15000, retries: 0,
      headers: { 'Content-Type': 'application/json' }, body: body
    });
    return (data && data.trip) ? data : null;
  }

  /* ============================================================
     BROUTER – percorso bici reale con quote e tag di fondo
     ============================================================ */

  var PAVED_SURFACES = /^(asphalt|paved|concrete|concrete:lanes|concrete:plates|paving_stones|chipseal|bitumen)$/;
  var UNPAVED_SURFACES = /^(gravel|fine_gravel|compacted|unpaved|dirt|ground|grass|earth|mud|sand|pebblestone|wood|woodchips|grass_paver|soil|rock|unhewn_cobblestone)$/;

  function parseWayTags(str) {
    var tags = {};
    String(str || '').split(' ').forEach(function (t) {
      var i = t.indexOf('=');
      if (i > 0) tags[t.slice(0, i)] = t.slice(i + 1);
    });
    return tags;
  }

  function surfaceCategory(tags) {
    var s = (tags.surface || '').toLowerCase();
    if (PAVED_SURFACES.test(s)) return 'paved';
    if (UNPAVED_SURFACES.test(s)) return 'unpaved';
    if (s) return 'other'; // cobblestone, sett, ecc.
    var hw = tags.highway || '';
    if (hw === 'track' || hw === 'path' || hw === 'bridleway') return 'unpaved';
    if (/^(residential|living_street|unclassified|service|tertiary|tertiary_link|secondary|secondary_link|primary|primary_link|cycleway|footway|pedestrian)$/.test(hw)) return 'paved';
    return 'other';
  }

  /* ============================================================
     v1.13.0 – Intervalli di fondo lungo il percorso
     Restituisce segmenti contigui { fromKm, toKm, cat } con cat =
     'paved' | 'unpaved' | 'other'; le categorie adiacenti uguali
     vengono unite. Se totalKm è valido, le lunghezze vengono
     normalizzate sulla lunghezza totale della traccia.
     ============================================================ */
  function buildSurfaceSegments(entries, totalKm) {
    if (!Array.isArray(entries) || !entries.length) return [];
    var sum = 0;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (e && e.length > 0 && isFinite(e.length)) sum += e.length;
    }
    if (!(sum > 0)) return [];
    var target = (typeof totalKm === 'number' && isFinite(totalKm) && totalKm > 0) ? totalKm : sum;
    var scale = target / sum;
    var out = [];
    var pos = 0;
    for (var j = 0; j < entries.length; j++) {
      var en = entries[j];
      if (!en || !(en.length > 0) || !isFinite(en.length)) continue;
      var len = en.length * scale;
      if (!(len > 0)) continue;
      var start = pos;
      var end = Math.min(target, pos + len);
      pos = end;
      if (!(end > start)) continue;
      var cat = (en.cat === 'paved' || en.cat === 'unpaved' || en.cat === 'other') ? en.cat : 'other';
      var last = out[out.length - 1];
      if (last && last.cat === cat) last.toKm = end;
      else out.push({ fromKm: start, toKm: end, cat: cat });
    }
    if (!out.length) return [];
    out[out.length - 1].toKm = target;
    return out;
  }

  function surfaceSegmentsFromMessages(messages, totalKm) {
    if (!Array.isArray(messages) || messages.length < 2) return [];
    var header = messages[0];
    var iDist = header.indexOf('Distance');
    var iTags = header.indexOf('WayTags');
    if (iDist < 0) iDist = 3;
    if (iTags < 0) iTags = 9;
    var entries = [];
    for (var r = 1; r < messages.length; r++) {
      var row = messages[r];
      if (!row) continue;
      var d = parseFloat(row[iDist]) || 0;
      if (!(d > 0)) continue;
      entries.push({ length: d / 1000, cat: surfaceCategory(parseWayTags(row[iTags])) });
    }
    return buildSurfaceSegments(entries, totalKm);
  }

  /* ============================================================
     v1.37.0 – Intervalli di traffico lungo il percorso (per il taglio
     manuale dei manici): segmenti { fromKm, toKm, cls, cyc, net, track,
     highway } con cls = 'busy' | 'medium' | 'quiet'. Stessa classificazione
     dei totali (aggregateMessages / valhallaTraceStats).
     ============================================================ */
  function brouterTrafficClass(tags) {
    var hw = tags.highway || 'unknown';
    var maxspeed = parseFloat(tags.maxspeed);
    var fast = isFinite(maxspeed) ? maxspeed > 50 : true;
    var cls = 'quiet';
    if (hw === 'trunk' || hw === 'primary' || hw === 'trunk_link' || hw === 'primary_link') cls = 'busy';
    else if (hw === 'secondary' || hw === 'secondary_link') cls = fast ? 'busy' : 'medium';
    else if (hw === 'tertiary' || hw === 'tertiary_link') cls = 'medium';
    return {
      cls: cls,
      cyc: (hw === 'cycleway' || tags.cycleway) ? 1 : 0,
      net: (tags.route_bicycle_ncn || tags.route_bicycle_rcn || tags.route_bicycle_icn) ? 1 : 0,
      track: hw === 'track' ? 1 : 0,
      highway: hw
    };
  }

  function valhallaTrafficClass(e) {
    var rc = e.road_class || 'unknown';
    var speed = Number(e.speed) || 0;
    var cls = 'quiet';
    if (rc === 'primary' || rc === 'trunk' || rc === 'motorway') cls = 'busy';
    else if (rc === 'secondary') cls = (!speed || speed > 50) ? 'busy' : 'medium';
    else if (rc === 'tertiary') cls = 'medium';
    var cyc = (e.use === 'cycleway' || (e.cycle_lane && e.cycle_lane !== 'none')) ? 1 : 0;
    return { cls: cls, cyc: cyc, net: cyc, track: e.use === 'track' ? 1 : 0, highway: rc };
  }

  function sameTrafficClass(a, b) {
    return a.cls === b.cls && a.cyc === b.cyc && a.net === b.net && a.track === b.track && a.highway === b.highway;
  }

  function buildTrafficSegments(entries, totalKm) {
    if (!Array.isArray(entries) || !entries.length) return [];
    var sum = 0;
    for (var i = 0; i < entries.length; i++) {
      var e0 = entries[i];
      if (e0 && e0.length > 0 && isFinite(e0.length)) sum += e0.length;
    }
    if (!(sum > 0)) return [];
    var target = (typeof totalKm === 'number' && isFinite(totalKm) && totalKm > 0) ? totalKm : sum;
    var scale = target / sum;
    var out = [], pos = 0;
    for (var j = 0; j < entries.length; j++) {
      var en = entries[j];
      if (!en || !(en.length > 0) || !isFinite(en.length)) continue;
      var len = en.length * scale;
      if (!(len > 0)) continue;
      var start = pos;
      var end = Math.min(target, pos + len);
      pos = end;
      if (!(end > start)) continue;
      var seg = { fromKm: start, toKm: end, cls: en.cls, cyc: en.cyc ? 1 : 0, net: en.net ? 1 : 0, track: en.track ? 1 : 0, highway: en.highway || 'unknown' };
      var last = out[out.length - 1];
      if (last && sameTrafficClass(last, seg)) last.toKm = end;
      else out.push(seg);
    }
    if (!out.length) return [];
    out[out.length - 1].toKm = target;
    return out;
  }

  function trafficSegmentsFromMessages(messages, totalKm) {
    if (!Array.isArray(messages) || messages.length < 2) return [];
    var header = messages[0];
    var iDist = header.indexOf('Distance');
    var iTags = header.indexOf('WayTags');
    if (iDist < 0) iDist = 3;
    if (iTags < 0) iTags = 9;
    var entries = [];
    for (var r = 1; r < messages.length; r++) {
      var row = messages[r];
      if (!row) continue;
      var d = parseFloat(row[iDist]) || 0;
      if (!(d > 0)) continue;
      var tc = brouterTrafficClass(parseWayTags(row[iTags]));
      tc.length = d / 1000;
      entries.push(tc);
    }
    return buildTrafficSegments(entries, totalKm);
  }

  function trafficSegmentsFromValhallaEdges(edges, totalKm) {
    if (!Array.isArray(edges) || !edges.length) return [];
    var rows = [];
    for (var i = 0; i < edges.length; i++) {
      var e = edges[i];
      if (!e) continue;
      var len = Number(e.length) || 0;
      if (!(len > 0)) continue;
      var rawBi = e.begin_shape_index;
      var bi = (rawBi === null || rawBi === undefined || rawBi === '') ? NaN : Number(rawBi);
      var tc = valhallaTrafficClass(e);
      tc.length = len;
      rows.push({ hasIdx: isFinite(bi), order: isFinite(bi) ? bi : 0, idx: i, entry: tc });
    }
    if (!rows.length) return [];
    var allIdx = rows.every(function (r) { return r.hasIdx; });
    if (allIdx) rows.sort(function (a, b) { return a.order - b.order || a.idx - b.idx; });
    return buildTrafficSegments(rows.map(function (r) { return r.entry; }), totalKm);
  }

  /* ============================================================
     v1.20.0 – Difficoltà tecnica MTB (Singletrail-Skala S0–S6)
     BRouter include mtb:scale nei WayTags solo per il profilo mtb.
     Restituisce segmenti contigui { fromKm, toKm, grade } con grade
     'S0'..'S6' oppure null (tratto non classificato / S.N/D).
     ============================================================ */
  function parseMtbScale(tags) {
    var raw = String((tags && tags['mtb:scale']) || '').trim().toLowerCase();
    var m = raw.match(/^([0-6])([+-])?$/);
    if (!m) return null;
    return 'S' + m[1];
  }

  function buildMtbScaleSegments(entries, totalKm) {
    if (!Array.isArray(entries) || !entries.length) return [];
    var sum = 0;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (e && e.length > 0 && isFinite(e.length)) sum += e.length;
    }
    if (!(sum > 0)) return [];
    var target = (typeof totalKm === 'number' && isFinite(totalKm) && totalKm > 0) ? totalKm : sum;
    var scale = target / sum;
    var out = [];
    var pos = 0;
    for (var j = 0; j < entries.length; j++) {
      var en = entries[j];
      if (!en || !(en.length > 0) || !isFinite(en.length)) continue;
      var len = en.length * scale;
      if (!(len > 0)) continue;
      var start = pos;
      var end = Math.min(target, pos + len);
      pos = end;
      if (!(end > start)) continue;
      var grade = (en.grade && /^S[0-6]$/.test(en.grade)) ? en.grade : null;
      var last = out[out.length - 1];
      if (last && last.grade === grade) last.toKm = end;
      else out.push({ fromKm: start, toKm: end, grade: grade });
    }
    if (!out.length) return [];
    out[out.length - 1].toKm = target;
    return out;
  }

  function mtbScaleSegmentsFromMessages(messages, totalKm) {
    if (!Array.isArray(messages) || messages.length < 2) return [];
    var header = messages[0];
    var iDist = header.indexOf('Distance');
    var iTags = header.indexOf('WayTags');
    if (iDist < 0) iDist = 3;
    if (iTags < 0) iTags = 9;
    var entries = [];
    for (var r = 1; r < messages.length; r++) {
      var row = messages[r];
      if (!row) continue;
      var d = parseFloat(row[iDist]) || 0;
      if (!(d > 0)) continue;
      entries.push({ length: d / 1000, grade: parseMtbScale(parseWayTags(row[iTags])) });
    }
    return buildMtbScaleSegments(entries, totalKm);
  }

  /* ============================================================
     v1.22.0 – Difficoltà MTB nel motore di riserva (OSRM + Valhalla)
     Valhalla trace_attributes espone edge.way_id: si conservano le way OSM
     lungo la traccia (con lunghezze normalizzate) e, solo per il percorso
     finale dei profili MTB, si leggono i tag mtb:scale in un'unica richiesta
     batch all'API OSM (a blocchi di maxWaysPerRequest), con cache di sessione.
     ============================================================ */
  function buildWaySegments(entries, totalKm) {
    if (!Array.isArray(entries) || !entries.length) return [];
    var sum = 0;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (e && e.length > 0 && isFinite(e.length)) sum += e.length;
    }
    if (!(sum > 0)) return [];
    var target = (typeof totalKm === 'number' && isFinite(totalKm) && totalKm > 0) ? totalKm : sum;
    var scale = target / sum;
    var out = [];
    var pos = 0;
    for (var j = 0; j < entries.length; j++) {
      var en = entries[j];
      if (!en || !(en.length > 0) || !isFinite(en.length)) continue;
      var len = en.length * scale;
      if (!(len > 0)) continue;
      var start = pos;
      var end = Math.min(target, pos + len);
      pos = end;
      if (!(end > start)) continue;
      var rawWid = en.wayId;
      var wid = (rawWid === null || rawWid === undefined || rawWid === '') ? null : String(rawWid).trim();
      if (wid !== null && (!/^\d+$/.test(wid) || wid === '0')) wid = null;
      var last = out[out.length - 1];
      if (last && last.wayId === wid) last.toKm = end;
      else out.push({ fromKm: start, toKm: end, wayId: wid });
    }
    if (!out.length) return [];
    out[out.length - 1].toKm = target;
    return out;
  }

  /* Way OSM lungo gli edge Valhalla ordinati per begin_shape_index (se presente
     in tutti); le way consecutive uguali vengono unite. */
  function waySegmentsFromValhallaEdges(edges, totalKm) {
    if (!Array.isArray(edges) || !edges.length) return [];
    var rows = [];
    for (var i = 0; i < edges.length; i++) {
      var e = edges[i];
      if (!e) continue;
      var len = Number(e.length) || 0;
      if (!(len > 0)) continue;
      var rawBi = e.begin_shape_index;
      var bi = (rawBi === null || rawBi === undefined || rawBi === '') ? NaN : Number(rawBi);
      rows.push({ hasIdx: isFinite(bi), order: isFinite(bi) ? bi : 0, idx: i, length: len, wayId: e.way_id });
    }
    if (!rows.length) return [];
    var allIdx = rows.every(function (r) { return r.hasIdx; });
    if (allIdx) rows.sort(function (a, b) { return a.order - b.order || a.idx - b.idx; });
    return buildWaySegments(rows.map(function (r) { return { length: r.length, wayId: r.wayId }; }), totalKm);
  }

  /* Segmenti S { fromKm, toKm, grade } dalle way OSM e dalla mappa
     { wayId: 'S0'..'S6' | null } ricavata dai tag mtb:scale. */
  function mtbScaleSegmentsFromWays(waySegments, grades, totalKm) {
    if (!Array.isArray(waySegments) || !waySegments.length) return [];
    var entries = [];
    for (var i = 0; i < waySegments.length; i++) {
      var s = waySegments[i];
      if (!s) continue;
      var len = Number(s.toKm) - Number(s.fromKm);
      if (!(len > 0) || !isFinite(len)) continue;
      var wid = (s.wayId === null || s.wayId === undefined) ? '' : String(s.wayId).trim();
      var grade = (wid && grades && Object.prototype.hasOwnProperty.call(grades, wid)) ? grades[wid] : null;
      if (!grade || !/^S[0-6]$/.test(grade)) grade = null;
      entries.push({ length: len, grade: grade });
    }
    return buildMtbScaleSegments(entries, totalKm);
  }

  /* XML dell'API OSM (GET /api/0.6/ways?ways=...):
     v1.39.0 – estrae tutti i tag utili agli avvisi del terreno; resta il wrapper
     parseOsmWaysMtbScale per compatibilità con i test e il limite S. */
  function emptyOsmWayTags() {
    return { mtbScale: null, smoothness: null, tracktype: null, surface: null, ford: null, sacScale: null, seasonal: null, accessConditional: null, bicycle: null };
  }

  function parseOsmWaysTags(xml) {
    var text = String(xml || '');
    if (!text.trim()) throw new Error('Risposta OSM vuota');
    var doc;
    try { doc = new DOMParser().parseFromString(text, 'text/xml'); } catch (e) { throw new Error('XML OSM non valido'); }
    if (!doc || typeof doc.getElementsByTagName !== 'function') throw new Error('XML OSM non valido');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('XML OSM non valido');
    var ways = doc.getElementsByTagName('way');
    var out = {};
    for (var i = 0; i < ways.length; i++) {
      var w = ways[i];
      var id = String(w.getAttribute('id') || '').trim();
      if (!/^\d+$/.test(id)) continue;
      var info = emptyOsmWayTags();
      var tags = w.getElementsByTagName('tag');
      for (var j = 0; j < tags.length; j++) {
        var k = tags[j].getAttribute('k');
        var v = tags[j].getAttribute('v');
        if (k === 'mtb:scale') info.mtbScale = parseMtbScale({ 'mtb:scale': v });
        else if (k === 'smoothness') info.smoothness = String(v || '').trim().toLowerCase() || null;
        else if (k === 'tracktype') info.tracktype = String(v || '').trim().toLowerCase() || null;
        else if (k === 'surface') info.surface = String(v || '').trim().toLowerCase() || null;
        else if (k === 'ford') { var fv = String(v || '').trim().toLowerCase(); info.ford = (fv && fv !== 'no') ? fv : null; }
        else if (k === 'sac_scale') info.sacScale = String(v || '').trim() || null;
        else if (k === 'seasonal') { var sv = String(v || '').trim(); info.seasonal = (sv && sv.toLowerCase() !== 'no') ? sv : null; }
        else if (k === 'access:conditional') info.accessConditional = String(v || '').trim() || null;
        else if (k === 'bicycle') info.bicycle = String(v || '').trim().toLowerCase() || null;
      }
      out[id] = info;
    }
    return out;
  }

  function parseOsmWaysMtbScale(xml) {
    var all = parseOsmWaysTags(xml), out = {};
    Object.keys(all).forEach(function (id) {
      var g = all[id] && all[id].mtbScale;
      out[id] = (g && /^S[0-6]$/.test(g)) ? g : null;
    });
    return out;
  }

  function normalizeCachedWayTags(entry) {
    if (entry && typeof entry === 'object') {
      var base = emptyOsmWayTags();
      Object.keys(base).forEach(function (k) { if (entry[k] !== undefined) base[k] = entry[k]; });
      if (!/^S[0-6]$/.test(base.mtbScale || '')) base.mtbScale = null;
      return base;
    }
    var t = emptyOsmWayTags();
    t.mtbScale = (typeof entry === 'string' && /^S[0-6]$/.test(entry)) ? entry : null;
    return t;
  }

  async function fetchOsmWaysBatch(batch) {
    var url = C.services.osmWays + '?ways=' + batch.join(',');
    var interval = (C.timing && typeof C.timing.osmInterval === 'number' && C.timing.osmInterval >= 0) ? C.timing.osmInterval : 250;
    var timeout = (C.timing && typeof C.timing.osmTimeout === 'number' && C.timing.osmTimeout > 0) ? C.timing.osmTimeout : 8000;
    return schedule('osm', interval, function () {
      return request(url, { provider: 'OSM', timeout: timeout, retries: 1, expect: 'text' });
    });
  }

  /* Legge i tag OSM delle way richieste (batch + cache di sessione condivisa).
     Restituisce { wayId: { mtbScale, smoothness, tracktype, surface, ford, sacScale, seasonal, accessConditional, bicycle } }. */
  async function fetchOsmWayTagsForIds(wayIds) {
    var ids = [], seen = {};
    (Array.isArray(wayIds) ? wayIds : []).forEach(function (w) {
      var id = String(w === null || w === undefined ? '' : w).trim();
      if (!/^\d+$/.test(id) || id === '0' || seen[id]) return;
      seen[id] = true;
      ids.push(id);
    });
    var out = {}, missing = [];
    ids.forEach(function (id) {
      if (osmWayCache.has(id)) out[id] = normalizeCachedWayTags(osmWayCache.get(id));
      else missing.push(id);
    });
    if (missing.length) {
      var cfgMax = (C.fallbackMtbScale && Number(C.fallbackMtbScale.maxWaysPerRequest)) || 200;
      var chunkSize = Math.max(1, Math.floor(cfgMax));
      for (var i = 0; i < missing.length; i += chunkSize) {
        var batch = missing.slice(i, i + chunkSize);
        var xml = await fetchOsmWaysBatch(batch);
        var parsed = parseOsmWaysTags(xml);
        for (var b = 0; b < batch.length; b++) {
          var id = batch[b];
          var raw = Object.prototype.hasOwnProperty.call(parsed, id) ? parsed[id] : null;
          var info = raw ? normalizeCachedWayTags(raw) : emptyOsmWayTags();
          osmWayCache.set(id, info);
          out[id] = info;
        }
      }
    }
    return out;
  }

  /* Gradi mtb:scale { wayId: 'S0'..'S6' | null } (usato da planner/limite S). */
  async function osmMtbScaleForWays(wayIds) {
    var all = await fetchOsmWayTagsForIds(wayIds), grades = {};
    Object.keys(all).forEach(function (id) {
      var g = all[id] && all[id].mtbScale;
      grades[id] = (g && /^S[0-6]$/.test(g)) ? g : null;
    });
    return grades;
  }

  /* v1.39.0 - tag OSM completi per gli avvisi del terreno (stessa cache/batch). */
  async function osmWayTagsForWays(wayIds) {
    return fetchOsmWayTagsForIds(wayIds);
  }

  /* v1.40.0 - snapshot e ripristino della cache tag OSM per il file itinerario:
     gli avvisi del terreno restano ricalcolabili offline dopo la modifica manici. */
  function osmWayTagsSnapshot(wayIds) {
    var out = {};
    (Array.isArray(wayIds) ? wayIds : []).forEach(function (raw) {
      var id = (raw === null || raw === undefined) ? '' : String(raw).trim();
      if (!/^\d+$/.test(id) || id === '0') return;
      if (osmWayCache.has(id)) out[id] = normalizeCachedWayTags(osmWayCache.get(id));
    });
    return out;
  }

  function seedOsmWayTags(map) {
    if (!map || typeof map !== 'object') return 0;
    var count = 0;
    Object.keys(map).slice(0, 2000).forEach(function (id) {
      if (!/^\d+$/.test(id) || id === '0') return;
      var entry = map[id];
      if (!entry || typeof entry !== 'object') return;
      osmWayCache.set(id, normalizeCachedWayTags(entry));
      count++;
    });
    return count;
  }

  /* v1.34.0 – controllo di legalità ciclistica sui tag delle way.
     In Italia autostrade, tangenziali/extraurbane principali (highway=trunk) e strade
     con accesso vietato non sono percorribili in bicicletta: questi tratti vengono
     rifiutati dal planner, non solo penalizzati nel punteggio. */
  function bikeLegalViolation(tags) {
    if (!tags) return null;
    var hw = String(tags.highway || '').toLowerCase();
    var bicycle = String(tags.bicycle || '').toLowerCase();
    var access = String(tags.access || '').toLowerCase();
    var motorroad = String(tags.motorroad || '').toLowerCase();
    if (hw === 'motorway' || hw === 'motorway_link') return 'motorway';
    if (hw === 'trunk' || hw === 'trunk_link') return 'trunk';
    if (motorroad === 'yes') return 'motorroad';
    // v1.35.0 – bicycle=dismount è consentito (brevi attraversamenti pedonali in cui si scende di sella)
    if (bicycle === 'no' || bicycle === 'private' || bicycle === 'use_sidepath') return 'bicycle=' + bicycle;
    var bikeAllowed = (bicycle === 'yes' || bicycle === 'designated' || bicycle === 'permissive');
    if ((access === 'no' || access === 'private') && !bikeAllowed) return 'access=' + access;
    return null;
  }
  function bikeLegalFromMessages(messages, totalKm) {
    if (!Array.isArray(messages) || messages.length < 2) return { checked: false, ok: true, violations: [] };
    var header = messages[0];
    var iDist = header.indexOf('Distance');
    var iTags = header.indexOf('WayTags');
    if (iDist < 0) iDist = 3;
    if (iTags < 0) iTags = 9;
    var rawKm = 0, byKey = {};
    for (var r = 1; r < messages.length; r++) {
      var row = messages[r];
      var d = parseFloat(row[iDist]) || 0;
      if (!(d > 0)) continue;
      rawKm += d / 1000;
      var tags = parseWayTags(row[iTags]);
      var reason = bikeLegalViolation(tags);
      if (!reason) continue;
      var hw = String(tags.highway || '').toLowerCase() || 'unknown';
      var key = reason + '|' + hw;
      if (!byKey[key]) byKey[key] = { reason: reason, highway: hw, km: 0 };
      byKey[key].km += d / 1000;
    }
    var scale = (typeof totalKm === 'number' && totalKm > 0 && rawKm > 0) ? totalKm / rawKm : 1;
    var violations = Object.keys(byKey).map(function (k) {
      return { reason: byKey[k].reason, highway: byKey[k].highway, km: +(byKey[k].km * scale).toFixed(3) };
    });
    return { checked: true, ok: violations.length === 0, violations: violations };
  }

  function aggregateMessages(messages) {
    var result = {
      pavedKm: 0, unpavedKm: 0, otherKm: 0,
      surfaces: {},
      highways: {},
      busyKm: 0, mediumKm: 0, quietKm: 0, cyclewayKm: 0, cycleNetKm: 0, trackKm: 0
    };
    if (!Array.isArray(messages) || messages.length < 2) return null;
    var header = messages[0];
    var iDist = header.indexOf('Distance');
    var iTags = header.indexOf('WayTags');
    if (iDist < 0) iDist = 3;
    if (iTags < 0) iTags = 9;
    for (var r = 1; r < messages.length; r++) {
      var row = messages[r];
      var d = parseFloat(row[iDist]) || 0;
      if (!(d > 0)) continue;
      var tags = parseWayTags(row[iTags]);
      var cat = surfaceCategory(tags);
      if (cat === 'paved') result.pavedKm += d / 1000;
      else if (cat === 'unpaved') result.unpavedKm += d / 1000;
      else result.otherKm += d / 1000;
      var surf = tags.surface || (cat === 'unpaved' ? 'unpaved' : 'unknown');
      result.surfaces[surf] = (result.surfaces[surf] || 0) + d / 1000;
      var hw = tags.highway || 'unknown';
      result.highways[hw] = (result.highways[hw] || 0) + d / 1000;
      var maxspeed = parseFloat(tags.maxspeed);
      var fast = isFinite(maxspeed) ? maxspeed > 50 : true;
      if (hw === 'trunk' || hw === 'primary' || hw === 'trunk_link' || hw === 'primary_link') result.busyKm += d / 1000;
      else if (hw === 'secondary' || hw === 'secondary_link') { if (fast) result.busyKm += d / 1000; else result.mediumKm += d / 1000; }
      else if (hw === 'tertiary' || hw === 'tertiary_link') { result.mediumKm += d / 1000; }
      else result.quietKm += d / 1000;
      if (hw === 'cycleway' || tags.cycleway) result.cyclewayKm += d / 1000;
      if (tags.route_bicycle_ncn || tags.route_bicycle_rcn || tags.route_bicycle_icn) result.cycleNetKm += d / 1000;
      if (hw === 'track') result.trackKm += d / 1000;
    }
    return result;
  }

  /* ---------- Fallback veloce: OSRM bici + quote/attributi Valhalla ----------
     v1.19.0 – usato dal planner per un'intera generazione quando BRouter non è
     disponibile (cooldown o errore di servizio): i due motori non vengono mai
     mescolati nella stessa classifica di candidati. */
  var brouterBadUntil = 0;
  var brouterPaceMs = 0; // v1.21.0 – spaziatura adattiva (0 = usa timing.brouterInterval)

  /* opts.keepPace: usato dal planner quando riprende BRouter dopo un'attesa,
     così la spaziatura rallentata resta attiva; Home e «Riprova» la azzerano. */
  function resetBrouterCooldown(opts) {
    brouterBadUntil = 0;
    if (!opts || !opts.keepPace) brouterPaceMs = 0;
  }
  function brouterCooldownRemainingMs() { return Math.max(0, brouterBadUntil - Date.now()); }
  function brouterCurrentIntervalMs() {
    var base = C.timing.brouterInterval || 1000;
    return Math.max(base, brouterPaceMs || 0);
  }
  function slowBrouterPace() {
    var base = C.timing.brouterInterval || 1000;
    var step = (typeof C.timing.brouterRateLimitStepMs === 'number' && C.timing.brouterRateLimitStepMs > 0) ? C.timing.brouterRateLimitStepMs : 500;
    var cap = Math.max(base, C.timing.brouterRateLimitIntervalMs || 2000);
    var cur = (brouterPaceMs > 0) ? Math.max(base, brouterPaceMs) : base;
    brouterPaceMs = Math.min(cap, cur + step);
  }
  function brouterUnavailable(detail) {
    var e = makeError('BRouter', T('prov.err.brouterDown'), detail);
    e.serviceUnavailable = true;
    return e;
  }
  var VALHALLA_PAVED = /^(paved|paved_smooth|paved_rough|asphalt|concrete|concrete:lanes|paving_stones|bitumen)$/;
  var VALHALLA_UNPAVED = /^(compacted|gravel|fine_gravel|dirt|ground|grass|earth|mud|sand|path|unpaved|pebblestone|wood|rock)$/;

  function encodePolyline6(points) {
    var out = '', plat = 0, plon = 0, f = 1e6;
    for (var i = 0; i < points.length; i++) {
      var ilat = Math.round(points[i].lat * f), ilon = Math.round(points[i].lon * f);
      var ds = [ilat - plat, ilon - plon];
      for (var k = 0; k < 2; k++) {
        var v = ds[k] < 0 ? ~(ds[k] << 1) : (ds[k] << 1);
        while (v >= 0x20) { out += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; }
        out += String.fromCharCode(v + 63);
      }
      plat = ilat; plon = ilon;
    }
    return out;
  }

  async function osrmRoute(points) {
    var coords = points.map(function (p) { return p.lon.toFixed(6) + ',' + p.lat.toFixed(6); }).join(';');
    var url = C.services.osrmRoute + '/' + coords + '?overview=full&geometries=geojson&steps=false';
    var data = await schedule('osrm', C.timing.osrmInterval, function () {
      return request(url, { provider: 'OSRM', timeout: C.timing.osrmTimeout, retries: 1 });
    });
    if (!data || data.code !== 'Ok' || !data.routes || !data.routes[0]) {
      throw makeError('OSRM', T('prov.err.osrmNoRoute'), data && data.message);
    }
    var r = data.routes[0];
    var pts = r.geometry.coordinates.map(function (c) { return { lat: c[1], lon: c[0], ele: null }; });
    return { points: pts, lengthM: r.distance, durationS: r.duration };
  }

  async function attachHeights(pts) {
    var maxN = 1200;
    try {
      if (pts.length <= maxN) {
        var e = await valhallaHeight(pts);
        if (!e || e.length !== pts.length) return false;
        for (var i = 0; i < pts.length; i++) pts[i].ele = e[i];
        return true;
      }
      var samples = [], idxs = [];
      for (var k = 0; k < maxN; k++) {
        var idx = Math.round(k * (pts.length - 1) / (maxN - 1));
        samples.push(pts[idx]); idxs.push(idx);
      }
      var se = await valhallaHeight(samples);
      if (!se || se.length !== samples.length) return false;
      for (var s = 0; s < maxN - 1; s++) {
        var i0 = idxs[s], i1 = idxs[s + 1], e0 = se[s], e1 = se[s + 1];
        for (var j = i0; j < i1; j++) { var t = (j - i0) / ((i1 - i0) || 1); pts[j].ele = e0 + (e1 - e0) * t; }
      }
      pts[pts.length - 1].ele = se[se.length - 1];
      return true;
    } catch (e) { return false; }
  }

  /* Categoria di fondo di un edge Valhalla (stessa logica dei totali) */
  function valhallaEdgeSurface(e) {
    var surf = String(e && e.surface || '').toLowerCase();
    var cat;
    if (VALHALLA_PAVED.test(surf)) cat = 'paved';
    else if (VALHALLA_UNPAVED.test(surf)) cat = 'unpaved';
    else if (!surf) {
      var u = String(e && e.use || '');
      cat = (u === 'path' || u === 'track') ? 'unpaved' : (/service|residential|road|cycleway/.test(u) ? 'paved' : 'other');
    } else cat = 'other';
    return { cat: cat, surf: surf || (cat === 'unpaved' ? 'unpaved' : 'unknown') };
  }

  /* Intervalli di fondo dagli edge Valhalla ordinati lungo la traccia.
     Se tutti gli edge hanno begin_shape_index, l'ordine è quello degli indici
     della shape; altrimenti si mantiene l'ordine restituito dal servizio. */
  function surfaceSegmentsFromValhallaEdges(edges, totalKm) {
    if (!Array.isArray(edges) || !edges.length) return [];
    var rows = [];
    for (var i = 0; i < edges.length; i++) {
      var e = edges[i];
      if (!e) continue;
      var len = Number(e.length) || 0;
      if (!(len > 0)) continue;
      var rawBi = e.begin_shape_index;
      var bi = (rawBi === null || rawBi === undefined || rawBi === '') ? NaN : Number(rawBi);
      rows.push({ hasIdx: isFinite(bi), order: isFinite(bi) ? bi : 0, idx: i, length: len, cat: valhallaEdgeSurface(e).cat });
    }
    if (!rows.length) return [];
    var allIdx = rows.every(function (r) { return r.hasIdx; });
    if (allIdx) rows.sort(function (a, b) { return a.order - b.order || a.idx - b.idx; });
    return buildSurfaceSegments(rows.map(function (r) { return { length: r.length, cat: r.cat }; }), totalKm);
  }

  async function valhallaTraceStats(points, lengthM) {
    try {
      var body = JSON.stringify({
        encoded_polyline: encodePolyline6(points), shape_match: 'walk_or_snap', costing: 'bicycle',
        filters: { attributes: ['edge.surface', 'edge.road_class', 'edge.use', 'edge.names', 'edge.length', 'edge.begin_shape_index', 'edge.end_shape_index', 'edge.cycle_lane', 'edge.speed', 'edge.way_id'], action: 'include' }
      });
      var data = await request(C.services.valhallaBase + '/trace_attributes', {
        provider: 'Valhalla', method: 'POST', timeout: C.timing.valhallaTimeout, retries: 0,
        headers: { 'Content-Type': 'application/json' }, body: body
      });
      if (!data || !Array.isArray(data.edges) || !data.edges.length) return null;
      var agg = { pavedKm: 0, unpavedKm: 0, otherKm: 0, surfaces: {}, highways: {}, busyKm: 0, mediumKm: 0, quietKm: 0, cyclewayKm: 0, cycleNetKm: 0, trackKm: 0 };
      var legal = { checked: true, ok: true, violations: [] };
      var illegalRoads = {};
      var totalLen = 0;
      data.edges.forEach(function (e) {
        var len = Number(e.length) || 0; // km
        if (!(len > 0)) return;
        totalLen += len;
        var si = valhallaEdgeSurface(e);
        var cat = si.cat, sk = si.surf;
        agg.surfaces[sk] = (agg.surfaces[sk] || 0) + len;
        if (cat === 'paved') agg.pavedKm += len; else if (cat === 'unpaved') agg.unpavedKm += len; else agg.otherKm += len;
        var rc = e.road_class || 'unknown';
        agg.highways[rc] = (agg.highways[rc] || 0) + len;
        // v1.34.0 – autostrade e strade extraurbane principali/tangenziali vietate alle biciclette
        if (rc === 'motorway' || rc === 'trunk') {
          legal.ok = false;
          illegalRoads[rc] = (illegalRoads[rc] || 0) + len;
        }
        var speed = Number(e.speed) || 0;
        if (rc === 'primary' || rc === 'trunk' || rc === 'motorway') agg.busyKm += len;
        else if (rc === 'secondary') { if (!speed || speed > 50) agg.busyKm += len; else agg.mediumKm += len; }
        else if (rc === 'tertiary') agg.mediumKm += len;
        else agg.quietKm += len;
        if (e.use === 'cycleway' || (e.cycle_lane && e.cycle_lane !== 'none')) { agg.cyclewayKm += len; agg.cycleNetKm += len; }
        if (e.use === 'track') agg.trackKm += len;
      });
      if (totalLen <= 0) return null;
      var scale = (lengthM / 1000) / totalLen;
      Object.keys(agg).forEach(function (k) {
        if (typeof agg[k] === 'number') agg[k] *= scale;
        else if (agg[k] && typeof agg[k] === 'object') Object.keys(agg[k]).forEach(function (kk) { agg[k][kk] *= scale; });
      });
      Object.keys(illegalRoads).forEach(function (rc) {
        legal.violations.push({ reason: rc, highway: rc, km: +(illegalRoads[rc] * scale).toFixed(3) });
      });
      agg.legal = legal;
      agg.segments = surfaceSegmentsFromValhallaEdges(data.edges, lengthM / 1000);
      agg.waySegments = waySegmentsFromValhallaEdges(data.edges, lengthM / 1000);
      agg.trafficSegments = trafficSegmentsFromValhallaEdges(data.edges, lengthM / 1000);
      return agg;
    } catch (e) { return null; }
  }

  /* v1.25.0 – way OSM lungo una traccia qualsiasi (usata per verificare il
     limite S anche sui percorsi BRouter, che non espongono mtb:scale per i
     profili non mtb). Restituisce null se Valhalla non risponde o non dà way. */
  async function valhallaWaySegments(points, lengthM) {
    if (!Array.isArray(points) || points.length < 2) return null;
    var lenM = Number(lengthM);
    if (!(lenM > 0)) {
      if (TP.Geo && typeof TP.Geo.totalLengthM === 'function') lenM = TP.Geo.totalLengthM(points);
      else return null;
    }
    var agg = await valhallaTraceStats(points, lenM);
    if (!agg || !Array.isArray(agg.waySegments) || !agg.waySegments.length) return null;
    return agg.waySegments;
  }

  async function fallbackRoute(points) {
    var osr = await osrmRoute(points);
    var pts = osr.points;
    await attachHeights(pts);
    var ascent = 0;
    if (pts.length > 2 && typeof pts[0].ele === 'number') {
      // v1.19.1 – D+ filtrato con isteresi su traccia ricampionata (più vicino a BRouter)
      var faCfg = C.fallbackAscent || {};
      var faStep = (typeof faCfg.resampleM === 'number' && faCfg.resampleM > 0) ? faCfg.resampleM : 10;
      var faThr = (typeof faCfg.thresholdM === 'number' && faCfg.thresholdM > 0) ? faCfg.thresholdM : 10;
      var fifPts = TP.Geo.resamplePath(pts, faStep);
      ascent = TP.Geo.filteredGain(fifPts, faThr);
    }
    var agg = (await valhallaTraceStats(pts, osr.lengthM)) || {
      pavedKm: 0, unpavedKm: 0, otherKm: 0, surfaces: {}, highways: {},
      busyKm: 0, mediumKm: 0, quietKm: 0, cyclewayKm: 0, cycleNetKm: 0, trackKm: 0, segments: [], waySegments: []
    };
    var totalKm = osr.lengthM / 1000;
    var scale = totalKm > 0 ? totalKm / Math.max(1e-6, (agg.pavedKm + agg.unpavedKm + agg.otherKm)) : 1;
    if (agg.pavedKm + agg.unpavedKm + agg.otherKm <= 0) scale = 1;
    return {
      points: pts, lengthM: osr.lengthM, lengthKm: totalKm, durationS: osr.durationS || 0,
      filteredAscent: ascent, plainAscent: ascent, _fallback: true, _engine: 'osrm+valhalla',
      legal: agg.legal || { checked: false, ok: true, violations: [] },
      stats: {
        pavedKm: agg.pavedKm * scale, unpavedKm: agg.unpavedKm * scale, otherKm: agg.otherKm * scale,
        unpavedRatio: totalKm > 0 ? (agg.unpavedKm * scale) / totalKm : 0,
        pavedRatio: totalKm > 0 ? (agg.pavedKm * scale) / totalKm : 0,
        otherRatio: totalKm > 0 ? (agg.otherKm * scale) / totalKm : 0,
        busyRatio: totalKm > 0 ? (agg.busyKm * scale) / totalKm : 0,
        mediumRatio: totalKm > 0 ? (agg.mediumKm * scale) / totalKm : 0,
        quietRatio: totalKm > 0 ? (agg.quietKm * scale) / totalKm : 0,
        cyclewayRatio: totalKm > 0 ? (agg.cyclewayKm * scale) / totalKm : 0,
        cycleNetRatio: totalKm > 0 ? (agg.cycleNetKm * scale) / totalKm : 0,
        surfaces: agg.surfaces, highways: agg.highways,
        surfaceSegments: Array.isArray(agg.segments) ? agg.segments : [],
        // v1.37.0 – segmenti di traffico per il taglio manuale dei manici
        trafficSegments: Array.isArray(agg.trafficSegments) ? agg.trafficSegments : [],
        // v1.22.0 – way OSM lungo il percorso (per mtb:scale nel fallback) e stato della lettura tag
        waySegments: Array.isArray(agg.waySegments) ? agg.waySegments : [],
        mtbScaleSegments: [],
        mtbScaleLookup: null
      }
    };
  }

  function parseBrouterResponse(data) {
    var parsed;
    try { parsed = JSON.parse(data); } catch (e) { throw new Error('Risposta non JSON: ' + String(data).slice(0, 120)); }
    if (!parsed || parsed.type !== 'FeatureCollection' || !parsed.features || !parsed.features.length) {
      throw new Error('Percorso non trovato: ' + JSON.stringify(parsed).slice(0, 160));
    }
    var feat = parsed.features[0];
    var coords = feat.geometry && feat.geometry.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) throw new Error('Geometria del percorso assente');
    var props = feat.properties || {};
    var pts = coords.map(function (c) { return { lat: c[1], lon: c[0], ele: typeof c[2] === 'number' ? c[2] : null }; });
    var lengthM = parseFloat(props['track-length']);
    if (!(lengthM > 0)) lengthM = TP.Geo.totalLengthM(pts);
    var agg = aggregateMessages(props.messages) || {
      pavedKm: 0, unpavedKm: 0, otherKm: 0, surfaces: {}, highways: {},
      busyKm: 0, mediumKm: 0, quietKm: 0, cyclewayKm: 0, cycleNetKm: 0, trackKm: 0
    };
    var totalAgg = agg.pavedKm + agg.unpavedKm + agg.otherKm;
    var scale = totalAgg > 0 ? (lengthM / 1000) / totalAgg : 1;
    var totalKm = lengthM / 1000;
    return {
      points: pts,
      lengthM: lengthM,
      lengthKm: totalKm,
      durationS: parseFloat(props['total-time']) || 0,
      filteredAscent: parseFloat(props['filtered ascend']) || 0,
      plainAscent: parseFloat(props['plain-ascent']) || 0,
      legal: bikeLegalFromMessages(props.messages, totalKm),
      stats: {
        pavedKm: agg.pavedKm * scale,
        unpavedKm: agg.unpavedKm * scale,
        otherKm: agg.otherKm * scale,
        unpavedRatio: totalKm > 0 ? (agg.unpavedKm * scale) / totalKm : 0,
        pavedRatio: totalKm > 0 ? (agg.pavedKm * scale) / totalKm : 0,
        otherRatio: totalKm > 0 ? (agg.otherKm * scale) / totalKm : 0,
        busyRatio: totalKm > 0 ? (agg.busyKm * scale) / totalKm : 0,
        mediumRatio: totalKm > 0 ? (agg.mediumKm * scale) / totalKm : 0,
        quietRatio: totalKm > 0 ? (agg.quietKm * scale) / totalKm : 0,
        cyclewayRatio: totalKm > 0 ? (agg.cyclewayKm * scale) / totalKm : 0,
        cycleNetRatio: totalKm > 0 ? (agg.cycleNetKm * scale) / totalKm : 0,
        surfaces: agg.surfaces,
        highways: agg.highways,
        surfaceSegments: surfaceSegmentsFromMessages(props.messages, totalKm),
        trafficSegments: trafficSegmentsFromMessages(props.messages, totalKm),
        mtbScaleSegments: mtbScaleSegmentsFromMessages(props.messages, totalKm)
      },
      _engine: 'brouter'
    };
  }

  /* v1.19.0 – BRouter "puro": usa la cache di sessione, rispetta il cooldown e
     segnala al planner se l'errore riguarda il singolo candidato (HTTP 400,
     `candidateError`) oppure il servizio (`serviceUnavailable`). Non usa mai il
     fallback al proprio interno: è il planner a passare l'intera generazione al
     motore di riserva, così nessuna classifica mescola i due motori.
     v1.21.0 – meno fallback:
     - 403/429: spaziatura adattiva (fino a brouterRateLimitIntervalMs) e due
       retry con pause crescenti (brouterRateLimitDelaysMs);
     - 5xx/rete/risposta non valida: due retry con pause crescenti
       (brouterRetryDelaysMs); timeout: un solo tentativo (ci pensa il planner);
     - HTTP 400: un retry breve (brouter400RetryDelayMs) prima di scartare il
       candidato e metterlo in cache negativa;
     - se il cooldown è già attivo l'errore ha `cooldown: true`, così il planner
       passa subito al fallback senza attese inutili. */
  async function brouterRoute(points, profile) {
    var lonlats = points.map(function (p) { return p.lon.toFixed(6) + ',' + p.lat.toFixed(6); }).join('|');
    var cacheKey = String(profile || '') + '|' + lonlats;
    var cached = brouterCache.get(cacheKey);
    if (cached) {
      if (cached.candidateError) {
        var ce = makeError('BRouter', T('prov.err.brouterDown'), 'HTTP 400 (candidato, cache)');
        ce.candidateError = true;
        throw ce;
      }
      return parseBrouterResponse(cached.text);
    }
    if (Date.now() < brouterBadUntil) {
      var cdErr = brouterUnavailable('cooldown attivo');
      cdErr.cooldown = true;
      throw cdErr;
    }
    var url = C.services.brouter + '?lonlats=' + lonlats + '&profile=' + encodeURIComponent(profile) + '&alternativeidx=0&format=geojson';
    var lastErr = null;
    var rateDelays = Array.isArray(C.timing.brouterRateLimitDelaysMs) ? C.timing.brouterRateLimitDelaysMs : [2000, 3000];
    var serverDelays = Array.isArray(C.timing.brouterRetryDelaysMs) ? C.timing.brouterRetryDelaysMs
      : [(typeof C.timing.brouterRetryDelayMs === 'number' ? C.timing.brouterRetryDelayMs : 1500), 3000];
    var delay400 = (typeof C.timing.brouter400RetryDelayMs === 'number' && C.timing.brouter400RetryDelayMs >= 0) ? C.timing.brouter400RetryDelayMs : 1200;
    var rateIdx = 0, serverIdx = 0, retried400 = false;
    for (;;) {
      try {
        var data = await schedule('brouter', brouterCurrentIntervalMs(), function () {
          return request(url, { provider: 'BRouter', timeout: C.timing.brouterTimeout, retries: 0, expect: 'text' });
        });
        var res = parseBrouterResponse(data);
        brouterCache.set(cacheKey, { text: data });
        return res;
      } catch (e) {
        lastErr = e;
        var detailMsg = (e && e.detail && (e.detail.message || e.detail)) ? String(e.detail.message || e.detail) : '';
        var detailStr = detailMsg + ' ' + String((e && e.message) || '');
        var status = (e && e.status) ? e.status : null;
        // HTTP 400 = possibile candidato non instradabile: si riprova una volta
        // dopo una breve pausa (un 400 transitorio non deve scartare il candidato).
        if (status === 400 || /HTTP 400\b/.test(detailStr)) {
          if (!retried400) {
            retried400 = true;
            await sleep(delay400);
            continue;
          }
          brouterCache.set(cacheKey, { candidateError: true });
          var cErr = makeError('BRouter', T('prov.err.brouterDown'), e && e.detail ? e.detail : detailStr.trim());
          cErr.candidateError = true;
          cErr.cause = e;
          throw cErr;
        }
        var isRate = status === 403 || status === 429 || /HTTP (?:403|429)\b/.test(detailStr);
        if (isRate) {
          slowBrouterPace();
          if (rateIdx < rateDelays.length) {
            var waitRate = Math.max(0, Number(rateDelays[rateIdx]) || 0);
            rateIdx++;
            if (e && e.retryAfter) {
              var raSec = parseFloat(e.retryAfter);
              if (isFinite(raSec) && raSec > 0) waitRate = Math.max(waitRate, Math.min(15000, raSec * 1000));
            }
            await sleep(waitRate);
            continue;
          }
        } else {
          var isTimeout = /Timeout/i.test(detailStr);
          if (!isTimeout && serverIdx < serverDelays.length) {
            var waitSrv = Math.max(0, Number(serverDelays[serverIdx]) || 0);
            serverIdx++;
            await sleep(waitSrv);
            continue;
          }
        }
        break;
      }
    }
    // Servizio non disponibile (403/429/5xx, timeout, rete): cooldown e segnalazione al planner.
    brouterBadUntil = Date.now() + (C.timing.fallbackCooldownMs || 90000);
    var sErr = brouterUnavailable(lastErr);
    sErr.cause = lastErr;
    throw sErr;
  }

  TP.Providers = {
    Photon: Photon,
    Places: {
      suggest: suggest,
      lookupAddress: lookupAddress,
      resolveZonesDetailed: resolveZonesDetailed
    },
    OSRM: { table: osrmTable },
    Valhalla: { height: valhallaHeight, waySegments: valhallaWaySegments, traceRoute: valhallaTraceRoute },
    OSM: {
      mtbScale: osmMtbScaleForWays,
      wayTags: osmWayTagsForWays,
      _wayTagsSnapshot: osmWayTagsSnapshot,
      _seedWayTags: seedOsmWayTags
    },
    BRouter: {
      route: brouterRoute,
      fallback: fallbackRoute,
      resetCooldown: resetBrouterCooldown,
      _cooldownRemainingMs: brouterCooldownRemainingMs,
      _currentIntervalMs: brouterCurrentIntervalMs,
      _paceMs: function () { return brouterPaceMs; }
    },
    _resetSessionCache: resetSessionCaches,
    _cacheStats: sessionCacheStats,
    _normalize: normalize,
    _parseWayTags: parseWayTags,
    _bikeLegalViolation: bikeLegalViolation,
    _bikeLegalFromMessages: bikeLegalFromMessages,
    _surfaceCategory: surfaceCategory,
    _aggregateMessages: aggregateMessages,
    _buildSurfaceSegments: buildSurfaceSegments,
    _surfaceSegmentsFromMessages: surfaceSegmentsFromMessages,
    _surfaceSegmentsFromValhallaEdges: surfaceSegmentsFromValhallaEdges,
    _trafficSegmentsFromMessages: trafficSegmentsFromMessages,
    _trafficSegmentsFromValhallaEdges: trafficSegmentsFromValhallaEdges,
    _parseMtbScale: parseMtbScale,
    _mtbScaleSegmentsFromMessages: mtbScaleSegmentsFromMessages,
    _waySegmentsFromValhallaEdges: waySegmentsFromValhallaEdges,
    _mtbScaleSegmentsFromWays: mtbScaleSegmentsFromWays,
    _parseOsmWaysMtbScale: parseOsmWaysMtbScale,
    _parseOsmWaysTags: parseOsmWaysTags,
    _photonKind: photonKind,
    _photonMainName: photonMainName,
    _photonSubLocality: photonSubLocality,
    _photonDisplayName: photonDisplayName,
    _photonLabel: photonLabel,
    _photonDetail: photonDetail,
    _photonKindDetail: photonKindDetail,
    _clusterPhotonFeatures: clusterPhotonFeatures,
    _proximityScore: proximityScore,
    _validAnchor: validAnchor,
    _mapPhotonFeature: mapPhotonFeature,
    _nominatimKind: nominatimKind,
    _nominatimDetail: nominatimDetail,
    _photonBias: { zoom: PHOTON_BIAS_ZOOM, scale: PHOTON_BIAS_SCALE, clusterMeters: PHOTON_CLUSTER_METERS },
    _buildAddressVariants: buildAddressVariants,
    _extractPlaceCandidates: extractPlaceCandidates,
    _parseZoneModifier: parseZoneModifier,
    _bboxFromCenter: bboxFromCenter,
    _resetPhotonCooldown: function () { photonDownUntil = 0; }
  };
})();
