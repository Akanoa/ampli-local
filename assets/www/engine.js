/*
 * Ampli Local - dialogue avec l'ampli : file d'envoi, attente des réponses,
 * et copie locale de l'état de l'ampli.
 */
(function (root) {
  'use strict';

  var P = typeof module !== 'undefined' && module.exports ? require('./protocol.js') : root.Protocol;

  var REPLY_TIMEOUT = 2500;
  var CHUNK_ACK_TIMEOUT = 800;
  var GAP_AFTER_SEND = 80; // les autres implémentations constatent des pertes sans pause
  var PARAM_INTERVAL = 90;
  var SOFT_SLOT = 0x7f;

  /**
   * @param send     fonction(octets) qui transmet un bloc à l'ampli
   * @param onChange fonction(raison) appelée quand l'état change
   * @param log      fonction(texte)
   */
  function Engine(send, onChange, log) {
    this.send = send;
    this.onChange = onChange || function () {};
    this.log = log || function () {};
    var self = this;
    this.parser = new P.StreamParser(
      function (m) { self._message(m); },
      function (w) { self.log('! ' + w); }
    );
    this._clear();
  }

  Engine.prototype._clear = function () {
    this.state = {
      ready: false,
      name: null,
      firmware: null,
      slot: null,      // 0 à 3, ou 127 pour un preset envoyé par le téléphone
      slots: [null, null, null, null],
      live: null,
      modified: false
    };
    this.queue = [];
    this.current = null;
    this.seq = 0;
    this.pendingParams = {};
    this.paramTimer = null;
    this.liveTimer = null;
    this.parser.reset();
  };

  Engine.prototype.stop = function () {
    if (this.current && this.current.timer) clearTimeout(this.current.timer);
    if (this.paramTimer) clearTimeout(this.paramTimer);
    if (this.liveTimer) clearTimeout(this.liveTimer);
    var waiting = this.queue.slice();
    if (this.current) waiting.unshift(this.current);
    this._clear();
    waiting.forEach(function (job) { job.reject(new Error('déconnecté')); });
  };

  // ---------------------------------------------------------------- file d'envoi

  Engine.prototype._nextSeq = function () {
    this.seq = this.seq >= 0x3e ? 1 : this.seq + 1;
    return this.seq;
  };

  Engine.prototype.request = function (command, options) {
    var self = this;
    options = options || {};
    return new Promise(function (resolve, reject) {
      self.queue.push({
        command: command,
        resolve: resolve,
        reject: reject,
        retries: options.retries === undefined ? 1 : options.retries
      });
      self._pump();
    });
  };

  Engine.prototype._pump = function () {
    if (this.current || !this.queue.length) return;
    this.current = this.queue.shift();
    this._start(this.current);
  };

  Engine.prototype._start = function (job) {
    var c = job.command;
    job.blocks = P.buildToAmp(c.cmd, c.sub, c.data, this._nextSeq());
    job.index = 0;
    this._sendBlock(job);
  };

  Engine.prototype._sendBlock = function (job) {
    var self = this;
    var c = job.command;
    var block = job.blocks[job.index++];
    this.log('> ' + P.toHex([c.cmd, c.sub]) + ' ' + P.toHex(block.slice(16)));
    this.send(block);
    var last = job.index >= job.blocks.length;

    if (!last) {
      job.waitingChunk = true;
      job.timer = setTimeout(function () { self._chunkAcked(job, true); }, CHUNK_ACK_TIMEOUT);
    } else if (!c.reply) {
      job.timer = setTimeout(function () { self._finish(job, null); }, GAP_AFTER_SEND);
    } else {
      job.timer = setTimeout(function () { self._timeout(job); }, REPLY_TIMEOUT);
    }
  };

  Engine.prototype._chunkAcked = function (job, late) {
    if (this.current !== job || !job.waitingChunk) return;
    var self = this;
    job.waitingChunk = false;
    clearTimeout(job.timer);
    if (late) this.log('! pas d’accusé de réception pour un morceau, on continue');
    job.timer = setTimeout(function () { self._sendBlock(job); }, GAP_AFTER_SEND);
  };

  Engine.prototype._timeout = function (job) {
    if (this.current !== job) return;
    if (job.retries > 0) {
      job.retries--;
      this.log('! pas de réponse, nouvel essai');
      this._start(job);
      return;
    }
    this.current = null;
    this.log('! pas de réponse à ' + P.toHex([job.command.cmd, job.command.sub]));
    job.reject(new Error('L’ampli ne répond pas.'));
    this._pump();
  };

  Engine.prototype._finish = function (job, message) {
    if (this.current !== job) return;
    var self = this;
    clearTimeout(job.timer);
    this.current = null;
    job.resolve(message);
    setTimeout(function () { self._pump(); }, message ? 20 : 0);
  };

  // ---------------------------------------------------------------- réception

  Engine.prototype.receive = function (bytes) {
    this.parser.push(bytes);
  };

  Engine.prototype._message = function (m) {
    var key = P.toHex([m.cmd, m.sub]);
    this.log('< ' + key + ' ' + (m.data.length > 40 ? '(' + m.data.length + ' octets)' : P.toHex(m.data)));

    var value = null;
    try {
      value = this._apply(key, m);
    } catch (e) {
      this.log('! message ' + key + ' illisible : ' + e.message + ' ' + P.toHex(m.data));
      return;
    }

    var job = this.current;
    if (!job) return;
    var reply = job.command.reply;
    if (job.waitingChunk) {
      if (m.cmd === 0x04 && m.sub === 0x01) this._chunkAcked(job, false);
      return;
    }
    if (!reply) return;
    var isReply = m.cmd === reply[0] && m.sub === reply[1];
    // Certains micrologiciels accusent aussi la fin d'un preset avec 04 01.
    var isLooseAck = job.command.perChunkAck && m.cmd === 0x04 && m.sub === 0x01;
    if (isReply || isLooseAck) this._finish(job, { message: m, value: value });
  };

  Engine.prototype._apply = function (key, m) {
    var s = this.state;
    var r = new P.Reader(m.data);
    var pedal;
    switch (key) {
      case '0311':
        s.name = r.string().trim();
        this.onChange('info');
        return s.name;

      case '032f':
        if (r.byte() !== 0xce) return null;
        s.firmware = [r.byte(), r.byte(), r.byte(), r.byte()].join('.');
        this.onChange('info');
        return s.firmware;

      case '0310':
      case '0338': {
        var high = r.byte();
        var slot = r.byte();
        this.log('  preset actif : ' + (high === 1 ? 'état modifié, ' : '') + slot);
        if (slot <= 3 || slot === SOFT_SLOT) s.slot = slot;
        if (key === '0338') {
          this._leaving();
          s.modified = false;
          this._refreshSoon();
        }
        this.onChange('slot');
        return slot;
      }

      case '0301': {
        var preset = P.decodePreset(m.data);
        if (preset.checksumOk === false) this.log('! somme du preset différente de celle annoncée');
        // La réponse à « état courant » est traitée comme telle même si l'ampli ne la marque pas.
        var asked = this.current && this.current.command;
        if (asked && asked.cmd === 0x02 && asked.sub === 0x01 && asked.data[0] === 0x01) preset.live = true;
        if (preset.live) {
          s.live = preset;
          this.onChange('live');
        } else if (preset.slot <= 3) {
          s.slots[preset.slot] = preset;
          this.onChange('slots');
        }
        return preset;
      }

      case '0337':
        pedal = this._pedal(r.string());
        var index = r.byte();
        var value = r.float();
        if (pedal && index < pedal.params.length) {
          pedal.params[index] = value;
          s.modified = true;
          this.onChange('param');
        }
        return null;

      case '0315':
        pedal = this._pedal(r.string());
        if (pedal) {
          pedal.on = r.bool();
          s.modified = true;
          this.onChange('live');
        }
        return null;

      case '0306':
        s.modified = true;
        this._refreshSoon();
        return null;

      case '0327':
        r.byte();
        this._rereadSlot(r.byte());
        return null;

      case '0363':
        if (s.live) s.live.bpm = r.float();
        this.onChange('live');
        return null;

      default:
        return null;
    }
  };

  /** Dernière occasion de garder un son modifié avant que l'ampli n'en charge un autre. */
  Engine.prototype._leaving = function () {
    if (this.state.modified && this.state.live) this.onChange('leaving');
  };

  Engine.prototype._pedal = function (name) {
    var live = this.state.live;
    if (!live) return null;
    for (var i = 0; i < live.pedals.length; i++) {
      if (live.pedals[i].name === name) return live.pedals[i];
    }
    return null;
  };

  // Plusieurs messages arrivent d'affilée quand on tourne un bouton : on relit une seule fois.
  Engine.prototype._refreshSoon = function () {
    var self = this;
    if (this.liveTimer) clearTimeout(this.liveTimer);
    this.liveTimer = setTimeout(function () {
      self.liveTimer = null;
      if (self.state.ready) self.refreshLive().catch(function () {});
    }, 250);
  };

  Engine.prototype._rereadSlot = function (slot) {
    if (slot > 3) return;
    this.state.modified = false;
    this.request(P.commands.getPreset(slot)).catch(function () {});
  };

  // ---------------------------------------------------------------- actions

  /** Lecture complète de l'ampli après connexion. Ne modifie rien. */
  Engine.prototype.start = function () {
    var self = this;
    var C = P.commands;
    function optional(promise) {
      return promise.catch(function () { return null; });
    }
    return this.request(C.getName(), { retries: 2 })
      .then(function () { return optional(self.request(C.getFirmware())); })
      .then(function () { return optional(self.request(C.getCurrentSlot())); })
      .then(function () { return self.refreshLive(); })
      .then(function () {
        self.state.ready = true;
        self.onChange('ready');
        return self.readSlots();
      });
  };

  Engine.prototype.readSlots = function () {
    var self = this;
    return [0, 1, 2, 3].reduce(function (chain, slot) {
      return chain.then(function () {
        return self.request(P.commands.getPreset(slot)).catch(function () { return null; });
      });
    }, Promise.resolve()).then(function () { return self.state.slots; });
  };

  Engine.prototype.refreshLive = function () {
    return this.request(P.commands.getLive());
  };

  Engine.prototype.selectSlot = function (slot) {
    var self = this;
    this._leaving();
    return this.request(P.commands.selectSlot(slot)).then(function () {
      self.state.slot = slot;
      self.state.modified = false;
      self.onChange('slot');
      return self.refreshLive();
    });
  };

  Engine.prototype.setOn = function (name, on) {
    var pedal = this._pedal(name);
    if (pedal) pedal.on = on;
    this.state.modified = true;
    this.onChange('live');
    return this.request(P.commands.setOn(name, on));
  };

  /** Réglage au curseur : on n'envoie que la dernière valeur de chaque intervalle. */
  Engine.prototype.setParam = function (name, index, value) {
    var pedal = this._pedal(name);
    if (pedal) pedal.params[index] = value;
    this.state.modified = true;
    this.pendingParams[name + '\n' + index] = { name: name, index: index, value: value };
    var self = this;
    if (this.paramTimer) return;
    this._flushParams();
    this.paramTimer = setTimeout(function tick() {
      self.paramTimer = null;
      if (Object.keys(self.pendingParams).length) {
        self._flushParams();
        self.paramTimer = setTimeout(tick, PARAM_INTERVAL);
      }
    }, PARAM_INTERVAL);
  };

  Engine.prototype._flushParams = function () {
    var self = this;
    var pending = this.pendingParams;
    this.pendingParams = {};
    Object.keys(pending).forEach(function (k) {
      var p = pending[k];
      self.request(P.commands.setParam(p.name, p.index, p.value)).catch(function () {});
    });
  };

  /** Remplace un effet par un autre de la même famille, avec des réglages de départ. */
  Engine.prototype.swapEffect = function (from, to, params) {
    var self = this;
    var C = P.commands;
    var chain = this.request(C.swapEffect(from, to));
    params.forEach(function (v, i) {
      chain = chain.then(function () { return self.request(C.setParam(to, i, v)); });
    });
    return chain.then(function () {
      self.state.modified = true;
      return self.refreshLive();
    });
  };

  /** Joue un preset du téléphone sans toucher aux quatre boutons de l'ampli. */
  Engine.prototype.playPreset = function (preset) {
    var self = this;
    this._leaving();
    var C = P.commands;
    return this.request(C.sendPreset(preset, SOFT_SLOT), { retries: 0 })
      .then(function () { return self.request(C.selectSlot(SOFT_SLOT)); })
      .then(function () {
        self.state.slot = SOFT_SLOT;
        self.state.modified = false;
        self.onChange('slot');
        return self.refreshLive();
      });
  };

  /** Écrit un preset sur l'un des quatre boutons, puis relit pour vérifier. */
  Engine.prototype.storePreset = function (preset, slot) {
    var self = this;
    var C = P.commands;
    return this.request(C.sendPreset(preset, slot), { retries: 0 })
      .then(function () { return self.request(C.getPreset(slot)); })
      .then(function (reply) {
        if (!samePreset(reply.value, preset)) {
          throw new Error('La relecture ne correspond pas au preset envoyé.');
        }
        return self.selectSlot(slot);
      });
  };

  function samePreset(a, b) {
    if (!a || !b || a.pedals.length !== b.pedals.length) return false;
    if (a.name !== P.ascii(b.name).slice(0, 127)) return false;
    return a.pedals.every(function (p, i) {
      var q = b.pedals[i];
      return p.name === q.name && p.on === q.on;
    });
  }

  var api = { Engine: Engine, SOFT_SLOT: SOFT_SLOT, samePreset: samePreset };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AmpEngine = api;
})(this);
