/* ============================================================
   Trackable Path v1.17.0 – unità di misura (metrico / imperiale)
   Motore interno sempre metrico (km, m, m/km); questo modulo converte
   solo input, presentazione ed export testuali.
   - Preferenza esplicita: localStorage['tp-units'] = 'metric' | 'imperial'
   - Indipendente dalla lingua dell'app: senza scelta esplicita si usa la
     lingua del browser (navigator.language: it* → metrico, altrimenti imperiale)
   - Cambio dal selettore: salva, fa scorrere il cursore e ricarica la pagina;
     non modifica mai tp-lang né il tema
   - v1.12.0: testi dinamici degli hint del form (limiti distanza e fascia difficoltà)
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  var KM_PER_MI = 1.609344;
  var MI_PER_KM = 1 / KM_PER_MI;
  var FT_PER_M = 3.280839895013123;
  var FTMI_PER_MKM = FT_PER_M / MI_PER_KM; // ≈ 5.2800

  var current = null;

  function T(key) {
    return (TP.I18N && TP.I18N.t) ? TP.I18N.t(key) : key;
  }
  function G() { return TP.Geo; }

  function readStored() {
    try {
      var u = localStorage.getItem('tp-units');
      return (u === 'metric' || u === 'imperial') ? u : null;
    } catch (e) { return null; }
  }
  function defaultUnitsForLanguage(langTag) {
    var s = String(langTag || '').toLowerCase();
    return s.indexOf('it') === 0 ? 'metric' : 'imperial';
  }
  function browserLanguage() {
    try {
      if (navigator.languages && navigator.languages.length) return navigator.languages[0];
      return navigator.language || 'en';
    } catch (e) { return 'en'; }
  }
  function getDefault() { return defaultUnitsForLanguage(browserLanguage()); }
  /* stored = valore esplicito (o null); langTag opzionale per i test (default: lingua del browser) */
  function resolve(stored, langTag) {
    if (stored === 'metric' || stored === 'imperial') return stored;
    return defaultUnitsForLanguage(langTag !== undefined ? langTag : browserLanguage());
  }
  function get() {
    if (current === 'metric' || current === 'imperial') return current;
    current = resolve(readStored());
    return current;
  }
  function isImperial() { return get() === 'imperial'; }

  function toMi(km) { return Number(km) * MI_PER_KM; }
  function toKm(mi) { return Number(mi) * KM_PER_MI; }
  function toFt(m) { return Number(m) * FT_PER_M; }
  function toM(ft) { return Number(ft) / FT_PER_M; }
  function ratioToFtMi(mPerKm) { return Number(mPerKm) * FTMI_PER_MKM; }

  function distUnit() { return isImperial() ? 'mi' : 'km'; }
  function eleUnit() { return isImperial() ? 'ft' : 'm'; }
  function ratioUnit() { return isImperial() ? 'ft/mi' : 'm/km'; }

  function distVal(km) { return isImperial() ? toMi(km) : Number(km); }
  function eleVal(m) { return isImperial() ? toFt(m) : Number(m); }
  function ratioVal(mPerKm) { return isImperial() ? ratioToFtMi(mPerKm) : Number(mPerKm); }

  function fmt(displayVal, decimals) {
    return G().fmtNum(displayVal, decimals);
  }
  function fmtDist(km, dec) {
    var d = typeof dec === 'number' ? dec : 1;
    return fmt(distVal(km), d) + ' ' + distUnit();
  }
  function fmtDistNumber(km, dec) {
    return fmt(distVal(km), typeof dec === 'number' ? dec : 1);
  }
  function fmtEle(m, dec) {
    return fmt(eleVal(m), typeof dec === 'number' ? dec : 0) + ' ' + eleUnit();
  }
  function fmtEleNumber(m, dec) {
    return fmt(eleVal(m), typeof dec === 'number' ? dec : 0);
  }
  function fmtRatio(mPerKm, dec) {
    return fmt(ratioVal(mPerKm), typeof dec === 'number' ? dec : 1) + ' ' + ratioUnit();
  }
  function fmtRatioNumber(mPerKm, dec) {
    return fmt(ratioVal(mPerKm), typeof dec === 'number' ? dec : 1);
  }

  /* Limiti letti da config.js (unica fonte): 15–300 km.
     In miglia: min arrotondato per eccesso, max per difetto (9.4–186.4 mi). */
  function limits() {
    var pl = TP.CONFIG && TP.CONFIG.planner;
    var minKm = (pl && isFinite(pl.minDistanceKm)) ? Number(pl.minDistanceKm) : 15;
    var maxKm = (pl && isFinite(pl.maxDistanceKm)) ? Number(pl.maxDistanceKm) : 300;
    if (!isImperial()) return { min: minKm, max: maxKm, step: 1, decimals: 0 };
    return {
      min: Math.ceil(toMi(minKm) * 10) / 10,  // 9.4 mi (≈ 15.1 km)
      max: Math.floor(toMi(maxKm) * 10) / 10, // 186.4 mi (≈ 299.98 km)
      step: 0.1,
      decimals: 1
    };
  }
  function fromKm(km, dec) {
    var v = distVal(km);
    var d = typeof dec === 'number' ? dec : (isImperial() ? 1 : 0);
    var r = Number(v.toFixed(d));
    return r;
  }

  /* ---------- Hint dinamici del form (v1.12.0) ---------- */
  /* Limiti distanza e tolleranza nell'unità e nella lingua correnti
     (limiti e tolleranza letti da config.js):
     IT metrico «15–300 km · ±15%» · IT imperiale «9,4–186,4 mi · ±15%»
     EN metrico «15–300 km · ±15%» · EN imperiale «9.4–186.4 mi · ±15%» */
  function tolerancePct() {
    var pl = TP.CONFIG && TP.CONFIG.planner;
    var t = (pl && isFinite(pl.tolerance)) ? Number(pl.tolerance) : 0.15;
    return Math.round(t * 100);
  }
  function distanceHint() {
    var lim = limits();
    return G().fmtNum(lim.min, lim.decimals) + '–' + G().fmtNum(lim.max, lim.decimals) + ' ' + distUnit() + ' · ±' + tolerancePct() + '%';
  }

  /* Fascia di difficoltà nell'unità attiva (unità alternativa tra parentesi):
     IT metrico «Impegnativo: 6–11 m/km (≈ 31,7–58,1 ft/mi)»
     IT imperiale «Impegnativo: 31,7–58,1 ft/mi (≈ 6–11 m/km)» */
  function difficultyBandHint(key) {
    var D = TP.CONFIG && TP.CONFIG.difficulty;
    var band = D && D[key];
    if (!band) return '';
    var f = G().fmtNum;
    function metricNum(v) { return f(v, Math.abs(v - Math.round(v)) < 1e-9 ? 0 : 1); }
    var mkm = metricNum(band.min) + '–' + metricNum(band.max) + ' m/km';
    var ftmi = f(ratioToFtMi(band.min), 1) + '–' + f(ratioToFtMi(band.max), 1) + ' ft/mi';
    return isImperial()
      ? band.label + ': ' + ftmi + ' (≈ ' + mkm + ')'
      : band.label + ': ' + mkm + ' (≈ ' + ftmi + ')';
  }
  function toKmFromInput(raw) {
    var n = Number(String(raw === null || raw === undefined ? '' : raw).trim().replace(',', '.'));
    if (!isFinite(n)) return NaN;
    return isImperial() ? toKm(n) : n;
  }

  function syncUI() {
    var u = get();
    if (document.documentElement) document.documentElement.setAttribute('data-units', u);
    var btns = document.querySelectorAll('.unit-btn');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var key = b.getAttribute('data-unit');
      var active = (key === 'imperial' && u === 'imperial') || (key === 'metric' && u === 'metric');
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
      var lbl = T(key === 'imperial' ? 'nav.units.imperial' : 'nav.units.metric');
      b.setAttribute('title', lbl);
      b.setAttribute('aria-label', lbl);
    }
    var labels = document.querySelectorAll('[data-unit-label]');
    for (var j = 0; j < labels.length; j++) labels[j].textContent = distUnit();
  }

  function onLanguageChange() {
    // La lingua cambia solo le etichette del selettore: le unità restano quelle correnti
    syncUI();
  }

  var RELOAD_DELAY_MS = 170;
  function setUnits(units, opts) {
    if (units !== 'metric' && units !== 'imperial') return false;
    current = units;
    try { localStorage.setItem('tp-units', units); } catch (e) { /* ignora */ }
    if (document.documentElement) document.documentElement.setAttribute('data-units', units);
    syncUI();
    if (TP.I18N && TP.I18N.getLang) {
      // le stringhe dipendono dalla lingua: riapplica i testi statici (es. titoli selettore)
      try { TP.I18N.applyStatic(document); } catch (e) { /* ignora */ }
    }
    if (!opts || opts.reload !== false) {
      // lascia scorrere il cursore prima del reload
      setTimeout(function () { try { window.location.reload(); } catch (e) { /* ignora */ } }, RELOAD_DELAY_MS);
    }
    return true;
  }

  function init() {
    syncUI();
    var btns = document.querySelectorAll('.unit-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        var u = this.getAttribute('data-unit');
        if (u === get()) return;
        setUnits(u);
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  TP.Units = {
    get: get,
    isImperial: isImperial,
    distUnit: distUnit,
    eleUnit: eleUnit,
    ratioUnit: ratioUnit,
    distVal: distVal,
    eleVal: eleVal,
    ratioVal: ratioVal,
    fmtDist: fmtDist,
    fmtDistNumber: fmtDistNumber,
    fmtEle: fmtEle,
    fmtEleNumber: fmtEleNumber,
    fmtRatio: fmtRatio,
    fmtRatioNumber: fmtRatioNumber,
    limits: limits,
    fromKm: fromKm,
    distanceHint: distanceHint,
    difficultyBandHint: difficultyBandHint,
    toKmFromInput: toKmFromInput,
    toMi: toMi,
    toKm: toKm,
    toFt: toFt,
    toM: toM,
    ratioToFtMi: ratioToFtMi,
    setUnits: setUnits,
    onLanguageChange: onLanguageChange,
    syncUI: syncUI,
    defaultUnitsForLanguage: defaultUnitsForLanguage,
    getDefault: getDefault,
    _resolve: resolve,
    _readStored: readStored,
    _constants: { KM_PER_MI: KM_PER_MI, MI_PER_KM: MI_PER_KM, FT_PER_M: FT_PER_M, FTMI_PER_MKM: FTMI_PER_MKM }
  };
})();
