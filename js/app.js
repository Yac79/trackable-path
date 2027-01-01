/* ============================================================
   Trackable Path v1.42.0 – interfaccia utente
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP;
  var CFG = TP.CONFIG, G = TP.Geo;
  function T(k, v) { return TP.I18N ? TP.I18N.t(k, v) : k; }
  function U() { return TP.Units; }
  function distUnit() { return U() ? U().distUnit() : 'km'; }
  function ratioU() { return U() ? U().ratioUnit() : 'm/km'; }
  function fmtD(km, dec) { return U() ? U().fmtDist(km, dec === undefined ? 1 : dec) : G.fmtNum(km, dec === undefined ? 1 : dec) + ' km'; }
  function fmtE(m, dec) { return U() ? U().fmtEle(m, dec === undefined ? 0 : dec) : G.fmtNum(m, dec === undefined ? 0 : dec) + ' m'; }
  function fmtR(v, dec) { return U() ? U().fmtRatio(v, dec === undefined ? 1 : dec) : G.fmtNum(v, dec === undefined ? 1 : dec) + ' m/km'; }
  function inputDistStr(km) { var lim = TP.Units.limits(); return G.fmtNum(TP.Units.fromKm(km, lim.decimals), lim.decimals); }
  function displayDistStr(v) { return G.fmtNum(v, TP.Units.limits().decimals); }
  function ratioRange(a, b) {
    if (U()) return U().fmtRatioNumber(a, 1) + '–' + U().fmtRatioNumber(b, 1) + ' ' + ratioU();
    return G.fmtNum(a, 1) + '–' + G.fmtNum(b, 1) + ' m/km';
  }
  if (TP.I18N && TP.I18N.add) {
    TP.I18N.add({
      'app.busyTitle': { en: 'Pedalling for you…', it: 'Sto pedalando per te…' },
      'app.busyText': { en: 'Preparing your itinerary: description, main waypoints, surface and difficulty with interactive elevation profile, GPX and KML tracks, interactive map.', it: 'Sto preparando il tuo itinerario: descrizione, passaggi, profilo altimetrico, GPX e mappa.' },
      'app.custom.option': { en: 'Custom: {name} (unpaved {range})…', it: 'Personalizzata: {name} (sterrato {range})…' },
      'app.custom.rangeInvalid': { en: 'Enter an unpaved percentage between 0 and 100.', it: 'Inserisci una percentuale di sterrato tra 0 e 100.' },
      'app.custom.opening': { en: 'Opening the save dialog…', it: 'Apro la finestra di salvataggio…' },
      'app.custom.savedIn': { en: 'Bike saved in «{file}»: it will be suggested next time.', it: 'Bici salvata in «{file}»: sarà proposta al prossimo avvio.' },
      'app.custom.cancelled': { en: 'Save cancelled.', it: 'Salvataggio annullato.' },
      'app.custom.downloaded': { en: 'File downloaded: replace «dati/bici_personalizzata.js» in the project folder to find the bike again next time.', it: 'File scaricato: sostituisci «dati/bici_personalizzata.js» nella cartella del progetto per ritrovare la bici al prossimo avvio.' },
      'app.custom.saveFailed': { en: 'Save failed. Please try again.', it: 'Salvataggio non riuscito. Riprova.' },
      'app.custom.soloAsphalt': { en: 'Asphalt only (0% unpaved)', it: 'Solo asfalto (0% di sterrato)' },
      'app.custom.idealBand': { en: 'Ideal range {range}', it: 'Fascia ideale {range}' },
      'app.custom.hint': { en: '{range} · routing: {routing} · time ×1', it: '{range} · routing: {routing} · tempo ×1' },
      'app.err.needRef': { en: 'Enter the start and finish point (at least 2 characters).', it: 'Inserisci il punto di partenza e arrivo (almeno 2 caratteri).' },
      'app.err.needRefPoint': { en: 'Enter the start point (at least 2 characters).', it: 'Inserisci il punto di partenza (almeno 2 caratteri).' },
      'app.err.needDest': { en: 'Enter the finish point for a «One way» itinerary.', it: 'Inserisci il punto di arrivo per un itinerario «Solo andata».' },
      'app.err.sameRefDest': { en: 'Start and finish coincide: choose a different finish point or the «Loop» ride type.', it: 'Partenza e arrivo coincidono: scegli un punto di arrivo diverso oppure il tipo di giro «Anello».' },
      'app.err.needDistance': { en: 'Enter a numeric distance.', it: 'Inserisci una distanza numerica in chilometri.' },
      'app.err.distanceRange': { en: 'Distance must be between {min} and {max}.', it: 'La distanza deve essere compresa tra {min} e {max}.' },
      'app.err.needCustomPct': { en: 'Enter an unpaved percentage between 0 and 100 for the custom bike.', it: 'Inserisci una percentuale di sterrato tra 0 e 100 per la bici personalizzata.' },
      'app.err.invalidBike': { en: 'Choose a valid bike type.', it: 'Scegli un tipo di bici valido.' },
      'app.err.invalidDiff': { en: 'Choose a valid elevation level.', it: 'Scegli un livello di dislivello valido.' },
      'app.err.preflight': { en: 'I cannot recognise the start, finish or area. Check your data and try again.', it: 'Non riesco a riconoscere partenza, arrivo o zona. Controlla i dati e riprova.' },
      'app.err.generic': { en: 'An unexpected error occurred while generating the route. Please try again in a few minutes.', it: 'Si è verificato un errore imprevisto durante la generazione del percorso. Riprova tra qualche minuto.' },
      'app.prog.compat': { en: 'Checking compatibility of area, distance and elevation…', it: 'Verifico la compatibilità di zona, distanza e dislivello…' },
      'app.prog.terrain': { en: 'Checking the terrain available for the desired elevation…', it: 'Controllo il rilievo disponibile per il dislivello desiderato…' },
      'app.prog.map': { en: 'Drawing the route map…', it: 'Disegno la mappa del percorso…' },
      'app.prog.files': { en: 'Preparing GPX, KML, elevation chart and interactive map…', it: 'Preparo GPX, KML, grafico e mappa interattiva…' },
      'app.prog.import': { en: 'Opening the saved itinerary.', it: 'Apro l\'itinerario salvato.' },
      'app.prog.ready': { en: 'Route ready!', it: 'Itinerario pronto!' },
      'form.scale.label': { en: 'Allowed trail difficulty (S0–S6)', it: 'Difficoltà sentiero ammesse (S0–S6)' },
      'form.scale.reset': { en: 'Restore defaults', it: 'Ripristina predefiniti' },
      'form.scale.summaryNone': { en: 'No S allowed', it: 'Nessuna S ammessa' },
      'form.scale.summaryAllowed': { en: 'Allowed: {levels}', it: 'Ammessi: {levels}' },
      'form.scale.noneChip': { en: 'No S', it: 'Nessuna S' },
      'form.scale.note': { en: 'Select the maximum level: Sx allows S0–Sx. Click a lower level to lower the limit, or «No S» to exclude all S levels. Ways without mtb:scale (S.N/A) remain possible.', it: 'Seleziona il livello massimo: Sx ammette S0–Sx. Clicca un livello più basso per abbassare il limite, oppure «Nessuna S» per escludere tutti i livelli S. I tratti senza mtb:scale (S.N/D) restano possibili.' },
      'err.scaleLimitTitle': { en: 'No route suitable for this bike.', it: 'Nessun percorso adatto a questa bici.' },
      'err.scaleLimitBody': { en: 'I could not find an itinerary without trail sections above the allowed levels (<strong>{allowed}</strong>). The routes evaluated include sections of level <strong>{observed}</strong>; the most favourable evaluated route requires levels up to <strong>{suggested}</strong>{note}. You can enable levels up to {suggested} and regenerate, or change bike, area or distance.', it: 'Non ho trovato un itinerario senza tratti di sentiero oltre i livelli ammessi (<strong>{allowed}</strong>). I percorsi valutati contengono tratti di livello <strong>{observed}</strong>; il percorso valutato più vicino alla conformità richiede fino a <strong>{suggested}</strong>{note}. Puoi abilitare i livelli fino a {suggested} e rigenerare, oppure cambiare bici, zona o distanza.' },
      'err.scaleLimitLowerNote': { en: ' — lower levels ({lower}) only occur together with {suggested} or higher, so they are not enough on their own', it: ' — i livelli più bassi ({lower}) compaiono solo insieme a {suggested} o livelli superiori, quindi da soli non bastano' },
      'err.scaleLimitBodyNoSuggest': { en: 'I could not find an itinerary without trail sections above the allowed levels (<strong>{allowed}</strong>). Try changing bike, area or distance.', it: 'Non ho trovato un itinerario senza tratti di sentiero oltre i livelli ammessi (<strong>{allowed}</strong>). Prova a cambiare bici, zona o distanza.' },
      'err.scaleLimitEnable': { en: 'Enable up to {grade} and regenerate', it: 'Abilita fino a {grade} e rigenera' },
      'err.scaleFindDistance': { en: 'Find a distance compatible with {allowed}', it: 'Cerca una distanza compatibile con {allowed}' },
      'err.scaleFindProgress': { en: 'Searching for a loop compatible with {allowed}… (trying ~{d})', it: 'Cerco un anello compatibile con {allowed}… (provo ~{d})' },
      'err.scaleFindNone': { en: 'No distance compatible with {allowed} found among {tried}: try changing bike, area or starting point.', it: 'Nessuna distanza compatibile con {allowed} trovata tra {tried}: prova a cambiare bici, zona o punto di partenza.' },
      'err.compDistFoundTitle': { en: 'Compatible loop found.', it: 'Anello compatibile trovato.' },
      'err.compDistFoundBody': { en: 'With the allowed levels ({allowed}) I found a loop of {actual} (requested {L}). You can load it directly, without regenerating: the distance field will be set to ~{d}.', it: 'Con i livelli ammessi ({allowed}) ho trovato un anello di {actual} (richiesti {L}). Puoi caricarlo direttamente, senza rigenerare: il campo Distanza verrà impostato su ~{d}.' },
      'err.compDistUse': { en: 'Load this itinerary ({actual})', it: 'Carica questo itinerario ({actual})' },
      'app.prog.finalizeFound': { en: 'Completing the found itinerary (waypoints and track).', it: 'Completo l\'itinerario trovato (passaggi e traccia).' },
      'notice.compatLoadedTitle': { en: 'Itinerary loaded from the compatible-distance search.', it: 'Itinerario caricato dalla ricerca distanza compatibile.' },
      'notice.compatLoadedBody': { en: 'You requested {L}: I loaded the loop of {actual} found with the allowed trail levels, setting the distance field to ~{d}. The route was not recalculated.', it: 'Avevi richiesto {L}: ho caricato l\'anello di {actual} trovato con i livelli sentiero ammessi, impostando il campo Distanza su ~{d}. Il percorso non è stato ricalcolato.' },
      'app.prog.compatDist': { en: 'Searching for a distance compatible with the allowed trail levels…', it: 'Cerco una distanza compatibile con i livelli di difficoltà ammessi…' },
      'err.noCleanTitle': { en: 'No loop without out-and-back sections found.', it: 'Nessun anello senza manici trovato.' },
      'err.noCleanBody': { en: '«Remove out-and-back spurs» is on and, even extending the search between {min} and {max}, I could not find a loop without out-and-back sections. The best loops found have at least {km} travelled twice in opposite directions ({len} loop). You can regenerate without «Remove out-and-back spurs» to accept them, or change area, starting point or distance.', it: '«Pulizia manici» è attiva e, anche allargando la ricerca tra {min} e {max}, non ho trovato un anello senza tratti di andata e ritorno. I percorsi migliori trovati hanno almeno {km} percorsi due volte in senso opposto (anello di {len}). Puoi rigenerare senza «Pulizia manici» per accettarli, oppure cambiare zona, punto di partenza o distanza.' },
      'err.noCleanRetry': { en: 'Try again without Remove out-and-back spurs', it: 'Riprova senza Pulizia manici' },
      'notice.scaleUnverifiedTitle': { en: 'S limit not verifiable.', it: 'Limite S non verificabile.' },
      'notice.scaleUnverifiedBody': { en: 'OpenStreetMap/Valhalla data could not be checked for this route, so the allowed trail difficulty levels (<strong>{allowed}</strong>) could not be verified. The route is shown anyway: check it carefully or try again later.', it: 'Non è stato possibile verificare i dati OpenStreetMap/Valhalla per questo percorso, quindi i livelli di difficoltà sentieri ammessi (<strong>{allowed}</strong>) non sono stati controllati. Il percorso viene mostrato comunque: controllalo con attenzione o riprova più tardi.' },
      'notice.approxTitle': { en: 'Address not found precisely.', it: 'Indirizzo non trovato con precisione.' },
      'notice.approxBody': { en: 'I could not find «{orig}»: {what} set to <strong>{resolved}</strong> (town centre). You can enter an alternative address below and regenerate.', it: 'Non ho trovato «{orig}»: {what} su <strong>{resolved}</strong> (centro città). Puoi inserire un indirizzo alternativo qui sotto e rigenerare.' },
      'notice.whatStart': { en: 'start', it: 'partenza impostata' },
      'notice.whatFinish': { en: 'finish', it: 'arrivo impostato' },
      'notice.altAddressFinish': { en: 'Alternative address for the finish', it: 'Indirizzo alternativo per l\'arrivo' },
      'notice.altAddressStart': { en: 'Alternative address for the start', it: 'Indirizzo alternativo per la partenza' },
      'notice.altAddrGo': { en: 'Regenerate with this address', it: 'Rigenera con questo indirizzo' },
      'notice.altAddrKeep': { en: 'That\'s fine with the town centre', it: 'Va bene il centro città' },
      'notice.zoneUnresTitle': { en: 'Area not recognised.', it: 'Zona non riconosciuta.' },
      'notice.zoneUnresBody': { en: 'I could not find «{names}»: the ride was calculated without an area constraint. You can enter an alternative area below and regenerate.', it: 'Non ho trovato «{names}»: il giro è stato calcolato senza vincolo di zona. Puoi indicare una zona alternativa qui sotto e rigenerare.' },
      'notice.altZoneLabel': { en: 'Alternative area', it: 'Zona alternativa' },
      'notice.altZoneGo': { en: 'Regenerate with this area', it: 'Rigenera con questa zona' },
      'notice.altZoneKeep': { en: 'That\'s fine without an area', it: 'Va bene senza zona' },
      'notice.zoneNotCovTitle': { en: 'Area not reached.', it: 'Zona non raggiunta.' },
      'notice.zoneNotCovBody': { en: 'The area «{name}» was not reached{dist}: with {L} (±{tol}%) it was not possible to include it without making the route too long.', it: 'La zona «{name}» non è stata raggiunta{dist}: con {L} (±{tol}%) non è stato possibile includerla senza allungare troppo.' },
      'notice.outBackTitle': { en: 'Out-and-back section', it: 'Tratto di andata e ritorno' },
      'notice.outBackStemBody': { en: 'The route covers {km} twice, in opposite directions, near the start: it is the shortest access possible from this starting point. Try another starting point to avoid it.', it: 'Il percorso percorre {km} due volte, in senso opposto, vicino alla partenza: è il tratto di accesso più breve possibile da questo punto di partenza. Prova un altro punto di partenza per evitarlo.' },
      'notice.outBackInternalBody': { en: 'The route covers {km} twice, in opposite directions. No loop without this out-and-back was found within the accepted length; try changing the starting point, the area or slightly the requested distance.', it: 'Il percorso percorre {km} due volte, in senso opposto. Non è stato trovato un anello senza questo rientro entro la lunghezza accettata; prova a cambiare punto di partenza, zona o leggermente la distanza richiesta.' },
      'notice.outBackInternalRescueBody': { en: 'The route covers {km} twice, in opposite directions. Even extending the search beyond the requested distance, no loop without this out-and-back was found; try changing the starting point, the area or the distance, or uncheck «Remove out-and-back spurs».', it: 'Il percorso percorre {km} due volte, in senso opposto. Anche allargando la ricerca fuori dalla distanza richiesta non è stato trovato un anello senza questo rientro; prova a cambiare punto di partenza, zona o distanza, oppure togli la spunta a «Pulizia manici».' },
      'notice.cleanDistTitle': { en: 'Loop without out-and-back sections outside the requested distance.', it: 'Anello senza andate e ritorno fuori dalla distanza richiesta.' },
      'notice.cleanDistBody': { en: '«Remove out-and-back spurs» is on: I chose a loop without out-and-back sections that measures {actual} instead of {L} ({sign}{pct}%, outside the ±{tol}% tolerance). Keep it, or regenerate without «Remove out-and-back spurs» to try the requested distance.', it: '«Pulizia manici» è attiva: ho scelto un anello senza tratti di andata e ritorno che misura {actual} invece di {L} ({sign}{pct}%, fuori dalla tolleranza ±{tol}%). Puoi tenerlo oppure rigenerare senza «Pulizia manici» per provare la distanza richiesta.' },
      'notice.cleanRetryNoSpurs': { en: 'Try again without Remove out-and-back spurs', it: 'Riprova senza Pulizia manici' },
      'notice.distExtendedTitle': { en: 'Distance outside ±{comfort}%', it: 'Distanza fuori dal ±{comfort}%' },
      'notice.distExtendedBody': { en: 'The route measures {actual} ({sign}{pct}% compared with the requested {L}). It is still within the extended ±{tol}% tolerance, used to avoid out-and-back sections and respect the other criteria; the ideal target remains the requested distance.', it: 'Il percorso misura {actual} ({sign}{pct}% rispetto ai {L} richiesti). Resta entro la tolleranza estesa ±{tol}%, usata per evitare tratti di andata e ritorno e rispettare gli altri criteri; l\'obiettivo ideale resta la distanza richiesta.' },
      'notice.zoneNotCovDist': { en: ' (still ~{d} from the route)', it: ' (resta a ~{d} dal percorso)' },
      'notice.increaseDistance': { en: 'Increase distance to ~{d} and regenerate', it: 'Aumenta distanza a ~{d} e rigenera' },
      'notice.removeZone': { en: 'Remove this area and regenerate', it: 'Rimuovi questa zona e rigenera' },
      'notice.ok': { en: 'That\'s fine', it: 'Va bene così' },
      'notice.fallbackTitle': { en: 'Backup engine used.', it: 'Usato il motore di riserva.' },
      'notice.fallbackBody': { en: 'BRouter was unavailable, so the whole route was calculated with the backup engine (OSRM + Valhalla): surface, elevation gain and difficulty may differ from BRouter. You can retry in a few minutes or keep this result.', it: 'BRouter non era disponibile, quindi l’intero percorso è stato calcolato con il motore di riserva (OSRM + Valhalla): fondo, dislivello e difficoltà possono differire da BRouter. Puoi riprovare tra qualche minuto oppure tenere questo risultato.' },
      'notice.fallbackRetry': { en: 'Retry with BRouter', it: 'Riprova con BRouter' },
      'notice.zonePartialTitle': { en: 'Area barely touched.', it: 'Zona toccata solo marginalmente.' },
      'notice.zonePartialBody': { en: 'The area «{name}» was touched for {km} ({pct}% of the route).', it: 'La zona «{name}» è stata toccata per {km} ({pct}% del percorso).' },
      'notice.diffTitle': { en: 'Elevation different from the request.', it: 'Dislivello diverso dal richiesto.' },
      'notice.diffLower': { en: 'You asked for «{req}» ({range}) but the resulting route is «{act}» ({actual}): the terrain and chosen route cannot offer more. Try a hillier area, change start/finish or accept the obtained difficulty.', it: 'Hai chiesto «{req}» ({range}) ma il percorso ottenuto è «{act}» ({actual}): il territorio e il percorso scelto non permettono di più. Prova una zona più collinare, cambia partenza/arrivo o accetta la difficoltà ottenuta.' },
      'notice.diffHigher': { en: 'You asked for «{req}» ({range}) but the resulting route is «{act}» ({actual}): it is harder than requested. You can accept it or try a flatter area or a higher difficulty.', it: 'Hai chiesto «{req}» ({range}) ma il percorso ottenuto è «{act}» ({actual}): è più impegnativo del richiesto. Puoi accettarlo oppure provare una zona più pianeggiante o una difficoltà superiore.' },
      'notice.setDifficulty': { en: 'Set difficulty: {label} and regenerate', it: 'Imposta difficoltà: {label} e rigenera' },
      'notice.thisBike': { en: 'this bike', it: 'questa bici' },
      'notice.surfaceTitle': { en: 'Surface not suitable for {bike}.', it: 'Fondo poco adatto a {bike}.' },
      'notice.surfaceBody': { en: 'The {pct}% of the route ({km}) is unpaved: {tol}{sugg}', it: 'Il {pct}% del percorso ({km}) è sterrato: {tol}{sugg}' },
      'notice.surfaceTolOver': { en: 'beyond the maximum tolerated for this bike ({tol}%).', it: 'oltre il massimo tollerato per questa bici ({tol}%).' },
      'notice.surfaceTolZero': { en: 'while for this bike the ideal surface is all asphalt (0% unpaved).', it: 'mentre per questa bici il fondo ideale è tutto asfaltato (0% di sterrato).' },
      'notice.surfaceSugg': { en: ' With a bike more suited to the surface you can avoid rough sections.', it: ' Con una bici più adatta al fondo eviti i tratti sconnessi.' },
      'notice.switchBike': { en: 'Switch to {bike} and regenerate', it: 'Passa a {bike} e rigenera' }
    });
  }

  // v1.26.1 – i18n.js esegue applyStatic() prima che app.js registri le proprie chiavi
  // statiche (es. form.scale.label, form.scale.reset): riapplica i testi dopo add().
  if (TP.I18N && typeof TP.I18N.applyStatic === 'function') {
    try { TP.I18N.applyStatic(document); } catch (eStatic) { /* ignora */ }
  }

  var state = {
    busy: false, result: null, files: null, genToken: 0,
    pngBusy: false, pngToken: 0,
    refPick: null, destPick: null, zonePick: null,
    acHandles: {},
    customBikeSaved: null, customBike: null,
    lastInput: null,
    itineraryExportBusy: false,
    lastResolved: { refText: '', destText: '', zoneText: '', start: null, dest: null, zones: [], unresolved: [] },
    live: { timer: null, probeTimer: null, token: 0, probe: null, alerts: [] },
    spurEdit: { active: false, busy: false, selectedId: null, msg: '', spurs: [], spursFor: null, undoStack: [], token: 0 },
    terrain: { overlay: false, selected: null }
  };

  function $(id) { return document.getElementById(id); }

  function escHtml(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function norm(s) { return TP.Providers._normalize(s); }

  function showError(msg) {
    var box = $('errorBox');
    box.textContent = msg;
    box.hidden = false;
  }
  function clearError() {
    var box = $('errorBox');
    box.hidden = true;
    box.textContent = '';
  }
  /* v1.25.0 – errore «nessun percorso entro il limite S» con suggerimento e pulsante */
  function showScaleLimitError(sl) {
    var box = $('errorBox');
    var allowed = formatScalesListApp(sl.allowed || []);
    var observed = (sl.observed || []).join(', ');
    var vars = { allowed: escHtml(allowed), observed: escHtml(observed || '—'), suggested: escHtml(sl.suggested || ''), note: '' };
    // v1.28.1 – spiega perché un livello osservato più basso (es. S1) non basta da solo
    function sRank(g) { return (typeof g === 'string' && /^S[0-6]$/.test(g)) ? Number(g.charAt(1)) : -1; }
    var sr = sRank(sl.suggested);
    var lower = (sl.observed || []).filter(function (g) { return sRank(g) >= 0 && sr >= 0 && sRank(g) < sr; });
    if (lower.length && sl.suggested) vars.note = T('err.scaleLimitLowerNote', { lower: escHtml(lower.join(', ')), suggested: escHtml(sl.suggested) });
    var html = '<strong>' + escHtml(T('err.scaleLimitTitle')) + '</strong> ';
    html += sl.suggested ? T('err.scaleLimitBody', vars) : T('err.scaleLimitBodyNoSuggest', vars);
    var actions = '';
    if (sl.suggested) {
      actions += '<button type="button" class="fix-btn" id="btnScaleRetry">' +
        escHtml(T('err.scaleLimitEnable', { grade: sl.suggested })) + '</button>';
    }
    // v1.29.0 – ricerca su richiesta di una distanza vicina compatibile con i livelli S (solo anelli)
    var canFindDist = !!(state.lastInput && state.lastInput.rideType !== 'point');
    if (canFindDist) {
      actions += '<button type="button" class="fix-btn" id="btnScaleFindDist">' +
        escHtml(T('err.scaleFindDistance', { allowed: allowed })) + '</button>';
    }
    if (actions) html += '<div class="notice-actions">' + actions + '</div>';
    html += '<p class="scale-find-status" id="scaleFindStatus" role="status" aria-live="polite" hidden></p>';
    box.innerHTML = html;
    box.hidden = false;
    var btn = $('btnScaleRetry');
    if (btn) btn.addEventListener('click', function () { applyScaleSuggestion(sl.suggested); });
    var btnFind = $('btnScaleFindDist');
    if (btnFind) btnFind.addEventListener('click', function () { findCompatibleDistanceUI(sl); });
  }
  /* v1.29.0 – cerca una distanza vicina con un anello compatibile con i livelli S */
  async function findCompatibleDistanceUI(sl) {
    if (state.busy) return;
    var input = state.lastInput;
    if (!input || input.rideType === 'point') return;
    if (!TP.Planner || typeof TP.Planner.findCompatibleDistance !== 'function') return;
    var token = state.genToken;
    var allowedTxt = formatScalesListApp(sl.allowed || []);
    var btnFind = $('btnScaleFindDist');
    var btnEnable = $('btnScaleRetry');
    var statusEl = $('scaleFindStatus');
    if (statusEl) { statusEl.hidden = true; statusEl.textContent = ''; }
    if (btnFind) btnFind.disabled = true;
    if (btnEnable) btnEnable.disabled = true;
    setBusy(true);
    setProgress(3, T('app.prog.compatDist'));
    var altInput = Object.assign({}, input);
    if (state.lastResolved && state.lastResolved.start) {
      altInput._preResolved = {
        start: state.lastResolved.start, dest: state.lastResolved.dest || null,
        zones: state.lastResolved.zones || [], unresolved: state.lastResolved.unresolved || []
      };
    }
    var res = null;
    try {
      res = await TP.Planner.findCompatibleDistance(altInput, {
        onProgress: function (p) {
          if (token !== state.genToken) return;
          var pct = Math.min(96, 5 + Math.round((p && p.pct ? p.pct : 0) * 0.9));
          var label = (p && p.distanceKm) ? T('err.scaleFindProgress', { allowed: allowedTxt, d: fmtD(p.distanceKm, 0) }) : T('app.prog.compatDist');
          setProgress(pct, label);
        },
        isCancelled: function () { return token !== state.genToken; }
      });
    } catch (e) {
      res = { found: false, tried: [], lastError: (e && e.userMessage) || '' };
    }
    if (token !== state.genToken) return; // Home o nuova generazione nel frattempo
    setBusy(false);
    $('progressBox').hidden = true;
    if (res && res.found) {
      var box = $('errorBox');
      var fv = {
        allowed: escHtml(allowedTxt), actual: escHtml(fmtD(res.actualKm, 1)),
        L: escHtml(fmtD(input.distanceKm, 0)), d: escHtml(fmtD(res.distanceKm, 0))
      };
      var html = '<strong>' + escHtml(T('err.compDistFoundTitle')) + '</strong> ' + T('err.compDistFoundBody', fv);
      html += '<div class="notice-actions">';
      html += '<button type="button" class="fix-btn" id="btnCompDistUse">' + escHtml(T('err.compDistUse', { actual: fmtD(res.actualKm, 1) })) + '</button>';
      if (sl.suggested) html += '<button type="button" class="fix-btn" id="btnCompDistEnable">' + escHtml(T('err.scaleLimitEnable', { grade: sl.suggested })) + '</button>';
      html += '</div>';
      box.innerHTML = html;
      box.hidden = false;
      var useBtn = $('btnCompDistUse');
      if (useBtn) useBtn.addEventListener('click', function () {
        // v1.33.0 – carica direttamente l'anello già trovato (senza rigenerare)
        if (res && res.result && TP.Planner && typeof TP.Planner.finalizeQuickLoopResult === 'function') {
          loadCompatibleResult(res, input);
        } else {
          setFieldValue('distanceKm', inputDistStr(res.distanceKm));
          $('plannerForm').requestSubmit();
        }
      });
      var enBtn = $('btnCompDistEnable');
      if (enBtn) enBtn.addEventListener('click', function () { applyScaleSuggestion(sl.suggested); });
    } else {
      if (btnFind) btnFind.disabled = false;
      if (btnEnable) btnEnable.disabled = false;
      if (statusEl) {
        var triedTxt = (res && res.tried && res.tried.length) ? res.tried.map(function (d) { return fmtD(d, 0); }).join(', ') : '—';
        statusEl.textContent = T('err.scaleFindNone', { tried: triedTxt, allowed: allowedTxt });
        statusEl.hidden = false;
      }
    }
  }
  /* v1.28.0 – nessun anello senza manici nella fascia allargata: errore con azione */
  function showNoCleanLoopError(nc) {
    var box = $('errorBox');
    var vars = {
      min: escHtml(fmtD(nc.minKm || 0, 0)), max: escHtml(fmtD(nc.maxKm || 0, 0)),
      km: escHtml(fmtD(nc.retracedKm || 0, 1)), len: escHtml(fmtD(nc.km || 0, 1))
    };
    var html = '<strong>' + escHtml(T('err.noCleanTitle')) + '</strong> ';
    html += T('err.noCleanBody', vars);
    html += '<div class="notice-actions"><button type="button" class="fix-btn" id="btnNoCleanRetry">' +
      escHtml(T('err.noCleanRetry')) + '</button></div>';
    box.innerHTML = html;
    box.hidden = false;
    var btn = $('btnNoCleanRetry');
    if (btn) btn.addEventListener('click', function () {
      if ($('cleanSpurs')) $('cleanSpurs').checked = false;
      $('plannerForm').requestSubmit();
    });
  }

  function setProgress(pct, label) {
    var p = Math.max(0, Math.min(100, Math.round(pct)));
    $('progressFill').style.width = p + '%';
    $('progressPct').textContent = p + '%';
    if (label) $('progressLabel').textContent = label;
  }

  function setBusy(busy) {
    state.busy = busy;
    $('btnGenerate').disabled = busy;
    $('genSpinner').hidden = !busy;
    $('genIcon').style.display = busy ? 'none' : '';
    $('genLabel').textContent = busy ? T('form.generating') : T('form.generate');
    var inputs = document.querySelectorAll('#plannerForm input, #plannerForm select');
    for (var i = 0; i < inputs.length; i++) inputs[i].disabled = busy;
    ['btnScaleNone', 'btnScaleReset'].forEach(function (id) {
      var b = $(id);
      if (b) b.disabled = busy;
    });
    if (busy) $('progressBox').hidden = false;
    // Logo con pedalata animata + messaggio nello stato vuoto
    document.body.classList.toggle('is-generating', busy);
    var et = $('emptyTitle'), ex = $('emptyText');
    if (et) et.textContent = busy ? T('app.busyTitle') : state.emptyTitleIdle;
    if (ex) ex.innerHTML = busy ? escHtml(T('app.busyText')) : state.emptyTextIdle;
    syncItineraryButtons();
  }

  function setFieldValue(id, value) {
    var el = $(id);
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  var DIFF_ORDER = ['facile', 'medio', 'impegnativo', 'molto_impegnativo'];
  function bandIndex(key) { var i = DIFF_ORDER.indexOf(key); return i < 0 ? 1 : i; }

  /* ---------- Bici personalizzata (v1.5.0) ---------- */
  function customBikeSelected() { return $('bikeType').value === 'custom'; }

  function customFieldsValues() {
    var rawName = $('customBikeName') ? $('customBikeName').value : '';
    var rawPct = $('customBikePct') ? $('customBikePct').value.trim().replace(',', '.') : '';
    var pctNum = Number(rawPct);
    var validPct = rawPct !== '' && isFinite(pctNum) && pctNum >= 0 && pctNum <= 100;
    return {
      rawName: rawName,
      name: CFG._sanitizeBikeName(rawName),
      rawPct: rawPct,
      validPct: validPct,
      unpavedPct: validPct ? Math.round(pctNum) : 30
    };
  }

  function customOptionLabel() {
    var v = customFieldsValues();
    var hasName = String(v.rawName || '').trim().length > 0 || !!state.customBikeSaved;
    if (!hasName) return T('form.bike.custom');
    var prof = CFG.buildCustomProfile({ name: v.name, unpavedPct: v.unpavedPct });
    return T('app.custom.option', { name: v.name, range: prof.unpavedText });
  }

  function syncCustomBike() {
    var v = customFieldsValues();
    var prof = CFG.buildCustomProfile({ name: v.name, unpavedPct: v.unpavedPct });
    CFG.profiles.custom = prof;
    var sel = $('bikeType');
    var opt = sel ? sel.querySelector('option[value="custom"]') : null;
    if (opt) opt.textContent = customOptionLabel();
    var hint = $('customBikeHint');
    if (hint) {
      var txt = prof.unpavedPct === 0 ? T('app.custom.soloAsphalt') : T('app.custom.idealBand', { range: prof.unpavedText });
      hint.textContent = T('app.custom.hint', { range: txt, routing: prof.routingLabel });
    }
    state.customBike = { name: v.rawName, unpavedPct: v.unpavedPct };
    return prof;
  }

  function updateCustomBikeUI() {
    var box = $('customBikeFields');
    if (box) box.hidden = !customBikeSelected();
  }

  function setCustomStatus(msg, cls) {
    var el = $('customBikeStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.classList.remove('ok', 'err');
    if (cls) el.classList.add(cls);
  }

  function customSavePayload() {
    var cv = customFieldsValues();
    if (!cv.validPct) {
      setCustomStatus(T('app.custom.rangeInvalid'), 'err');
      $('customBikePct').focus();
      return null;
    }
    return { name: cv.name, unpavedPct: cv.unpavedPct };
  }

  async function saveCustomBike() {
    if (state.busy) return;
    var data = customSavePayload();
    if (!data) return;
    var content = CFG.buildSavedBikeScript(data);
    function markSaved() {
      $('customBikeName').value = data.name;
      state.customBikeSaved = { name: data.name, unpavedPct: data.unpavedPct };
      syncCustomBike();
    }
    if (typeof window.showSaveFilePicker === 'function') {
      try {
        setCustomStatus(T('app.custom.opening'), '');
        var handle = await window.showSaveFilePicker({
          suggestedName: 'bici_personalizzata.js',
          types: [{ description: 'Trackable Path custom bike', accept: { 'text/javascript': ['.js'] } }]
        });
        var writable = await handle.createWritable();
        await writable.write(content);
        await writable.close();
        markSaved();
        setCustomStatus(T('app.custom.savedIn', { file: handle.name || 'bici_personalizzata.js' }), 'ok');
        return;
      } catch (e) {
        if (e && (e.name === 'AbortError' || e.code === 20)) {
          setCustomStatus(T('app.custom.cancelled'), '');
          return;
        }
        // altrimenti prova con il download
      }
    }
    try {
      downloadText('bici_personalizzata.js', content, 'text/javascript');
      markSaved();
      setCustomStatus(T('app.custom.downloaded'), 'ok');
    } catch (e2) {
      setCustomStatus(T('app.custom.saveFailed'), 'err');
    }
  }

  /* ---------- v1.25.0 – Caselle progressive difficoltà S ammesse ---------- */
  function scaleInputs() {
    return Array.prototype.slice.call(document.querySelectorAll('#scaleChips input[name="techScale"]'));
  }
  function getSelectedScales() {
    var on = scaleInputs().filter(function (el) { return el.checked; }).map(function (el) { return el.value; });
    return CFG.ALL_SCALES.filter(function (g) { return on.indexOf(g) >= 0; });
  }
  function scalesEqual(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  function defaultScalesForCurrentBike() {
    if ($('bikeType').value === 'custom') return CFG._customAllowedScales(customFieldsValues().unpavedPct);
    return CFG.allowedScalesFor($('bikeType').value);
  }
  function formatScalesListApp(list) {
    if (!list || !list.length) return T('perr.scaleNone');
    var contiguous = true;
    for (var i = 0; i < list.length; i++) if (list[i] !== 'S' + i) { contiguous = false; break; }
    if (contiguous) return list.length === 1 ? list[0] : (list[0] + '–' + list[list.length - 1]);
    return list.join(', ');
  }
  function refreshScaleUI() {
    var selected = getSelectedScales();
    scaleInputs().forEach(function (el) {
      var chip = el.closest ? el.closest('.scale-chip') : el.parentNode;
      if (chip && chip.classList) chip.classList.toggle('checked', el.checked);
    });
    var noneChip = $('btnScaleNone');
    if (noneChip) {
      noneChip.classList.toggle('checked', selected.length === 0);
      noneChip.setAttribute('aria-pressed', selected.length === 0 ? 'true' : 'false');
    }
    var hint = $('scaleHint');
    if (hint) {
      var summary = selected.length ? T('form.scale.summaryAllowed', { levels: formatScalesListApp(selected) }) : T('form.scale.summaryNone');
      hint.textContent = summary + ' · ' + T('form.scale.note');
    }
    var reset = $('btnScaleReset');
    if (reset) reset.hidden = scalesEqual(selected, defaultScalesForCurrentBike());
  }
  function setScaleFlags(allowed) {
    var set = Array.isArray(allowed) ? allowed : [];
    scaleInputs().forEach(function (el) { el.checked = set.indexOf(el.value) >= 0; });
    refreshScaleUI();
  }
  function resetScaleFlagsToBike() { setScaleFlags(defaultScalesForCurrentBike()); }
  function applyScaleSuggestion(grade) {
    var idx = CFG.ALL_SCALES.indexOf(grade);
    if (idx < 0) return;
    setScaleFlags(CFG.ALL_SCALES.slice(0, idx + 1));
    clearError();
    if (!state.busy) $('plannerForm').requestSubmit();
  }

  /* ---------- Menu tipo di bici: generato dalla configurazione ---------- */
  function populateBikeTypes() {
    var sel = $('bikeType');
    var order = CFG.profileOrder || Object.keys(CFG.profiles);
    var current = sel.value;
    sel.innerHTML = '';
    order.forEach(function (key) {
      var p = CFG.profiles[key];
      if (!p) return;
      var opt = document.createElement('option');
      opt.value = key;
      opt.textContent = p.menuLabel || (p.label + T('bike.menuSuffix') + p.unpavedText);
      if (key === current) opt.selected = true;
      sel.appendChild(opt);
    });
    var optC = document.createElement('option');
    optC.value = 'custom';
    optC.textContent = customOptionLabel();
    if (current === 'custom') optC.selected = true;
    sel.appendChild(optC);
    if (sel.value !== 'custom' && !CFG.profiles[sel.value]) sel.value = CFG.profiles.gravel ? 'gravel' : order[0];
  }

  /* ---------- Tipo di giro: Anello / Solo andata ---------- */
  function isPointMode() { return $('rideType').value === 'point'; }

  function updateRideTypeUI() {
    var point = isPointMode();
    $('destField').hidden = !point;
    $('refLabelText').textContent = point ? T('form.ref.labelPoint') : T('form.ref.label');
    $('refText').placeholder = point ? T('form.ref.placeholderPoint') : T('form.ref.placeholder');
    $('destText').required = point;
    if ($('cleanSpursField')) $('cleanSpursField').hidden = point;
  }

  /* v1.17.1 – separa il testo delle zone con la stessa regola del resolver
     («e»/«and» tra spazi, virgola o punto e virgola). */
  function zoneTextParts(text) {
    return String(text || '').split(/\s+(?:e|and)\s+|\s*,\s*|\s*;\s*/i)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
  }

  /* ---------- Form ---------- */
  function readForm() {
    var rideType = isPointMode() ? 'point' : 'loop';
    var refText = $('refText').value.trim();
    var destText = $('destText').value.trim();
    var zoneText = $('zoneText').value.trim();
    var bikeType = $('bikeType').value;
    var distanceRaw = $('distanceKm').value.trim().replace(',', '.');
    var distanceVal = Number(distanceRaw);
    var lim = TP.Units.limits();
    var difficulty = $('difficulty').value;
    function dispLimit(v) { return G.fmtNum(v, lim.decimals) + ' ' + distUnit(); }
    if (refText.length < 2) {
      showError(T(rideType === 'point' ? 'app.err.needRefPoint' : 'app.err.needRef'));
      $('refText').focus();
      return null;
    }
    if (rideType === 'point') {
      if (destText.length < 2) {
        showError(T('app.err.needDest'));
        $('destText').focus();
        return null;
      }
      if (norm(destText) === norm(refText)) {
        showError(T('app.err.sameRefDest'));
        $('destText').focus();
        return null;
      }
    }
    if (!isFinite(distanceVal) || distanceRaw === '') {
      showError(T('app.err.needDistance'));
      $('distanceKm').focus();
      return null;
    }
    if (distanceVal < lim.min - 1e-9 || distanceVal > lim.max + 1e-9) {
      showError(T('app.err.distanceRange', { min: dispLimit(lim.min), max: dispLimit(lim.max) }));
      $('distanceKm').focus();
      return null;
    }
    var distanceKm = TP.Units.toKmFromInput(distanceRaw);
    if (bikeType === 'custom') {
      var cv = customFieldsValues();
      if (!cv.validPct) {
        showError(T('app.err.needCustomPct'));
        $('customBikePct').focus();
        return null;
      }
      CFG.profiles.custom = CFG.buildCustomProfile({ name: cv.name, unpavedPct: cv.unpavedPct });
    }
    if (!CFG.profiles[bikeType]) { showError(T('app.err.invalidBike')); return null; }
    if (!CFG.difficulty[difficulty]) { showError(T('app.err.invalidDiff')); return null; }
    return {
      refText: refText,
      destText: rideType === 'point' ? destText : '',
      zoneText: zoneText,
      bikeType: bikeType,
      distanceKm: Math.round(distanceKm * 10) / 10,
      difficulty: difficulty,
      rideType: rideType,
      techScaleAllowed: getSelectedScales(),
      cleanSpurs: $('cleanSpurs') ? !!$('cleanSpurs').checked : true,
      refPick: state.refPick,
      destPick: rideType === 'point' ? state.destPick : null,
      zonePick: (state.zonePick && zoneTextParts(zoneText).length <= 1) ? state.zonePick : null
    };
  }

  /* ============================================================
     Compatibilità: avvisi live nel form + pre-flight
     ============================================================ */

  function zoneFromPick(zp) {
    return {
      name: zp.name || zp.label, lat: Number(zp.lat), lon: Number(zp.lon),
      bbox: zp.bbox || TP.Providers._bboxFromCenter(Number(zp.lat), Number(zp.lon), CFG.zoneRadiiKm.fallback),
      source: zp.source || 'suggerimento'
    };
  }

  /* Risoluzione luoghi/zone per il pre-flight (riusa i pick e i fallback locali) */
  async function resolveForPreflight(input) {
    var start = await TP.Providers.Photon.resolveReference(input.refText, input.refPick);
    var dest = null;
    if (input.rideType === 'point') {
      dest = await TP.Providers.Photon.resolveReference(input.destText, input.destPick);
      if (dest && !dest.approximate && !start.approximate && G.distanceM(start, dest) < 120) {
        var eSame = new Error('Partenza e arrivo coincidono');
        eSame.userMessage = T('app.err.sameRefDest');
        throw eSame;
      }
    }
    var zones = [], unresolved = [];
    if (input.zonePick && isFinite(input.zonePick.lat) && isFinite(input.zonePick.lon) && zoneTextParts(input.zoneText).length <= 1) {
      zones = [zoneFromPick(input.zonePick)];
    } else if (input.zoneText && input.zoneText.trim().length >= 2) {
      try {
        var zr = await TP.Providers.Photon.resolveZonesDetailed(input.zoneText);
        zones = zr.zones || [];
        unresolved = zr.unresolved || [];
      } catch (e) { zones = []; unresolved = [input.zoneText.trim()]; }
    }
    return { start: start, dest: dest, zones: zones, unresolved: unresolved };
  }

  /* Risoluzione "silenziosa" per gli avvisi live (senza rete quando possibile) */
  function liveRef() {
    if (state.refPick) return { name: state.refPick.name || state.refPick.label, lat: Number(state.refPick.lat), lon: Number(state.refPick.lon) };
    var txt = $('refText').value.trim();
    var lr = state.lastResolved;
    if (lr.start && norm(txt) === norm(lr.refText)) return lr.start;
    var fb = CFG.fallbackPlaces[norm(txt)];
    if (fb && typeof fb.lat === 'number' && !fb.bbox) return { name: fb.name, lat: fb.lat, lon: fb.lon };
    return null;
  }
  function liveDest() {
    if (!isPointMode()) return null;
    if (state.destPick) return { name: state.destPick.name || state.destPick.label, lat: Number(state.destPick.lat), lon: Number(state.destPick.lon) };
    var txt = $('destText').value.trim();
    var lr = state.lastResolved;
    if (lr.dest && norm(txt) === norm(lr.destText)) return lr.dest;
    var fb = CFG.fallbackPlaces[norm(txt)];
    if (fb && typeof fb.lat === 'number' && !fb.bbox) return { name: fb.name, lat: fb.lat, lon: fb.lon };
    return null;
  }
  function liveZones() {
    var txt = $('zoneText').value.trim();
    if (state.zonePick && zoneTextParts(txt).length <= 1) return { zones: [zoneFromPick(state.zonePick)], unresolved: [] };
    if (txt.length < 2) return { zones: [], unresolved: [] };
    var lr = state.lastResolved;
    if (lr.zones && lr.zones.length && norm(txt) === norm(lr.zoneText)) return { zones: lr.zones, unresolved: lr.unresolved || [] };
    // tentativo locale con i fallback noti
    var parts = zoneTextParts(txt);
    var zones = [], unresolved = [];
    parts.forEach(function (p) {
      var fb = CFG.fallbackPlaces[norm(p)];
      if (fb && fb.bbox) zones.push({ name: fb.name, lat: fb.lat, lon: fb.lon, bbox: fb.bbox.slice(), source: 'locale' });
      else unresolved.push(p);
    });
    return { zones: zones, unresolved: unresolved };
  }

  /* v1.42.0 – ancora di prossimità per i suggerimenti (solo luoghi già scelti/risolti) */
  function suggestionAnchor(field) {
    function valid(p) {
      return !!(p && p.lat !== null && p.lat !== undefined && p.lon !== null && p.lon !== undefined &&
        isFinite(Number(p.lat)) && isFinite(Number(p.lon)));
    }
    function point(p) { return { lat: Number(p.lat), lon: Number(p.lon), label: p.label || p.name || '' }; }
    if (field === 'dest') {
      var s = liveRef();
      return valid(s) ? point(s) : null;
    }
    if (field === 'ref') {
      var z = liveZones();
      if (z && z.zones && z.zones.length === 1 && (!z.unresolved || !z.unresolved.length) && valid(z.zones[0])) return point(z.zones[0]);
      return null;
    }
    if (field === 'zone') {
      var s2 = liveRef();
      if (valid(s2)) return point(s2);
      if (isPointMode()) {
        var d = liveDest();
        if (valid(d)) return point(d);
      }
      return null;
    }
    return null;
  }

  function liveInputs() {
    var start = liveRef();
    if (!start) return null;
    var rideType = isPointMode() ? 'point' : 'loop';
    var dest = liveDest();
    if (rideType === 'point' && !dest) return null;
    var dispL = Number($('distanceKm').value.replace(',', '.'));
    if (!isFinite(dispL) || dispL <= 0) return null;
    var L = TP.Units.toKmFromInput($('distanceKm').value);
    var z = liveZones();
    var difficulty = $('difficulty').value;
    var band = CFG.difficulty[difficulty];
    return { rideType: rideType, distanceKm: L, difficulty: difficulty, band: band, start: start, dest: dest, zones: z.zones, unresolvedZones: z.unresolved };
  }

  function probeKeyFor(fi) {
    return [fi.rideType, fi.distanceKm, fi.difficulty, Number(fi.start.lat).toFixed(3), Number(fi.start.lon).toFixed(3),
      fi.dest ? Number(fi.dest.lat).toFixed(3) + ',' + Number(fi.dest.lon).toFixed(3) : '',
      (fi.zones || []).map(function (z) { return z.name + '@' + Number(z.lat).toFixed(2) + ',' + Number(z.lon).toFixed(2); }).join('|')].join('~');
  }

  function renderCompatAlerts(alerts) {
    var box = $('compatBox');
    state.live.alerts = alerts || [];
    if (!alerts || !alerts.length) {
      box.innerHTML = '';
      box.hidden = true;
      return;
    }
    var html = '';
    alerts.forEach(function (a, idx) {
      html += '<div class="compat-alert ' + a.severity + '" data-alert="' + idx + '">' +
        '<div class="compat-head"><span class="compat-icon" aria-hidden="true">!</span><div><span class="compat-title">' + escHtml(a.title) + '.</span> ' + escHtml(a.message) + '</div></div>';
      if (a.fixes && a.fixes.length) {
        html += '<div class="compat-fixes">';
        a.fixes.forEach(function (f, fi) {
          html += '<button type="button" class="fix-btn" data-alert="' + idx + '" data-fix="' + fi + '">' + escHtml(f.label) + '</button>';
        });
        html += '</div>';
      }
      html += '</div>';
    });
    box.innerHTML = html;
    box.hidden = false;
    var btns = box.querySelectorAll('.fix-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        var ai = Number(this.getAttribute('data-alert')), fi = Number(this.getAttribute('data-fix'));
        var a = state.live.alerts[ai];
        if (a && a.fixes && a.fixes[fi]) applyFix(a.fixes[fi].action);
      });
    }
  }

  function removeZonesFromText(names) {
    var rm = (names || []).map(norm);
    var parts = zoneTextParts($('zoneText').value);
    var kept = parts.filter(function (p) { return rm.indexOf(norm(p)) < 0; });
    state.zonePick = null;
    setFieldValue('zoneText', kept.join(' ' + (TP.I18N && TP.I18N.getLang() === 'en' ? 'and' : 'e') + ' '));
  }

  function applyFix(action) {
    if (!action) return;
    if (action.type === 'setDistance') {
      var lim = TP.Units.limits();
      setFieldValue('distanceKm', inputDistStr(action.value));
    }
    else if (action.type === 'setDifficulty') setFieldValue('difficulty', action.value);
    else if (action.type === 'removeZone') {
      if (action.names && action.names.length) removeZonesFromText(action.names);
      else { state.zonePick = null; setFieldValue('zoneText', ''); }
    }
    clearError();
    scheduleLiveCheck(true);
  }

  function combineLiveAlerts(fi, geomAlerts) {
    var all = geomAlerts.slice();
    var pk = probeKeyFor(fi);
    if (state.live.probe && state.live.probe.key === pk && state.live.probe.alerts) {
      all = all.concat(state.live.probe.alerts);
    }
    return all;
  }

  function runLiveGeometry() {
    if (state.busy) return;
    var fi = liveInputs();
    if (!fi) { renderCompatAlerts([]); return; }
    // Se c'è una zona scritta ma non ancora risolta, i controlli zona verranno fatti al pre-flight
    var geom = TP.Feasibility.checkGeometry(fi);
    renderCompatAlerts(combineLiveAlerts(fi, geom));
  }

  async function runLiveProbe() {
    if (state.busy) return;
    var fi = liveInputs();
    if (!fi) { state.live.probe = null; return; }
    var key = probeKeyFor(fi);
    if (state.live.probe && state.live.probe.key === key) return;
    if (!fi.band || !(fi.band.min > 0)) { state.live.probe = { key: key, alerts: [] }; runLiveGeometry(); return; }
    if (TP.Feasibility.checkGeometry(fi).some(function (a) { return a.severity === 'error'; })) return; // niente sondaggio se già incompatibile
    var token = ++state.live.token;
    var terrain = await TP.Feasibility.probeTerrain(fi);
    if (token !== state.live.token || state.busy) return;
    var alerts = TP.Feasibility.checkTerrain(fi, terrain);
    state.live.probe = { key: key, alerts: alerts };
    var fi2 = liveInputs();
    if (fi2 && probeKeyFor(fi2) === key) renderCompatAlerts(combineLiveAlerts(fi2, TP.Feasibility.checkGeometry(fi2)));
  }

  function scheduleLiveCheck(withProbe) {
    if (state.busy) return;
    clearTimeout(state.live.timer);
    clearTimeout(state.live.probeTimer);
    state.live.timer = setTimeout(runLiveGeometry, 200);
    if (withProbe) state.live.probeTimer = setTimeout(runLiveProbe, 650);
  }

  /* Risoluzione silenziosa su blur per aggiornare gli avvisi live con dati certi */
  function quietResolveOnBlur(id) {
    if (state.busy) return;
    var v = $(id).value.trim();
    if (v.length < 2) return;
    setTimeout(async function () {
      if (state.busy || $(id).value.trim() !== v) return;
      try {
        if (id === 'refText') {
          if (state.refPick || liveRef()) return; // già risolto
          var r = await TP.Providers.Photon.resolveReference(v, null);
          if ($('refText').value.trim() !== v) return;
          state.lastResolved.refText = v; state.lastResolved.start = r;
        } else if (id === 'destText') {
          if (!isPointMode() || state.destPick || liveDest()) return;
          var d = await TP.Providers.Photon.resolveReference(v, null);
          if ($('destText').value.trim() !== v) return;
          state.lastResolved.destText = v; state.lastResolved.dest = d;
        } else if (id === 'zoneText') {
          var lr = state.lastResolved;
          if (state.zonePick || (lr.zones && lr.zones.length && norm(lr.zoneText) === norm(v)) || liveZones().unresolved.length === 0) return;
          var zr = await TP.Providers.Photon.resolveZonesDetailed(v);
          if ($('zoneText').value.trim() !== v) return;
          state.lastResolved.zoneText = v; state.lastResolved.zones = zr.zones || []; state.lastResolved.unresolved = zr.unresolved || [];
        }
        scheduleLiveCheck(true);
      } catch (e) { /* ignora: si risolverà al pre-flight */ }
    }, 120);
  }

  /* ============================================================
     Download
     ============================================================ */
  function downloadBlob(filename, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 2000);
  }
  function downloadText(filename, text, mime) {
    downloadBlob(filename, new Blob([text], { type: mime + ';charset=utf-8' }));
  }
  function dataUrlToBlob(dataUrl) {
    var parts = dataUrl.split(',');
    var bin = atob(parts[1]);
    var len = bin.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: 'image/png' });
  }

  /* ============================================================
     v1.40.0 - File locale dell'itinerario (salva / apri snapshot)
     ============================================================ */
  function formatImportedDate(iso) {
    var d = new Date(iso);
    if (!isFinite(d.getTime())) return String(iso || '').slice(0, 16);
    var lang = TP.I18N && TP.I18N.getLang ? TP.I18N.getLang() : 'en';
    try {
      return d.toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB', {
        year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit'
      });
    } catch (e) {
      return iso.slice(0, 16).replace('T', ' ');
    }
  }

  function setItineraryFeedback(text, isError) {
    var nodes = document.querySelectorAll('[data-itinerary-feedback]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = text || '';
      nodes[i].classList.toggle('error', !!isError);
    }
  }

  function syncItineraryButtons() {
    var has = !!(state.result && state.result.route);
    var busy = !!state.busy;
    var exp = document.querySelectorAll('[data-itinerary-action="export"]');
    for (var i = 0; i < exp.length; i++) exp[i].disabled = busy || !has || !!state.itineraryExportBusy;
    var imp = document.querySelectorAll('[data-itinerary-action="import"]');
    for (var j = 0; j < imp.length; j++) imp[j].disabled = busy;
  }

  function currentItineraryMapSnapshot() {
    var f = state.files || {};
    var relief = (f.mapDataUrls && f.mapDataUrls.relief) || f.mapDataUrl || '';
    var meta = (f.pngMeta && f.pngMeta.relief) || {};
    return {
      dataUrl: relief,
      width: f.pngWidth || 1400,
      height: f.pngHeight || 1000,
      attribution: meta.attribution || f.attribution || '',
      tileSource: meta.tileSource || ''
    };
  }

  function buildItineraryExportSnapshot() {
    var result = state.result;
    if (!result || !result.route) {
      var noRes = new Error('missing');
      noRes.code = 'missing';
      throw noRes;
    }
    return TP.ItineraryFile.buildSnapshot(result, {
      map: currentItineraryMapSnapshot(),
      form: {
        customBikeName: $('customBikeName') ? $('customBikeName').value : '',
        customBikePct: $('customBikePct') ? $('customBikePct').value : ''
      }
    });
  }

  function serializeCurrentItinerary() {
    return JSON.stringify(buildItineraryExportSnapshot());
  }

  /* v1.40.1 - Salva itinerario: apre sempre la finestra di salvataggio del
     sistema per scegliere cartella e nome (File System Access API); se
     l'utente annulla non scarica nulla. Solo se il browser non supporta
     l'API si torna al download classico. */
  async function exportItinerary() {
    if (state.busy || state.itineraryExportBusy) return;
    var result = state.result;
    if (!result || !result.route) return;
    clearError();
    var text, name;
    try {
      text = serializeCurrentItinerary();
      name = TP.GPX.fileBaseName(result, 'tproute.json');
    } catch (eSnap) {
      var msgSnap = T('itinerary.err.export');
      showError(msgSnap);
      setItineraryFeedback(msgSnap, true);
      return;
    }
    state.itineraryExportBusy = true;
    syncItineraryButtons();
    try {
      if (typeof window.showSaveFilePicker === 'function') {
        var handle;
        try {
          handle = await window.showSaveFilePicker({
            suggestedName: name,
            types: [{ description: T('itinerary.fileType'), accept: { 'application/json': ['.json'] } }]
          });
        } catch (ePick) {
          if (ePick && (ePick.name === 'AbortError' || ePick.code === 20)) {
            setItineraryFeedback(T('itinerary.cancelled'), false);
            return;
          }
          var msgPick = T('itinerary.err.export');
          showError(msgPick);
          setItineraryFeedback(msgPick, true);
          return;
        }
        try {
          var writable = await handle.createWritable();
          await writable.write(text);
          await writable.close();
          setItineraryFeedback(T('itinerary.exported', { file: handle.name || name }), false);
        } catch (eWrite) {
          var msgWrite = T('itinerary.err.export');
          showError(msgWrite);
          setItineraryFeedback(msgWrite, true);
        }
        return;
      }
      downloadText(name, text, 'application/json');
      setItineraryFeedback(T('itinerary.exported', { file: name }), false);
    } finally {
      state.itineraryExportBusy = false;
      syncItineraryButtons();
    }
  }

  function readFileText(file) {
    return new Promise(function (resolve, reject) {
      function rejectRead() {
        var err = new Error('read');
        err.code = 'read';
        reject(err);
      }
      try {
        if (file && typeof file.text === 'function') {
          file.text().then(resolve, rejectRead);
          return;
        }
        var fr = new FileReader();
        fr.onload = function () { resolve(String(fr.result || '')); };
        fr.onerror = rejectRead;
        fr.readAsText(file);
      } catch (e) { rejectRead(); }
    });
  }

  /* Riporta il form ai dati dell'itinerario importato senza eventi input
     (nessuna verifica live, nessuna chiamata di rete). */
  function populateFormFromImported(result) {
    if (!result || !result.input) return;
    clearTimeout(state.live.timer);
    clearTimeout(state.live.probeTimer);
    state.live.timer = null;
    state.live.probeTimer = null;
    state.live.probe = null;
    state.live.alerts = [];
    var input = result.input;
    if ($('rideType')) $('rideType').value = input.rideType === 'point' ? 'point' : 'loop';
    updateRideTypeUI();
    if ($('refText')) $('refText').value = input.refText || (result.ref && result.ref.name) || '';
    if ($('destText')) $('destText').value = input.destText || (result.dest && result.dest.name) || '';
    if ($('zoneText')) $('zoneText').value = input.zoneText || '';
    var bike = $('bikeType');
    if (bike) {
      var key = input.bikeType;
      if (key !== 'custom' && !CFG.profiles[key]) key = result.profile && result.profile.custom ? 'custom' : (CFG.profiles.gravel ? 'gravel' : bike.options[0].value);
      if (key === 'custom') bike.value = 'custom';
      else bike.value = key;
    }
    var isCustom = bike && bike.value === 'custom';
    if (isCustom) {
      var form = result._importedForm || {};
      var cname = form.customBikeName || (result.profile && result.profile.label) || '';
      var cpct = form.customBikePct || (result.profile && isFinite(result.profile.unpavedPct) ? String(result.profile.unpavedPct) : '30');
      if ($('customBikeName')) $('customBikeName').value = cname;
      if ($('customBikePct')) $('customBikePct').value = cpct;
    }
    syncCustomBike();
    updateCustomBikeUI();
    var diff = $('difficulty');
    if (diff) {
      var dk = (input.difficulty && CFG.difficulty[input.difficulty]) ? input.difficulty
        : (CFG.difficulty[result.route && result.route.difficultyKey] ? result.route.difficultyKey : 'medio');
      diff.value = dk;
    }
    if ($('distanceKm')) $('distanceKm').value = inputDistStr(input.distanceKm);
    if ($('cleanSpurs')) $('cleanSpurs').checked = input.cleanSpurs !== false;
    var allowed = Array.isArray(input.techScaleAllowed) ? input.techScaleAllowed
      : ((result.route && result.route.scaleLimit && Array.isArray(result.route.scaleLimit.allowed)) ? result.route.scaleLimit.allowed : null);
    if (allowed) setScaleFlags(allowed); else resetScaleFlagsToBike();
    updateFormHints();
    updateRideTypeUI();
    state.refPick = null;
    state.destPick = null;
    state.zonePick = null;
    state.lastInput = result.input;
    state.lastResolved = {
      refText: input.refText, destText: input.destText, zoneText: input.zoneText,
      start: result.ref, dest: result.dest || null, zones: result.zones || [], unresolved: []
    };
    renderCompatAlerts([]);
    clearError();
  }

  async function importItineraryFile(file) {
    if (!file || state.busy) return false;
    clearError();
    setItineraryFeedback(T('itinerary.importing'), false);
    var token = ++state.genToken;
    function isCurrent() { return token === state.genToken; }
    setBusy(true);
    setProgress(10, T('app.prog.import'));
    try {
      await new Promise(function (r) { setTimeout(r, 20); });
      if (!isCurrent()) return false;
      if (typeof file.size === 'number' && file.size > TP.ItineraryFile.MAX_FILE_BYTES) {
        var big = new Error('tooBig'); big.code = 'tooBig'; throw big;
      }
      var text = await readFileText(file);
      if (!isCurrent()) return false;
      var loaded = TP.ItineraryFile.load(text);
      if (!loaded || !loaded.result || !loaded.map) {
        var bad = new Error('invalid'); bad.code = 'invalid'; throw bad;
      }
      if (!loaded.result._importedSnapshot) loaded.result._importedSnapshot = {};
      loaded.result._importedSnapshot.fileName = file.name || '';
      populateFormFromImported(loaded.result);
      clearNotices();
      await presentResult(loaded.result, isCurrent, { savedMap: loaded.map });
      if (!isCurrent()) return false;
      setItineraryFeedback(T('itinerary.imported', { file: file.name || 'file' }), false);
      return true;
    } catch (e) {
      if (!isCurrent()) return false;
      var code = (e && e.code) ? e.code : 'invalid';
      var key = 'itinerary.err.' + code;
      var msg = (TP.I18N && TP.I18N.has && TP.I18N.has(key)) ? T(key) : T('itinerary.err.invalid');
      showError(msg);
      setItineraryFeedback(msg, true);
      return false;
    } finally {
      if (isCurrent() && state.busy) {
        setBusy(false);
        $('progressBox').hidden = true;
      }
    }
  }

  function wireItineraryUI() {
    document.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-itinerary-action]') : null;
      if (!btn || btn.disabled) return;
      var action = btn.getAttribute('data-itinerary-action');
      if (action === 'export') {
        ev.preventDefault();
        exportItinerary();
      } else if (action === 'import') {
        ev.preventDefault();
        if (state.busy) return;
        var input = $('itineraryFileInput');
        if (!input) return;
        input.value = '';
        input.click();
      }
    });
    var input = $('itineraryFileInput');
    if (input) {
      input.addEventListener('change', function () {
        var f = input.files && input.files[0];
        input.value = '';
        if (f) importItineraryFile(f);
      });
    }
    syncItineraryButtons();
  }
  /* v1.24.0 – il PNG segue la mappa di base attiva (Rilievo, Satellite, Ibrida):
     Rilievo usa l'immagine già pronta; Satellite/Ibrida vengono disegnati al
     primo clic con TP.MapImage.render(result, { mode }) e messi in cache. */
  function currentPngMode() {
    try {
      if (TP.MapView && typeof TP.MapView.getMap === 'function' && TP.MapView.getMap() && typeof TP.MapView.getBaseMode === 'function') {
        var m = TP.MapView.getBaseMode();
        if (m === 'relief' || m === 'satellite' || m === 'hybrid') return m;
      }
    } catch (e) { /* ignora */ }
    return 'relief';
  }
  function pngModeLabel(mode) {
    return T(mode === 'satellite' ? 'mapv.layerSatellite' : (mode === 'hybrid' ? 'mapv.layerHybrid' : 'mapv.layerRelief'));
  }
  function setPngFeedback(text, isError) {
    var fb = $('pngFeedback');
    if (!fb) return;
    fb.textContent = text || '';
    if (isError) fb.classList.add('error'); else fb.classList.remove('error');
  }
  function resetPngButton() {
    var btn = $('btnPng');
    if (!btn) return;
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
    btn.textContent = T('rep.dl.png');
  }
  async function downloadCurrentPng() {
    if (state.pngBusy) return;
    var f = state.files, result = state.result, btn = $('btnPng');
    if (!f || !result || !btn) return;
    var mode = currentPngMode();
    var cache = f.mapDataUrls || (f.mapDataUrls = { relief: f.mapDataUrl });
    var names = f.pngNames || (f.pngNames = { relief: f.pngName });
    if (cache[mode]) {
      setPngFeedback('');
      downloadBlob(names[mode] || f.pngName, dataUrlToBlob(cache[mode]));
      return;
    }
    var label = pngModeLabel(mode);
    var token = ++state.pngToken;
    var preparing = T('app.png.preparing', { mode: label });
    state.pngBusy = true;
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    btn.textContent = preparing;
    setPngFeedback(preparing, false);
    try {
      var img = await TP.MapImage.render(result, { mode: mode });
      if (token !== state.pngToken || state.files !== f) return;
      var eff = (img.effectiveMode === 'satellite' || img.effectiveMode === 'hybrid') ? img.effectiveMode : mode;
      cache[mode] = img.dataUrl;
      if (eff !== mode) cache[eff] = img.dataUrl; // es. etichette non disponibili in Ibrida → PNG Satellite
      f.pngMeta = f.pngMeta || {};
      f.pngMeta[mode] = { effectiveMode: eff, attribution: img.attribution, tileSource: img.tileSource, labelSource: img.labelSource || null };
      setPngFeedback('');
      downloadBlob(names[eff] || names[mode] || f.pngName, dataUrlToBlob(img.dataUrl));
    } catch (e) {
      if (token !== state.pngToken || state.files !== f) return;
      var msg = (e && e.message) ? e.message : T('app.png.error', { mode: label });
      setPngFeedback(msg, true);
    } finally {
      if (token === state.pngToken && state.files === f) {
        state.pngBusy = false;
        resetPngButton();
      }
    }
  }
  function wireDownloads() {
    var f = state.files;
    if (!f) return;
    $('btnGpx').addEventListener('click', function () { downloadText(f.gpxName, f.gpx, 'application/gpx+xml'); });
    $('btnKml').addEventListener('click', function () { downloadText(f.kmlName, f.kml, 'application/vnd.google-earth.kml+xml'); });
    $('btnKmlFull').addEventListener('click', function () { downloadText(f.kmlFullName, f.kmlFull, 'application/vnd.google-earth.kml+xml'); });
    if ($('btnTcx')) $('btnTcx').addEventListener('click', function () { downloadText(f.tcxName, f.tcx, 'application/vnd.garmin.tcx+xml'); });
    $('btnPng').addEventListener('click', function () { downloadCurrentPng(); });
  }

  /* ============================================================
     Avvisi dopo il risultato (con azioni)
     ============================================================ */
  function clearNotices() {
    var box = $('noticeBox');
    box.innerHTML = '';
    box.hidden = true;
  }

  function triggerRegenerationWith(field, value, pick) {
    if (field === 'start') { $('refText').value = value; state.refPick = pick || null; }
    else if (field === 'dest') { $('destText').value = value; state.destPick = pick || null; }
    else if (field === 'zone') { $('zoneText').value = value; state.zonePick = pick || null; }
    var key = field === 'start' ? 'ref' : (field === 'dest' ? 'dest' : 'zone');
    if (state.acHandles[key]) state.acHandles[key].close();
    clearError();
    if (!state.busy) $('plannerForm').requestSubmit();
  }

  function dismissNotice(el, box) {
    el.remove();
    if (!box.children.length) box.hidden = true;
  }

  function makeNoticeBase(type, title, bodyHtml) {
    var el = document.createElement('div');
    el.className = 'notice' + (type === 'warn' ? ' warn' : '');
    el.innerHTML = '<div class="notice-main"><span class="notice-icon" aria-hidden="true">i</span><div class="notice-text"><strong>' + escHtml(title) + '</strong> ' + bodyHtml + '</div></div>';
    return el;
  }

  function renderNotices(result) {
    var box = $('noticeBox');
    box.innerHTML = '';
    var notices = result.notices || [];
    var imported = (result && result._importedSnapshot && result._importedSnapshot.savedAt) ? result._importedSnapshot : null;
    if (!notices.length && !imported) { box.hidden = true; return; }
    box.hidden = false;
    var L = Number(result.input && result.input.distanceKm);
    if (imported) {
      var impEl = makeNoticeBase('info',
        T('itinerary.importNoticeTitle', { date: formatImportedDate(imported.savedAt) }),
        escHtml(T('itinerary.importNoticeBody')));
      box.appendChild(impEl);
      var impActions = document.createElement('div');
      impActions.className = 'notice-actions';
      var impOk = document.createElement('button');
      impOk.type = 'button'; impOk.className = 'fix-btn'; impOk.textContent = T('notice.ok');
      impOk.addEventListener('click', function () { dismissNotice(impEl, box); });
      impActions.appendChild(impOk);
      impEl.appendChild(impActions);
    }

    notices.forEach(function (n, idx) {
      var el = null;
      if (n.type === 'approximate') {
        var isDest = n.field === 'dest';
        var field = isDest ? 'dest' : 'start';
        var what = T(isDest ? 'notice.whatFinish' : 'notice.whatStart');
        var approxBody = T('notice.approxBody', { orig: escHtml(n.original), what: escHtml(what), resolved: escHtml(n.resolvedName) });
        el = document.createElement('div');
        el.className = 'notice';
        el.innerHTML =
          '<div class="notice-main">' +
            '<span class="notice-icon" aria-hidden="true">i</span>' +
            '<div class="notice-text">' +
              '<strong>' + escHtml(T('notice.approxTitle')) + '</strong> ' + approxBody +
            '</div>' +
          '</div>' +
          '<div class="alt-form">' +
            '<label class="alt-label" for="altInput' + idx + '">' + escHtml(T(isDest ? 'notice.altAddressFinish' : 'notice.altAddressStart')) + '</label>' +
            '<div class="alt-row">' +
              '<div class="alt-input-wrap"><input type="text" class="alt-input" id="altInput' + idx + '" placeholder="' + escHtml(T(isDest ? 'form.dest.placeholder' : 'form.ref.placeholder')) + '" autocomplete="off" maxlength="110" /></div>' +
              '<button type="button" class="btn btn-primary btn-sm" data-alt-go="' + idx + '">' + escHtml(T('notice.altAddrGo')) + '</button>' +
              '<button type="button" class="btn btn-outline btn-sm" data-alt-keep="' + idx + '">' + escHtml(T('notice.altAddrKeep')) + '</button>' +
            '</div>' +
          '</div>';
        box.appendChild(el);
        var altInput = el.querySelector('.alt-input');
        var altPick = null;
        TP.Autocomplete.attach(altInput, { onSelect: function (item) { altPick = item; } });
        el.querySelector('[data-alt-go]').addEventListener('click', function () {
          var v = altInput.value.trim();
          if (v.length < 2) { altInput.focus(); return; }
          triggerRegenerationWith(field, v, altPick);
        });
        altInput.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' && altInput.getAttribute('aria-expanded') !== 'true') { ev.preventDefault(); el.querySelector('[data-alt-go]').click(); }
        });
        el.querySelector('[data-alt-keep]').addEventListener('click', function () { dismissNotice(el, box); });
      } else if (n.type === 'zone-unresolved') {
        var znames = (n.names || []).join(', ');
        el = document.createElement('div');
        el.className = 'notice';
        el.innerHTML =
          '<div class="notice-main">' +
            '<span class="notice-icon" aria-hidden="true">i</span>' +
            '<div class="notice-text">' +
              '<strong>' + escHtml(T('notice.zoneUnresTitle')) + '</strong> ' + T('notice.zoneUnresBody', { names: escHtml(znames) }) +
            '</div>' +
          '</div>' +
          '<div class="alt-form">' +
            '<label class="alt-label" for="altInput' + idx + '">' + escHtml(T('notice.altZoneLabel')) + '</label>' +
            '<div class="alt-row">' +
              '<div class="alt-input-wrap"><input type="text" class="alt-input" id="altInput' + idx + '" placeholder="' + escHtml(T('form.zone.placeholder')) + '" autocomplete="off" maxlength="130" /></div>' +
              '<button type="button" class="btn btn-primary btn-sm" data-alt-go="' + idx + '">' + escHtml(T('notice.altZoneGo')) + '</button>' +
              '<button type="button" class="btn btn-outline btn-sm" data-alt-keep="' + idx + '">' + escHtml(T('notice.altZoneKeep')) + '</button>' +
            '</div>' +
          '</div>';
        box.appendChild(el);
        var altZoneInput = el.querySelector('.alt-input');
        var altZonePick = null;
        TP.Autocomplete.attach(altZoneInput, { zone: true, onSelect: function (item) { altZonePick = item; } });
        el.querySelector('[data-alt-go]').addEventListener('click', function () {
          var v = altZoneInput.value.trim();
          if (v.length < 2) { altZoneInput.focus(); return; }
          triggerRegenerationWith('zone', v, altZonePick);
        });
        altZoneInput.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' && altZoneInput.getAttribute('aria-expanded') !== 'true') { ev.preventDefault(); el.querySelector('[data-alt-go]').click(); }
        });
        el.querySelector('[data-alt-keep]').addEventListener('click', function () { dismissNotice(el, box); });
      } else if (n.type === 'engine-fallback') {
        el = makeNoticeBase('warn', T('notice.fallbackTitle'), escHtml(T('notice.fallbackBody')));
        box.appendChild(el);
        var actionsFB = document.createElement('div');
        actionsFB.className = 'notice-actions';
        var bRetryFB = document.createElement('button');
        bRetryFB.type = 'button'; bRetryFB.className = 'fix-btn'; bRetryFB.textContent = T('notice.fallbackRetry');
        bRetryFB.addEventListener('click', function () {
          if (TP.Providers && TP.Providers.BRouter && typeof TP.Providers.BRouter.resetCooldown === 'function') TP.Providers.BRouter.resetCooldown();
          $('plannerForm').requestSubmit();
        });
        actionsFB.appendChild(bRetryFB);
        var bOkFB = document.createElement('button');
        bOkFB.type = 'button'; bOkFB.className = 'fix-btn'; bOkFB.textContent = T('notice.ok');
        bOkFB.addEventListener('click', function () { dismissNotice(el, box); });
        actionsFB.appendChild(bOkFB);
        el.appendChild(actionsFB);
      } else if (n.type === 'scale-limit-unverified') {
        var allowedSU = formatScalesListApp(n.allowed || []);
        el = makeNoticeBase('warn', T('notice.scaleUnverifiedTitle'), T('notice.scaleUnverifiedBody', { allowed: escHtml(allowedSU) }));
        box.appendChild(el);
        var actionsSU = document.createElement('div');
        actionsSU.className = 'notice-actions';
        var bOkSU = document.createElement('button');
        bOkSU.type = 'button'; bOkSU.className = 'fix-btn'; bOkSU.textContent = T('notice.ok');
        bOkSU.addEventListener('click', function () { dismissNotice(el, box); });
        actionsSU.appendChild(bOkSU);
        el.appendChild(actionsSU);
      } else if (n.type === 'zone-not-covered') {
        var distTxt = (typeof n.distKm === 'number' && isFinite(n.distKm)) ? T('notice.zoneNotCovDist', { d: fmtD(n.distKm, 1) }) : '';
        el = makeNoticeBase('warn', T('notice.zoneNotCovTitle'),
          T('notice.zoneNotCovBody', { name: escHtml(n.name), dist: escHtml(distTxt), L: fmtD(L, 0), tol: G.fmtNum((CFG.planner.tolerance || 0.15) * 100, 0) }));
        box.appendChild(el);
        var actions1 = document.createElement('div');
        actions1.className = 'notice-actions';
        // distanza suggerita
        var zoneObj = null;
        for (var zi = 0; zi < (result.zones || []).length; zi++) if (result.zones[zi].name === n.name) { zoneObj = result.zones[zi]; break; }
        var minKm = null;
        try {
          if (zoneObj) {
            if (result.rideType === 'point' && result.dest) minKm = TP.Feasibility.minPointKm(result.ref, result.dest, [zoneObj]).minKm;
            else minKm = TP.Feasibility.minLoopKm(result.ref, [zoneObj]);
          }
        } catch (e) { minKm = null; }
        var sugg = minKm ? TP.Feasibility.suggestDistanceKm(minKm * 1.05) : null;
        // se il minimo geometrico è già sotto la distanza richiesta, propone comunque più margine (+15 km)
        if (!sugg || sugg <= L) sugg = Math.ceil((L + 15) / 5) * 5;
        if (sugg > L && sugg <= CFG.planner.maxDistanceKm) {
          var bDist = document.createElement('button');
          bDist.type = 'button'; bDist.className = 'fix-btn'; bDist.textContent = T('notice.increaseDistance', { d: fmtD(sugg, 0) });
          bDist.addEventListener('click', function () {
            setFieldValue('distanceKm', inputDistStr(sugg));
            $('plannerForm').requestSubmit();
          });
          actions1.appendChild(bDist);
        }
        var bRemove = document.createElement('button');
        bRemove.type = 'button'; bRemove.className = 'fix-btn'; bRemove.textContent = T('notice.removeZone');
        bRemove.addEventListener('click', function () { removeZonesFromText([n.name]); $('plannerForm').requestSubmit(); });
        actions1.appendChild(bRemove);
        var bOk1 = document.createElement('button');
        bOk1.type = 'button'; bOk1.className = 'fix-btn'; bOk1.textContent = T('notice.ok');
        bOk1.addEventListener('click', function () { dismissNotice(el, box); });
        actions1.appendChild(bOk1);
        el.appendChild(actions1);
      } else if (n.type === 'zone-partial') {
        el = makeNoticeBase('info', T('notice.zonePartialTitle'),
          T('notice.zonePartialBody', { name: escHtml(n.name), km: fmtD(n.kmInside, 1), pct: G.fmtNum(n.pct, 0) }));
        box.appendChild(el);
        var actions2 = document.createElement('div');
        actions2.className = 'notice-actions';
        var bOk2 = document.createElement('button');
        bOk2.type = 'button'; bOk2.className = 'fix-btn'; bOk2.textContent = T('notice.ok');
        bOk2.addEventListener('click', function () { dismissNotice(el, box); });
        actions2.appendChild(bOk2);
        el.appendChild(actions2);
      } else if (n.type === 'difficulty-mismatch') {
        var lower = bandIndex(n.actualKey) < bandIndex(n.requestedKey);
        var reqRange = ratioRange(n.requestedMin, n.requestedMax);
        var actualTxt = fmtR(n.actualRatio, 1) + ', +' + fmtE(n.dPlus, 0);
        var body = T(lower ? 'notice.diffLower' : 'notice.diffHigher', {
          req: escHtml(n.requestedLabel), range: escHtml(reqRange), act: escHtml(n.actualLabel), actual: escHtml(actualTxt)
        });
        el = makeNoticeBase('warn', T('notice.diffTitle'), body);
        box.appendChild(el);
        var actions3 = document.createElement('div');
        actions3.className = 'notice-actions';
        var bDiff = document.createElement('button');
        bDiff.type = 'button'; bDiff.className = 'fix-btn'; bDiff.textContent = T('notice.setDifficulty', { label: n.actualLabel });
        bDiff.addEventListener('click', function () { setFieldValue('difficulty', n.actualKey); $('plannerForm').requestSubmit(); });
        actions3.appendChild(bDiff);
        var bOk3 = document.createElement('button');
        bOk3.type = 'button'; bOk3.className = 'fix-btn'; bOk3.textContent = T('notice.ok');
        bOk3.addEventListener('click', function () { dismissNotice(el, box); });
        actions3.appendChild(bOk3);
        el.appendChild(actions3);
      } else if (n.type === 'surface-mismatch') {
        var tolTxt = n.tolerancePct > 0
          ? T('notice.surfaceTolOver', { tol: G.fmtNum(n.tolerancePct, 0) })
          : T('notice.surfaceTolZero');
        var bodyS = T('notice.surfaceBody', {
          pct: G.fmtNum(n.unpavedPct, 0), km: fmtD(n.unpavedKm, 1), tol: tolTxt,
          sugg: n.suggestedLabel ? T('notice.surfaceSugg') : ''
        });
        el = makeNoticeBase('warn', T('notice.surfaceTitle', { bike: n.bikeLabel || T('notice.thisBike') }), bodyS);
        box.appendChild(el);
        var actions4 = document.createElement('div');
        actions4.className = 'notice-actions';
        if (n.suggestedKey && n.suggestedLabel) {
          var bSwitch = document.createElement('button');
          bSwitch.type = 'button'; bSwitch.className = 'fix-btn'; bSwitch.textContent = T('notice.switchBike', { bike: n.suggestedLabel });
          bSwitch.addEventListener('click', function () {
            setFieldValue('bikeType', n.suggestedKey);
            $('plannerForm').requestSubmit();
          });
          actions4.appendChild(bSwitch);
        }
        var bOk4 = document.createElement('button');
        bOk4.type = 'button'; bOk4.className = 'fix-btn'; bOk4.textContent = T('notice.ok');
        bOk4.addEventListener('click', function () { dismissNotice(el, box); });
        actions4.appendChild(bOk4);
        el.appendChild(actions4);
      } else if (n.type === 'out-and-back') {
        var obKey = n.kind === 'stem' ? 'notice.outBackStemBody' : (n.clean ? 'notice.outBackInternalRescueBody' : 'notice.outBackInternalBody');
        var bodyOB = T(obKey, { km: fmtD(n.km, 1) });
        el = makeNoticeBase('warn', T('notice.outBackTitle'), escHtml(bodyOB));
        box.appendChild(el);
        var actionsOB = document.createElement('div');
        actionsOB.className = 'notice-actions';
        var bOkOB = document.createElement('button');
        bOkOB.type = 'button'; bOkOB.className = 'fix-btn'; bOkOB.textContent = T('notice.ok');
        bOkOB.addEventListener('click', function () { dismissNotice(el, box); });
        actionsOB.appendChild(bOkOB);
        el.appendChild(actionsOB);
      } else if (n.type === 'compat-distance-loaded') {
        var bodyCL = T('notice.compatLoadedBody', {
          L: fmtD(n.requestedKm, 0), actual: fmtD(n.actualKm, 1), d: fmtD(n.distanceKm, 0)
        });
        el = makeNoticeBase('info', escHtml(T('notice.compatLoadedTitle')), escHtml(bodyCL));
        box.appendChild(el);
        var actionsCL = document.createElement('div');
        actionsCL.className = 'notice-actions';
        var bOkCL = document.createElement('button');
        bOkCL.type = 'button'; bOkCL.className = 'fix-btn'; bOkCL.textContent = T('notice.ok');
        bOkCL.addEventListener('click', function () { dismissNotice(el, box); });
        actionsCL.appendChild(bOkCL);
        el.appendChild(actionsCL);
      } else if (n.type === 'clean-distance-priority') {
        var pctAbsCP = G.fmtNum(Math.abs(n.pct), 1);
        var pctSignCP = n.pct >= 0 ? '+' : '−';
        var tolPctCP = G.fmtNum(n.tolPct || 15, 0);
        var bodyCP = T('notice.cleanDistBody', {
          actual: fmtD(n.actualKm, 1), sign: pctSignCP, pct: pctAbsCP,
          L: fmtD(n.requestedKm, 0), tol: tolPctCP
        });
        el = makeNoticeBase('warn', T('notice.cleanDistTitle'), escHtml(bodyCP));
        box.appendChild(el);
        var actionsCP = document.createElement('div');
        actionsCP.className = 'notice-actions';
        var bNoSpurs = document.createElement('button');
        bNoSpurs.type = 'button'; bNoSpurs.className = 'fix-btn'; bNoSpurs.textContent = T('notice.cleanRetryNoSpurs');
        bNoSpurs.addEventListener('click', function () {
          if ($('cleanSpurs')) $('cleanSpurs').checked = false;
          $('plannerForm').requestSubmit();
        });
        actionsCP.appendChild(bNoSpurs);
        var bOkCP = document.createElement('button');
        bOkCP.type = 'button'; bOkCP.className = 'fix-btn'; bOkCP.textContent = T('notice.ok');
        bOkCP.addEventListener('click', function () { dismissNotice(el, box); });
        actionsCP.appendChild(bOkCP);
        el.appendChild(actionsCP);
      } else if (n.type === 'distance-extended') {
        var pctAbs = G.fmtNum(Math.abs(n.pct), 1);
        var pctSign = n.pct >= 0 ? '+' : '−';
        var comfortPct = G.fmtNum(n.comfortPct || 10, 0);
        var tolPctN = G.fmtNum(n.tolPct || 15, 0);
        var bodyDE = T('notice.distExtendedBody', {
          actual: fmtD(n.actualKm, 1), sign: pctSign, pct: pctAbs,
          L: fmtD(n.requestedKm, 0), tol: tolPctN
        });
        el = makeNoticeBase('info', T('notice.distExtendedTitle', { comfort: comfortPct }), escHtml(bodyDE));
        box.appendChild(el);
        var actionsDE = document.createElement('div');
        actionsDE.className = 'notice-actions';
        var bOkDE = document.createElement('button');
        bOkDE.type = 'button'; bOkDE.className = 'fix-btn'; bOkDE.textContent = T('notice.ok');
        bOkDE.addEventListener('click', function () { dismissNotice(el, box); });
        actionsDE.appendChild(bOkDE);
        el.appendChild(actionsDE);
      } else if (n.type === 'manual-spur-removed') {
        var bodyMS = T('notice.manualSpurBody', {
          removed: fmtD(n.removedKm, 1), from: fmtD(n.fromKm, 1), to: fmtD(n.toKm, 1)
        });
        el = makeNoticeBase('info', T('notice.manualSpurTitle'), escHtml(bodyMS));
        box.appendChild(el);
        if (state.spurEdit.undoStack.length) {
          var actionsMS = document.createElement('div');
          actionsMS.className = 'notice-actions';
          var bUndoMS = document.createElement('button');
          bUndoMS.type = 'button'; bUndoMS.className = 'fix-btn'; bUndoMS.textContent = T('spur.undo');
          bUndoMS.addEventListener('click', function () { undoSpurEdit(); });
          actionsMS.appendChild(bUndoMS);
          var bRestMS = document.createElement('button');
          bRestMS.type = 'button'; bRestMS.className = 'fix-btn'; bRestMS.textContent = T('spur.restore');
          bRestMS.addEventListener('click', function () { restoreSpurEdit(); });
          actionsMS.appendChild(bRestMS);
          el.appendChild(actionsMS);
        }
      }
    });
  }

  /* ============================================================
     v1.37.0 – Modifica manuale dei manici esterni (sezione 4)
     ============================================================ */
  function resetSpurEditState() {
    var se = state.spurEdit;
    se.token++;
    se.active = false; se.busy = false; se.selectedId = null; se.msg = '';
    se.spurs = []; se.spursFor = null; se.undoStack = [];
    if (TP.MapView && typeof TP.MapView.clearSpurs === 'function') { try { TP.MapView.clearSpurs(); } catch (e) { /* ignora */ } }
  }

  function ensureSpurs() {
    var se = state.spurEdit, result = state.result;
    if (!result || !result.route || result.route.rideType !== 'loop') { se.spurs = []; se.spursFor = result || null; return; }
    if (se.spursFor === result && Array.isArray(se.spurs)) return;
    if (!result._manualSpursCache && TP.Planner && typeof TP.Planner.findManualSpurs === 'function') {
      result._manualSpursCache = TP.Planner.findManualSpurs(result.route).spurs;
    }
    se.spurs = result._manualSpursCache || [];
    se.spursFor = result;
  }

  function spurRemovable() {
    return (state.spurEdit.spurs || []).filter(function (s) { return s && s.removable; });
  }
  function spurLockedCount() {
    return (state.spurEdit.spurs || []).filter(function (s) { return s && !s.removable; }).length;
  }
  function setEditStatus(text) {
    var el = $('spurEditStatus');
    if (el) el.textContent = text || '';
  }

  function syncSpurMap(rebuild) {
    if (!TP.MapView) return;
    var se = state.spurEdit, result = state.result;
    if (!result || !result.route || result.route.rideType !== 'loop' || !se.active) {
      if (typeof TP.MapView.clearSpurs === 'function') TP.MapView.clearSpurs();
      return;
    }
    if (typeof TP.MapView.showSpurs !== 'function') return;
    var map = typeof TP.MapView.getMap === 'function' ? TP.MapView.getMap() : null;
    if (!map) return;
    if (rebuild !== false) {
      TP.MapView.showSpurs(se.spurs || [], {
        onSelect: function (id) { selectSpur(id); },
        onLocked: function () { lockedSpurClick(); }
      });
    }
    if (typeof TP.MapView.setSpurSelection === 'function') TP.MapView.setSpurSelection(se.selectedId || null);
  }

  function renderSpurEditUI(opts) {
    opts = opts || {};
    var se = state.spurEdit, result = state.result;
    var btn = $('btnSpurEdit');
    if (!btn) {
      if (TP.MapView && typeof TP.MapView.clearSpurs === 'function') TP.MapView.clearSpurs();
      return;
    }
    if (se.active) ensureSpurs();
    else { se.spurs = []; se.spursFor = null; }
    var removable = spurRemovable(), lockedCount = spurLockedCount();
    if (!se.active) se.selectedId = null;
    var sel = null, selIndex = 0;
    removable.forEach(function (s, idx) { if (s.id === se.selectedId) { sel = s; selIndex = idx; } });
    if (se.selectedId && !sel) se.selectedId = null;

    btn.disabled = !!se.busy;
    btn.classList.toggle('is-active', !!se.active);
    btn.setAttribute('aria-pressed', se.active ? 'true' : 'false');

    var undoBtn = $('btnSpurUndo'), restoreBtn = $('btnSpurRestore');
    var hasHistory = se.undoStack.length > 0;
    if (undoBtn) { undoBtn.hidden = !hasHistory; undoBtn.disabled = !!se.busy; }
    if (restoreBtn) { restoreBtn.hidden = !hasHistory; restoreBtn.disabled = !!se.busy; }

    var panel = $('spurEditPanel');
    if (panel) { panel.hidden = !se.active; panel.setAttribute('aria-busy', se.busy ? 'true' : 'false'); }
    var sec4 = $('sec4Body');
    if (sec4) sec4.classList.toggle('spur-busy', !!se.busy);

    var statusText = se.busy ? T('spur.updating') : (se.msg || '');
    setEditStatus(statusText);

    var list = $('spurList');
    if (list) {
      var html = '';
      if (!removable.length) {
        html = '<li class="spur-empty">' + escHtml(T('spur.empty')) + '</li>';
      } else {
        removable.forEach(function (s, idx) {
          var isSel = s.id === se.selectedId;
          html += '<li><button type="button" class="spur-item' + (isSel ? ' is-selected' : '') + '" data-spur-id="' + escHtml(s.id) + '" aria-pressed="' + (isSel ? 'true' : 'false') + '"' + (se.busy ? ' disabled' : '') + '>' +
            '<span class="spur-item-name">' + escHtml(T('spur.itemName', { n: idx + 1 })) + '</span>' +
            '<span class="spur-item-meta">' + escHtml(T('spur.itemMeta', { removed: fmtD(s.removedKm, 1), newKm: fmtD(s.newKm, 1) })) + '</span>' +
          '</button></li>';
        });
      }
      list.innerHTML = html;
    }
    var lockedNote = $('spurLockedNote');
    if (lockedNote) lockedNote.hidden = !(se.active && lockedCount > 0);

    var confirm = $('spurConfirm');
    if (confirm) {
      if (se.active && sel) {
        var reqKm = Number(result && result.input && result.input.distanceKm);
        var curKm = Number(result.route.km);
        var pct = (reqKm > 0) ? ((sel.newKm - reqKm) / reqKm) * 100 : 0;
        var sign = pct >= 0 ? '+' : '-';
        $('spurConfirmTitle').textContent = T('spur.confirmTitle', { n: selIndex + 1 });
        $('spurConfirmBody').textContent = T('spur.confirmBody', {
          from: fmtD(curKm, 1), to: fmtD(sel.newKm, 1), sign: sign, pct: G.fmtNum(Math.abs(pct), 1),
          req: fmtD(reqKm, 1), removed: fmtD(sel.removedKm, 1)
        });
        confirm.hidden = false;
        var del = $('btnSpurConfirmDelete'), can = $('btnSpurCancel');
        if (del) del.disabled = !!se.busy;
        if (can) can.disabled = !!se.busy;
      } else {
        confirm.hidden = true;
      }
    }
    syncSpurMap(opts.rebuildMap !== false);
  }

  function wireSpurEditUI() {
    var btn = $('btnSpurEdit');
    if (btn && !btn._tpSpurWired) { btn._tpSpurWired = true; btn.addEventListener('click', toggleSpurEdit); }
    var undoBtn = $('btnSpurUndo');
    if (undoBtn && !undoBtn._tpSpurWired) { undoBtn._tpSpurWired = true; undoBtn.addEventListener('click', undoSpurEdit); }
    var restoreBtn = $('btnSpurRestore');
    if (restoreBtn && !restoreBtn._tpSpurWired) { restoreBtn._tpSpurWired = true; restoreBtn.addEventListener('click', restoreSpurEdit); }
    var list = $('spurList');
    if (list && !list._tpSpurWired) {
      list._tpSpurWired = true;
      list.addEventListener('click', function (ev) {
        var t = ev.target;
        var item = t && t.closest ? t.closest('[data-spur-id]') : null;
        if (!item || item.disabled) return;
        selectSpur(item.getAttribute('data-spur-id'));
      });
    }
    var del = $('btnSpurConfirmDelete');
    if (del && !del._tpSpurWired) { del._tpSpurWired = true; del.addEventListener('click', confirmSpurDelete); }
    var can = $('btnSpurCancel');
    if (can && !can._tpSpurWired) { can._tpSpurWired = true; can.addEventListener('click', cancelSpurSelection); }
    renderSpurEditUI({ rebuildMap: true });
  }

  function toggleSpurEdit() {
    var se = state.spurEdit;
    if (se.busy || state.busy) return;
    se.active = !se.active; se.selectedId = null; se.msg = '';
    renderSpurEditUI({ rebuildMap: true });
  }

  function selectSpur(id) {
    var se = state.spurEdit;
    if (se.busy || !se.active) return;
    var found = (se.spurs || []).filter(function (s) { return s.id === id && s.removable; })[0];
    if (!found) return;
    se.selectedId = id; se.msg = '';
    renderSpurEditUI({ rebuildMap: false });
    var del = $('btnSpurConfirmDelete');
    if (del && !se.busy) { try { del.focus({ preventScroll: true }); } catch (eF) { /* ignora */ } }
  }

  function lockedSpurClick() {
    var se = state.spurEdit;
    if (se.busy) return;
    se.msg = T('spur.lockedStatus');
    setEditStatus(se.msg);
  }

  function cancelSpurSelection() {
    var se = state.spurEdit;
    if (se.busy) return;
    se.selectedId = null; se.msg = '';
    renderSpurEditUI({ rebuildMap: false });
    var btn = $('btnSpurEdit');
    if (btn) { try { btn.focus({ preventScroll: true }); } catch (eF) { /* ignora */ } }
  }

  async function confirmSpurDelete() {
    var se = state.spurEdit;
    if (!se.active || se.busy || state.busy) return;
    ensureSpurs();
    var sel = (se.spurs || []).filter(function (s) { return s.id === se.selectedId && s.removable; })[0];
    if (!sel) { se.msg = T('spur.selectFirst'); renderSpurEditUI({ rebuildMap: false }); return; }
    var current = state.result;
    if (!current || !TP.Planner || typeof TP.Planner.manualTrimLoopResult !== 'function') return;
    var token = ++se.token;
    se.busy = true; se.msg = '';
    renderSpurEditUI({ rebuildMap: false });
    function editCurrent() { return token === se.token; }
    try {
      var next = await TP.Planner.manualTrimLoopResult(current, sel, function (p) {
        if (!editCurrent()) return;
        if (p && p.stage === 'waypoints') setEditStatus(T('spur.updatingWaypoints', { i: p.i, k: Math.max(0, p.k - 1) }));
        else if (p && p.stage === 'trim') setEditStatus(T('spur.updating'));
      }, { isCancelled: function () { return !editCurrent(); } });
      if (!editCurrent()) return;
      se.undoStack.push(current);
      se.selectedId = null; se.msg = ''; se.busy = false;
      se.active = true;
      await presentResult(next, editCurrent, { keepSpurEdit: true });
      if (!editCurrent()) return;
      se.msg = T('spur.removedStatus');
      if (state.result === next) renderSpurEditUI({ rebuildMap: false });
    } catch (e) {
      if (!editCurrent()) return;
      se.busy = false; se.msg = T('spur.error');
      renderSpurEditUI({ rebuildMap: false });
      if (window.console && console.error) console.error('[Trackable Path]', e);
    }
  }

  async function undoSpurEdit() {
    var se = state.spurEdit;
    if (se.busy || state.busy) return;
    if (!se.undoStack.length) return;
    var prev = se.undoStack.pop();
    var token = ++se.token;
    se.busy = true; se.selectedId = null; se.msg = '';
    renderSpurEditUI({ rebuildMap: false });
    function editCurrent() { return token === se.token; }
    se.busy = false;
    try {
      await presentResult(prev, editCurrent, { keepSpurEdit: true });
      if (!editCurrent()) return;
      if (state.result === prev) renderSpurEditUI({ rebuildMap: false });
    } catch (e) {
      if (!editCurrent()) return;
      se.undoStack.push(prev);
      se.busy = false; se.msg = T('spur.error');
      renderSpurEditUI({ rebuildMap: false });
      if (window.console && console.error) console.error('[Trackable Path]', e);
    }
  }

  async function restoreSpurEdit() {
    var se = state.spurEdit;
    if (se.busy || state.busy) return;
    if (!se.undoStack.length) return;
    var orig = se.undoStack[0];
    var saved = se.undoStack.slice();
    var token = ++se.token;
    se.busy = true; se.selectedId = null; se.msg = '';
    renderSpurEditUI({ rebuildMap: false });
    function editCurrent() { return token === se.token; }
    se.undoStack = [];
    se.busy = false;
    try {
      await presentResult(orig, editCurrent, { keepSpurEdit: true });
      if (!editCurrent()) return;
      if (state.result === orig) renderSpurEditUI({ rebuildMap: false });
    } catch (e) {
      if (!editCurrent()) return;
      se.undoStack = saved;
      se.busy = false; se.msg = T('spur.error');
      renderSpurEditUI({ rebuildMap: false });
      if (window.console && console.error) console.error('[Trackable Path]', e);
    }
  }

  /* ============================================================
     v1.39.0 – Avvisi del terreno (sezione 3 + striscia sul profilo)
     ============================================================ */
  function terrainState(result) {
    var t = result && result.route && result.route.terrain;
    if (!t || !t.status) return { status: 'unavailable', alerts: [], segments: [] };
    return t;
  }

  function syncTerrainUI() {
    var result = state.result, btn = $('btnTerrainProfile');
    if (!result || !result.route) return;
    var t = terrainState(result);
    var alerts = (t.status === 'ok' && Array.isArray(t.alerts)) ? t.alerts : [];
    var hasAlerts = alerts.length > 0;
    if (!hasAlerts) { state.terrain.overlay = false; state.terrain.selected = null; }
    if (btn) {
      btn.disabled = !hasAlerts;
      btn.setAttribute('aria-disabled', hasAlerts ? 'false' : 'true');
      var txt, title;
      if (!hasAlerts) {
        txt = T('rep.terrain.showProfile');
        title = t.status === 'unavailable' ? T('rep.terrain.disabledUnavailable') : T('rep.terrain.disabledEmpty');
        btn.setAttribute('aria-pressed', 'false');
      } else {
        var on = !!state.terrain.overlay;
        txt = on ? T('rep.terrain.hideProfile') : T('rep.terrain.showProfile');
        title = on ? T('rep.terrain.toggleTitleHide') : T('rep.terrain.toggleTitleShow');
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      btn.textContent = txt;
      btn.setAttribute('title', title);
      btn.setAttribute('aria-label', title);
      btn.classList.toggle('is-active', hasAlerts && !!state.terrain.overlay);
    }
    var list = $('terrainList');
    if (list) {
      var items = list.querySelectorAll('.terrain-item');
      for (var i = 0; i < items.length; i++) {
        var idx = Number(items[i].getAttribute('data-alert-index'));
        var sel = hasAlerts && state.terrain.overlay && state.terrain.selected === idx;
        items[i].classList.toggle('is-selected', sel);
        items[i].setAttribute('aria-pressed', sel ? 'true' : 'false');
      }
    }
    var host = $('elevationChart');
    if (host && typeof host._tpSetTerrainOverlay === 'function') host._tpSetTerrainOverlay(!!state.terrain.overlay && hasAlerts, state.terrain.selected);
  }

  function toggleTerrainOverlay() {
    var result = state.result; if (!result || !result.route) return;
    var t = terrainState(result);
    var alerts = (t.status === 'ok' && Array.isArray(t.alerts)) ? t.alerts : [];
    if (!alerts.length) return;
    state.terrain.overlay = !state.terrain.overlay;
    if (!state.terrain.overlay) state.terrain.selected = null;
    syncTerrainUI();
  }

  function selectTerrainAlert(idx) {
    var result = state.result; if (!result || !result.route) return;
    var t = terrainState(result);
    var alerts = (t.status === 'ok' && Array.isArray(t.alerts)) ? t.alerts : [];
    if (!(idx >= 0 && idx < alerts.length)) return;
    state.terrain.overlay = true;
    state.terrain.selected = idx;
    syncTerrainUI();
  }

  function wireTerrainUI() {
    var btn = $('btnTerrainProfile');
    if (btn && !btn._tpTerrainWired) { btn._tpTerrainWired = true; btn.addEventListener('click', toggleTerrainOverlay); }
    var list = $('terrainList');
    if (list && !list._tpTerrainWired) {
      list._tpTerrainWired = true;
      list.addEventListener('click', function (ev) {
        var t = ev.target;
        var item = t && t.closest ? t.closest('[data-alert-index]') : null;
        if (!item) return;
        selectTerrainAlert(Number(item.getAttribute('data-alert-index')));
      });
    }
    syncTerrainUI();
  }

  /* ============================================================
     Presentazione del risultato (generazione normale o caricamento diretto)
     ============================================================ */
  async function presentResult(result, isCurrent, opts) {
    opts = opts || {};
    state.terrain = { overlay: false, selected: null };
    setItineraryFeedback('', false);
    var terrainPromise = (TP.Planner && typeof TP.Planner.computeTerrainAlerts === 'function')
      ? TP.Planner.computeTerrainAlerts(result).catch(function () { return null; })
      : Promise.resolve(null);
    // v1.41.0 – indicazioni di svolta: online con Valhalla trace_route; offline (import o modifica manici) da snapshot o geometria
    var offlineCues = !!opts.savedMap || !!result._importedSnapshot || !!opts.keepSpurEdit;
    var cuePromise = (TP.TurnCues && typeof TP.TurnCues.ensure === 'function')
      ? (offlineCues
          ? Promise.resolve(TP.TurnCues.ensureOffline(result, { recompute: !!opts.keepSpurEdit }))
          : TP.TurnCues.ensure(result).catch(function () { return TP.TurnCues.ensureOffline(result, { recompute: true }); }))
      : Promise.resolve([]);
    setProgress(88, T('app.prog.map'));
    await new Promise(function (r) { setTimeout(r, 30); });
    if (!isCurrent()) return false;
    var map;
    if (opts.savedMap) {
      // v1.40.0 - itinerario importato: mappa dal PNG salvato, nessuna richiesta tile
      map = {
        dataUrl: opts.savedMap.dataUrl,
        width: opts.savedMap.width,
        height: opts.savedMap.height,
        attribution: opts.savedMap.attribution || '',
        tileSource: opts.savedMap.tileSource || '',
        effectiveMode: 'relief'
      };
    } else {
      map = await TP.MapImage.render(result);
      if (!isCurrent()) return false;
    }
    await terrainPromise;
    await cuePromise;
    if (!isCurrent()) return false;
    if (!result.route.terrain || !result.route.terrain.status) result.route.terrain = { status: 'unavailable', alerts: [], segments: [] };

    setProgress(94, T('app.prog.files'));
    await new Promise(function (r) { setTimeout(r, 20); });
    if (!isCurrent()) return false;
    var gpx = TP.GPX.buildGPX(result);
    var kml = TP.GPX.buildKML(result);
    var kmlFull = TP.GPX.buildKMLFull(result);
    var tcx = (TP.TurnCues && typeof TP.TurnCues.buildTcx === 'function') ? TP.TurnCues.buildTcx(result) : '';
    var files = {
      gpx: gpx, kml: kml, kmlFull: kmlFull, mapDataUrl: map.dataUrl,
      gpxName: TP.GPX.fileBaseName(result, 'gpx'),
      kmlName: TP.GPX.fileBaseName(result, 'kml'),
      kmlFullName: TP.GPX.fileBaseName(result, 'kml', 'completo'),
      tcx: tcx,
      tcxName: TP.GPX.fileBaseName(result, 'tcx'),
      pngName: TP.GPX.fileBaseName(result, 'png'),
      pngNames: {
        relief: TP.GPX.fileBaseName(result, 'png'),
        satellite: TP.GPX.fileBaseName(result, 'png', 'satellite'),
        hybrid: TP.GPX.fileBaseName(result, 'png', 'ibrida')
      },
      mapDataUrls: { relief: map.dataUrl },
      pngMeta: { relief: { effectiveMode: 'relief', attribution: map.attribution, tileSource: map.tileSource, labelSource: null } },
      gpxSizeBytes: new Blob([gpx]).size,
      kmlSizeBytes: new Blob([kml]).size,
      kmlFullSizeBytes: new Blob([kmlFull]).size,
      tcxSizeBytes: new Blob([tcx]).size,
      kmlPoints: TP.Geo.thinByDistance(result.route.points10m, 45).length,
      kmlFullPoints: result.route.points10m.length,
      maneuverCount: Array.isArray(result.route.maneuvers) ? result.route.maneuvers.length : 0,
      maneuversSource: result.route.maneuversSource || '',
      pngWidth: map.width, pngHeight: map.height,
      attribution: map.attribution
    };

    if (!opts.keepSpurEdit) resetSpurEditState();
    if (TP.MapView) TP.MapView.destroy();
    TP.Report.fillReport(result, files);
    state.result = result;
    state.files = files;
    wireDownloads();
    syncItineraryButtons();

    // Mappa interattiva (Leaflet) con fallback all'immagine PNG.
    // Per un itinerario importato senza rete si mostra subito il PNG salvato.
    var mi = $('mapImage'), mv = $('mapView');
    var mapOk = false;
    var preferStaticMap = !!opts.savedMap && typeof navigator !== 'undefined' && navigator.onLine === false;
    if (preferStaticMap && mv) mv.hidden = true;
    if (!preferStaticMap && mv && window.L && TP.MapView) {
      mv.hidden = false;
      try {
        var mapInst = TP.MapView.render(mv, result);
        if (mapInst) { mapOk = true; mi.hidden = true; }
      } catch (eMap) { mapOk = false; if (window.console && console.warn) console.warn('[Trackable Path] mappa interattiva non disponibile', eMap); }
      if (!mapOk) mv.hidden = true;
    }
    if (!mapOk) {
      mi.hidden = false;
      mi.width = map.width;
      mi.height = map.height;
      mi.src = map.dataUrl;
    }

    // grafico altimetrico (sezione 3) sincronizzato con il puntino sulla mappa (sezione 4)
    TP.Chart.render($('elevationChart'), result, {
      onHover: function (info) {
        if (TP.MapView && typeof TP.MapView.setHoverKm === 'function') TP.MapView.setHoverKm(info ? info.km : null);
      },
      terrainOverlay: { active: !!state.terrain.overlay, selected: state.terrain.selected }
    });

    renderNotices(result);
    wireSpurEditUI();
    wireTerrainUI();
    $('outputEmpty').hidden = true;
    $('outputContent').hidden = false;
    setProgress(100, T('app.prog.ready'));

    if (window.matchMedia('(max-width: 1020px)').matches) {
      ($('noticeBox').hidden ? $('outputContent') : $('noticeBox')).scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    return true;
  }

  /* v1.33.0 – carica direttamente l'anello trovato dalla ricerca distanza compatibile:
     completa il risultato quick (passaggi, fascia S, validazioni) senza rifare routing
     né ricerca, aggiorna il campo Distanza e lo presenta con la pipeline normale. */
  async function loadCompatibleResult(found, originalInput) {
    if (state.busy || !found || !found.result) return;
    var originalKm = Number(originalInput && originalInput.distanceKm);
    if (!(originalKm > 0)) originalKm = Number(found.distanceKm);
    var compatKm = Number(found.distanceKm);
    if (!(compatKm > 0) && found.result.input) compatKm = Number(found.result.input.distanceKm);
    var actualKm = Number(found.actualKm);
    if (!(actualKm > 0) && found.result.route) actualKm = Number(found.result.route.km);

    // Aggiorna il campo Distanza (~70 km): l'input event chiude il riquadro errore e aggiorna gli hint.
    setFieldValue('distanceKm', inputDistStr(compatKm));
    state.pngToken++;
    state.pngBusy = false;
    var token = ++state.genToken;
    function isCurrent() { return token === state.genToken; }

    clearNotices();
    setBusy(true);
    setProgress(74, T('app.prog.finalizeFound'));
    await new Promise(function (r) { setTimeout(r, 30); });
    if (!isCurrent()) return;
    try {
      var result = await TP.Planner.finalizeQuickLoopResult(found.result, function (p) {
        if (isCurrent()) setProgress(p.pct, p.label);
      }, { isCancelled: function () { return !isCurrent(); } });
      if (!isCurrent()) return;
      result = result || found.result;
      if (result.input) result.input.distanceKm = compatKm;
      result.notices = result.notices || [];
      result.notices.unshift({ type: 'compat-distance-loaded', requestedKm: originalKm, distanceKm: compatKm, actualKm: actualKm });
      state.lastInput = result.input || null;
      await presentResult(result, isCurrent);
    } catch (eCompat) {
      if (!isCurrent()) return; // annullata da Home o da una nuova generazione
      showError((eCompat && eCompat.userMessage) || T('app.err.generic'));
      if (window.console && console.error) console.error('[Trackable Path]', eCompat);
    } finally {
      if (isCurrent() && state.busy) { setBusy(false); $('progressBox').hidden = true; }
    }
  }

  /* ============================================================
     Generazione
     ============================================================ */
  async function runGeneration(ev) {
    if (ev) ev.preventDefault();
    if (state.busy) return;
    clearError();
    state.pngToken++;
    state.pngBusy = false;
    var input = readForm();
    if (!input) return;
    state.lastInput = input;
    var genToken = ++state.genToken;
    function isCurrent() { return genToken === state.genToken; }

    clearNotices();
    setBusy(true);
    setProgress(2, T('app.prog.compat'));
    await new Promise(function (r) { setTimeout(r, 30); });
    if (!isCurrent()) return;

    try {
      // ---------- Pre-flight: risoluzione + compatibilità ----------
      var band = CFG.difficulty[input.difficulty];
      var resolved;
      try {
        resolved = await resolveForPreflight(input);
      } catch (eRes) {
        if (!isCurrent()) return;
        showError((eRes && eRes.userMessage) || T('app.err.preflight'));
        return;
      }
      if (!isCurrent()) return;
      state.lastResolved = {
        refText: input.refText, destText: input.destText, zoneText: input.zoneText,
        start: resolved.start, dest: resolved.dest, zones: resolved.zones, unresolved: resolved.unresolved
      };
      var feasInput = {
        rideType: input.rideType, distanceKm: input.distanceKm, difficulty: input.difficulty, band: band,
        start: resolved.start, dest: resolved.dest, zones: resolved.zones
      };
      var alerts = TP.Feasibility.checkGeometry(feasInput);
      var pKey = probeKeyFor(feasInput);
      var hasBlocking = alerts.some(function (a) { return a.severity === 'error'; });
      if (!hasBlocking && band.min > 0) {
        setProgress(3, T('app.prog.terrain'));
        var terrain = await TP.Feasibility.probeTerrain(feasInput);
        if (!isCurrent()) return;
        var tAlerts = TP.Feasibility.checkTerrain(feasInput, terrain);
        state.live.probe = { key: pKey, alerts: tAlerts };
        alerts = alerts.concat(tAlerts);
      }
      hasBlocking = alerts.some(function (a) { return a.severity === 'error'; });
      if (hasBlocking) {
        renderCompatAlerts(alerts);
        var cb = $('compatBox');
        if (!cb.hidden) {
          try { cb.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { /* ignora */ }
          var fb = cb.querySelector('.fix-btn');
          if (fb) { try { fb.focus({ preventScroll: true }); } catch (e2) { /* ignora */ } }
        }
        return;
      }
      // Nessun errore bloccante: si prosegue (gli avvisi ambra sono già stati valutati)
      renderCompatAlerts([]);
      input._preResolved = resolved;

      // ---------- Planner ----------
      var result = await TP.Planner.generate(input, function (p) {
        if (isCurrent()) setProgress(p.pct, p.label);
      }, { isCancelled: function () { return !isCurrent(); } });
      if (!isCurrent()) return;

      await presentResult(result, isCurrent);
    } catch (e) {
      if (!isCurrent()) return; // generazione annullata (Home): ignora errori tardivi
      if (e && e.scaleLimit) {
        showScaleLimitError(e.scaleLimit);
      } else if (e && e.noCleanLoop) {
        showNoCleanLoopError(e.noCleanLoop);
      } else {
        var msg = (e && e.userMessage) || T('app.err.generic');
        showError(msg);
        if (window.console && console.error) console.error('[Trackable Path]', e);
      }
    } finally {
      // solo la generazione corrente può chiudere busy/progresso
      if (isCurrent() && state.busy) { setBusy(false); $('progressBox').hidden = true; }
    }
  }

  /* ============================================================
     Tasto Home (v1.12.0)
     Annulla l'eventuale generazione in corso, chiude l'itinerario,
     svuota output/avvisi/errori e ripristina il form predefinito.
     Lingua, unità, tema e bici personalizzata salvata restano invariati.
     ============================================================ */
  function resetHome() {
    // Token: da qui in poi ogni risultato della generazione precedente viene ignorato
    if (TP.Providers && TP.Providers.BRouter && typeof TP.Providers.BRouter.resetCooldown === 'function') TP.Providers.BRouter.resetCooldown();
    state.genToken++;
    state.pngToken++;
    state.pngBusy = false;
    state.live.token++;
    clearTimeout(state.live.timer);
    clearTimeout(state.live.probeTimer);
    state.live.timer = null;
    state.live.probeTimer = null;
    state.live.probe = null;

    ['ref', 'dest', 'zone'].forEach(function (k) {
      var h = state.acHandles[k];
      if (h && typeof h.cancel === 'function') { try { h.cancel(); } catch (e) { /* ignora */ } }
      else if (h && typeof h.close === 'function') { try { h.close(); } catch (e) { /* ignora */ } }
    });

    // Stato inattivo: form riabilitato, spinner nascosto, testi dello stato vuoto ripristinati
    setBusy(false);
    $('progressBox').hidden = true;
    setProgress(0, T('progress.start'));

    // Chiude mappa e grafico prima di svuotare i contenitori delle sezioni
    if (TP.MapView && typeof TP.MapView.destroy === 'function') TP.MapView.destroy();
    resetSpurEditState();
    state.terrain = { overlay: false, selected: null };
    var chartHost = $('elevationChart');
    if (chartHost && typeof chartHost._tpChartCleanup === 'function') {
      try { chartHost._tpChartCleanup(); } catch (eC) { /* ignora */ }
      chartHost._tpChartCleanup = null;
    }
    ['sec1Body', 'sec2Body', 'sec3Body', 'sec4Body', 'sec5Body'].forEach(function (id) {
      var el = $(id);
      if (el) el.innerHTML = '';
    });
    state.result = null;
    state.files = null;
    if ($('itineraryFileInput')) $('itineraryFileInput').value = '';
    setItineraryFeedback('', false);
    clearNotices();
    clearError();
    renderCompatAlerts([]);
    $('outputContent').hidden = true;
    $('outputEmpty').hidden = false;
    syncItineraryButtons();

    // Valori predefiniti del form (localizzati e nelle unità correnti tramite setupUnitsAndSelects)
    $('refText').value = 'Cologna Veneta';
    $('zoneText').value = 'Colli Berici e Colli Euganei';
    $('destText').value = '';
    $('rideType').value = 'loop';
    $('bikeType').value = 'gravel';
    $('difficulty').value = 'impegnativo';
    if ($('cleanSpurs')) $('cleanSpurs').checked = true;
    var saved = state.customBikeSaved;
    $('customBikeName').value = saved ? saved.name : '';
    $('customBikePct').value = saved ? saved.unpavedPct : '30';
    setCustomStatus('', '');

    state.refPick = null;
    state.destPick = null;
    state.zonePick = null;
    state.lastResolved = { refText: '', destText: '', zoneText: '', start: null, dest: null, zones: [], unresolved: [] };

    setupUnitsAndSelects(); // distanza 60 km / 37,3 mi, etichette localizzate, hint aggiornati
    syncCustomBike();
    updateCustomBikeUI();
    updateRideTypeUI();
    resetScaleFlagsToBike();

    // Riparte il controllo di compatibilità sui valori predefiniti
    scheduleLiveCheck(true);

    try {
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    } catch (eS) { try { window.scrollTo(0, 0); } catch (eS2) { /* ignora */ } }
  }

  /* ---------- Copia indirizzo BTC ---------- */
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.left = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    var ok = false;
    try {
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      ok = document.execCommand('copy');
    } catch (e) { ok = false; }
    if (ta.parentNode) ta.parentNode.removeChild(ta);
    return ok;
  }

  function showCopyFeedback(ok, btn, fb, codeEl) {
    if (!btn || !fb) return;
    if (btn._tpCopyTimer) clearTimeout(btn._tpCopyTimer);
    btn.classList.toggle('copied', !!ok);
    if (!ok && codeEl) {
      try {
        var range = document.createRange();
        range.selectNodeContents(codeEl);
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      } catch (e) { /* ignora */ }
    }
    fb.textContent = ok ? T('footer.copied') : T('footer.copyFailed');
    fb.classList.toggle('ok', !!ok);
    btn._tpCopyTimer = setTimeout(function () {
      btn.classList.remove('copied');
      fb.textContent = '';
      fb.classList.remove('ok');
    }, 2400);
  }
  function copyAddress(text, btnId, fbId, codeId) {
    var btn = $(btnId), fb = $(fbId), codeEl = $(codeId);
    if (!text) return;
    function done(ok) { showCopyFeedback(!!ok, btn, fb, codeEl); }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
    } else {
      done(fallbackCopy(text));
    }
  }

  /* ---------- Guida rapida ---------- */
  var lastFocus = null;
  function guideFocusables() {
    var modal = $('guideModal');
    var nodes = modal.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    return Array.prototype.filter.call(nodes, function (el) {
      return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    });
  }
  /* v1.30.0 – guida a schede: una sola sezione visibile alla volta */
  function activateGuideTab(group, key, focusTab) {
    if (!group) return;
    var tabs = Array.prototype.slice.call(group.querySelectorAll('.guide-tab'));
    var panels = Array.prototype.slice.call(group.querySelectorAll('.guide-panel'));
    var found = false;
    tabs.forEach(function (tab) {
      var on = tab.getAttribute('data-guide-tab') === key;
      if (on) found = true;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.setAttribute('tabindex', on ? '0' : '-1');
      tab.classList.toggle('active', on);
      if (on && focusTab) tab.focus();
    });
    if (!found) return;
    panels.forEach(function (p) {
      p.hidden = p.getAttribute('data-guide-panel') !== key;
    });
    group.setAttribute('data-active-guide-tab', key);
  }
  function setupGuideTabs() {
    var groups = document.querySelectorAll('.guide-lang');
    Array.prototype.forEach.call(groups, function (group) {
      var tabs = Array.prototype.slice.call(group.querySelectorAll('.guide-tab'));
      if (!tabs.length) return;
      tabs.forEach(function (tab, idx) {
        tab.addEventListener('click', function () {
          activateGuideTab(group, tab.getAttribute('data-guide-tab'), false);
        });
        tab.addEventListener('keydown', function (ev) {
          var next = -1;
          if (ev.key === 'ArrowRight') next = (idx + 1) % tabs.length;
          else if (ev.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
          else if (ev.key === 'Home') next = 0;
          else if (ev.key === 'End') next = tabs.length - 1;
          if (next >= 0) {
            ev.preventDefault();
            activateGuideTab(group, tabs[next].getAttribute('data-guide-tab'), true);
            tabs[next].focus();
          }
        });
      });
      var current = group.getAttribute('data-active-guide-tab');
      if (!current || !tabs.some(function (t) { return t.getAttribute('data-guide-tab') === current; })) current = 'plan';
      activateGuideTab(group, current, false);
    });
  }

  function openGuide() {
    lastFocus = document.activeElement;
    $('guideModal').hidden = false;
    document.body.classList.add('modal-open');
    // v1.30.0 – la guida si apre sempre sulla scheda Pianifica
    var groups = document.querySelectorAll('.guide-lang');
    Array.prototype.forEach.call(groups, function (group) {
      activateGuideTab(group, 'plan', false);
    });
    $('btnGuideClose').focus();
  }
  function closeGuide() {
    $('guideModal').hidden = true;
    document.body.classList.remove('modal-open');
    var target = (lastFocus && lastFocus !== document.body && lastFocus.focus) ? lastFocus : $('btnGuide');
    if (target && target.focus) { try { target.focus(); } catch (e) { /* ignora */ } }
  }
  /* Tiene il focus dentro la finestra guida (Tab / Maiusc+Tab ciclici) */
  function trapGuideTab(ev) {
    var modal = $('guideModal');
    var items = guideFocusables();
    if (!items.length) { ev.preventDefault(); return; }
    var first = items[0], last = items[items.length - 1], active = document.activeElement;
    var inside = modal.contains(active);
    if (ev.shiftKey) {
      if (!inside || active === first) { ev.preventDefault(); last.focus(); }
    } else if (!inside || active === last) {
      ev.preventDefault(); first.focus();
    }
  }

  /* Hint dinamici sotto Distanza desiderata e Dislivello desiderato (v1.12.0) */
  function updateFormHints() {
    var dh = $('distanceHint');
    if (dh && TP.Units && typeof TP.Units.distanceHint === 'function') dh.textContent = TP.Units.distanceHint();
    var kh = $('difficultyHint');
    if (kh && TP.Units && typeof TP.Units.difficultyBandHint === 'function') {
      kh.textContent = TP.Units.difficultyBandHint($('difficulty') ? $('difficulty').value : '');
    }
  }

  /* Opzioni localizzate (difficoltà, tipo di giro) e campo distanza nell'unità corrente */
  function setupUnitsAndSelects() {
    var lim = TP.Units.limits();
    var dist = $('distanceKm');
    if (dist) {
      dist.setAttribute('inputmode', lim.decimals ? 'decimal' : 'numeric');
      dist.value = inputDistStr(60);
    }
    var diff = $('difficulty');
    if (diff) {
      Object.keys(CFG.difficulty).forEach(function (k) {
        var o = diff.querySelector('option[value="' + k + '"]');
        if (o) o.textContent = CFG.difficulty[k].label;
      });
    }
    var ride = $('rideType');
    if (ride) {
      ['loop', 'point'].forEach(function (k) {
        var o = ride.querySelector('option[value="' + k + '"]');
        if (o) o.textContent = CFG.rideTypes[k].option || CFG.rideTypes[k].label;
      });
    }
    if (TP.Units) TP.Units.syncUI();
    updateFormHints();
  }

  /* ---------- Inizializzazione ---------- */
  function init() {
    state.emptyTitleIdle = $('emptyTitle') ? $('emptyTitle').textContent : T('empty.title');
    state.emptyTextIdle = $('emptyText') ? $('emptyText').innerHTML : '';
    // bici personalizzata salvata in dati/bici_personalizzata.js (se presente)
    state.customBikeSaved = CFG.savedCustomBike || null;
    if (state.customBikeSaved) {
      $('customBikeName').value = state.customBikeSaved.name;
      $('customBikePct').value = state.customBikeSaved.unpavedPct;
    }
    setupUnitsAndSelects();
    populateBikeTypes();
    syncCustomBike();
    updateCustomBikeUI();
    resetScaleFlagsToBike();
    scaleInputs().forEach(function (el) {
      el.addEventListener('change', function () {
        var idx = CFG.ALL_SCALES.indexOf(el.value);
        if (idx < 0) return;
        // v1.29.1 – selettore del livello massimo: clic su Sx (anche se già acceso) → S0..Sx
        setScaleFlags(CFG.ALL_SCALES.slice(0, idx + 1));
        if (!$('errorBox').hidden) clearError();
      });
    });
    if ($('btnScaleNone')) $('btnScaleNone').addEventListener('click', function () {
      if (state.busy) return;
      setScaleFlags([]);
      if (!$('errorBox').hidden) clearError();
    });
    if ($('btnScaleReset')) $('btnScaleReset').addEventListener('click', function () {
      if (state.busy) return;
      resetScaleFlagsToBike();
      if (!$('errorBox').hidden) clearError();
    });
    $('bikeType').addEventListener('change', function () {
      updateCustomBikeUI();
      if (customBikeSelected()) syncCustomBike();
      resetScaleFlagsToBike();
    });
    $('customBikePct').addEventListener('input', function () { if (customBikeSelected()) resetScaleFlagsToBike(); });
    $('customBikePct').addEventListener('change', function () { if (customBikeSelected()) resetScaleFlagsToBike(); });
    ['customBikeName', 'customBikePct'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        setCustomStatus('', '');
        syncCustomBike();
        if (!$('errorBox').hidden) clearError();
      });
      $(id).addEventListener('change', function () { syncCustomBike(); });
    });
    $('customBikePct').addEventListener('blur', function () {
      var v = Number($('customBikePct').value.replace(',', '.'));
      if ($('customBikePct').value.trim() !== '' && isFinite(v)) {
        if (v < 0) $('customBikePct').value = 0;
        if (v > 100) $('customBikePct').value = 100;
        syncCustomBike();
        if (customBikeSelected()) resetScaleFlagsToBike();
      }
    });
    $('btnSaveCustomBike').addEventListener('click', saveCustomBike);
    $('plannerForm').addEventListener('submit', runGeneration);
    $('btnHome').addEventListener('click', resetHome);
    wireItineraryUI();
    setupGuideTabs();
    $('btnGuide').addEventListener('click', openGuide);
    $('btnGuideClose').addEventListener('click', closeGuide);
    $('btnGuideOk').addEventListener('click', closeGuide);
    $('guideModal').addEventListener('click', function (ev) {
      if (ev.target === $('guideModal')) closeGuide();
    });
    document.addEventListener('keydown', function (ev) {
      if ($('guideModal').hidden) return;
      if (ev.key === 'Escape') { closeGuide(); return; }
      if (ev.key === 'Tab') trapGuideTab(ev);
    });

    $('rideType').addEventListener('change', function () {
      updateRideTypeUI();
      if (!$('errorBox').hidden) clearError();
      scheduleLiveCheck(true);
    });
    updateRideTypeUI();

    state.acHandles.ref = TP.Autocomplete.attach($('refText'), {
      getAnchor: function () { return suggestionAnchor('ref'); },
      onSelect: function (item) { state.refPick = item; scheduleLiveCheck(true); }
    });
    state.acHandles.dest = TP.Autocomplete.attach($('destText'), {
      getAnchor: function () { return suggestionAnchor('dest'); },
      onSelect: function (item) { state.destPick = item; scheduleLiveCheck(true); }
    });
    state.acHandles.zone = TP.Autocomplete.attach($('zoneText'), {
      zone: true,
      getAnchor: function () { return suggestionAnchor('zone'); },
      onSelect: function (item) {
      // v1.17.1 – il pick singolo vale solo se il campo contiene una sola zona;
      // con più zone si lascia risolvere l'intero testo a resolveZonesDetailed.
      state.zonePick = (item && zoneTextParts($('zoneText').value).length <= 1) ? item : null;
      scheduleLiveCheck(true);
    } });

    ['refText', 'destText', 'zoneText'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        if (id === 'refText') {
          state.refPick = null;
          if (state.destPick) state.destPick = null;
          if (state.acHandles.dest) state.acHandles.dest.cancel();
        }
        if (id === 'destText') state.destPick = null;
        if (id === 'zoneText') state.zonePick = null;
        if (!$('errorBox').hidden) clearError();
        scheduleLiveCheck(true);
      });
      $(id).addEventListener('blur', function () { quietResolveOnBlur(id); });
    });
    ['bikeType', 'difficulty', 'distanceKm'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        if (id === 'difficulty') updateFormHints();
        if (!$('errorBox').hidden) clearError();
        scheduleLiveCheck(true);
      });
      $(id).addEventListener('change', function () {
        if (id === 'difficulty') updateFormHints();
        scheduleLiveCheck(true);
      });
    });
    $('distanceKm').addEventListener('blur', function () {
      var v = Number($('distanceKm').value.replace(',', '.'));
      var lim = TP.Units.limits();
      if (isFinite(v) && $('distanceKm').value !== '') {
        if (v < lim.min) $('distanceKm').value = displayDistStr(lim.min);
        if (v > lim.max) $('distanceKm').value = displayDistStr(lim.max);
        scheduleLiveCheck(true);
      }
    });

    $('btnCopyBtc').addEventListener('click', function () { copyAddress(CFG.btcAddress, 'btnCopyBtc', 'copyFeedback', 'btcAddress'); });
    $('btnCopyLn').addEventListener('click', function () { copyAddress(CFG.lightningAddress, 'btnCopyLn', 'copyFeedbackLn', 'lnAddress'); });
    // v1.18.3 – pulsanti copia nella sezione donazioni della guida rapida (EN e IT)
    [
      ['btnGuideCopyBtcEn', 'guideCopyFeedbackEn', 'guideBtcAddressEn', CFG.btcAddress],
      ['btnGuideCopyLnEn', 'guideCopyFeedbackLnEn', 'guideLnAddressEn', CFG.lightningAddress],
      ['btnGuideCopyBtcIt', 'guideCopyFeedbackIt', 'guideBtcAddressIt', CFG.btcAddress],
      ['btnGuideCopyLnIt', 'guideCopyFeedbackLnIt', 'guideLnAddressIt', CFG.lightningAddress]
    ].forEach(function (row) {
      var btn = $(row[0]);
      if (btn) btn.addEventListener('click', function () { copyAddress(row[3], row[0], row[1], row[2]); });
    });

    // primo controllo di compatibilità con i valori precompilati
    scheduleLiveCheck(true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  TP.App = {
    runGeneration: runGeneration,
    _presentResult: presentResult,
    _state: state,
    _fallbackCopy: fallbackCopy,
    _renderNotices: renderNotices,
    _guideFocusables: guideFocusables,
    _resetHome: resetHome,
    _updateFormHints: updateFormHints,
    _showScaleLimitError: showScaleLimitError,
    _showNoCleanLoopError: showNoCleanLoopError,
    _loadCompatibleResult: loadCompatibleResult,
    _importItineraryFile: importItineraryFile,
    _exportItineraryText: serializeCurrentItinerary,
    _buildItinerarySnapshot: buildItineraryExportSnapshot,
    _populateFormFromImported: populateFormFromImported,
    _applyScaleSuggestion: applyScaleSuggestion,
    _getSelectedScales: getSelectedScales,
    _resetScaleFlagsToBike: resetScaleFlagsToBike
  };
})();
