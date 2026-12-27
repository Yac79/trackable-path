/* ============================================================
   Trackable Path v1.41.0 – configurazione
   Endpoint, profili bici, bici personalizzata, fasce di difficoltà, pesi.
   ============================================================ */
(function () {
  'use strict';

  window.TP = window.TP || {};

  TP.CONFIG = {
    version: '1.41.0',
    appName: 'Trackable Path',
    author: { name: 'Ya³c', github: 'https://github.com/Yac79' },
    btcAddress: 'bc1qegh76fj6e7jew4vuvt2ga0ugmu3yzqmtxjuxnk',
    lightningAddress: 'albatross@cake.cash',

    /* Servizi online (nessuna chiave richiesta) */
    services: {
      nominatim: 'https://nominatim.openstreetmap.org/search',
      photon: 'https://photon.komoot.io',
      openMeteoGeo: 'https://geocoding-api.open-meteo.com/v1/search',
      bigDataCloud: 'https://api.bigdatacloud.net/data/reverse-geocode-client',
      valhallaHeight: 'https://valhalla1.openstreetmap.de/height',
      valhallaBase: 'https://valhalla1.openstreetmap.de',
      brouter: 'https://brouter.de/brouter',
      osrmTable: 'https://routing.openstreetmap.de/routed-bike/table/v1/driving',
      osrmRoute: 'https://routing.openstreetmap.de/routed-bike/route/v1/driving',
      osmWays: 'https://api.openstreetmap.org/api/0.6/ways' // v1.22.0 – tag mtb:scale per le way del fallback
    },

    /* Tempi di attesa tra chiamate allo stesso servizio (ms), timeout e retry */
    timing: {
      nominatimInterval: 1150,      // regola d'uso Nominatim: max 1 richiesta/secondo
      nominatimTimeout: 12000,
      photonInterval: 1000,
      photonTimeout: 15000,
      photonSearchTimeout: 7000,
      photonSuggestTimeout: 2200,   // usato come riserva durante la digitazione
      photonCooldownMs: 60000,      // se Photon non risponde, si sospende per 60 s
      bdcInterval: 120,
      bdcTimeout: 8000,
      openMeteoInterval: 150,
      openMeteoTimeout: 6000,
      openMeteoSearchTimeout: 5000,
      brouterInterval: 1000,          // v1.19.0 – spaziatura base chiamate BRouter (meno 403/rate-limit)
      brouterRateLimitIntervalMs: 2000, // v1.21.0 – tetto della spaziatura adattiva dopo 403/429
      brouterRateLimitStepMs: 500,      // v1.21.0 – incremento spaziatura dopo un 403/429
      brouterRateLimitDelaysMs: [2000, 3000], // v1.21.0 – pause crescenti prima dei retry su 403/429
      brouterTimeout: 7000,
      brouterRetryDelayMs: 1500,      // pausa base per 5xx/rete/risposta non valida
      brouterRetryDelaysMs: [1500, 3000], // v1.21.0 – due retry con pausa crescente su errori di servizio
      brouter400RetryDelayMs: 1200,   // v1.21.0 – un retry breve su HTTP 400 prima di scartare il candidato
      fallbackCooldownMs: 90000,      // v1.19.0 – cooldown BRouter dopo errore di servizio (90 s)
      osrmInterval: 200,
      osrmTimeout: 25000,
      valhallaTimeout: 12000,
      valhallaTraceTimeout: 15000,     // v1.41.0 – indicazioni di svolta (trace_route) sulla traccia finale
      osmInterval: 250,               // v1.22.0 – spaziatura richieste tag OSM (solo fallback MTB)
      osmTimeout: 8000,               // v1.22.0 – timeout richiesta tag OSM
      retries: 2,
      retryBaseDelay: 1400,
      tileTimeout: 14000
    },

    /* Mappa: sorgenti tile in ordine di preferenza (tutte con CORS aperto) */
    tileSources: [
      {
        id: 'esri-street',
        label: 'Esri World Street Map',
        maxZoom: 18,
        url: function (z, x, y) {
          return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/' + z + '/' + y + '/' + x;
        },
        leafletUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap contributors'
      },
      {
        id: 'opentopomap',
        label: 'OpenTopoMap',
        maxZoom: 16,
        url: function (z, x, y) {
          return 'https://a.tile.opentopomap.org/' + z + '/' + x + '/' + y + '.png';
        },
        leafletUrl: 'https://a.tile.opentopomap.org/{z}/{x}/{y}.png',
        attribution: '© OpenTopoMap (CC-BY-SA) · © OpenStreetMap contributors'
      },
      {
        id: 'osm',
        label: 'OpenStreetMap',
        maxZoom: 18,
        url: function (z, x, y) {
          return 'https://tile.openstreetmap.org/' + z + '/' + x + '/' + y + '.png';
        },
        leafletUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '© OpenStreetMap contributors'
      }
    ],

    /* Mappa (v1.23.0): modalità satellite e ibrida. Esri World Imagery è il
       fondale fotografico; mapLabelOverlay aggiunge nomi e confini sopra le
       immagini nella sola modalità Ibrida. Stesso limite zoom della mappa. */
    satelliteTiles: [
      {
        id: 'esri-imagery',
        label: 'Esri World Imagery',
        maxZoom: 18,
        url: function (z, x, y) {
          return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + y + '/' + x;
        },
        leafletUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles © Esri — Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community'
      }
    ],
    mapLabelOverlay: {
      id: 'esri-labels',
      label: 'Esri World Boundaries and Places',
      maxZoom: 18,
      url: function (z, x, y) {
        return 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/' + z + '/' + y + '/' + x;
      },
      leafletUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Labels © Esri, HERE, Garmin, © OpenStreetMap contributors, GIS user community'
    },

    /* Compatibilità zona / distanza / dislivello (avvisi) */
    feasibility: {
      roadFactor: 1.15,          // fattore strada stimato sulle distanze in linea d'aria
      potentialFactor: 2.0,      // dislivello ottenibile stimato = fattore × rilievo (quota max − quartile basso)
      terrainWarnRatio: 0.75,    // avviso se il potenziale stimato < soglia minima richiesta × questo fattore
      suggestMargin: 1.03,       // margine di sicurezza sul suggerimento di distanza
      maxZones: 5,
      surfaceMarginPp: 3,        // di quanto lo sterrato può superare la tolleranza della bici prima dell'avviso (punti %)
      surfaceMinKm: 1.5          // sterrato minimo (km) perché scatti l'avviso «Fondo poco adatto alla bici»
    },

    /* Filtro dislivello del motore di riserva (v1.19.1): isteresi sulle quote
       ricampionate per avvicinare il D+ al "filtered ascend" di BRouter. */
    fallbackAscent: {
      resampleM: 10,
      thresholdM: 10
    },

    /* Difficoltà MTB nel motore di riserva (v1.22.0): le way OSM del percorso
       finale (Valhalla edge.way_id) vengono lette in un'unica richiesta batch
       (a blocchi di maxWaysPerRequest) per ricavare mtb:scale. */
    fallbackMtbScale: {
      maxWaysPerRequest: 200
    },

    /* Grafico altimetrico: tratti di massima pendenza e zoom */
    chart: {
      steepWindowM: 200,         // finestra (m) per il calcolo della pendenza media (tratti e tooltip)
      steepMinSlopePct: 5,       // soglia minima (%) perché un tratto sia evidenziato
      steepMaxSegments: 3,       // numero massimo di tratti evidenziati (non sovrapposti)
      zoomMinSpanKm: 0.5         // ampiezza minima della finestra di zoom (km)
    },

    /* Tipi di giro */
    rideTypes: {
      loop: { label: 'Anello', short: 'Anello', fileSlug: 'anello', description: 'Anello' },
      point: { label: 'Solo andata', short: 'Solo andata', fileSlug: 'andata', description: 'Solo andata' }
    },

    /* Profili bici: profilo BRouter, preferenze di fondo del valutatore e testi.
       surfaceMode 'paved'  → lo sterrato ideale va da 0 a idealUnpaved[1] (tolleranza massima).
       surfaceMode 'unpaved' → lo sterrato ideale è la fascia [idealUnpaved[0], idealUnpaved[1]].
       durationFactor moltiplica il tempo stimato (E-bike −15%, Cicloturismo +10% per il carico). */
    profiles: {
      corsa: {
        label: 'Bici da corsa',
        brouterProfile: 'fastbike-lowtraffic',
        surfaceMode: 'paved',
        idealUnpaved: [0.0, 0.0],
        durationFactor: 1.0,
        phrase: 'in bici da corsa',
        note: 'Fondo scorrevole, adatto a bici da corsa.',
        description: 'asfalto e strade scorrevoli, nessuno sterrato',
        allowedScales: []
      },
      road: {
        label: 'Bici da strada',
        brouterProfile: 'fastbike-lowtraffic',
        surfaceMode: 'paved',
        idealUnpaved: [0.0, 0.06],
        durationFactor: 1.0,
        phrase: 'in bici da strada',
        note: 'Fondo scorrevole, adatto a bici da strada.',
        description: 'asfalto e strade poco trafficate',
        allowedScales: []
      },
      touring: {
        label: 'Bici da cicloturismo',
        brouterProfile: 'trekking',
        surfaceMode: 'paved',
        idealUnpaved: [0.0, 0.12],
        durationFactor: 1.10,
        phrase: 'in bici da cicloturismo',
        note: 'Fondo adatto a una bici da cicloturismo, con eventuali tratti sterrati facili.',
        description: 'strade comode e sterrati facili, tempo +10% per il carico',
        allowedScales: []
      },
      city: {
        label: 'City / Trekking',
        brouterProfile: 'trekking',
        surfaceMode: 'paved',
        idealUnpaved: [0.0, 0.18],
        durationFactor: 1.0,
        phrase: 'city/trekking',
        note: 'Fondo comodo, adatto a city bike e trekking.',
        description: 'strade comode, ciclabili e asfalto',
        allowedScales: []
      },
      ebike: {
        label: 'E-bike / Pedelec',
        brouterProfile: 'trekking',
        surfaceMode: 'paved',
        idealUnpaved: [0.0, 0.18],
        durationFactor: 0.85,
        phrase: 'in e-bike',
        note: 'Fondo comodo, adatto a e-bike e pedalata assistita.',
        description: 'come City / Trekking, tempo stimato −15% per l\'assistenza elettrica',
        allowedScales: ['S0']
      },
      allroad: {
        label: 'All-road / Gravel leggero',
        brouterProfile: 'gravel',
        surfaceMode: 'paved',
        idealUnpaved: [0.0, 0.40],
        durationFactor: 1.0,
        phrase: 'in all-road',
        note: 'Fondo misto asfalto/sterrato leggero, adatto a bici all-road.',
        description: 'asfalto e sterrati leggeri',
        allowedScales: ['S0']
      },
      gravel: {
        label: 'Gravel',
        brouterProfile: 'gravel',
        surfaceMode: 'unpaved',
        idealUnpaved: [0.25, 0.65],
        durationFactor: 1.0,
        phrase: 'gravel',
        note: 'Buona presenza di sterrato: adatto a gomme gravel.',
        noteLow: 'Fondo in prevalenza asfaltato: percorso gravel scorrevole, con tratti sterrati dove presenti.',
        description: 'sterrato, ghiaia e strade secondarie',
        allowedScales: ['S0', 'S1']
      },
      mtb: {
        label: 'Mountain bike',
        brouterProfile: 'mtb',
        surfaceMode: 'unpaved',
        idealUnpaved: [0.40, 0.85],
        durationFactor: 1.0,
        phrase: 'in mountain bike',
        note: 'Fondo con buona presenza di sterrato: adatto a mountain bike.',
        noteLow: 'Fondo in prevalenza asfaltato: percorso comunque adatto a una mountain bike.',
        description: 'sterrato, sentieri e boschi',
        allowedScales: ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6']
      },
      mtb_trail: {
        label: 'MTB Trail / Enduro',
        brouterProfile: 'mtb',
        surfaceMode: 'unpaved',
        idealUnpaved: [0.60, 0.90],
        durationFactor: 1.0,
        phrase: 'in mountain bike trail/enduro',
        note: 'Percorso su sterrati e sentieri: adatto a MTB trail/enduro.',
        noteLow: 'Poco sterrato per una MTB trail/enduro: percorso più scorrevole del previsto.',
        description: 'sentieri, boschi e sterrati tecnici',
        allowedScales: ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6']
      }
    },

    /* Ordine di visualizzazione delle bici nel menu */
    profileOrder: ['corsa', 'road', 'touring', 'city', 'ebike', 'allroad', 'gravel', 'mtb', 'mtb_trail'],

    /* Difficoltà: dislivello positivo (m) per km di percorso (filtro altimetrico BRouter) */
    difficulty: {
      facile: { label: 'Facile', min: 0, max: 3.0, target: 1.8 },
      medio: { label: 'Medio', min: 3.0, max: 6.0, target: 4.5 },
      impegnativo: { label: 'Impegnativo', min: 6.0, max: 11.0, target: 8.0 },
      molto_impegnativo: { label: 'Molto impegnativo', min: 11.0, max: 18.0, target: 13.0 }
    },

    /* Parametri del generatore di percorsi */
    planner: {
      tolerance: 0.15,              // ±15%: tolleranza massima sulla distanza
      comfortTolerance: 0.10,       // oltre ±10% si mostra l'avviso di tolleranza estesa
      cleanRetraceKm: 0.30,         // rientro massimo (km) perché un anello sia "pulito" (Pulizia manici OFF)
      cleanRetraceStrictKm: 0.08,   // soglia severa con «Pulizia manici» attiva (~80 m; gruppi minimi 80 m)
      retraceExtraMax: 6,           // valutazioni extra (Pulizia manici OFF)
      retraceStrictExtraMax: 10,    // valutazioni extra con «Pulizia manici» attiva
      retraceRecoveryMax: 20,       // v1.17.0 – valutazioni extra di rigenerazione (ON) se non c'è ancora un anello pulito
      retraceRecoveryMinFactor: 0.62, // finestra OSRM per i candidati rigenerati (frazione della distanza)
      retraceRecoveryMaxFactor: 1.32,
      cleanPriorityMinFactor: 0.50, // v1.28.0 – con Pulizia manici attiva un anello pulito vale anche fuori dal ±15% (fascia 50–150%)
      cleanPriorityMaxFactor: 1.50,
      cleanRescueMax: 30,           // v1.28.0 - valutazioni extra di «soccorso pulito» quando manca un anello senza manici
      scaleRejectExtraMax: 6,       // v1.32.0 - valutazioni extra dopo la prima reiezione del limite S (evita ricerche interminabili)
      searchBudgetMs: 120000,       // v1.32.0 - tetto di tempo per la ricerca candidati (anelli fino a 100 km)
      searchBudgetMaxMs: 240000,    // v1.32.0 - tetto di tempo a 300 km (interpolato linearmente oltre 100 km)
      quickSearchBudgetMs: 45000,   // v1.32.0 - tetto per tentativo di ricerca rapida (distanza compatibile con S)
      minDistanceKm: 15,
      maxDistanceKm: 300,
      sectors: 16,                  // settori angolari di 22.5°
      ringFactors: [0.18, 0.27, 0.36], // raggi degli anelli in funzione della distanza target
      zoneGridCells: 8,             // griglia (celle per lato) dentro ogni zona per cercare punti collinari
      zoneHillAnchors: 8,           // appoggi collinari massimi per zona (scelti per quota)
      minAnchors: 2,
      maxAnchors: 9,
      screenMinFactor: 0.72,        // finestra larga di pre-screening (stima OSRM)
      screenMaxFactor: 1.18,        // copre ±15% + margine tra stima OSRM e rotta reale
      evaluateBatch: 14,            // candidati principali valutati col router reale prima di potersi fermare
      evaluateMinValid: 4,          // validi sufficienti per fermarsi (dopo evaluateBatch)
      evaluateEarlyBatch: 10,       // uscita rapida: dopo almeno N valutazioni...
      evaluateEarlyValid: 4,        // ...con almeno M anelli validi...
      evaluateEarlyScore: 71,       // ...e un punteggio già buono
      evaluateMax: 28,              // tetto massimo di valutazioni reali (incluse riparazioni)
      waypointIdealGapKm: 8.2,      // spaziatura ideale dei passaggi principali
      waypointMinGapKm: 5,
      waypointMaxGapKm: 10,
      geometrySimplifyStepM: 25,    // passo di campionamento per l'analisi geometrica
      brouterResumeDelaysMs: [3000, 5000], // v1.21.0 – riprese automatiche BRouter (con cache) prima del fallback
      /* Solo andata (A→B) */
      pointStations: [0.2, 0.4, 0.6, 0.8], // stazioni lungo la direttrice A→B
      pointLateralFactors: [0.09, 0.18, 0.28], // scostamenti laterali (frazione della distanza target)
      pointMinProgressGap: 0.05,    // avanzamento minimo (frazione della direttrice) tra appoggi consecutivi
      pointMaxCorridorAnchors: 40,
      pointHillAnchors: 6,
      pointEvaluateBatch: 10,
      pointEvaluateMinValid: 3,
      pointEvaluateEarlyBatch: 6,
      pointEvaluateEarlyValid: 2,
      pointEvaluateEarlyScore: 70,
      pointEvaluateMax: 20
    },

    /* Pesi del punteggio finale (somma = 100) */
    weights: {
      distance: 12,
      elevation: 22,
      zone: 18,
      surface: 14,
      traffic: 12,
      quiet: 6,
      geometry: 16
    },

    /* Raggi (km) per le zone descrittive senza confine amministrativo */
    zoneRadiiKm: {
      centroStorico: 1.4,
      centro: 2.4,
      dintorni: 6.0,
      fallback: 2.5
    },

    /* Luoghi noti: evitano chiamate di geocodifica per i dati di esempio */
    fallbackPlaces: {
      'cologna veneta': {
        name: 'Cologna Veneta',
        lat: 45.30988,
        lon: 11.38458,
        source: 'locale'
      },
      'colli berici': {
        name: 'Colli Berici',
        lat: 45.423549,
        lon: 11.5024808,
        bbox: [11.388055, 45.516322, 11.60683, 45.332834],
        source: 'locale'
      },
      'colli euganei': {
        name: 'Colli Euganei',
        lat: 45.3106318,
        lon: 11.7100786,
        bbox: [11.6111749, 45.3936288, 11.7986291, 45.2207431],
        source: 'locale'
      }
    },

    /* Etichette italiane per l'output */
    strings: {
      directions: { CW: 'orario', CCW: 'antiorario' },
      weekdays: ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato']
    }
  };

  /* ============================================================
     Localizzazione (v1.10.0): EN default, IT
     ============================================================ */
  var RIDE_TEXT = {
    loop: {
      label: { en: 'Loop', it: 'Anello' },
      option: { en: 'Loop (A = A)', it: 'Anello (A = A)' },
      fileSlug: { en: 'loop', it: 'anello' }
    },
    point: {
      label: { en: 'One way', it: 'Solo andata' },
      option: { en: 'One way (A ≠ B)', it: 'Solo andata (A ≠ B)' },
      fileSlug: { en: 'oneway', it: 'andata' }
    }
  };
  var PROFILE_TEXT = {
    corsa: {
      label: { en: 'Road racing bike', it: 'Bici da corsa' },
      phrase: { en: 'on a road racing bike', it: 'in bici da corsa' },
      note: { en: 'Smooth surface, suitable for road racing bikes.', it: 'Fondo scorrevole, adatto a bici da corsa.' },
      description: { en: 'asphalt and fast roads, no unpaved sections', it: 'asfalto e strade scorrevoli, nessuno sterrato' }
    },
    road: {
      label: { en: 'Road bike', it: 'Bici da strada' },
      phrase: { en: 'on a road bike', it: 'in bici da strada' },
      note: { en: 'Smooth surface, suitable for road bikes.', it: 'Fondo scorrevole, adatto a bici da strada.' },
      description: { en: 'asphalt and low-traffic roads', it: 'asfalto e strade poco trafficate' }
    },
    touring: {
      label: { en: 'Touring bike', it: 'Bici da cicloturismo' },
      phrase: { en: 'on a touring bike', it: 'in bici da cicloturismo' },
      note: { en: 'Surface suitable for a touring bike, with easy unpaved sections where present.', it: 'Fondo adatto a una bici da cicloturismo, con eventuali tratti sterrati facili.' },
      description: { en: 'comfortable roads and easy unpaved sections, time +10% for the load', it: 'strade comode e sterrati facili, tempo +10% per il carico' }
    },
    city: {
      label: { en: 'City / Trekking', it: 'City / Trekking' },
      phrase: { en: 'on a city/trekking bike', it: 'city/trekking' },
      note: { en: 'Comfortable surface, suitable for city and trekking bikes.', it: 'Fondo comodo, adatto a city bike e trekking.' },
      description: { en: 'comfortable roads, cycleways and asphalt', it: 'strade comode, ciclabili e asfalto' }
    },
    ebike: {
      label: { en: 'E-bike / Pedelec', it: 'E-bike / Pedelec' },
      phrase: { en: 'on an e-bike', it: 'in e-bike' },
      note: { en: 'Comfortable surface, suitable for e-bikes and pedelecs.', it: 'Fondo comodo, adatto a e-bike e pedalata assistita.' },
      description: { en: 'same as City / Trekking, estimated time −15% for electric assistance', it: 'come City / Trekking, tempo stimato −15% per l\'assistenza elettrica' }
    },
    allroad: {
      label: { en: 'All-road / Light gravel', it: 'All-road / Gravel leggero' },
      phrase: { en: 'on an all-road bike', it: 'in all-road' },
      note: { en: 'Mixed asphalt/light gravel surface, suitable for all-road bikes.', it: 'Fondo misto asfalto/sterrato leggero, adatto a bici all-road.' },
      description: { en: 'asphalt and light gravel', it: 'asfalto e sterrati leggeri' }
    },
    gravel: {
      label: { en: 'Gravel', it: 'Gravel' },
      phrase: { en: 'gravel', it: 'gravel' },
      note: { en: 'Plenty of unpaved sections: suitable for gravel tyres.', it: 'Buona presenza di sterrato: adatto a gomme gravel.' },
      noteLow: { en: 'Mostly paved surface: smooth gravel route, with unpaved sections where present.', it: 'Fondo in prevalenza asfaltato: percorso gravel scorrevole, con tratti sterrati dove presenti.' },
      description: { en: 'unpaved roads, gravel and secondary roads', it: 'sterrato, ghiaia e strade secondarie' }
    },
    mtb: {
      label: { en: 'Mountain bike', it: 'Mountain bike' },
      phrase: { en: 'on a mountain bike', it: 'in mountain bike' },
      note: { en: 'Lots of unpaved sections: suitable for mountain bikes.', it: 'Fondo con buona presenza di sterrato: adatto a mountain bike.' },
      noteLow: { en: 'Mostly paved surface: still suitable for a mountain bike.', it: 'Fondo in prevalenza asfaltato: percorso comunque adatto a una mountain bike.' },
      description: { en: 'unpaved roads, trails and woods', it: 'sterrato, sentieri e boschi' }
    },
    mtb_trail: {
      label: { en: 'MTB Trail / Enduro', it: 'MTB Trail / Enduro' },
      phrase: { en: 'on a trail/enduro mountain bike', it: 'in mountain bike trail/enduro' },
      note: { en: 'Unpaved roads and trails: suitable for trail/enduro MTBs.', it: 'Percorso su sterrati e sentieri: adatto a MTB trail/enduro.' },
      noteLow: { en: 'Little unpaved riding for a trail/enduro MTB: smoother route than expected.', it: 'Poco sterrato per una MTB trail/enduro: percorso più scorrevole del previsto.' },
      description: { en: 'trails, woods and technical unpaved sections', it: 'sentieri, boschi e sterrati tecnici' }
    }
  };
  var DIFF_TEXT = {
    facile: { en: 'Easy', it: 'Facile' },
    medio: { en: 'Medium', it: 'Medio' },
    impegnativo: { en: 'Challenging', it: 'Impegnativo' },
    molto_impegnativo: { en: 'Very challenging', it: 'Molto impegnativo' }
  };
  function T(key, vars) {
    return (TP.I18N && TP.I18N.t) ? TP.I18N.t(key, vars) : key;
  }
  if (TP.I18N && TP.I18N.add) {
    TP.I18N.add({
      'dir.CW': { en: 'clockwise', it: 'orario' },
      'dir.CCW': { en: 'counterclockwise', it: 'antiorario' },
      'bike.menuSuffix': { en: ' — unpaved ', it: ' — sterrato ' },
      'bike.custom.defaultName': { en: 'Custom bike', it: 'Bici personalizzata' },
      'bike.custom.note': { en: 'Smooth surface, suitable for the «{name}» bike (asphalt only).', it: 'Fondo scorrevole, adatto alla bici «{name}» (solo asfalto).' },
      'bike.custom.noteBand': { en: 'Surface in line with the «{name}» bike (ideal unpaved {range}).', it: 'Fondo coerente con la bici «{name}» (sterrato ideale {range}).' },
      'bike.custom.noteLow': { en: 'More paved than expected for the «{name}» bike (ideal unpaved {range}).', it: 'Fondo più asfaltato del previsto per la bici «{name}» (sterrato ideale {range}).' },
      'bike.custom.descSolo': { en: 'asphalt, no unpaved sections', it: 'asfalto, nessuno sterrato' },
      'bike.custom.desc': { en: 'ideal unpaved {range}', it: 'sterrato ideale {range}' },
      'bike.custom.phrase': { en: 'with the «{name}» bike', it: 'con la bici «{name}»' },
      'bike.custom.routingFast': { en: 'fast, low-traffic roads', it: 'strade veloci e poco trafficate' },
      'bike.custom.routingTrekking': { en: 'comfortable roads (trekking)', it: 'strade comode (trekking)' },
      'bike.custom.routingGravel': { en: 'gravel', it: 'gravel' },
      'bike.custom.routingMtb': { en: 'off-road (MTB)', it: 'fuoristrada (MTB)' },
      'bike.custom.soloAsphalt': { en: 'Asphalt only (0% unpaved)', it: 'Solo asfalto (0% di sterrato)' },
      'bike.custom.idealBand': { en: 'Ideal range {range}', it: 'Fascia ideale {range}' },
      'bike.custom.hint': { en: '{range} · routing: {routing} · time ×1', it: '{range} · routing: {routing} · tempo ×1' }
    });
  }

  /* Applica le etichette della lingua corrente (usata anche al cambio lingua nei test) */
  TP.CONFIG.applyLanguage = function (lang) {
    var L = (lang === 'it') ? 'it' : 'en';
    var C = TP.CONFIG;
    Object.keys(RIDE_TEXT).forEach(function (k) {
      if (!C.rideTypes[k]) return;
      C.rideTypes[k].label = RIDE_TEXT[k].label[L];
      C.rideTypes[k].short = RIDE_TEXT[k].label[L];
      C.rideTypes[k].fileSlug = RIDE_TEXT[k].fileSlug[L];
      C.rideTypes[k].description = RIDE_TEXT[k].label[L];
      C.rideTypes[k].option = RIDE_TEXT[k].option[L];
    });
    Object.keys(C.profiles).forEach(function (k) {
      var p = C.profiles[k], txt = PROFILE_TEXT[k];
      if (!p || !txt) return;
      p.label = txt.label[L];
      p.phrase = txt.phrase[L];
      p.note = txt.note[L];
      if (txt.noteLow) p.noteLow = txt.noteLow[L];
      p.description = txt.description[L];
      var lo = Math.round(p.idealUnpaved[0] * 100);
      var hi = Math.round(p.idealUnpaved[1] * 100);
      if (p.surfaceMode === 'paved') p.unpavedText = hi === 0 ? '0%' : '≤ ' + hi + '%';
      else p.unpavedText = lo + '–' + hi + '%';
      p.menuLabel = p.label + T('bike.menuSuffix') + p.unpavedText;
    });
    Object.keys(DIFF_TEXT).forEach(function (k) {
      if (C.difficulty[k]) C.difficulty[k].label = DIFF_TEXT[k][L];
    });
    C.strings.directions = { CW: T('dir.CW'), CCW: T('dir.CCW') };
  };
  TP.CONFIG.applyLanguage(TP.I18N ? TP.I18N.getLang() : 'en');

  /* ============================================================
     Bici personalizzata (v1.5.0)
     - Nome libero (max 28 caratteri) e sterrato ideale X% (0–100).
     - X = 0 → solo asfalto (modalità "paved", avviso fondo attivo).
     - 1–100 → fascia ideale [max(0, X−10), min(100, X+10)] (modalità "unpaved").
     - Profilo BRouter automatico dalla percentuale.
     ============================================================ */
  var CUSTOM_NAME_MAX = 28;
  var CUSTOM_BAND = 10;
  function customDefaultName() { return T('bike.custom.defaultName'); }

  function sanitizeBikeName(name) {
    var s = String(name === null || name === undefined ? '' : name)
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!s) return customDefaultName();
    if (s.length > CUSTOM_NAME_MAX) s = s.slice(0, CUSTOM_NAME_MAX).trim();
    return s || customDefaultName();
  }

  function customPct(value) {
    var n = Number(value);
    if (!isFinite(n)) return 0;
    n = Math.round(n);
    if (n < 0) n = 0;
    if (n > 100) n = 100;
    return n;
  }

  function customRoutingFor(pct) {
    if (pct <= 6) return 'fastbike-lowtraffic';
    if (pct <= 20) return 'trekking';
    if (pct <= 55) return 'gravel';
    return 'mtb';
  }

  function customRoutingLabel(pct) {
    if (pct <= 6) return T('bike.custom.routingFast');
    if (pct <= 20) return T('bike.custom.routingTrekking');
    if (pct <= 55) return T('bike.custom.routingGravel');
    return T('bike.custom.routingMtb');
  }

  /* ============================================================
     v1.25.0 – Livelli S ammessi per bici (caselle progressive)
     Default: strada/city/cicloturismo nessuna S; e-bike e all-road S0;
     gravel S0–S1; MTB e MTB Trail S0–S6; personalizzata in base allo
     sterrato ideale (0–20 nessuna, 21–40 S0, 41–55 S0–S1, 56–100 S0–S6).
     ============================================================ */
  var ALL_SCALES = ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];

  function customAllowedScales(pct) {
    var v = customPct(pct);
    if (v <= 20) return [];
    if (v <= 40) return ['S0'];
    if (v <= 55) return ['S0', 'S1'];
    return ALL_SCALES.slice();
  }

  /* Caselle progressive: clic su Sx checked → lascia S0..S(x−1); unchecked → S0..Sx. */
  function progressiveScaleClick(current, grade) {
    var idx = ALL_SCALES.indexOf(String(grade || ''));
    var cur = Array.isArray(current) ? current.slice() : [];
    if (idx < 0) return cur;
    // v1.29.1 – selettore del livello massimo: clic su Sx (anche se già acceso) ammette S0..Sx;
    // per escludere tutti i livelli S c'è la voce «Nessuna S» (setScaleFlags([])).
    return ALL_SCALES.slice(0, idx + 1);
  }

  function allowedScalesFor(profileOrKey) {
    var p = (typeof profileOrKey === 'string') ? TP.CONFIG.profiles[profileOrKey] : profileOrKey;
    return (p && Array.isArray(p.allowedScales)) ? p.allowedScales.slice() : [];
  }

  function buildCustomProfile(opts) {
    opts = opts || {};
    var name = sanitizeBikeName(opts.name);
    var pct = customPct(opts.unpavedPct);
    var mode, loPct, hiPct;
    if (pct === 0) {
      mode = 'paved'; loPct = 0; hiPct = 0;
    } else {
      mode = 'unpaved';
      loPct = Math.max(0, pct - CUSTOM_BAND);
      hiPct = Math.min(100, pct + CUSTOM_BAND);
    }
    var unpavedText = mode === 'paved' ? '0%' : (loPct + '–' + hiPct + '%');
    var note, noteLow = '', description;
    if (mode === 'paved') {
      note = T('bike.custom.note', { name: name });
      description = T('bike.custom.descSolo');
    } else {
      note = T('bike.custom.noteBand', { name: name, range: unpavedText });
      noteLow = T('bike.custom.noteLow', { name: name, range: unpavedText });
      description = T('bike.custom.desc', { range: unpavedText });
    }
    return {
      custom: true,
      label: name,
      unpavedPct: pct,
      brouterProfile: customRoutingFor(pct),
      routingLabel: customRoutingLabel(pct),
      surfaceMode: mode,
      idealUnpaved: [loPct / 100, hiPct / 100],
      unpavedText: unpavedText,
      menuLabel: name + T('bike.menuSuffix') + unpavedText,
      durationFactor: 1.0,
      phrase: T('bike.custom.phrase', { name: name }),
      note: note,
      noteLow: noteLow,
      description: description,
      allowedScales: customAllowedScales(pct)
    };
  }

  /* Contenuto del file dati/bici_personalizzata.js */
  function buildSavedBikeScript(data) {
    var name = sanitizeBikeName(data && data.name);
    var pct = customPct(data && data.unpavedPct);
    var payload = { version: 1, name: name, unpavedPct: pct };
    return '/* Trackable Path – bici personalizzata salvata.\n' +
      '   File aggiornato dall\'app con il pulsante «Salva bici personalizzata».\n' +
      '   Per azzerare la bici salvata rimettere: window.TP_SAVED_BIKE = null; */\n' +
      'window.TP_SAVED_BIKE = ' + JSON.stringify(payload) + ';\n';
  }

  /* Validazione del dato letto da dati/bici_personalizzata.js */
  function sanitizeSavedBike(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var n = Number(raw.unpavedPct);
    if (!isFinite(n)) return null;
    return { name: sanitizeBikeName(raw.name), unpavedPct: customPct(n) };
  }

  TP.CONFIG.savedCustomBike = sanitizeSavedBike(window.TP_SAVED_BIKE);
  TP.CONFIG._sanitizeBikeName = sanitizeBikeName;
  TP.CONFIG._sanitizeSavedBike = sanitizeSavedBike;
  TP.CONFIG.buildCustomProfile = buildCustomProfile;
  TP.CONFIG.buildSavedBikeScript = buildSavedBikeScript;
  TP.CONFIG.ALL_SCALES = ALL_SCALES.slice();
  TP.CONFIG._customAllowedScales = customAllowedScales;
  TP.CONFIG._progressiveScaleClick = progressiveScaleClick;
  TP.CONFIG.allowedScalesFor = allowedScalesFor;
})();
