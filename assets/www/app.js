/*
 * Ampli Local - interface.
 * window.Native est fourni par l'appli Android (voir Bridge.java) ; sans lui,
 * la page fonctionne dans un navigateur, en démonstration seulement.
 */
(function () {
  'use strict';

  var P = window.Protocol;
  var C = window.Catalog;
  var t = window.I18n.t;
  var SOFT_SLOT = window.AmpEngine.SOFT_SLOT;
  var native = window.Native || null;

  function $(id) { return document.getElementById(id); }

  /** Crée un élément ; les textes passent toujours par textContent. */
  function h(tag, attrs) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (k === 'onclick' || k === 'oninput' || k === 'onchange') e[k] = v;
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined) continue;
      (Array.isArray(c) ? c : [c]).forEach(function (n) {
        if (n) e.appendChild(typeof n === 'string' ? document.createTextNode(n) : n);
      });
    }
    return e;
  }

  /** Dessin d'un effet. Le SVG vient uniquement d'art.js, jamais d'un fichier importé. */
  function art(name, params) {
    var box = h('span', { 'class': 'art' });
    box.innerHTML = window.Art.svg(name, params);
    return box;
  }

  /** Image d'un preset : le logo choisi, sinon le dessin de son ampli. */
  function presetArt(preset) {
    var box = h('span', { 'class': 'art' });
    box.innerHTML = window.Logos.svg(preset.logo) || window.Art.svg(preset.pedals[3].name);
    return box;
  }

  /** Empêche un nom de modèle comme « JC-120 » d'être coupé au trait d'union. */
  function whole(text) { return text.replace(/-/g, '\u2011'); }

  function icon(path) {
    var box = h('span', { 'class': 'icon' });
    box.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '" fill="none" ' +
      'stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return box;
  }

  // ---------------------------------------------------------------- stockage

  function load(name) {
    if (native) return native.load(name) || null;
    try { return localStorage.getItem(name); } catch (e) { return null; }
  }

  function save(name, text) {
    var ok = true;
    if (native) ok = native.save(name, text);
    else try { localStorage.setItem(name, text); } catch (e) { ok = false; }
    if (!ok) toast(t('L’enregistrement sur le téléphone a échoué.'));
    return ok;
  }

  // ---------------------------------------------------------------- journal

  var logLines = [];
  function log(text) {
    var now = new Date();
    function two(n) { return (n < 10 ? '0' : '') + n; }
    logLines.push(two(now.getHours()) + ':' + two(now.getMinutes()) + ':' + two(now.getSeconds()) + ' ' + text);
    if (logLines.length > 600) logLines.splice(0, 100);
    if (view === 'log') scheduleLog();
  }

  var logTimer = null;
  function scheduleLog() {
    if (logTimer) return;
    logTimer = setTimeout(function () {
      logTimer = null;
      var box = $('log-text');
      if (box) box.textContent = logLines.slice().reverse().join('\n') || t('Rien pour le moment.');
    }, 200);
  }

  window.onerror = function (message, source, line) {
    log('ERROR ' + message + ' (' + String(source).split('/').pop() + ':' + line + ')');
  };

  // ---------------------------------------------------------------- état

  var view = 'amp';
  var link = 'off';       // off, scanning, connecting, reading, on
  var linkMessage = null; // explication après un échec
  var devices = [];
  var offline = null;     // ampli virtuel, pour créer et modifier des presets sans ampli
  var busy = false;
  var AMP_INDEX = 3;      // place de l'ampli dans la chaîne
  var opened = {};        // cartes dont les réglages sont dépliés
  var dragging = false;
  var staleChain = false;

  var library = new window.Presets.Library(
    function () { return load('presets.json'); },
    function (text) { return save('presets.json', text); }
  );
  library.useLogos(function (preset) {
    return window.Logos.suggest(window.Art.soundOf(preset.pedals[3].name), library.items.map(function (i) { return i.logo; }));
  });
  if (library.broken) {
    save('presets-illisible.json', load('presets.json'));
    log('! preset library unreadable, set aside');
  }

  // Sons modifiés puis quittés sans être enregistrés : on garde les cinq derniers.
  var drafts = new window.Presets.Library(
    function () { return load('recuperation.json'); },
    function (text) { return save('recuperation.json', text); }, 5);

  var source = null;      // identifiant du preset du téléphone en cours de jeu
  var parked = null;      // brouillon du travail en cours, remplacé plutôt que multiplié
  var query = '';         // recherche dans Mes presets

  var settings = {};
  try { settings = JSON.parse(load('settings.json') || '{}'); } catch (e) { settings = {}; }

  /** Langue choisie dans l'appli, sinon celle du téléphone. */
  function useLanguage(code) {
    window.I18n.use(code || navigator.language);
    document.documentElement.lang = window.I18n.lang;
    document.querySelectorAll('[data-t]').forEach(function (e) { e.textContent = t(e.getAttribute('data-t')); });
  }
  useLanguage(settings.lang);

  var engine = new window.AmpEngine.Engine(
    function (bytes) {
      if (offline) offline.write(bytes);
      else if (native) native.write(P.toHex(bytes));
    },
    onEngineChange,
    log
  );

  function onEngineChange(reason) {
    if (reason === 'leaving') { keepUnsaved(); return; }
    if (reason === 'slot') {
      parked = null;
      if (engine.state.slot !== SOFT_SLOT) source = null;
    }
    if (reason === 'param') updateKnobs();
    else if (reason === 'info') renderTop();
    else if (reason === 'live' && dragging) staleChain = true;
    else render();
  }

  // ---------------------------------------------------------------- enregistrement

  /** Le preset du téléphone d'où vient le son en cours. */
  function currentPreset() {
    var live = engine.state.live;
    return live && (library.get(source) || library.get(live.uuid));
  }

  // Un bouton de l'ampli garde son propre nom, même si le téléphone a une copie nommée autrement.
  function currentName() {
    var p = library.get(source);
    return (p ? p.name : engine.state.live.name) || t('Sans nom');
  }

  function onAmpButton(preset) {
    if (offline) return false;
    var key = window.Presets.soundKey(preset);
    return engine.state.slots.some(function (p) { return p && window.Presets.soundKey(p) === key; });
  }

  /** Met de côté le son en cours s'il a changé et n'existe nulle part ailleurs. Vrai si c'est fait. */
  function park() {
    var live = engine.state.live;
    if (!live || !engine.state.modified) return false;
    if (library.hasSound(live) || drafts.hasSound(live) || onAmpButton(live)) return false;
    if (parked) drafts.remove(parked); // version plus ancienne du même travail
    var from = currentPreset();
    var copy = JSON.parse(JSON.stringify(live));
    if (from && from.logo) copy.logo = from.logo;
    var added = drafts.add(copy, currentName());
    parked = added && added.uuid;
    return !!added;
  }

  /** Avant de quitter le son en cours. */
  function keepUnsaved(silent) {
    if (park() && !silent) toast(t('Le son précédent n’était pas enregistré. Retrouvez-le dans Mes presets, « Récupérer un son ».'));
    parked = null;
  }

  // En arrière-plan, Android peut fermer l'appli sans prévenir.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && link === 'on') park();
  });

  // ---- création : on règle d'abord, on nomme à la fin

  /** Pendant une connexion, on ne remplace pas l'ampli qui répond. */
  function linkBusy() { return busy || link === 'connecting' || link === 'reading'; }

  /** Ampli clair, effets coupés. Sans connexion, ouvre le mode sans ampli. */
  function startFresh() {
    var preset = C.neutralPreset(t('Nouveau son'));
    preset.uuid = window.Presets.uuid();
    loadSound(preset, null);
  }

  /** Vrai si les réglages en cours ne viennent ni d'un preset du téléphone ni d'un bouton de l'ampli. */
  function isFresh() { return engine.state.slot === SOFT_SLOT && !currentPreset(); }

  function createPreset() {
    var live = engine.state.live;
    var from = currentPreset();
    var look = { pedals: live.pedals, logo: from ? from.logo : library.suggestLogo(live) };
    askName(t('Créer un preset'), isFresh() ? '' : library.uniqueName(currentName()), function (name) {
      var fresh = JSON.parse(JSON.stringify(live));
      fresh.uuid = window.Presets.uuid();
      fresh.logo = look.logo;
      var added = library.add(fresh, name);
      if (!added) { toast(t('Ce son n’a pas pu être enregistré.')); return; }
      if (parked) { drafts.remove(parked); parked = null; }
      source = added.uuid;
      render();
      toast(t('« {0} » est dans Mes presets.', added.name));
    }, logoLine(look));
  }

  // ---- logo d'un preset

  /** Grille des logos et des couleurs. `look` porte pedals et logo ; changed est appelé à chaque choix. */
  function logoPicker(look, changed) {
    var L = window.Logos;
    var now = L.parse(look.logo);
    var color = now ? now.color : L.colors[0].id;
    var box = h('div', { 'class': 'logo-picker' });
    function pick(id, c) {
      color = c;
      look.logo = id ? id + ':' + c : L.AMP;
      changed();
      fill();
    }
    function fill() {
      var current = L.parse(look.logo);
      box.textContent = '';
      box.appendChild(h('div', { 'class': 'logos', role: 'group', 'aria-label': t('Dessin') }, [null].concat(L.ids).map(function (id) {
        return h('button', {
          'aria-label': id ? t(L.label(id)) : t('Dessin de l’ampli'), 'aria-pressed': String(id ? !!current && current.id === id : !current),
          onclick: function () { pick(id, color); }
        }, presetArt({ pedals: look.pedals, logo: id ? id + ':' + color : null }));
      })));
      box.appendChild(h('div', { 'class': 'colors', role: 'group', 'aria-label': t('Couleur') }, L.colors.map(function (c) {
        var dot = h('i', {});
        dot.style.background = c.value;
        return h('button', {
          'aria-label': t(c.label), 'aria-pressed': String(!!current && current.color === c.id), disabled: !current,
          onclick: function () { pick(current.id, c.id); }
        }, dot);
      })));
    }
    fill();
    return box;
  }

  /** Ligne repliée « Choisir un logo », pour le panneau de création. */
  function logoLine(look) {
    var box = h('div', {});
    var line = h('button', { 'class': 'logo-line', 'aria-expanded': 'false', onclick: function () {
      if (box.childNodes.length > 1) return;
      line.setAttribute('aria-expanded', 'true');
      box.appendChild(logoPicker(look, fill));
    } });
    function fill() {
      line.textContent = '';
      line.appendChild(presetArt(look));
      line.appendChild(h('span', {}, t('Choisir un logo')));
    }
    fill();
    box.appendChild(line);
    return box;
  }

  /** Change le logo d'un preset déjà enregistré ; chaque choix est gardé aussitôt. */
  function logoSheet(p) {
    var look = { pedals: p.pedals, logo: p.logo };
    var preview = h('div', { 'class': 'logo-preview' });
    var fill = function () {
      preview.textContent = '';
      preview.appendChild(presetArt(look));
      preview.appendChild(h('strong', {}, p.name));
    };
    fill();
    sheet(t('Choisir un logo'), [
      preview,
      logoPicker(look, function () { library.setLogo(p.uuid, look.logo); fill(); render(); }),
      stack([button(t('Terminé'), closeSheet, 'main')])
    ]);
  }

  // ---- enregistrement

  function saveSheet() {
    var live = engine.state.live;
    var linked = currentPreset();
    var same = library.findSound(live);
    sheet(t('Enregistrer ce son'), [
      h('h2', {}, t('Sur le téléphone')),
      same ? h('p', { 'class': 'notice' }, t('Déjà enregistré sous « {0} ».', same.name)) : null,
      stack([
        linked && !same ? button(t('Mettre à jour « {0} »', linked.name), function () {
          closeSheet();
          if (parked) { drafts.remove(parked); parked = null; }
          if (!drafts.hasSound(linked)) drafts.add(linked); // l'ancienne version reste récupérable
          library.update(linked.uuid, live);
          source = linked.uuid;
          render();
          toast(t('« {0} » est à jour.', linked.name));
        }, 'main') : null,
        button(t('Créer un nouveau preset'), createPreset, linked || same ? null : 'main')
      ]),
      offline ? null : h('h2', {}, t('Sur un bouton de l’ampli')),
      offline ? null : h('div', { 'class': 'slots' }, engine.state.slots.map(function (old, i) {
        return h('button', {
          'class': 'slot', disabled: !old || busy, 'aria-pressed': String(engine.state.slot === i), 'aria-label': t('Bouton {0}, {1}', i + 1, old ? old.name : t('illisible')),
          onclick: function () { confirmStore(live, i, old, currentName()); }
        }, h('b', {}, String(i + 1)), h('span', {}, old ? old.name : t('Illisible')));
      })),
      stack([button(t('Annuler'), closeSheet, 'quiet')])
    ]);
  }

  // ---------------------------------------------------------------- messages

  var toastTimer = null;
  function toast(text) {
    var box = $('toast');
    box.textContent = text;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.hidden = true; }, 4500);
  }

  function attempt(promise, success) {
    busy = true;
    render();
    return promise.then(function () {
      busy = false;
      render();
      if (success) toast(success);
      return true;
    }, function (e) {
      busy = false;
      render();
      if (link === 'on') toast(t(e.message));
      log('! ' + e.message);
      return false;
    });
  }

  // ---------------------------------------------------------------- panneau

  function sheet(title, content) {
    $('toast').hidden = true; // un ancien message ne doit pas couvrir le panneau
    var panel = document.querySelector('#sheet .panel');
    panel.textContent = '';
    panel.className = 'panel';
    panel.appendChild(h('h1', { id: 'sheet-title' }, title));
    content.forEach(function (c) { if (c) panel.appendChild(c); });
    $('sheet').hidden = false;
    panel.scrollTop = 0;
  }
  function closeSheet() { $('sheet').hidden = true; }

  function stack(items) { return h('div', { 'class': 'stack' }, items); }

  function button(label, action, cls, disabled) {
    return h('button', { 'class': cls || null, onclick: action, disabled: !!disabled }, label);
  }

  /** @param extra élément facultatif sous le nom */
  function askName(title, initial, action, extra) {
    var input = h('input', { type: 'text', maxlength: 60, 'aria-label': t('Nom'), placeholder: t('Nom du preset'), value: initial });
    var error = h('p', { 'class': 'error', 'aria-live': 'polite' });
    input.oninput = function () { error.textContent = ''; };
    sheet(title, [input, error, extra, stack([
      button(t('Enregistrer'), function () {
        if (!input.value.trim()) { error.textContent = t('Donnez-lui d’abord un nom.'); input.focus(); return; }
        closeSheet();
        action(input.value.trim());
      }, 'main'),
      button(t('Annuler'), closeSheet, 'quiet')
    ])]);
    if (!initial) input.focus();
  }

  // ---------------------------------------------------------------- connexion

  function scan() {
    devices = [];
    linkMessage = null;
    link = 'scanning';
    render();
    native.scan();
  }

  function connect(device) {
    settings.last = device;
    save('settings.json', JSON.stringify(settings));
    devices = [];
    linkMessage = null;
    link = 'connecting';
    render();
    log('connecting to ' + device.name + ' (' + device.kind + ')');
    native.connect(device.address, device.kind);
  }

  function readAmp(ready) {
    link = 'reading';
    render();
    engine.start().then(function () {
      link = 'on';
      render();
      if (ready) ready();
    }, function (e) {
      if (link !== 'reading') return;
      linkMessage = t('Connecté, mais l’ampli ne répond pas. Fermez l’appli d’origine si elle est ouverte, puis réessayez. Si cela continue, partagez le journal, dans Options.');
      log('! could not read the amp: ' + e.message);
      disconnect();
    });
  }

  /** Un ampli virtuel prend la place du vrai : tout l'écran Son marche, sans produire de son. */
  function startOffline(preset, ready) {
    if (link === 'scanning' && native) native.stopScan();
    devices = [];
    linkMessage = null;
    offline = new window.AmpSimulator.Simulator(function (bytes) { engine.receive(bytes); }, { preset: preset, delay: 0, packet: 200 });
    log('working without an amp');
    readAmp(ready);
  }

  function disconnect() {
    keepUnsaved(true);
    engine.stop();
    if (offline) offline = null;
    else if (native) native.disconnect();
    link = 'off';
    source = null;
    closeSheet();
    render();
  }

  // Appelé par l'appli Android.
  window.onNative = function (type, payload) {
    switch (type) {
      case 'device':
        if (link !== 'scanning') return;
        if (!devices.some(function (d) { return d.address === payload.address && d.kind === payload.kind; })) {
          devices.push(payload);
          render();
        }
        break;
      case 'scan-end':
        if (link !== 'scanning') return;
        link = 'off';
        if (payload && payload.message) linkMessage = t(payload.message);
        else if (!devices.length) {
          linkMessage = t('Aucun ampli trouvé. Vérifiez qu’il est allumé, proche, et que l’appli d’origine est fermée.');
        }
        render();
        break;
      case 'connected':
        if (link !== 'connecting') return;
        readAmp();
        break;
      case 'disconnected':
        if (link === 'off' || link === 'scanning' || offline) return;
        keepUnsaved(true);
        source = null;
        engine.stop();
        link = 'off';
        linkMessage = payload && payload.message ? t(payload.message) : t('La connexion avec l’ampli a été perdue.');
        closeSheet();
        render();
        break;
      case 'data':
        engine.receive(P.fromHex(payload));
        break;
      case 'import':
        importText(payload);
        break;
      case 'toast':
        toast(t(payload));
        break;
      case 'log':
        log(payload);
        break;
    }
  };

  /** Bouton retour d'Android : vrai si l'appui a été utilisé ici. */
  window.onBack = function () {
    if (!$('sheet').hidden) { closeSheet(); return true; }
    if (view === 'log') { show('options'); return true; }
    if (view !== 'amp') { show('amp'); return true; }
    return false;
  };

  // ---------------------------------------------------------------- affichage

  function show(name) {
    view = name;
    ['amp', 'presets', 'options', 'log'].forEach(function (v) { $('view-' + v).hidden = v !== name; });
    document.querySelectorAll('#tabs button').forEach(function (b) {
      if (b.getAttribute('data-view') === (name === 'log' ? 'options' : name)) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    render();
    document.querySelector('main').scrollTop = 0;
  }

  function render() {
    renderTop();
    if (view === 'amp') renderAmp();
    else if (view === 'presets') renderPresets();
    else if (view === 'options') renderOptions();
    else renderLog();
  }

  function renderTop() {
    var s = engine.state;
    var lamp = $('lamp');
    lamp.className = 'lamp' + (link === 'off' || offline ? '' : link === 'on' ? ' on' : ' wait');
    $('amp-name').textContent = offline ? t('Sans ampli') : s.name || 'Ampli Local';
    $('amp-status').textContent = {
      off: t('Non connecté'),
      scanning: t('Recherche de l’ampli…'),
      connecting: t('Connexion…'),
      reading: offline ? t('Ouverture…') : t('Lecture des presets…'),
      on: offline ? t('Aucun son') : t('Connecté')
    }[link];
    var b = $('link-button');
    b.hidden = link === 'off';
    b.textContent = link === 'on' ? (offline ? t('Quitter') : t('Déconnecter')) : t('Annuler');
  }

  function renderAmp() {
    var root = $('view-amp');
    root.textContent = '';
    if (engine.state.live && (link === 'on' || link === 'reading')) renderControls(root);
    else renderConnect(root);
  }

  function renderConnect(root) {
    if (link === 'connecting' || link === 'reading') {
      root.appendChild(h('p', { 'class': 'empty' }, link === 'reading' ? t('Lecture des réglages de l’ampli…') : t('Connexion à l’ampli…')));
      return;
    }
    if (linkMessage) root.appendChild(h('p', { 'class': 'notice', role: 'alert' }, linkMessage));

    if (link === 'scanning' || devices.length) {
      root.appendChild(h('h1', {}, link === 'scanning' ? t('Recherche en cours') : t('Choisissez votre ampli')));
      root.appendChild(stack(devices.slice().sort(function (a, b) {
        return a.kind === b.kind ? 0 : a.kind === 'ble' ? -1 : 1;
      }).map(function (d) {
        return h('button', { 'class': 'device', onclick: function () { connect(d); } },
          t(d.name), h('small', {}, d.kind === 'ble' ? t('À essayer en premier') : t('Si l’autre ne marche pas')));
      })));
      if (link === 'scanning' && !devices.length) root.appendChild(h('p', { 'class': 'empty' }, t('Les amplis Spark trouvés s’afficheront ici.')));
      if (link === 'off') root.appendChild(stack([button(t('Chercher à nouveau'), scan, 'quiet')]));
      return;
    }

    root.appendChild(h('h1', {}, t('Allumez l’ampli')));
    root.appendChild(h('p', { 'class': 'dim' },
      t('Fermez d’abord l’appli d’origine : l’ampli n’accepte qu’un téléphone à la fois. Baissez aussi le volume pour ce premier essai.')));
    root.appendChild(stack([
      native && settings.last ? button(t('Reconnecter {0}', t(settings.last.name)), function () { connect(settings.last); }, 'main') : null,
      native ? button(t('Chercher l’ampli'), scan, settings.last ? null : 'main') : null,
      button(t('Mode sans ampli'), startFresh, native ? null : 'main')
    ]));
  }

  function renderControls(root) {
    var s = engine.state;
    if (!offline) root.appendChild(h('div', { 'class': 'slots', role: 'group', 'aria-label': t('Boutons de l’ampli') },
      s.slots.map(function (p, i) {
        return h('button', {
          'class': 'slot', 'aria-pressed': String(s.slot === i), disabled: busy,
          onclick: function () { attempt(engine.selectSlot(i)); }
        }, h('b', {}, String(i + 1)), h('span', {}, p ? p.name : link === 'reading' ? '…' : t('Illisible')));
      })));

    var from = currentPreset();
    root.appendChild(h('div', { 'class': 'playing' },
      from ? h('button', { 'class': 'logo', 'aria-label': t('Changer le logo de {0}', from.name), onclick: function () { logoSheet(from); } }, presetArt(from)) : null,
      h('div', {},
        h('strong', {}, currentName()),
        h('span', { 'class': 'dim small', id: 'modified' }, soundStatus()))));
    root.appendChild(h('div', { 'class': 'pair actions' },
      button(t('Repartir de zéro'), startFresh, null, busy),
      saveButton()));

    root.appendChild(h('button', { 'class': 'finder', onclick: function () { choose(null); } },
      icon('M10.500 4a6.500 6.500 0 1 0 .01 0zM15.500 15.500l5 5'), t('Chercher un ampli ou un effet')));

    // L'ampli d'abord ; les effets restent groupés selon leur vraie place dans le signal.
    root.appendChild(renderPedal(s.live.pedals[AMP_INDEX], AMP_INDEX));
    [[t('Avant l’ampli'), 0, AMP_INDEX], [t('Après l’ampli'), AMP_INDEX + 1, s.live.pedals.length]].forEach(function (g) {
      root.appendChild(h('h2', {}, g[0]));
      var chain = h('div', { 'class': 'chain' });
      for (var i = g[1]; i < g[2]; i++) chain.appendChild(renderPedal(s.live.pedals[i], i));
      root.appendChild(chain);
    });
    // Rappelé après la dernière pédale : c'est là qu'on termine ses réglages.
    root.appendChild(h('div', { 'class': 'stack finish' }, saveButton()));
  }

  function saveButton() {
    return isFresh() ? button(t('Créer un preset'), createPreset, 'main', busy) : button(t('Enregistrer'), saveSheet, null, busy);
  }

  function soundStatus() {
    var s = engine.state;
    var same = library.findSound(s.live);
    if (s.modified && !same && !onAmpButton(s.live)) return t('Modifié, pas enregistré');
    var onButton = s.slot !== null && s.slot <= 3 && !s.modified;
    if (same) return onButton ? t('Bouton {0}, aussi sur le téléphone', s.slot + 1) : t('Enregistré sur le téléphone');
    if (onButton) return t('Bouton {0}', s.slot + 1);
    return offline ? t('Pas enregistré') : s.slot === SOFT_SLOT ? t('Joué depuis le téléphone') : t('Son actuel de l’ampli');
  }

  function renderPedal(p, i) {
    var info = C.find(p.name);
    var label = C.effectLabel(p.name);
    var family = info ? info.family : C.families[i];
    var like = C.ampInfo[p.name] && C.ampInfo[p.name][1]; // modèle réel, s'il est connu
    var card = h('div', { 'class': 'pedal' + (p.on ? '' : ' off'), id: 'pedal-' + i });

    var several = Object.keys(family.effects).length > 1;
    var toggle = function () { opened[i] = !opened[i]; renderAmp(); };
    card.appendChild(h('div', { 'class': 'pedal-head' },
      h('button', {
        'class': 'open', 'aria-label': t(several ? 'Choisir : {0}, {1}' : 'Réglages : {0}, {1}', t(family.label), label),
        onclick: function () { if (several) choose(family); else toggle(); }
      }, art(p.name, p.params), h('span', { 'class': 'what' }, h('span', {}, t(family.label)), h('strong', {}, label), like ? h('span', {}, whole(t(like))) : null)),
      h('button', { 'class': 'tune', 'aria-expanded': String(!!opened[i]), 'aria-label': t('Réglages de {0}', label), onclick: toggle },
        icon('M4 7h8M18 7h2M4 17h2M12 17h8M15 4v6M9 14v6')),
      // Un preset a toujours un ampli : on ne peut pas le couper, seulement rallumer un ampli reçu coupé.
      i === AMP_INDEX && p.on ? null : h('button', {
        'class': 'switch', role: 'switch', 'aria-checked': String(p.on), 'aria-label': t('{0} actif', label),
        onclick: function () {
          engine.setOn(p.name, !p.on).catch(function (e) {
            toast(t(e.message));
            engine.refreshLive().catch(function () {});
          });
        }
      }, h('i', {}))));

    if (opened[i]) {
      var knobs = h('div', { 'class': 'knobs' });
      p.params.forEach(function (v, n) {
        var k = C.param(p.name, n);
        // Le noise gate envoie parfois un troisième réglage non documenté : on ne l'affiche pas.
        if (info && !k.known) return;
        knobs.appendChild(renderKnob(p, n, k));
      });
      card.appendChild(knobs);
    }
    return card;
  }

  function dial(v) {
    var text = (v * 10).toFixed(1);
    return window.I18n.lang === 'fr' ? text.replace('.', ',') : text;
  }

  function renderKnob(p, n, k) {
    var value = p.params[n];
    var id = 'knob-' + n + '-' + p.name.replace(/[^A-Za-z0-9]/g, '');

    if (k.isSwitch) {
      return h('div', { 'class': 'knob toggle' },
        h('label', {}, k.label),
        h('button', {
          'class': 'switch', role: 'switch', 'aria-checked': String(value >= 0.5), 'aria-label': k.label,
          onclick: function () {
            engine.setParam(p.name, n, p.params[n] >= 0.5 ? 0 : 1);
            renderAmp();
          }
        }, h('i', {})));
    }

    if (k.choices) {
      var nearest = k.choices.reduce(function (a, b) {
        return Math.abs(b[0] - value) < Math.abs(a[0] - value) ? b : a;
      });
      return h('div', { 'class': 'knob', role: 'group', 'aria-label': k.label },
        h('label', {}, k.label),
        h('div', { 'class': 'choices' }, k.choices.map(function (c) {
          return h('button', {
            'aria-pressed': String(c === nearest),
            onclick: function () { engine.setParam(p.name, n, c[0]); renderAmp(); }
          }, c[1]);
        })));
    }

    var output = h('output', { 'for': id }, dial(value));
    var input = h('input', {
      type: 'range', id: id, min: 0, max: 100, step: 1, value: Math.round(value * 100),
      'data-effect': p.name, 'data-index': n,
      oninput: function () {
        dragging = true;
        engine.setParam(p.name, n, input.value / 100);
        output.textContent = dial(input.value / 100);
        var m = $('modified');
        if (m) m.textContent = soundStatus();
      },
      onchange: function () {
        dragging = false;
        if (staleChain) { staleChain = false; render(); }
      }
    });
    return h('div', { 'class': 'knob' }, h('label', { 'for': id }, k.label), output, input);
  }

  // Un bouton physique a bougé : on ne redessine que les curseurs concernés.
  function updateKnobs() {
    if (view !== 'amp' || !engine.state.live) return;
    var values = {};
    engine.state.live.pedals.forEach(function (p) { values[p.name] = p.params; });
    document.querySelectorAll('#view-amp input[type=range]').forEach(function (input) {
      if (dragging) return;
      var params = values[input.getAttribute('data-effect')];
      if (!params) return;
      var v = params[Number(input.getAttribute('data-index'))];
      input.value = Math.round(v * 100);
      input.parentNode.querySelector('output').textContent = dial(v);
    });
    var m = $('modified');
    if (m) m.textContent = soundStatus();
  }

  /**
   * Mode recherche : toucher un modèle le fait jouer aussitôt, sans quitter la grille.
   * Sans famille, on cherche parmi tous les effets. Les réglages ne s'ouvrent jamais d'eux-mêmes.
   */
  function choose(family) {
    var ampFamily = C.families[AMP_INDEX];
    var isAmp = family === ampFamily;
    var filter = null;     // famille de son (amplis) ou famille d'effets
    var list = [];         // résultats affichés, dans l'ordre
    var tiles = {};
    var playing = family ? { index: C.families.indexOf(family) } : null; // dernier modèle touché
    var sending = false;
    var waiting = null;    // dernier choix fait pendant un envoi
    var before = {};       // ce qui jouait à l'ouverture, pour pouvoir y revenir

    var results = h('div', { 'class': 'results' });
    var chips = h('div', { 'class': 'chips', role: 'group', 'aria-label': t('Filtrer') });
    var title = h('strong', {});
    var note = h('span', { 'aria-live': 'polite' });
    var undo = button('', revert, 'quiet undo');
    var input = h('input', {
      type: 'search', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search',
      'aria-label': t('Chercher par nom'),
      placeholder: isAmp ? t('Nom ou marque : twin, marshall…') : family ? t('Chercher par nom') : t('Nom : plexi, chorus, delay…'),
      oninput: fill,
      onchange: function () { input.blur(); }
    });

    // Pastille à la couleur de la famille de son, la même que sur les dessins.
    function dot(sound) {
      var d = h('i', { 'class': 'dot' });
      d.style.background = window.Art.soundColor(sound);
      return d;
    }

    function pedalAt(index) { return engine.state.live && engine.state.live.pedals[index]; }
    // Ce qui joue, en tenant compte du choix en cours d'envoi.
    function stateAt(index) {
      var p = pedalAt(index);
      if (playing && playing.index === index && playing.name) return { name: playing.name, on: playing.on };
      return p ? { name: p.name, on: p.on } : { name: null, on: false };
    }

    function fillChips() {
      var options = isAmp ? C.sounds.map(function (x) { return [x.id, x.id]; })
        : family ? [] : C.families.map(function (f) { return [f, t(f.label)]; });
      chips.hidden = !options.length;
      chips.textContent = '';
      [[null, t('Tous')]].concat(options).forEach(function (o) {
        chips.appendChild(h('button', {
          'aria-pressed': String(filter === o[0]),
          onclick: function () { filter = o[0]; fillChips(); fill(); results.scrollTop = 0; }
        }, isAmp && o[0] ? dot(o[0]) : null, o[1]));
      });
    }

    function fill() {
      list = isAmp ? C.search(input.value, family, filter) : C.search(input.value, family || filter);
      tiles = {};
      results.textContent = '';
      var heading = null;
      var grid = null;
      list.forEach(function (x) {
        var group = isAmp ? x.sound : family ? '' : t(x.family.label);
        if (!grid || group !== heading) {
          heading = group;
          if (group) results.appendChild(h('h2', {}, isAmp ? dot(group) : null, group));
          grid = h('div', { 'class': isAmp ? 'tiles amps' : 'tiles' });
          results.appendChild(grid);
        }
        tiles[x.name] = h('button', { 'class': 'tile', onclick: function () { input.blur(); touch(x); } },
          art(x.name), isAmp ? h('span', { 'class': 'about' }, h('b', {}, x.label),
            x.like ? h('span', { 'class': 'like' }, whole(x.like)) : null, C.ampSpecs(x.name) ? h('small', {}, C.ampSpecs(x.name)) : null)
            : [h('b', {}, x.label), x.like ? h('small', {}, whole(x.like)) : null]);
        grid.appendChild(tiles[x.name]);
      });
      if (!list.length) {
        results.appendChild(h('p', { 'class': 'empty' }, input.value.trim()
          ? t(filter ? 'Aucun résultat pour « {0} » dans ce filtre.' : 'Aucun résultat pour « {0} ».', input.value.trim())
          : t(filter ? 'Aucun résultat dans ce filtre.' : 'Aucun résultat.')));
      }
      refresh();
    }

    function refresh() {
      list.forEach(function (x) {
        var s = stateAt(C.families.indexOf(x.family));
        var here = s.name === x.name;
        tiles[x.name].setAttribute('aria-pressed', String(here && s.on));
        tiles[x.name].classList.toggle('idle', here && !s.on);
      });
      var now = playing ? stateAt(playing.index) : { name: null };
      title.textContent = now.name ? C.effectLabel(now.name) : t('Touchez un modèle');
      note.textContent = !now.name ? t('Second appui : coupe la pédale') : sending ? t('Envoi à l’ampli…')
        : !now.on ? (playing.index === AMP_INDEX ? t('Coupé') : t('Coupée')) : offline ? t('Sans ampli, aucun son') : t('Actif sur l’ampli');
      var changed = Object.keys(before).filter(function (i) {
        var s = stateAt(Number(i));
        return s.name !== before[i].name || s.on !== before[i].on;
      });
      undo.hidden = !changed.length;
      undo.textContent = isAmp && changed.length ? t('Revenir à {0}', C.effectLabel(before[changed[0]].name)) : t('Tout annuler');
    }

    /** Un appui essaie le modèle ; un second appui sur une pédale active la coupe. */
    function touch(x) {
      var index = C.families.indexOf(x.family);
      var s = stateAt(index);
      play(x, !(x.family !== ampFamily && s.name === x.name && s.on));
    }

    function play(x, on) {
      var index = C.families.indexOf(x.family);
      playing = { index: index, name: x.name, on: on };
      if (sending) waiting = playing;
      else send(playing);
      refresh();
    }

    function send(wanted) {
      var index = wanted.index;
      var old = pedalAt(index);
      if (!old || link !== 'on') return Promise.resolve();
      if (!before[index]) before[index] = { name: old.name, params: old.params.slice(), on: old.on };
      var work = old.name === wanted.name ? Promise.resolve()
        : engine.swapEffect(old.name, wanted.name, wanted.params || C.defaults(wanted.name, old.params));
      sending = true;
      refresh();
      return work.then(function () {
        var now = pedalAt(index);
        return now && now.on !== wanted.on ? engine.setOn(now.name, wanted.on) : null;
      }).then(null, function (e) {
        log('! ' + e.message);
        playing = { index: index };
        waiting = null;
        if (link === 'on') toast(t(e.message));
      }).then(function () {
        sending = false;
        var next = waiting;
        waiting = null;
        if (!next && playing) playing = { index: playing.index };
        render();
        refresh();
        return next ? send(next) : null;
      });
    }

    function revert() {
      if (sending) return;
      Object.keys(before).reduce(function (chain, i) {
        return chain.then(function () {
          var o = before[i];
          playing = { index: Number(i), name: o.name, params: o.params, on: o.on };
          return send(playing);
        });
      }, Promise.resolve()).then(function () {
        var tile = playing && tiles[stateAt(playing.index).name];
        if (tile) tile.scrollIntoView({ block: 'nearest' });
      });
    }

    var panel = document.querySelector('#sheet .panel');
    panel.textContent = '';
    $('toast').hidden = true;
    panel.className = 'panel search-mode';
    panel.appendChild(h('div', { 'class': 'search-head' },
      h('div', { 'class': 'search-title' },
        h('h1', { id: 'sheet-title' }, isAmp ? t('Choisir l’ampli') : family ? t(family.label) : t('Chercher partout')), undo),
      input, chips));
    panel.appendChild(results);
    panel.appendChild(h('div', { 'class': 'search-bar' },
      h('div', { 'class': 'now' }, title, note), button(t('Terminé'), closeSheet, 'main')));
    $('sheet').hidden = false;
    if (playing) playing = { index: playing.index };
    fillChips();
    fill();
    if (family) {
      var current = tiles[stateAt(playing.index).name];
      if (current) current.scrollIntoView({ block: 'center' });
    } else {
      input.focus();
    }
  }

  // ---------------------------------------------------------------- mes presets

  function renderPresets() {
    var root = $('view-presets');
    root.textContent = '';
    var count = library.items.length;
    root.appendChild(h('h1', {}, count ? t('Mes presets ({0})', count) : t('Mes presets')));
    root.appendChild(h('p', { 'class': 'dim' }, count
      ? t('Vos sons enregistrés sur ce téléphone. Touchez-en un pour le jouer, le modifier ou le mettre sur un bouton de l’ampli.')
      : t('Vous n’avez pas encore de preset. Réglez un son, puis enregistrez-le : il apparaîtra ici.')));
    root.appendChild(stack([
      link === 'on'
        ? button(t('Enregistrer le son en cours'), function () {
          if (library.findSound(engine.state.live)) saveSheet(); else createPreset();
        }, 'main', busy)
        : button(t('Créer un preset'), startFresh, 'main', linkBusy()),
      button(t('Importer, exporter, récupérer…'), moreSheet, 'quiet')
    ]));
    if (!count) return;
    var rows = h('div', { 'class': 'rows' });
    if (library.items.length > 5) {
      var input = h('input', {
        type: 'search', autocomplete: 'off', spellcheck: 'false', value: query, 'class': 'filter',
        placeholder: t('Chercher dans mes presets'), 'aria-label': t('Chercher dans mes presets'),
        oninput: function () { query = input.value; fillRows(); }, onchange: function () { input.blur(); }
      });
      root.appendChild(input);
    } else {
      query = '';
    }
    root.appendChild(rows);
    fillRows();

    function fillRows() {
      var found = library.items.filter(function (p) { return matches(p, query); });
      rows.textContent = '';
      found.forEach(function (p) { rows.appendChild(presetRow(p, function () { presetSheet(p); })); });
      if (!found.length) rows.appendChild(h('p', { 'class': 'empty' }, t('Aucun preset pour « {0} ».', query.trim())));
    }
  }

  /** Actions occasionnelles, chacune avec ce qu'elle fait. */
  function moreSheet() {
    var amp = link === 'on' && !offline;
    function action(label, about, run, disabled) {
      return h('button', { 'class': 'device', onclick: run, disabled: !!disabled }, label, h('small', {}, about));
    }
    sheet(t('Importer, exporter, récupérer'), [stack([
      action(t('Copier les 4 boutons de l’ampli'), amp ? t('Enregistre leurs sons sur ce téléphone.') : t('Connectez d’abord l’ampli.'),
        function () { closeSheet(); backupSlots(); }, !amp || busy),
      action(t('Importer un fichier'), t('Ajoute à votre liste les presets d’un fichier.'), function () {
        closeSheet();
        if (native) native.importFile();
        else toast(t('Disponible dans l’appli Android.'));
      }),
      action(t('Exporter tous mes presets'), library.items.length ? t('Crée un fichier, pour les garder ou les partager.') : t('Vous n’avez pas encore de preset.'), function () {
        closeSheet();
        if (native) native.exportFile(t('mes-presets.json'), library.toJson());
        else toast(t('Disponible dans l’appli Android.'));
      }, !library.items.length),
      action(drafts.items.length ? t('Récupérer un son ({0})', drafts.items.length) : t('Récupérer un son'),
        drafts.items.length ? t('Retrouve un son quitté sans être enregistré.') : t('Rien à récupérer pour le moment.'), draftsSheet, !drafts.items.length),
      button(t('Fermer'), closeSheet, 'quiet')
    ])]);
  }

  /** Cherche dans le nom, l'ampli, son modèle réel et les effets actifs. */
  function matches(p, text) {
    var info = C.ampInfo[p.pedals[AMP_INDEX].name];
    var all = C.norm(p.name + ' ' + summary(p) + ' ' + (info ? info[0] + ' ' + info[1] + ' ' + t(info[1]) : ''));
    return text.split(/\s+/).map(C.norm).every(function (w) { return all.indexOf(w) >= 0; });
  }

  function presetRow(p, action) {
    var live = engine.state.live;
    var playing = link === 'on' && live && window.Presets.soundKey(p) === window.Presets.soundKey(live);
    return h('button', { 'class': 'row' + (playing ? ' current' : ''), onclick: action },
      presetArt(p), h('span', { 'class': 'what' }, h('strong', {}, p.name),
        h('span', {}, summary(p)), playing ? h('span', { 'class': 'now-playing' }, t('En cours')) : null));
  }

  /** Charge un preset du téléphone : sur l'ampli s'il est connecté, sinon pour le modifier sans son. */
  function play(p) { loadSound(p, p.uuid); }

  function loadSound(preset, id) {
    var ready = function () { source = id; render(); };
    closeSheet();
    show('amp');
    if (link === 'on') attempt(engine.playPreset(preset)).then(function (ok) { if (ok) ready(); });
    else startOffline(preset, ready);
  }

  function playButton(p) {
    return button(link === 'on' && !offline ? t('Jouer') : t('Ouvrir et modifier'), function () { play(p); }, 'main', linkBusy());
  }

  function draftsSheet() {
    sheet(t('Récupérer un son'), [
      h('p', { 'class': 'dim' }, t('Quand vous quittez un son sans l’enregistrer, il est gardé ici.')),
      h('p', { 'class': 'dim' }, t('Vous y trouvez aussi les anciens réglages des presets que vous avez mis à jour. L’appli garde les 5 derniers sons.')),
      h('div', {}, drafts.items.map(function (p) { return presetRow(p, function () { draftSheet(p); }); })),
      stack([button(t('Fermer'), closeSheet, 'quiet')])
    ]);
  }

  function draftSheet(p) {
    sheet(p.name, [
      h('p', { 'class': 'dim' }, summary(p)),
      stack([
        playButton(p),
        button(t('Enregistrer comme preset'), function () {
          askName(t('Nom du preset'), library.uniqueName(p.name), function (name) {
            if (library.add(p, name)) drafts.remove(p.uuid);
            render();
          });
        }),
        button(t('Supprimer'), function () { drafts.remove(p.uuid); closeSheet(); render(); }, 'danger'),
        button(t('Fermer'), closeSheet, 'quiet')
      ])
    ]);
  }

  function summary(p) {
    var parts = [C.effectLabel(p.pedals[3].name)];
    p.pedals.forEach(function (e, i) {
      if (e.on && i !== 0 && i !== 3) parts.push(C.effectLabel(e.name));
    });
    return parts.join(', ');
  }

  function presetSheet(p) {
    var on = link === 'on' && !offline;
    var paid = p.pedals.some(function (e) { return C.isPaidPack(e.name); });
    sheet(p.name, [
      h('div', { 'class': 'logo-preview' }, presetArt(p), h('span', { 'class': 'dim' }, summary(p))),
      paid ? h('p', { 'class': 'notice' }, t('Ce son utilise un effet d’un pack payant : l’ampli peut le refuser.')) : null,
      stack([
        playButton(p),
        button(t('Mettre sur un bouton de l’ampli'), function () { slotSheet(p); }, null, !on || busy),
        button(t('Renommer'), function () {
          askName(t('Renommer'), p.name, function (name) { library.rename(p.uuid, name); render(); });
        }),
        button(t('Changer le logo'), function () { logoSheet(p); }),
        button(t('Supprimer'), function () {
          sheet(t('Supprimer « {0} » ?', p.name), [
            h('p', { 'class': 'dim' }, t('Il sera effacé de ce téléphone. L’ampli ne change pas.')),
            stack([
              button(t('Supprimer'), function () { library.remove(p.uuid); closeSheet(); render(); }, 'danger'),
              button(t('Garder'), closeSheet, 'quiet')
            ])
          ]);
        }, 'danger'),
        button(t('Fermer'), closeSheet, 'quiet')
      ])
    ]);
  }

  function slotSheet(p) {
    sheet(t('Sur quel bouton ?'), [
      stack(engine.state.slots.map(function (old, i) {
        return button(t('{0} : {1}', i + 1, old ? old.name : t('illisible')), function () { confirmStore(p, i, old, p.name); }, null, !old);
      })),
      stack([button(t('Annuler'), closeSheet, 'quiet')])
    ]);
  }

  /** Écrit un son sur un bouton de l'ampli. L'ancien son reste toujours récupérable. */
  function confirmStore(p, slot, old, name) {
    var kept = library.hasSound(old) || drafts.hasSound(old);
    var update = engine.state.slot === slot && old.uuid === p.uuid;
    var input = h('input', { type: 'text', maxlength: 60, 'aria-label': t('Nom sur l’ampli'), value: update ? old.name : name });
    sheet(update ? t('Mettre à jour le bouton {0} ?', slot + 1) : t('Remplacer « {0} » ?', old.name), [
      h('p', { 'class': 'dim' }, t('Nom sur le bouton {0} de l’ampli :', slot + 1)),
      input,
      h('p', { 'class': 'dim small after' }, kept ? t('L’ancien son est déjà dans Mes presets.')
        : t('Vous pourrez retrouver l’ancien son dans Mes presets, « Récupérer un son ».')),
      stack([
        button(update ? t('Mettre à jour') : t('Remplacer'), function () {
          if (!input.value.trim()) { input.focus(); return; }
          closeSheet();
          if (!kept && !drafts.add(old)) {
            toast(t('L’ancien son n’a pas pu être copié : rien n’a été modifié.'));
            return;
          }
          var copy = JSON.parse(JSON.stringify(p));
          copy.name = input.value.trim();
          show('amp');
          attempt(engine.storePreset(copy, slot), t('Bouton {0} mis à jour et vérifié.', slot + 1));
        }, 'main'),
        button(t('Annuler'), closeSheet, 'quiet')
      ])
    ]);
  }

  function backupSlots() {
    var before = library.items.length;
    var result = null;
    attempt(engine.readSlots().then(function (slots) {
      var read = slots.filter(Boolean);
      read.slice().reverse().forEach(function (p) {
        if (!library.hasSound(p)) library.add(p);
      });
      result = { read: read.length, added: library.items.length - before };
    })).then(function (ok) {
      if (!ok) return;
      if (result.read < 4) toast(t('Boutons lus : {0} sur 4. Réessayez pour les autres.', result.read));
      else if (!result.added) toast(t('Tout était déjà copié.'));
      else toast(result.added > 1 ? t('{0} presets copiés.', result.added) : t('1 preset copié.'));
    });
  }

  function importText(text) {
    var list;
    try { list = window.Presets.parseFile(text); } catch (e) { list = []; }
    if (!list.length) {
      toast(t('Ce fichier ne contient aucun preset lisible.'));
      return;
    }
    var added = 0;
    list.reverse().forEach(function (p) {
      if (!library.hasSound(p) && library.add(p)) added++;
    });
    show('presets');
    toast(added > 1 ? t('{0} presets importés.', added) : added ? t('1 preset importé.') : t('Ces presets étaient déjà là.'));
  }

  // ---------------------------------------------------------------- options

  function renderOptions() {
    var root = $('view-options');
    root.textContent = '';

    root.appendChild(h('h2', {}, t('Langue')));
    var names = window.I18n.names;
    root.appendChild(h('div', { 'class': 'options', role: 'group', 'aria-label': t('Langue') }, [null].concat(Object.keys(names)).map(function (code) {
      return h('button', {
        // Chaque langue est écrite dans la sienne, pour être reconnue par ceux qui la cherchent.
        lang: code, 'aria-pressed': String((settings.lang || null) === code), onclick: function () { setLanguage(code); }
      }, code ? names[code] : t('Celle du téléphone'));
    })));

    root.appendChild(h('h2', {}, t('À propos')));
    root.appendChild(h('p', { 'class': 'dim small' },
      t('Version de test {0}, prévue pour le Spark 40. Cette appli n’a pas l’autorisation d’accéder à Internet. Elle n’est ni faite ni approuvée par Positive Grid.',
        native ? native.version() : '')));
    root.appendChild(h('p', { 'class': 'dim small' },
      t('D’après les projets libres Spark de Paul Hamshere (Apache 2.0) et Ignitron de stangreg (BSD 3 clauses).')));

    root.appendChild(h('h2', {}, t('Avancé')));
    root.appendChild(stack([button(t('Journal pour développeurs'), function () { show('log'); }, 'quiet')]));
  }

  /** @param code langue voulue, ou null pour suivre le téléphone */
  function setLanguage(code) {
    if (code) settings.lang = code;
    else delete settings.lang;
    save('settings.json', JSON.stringify(settings));
    useLanguage(settings.lang);
    linkMessage = null;                // écrit dans l'ancienne langue
    $('view-log').textContent = '';
    render();
  }

  // ---------------------------------------------------------------- journal

  function renderLog() {
    var root = $('view-log');
    if (!$('log-text')) {
      root.appendChild(h('h1', {}, t('Journal pour développeurs')));
      root.appendChild(h('p', { 'class': 'dim' },
        t('Les échanges avec l’ampli. En cas de problème, partagez ce texte pour qu’on trouve la cause. Il contient les noms et réglages des presets.')));
      root.appendChild(stack([button(t('Partager le journal'), function () {
        var text = 'Ampli Local ' + (native ? native.version() + '\n' + native.deviceInfo() : 'browser') +
          '\nFirmware ' + (engine.state.firmware || 'unknown') + '\n\n' + logLines.join('\n');
        if (native) native.shareText(text, t('Partager le journal'));
        else toast(t('Disponible dans l’appli Android.'));
      })]));
      root.appendChild(stack([button(t('Retour aux options'), function () { show('options'); }, 'quiet')]));
      root.appendChild(h('pre', { id: 'log-text' }));
    }
    scheduleLog();
  }

  // ---------------------------------------------------------------- démarrage

  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.onclick = function () { show(b.getAttribute('data-view')); };
  });
  $('link-button').onclick = function () {
    if (link === 'scanning') {
      native.stopScan();
      link = 'off';
      render();
    } else {
      linkMessage = null;
      disconnect();
    }
  };
  document.querySelector('.scrim').onclick = closeSheet;

  if (native) {
    var crash = native.takeCrash();
    if (crash) {
      log('! the app had stopped:\n' + crash);
      linkMessage = t('L’appli s’est arrêtée la dernière fois. Le détail est dans le journal, dans Options.');
    }
  }
  render();
})();
