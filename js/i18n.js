/* ============================================================
   Trackable Path v1.41.0 – internazionalizzazione (EN default, IT)
   Dizionario unico: ogni modulo registra le proprie chiavi con TP.I18N.add().
   - lingua salvata in localStorage['tp-lang'] ('en' | 'it'), default 'en'
   - indipendente dalle unità di misura e dal tema (nessuna chiave condivisa)
   - t(key, params) con interpolazione {nome}
   - applyStatic() traduce gli elementi con data-i18n / data-i18n-html / data-i18n-*
   - setLang(lang) salva, fa scorrere il cursore e ricarica (opzione { reload: false } per i test)
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  var DICT = {};
  var current = null;
  var listeners = [];

  function add(dict) {
    Object.keys(dict || {}).forEach(function (k) { DICT[k] = dict[k]; });
  }

  function getLang() {
    if (current === 'en' || current === 'it') return current;
    var lang = 'en';
    try {
      var s = localStorage.getItem('tp-lang');
      if (s === 'it' || s === 'en') lang = s;
    } catch (e) { /* file:// / privacy */ }
    if (lang === 'en' && document.documentElement) {
      var attr = document.documentElement.getAttribute('data-lang');
      if (attr === 'it' || attr === 'en') lang = attr;
    }
    current = lang;
    return current;
  }

  function interpolate(str, vars) {
    if (!vars) return str;
    return str.replace(/\{(\w+)\}/g, function (m, k) {
      return (vars[k] !== undefined && vars[k] !== null) ? String(vars[k]) : m;
    });
  }

  function t(key, vars) {
    var entry = DICT[key];
    if (!entry) return key;
    var lang = getLang();
    var s = entry[lang];
    if (s === undefined || s === null) s = entry.en;
    if (s === undefined || s === null) return key;
    return interpolate(String(s), vars);
  }

  function has(key) { return !!DICT[key]; }

  function applyStatic(root) {
    var doc = root || document;
    if (!doc || !doc.querySelectorAll) return;
    var lang = getLang();
    var nodes = doc.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var k = nodes[i].getAttribute('data-i18n');
      if (has(k)) nodes[i].textContent = t(k);
    }
    var htmls = doc.querySelectorAll('[data-i18n-html]');
    for (var j = 0; j < htmls.length; j++) {
      var kh = htmls[j].getAttribute('data-i18n-html');
      if (has(kh)) htmls[j].innerHTML = t(kh);
    }
    var attrs = [
      ['data-i18n-placeholder', 'placeholder'],
      ['data-i18n-title', 'title'],
      ['data-i18n-aria-label', 'aria-label'],
      ['data-i18n-content', 'content']
    ];
    attrs.forEach(function (pair) {
      var list = doc.querySelectorAll('[' + pair[0] + ']');
      for (var n = 0; n < list.length; n++) {
        var ka = list[n].getAttribute(pair[0]);
        if (has(ka)) list[n].setAttribute(pair[1], t(ka));
      }
    });
    // Titolo pagina e selettore lingua segmentato (IT | EN)
    try { document.title = t('meta.title'); } catch (e) { /* ignora */ }
    var langBtns = doc.querySelectorAll('.lang-btn');
    for (var lb = 0; lb < langBtns.length; lb++) {
      var lo = langBtns[lb].getAttribute('data-lang-opt');
      var active = (lo === lang);
      langBtns[lb].setAttribute('aria-pressed', active ? 'true' : 'false');
      var lbl = t(lo === 'it' ? 'nav.lang.itLabel' : 'nav.lang.enLabel');
      langBtns[lb].setAttribute('title', lbl);
      langBtns[lb].setAttribute('aria-label', lbl);
      langBtns[lb].setAttribute('lang', lo);
    }
    // Tema: etichette dei segmenti aggiornate in base al tema corrente
    var themeBtns = doc.querySelectorAll('.theme-btn');
    for (var tbi = 0; tbi < themeBtns.length; tbi++) {
      var to = themeBtns[tbi].getAttribute('data-theme-opt');
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      var tActive = (to === 'dark') === dark;
      themeBtns[tbi].setAttribute('aria-pressed', tActive ? 'true' : 'false');
      var tlbl = t(to === 'dark' ? 'nav.theme.dark' : 'nav.theme.light');
      themeBtns[tbi].setAttribute('title', tlbl);
      themeBtns[tbi].setAttribute('aria-label', tlbl);
    }
  }

  var RELOAD_DELAY_MS = 170;
  function reloadSoon() {
    setTimeout(function () { try { window.location.reload(); } catch (e) { /* ignora */ } }, RELOAD_DELAY_MS);
  }

  function setLang(lang, opts) {
    if (lang !== 'en' && lang !== 'it') return false;
    current = lang;
    try { localStorage.setItem('tp-lang', lang); } catch (e) { /* ignora */ }
    if (document.documentElement) {
      document.documentElement.setAttribute('lang', lang);
      document.documentElement.setAttribute('data-lang', lang);
    }
    if (TP.CONFIG && typeof TP.CONFIG.applyLanguage === 'function') TP.CONFIG.applyLanguage(lang);
    // Le unità NON cambiano: onLanguageChange aggiorna solo le etichette del selettore unità
    if (TP.Units && typeof TP.Units.onLanguageChange === 'function') TP.Units.onLanguageChange(lang);
    applyStatic(document);
    listeners.forEach(function (fn) { try { fn(lang); } catch (e) { /* ignora */ } });
    if (!opts || opts.reload !== false) reloadSoon();
    return true;
  }

  function bindLangSwitch() {
    var btns = document.querySelectorAll('.lang-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        var target = this.getAttribute('data-lang-opt');
        if (target === getLang()) return;
        setLang(target);
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindLangSwitch);
  else bindLangSwitch();

  function toggle() {
    var target = getLang() === 'en' ? 'it' : 'en';
    return setLang(target);
  }

  function onChange(fn) { if (typeof fn === 'function') listeners.push(fn); }

  /* ============================================================
     Dizionario base: testi statici dell'interfaccia e della guida
     ============================================================ */
  add({
    'meta.title': { en: 'Trackable Path – Custom bike itineraries', it: 'Trackable Path – Itinerari in bici su misura' },
    'meta.description': {
      en: 'Trackable Path: build custom cycling itineraries (loops and one-way, gravel, road, MTB) with elevation profile, GPX track and interactive map.',
      it: 'Trackable Path: genera itinerari in bicicletta su misura (anelli e solo andata, gravel, strada, mtb) con profilo altimetrico, traccia GPX e mappa.'
    },
    'nav.tagline': { en: 'Custom cycling itineraries, made to be ridden', it: 'Itinerari in bicicletta su misura, da vivere davvero' },
    'nav.creditTitle': { en: 'Visit Ya³c\'s GitHub profile', it: 'Visita il profilo GitHub di Ya³c' },
    'nav.home': { en: 'Back to start', it: 'Torna alla schermata iniziale' },
    'nav.guide': { en: 'Quick guide', it: 'Guida rapida' },
    'nav.theme.group': { en: 'Theme', it: 'Tema' },
    'nav.theme.toDark': { en: 'Switch to dark theme', it: 'Passa al tema scuro' },
    'nav.theme.toLight': { en: 'Switch to light theme', it: 'Passa al tema chiaro' },
    'nav.theme.dark': { en: 'Dark theme', it: 'Tema scuro' },
    'nav.theme.light': { en: 'Light theme', it: 'Tema chiaro' },
    'nav.lang.group': { en: 'Language', it: 'Lingua' },
    'nav.lang.itLabel': { en: 'Italian', it: 'Italiano' },
    'nav.lang.enLabel': { en: 'English', it: 'Inglese' },
    'nav.langSwitch.it': { en: 'Switch to Italian', it: 'Passa all\'italiano' },
    'nav.langSwitch.en': { en: 'Switch to English', it: 'Passa all\'inglese' },
    'nav.units.group': { en: 'Units of measurement', it: 'Unità di misura' },
    'nav.units.metric': { en: 'Metric: kilometres and metres', it: 'Metrico: chilometri e metri' },
    'nav.units.imperial': { en: 'Imperial: miles and feet', it: 'Imperiale: miglia e piedi' },

    'form.eyebrow': { en: 'Plan', it: 'Pianifica' },
    'form.title': { en: 'Your next ride', it: 'Il tuo prossimo giro' },
    'form.lead': { en: 'Choose start, finish, area and character of the route: we\'ll take care of the rest.', it: 'Scegli partenza, arrivo, zona e carattere del percorso: al resto pensiamo noi.' },
    'form.ref.label': { en: 'Start and finish point', it: 'Punto di partenza e arrivo' },
    'form.ref.labelPoint': { en: 'Start point', it: 'Punto di partenza' },
    'form.ref.placeholder': { en: 'E.g. Via Roma 10, Bologna', it: 'Es. Via Roma 10, Bologna' },
    'form.ref.placeholderPoint': { en: 'E.g. Cologna Veneta or Via Roma 10, Bologna', it: 'Es. Cologna Veneta oppure Via Roma 10, Bologna' },
    'form.dest.label': { en: 'Finish point', it: 'Punto di arrivo' },
    'form.dest.placeholder': { en: 'E.g. Este (PD) or Via Roma 10, Padova', it: 'Es. Este (PD) oppure Via Roma 10, Padova' },
    'form.dest.hint': { en: 'For an itinerary with different start and finish, choose «One way» as ride type.', it: 'Per un itinerario con partenza e arrivo diversi scegli «Solo andata» come tipo di giro.' },
    'form.zone.label': { en: 'Area of interest', it: 'Zona di interesse' },
    'form.zone.opt': { en: '(optional)', it: '(opzionale)' },
    'form.zone.placeholder': { en: 'E.g. Colli Berici, Bologna historic centre', it: 'Es. Colli Berici, centro storico di Bologna' },
    'form.zone.hint': { en: 'You can enter several areas separated by «and» or a comma, or descriptive areas such as «Bologna historic centre». The order in which you type them is not a visit order: the route may cross them in a different order.', it: 'Puoi indicare più zone separate da «e» o da una virgola, oppure aree descrittive come «centro storico di Bologna». L\'ordine di digitazione non è un ordine di visita: il percorso può attraversarle in un ordine diverso.' },
    'form.bike.label': { en: 'Bike type', it: 'Tipo di bici' },
    'form.bike.hint': { en: 'Choose a preset bike or «Custom…» to create one of your own.', it: 'Scegli una bici preimpostata oppure «Personalizzata…» per crearne una su misura.' },
    'form.bike.custom': { en: 'Custom…', it: 'Personalizzata…' },
    'form.bike.customNamed': { en: 'Custom: {name} (unpaved {range})…', it: 'Personalizzata: {name} (sterrato {range})…' },
    'form.custom.nameLabel': { en: 'Bike name', it: 'Nome della bici' },
    'form.custom.opt': { en: '(optional)', it: '(facoltativo)' },
    'form.custom.namePlaceholder': { en: 'E.g. My bike', it: 'Es. La mia bici' },
    'form.custom.pctLabel': { en: 'Ideal unpaved', it: 'Sterrato ideale' },
    'form.custom.save': { en: 'Save custom bike', it: 'Salva bici personalizzata' },
    'form.distance.label': { en: 'Desired distance', it: 'Distanza desiderata' },
    'form.difficulty.label': { en: 'Desired elevation', it: 'Dislivello desiderato' },
    'form.ride.label': { en: 'Ride type', it: 'Tipo di giro' },
    'form.cleanSpurs.label': { en: 'Remove out-and-back spurs', it: 'Pulizia manici' },
    'form.cleanSpurs.hint': { en: 'Removes avoidable retraced sections from loops; if needed it prefers a loop without out-and-back sections even outside the requested distance, with a notice, and if no clean loop exists it asks whether to regenerate without the option. If an access spur is unavoidable (e.g. dead-end road), it warns you.', it: 'Elimina i tratti di andata e ritorno evitabili negli anelli; se serve preferisce un anello senza andate e ritorno anche fuori dalla distanza richiesta, con un avviso, e se non esiste un anello pulito chiede se rigenerare senza l\'opzione. Se un accesso è inevitabile (es. strada cieca), lo segnala.' },
    'form.generate': { en: 'Generate route', it: 'Genera itinerario' },
    'form.generating': { en: 'Generating route…', it: 'Generazione in corso…' },
    'form.hint': { en: 'Internet connection required · normally 20–40 seconds, a few minutes over 200 km · no installation', it: 'Serve la connessione a internet · di norma 20–40 secondi, qualche minuto oltre 200 km · nessuna installazione' },
    'progress.start': { en: 'Starting…', it: 'Avvio…' },
    'progress.note': { en: 'Building a route that matches distance, elevation, surface and flow.', it: 'Sto costruendo un percorso che rispetti distanza, dislivello, fondo e scorrevolezza.' },
    'output.aria': { en: 'Route result', it: 'Risultato dell\'itinerario' },
    'empty.title': { en: 'Your itinerary will appear here', it: 'Qui nascerà il tuo itinerario' },
    'empty.textHtml': {
      en: 'Set your ride details and press <strong>Generate route</strong>: you\'ll get a description, main waypoints, surface and difficulty with an interactive elevation profile, interactive map, GPX, KML and TCX tracks.',
      it: 'Imposta i dati del giro e premi <strong>Genera itinerario</strong>: otterrai descrizione, passaggi principali, fondo e difficoltà con profilo altimetrico interattivo, mappa interattiva, traccia GPX, KML e TCX.'
    },
    'empty.pillsAria': { en: 'What you get', it: 'Cosa ottieni' },
    'empty.pill.desc': { en: 'Description', it: 'Descrizione' },
    'empty.pill.wps': { en: 'Waypoints every 5–10 km', it: 'Passaggi ogni 5–10 km' },
    'empty.pill.surface': { en: 'Surface & difficulty', it: 'Fondo e difficoltà' },
    'empty.pill.chart': { en: 'Elevation profile', it: 'Grafico altimetrico' },
    'empty.pill.map': { en: 'Interactive map (+ PNG)', it: 'Mappa interattiva (+ PNG)' },
    'empty.pill.gpx': { en: 'GPX, KML and TCX', it: 'GPX, KML e TCX' },
    'empty.pill.track': { en: 'GPX track every 10 m', it: 'Traccia GPX ogni 10 m' },
    'empty.pill.ride': { en: 'Loop or One way', it: 'Anello o Solo andata' },
    'report.sec1': { en: 'Route description', it: 'Descrizione del giro' },
    'report.sec2': { en: 'Main waypoints', it: 'Passaggi principali' },
    'report.sec3': { en: 'Surface and difficulty', it: 'Tipo di fondo e difficoltà' },
    'report.sec4': { en: 'Route map', it: 'Mappa del percorso' },
    'report.sec5': { en: 'GPX, KML and TCX tracks', it: 'Tracce GPX, KML e TCX' },
    'footer.credits': {
      en: 'Trackable Path v1.41.0 · Map data © OpenStreetMap contributors and providers shown on the map · Routes: BRouter · Distances: OSRM · Turn cues: Valhalla · Places: Nominatim, Open-Meteo, Photon, BigDataCloud · Interactive map: Leaflet',
      it: 'Trackable Path v1.41.0 · Dati mappa © OpenStreetMap contributors e fornitori indicati sulla mappa · Percorsi: BRouter · Distanze: OSRM · Indicazioni: Valhalla · Luoghi: Nominatim, Open-Meteo, Photon, BigDataCloud · Mappa interattiva: Leaflet'
    },
    'footer.support': { en: 'Support the project:', it: 'Sostieni il progetto:' },
    'footer.btc': { en: 'Bitcoin (BTC):', it: 'Bitcoin (BTC):' },
    'footer.lightning': { en: 'Lightning Network:', it: 'Lightning Network:' },
    'footer.copyBtc': { en: 'Copy Bitcoin address', it: 'Copia indirizzo Bitcoin' },
    'footer.copyLn': { en: 'Copy Lightning address', it: 'Copia indirizzo Lightning' },
    'footer.copied': { en: 'Copied to clipboard', it: 'Copiato negli appunti' },
    'footer.copyFailed': { en: 'Copy failed: address selected, press Ctrl+C', it: 'Copia non riuscita: indirizzo selezionato, premi Ctrl+C' },
    'guide.eyebrow': { en: 'Quick guide · v1.41.0', it: 'Guida rapida · v1.41.0' },
    'guide.title': { en: 'How to use Trackable Path', it: 'Come usare Trackable Path' },
    'guide.close': { en: 'Close the guide', it: 'Chiudi la guida' },
    'guide.ok': { en: 'Got it', it: 'Ho capito' }
  });

  TP.I18N = {
    add: add,
    t: t,
    has: has,
    getLang: getLang,
    setLang: setLang,
    toggle: toggle,
    onChange: onChange,
    applyStatic: applyStatic,
    _dict: DICT
  };

  // Applica subito i testi statici (gli script sono in fondo al body: il DOM è pronto)
  try { applyStatic(document); } catch (e) { /* ignora */ }
})();
