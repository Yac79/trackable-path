/* ============================================================
   Trackable Path v1.11.0 – tema chiaro / scuro (selettore segmentato ☀ | ☾)
   Preferenza salvata in localStorage (con protezione per file://),
   al primo avvio segue l'impostazione del sistema. Indipendente da lingua e unità.
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  var KEY = 'tp-theme';

  function getSaved() {
    try {
      var v = localStorage.getItem(KEY);
      return (v === 'dark' || v === 'light') ? v : null;
    } catch (e) { return null; }
  }
  function save(theme) {
    try { localStorage.setItem(KEY, theme); } catch (e) { /* modalità privata / file:// */ }
  }
  function systemPref() {
    try {
      return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    } catch (e) { return 'light'; }
  }
  function current() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }
  function updateButtons(theme) {
    var btns = document.querySelectorAll('.theme-btn');
    var T = (TP.I18N && TP.I18N.t) ? TP.I18N.t : function (k) { return k; };
    for (var i = 0; i < btns.length; i++) {
      var opt = btns[i].getAttribute('data-theme-opt');
      var active = (opt === 'dark') === (theme === 'dark');
      var lbl = T(opt === 'dark' ? 'nav.theme.dark' : 'nav.theme.light');
      btns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
      btns[i].setAttribute('aria-label', lbl);
      btns[i].setAttribute('title', lbl);
    }
  }
  function set(theme, persist) {
    var t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    if (persist) save(t);
    updateButtons(t);
    try { window.dispatchEvent(new CustomEvent('tp-theme-change', { detail: { theme: t } })); } catch (e) { /* IE */ }
  }
  function toggle() {
    var next = current() === 'dark' ? 'light' : 'dark';
    set(next, true);
    return next;
  }
  function init() {
    // allinea lo stato del selettore al tema già impostato dallo script nell'<head>
    updateButtons(current());
    var btns = document.querySelectorAll('.theme-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        var target = this.getAttribute('data-theme-opt');
        if ((target !== 'dark' && target !== 'light') || target === current()) return;
        set(target, true);
      });
    }
    // se l'utente non ha mai scelto, segue i cambi di tema di sistema
    try {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function (ev) { if (!getSaved()) set(ev.matches ? 'dark' : 'light', false); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    } catch (e) { /* ignora */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  TP.Theme = { init: init, toggle: toggle, set: set, current: current, getSaved: getSaved, systemPref: systemPref, updateButtons: updateButtons };
})();
