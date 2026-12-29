/*
 * Ampli Local - faux Spark 40, pour travailler sans ampli et pour les tests.
 * Il reçoit et renvoie de vrais blocs, donc tout le protocole est exercé.
 */
(function (root) {
  'use strict';

  var P = typeof module !== 'undefined' && module.exports ? require('./protocol.js') : root.Protocol;

  function pedal(name, on, params) {
    return { name: name, on: on, params: params };
  }

  function make(id, name, gate, comp, drive, amp, mod, delay, reverb) {
    return {
      uuid: '00000000-0000-4000-8000-00000000000' + id, name: name, version: '0.7',
      description: 'Demonstration', icon: 'icon.png', bpm: 120,
      pedals: [gate, comp, drive, amp, mod, delay, reverb]
    };
  }

  function factory() {
    return [
      make(1, 'Demo clair',
        pedal('bias.noisegate', false, [0.1, 0.2]),
        pedal('LA2AComp', true, [0, 0.55, 0.4]),
        pedal('Booster', false, [0.5]),
        pedal('Twin', true, [0.35, 0.6, 0.5, 0.45, 0.6]),
        pedal('ChorusAnalog', true, [0.5, 0.3, 0.6, 0.5]),
        pedal('DelayMono', false, [0.25, 0.3, 0.4, 0.6, 0]),
        pedal('bias.reverb', true, [0.35, 0.4, 0.5, 0.45, 0.2, 0.6, 0.3])),
      make(2, 'Demo crunch',
        pedal('bias.noisegate', true, [0.2, 0.2]),
        pedal('Compressor', false, [0.5, 0.5]),
        pedal('DistortionTS9', true, [0.3, 0.55, 0.6]),
        pedal('OrangeAD30', true, [0.6, 0.55, 0.6, 0.5, 0.55]),
        pedal('Phaser', false, [0.3, 0.5]),
        pedal('VintageDelay', false, [0.4, 0.3, 0.3, 0]),
        pedal('bias.reverb', true, [0.2, 0.5, 0.4, 0.3, 0.3, 0.6, 0])),
      make(3, 'Demo lead',
        pedal('bias.noisegate', true, [0.35, 0.15]),
        pedal('BlueComp', true, [0.6, 0.5, 0.4, 0.7]),
        pedal('KlonCentaurSilver', true, [0.6, 0.5, 0.4]),
        pedal('SLO100', true, [0.7, 0.55, 0.65, 0.5, 0.5]),
        pedal('Flanger', false, [0.3, 0.4, 0.5]),
        pedal('DelayMono', true, [0.3, 0.35, 0.45, 0.6, 0]),
        pedal('bias.reverb', true, [0.3, 0.4, 0.5, 0.5, 0.3, 0.6, 0.6])),
      make(4, 'Demo acoustique',
        pedal('bias.noisegate', false, [0.1, 0.1]),
        pedal('BBEOpticalComp', true, [0.6, 0.4, 0]),
        pedal('Booster', false, [0.3]),
        pedal('Acoustic', true, [0.4, 0.6, 0.45, 0.5, 0.65]),
        pedal('GuitarEQ6', true, [0.5, 0.45, 0.5, 0.5, 0.55, 0.6, 0.55]),
        pedal('DelayEchoFilt', false, [0.4, 0.3, 0.3, 0.5, 0]),
        pedal('bias.reverb', true, [0.4, 0.3, 0.6, 0.55, 0.2, 0.7, 0.5]))
    ];
  }

  function copy(o) {
    return JSON.parse(JSON.stringify(o));
  }

  /**
   * @param emit    fonction(octets) : ce que « l'ampli » envoie au téléphone
   * @param options packet et delay règlent les envois ; preset est le son chargé au départ
   */
  function Simulator(emit, options) {
    this.emit = emit;
    this.options = options || {};
    this.slots = factory();
    this.slots[127] = copy(this.slots[0]);
    this.slot = 0;
    this.live = copy(this.slots[0]);
    if (this.options.preset) {
      this.slots[127] = copy(this.options.preset);
      this.slot = 127;
      this.live = copy(this.options.preset);
    }
    this.received = [];
    this.dropNext = 0;
    var self = this;
    this.parser = new P.StreamParser(function (m) { self._message(m); });
  }

  Simulator.prototype.write = function (block) {
    if (this.dropNext > 0) {
      this.dropNext--;
      return;
    }
    // Un accusé par morceau de preset, comme le vrai ampli.
    if (block[20] === 0x01 && block[21] === 0x01) {
      var head = P.unpack7(block.slice(22, -1));
      this.parser.push(block);
      this._reply(head[1] + 1 === head[0] ? 0x05 : 0x04, 0x01, [], block[18]);
      return;
    }
    this.parser.push(block);
  };

  Simulator.prototype._reply = function (cmd, sub, data, seq) {
    var self = this;
    var blocks = P.buildFromAmp(cmd, sub, data, seq || 0x40);
    var size = this.options.packet || 100;
    setTimeout(function () {
      blocks.forEach(function (b) {
        for (var i = 0; i < b.length; i += size) self.emit(b.slice(i, i + size));
      });
    }, this.options.delay === undefined ? 15 : this.options.delay);
  };

  Simulator.prototype._pedal = function (name) {
    return this.live.pedals.filter(function (p) { return p.name === name; })[0];
  };

  Simulator.prototype._message = function (m) {
    this.received.push(m);
    var r = new P.Reader(m.data);
    var key = P.toHex([m.cmd, m.sub]);
    var p;
    switch (key) {
      case '0211': return this._reply(0x03, 0x11, new P.Writer().prefixedString('Spark 40').data, m.seq);
      case '022f': return this._reply(0x03, 0x2f, [0xce, 1, 7, 9, 3], m.seq);
      case '0210': return this._reply(0x03, 0x10, [0, this.slot], m.seq);
      case '0201': {
        var isLive = r.byte() === 1;
        var slot = r.byte();
        var preset = isLive ? this.live : this.slots[slot];
        var data = P.encodePreset(preset, isLive ? this.slot : slot);
        data[0] = isLive ? 1 : 0;
        return this._reply(0x03, 0x01, data, m.seq);
      }
      case '0138':
        r.byte();
        this.slot = r.byte();
        this.live = copy(this.slots[this.slot]);
        return this._reply(0x04, 0x38, [], m.seq);
      case '0115':
        p = this._pedal(r.string());
        if (p) p.on = r.bool();
        return this._reply(0x04, 0x15, [], m.seq);
      case '0104':
        p = this._pedal(r.string());
        var i = r.byte();
        if (p) p.params[i] = r.float();
        return undefined;
      case '0106':
        p = this._pedal(r.string());
        if (p) {
          p.name = r.string();
          p.params = [];
        }
        return this._reply(0x04, 0x06, [], m.seq);
      case '0101': {
        var sent = P.decodePreset(m.data);
        this.lastChecksumOk = sent.checksumOk;
        this.slots[sent.slot] = sent;
        return undefined;
      }
      default:
        return undefined;
    }
  };

  // Gestes faits directement sur l'ampli.
  Simulator.prototype.turnKnob = function (name, index, value) {
    this._pedal(name).params[index] = value;
    this._reply(0x03, 0x37, new P.Writer().prefixedString(name).byte(index).float(value).data);
  };
  Simulator.prototype.pressButton = function (slot) {
    this.slot = slot;
    this.live = copy(this.slots[slot]);
    this._reply(0x03, 0x38, [0, slot]);
  };

  var api = { Simulator: Simulator };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AmpSimulator = api;
})(this);
