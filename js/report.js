/* ============================================================
   Trackable Path v1.41.0 – testi e struttura delle 5 sezioni di output
   1. Descrizione  2. Passaggi  3. Fondo e difficoltà  4. Mappa  5. Tracce GPX, KML e TCX
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  var G = TP.Geo;
  function T(k, v) { return TP.I18N ? TP.I18N.t(k, v) : k; }
  function L() { return (TP.I18N && TP.I18N.getLang) ? TP.I18N.getLang() : 'it'; }
  function U() { return TP.Units; }
  function fmtD(km, dec) { return U() ? U().fmtDist(km, dec === undefined ? 1 : dec) : G.fmtNum(km, dec === undefined ? 1 : dec) + ' km'; }
  function fmtE(m, dec) { return U() ? U().fmtEle(m, dec === undefined ? 0 : dec) : G.fmtNum(m, dec === undefined ? 0 : dec) + ' m'; }
  function fmtR(v, dec) { return U() ? U().fmtRatio(v, dec === undefined ? 1 : dec) : G.fmtNum(v, dec === undefined ? 1 : dec) + ' m/km'; }
  if (TP.I18N && TP.I18N.add) {
    TP.I18N.add({
      'rep.tag.start': { en: 'Start', it: 'Partenza' },
      'rep.tag.end': { en: 'Finish', it: 'Arrivo' },
      'rep.marker.start': { en: 'S', it: 'P' },
      'rep.marker.end': { en: 'F', it: 'A' },
      'rep.surface.paved': { en: 'Asphalt', it: 'Asfalto' },
      'rep.surface.unpaved': { en: 'Unpaved / gravel', it: 'Sterrato / ghiaia' },
      'rep.surface.other': { en: 'Other (cobbles, paths, unknown)', it: 'Altro (pavé, sentieri, ignoto)' },
      'rep.surface.title': { en: 'Surface type', it: 'Tipo di fondo' },
      'rep.diff.title': { en: 'Difficulty', it: 'Difficoltà' },
      'rep.barAria': { en: 'Surface composition', it: 'Composizione del fondo' },
      'rep.traffic': { en: 'Busy roads: <strong>{busyPct}%</strong> ({busyKm}) · Secondary/tertiary roads: <strong>{medPct}%</strong> · Cycleways and cycle network: <strong>{cycPct}%</strong>.', it: 'Strade trafficate: <strong>{busyPct}%</strong> ({busyKm}) · Strade secondarie/terziarie: <strong>{medPct}%</strong> · Ciclovie e rete ciclabile: <strong>{cycPct}%</strong>.' },
      'rep.fallback.unpaved': { en: 'Good amount of unpaved: suitable for gravel tyres.', it: 'Buona presenza di sterrato: adatto a gomme gravel.' },
      'rep.fallback.gravelPaved': { en: 'Mostly paved surface: smooth gravel route, with unpaved sections where present.', it: 'Fondo in prevalenza asfaltato: percorso gravel scorrevole, con tratti sterrati dove presenti.' },
      'rep.fallback.road': { en: 'Smooth surface, suitable for road bikes.', it: 'Fondo scorrevole, adatto a bici da strada.' },
      'rep.fallback.city': { en: 'Comfortable surface, suitable for city and trekking bikes.', it: 'Fondo comodo, adatto a city bike e trekking.' },
      'rep.bikeLine': { en: 'Bike: <strong>{label}</strong> · {ratio} of elevation gain', it: 'Bici: <strong>{label}</strong> · {ratio} di dislivello' },
      'rep.stat.dPlus': { en: 'Elevation gain', it: 'Dislivello positivo' },
      'rep.stat.maxEle': { en: 'Max elevation', it: 'Quota massima' },
      'rep.stat.time': { en: 'Estimated time', it: 'Tempo stimato' },
      'rep.stat.rideType': { en: 'Ride type', it: 'Tipo di giro' },
      'rep.stat.direction': { en: 'Direction', it: 'Senso di marcia' },
      'rep.stat.oneWay': { en: 'One way', it: 'Solo andata' },
      'rep.gpx.meta': { en: 'GPX 1.1 · {pts} track points · one point every {step} · elevation data included · about {kb} KB', it: 'GPX 1.1 · {pts} punti traccia · un punto ogni {step} · quote altimetriche incluse · circa {kb} KB' },
      'rep.kml.meta': { en: 'KML · <strong>Light</strong> for Google My Maps: {kmlPts} points (every ~{stepLight}), about {kmlKb} KB · <strong>Full</strong>: all {fullPts} track points (every ~{stepFull}), about {fullKb} KB', it: 'KML · <strong>leggero</strong> per Google My Maps: {kmlPts} punti (ogni ~{stepLight}), circa {kmlKb} KB · <strong>completo</strong>: tutti i {fullPts} punti della traccia (ogni ~{stepFull}), circa {fullKb} KB' },
      'rep.dl.gpx': { en: 'Download GPX', it: 'Scarica GPX' },
      'rep.dl.kml': { en: 'Download KML (Google My Maps)', it: 'Scarica KML (Google My Maps)' },
      'rep.dl.kmlFull': { en: 'Download full KML', it: 'Scarica KML completo' },
      'rep.dl.tcx': { en: 'Download TCX course', it: 'Scarica corso TCX' },
      'rep.dl.tcxTitle': {
        en: 'Download a TCX course with turn-by-turn course points for Garmin devices and compatible apps',
        it: 'Scarica un corso TCX con indicazioni di svolta per dispositivi Garmin e app compatibili'
      },
      'rep.tcx.meta': { en: 'TCX course · {cues} turn cues with street names · about {kb} KB', it: 'Corso TCX · {cues} indicazioni di svolta con nomi strada · circa {kb} KB' },
      'rep.tcx.metaGeometry': { en: 'TCX course · {cues} approximate cues from track geometry (street names not available) · about {kb} KB', it: 'Corso TCX · {cues} indicazioni approssimative dalla geometria (nomi strada non disponibili) · circa {kb} KB' },
      'rep.tcx.metaNoCues': { en: 'TCX course · no turn cues · about {kb} KB', it: 'Corso TCX · nessuna indicazione · circa {kb} KB' },
      'rep.tcx.note': {
        en: 'TCX course: turn-by-turn course points for Garmin devices and compatible apps. GPX remains the universal track; apps without TCX support may follow the track or recalculate it. Always check the route on site.',
        it: 'Corso TCX: punti di svolta per dispositivi Garmin e app compatibili. Il GPX resta la traccia universale; le app senza supporto TCX possono seguire la traccia o ricalcolarla. Verifica sempre il percorso sul posto.'
      },
      'rep.dl.png': { en: 'Download PNG image', it: 'Scarica immagine PNG' },
      'rep.dl.pngTitle': { en: 'Download a PNG of the base map currently shown on the map (Relief, Satellite or Hybrid)', it: 'Scarica un PNG della mappa di base attualmente visualizzata (Rilievo, Satellite o Ibrida)' },
      'rep.scale.label': { en: 'Allowed S levels', it: 'Livelli S ammessi' },
      'rep.scale.none': { en: 'No S', it: 'Nessuna S' },
      'rep.scale.verified': { en: 'verified', it: 'verificato' },
      'rep.scale.unverified': { en: 'not verifiable', it: 'non verificabile' },
      'rep.gpx.notePoint': { en: 'The track starts in {ref} and finishes in {dest}, with the main waypoints and the finish saved as waypoints. You can import it onto a bike computer or navigation app (Garmin, Wahoo, Komoot, Strava, OsmAnd…). The <strong>Light KML</strong> is meant for Google My Maps, the <strong>Full KML</strong> (all points every ~10 m) for Google Earth and compatible devices.', it: 'La traccia parte da {ref} e arriva a {dest}, con i passaggi principali e l\'arrivo salvati come waypoint. Puoi importarla su ciclocomputer e app di navigazione (Garmin, Wahoo, Komoot, Strava, OsmAnd…). Il <strong>KML leggero</strong> è pensato per Google My Maps, il <strong>KML completo</strong> (tutti i punti ogni ~10 m) per Google Earth e dispositivi compatibili.' },
      'rep.gpx.noteLoop': { en: 'The track starts and finishes in {ref}, with the main waypoints saved as waypoints. You can import it onto a bike computer or navigation app (Garmin, Wahoo, Komoot, Strava, OsmAnd…). The <strong>Light KML</strong> is meant for Google My Maps, the <strong>Full KML</strong> (all points every ~10 m) for Google Earth and compatible devices.', it: 'La traccia parte e arriva a {ref}, con i passaggi principali salvati come waypoint. Puoi importarla su ciclocomputer e app di navigazione (Garmin, Wahoo, Komoot, Strava, OsmAnd…). Il <strong>KML leggero</strong> è pensato per Google My Maps, il <strong>KML completo</strong> (tutti i punti ogni ~10 m) per Google Earth e dispositivi compatibili.' },
      'rep.terrain.title': { en: 'Terrain warnings (OpenStreetMap)', it: 'Avvisi del terreno (OpenStreetMap)' },
      'rep.terrain.showProfile': { en: 'Show on profile', it: 'Mostra sul profilo' },
      'rep.terrain.hideProfile': { en: 'Hide from profile', it: 'Nascondi dal profilo' },
      'rep.terrain.toggleTitleShow': { en: 'Show terrain warning segments on the elevation profile', it: 'Mostra sul profilo altimetrico i tratti con avvisi del terreno' },
      'rep.terrain.toggleTitleHide': { en: 'Hide terrain warning segments from the elevation profile', it: 'Nascondi dal profilo altimetrico i tratti con avvisi del terreno' },
      'rep.terrain.disabledEmpty': { en: 'No terrain warnings to show on the profile', it: 'Nessun avviso del terreno da mostrare sul profilo' },
      'rep.terrain.disabledUnavailable': { en: 'OpenStreetMap data unavailable: terrain warnings cannot be shown on the profile', it: 'Dati OpenStreetMap non disponibili: impossibile mostrare gli avvisi sul profilo' },
      'rep.terrain.empty': { en: 'No terrain warnings detected.', it: 'Nessun avviso del terreno rilevato.' },
      'rep.terrain.unavailable': { en: 'Terrain warnings unavailable (OpenStreetMap data could not be retrieved).', it: 'Avvisi del terreno non disponibili (dati OpenStreetMap non recuperati).' },
      'rep.terrain.sourceNote': { en: 'OpenStreetMap data, check on site.', it: 'Dati OpenStreetMap, verificare sul posto.' },
      'rep.terrain.listAria': { en: 'Terrain warnings detected along the route', it: 'Avvisi del terreno rilevati lungo il percorso' },
      'rep.terrain.rowTitle': { en: '{label} · {km} ({ranges})', it: '{label} · {km} ({ranges})' },
      'rep.terrain.warn': { en: 'Warning', it: 'Attenzione' },
      'rep.terrain.info': { en: 'Info', it: 'Info' },
      'terrain.smoothness': { en: 'Very rough surface', it: 'Fondo molto sconnesso' },
      'terrain.ford': { en: 'Ford', it: 'Guado' },
      'terrain.tracktype': { en: 'Rough track', it: 'Pista dissestata' },
      'terrain.surface_mud': { en: 'Mud', it: 'Fango' },
      'terrain.surface_sand': { en: 'Sand', it: 'Sabbia' },
      'terrain.surface_grass': { en: 'Grass', it: 'Erba' },
      'terrain.surface_ground': { en: 'Ground', it: 'Terra' },
      'terrain.dismount': { en: 'Long walk-the-bike section', it: 'Tratto lungo a piedi con bici' },
      'terrain.sac_scale': { en: 'Hiking trail (sac_scale: {value})', it: 'Sentiero escursionistico (sac_scale: {value})' },
      'terrain.seasonal': { en: 'Seasonal section (seasonal: {value})', it: 'Tratto stagionale (seasonal: {value})' },
      'terrain.access_conditional': { en: 'Conditional access (access:conditional: {value})', it: 'Accesso condizionato (access:conditional: {value})' },
      'rep.map.region': { en: 'Interactive route map', it: 'Mappa interattiva del percorso' },
      'rep.map.altLoop': { en: 'Route map: {L} loop starting and ending in {ref}', it: 'Mappa del percorso: anello di {L} con partenza e arrivo a {ref}' },
      'rep.map.altPoint': { en: 'Route map: {L} itinerary from {ref} to {dest}', it: 'Mappa del percorso: itinerario di {L} da {ref} a {dest}' },
      'spur.btn': { en: 'Edit spurs', it: 'Modifica manici' },
      'spur.btnTitle': { en: 'Show removable out-and-back spurs on the map and remove them one by one', it: 'Mostra sulla mappa i manici di andata e ritorno eliminabili e rimuovili uno alla volta' },
      'spur.undo': { en: 'Undo last edit', it: 'Annulla ultima modifica' },
      'spur.restore': { en: 'Restore original', it: 'Ripristina originale' },
      'spur.hint': { en: 'Select an out-and-back spur on the map or in the list, then confirm to remove it. Start/finish access spurs are shown in grey and cannot be removed.', it: 'Seleziona sulla mappa o nell\'elenco un manico di andata e ritorno, poi conferma per eliminarlo. I manici di accesso a partenza/arrivo sono mostrati in grigio e non sono eliminabili.' },
      'spur.listAria': { en: 'Out-and-back spurs you can remove', it: 'Manici di andata e ritorno eliminabili' },
      'spur.itemName': { en: 'Spur {n}', it: 'Manico {n}' },
      'spur.itemMeta': { en: '−{removed} · route ≈ {newKm}', it: '−{removed} · percorso ≈ {newKm}' },
      'spur.empty': { en: 'No removable out-and-back spurs detected on this route.', it: 'Nessun manico di andata e ritorno eliminabile rilevato in questo percorso.' },
      'spur.lockedNote': { en: 'Start/finish access spurs shown in grey are locked and cannot be removed.', it: 'I manici di accesso a partenza/arrivo mostrati in grigio sono bloccati e non possono essere eliminati.' },
      'spur.confirmAria': { en: 'Confirm spur removal', it: 'Conferma eliminazione manico' },
      'spur.confirmTitle': { en: 'Remove spur {n}?', it: 'Eliminare il manico {n}?' },
      'spur.confirmBody': { en: 'The route will go from {from} to about {to} ({sign}{pct}% compared with the requested {req}). The removed out-and-back section is about {removed} long; the rest of the route is unchanged.', it: 'Il percorso passerà da {from} a circa {to} ({sign}{pct}% rispetto ai {req} richiesti). Il tratto di andata e ritorno rimosso è lungo circa {removed}; il resto del percorso resta invariato.' },
      'spur.confirmDelete': { en: 'Remove spur', it: 'Elimina manico' },
      'spur.cancel': { en: 'Cancel', it: 'Annulla' },
      'spur.selectFirst': { en: 'Select a spur first.', it: 'Seleziona prima un manico.' },
      'spur.updating': { en: 'Updating the route…', it: 'Aggiornamento percorso…' },
      'spur.updatingWaypoints': { en: 'Updating waypoints ({i}/{k})…', it: 'Aggiorno i passaggi ({i}/{k})…' },
      'spur.removedStatus': { en: 'Spur removed. You can remove another one or undo.', it: 'Manico eliminato. Puoi eliminarne un altro oppure annullare.' },
      'spur.lockedStatus': { en: 'Start/finish access spurs cannot be removed.', it: 'I manici di accesso a partenza/arrivo non possono essere eliminati.' },
      'spur.error': { en: 'Could not remove this spur. Please try again.', it: 'Non è stato possibile eliminare questo manico. Riprova.' },
      'notice.manualSpurTitle': { en: 'Route edited manually.', it: 'Percorso modificato manualmente.' },
      'notice.manualSpurBody': { en: 'Removed an out-and-back spur of about {removed}: the route now measures {to} instead of {from}. You can undo the last edit or restore the original route from section 4.', it: 'Rimosso un manico di andata e ritorno di circa {removed}: il percorso ora misura {to} invece di {from}. Puoi annullare l\'ultima modifica o ripristinare il percorso originale dalla sezione 4.' },
      'rep.map.noteSpur': { en: 'For loops, the <strong>Edit spurs</strong> button above the map shows removable out-and-back spurs (and the locked start/finish access spurs): select one to remove it after confirmation, with multi-step undo and restore of the original route.', it: 'Per gli anelli, il pulsante <strong>Modifica manici</strong> sopra la mappa mostra i manici di andata e ritorno eliminabili (e quelli di accesso a partenza/arrivo, bloccati): selezionane uno per eliminarlo dopo conferma, con annullamento a più passaggi e ripristino del percorso originale.' },
      'rep.map.note': { en: 'Interactive map: drag to pan; use the <strong>layers</strong> button at the top right to switch the base map between <strong>Relief</strong> (street and relief map), <strong>Satellite</strong> (Esri World Imagery) and <strong>Hybrid</strong> (imagery with place names and boundaries); use the <strong>+</strong>, <strong>−</strong> and <strong>fit</strong> buttons (frame the whole route) or the mouse wheel / pinch. The <strong>PNG image</strong> downloads the base map currently shown (Relief, Satellite or Hybrid): the Satellite or Hybrid PNG is prepared on request and may take a moment. Hovering the elevation profile (section 3) shows a dot on the map for the corresponding position. KML files (Light for <strong>Google My Maps</strong> and Full for Google Earth) can be downloaded from section 5; the step-by-step Google My Maps guide is at the top under «Quick guide».', it: 'Mappa interattiva: trascina per spostarti; usa il pulsante <strong>livelli</strong> in alto a destra per cambiare la mappa di base tra <strong>Rilievo</strong> (mappa stradale e rilievo), <strong>Satellite</strong> (Esri World Imagery) e <strong>Ibrida</strong> (immagini con nomi e confini); usa i pulsanti <strong>+</strong>, <strong>−</strong> e <strong>fit</strong> (inquadra tutto il percorso) oppure la rotella del mouse / il pizzico. L’<strong>immagine PNG</strong> scarica la mappa di base attualmente visualizzata (Rilievo, Satellite o Ibrida): il PNG Satellite o Ibrida viene preparato al momento e può richiedere qualche istante. Passando il mouse sul grafico del profilo altimetrico (sezione 3) un puntino sulla mappa indica la posizione corrispondente. I file KML (leggero per <strong>Google My Maps</strong> e completo per Google Earth) si scaricano dalla sezione 5; la guida passo passo per Google My Maps è in alto, alla voce «Guida rapida».' }
    });
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function bikePhrase(result) {
    if (result.profile && result.profile.phrase) return result.profile.phrase;
    var key = result.input && result.input.bikeType;
    var prof = window.TP.CONFIG && window.TP.CONFIG.profiles && window.TP.CONFIG.profiles[key];
    if (prof && prof.phrase) return prof.phrase;
    if (key === 'gravel') return 'gravel';
    if (key === 'road') return 'in bici da strada';
    if (key === 'mtb') return 'in mountain bike';
    return 'city/trekking';
  }

  function withArticle(name) {
    var n = String(name || '').trim();
    if (/^colli\b/i.test(n)) return 'i ' + n;
    if (/^colline\b/i.test(n)) return 'le ' + n;
    if (/^monti\b/i.test(n)) return 'i ' + n;
    if (/^monte\b/i.test(n)) return 'il ' + n;
    if (/^parco\b/i.test(n)) return 'il ' + n;
    if (/^valle\b|^val\b/i.test(n)) return 'la ' + n;
    if (/^lago\b/i.test(n)) return 'il ' + n;
    if (/^fiume\b/i.test(n)) return 'il ' + n;
    if (/^pianura\b|^zona\b/i.test(n)) return 'la ' + n;
    if (/^riserva\b/i.test(n)) return 'la ' + n;
    return 'la zona di ' + n;
  }

  function listConj() { return (TP.I18N && TP.I18N.getLang() === 'en') ? ' and ' : ' e '; }
  function joinIt(arr) {
    if (!arr.length) return '';
    if (arr.length === 1) return arr[0];
    return arr.slice(0, -1).join(', ') + listConj() + arr[arr.length - 1];
  }

  function listNames(arr) {
    if (!arr.length) return '';
    if (arr.length === 1) return arr[0];
    return arr.slice(0, -1).join(', ') + listConj() + arr[arr.length - 1];
  }

  function surfaceParts(result) {
    var s = result.route.surfaces;
    var parts = [
      { key: 'paved', label: T('rep.surface.paved'), cls: 'paved', pct: s.pavedPct, km: s.pavedKm },
      { key: 'unpaved', label: T('rep.surface.unpaved'), cls: 'unpaved', pct: s.unpavedPct, km: s.unpavedKm },
      { key: 'other', label: T('rep.surface.other'), cls: 'other', pct: s.otherPct, km: s.otherKm }
    ];
    return parts;
  }

  /* ---------- 1. Descrizione ---------- */
  function buildDescription(result) {
    var r = result.route, ref = result.ref;
    var isPoint = result.rideType === 'point' || result.input.rideType === 'point';
    var dest = result.dest || (isPoint && r.waypoints.length ? { name: r.waypoints[r.waypoints.length - 1].name } : null);
    var sentences = [];
    if (isPoint && dest) {
      sentences.push('Itinerario ' + bikePhrase(result) + ' di ' + fmtD(r.km, 1) + ' da ' + ref.name + ' a ' + dest.name + '.');
    } else {
      sentences.push('Anello ' + bikePhrase(result) + ' di ' + fmtD(r.km, 1) + ' con partenza e arrivo a ' + ref.name + ', da percorrere in senso ' + r.directionLabel + '.');
    }

    var covered = r.zones.filter(function (z) { return z.kmInside >= 0.5; });
    var wps = r.waypoints.filter(function (w) { return w.kind === 'via'; });
    var names = [];
    wps.forEach(function (w) { if (names.indexOf(w.name) < 0) names.push(w.name); });
    var highlights = names.slice(0, 4);
    if (L() === 'en') {
      sentences = [];
      var enKm = fmtD(r.km, 1), enGain = fmtE(r.dPlus, 0), enRatio = fmtR(r.dPlusPerKm, 1);
      var bikeName = (result.profile && result.profile.label) || '';
      if (isPoint && dest) sentences.push('One-way ' + bikeName + ' itinerary of ' + enKm + ' from ' + ref.name + ' to ' + dest.name + '.');
      else sentences.push(bikeName + ' loop of ' + enKm + ' starting and ending in ' + ref.name + ', ridden ' + r.directionLabel + '.');
      var enZone = '';
      if (covered.length) {
        enZone = 'The route crosses ' + listNames(covered.map(function (z) { return z.name; }));
        if (highlights.length) enZone += ', passing through ' + listNames(highlights);
        enZone += '.';
      } else if (highlights.length) {
        enZone = isPoint
          ? 'The route passes through ' + listNames(highlights) + ' before reaching ' + dest.name + '.'
          : 'The route touches ' + listNames(highlights) + ', starting and finishing in ' + ref.name + '.';
      } else {
        enZone = isPoint
          ? 'The route connects ' + ref.name + ' to ' + dest.name + ' through the countryside.'
          : 'The route winds around ' + ref.name + '.';
      }
      sentences.push(enZone);
      var es = r.surfaces, enBits = [];
      if (es.pavedPct >= 0.5) enBits.push('asphalt ' + Math.round(es.pavedPct) + '%');
      if (es.unpavedPct >= 0.5) enBits.push('unpaved or gravel ' + Math.round(es.unpavedPct) + '%');
      if (es.otherPct >= 0.5) enBits.push('other ' + Math.round(es.otherPct) + '%');
      var enLead = es.unpavedPct >= 35 ? 'mixed' : (es.pavedPct >= 65 ? 'mostly paved' : 'mixed');
      sentences.push('The surface is ' + enLead + ' (' + enBits.join(', ') + '), with about ' + enGain + ' of elevation gain (' + enRatio + ') and ' + String(r.difficultyLabel).toLowerCase() + ' difficulty.');
      var enExtra = [];
      if (typeof r.eleMax === 'number' && r.eleMax > 80) enExtra.push('it climbs to about ' + fmtE(r.eleMax, 0));
      if (r.traffic.busyPct < 8) enExtra.push('busy roads are kept to a minimum');
      if (r.traffic.cycleNetPct >= 25) enExtra.push('much of the route follows cycleways or quiet roads');
      if (enExtra.length) sentences.push(G.capitalize(listNames(enExtra)) + '.');
      return sentences.join(' ');
    }
    var zoneTxt = '';
    if (covered.length) {
      zoneTxt = 'Il percorso attraversa ' + joinIt(covered.map(function (z) { return withArticle(z.name); }));
      if (highlights.length) zoneTxt += (isPoint ? ', passando per ' : ', toccando ') + listNames(highlights);
      zoneTxt += '.';
    } else if (highlights.length) {
      zoneTxt = isPoint
        ? 'Il percorso passa per ' + listNames(highlights) + ' prima di arrivare a ' + dest.name + '.'
        : 'Il percorso tocca ' + listNames(highlights) + ', con partenza e ritorno a ' + ref.name + '.';
    } else {
      zoneTxt = isPoint
        ? 'Il percorso collega ' + ref.name + ' a ' + dest.name + ' attraverso le campagne.'
        : 'Il percorso si snoda nei dintorni di ' + ref.name + '.';
    }
    sentences.push(zoneTxt);

    var s = r.surfaces;
    var surfBits = [];
    if (s.pavedPct >= 0.5) surfBits.push('asfalto ' + Math.round(s.pavedPct) + '%');
    if (s.unpavedPct >= 0.5) surfBits.push('sterrato o ghiaia ' + Math.round(s.unpavedPct) + '%');
    if (s.otherPct >= 0.5) surfBits.push('altro ' + Math.round(s.otherPct) + '%');
    var surfLead = s.unpavedPct >= 35 ? 'misto' : (s.pavedPct >= 65 ? 'prevalentemente asfaltato' : 'misto');
    var surfSentence = 'Il fondo è ' + surfLead + ' (' + surfBits.join(', ') + ')';
    var diffFem = { facile: 'facile', medio: 'media', impegnativo: 'impegnativa', molto_impegnativo: 'molto impegnativa' };
    surfSentence += ', con circa ' + fmtE(r.dPlus, 0) + ' di dislivello positivo (' + fmtR(r.dPlusPerKm, 1) + ') e difficoltà ' + (diffFem[r.difficultyKey] || r.difficultyLabel.toLowerCase()) + '.';
    sentences.push(surfSentence);

    var extra = [];
    if (typeof r.eleMax === 'number' && r.eleMax > 80) extra.push('si sale fino a circa ' + fmtE(r.eleMax, 0) + ' di quota');
    if (r.traffic.busyPct < 8) extra.push('le strade trafficate sono ridotte al minimo');
    if (r.traffic.cycleNetPct >= 25) extra.push('buona parte del percorso segue ciclovie o strade poco frequentate');
    if (extra.length) sentences.push(G.capitalize(listNames(extra)) + '.');
    return sentences.join(' ');
  }

  /* ---------- 2. Passaggi ---------- */
  function passageItems(result) {
    return result.route.waypoints.map(function (w) {
      var tag = w.kind === 'start' ? T('rep.tag.start') : (w.kind === 'end' ? T('rep.tag.end') : (w.zone || ''));
      return {
        seq: w.seq, km: w.km, name: w.name, zone: w.zone,
        kind: w.kind, tag: tag,
        kmText: fmtD(w.km, 1)
      };
    });
  }

  function htmlPassages(result) {
    var items = passageItems(result);
    var html = '<ol class="passages">';
    items.forEach(function (it) {
      var cls = it.kind === 'start' ? 'start' : (it.kind === 'end' ? 'end' : 'via');
      var marker = it.kind === 'start' ? T('rep.marker.start') : (it.kind === 'end' ? T('rep.marker.end') : it.seq);
      var badges = '';
      if (it.kind === 'start' || it.kind === 'end') badges += '<span class="tag tag-green">' + esc(it.tag) + '</span>';
      if (it.zone && it.kind === 'via') badges += '<span class="tag tag-hill">' + esc(it.zone) + '</span>';
      html += '<li class="passage ' + cls + '">' +
        '<span class="passage-km">' + esc(fmtD(it.km, 1)) + '</span>' +
        '<span class="passage-dot" aria-hidden="true">' + marker + '</span>' +
        '<span class="passage-body"><strong>' + esc(it.name) + '</strong>' + badges + '</span>' +
        '</li>';
    });
    html += '</ol>';
    return html;
  }

  /* ---------- 3. Fondo e difficoltà ---------- */
  function surfaceLabelFor(result) {
    var s = result.route.surfaces;
    var arr = [
      { k: 'asfalto', v: s.pavedPct },
      { k: 'sterrato o ghiaia', v: s.unpavedPct },
      { k: 'altro', v: s.otherPct }
    ].sort(function (a, b) { return b.v - a.v; });
    return arr[0].k;
  }

  function formatScaleLimit(list) {
    if (!Array.isArray(list) || !list.length) return T('rep.scale.none');
    var contiguous = true;
    for (var i = 0; i < list.length; i++) if (list[i] !== 'S' + i) { contiguous = false; break; }
    if (!contiguous) return list.join(', ');
    return list.length === 1 ? list[0] : (list[0] + '–' + list[list.length - 1]);
  }

  /* v1.39.0 – etichetta localizzata e intervalli di un avviso del terreno */
  function terrainAlertLabel(a) {
    if (!a || !a.type) return '';
    var v = a.detail === null || a.detail === undefined ? '' : String(a.detail);
    if (a.type === 'sac_scale') return T('terrain.sac_scale', { value: v });
    if (a.type === 'seasonal') return T('terrain.seasonal', { value: v });
    if (a.type === 'access_conditional') return T('terrain.access_conditional', { value: v });
    var key = 'terrain.' + a.type;
    var txt = T(key);
    return txt === key ? a.type : txt;
  }

  function terrainAlertRanges(a) {
    var segs = (a && Array.isArray(a.segments)) ? a.segments : [];
    return segs.map(function (s) { return fmtD(s.fromKm, 1) + '–' + fmtD(s.toKm, 1); }).join(', ');
  }

  function terrainBlockHtml(result) {
    var r = result.route || {};
    var terrain = r.terrain || null;
    var status = terrain && terrain.status ? terrain.status : 'unavailable';
    var alerts = (status === 'ok' && terrain && Array.isArray(terrain.alerts)) ? terrain.alerts : [];
    var hasAlerts = alerts.length > 0;
    var btnTitle = status === 'unavailable'
      ? T('rep.terrain.disabledUnavailable')
      : (hasAlerts ? T('rep.terrain.toggleTitleShow') : T('rep.terrain.disabledEmpty'));
    var html = '<div class="terrain-block" id="terrainBlock">' +
      '<div class="terrain-head">' +
        '<h3 class="sub-title">' + esc(T('rep.terrain.title')) + '</h3>' +
        '<button type="button" class="btn btn-outline terrain-toggle" id="btnTerrainProfile" aria-pressed="false" title="' + esc(btnTitle) + '" aria-label="' + esc(btnTitle) + '"' + (hasAlerts ? '' : ' disabled aria-disabled="true"') + '>' + esc(T('rep.terrain.showProfile')) + '</button>' +
      '</div>';
    if (hasAlerts) {
      html += '<ul class="terrain-list" id="terrainList" aria-label="' + esc(T('rep.terrain.listAria')) + '">';
      alerts.forEach(function (a, idx) {
        var label = terrainAlertLabel(a);
        var kmTxt = fmtD(a.km, 1);
        var ranges = terrainAlertRanges(a);
        var rowTitle = T('rep.terrain.rowTitle', { label: label, km: kmTxt, ranges: ranges });
        var sevTxt = a.severity === 'warn' ? T('rep.terrain.warn') : T('rep.terrain.info');
        html += '<li><button type="button" class="terrain-item is-' + (a.severity === 'warn' ? 'warn' : 'info') + '" data-alert-index="' + idx + '" aria-pressed="false" title="' + esc(rowTitle) + '" aria-label="' + esc(sevTxt + ': ' + rowTitle) + '">' +
          '<span class="terrain-dot" aria-hidden="true"></span>' +
          '<span class="terrain-label">' + esc(label) + '</span>' +
          '<span class="terrain-km">' + esc(kmTxt) + '</span>' +
        '</button></li>';
      });
      html += '</ul>';
    } else if (status === 'unavailable') {
      html += '<p class="terrain-empty terrain-unavailable" id="terrainEmpty">' + esc(T('rep.terrain.unavailable')) + '</p>';
    } else {
      html += '<p class="terrain-empty" id="terrainEmpty">' + esc(T('rep.terrain.empty')) + '</p>';
    }
    if (status === 'ok') html += '<p class="terrain-source">' + esc(T('rep.terrain.sourceNote')) + '</p>';
    html += '</div>';
    return html;
  }

  function htmlSurfaceDifficulty(result) {
    var r = result.route;
    var parts = surfaceParts(result);
    var bar = '<div class="surface-bar" role="img" aria-label="' + esc(T('rep.barAria')) + '">';
    parts.forEach(function (p) {
      if (p.pct <= 0.05) return;
      bar += '<span class="sb-seg sb-' + p.cls + '" style="width:' + p.pct.toFixed(2) + '%" title="' + esc(p.label) + ' ' + G.fmtNum(p.pct, 0) + '%"></span>';
    });
    bar += '</div>';

    var legend = '<ul class="surface-legend">';
    parts.forEach(function (p) {
      legend += '<li><span class="lg-dot sb-' + p.cls + '"></span><span class="lg-name">' + esc(p.label) + '</span>' +
        '<strong>' + G.fmtNum(p.pct, 0) + '%</strong><span class="lg-km">' + fmtD(p.km, 1) + '</span></li>';
    });
    legend += '</ul>';

    var trafficLine = T('rep.traffic', {
      busyPct: G.fmtNum(r.traffic.busyPct, 0), busyKm: fmtD(r.traffic.busyKm, 1),
      medPct: G.fmtNum(r.traffic.mediumPct, 0), cycPct: G.fmtNum(r.traffic.cycleNetPct, 0)
    });
    var surfNote = '';
    var prof = result.profile || {};
    var bikeKey = result.input && result.input.bikeType;
    if (!prof.phrase && (!window.TP.CONFIG || !window.TP.CONFIG.profiles || !window.TP.CONFIG.profiles[bikeKey])) {
      if (r.surfaces.unpavedPct >= 25) surfNote = ' ' + T('rep.fallback.unpaved');
      else if (bikeKey === 'gravel') surfNote = ' ' + T('rep.fallback.gravelPaved');
      else if (bikeKey === 'road') surfNote = ' ' + T('rep.fallback.road');
      else if (bikeKey === 'city') surfNote = ' ' + T('rep.fallback.city');
    } else {
      var unpavedRatio = (r.surfaces.unpavedPct || 0) / 100;
      if (prof.surfaceMode === 'unpaved' && prof.noteLow && prof.idealUnpaved && unpavedRatio < prof.idealUnpaved[0]) surfNote = ' ' + prof.noteLow;
      else if (prof.note) surfNote = ' ' + prof.note;
    }

    var badgeCls = 'diff-' + r.difficultyKey;
    var html = '';
    html += '<div class="surface-block">' +
      '<h3 class="sub-title">' + esc(T('rep.surface.title')) + '</h3>' + bar + legend +
      '<p class="inline-note">' + trafficLine + esc(surfNote) + '</p>' +
      '</div>';
    html += '<div class="difficulty-block">' +
      '<h3 class="sub-title">' + esc(T('rep.diff.title')) + '</h3>' +
      '<div class="difficulty-head"><span class="diff-badge ' + badgeCls + '">' + esc(r.difficultyLabel) + '</span>' +
      '<span class="diff-sub">' + T('rep.bikeLine', { label: esc(result.profile.label), ratio: esc(fmtR(r.dPlusPerKm, 1)) }) + '</span></div>' +
      '<div class="stat-grid">' +
        '<div class="stat"><span class="stat-label">' + esc(T('rep.stat.dPlus')) + '</span><span class="stat-value">' + fmtE(r.dPlus, 0) + '</span></div>' +
        '<div class="stat"><span class="stat-label">' + esc(T('rep.stat.maxEle')) + '</span><span class="stat-value">' + (typeof r.eleMax === 'number' ? fmtE(r.eleMax, 0) : '–') + '</span></div>' +
        '<div class="stat"><span class="stat-label">' + esc(T('rep.stat.time')) + '</span><span class="stat-value">' + esc(G.fmtDuration(r.durationMin)) + '</span></div>' +
        (r.rideType === 'point'
          ? '<div class="stat"><span class="stat-label">' + esc(T('rep.stat.rideType')) + '</span><span class="stat-value">' + esc(T('rep.stat.oneWay')) + '</span></div>'
          : '<div class="stat"><span class="stat-label">' + esc(T('rep.stat.direction')) + '</span><span class="stat-value">' + esc(G.capitalize(r.directionLabel)) + '</span></div>') +
      '</div>' +
      '</div>';
    var scaleLine = '';
    var sl = r.scaleLimit;
    if (sl && Array.isArray(sl.allowed)) {
      var slStatus = sl.verified ? T('rep.scale.verified') : T('rep.scale.unverified');
      scaleLine = '<p class="inline-note scale-limit-line' + (sl.verified ? '' : ' unverified') + '" id="scaleLimitLine"><strong>' +
        esc(T('rep.scale.label')) + ':</strong> ' + esc(formatScaleLimit(sl.allowed)) + ' · ' + esc(slStatus) + '</p>';
    }
    html += terrainBlockHtml(result) + scaleLine + '<div class="elev-block"><div id="elevationChart" class="elev-chart"></div></div>';
    return html;
  }

  /* ---------- 5. Traccia GPX e KML ---------- */
  function htmlGPX(result, files) {
    var r = result.route;
    var pts = r.points10m.length;
    var avgStep = r.km * 1000 / Math.max(1, pts - 1);
    var sizeKb = Math.max(1, Math.round((files.gpxSizeBytes || 0) / 1024));
    var kmlKb = Math.max(1, Math.round((files.kmlSizeBytes || 0) / 1024));
    var kmlFullKb = Math.max(1, Math.round((files.kmlFullSizeBytes || 0) / 1024));
    var kmlPts = files.kmlPoints || 0;
    var kmlFullPts = files.kmlFullPoints || pts;
    var gpxRow = '<div class="file-row">' +
      '<div class="file-icon" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>' +
      '</div>' +
      '<div class="file-info">' +
        '<div class="file-name">' + esc(files.gpxName) + '</div>' +
        '<div class="file-meta">' + esc(T('rep.gpx.meta', { pts: G.fmtNum(pts, 0), step: fmtE(avgStep, 1), kb: G.fmtNum(sizeKb, 0) })) + '</div>' +
      '</div>' +
      '<button type="button" class="btn btn-primary btn-download" id="btnGpx">' + esc(T('rep.dl.gpx')) + '</button>' +
    '</div>';
    var kmlRow = '<div class="file-row file-row-kml">' +
      '<div class="file-icon" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"/><circle cx="12" cy="10" r="2.4"/></svg>' +
      '</div>' +
      '<div class="file-info">' +
        '<div class="file-name">' + esc(files.kmlName || '') + '</div>' +
        '<div class="file-meta">' + T('rep.kml.meta', { kmlPts: G.fmtNum(kmlPts, 0), stepLight: fmtE(45, 0), kmlKb: G.fmtNum(kmlKb, 0), fullPts: G.fmtNum(kmlFullPts, 0), stepFull: fmtE(10, 0), fullKb: G.fmtNum(kmlFullKb, 0) }) + '</div>' +
      '</div>' +
      '<div class="file-actions">' +
        '<button type="button" class="btn btn-outline btn-download" id="btnKml">' + esc(T('rep.dl.kml')) + '</button>' +
        '<button type="button" class="btn btn-outline btn-download" id="btnKmlFull">' + esc(T('rep.dl.kmlFull')) + '</button>' +
      '</div>' +
    '</div>';
    var note = result.rideType === 'point' && result.dest
      ? '<p class="inline-note">' + T('rep.gpx.notePoint', { ref: esc(result.ref.name), dest: esc(result.dest.name) }) + '</p>'
      : '<p class="inline-note">' + T('rep.gpx.noteLoop', { ref: esc(result.ref.name) }) + '</p>';
    // v1.41.0 - corso TCX con punti di svolta (Garmin e app compatibili)
    var tcxKb = Math.max(1, Math.round((files.tcxSizeBytes || 0) / 1024));
    var cues = files.maneuverCount || 0;
    var tcxMeta;
    if (!cues) tcxMeta = T('rep.tcx.metaNoCues', { kb: G.fmtNum(tcxKb, 0) });
    else if (files.maneuversSource === 'geometry') tcxMeta = T('rep.tcx.metaGeometry', { cues: G.fmtNum(cues, 0), kb: G.fmtNum(tcxKb, 0) });
    else tcxMeta = T('rep.tcx.meta', { cues: G.fmtNum(cues, 0), kb: G.fmtNum(tcxKb, 0) });
    var tcxRow = '<div class="file-row file-row-tcx">' +
      '<div class="file-icon" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19V9a3 3 0 0 1 3-3h6"/><path d="m11 3 3 3-3 3"/><path d="M19 5v10a3 3 0 0 1-3 3h-6"/><path d="m13 21-3-3 3-3"/></svg>' +
      '</div>' +
      '<div class="file-info">' +
        '<div class="file-name">' + esc(files.tcxName || '') + '</div>' +
        '<div class="file-meta">' + esc(tcxMeta) + '</div>' +
      '</div>' +
      '<button type="button" class="btn btn-outline btn-download" id="btnTcx" title="' + esc(T('rep.dl.tcxTitle')) + '" aria-label="' + esc(T('rep.dl.tcxTitle')) + '">' + esc(T('rep.dl.tcx')) + '</button>' +
    '</div>' +
    '<p class="inline-note inline-note-tcx">' + T('rep.tcx.note') + '</p>';
    // v1.40.0 - salvataggio/apertura locale dell'itinerario anche dalla sezione 5
    var localBox = '<div class="itinerary-io itinerary-io-output" id="itineraryIoOut">' +
      '<div class="itinerary-io-head"><span class="itinerary-io-title">' + esc(T('itinerary.boxTitle')) + '</span>' +
        '<span class="itinerary-io-sub">' + esc(T('itinerary.boxSub')) + '</span></div>' +
      '<div class="itinerary-io-actions">' +
        '<button type="button" class="btn btn-outline btn-sm itinerary-btn" data-itinerary-action="export" title="' + esc(T('itinerary.saveTitle')) + '">' + esc(T('itinerary.save')) + '</button>' +
        '<button type="button" class="btn btn-outline btn-sm itinerary-btn" data-itinerary-action="import" title="' + esc(T('itinerary.openTitle')) + '">' + esc(T('itinerary.open')) + '</button>' +
      '</div>' +
      '<p class="itinerary-io-feedback" data-itinerary-feedback role="status" aria-live="polite"></p>' +
      '<p class="itinerary-io-note">' + esc(T('itinerary.boxNote')) + '</p>' +
    '</div>';
    return gpxRow + kmlRow + tcxRow + note + localBox;
  }

  /* ---------- 4. Mappa ---------- */
  function htmlMap(result, files) {
    var isPoint = result.rideType === 'point' && result.dest;
    var isLoop = !isPoint && (result.rideType === 'loop' || (result.route && result.route.rideType === 'loop'));
    var altText = isPoint
      ? T('rep.map.altPoint', { L: fmtD(result.route.km, 1), ref: result.ref.name, dest: result.dest.name })
      : T('rep.map.altLoop', { L: fmtD(result.route.km, 1), ref: result.ref.name });
    var editBar = '', editPanel = '';
    if (isLoop) {
      var scissors = '<svg class="spur-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8.4 7.6 20 18M8.4 16.4 20 6"/></svg>';
      editBar = '<div class="spur-edit-bar" id="spurEditBar">' +
          '<button type="button" class="btn btn-outline spur-btn" id="btnSpurEdit" aria-pressed="false" title="' + esc(T('spur.btnTitle')) + '">' + scissors + '<span>' + esc(T('spur.btn')) + '</span></button>' +
          '<div class="spur-edit-history" id="spurEditHistory">' +
            '<button type="button" class="btn btn-outline spur-history-btn" id="btnSpurUndo" hidden>' + esc(T('spur.undo')) + '</button>' +
            '<button type="button" class="btn btn-outline spur-history-btn" id="btnSpurRestore" hidden>' + esc(T('spur.restore')) + '</button>' +
          '</div>' +
          '<span class="spur-edit-status" id="spurEditStatus" role="status" aria-live="polite"></span>' +
        '</div>';
      editPanel = '<div class="spur-edit-panel" id="spurEditPanel" role="region" aria-label="' + esc(T('spur.btn')) + '" hidden>' +
          '<p class="spur-edit-hint">' + esc(T('spur.hint')) + '</p>' +
          '<ul class="spur-list" id="spurList" aria-label="' + esc(T('spur.listAria')) + '"></ul>' +
          '<p class="spur-locked-note" id="spurLockedNote" hidden>' + esc(T('spur.lockedNote')) + '</p>' +
          '<div class="spur-confirm" id="spurConfirm" role="group" aria-label="' + esc(T('spur.confirmAria')) + '" hidden>' +
            '<p class="spur-confirm-title" id="spurConfirmTitle"></p>' +
            '<p class="spur-confirm-body" id="spurConfirmBody"></p>' +
            '<div class="spur-confirm-actions">' +
              '<button type="button" class="btn btn-primary spur-confirm-delete" id="btnSpurConfirmDelete">' + esc(T('spur.confirmDelete')) + '</button>' +
              '<button type="button" class="btn btn-outline" id="btnSpurCancel">' + esc(T('spur.cancel')) + '</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    }
    return editBar +
      '<div class="map-shell">' +
        '<div id="mapView" class="map-view" role="region" aria-label="' + esc(T('rep.map.region')) + '" hidden></div>' +
        '<img id="mapImage" class="map-image" alt="' + esc(altText) + '" hidden />' +
        editPanel +
      '</div>' +
      '<div class="map-actions">' +
        '<button type="button" class="btn btn-outline" id="btnPng" title="' + esc(T('rep.dl.pngTitle')) + '" aria-label="' + esc(T('rep.dl.pngTitle')) + '">' + esc(T('rep.dl.png')) + '</button>' +
        '<span class="png-feedback" id="pngFeedback" role="status" aria-live="polite"></span>' +
      '</div>' +
      '<p class="inline-note">' + T('rep.map.note') + (isLoop ? ' ' + T('rep.map.noteSpur') : '') + '</p>';
  }

  function fillReport(result, files) {
    document.getElementById('sec1Body').textContent = buildDescription(result);
    document.getElementById('sec2Body').innerHTML = htmlPassages(result);
    document.getElementById('sec3Body').innerHTML = htmlSurfaceDifficulty(result);
    document.getElementById('sec4Body').innerHTML = htmlMap(result, files);
    document.getElementById('sec5Body').innerHTML = htmlGPX(result, files);
  }

  TP.Report = {
    buildDescription: buildDescription,
    passageItems: passageItems,
    htmlPassages: htmlPassages,
    htmlSurfaceDifficulty: htmlSurfaceDifficulty,
    htmlGPX: htmlGPX,
    htmlMap: htmlMap,
    terrainAlertLabel: terrainAlertLabel,
    terrainBlockHtml: terrainBlockHtml,
    fillReport: fillReport
  };
})();
