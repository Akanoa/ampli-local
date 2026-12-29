/*
 * Ampli Local - presets enregistrés sur le téléphone, et lecture de fichiers.
 */
(function (root) {
  'use strict';

  var I18n = typeof module !== 'undefined' && module.exports ? require('./i18n.js') : root.I18n;

  function uuid() {
    return 'XXXXXXXX-XXXX-4XXX-YXXX-XXXXXXXXXXXX'.replace(/[XY]/g, function (c) {
      var r = Math.floor(Math.random() * 16);
      return (c === 'X' ? r : (r & 0x3) | 0x8).toString(16).toUpperCase();
    });
  }

  function num(v, fallback) {
    var n = Number(v);
    return isFinite(n) ? n : fallback;
  }

  function clamp01(v) {
    return Math.min(1, Math.max(0, num(v, 0)));
  }

  function clean(p) {
    if (!p || !p.pedals || p.pedals.length !== 7) return null;
    if (!p.pedals.every(function (e) { return typeof e.name === 'string' && e.name && e.params.length <= 15; })) return null;
    var out = {
      uuid: /^[0-9A-Fa-f-]{36}$/.test(p.uuid || '') ? p.uuid : uuid(),
      name: String(p.name || I18n.t('Sans nom')).slice(0, 60),
      version: String(p.version || '0.7').slice(0, 10),
      description: String(p.description || '').slice(0, 100),
      icon: String(p.icon || 'icon.png').slice(0, 31),
      bpm: Math.min(300, Math.max(20, num(p.bpm, 120))),
      pedals: p.pedals.map(function (e) {
        return { name: e.name.slice(0, 31), on: !!e.on, params: e.params.map(clamp01) };
      })
    };
    // Logo choisi dans cette appli. Il reste sur le téléphone : l'ampli n'a pas de place pour lui.
    if (isLogo(p.logo)) out.logo = p.logo;
    return out;
  }

  /** « dessin:couleur », ou « ampli » pour garder le dessin de l'ampli. */
  function isLogo(logo) { return typeof logo === 'string' && /^([a-z]{1,20}:[a-z]{1,20}|ampli)$/.test(logo); }

  // Trois formats : celui de cette appli, celui d'Ignitron et celui de l'appli d'origine.
  function parseOne(o) {
    if (!o || typeof o !== 'object') return null;
    if (Array.isArray(o.pedals)) {
      return clean(o);
    }
    if (Array.isArray(o.Pedals)) {
      return clean({
        uuid: o.UUID, name: o.Name, version: o.Version, description: o.Description, icon: o.Icon, bpm: o.BPM,
        pedals: o.Pedals.map(function (e) {
          return { name: e.Name, on: e.IsOn === true || e.OnOff === 'On', params: e.Parameters || [] };
        })
      });
    }
    if (Array.isArray(o.sigpath)) {
      var meta = o.meta || {};
      return clean({
        uuid: meta.id, name: meta.name, version: meta.version, description: meta.description, icon: meta.icon, bpm: o.bpm,
        pedals: o.sigpath.map(function (e) {
          var params = (e.params || []).slice().sort(function (a, b) { return a.index - b.index; });
          return { name: e.dspId, on: !!e.active, params: params.map(function (x) { return x.value; }) };
        })
      });
    }
    return null;
  }

  /** Rend la liste des presets lisibles contenus dans un fichier. */
  function parseFile(text) {
    var root = JSON.parse(text.replace(/^\uFEFF/, ''));
    var list = Array.isArray(root) ? root : Array.isArray(root.presets) ? root.presets : [root];
    return list.map(function (item) {
      try { return parseOne(item); } catch (e) { return null; }
    }).filter(Boolean);
  }

  /** @param limit nombre maximal de presets gardés, sans limite par défaut */
  function Library(load, save, limit) {
    this.save = save;
    this.limit = limit || 0;
    this.items = [];
    this.broken = false;
    var text = load();
    if (text) {
      try {
        this.items = parseFile(text);
      } catch (e) {
        this.broken = true;
      }
    }
  }

  Library.prototype._persist = function () {
    return this.save(this.toJson());
  };

  Library.prototype.toJson = function () {
    return JSON.stringify({ format: 'ampli-local', version: 1, presets: this.items }, null, 1);
  };

  Library.prototype.uniqueName = function (name) {
    var names = this.items.map(function (i) { return i.name; });
    if (names.indexOf(name) < 0) return name;
    var n = 2;
    while (names.indexOf(name + ' (' + n + ')') >= 0) n++;
    return name + ' (' + n + ')';
  };

  Library.prototype.add = function (preset, name) {
    var copy = clean(JSON.parse(JSON.stringify(preset)));
    if (!copy) return null;
    // On garde l'identifiant d'origine s'il est libre : il relie un bouton de l'ampli à sa copie.
    if (this.get(copy.uuid)) copy.uuid = uuid();
    copy.name = this.uniqueName((name || copy.name).slice(0, 60));
    if (!copy.logo && this.suggestLogo) copy.logo = this.suggestLogo(copy);
    this.items.unshift(copy);
    if (this.limit) this.items = this.items.slice(0, this.limit);
    this._persist();
    return copy;
  };

  /** Vrai si la bibliothèque contient déjà ce son, quel que soit son nom. */
  Library.prototype.hasSound = function (preset) {
    var key = soundKey(preset);
    return this.items.some(function (i) { return soundKey(i) === key; });
  };

  /** Remplace le son d'un preset, sans changer son nom ni sa place. */
  Library.prototype.update = function (id, preset) {
    var item = this.get(id);
    var copy = clean(JSON.parse(JSON.stringify(preset)));
    if (!item || !copy) return false;
    item.pedals = copy.pedals;
    item.bpm = copy.bpm;
    this._persist();
    return true;
  };

  /** Le preset qui contient exactement ce son, s'il existe. */
  Library.prototype.findSound = function (preset) {
    var key = soundKey(preset);
    return this.items.filter(function (i) { return soundKey(i) === key; })[0] || null;
  };

  Library.prototype.get = function (id) {
    return this.items.filter(function (i) { return i.uuid === id; })[0] || null;
  };

  Library.prototype.rename = function (id, name) {
    var item = this.get(id);
    if (!item || !name.trim() || name.trim() === item.name) return;
    item.name = this.uniqueName(name.trim().slice(0, 60));
    this._persist();
  };

  /** Donne un logo aux presets qui n'en ont pas, du plus ancien au plus récent. suggest(preset) le choisit. */
  Library.prototype.useLogos = function (suggest) {
    this.suggestLogo = suggest;
    var bare = this.items.filter(function (i) { return !i.logo; }).reverse();
    bare.forEach(function (i) { i.logo = suggest(i); });
    if (bare.length) this._persist();
  };

  /** @param logo « dessin:couleur » ou « ampli » */
  Library.prototype.setLogo = function (id, logo) {
    var item = this.get(id);
    if (!item) return;
    if (isLogo(logo)) item.logo = logo;
    else delete item.logo;
    this._persist();
  };

  Library.prototype.remove = function (id) {
    this.items = this.items.filter(function (i) { return i.uuid !== id; });
    this._persist();
  };

  function soundKey(p) {
    return p.pedals.map(function (e) {
      return e.name + (e.on ? '+' : '-') + e.params.map(function (v) { return v.toFixed(3); }).join(',');
    }).join('|');
  }

  var api = { Library: Library, parseFile: parseFile, clean: clean, uuid: uuid, soundKey: soundKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Presets = api;
})(this);
