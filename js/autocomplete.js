/* ============================================================
   Trackable Path v1.17.1 – suggerimenti durante la digitazione
   (stile Google Maps) per partenza, arrivo e zona.
   - Località: Open-Meteo (sempre disponibile)
   - Vie e civici: Photon (quando raggiungibile)
   - "Cerca indirizzo: …" / Invio: ricerca esatta con Nominatim
   - Zona (v1.17.1): più zone separate da «e»/«and»/virgola/punto e virgola;
     i suggerimenti riguardano solo il segmento corrente e la scelta
     sostituisce solo quello, conservando le altre zone.
   ============================================================ */
(function () {
  'use strict';

  var TP = window.TP = window.TP || {};
  if (TP.I18N && TP.I18N.add) {
    TP.I18N.add({
      'ac.searchingAddress': { en: 'Searching address…', it: 'Ricerca indirizzo in corso…' },
      'ac.searchingSuggestions': { en: 'Looking for suggestions…', it: 'Cerco suggerimenti…' },
      'ac.noSuggestions': { en: 'No suggestions for «{q}». Try «Street …, Town» and press Enter for an exact search.', it: 'Nessun suggerimento per «{q}». Prova con «Via …, Città» e premi Invio per la ricerca esatta.' },
      'ac.lookupUnavailable': { en: 'Address search is not available right now. Check your connection and try again.', it: 'Ricerca indirizzo non disponibile in questo momento. Controlla la connessione e riprova.' },
      'ac.lookupAction': { en: 'Search address: «{q}»', it: 'Cerca indirizzo: «{q}»' },
      'ac.lookupDetail': { en: 'Press Enter or click for an exact search (streets and house numbers)', it: 'Premi Invio o clicca per la ricerca esatta (vie e civici)' },
      'ac.noResults': { en: 'No results. Try «Street …, Town» or just the town name.', it: 'Nessun risultato. Prova con «Via …, Città» oppure con il solo nome della città.' }
    });
  }
  function T(k, v) { return TP.I18N ? TP.I18N.t(k, v) : k; }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* v1.17.1 – separatori delle zone (stessa regola di resolveZonesDetailed) */
  var ZONE_SEP_SRC = '\\s+(?:e|and)\\s+|\\s*,\\s*|\\s*;\\s*';
  function zoneSeparators(val) {
    var out = [], re = new RegExp(ZONE_SEP_SRC, 'gi'), m;
    while ((m = re.exec(val))) {
      if (!m[0].length) { re.lastIndex++; continue; }
      out.push({ s: m.index, e: m.index + m[0].length });
    }
    return out;
  }
  function zoneSegmentInfo(val, caret) {
    val = String(val === null || val === undefined ? '' : val);
    if (typeof caret !== 'number' || !isFinite(caret)) caret = val.length;
    caret = Math.max(0, Math.min(val.length, caret));
    var seps = zoneSeparators(val);
    var prevEnd = 0, nextStart = val.length;
    for (var i = 0; i < seps.length; i++) {
      if (seps[i].e <= caret) prevEnd = seps[i].e;
      else if (seps[i].s >= caret) { nextStart = seps[i].s; break; }
      else { prevEnd = seps[i].e; nextStart = seps[i].e; break; }
    }
    if (nextStart < prevEnd) nextStart = prevEnd;
    return {
      start: prevEnd, end: nextStart,
      text: val.slice(prevEnd, nextStart),
      before: val.slice(prevEnd, Math.max(prevEnd, Math.min(caret, nextStart)))
    };
  }
  function zoneReplaceSegment(val, caret, replacement) {
    val = String(val === null || val === undefined ? '' : val);
    var seg = zoneSegmentInfo(val, caret);
    var prefix = val.slice(0, seg.start);
    if (/[,;]$/.test(prefix)) prefix += ' ';
    var suffix = val.slice(seg.end);
    var rep = String(replacement === null || replacement === undefined ? '' : replacement);
    return { value: prefix + rep + suffix, caret: (prefix + rep).length };
  }

  var icons = {
    street: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V10"/><path d="M4 4h13l3 3-3 3H4z"/></svg>',
    address: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5h4v5"/></svg>',
    place: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"/><circle cx="12" cy="10" r="2.4"/></svg>',
    zone: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 18 6-9 4 5 3-4 5 8H3Z"/><circle cx="17.5" cy="6.5" r="1.8"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>'
  };
  function iconForItem(it, zoneMode) {
    if (it && it.action === 'lookup') return icons.search;
    if (it && it.kind === 'street') return icons.street;
    if (it && it.kind === 'address') return icons.address;
    if (it && it.kind === 'zone') return icons.zone;
    if (zoneMode) return icons.zone;
    return icons.place;
  }
  function inputDisplayValue(item) {
    // testo breve e leggibile nel campo (per le vie include la località per evitare omonimi)
    if (item.displayName) return item.displayName;
    if (item.name && item.kind === 'address') return item.name;
    if (item.kind === 'place' || item.kind === 'zone' || item.kind === 'locality' || item.kind === 'street') return item.name || item.label;
    return item.name || item.label;
  }

  function attach(input, opts) {
    opts = opts || {};
    var onSelect = typeof opts.onSelect === 'function' ? opts.onSelect : function () {};
    var minChars = opts.minChars || 2;
    var debounceMs = opts.debounceMs || 320;
    var zoneMode = !!opts.zone;

    input.setAttribute('autocomplete', 'off');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    var listId = (input.id || 'ac') + '-listbox';
    input.setAttribute('aria-controls', listId);

    var menu = document.createElement('div');
    menu.className = 'ac-menu';
    menu.id = listId;
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;
    (input.parentNode || document.body).appendChild(menu);

    var state = {
      items: [],        // elementi selezionabili (suggerimenti + eventuale riga "cerca indirizzo")
      active: -1,
      query: '',
      token: 0,
      timer: null,
      loading: false,
      mode: 'suggest',  // 'suggest' | 'lookup'
      open: false
    };

    function setOpen(open) {
      state.open = open;
      menu.hidden = !open;
      input.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    function close() {
      setOpen(false);
      state.active = -1;
      state.items = [];
      state.loading = false;
    }

    /* Chiude il menu e invalida le richieste in corso (usato dal tasto Home, v1.12.0) */
    function cancel() {
      state.token++;
      clearTimeout(state.timer);
      close();
    }

    function selectableIndexes() {
      var out = [];
      for (var i = 0; i < state.items.length; i++) if (!state.items[i].disabled) out.push(i);
      return out;
    }

    function render() {
      var html = '';
      var q = state.query;
      if (state.loading) {
        html += '<div class="ac-info"><span class="ac-spinner" aria-hidden="true"></span>' + esc(state.mode === 'lookup' ? T('ac.searchingAddress') : T('ac.searchingSuggestions')) + '</div>';
      }
      if (!state.loading && !state.items.length) {
        html += '<div class="ac-empty">' + esc(T('ac.noSuggestions', { q: q })) + '</div>';
      }
      var selectable = 0;
      for (var i = 0; i < state.items.length; i++) {
        var it = state.items[i];
        if (it.disabled) {
          if (it.type === 'empty') html += '<div class="ac-empty">' + esc(it.label) + '</div>';
          continue;
        }
        var idx = selectable++;
        var active = state.items[i] === state.activeItem;
        var ic = iconForItem(it, opts.zone);
        html += '<div class="ac-item' + (it.action === 'lookup' ? ' ac-action' : '') + (active ? ' active' : '') + '" role="option" aria-selected="' + (active ? 'true' : 'false') + '" data-idx="' + i + '" id="' + listId + '-opt-' + idx + '">' +
          '<span class="ac-item-icon" aria-hidden="true">' + ic + '</span>' +
          '<span class="ac-item-text"><span class="ac-item-label">' + esc(it.label) + '</span>' +
          (it.detail ? '<span class="ac-item-detail">' + esc(it.detail) + '</span>' : '') + '</span>' +
          '</div>';
      }
      menu.innerHTML = html;
      setOpen(true);
      if (state.activeItem) {
        var el = menu.querySelector('.ac-item.active');
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
      }
    }

    function clearActive() {
      state.activeItem = null;
      for (var i = 0; i < state.items.length; i++) if (state.items[i]) state.items[i]._active = false;
    }

    function setActive(item) {
      state.activeItem = item || null;
      render();
    }

    function moveActive(dir) {
      var list = state.items.filter(function (it) { return !it.disabled; });
      if (!list.length) return;
      var pos = list.indexOf(state.activeItem);
      if (pos < 0) pos = dir > 0 ? 0 : list.length - 1;
      else pos = (pos + dir + list.length) % list.length;
      state.activeItem = list[pos];
      render();
    }

    /* v1.17.1 – nel campo Zone si lavora solo sul segmento corrente (tra la
       posizione del cursore e il separatore precedente/successivo). */
    function currentCaret() {
      return (typeof input.selectionStart === 'number') ? input.selectionStart : input.value.length;
    }
    function currentQuery() {
      if (!zoneMode) return input.value.trim();
      var seg = zoneSegmentInfo(input.value, currentCaret());
      return seg.before.replace(/\s+/g, ' ').trim();
    }

    function choose(item) {
      if (!item || item.action === 'lookup') return;
      state.token++;
      clearTimeout(state.timer);
      var shown = inputDisplayValue(item);
      if (zoneMode) {
        var rep = zoneReplaceSegment(input.value, currentCaret(), shown);
        input.value = rep.value;
        try { input.setSelectionRange(rep.caret, rep.caret); } catch (e) { /* campo non focalizzato */ }
      } else {
        input.value = shown;
      }
      state.query = shown;
      close();
      onSelect({ name: item.name || shown, label: item.label || shown, displayName: item.displayName || null, lat: item.lat, lon: item.lon, bbox: item.bbox || null, source: item.source, kind: item.kind });
    }

    function lookup(q, autoFirst) {
      q = String(q || '').trim();
      if (q.length < 3) return;
      var token = ++state.token;
      state.mode = 'lookup';
      state.query = q;
      state.loading = true;
      state.items = [];
      clearActive();
      render();
      TP.Providers.Places.lookupAddress(q).then(function (res) {
        if (token !== state.token) return;
        state.loading = false;
        if (res && res.length) {
          if (autoFirst) { choose(res[0]); return; }
          state.items = res.slice(0, 7);
          state.activeItem = null;
          render();
          input.focus();
        } else {
          state.items = [{ type: 'empty', disabled: true, label: T('ac.noResults') }];
          render();
        }
      }).catch(function () {
        if (token !== state.token) return;
        state.loading = false;
        state.items = [{ type: 'empty', disabled: true, label: T('ac.lookupUnavailable') }];
        render();
      });
    }

    function fetchSuggestions(q) {
      var token = ++state.token;
      state.mode = 'suggest';
      state.query = q;
      state.loading = true;
      state.items = [];
      clearActive();
      render();
      var anchor = null;
      if (typeof opts.getAnchor === 'function') { try { anchor = opts.getAnchor(); } catch (eAnchor) { anchor = null; } }
      TP.Providers.Places.suggest(q, { anchor: anchor }).then(function (res) {
        if (token !== state.token) return;
        state.loading = false;
        var items = (res || []).slice(0, 7).map(function (r) {
          return { label: r.label, name: r.name, detail: r.detail, kind: r.kind, lat: r.lat, lon: r.lon, bbox: r.bbox, source: r.source };
        });
        items.push({ action: 'lookup', lookupQuery: q, label: T('ac.lookupAction', { q: q }), detail: T('ac.lookupDetail') });
        state.items = items;
        state.activeItem = null;
        render();
      }).catch(function () {
        if (token !== state.token) return;
        state.loading = false;
        state.items = [{ action: 'lookup', lookupQuery: q, label: T('ac.lookupAction', { q: q }), detail: T('ac.lookupDetail') }];
        render();
      });
    }

    function scheduleSuggest() {
      var q = currentQuery();
      clearTimeout(state.timer);
      onSelect(null); // il testo è cambiato: il vecchio suggerimento non vale più
      if (q.length < minChars) { state.token++; close(); return; }
      state.timer = setTimeout(function () { fetchSuggestions(q); }, debounceMs);
    }

    input.addEventListener('input', scheduleSuggest);

    input.addEventListener('focus', function () {
      var q = currentQuery();
      if (q.length >= minChars && q !== state.query) scheduleSuggest();
      else if (q.length >= minChars && state.items.length && !state.open) render();
    });

    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown') {
        if (!state.open && input.value.trim().length >= minChars) { ev.preventDefault(); scheduleSuggest(); return; }
        if (state.open && state.items.length) { ev.preventDefault(); moveActive(1); }
      } else if (ev.key === 'ArrowUp') {
        if (state.open && state.items.length) { ev.preventDefault(); moveActive(-1); }
      } else if (ev.key === 'Escape') {
        if (state.open) { ev.preventDefault(); close(); }
      } else if (ev.key === 'Enter') {
        if (state.open) {
          ev.preventDefault();
          var act = state.activeItem;
          if (act && act.action === 'lookup') { lookup(act.lookupQuery || input.value.trim(), true); return; }
          if (act && !act.disabled) { choose(act); return; }
          // nessuna voce attiva: se c'è un suggerimento, scegli il primo; altrimenti ricerca esatta
          var first = state.items.filter(function (it) { return !it.disabled && it.action !== 'lookup'; })[0];
          if (first && !state.loading) { choose(first); return; }
          var q = currentQuery();
          if (q.length >= 3) { lookup(q, true); return; }
          close();
        } else {
          // menu chiuso: se il testo sembra un indirizzo, prova la ricerca esatta; altrimenti lascia inviare il form
          var qq = input.value.trim();
          if (qq.length >= 3 && /[0-9]/.test(qq)) {
            ev.preventDefault();
            lookup(qq, true);
          }
        }
      } else if (ev.key === 'Tab') {
        close();
      }
    });

    // click / hover sulle voci
    menu.addEventListener('mousedown', function (ev) { ev.preventDefault(); }); // evita blur dell'input
    menu.addEventListener('click', function (ev) {
      var el = ev.target.closest ? ev.target.closest('.ac-item') : null;
      if (!el) return;
      var it = state.items[Number(el.getAttribute('data-idx'))];
      if (!it || it.disabled) return;
      if (it.action === 'lookup') { lookup(it.lookupQuery || input.value.trim(), false); return; }
      choose(it);
    });
    menu.addEventListener('mousemove', function (ev) {
      var el = ev.target.closest ? ev.target.closest('.ac-item') : null;
      if (!el) return;
      var it = state.items[Number(el.getAttribute('data-idx'))];
      if (it && !it.disabled && it !== state.activeItem) { state.activeItem = it; render(); }
    });

    input.addEventListener('blur', function () {
      setTimeout(function () { if (document.activeElement !== input) close(); }, 180);
    });

    return {
      close: close,
      cancel: cancel,
      lookup: function (q) { lookup(q || input.value.trim(), false); }
    };
  }

  TP.Autocomplete = {
    attach: attach,
    _zoneSegmentInfo: zoneSegmentInfo,
    _zoneReplaceSegment: zoneReplaceSegment,
    _icons: icons,
    _iconForItem: iconForItem,
    _inputDisplayValue: inputDisplayValue
  };
})();
