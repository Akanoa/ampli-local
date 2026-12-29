/*
 * Ampli Local - codage et décodage des messages Bluetooth du Spark 40.
 *
 * Écrit d'après la documentation publique de Paul Hamshere
 * (github.com/paulhamsh/Spark, licence Apache 2.0), complétée par la lecture
 * d'Ignitron (github.com/stangreg/Ignitron, licence BSD 3 clauses).
 */
(function (root) {
  'use strict';

  var TO_AMP = [0x53, 0xfe];
  var FROM_AMP = [0x41, 0xff];
  var CHUNK_TO_AMP = 0x80;
  var CHUNK_FROM_AMP = 0x19;
  var BLOCK_FROM_AMP = 0x6a;

  // ---------------------------------------------------------------- utilitaires

  function toHex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) {
      s += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    }
    return s;
  }

  function fromHex(hex) {
    var out = [];
    for (var i = 0; i + 1 < hex.length; i += 2) {
      out.push(parseInt(hex.substr(i, 2), 16));
    }
    return out;
  }

  // L'ampli attend de l'ASCII : on retire les accents plutôt que de perdre la lettre.
  function ascii(text) {
    var s = String(text === undefined || text === null ? '' : text);
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s.replace(/[^\x20-\x7e]/g, '_');
  }

  // ---------------------------------------------------------------- écriture

  function Writer() {
    this.data = [];
  }
  Writer.prototype.byte = function (b) {
    this.data.push(b & 0xff);
    return this;
  };
  Writer.prototype.prefixedString = function (s) {
    s = ascii(s).slice(0, 31);
    this.byte(s.length);
    return this.shortString(s);
  };
  Writer.prototype.shortString = function (s) {
    s = ascii(s).slice(0, 31);
    this.byte(0xa0 + s.length);
    for (var i = 0; i < s.length; i++) this.byte(s.charCodeAt(i));
    return this;
  };
  Writer.prototype.longString = function (s) {
    s = ascii(s).slice(0, 127);
    this.byte(0xd9).byte(s.length);
    for (var i = 0; i < s.length; i++) this.byte(s.charCodeAt(i));
    return this;
  };
  Writer.prototype.string = function (s) {
    return ascii(s).length > 31 ? this.longString(s) : this.shortString(s);
  };
  Writer.prototype.float = function (f) {
    var view = new DataView(new ArrayBuffer(4));
    view.setFloat32(0, f, false);
    this.byte(0xca);
    for (var i = 0; i < 4; i++) this.byte(view.getUint8(i));
    return this;
  };
  Writer.prototype.bool = function (on) {
    return this.byte(on ? 0xc3 : 0xc2);
  };

  // Un octet porteur des huitièmes bits, puis jusqu'à sept octets de 7 bits.
  function pack7(data8) {
    var out = [];
    for (var i = 0; i < data8.length; i += 7) {
      var bits = 0;
      var seq = [];
      for (var j = 0; j < 7 && i + j < data8.length; j++) {
        var b = data8[i + j];
        if (b & 0x80) bits |= 1 << j;
        seq.push(b & 0x7f);
      }
      out.push(bits);
      out.push.apply(out, seq);
    }
    return out;
  }

  function unpack7(data7) {
    var out = [];
    for (var i = 0; i < data7.length; i += 8) {
      var bits = data7[i];
      for (var j = 1; j < 8 && i + j < data7.length; j++) {
        out.push(data7[i + j] | (bits & (1 << (j - 1)) ? 0x80 : 0));
      }
    }
    return out;
  }

  function xor(bytes) {
    var c = 0;
    for (var i = 0; i < bytes.length; i++) c ^= bytes[i];
    return c;
  }

  function buildChunks(cmd, sub, data, seq, chunkSize, alwaysMulti) {
    var count = Math.max(1, Math.ceil(data.length / chunkSize));
    var chunks = [];
    for (var n = 0; n < count; n++) {
      var part = data.slice(n * chunkSize, (n + 1) * chunkSize);
      if (count > 1 || alwaysMulti) part = [count, n, part.length].concat(part);
      var body = pack7(part);
      chunks.push([0xf0, 0x01, seq, xor(body), cmd, sub].concat(body, [0xf7]));
    }
    return chunks;
  }

  function wrapBlock(content, direction) {
    return [0x01, 0xfe, 0x00, 0x00, direction[0], direction[1], content.length + 16,
      0, 0, 0, 0, 0, 0, 0, 0, 0].concat(content);
  }

  /** Message vers l'ampli : un bloc par morceau. */
  function buildToAmp(cmd, sub, data, seq) {
    // Un preset porte toujours l'en-tête de morceaux, même s'il tient en un seul.
    var multi = cmd === 0x01 && sub === 0x01;
    return buildChunks(cmd, sub, data, seq, CHUNK_TO_AMP, multi).map(function (c) {
      return wrapBlock(c, TO_AMP);
    });
  }

  /** Message venant de l'ampli : utilisé par le simulateur et les tests. */
  function buildFromAmp(cmd, sub, data, seq) {
    var multi = cmd === 0x03 && sub === 0x01;
    var chunks = multi
      ? buildChunks(cmd, sub, data, seq, CHUNK_FROM_AMP, true)
      : buildChunks(cmd, sub, data, seq, 0x1000, false);
    var stream = [];
    chunks.forEach(function (c) { stream = stream.concat(c); });
    var blocks = [];
    var room = BLOCK_FROM_AMP - 16;
    for (var i = 0; i < stream.length; i += room) {
      blocks.push(wrapBlock(stream.slice(i, i + room), FROM_AMP));
    }
    return blocks;
  }

  // ---------------------------------------------------------------- lecture du flux

  /**
   * Reçoit les octets tels qu'ils arrivent (découpés n'importe comment),
   * enlève les en-têtes de blocs et rend des messages complets.
   */
  function StreamParser(onMessage, onWarning) {
    this.onMessage = onMessage;
    this.onWarning = onWarning || function () {};
    this.reset();
  }

  StreamParser.prototype.reset = function () {
    this.held01 = false;
    this.skip = 0;
    this.chunk = null;
    this.multi = null;
  };

  StreamParser.prototype.push = function (bytes) {
    for (var i = 0; i < bytes.length; i++) this._byte(bytes[i]);
  };

  // 0xFE n'existe pas dans les morceaux (7 bits) : « 01 FE » annonce donc un bloc.
  StreamParser.prototype._byte = function (b) {
    if (this.skip > 0) {
      this.skip--;
      return;
    }
    if (this.held01) {
      this.held01 = false;
      if (b === 0xfe) {
        this.skip = 14;
        return;
      }
      this._content(0x01);
    }
    if (b === 0x01) {
      this.held01 = true;
      return;
    }
    this._content(b);
  };

  StreamParser.prototype._content = function (b) {
    if (b === 0xf0) {
      if (this.chunk) this.onWarning('morceau interrompu');
      this.chunk = [b];
      return;
    }
    if (!this.chunk) return;
    this.chunk.push(b);
    if (b === 0xf7) {
      var c = this.chunk;
      this.chunk = null;
      this._chunk(c);
    } else if (this.chunk.length > 400) {
      this.chunk = null;
      this.onWarning('morceau trop long, ignoré');
    }
  };

  StreamParser.prototype._chunk = function (c) {
    if (c.length < 7 || c[1] !== 0x01) {
      this.onWarning('morceau illisible : ' + toHex(c));
      return;
    }
    var seq = c[2];
    var cmd = c[4];
    var sub = c[5];
    var body = c.slice(6, -1);
    if (xor(body) !== c[3]) {
      this.onWarning('somme de contrôle inattendue pour ' + toHex([cmd, sub]));
    }
    var data = unpack7(body);

    if (sub !== 0x01 || (cmd !== 0x01 && cmd !== 0x03)) {
      this.onMessage({ cmd: cmd, sub: sub, seq: seq, data: data });
      return;
    }

    var total = data[0];
    var index = data[1];
    if (index === 0) {
      this.multi = { cmd: cmd, total: total, next: 0, data: [] };
    }
    var m = this.multi;
    if (!m || m.cmd !== cmd || m.next !== index || m.total !== total) {
      this.multi = null;
      this.onWarning('preset incomplet, morceau ' + index + '/' + total);
      return;
    }
    m.data = m.data.concat(data.slice(3, 3 + data[2]));
    m.next++;
    if (m.next === m.total) {
      this.multi = null;
      this.onMessage({ cmd: cmd, sub: sub, seq: seq, data: m.data });
    }
  };

  // ---------------------------------------------------------------- lecture des données

  function Reader(data) {
    this.d = data;
    this.p = 0;
  }
  Reader.prototype.byte = function () {
    if (this.p >= this.d.length) throw new Error('message trop court');
    return this.d[this.p++];
  };
  Reader.prototype.uint = function () {
    var b = this.byte();
    return b === 0xcc ? this.byte() : b;
  };
  // Trois écritures coexistent : a5…, 05 a5… et d9 24….
  Reader.prototype.string = function () {
    var b = this.byte();
    var len;
    if (b === 0xd9) {
      len = this.byte();
    } else if (b >= 0xa0 && b < 0xc0) {
      len = b - 0xa0;
    } else {
      b = this.byte();
      len = b === 0xd9 ? this.byte() : b - 0xa0;
    }
    if (len < 0) throw new Error('texte illisible');
    var s = '';
    for (var i = 0; i < len; i++) {
      var c = this.byte();
      s += c >= 0x20 && c < 0x7f ? String.fromCharCode(c) : ' ';
    }
    return s;
  };
  Reader.prototype.float = function () {
    if (this.byte() !== 0xca) throw new Error('nombre illisible');
    var view = new DataView(new ArrayBuffer(4));
    for (var i = 0; i < 4; i++) view.setUint8(i, this.byte());
    return view.getFloat32(0, false);
  };
  Reader.prototype.bool = function () {
    return this.byte() === 0xc3;
  };

  // ---------------------------------------------------------------- presets

  function encodePreset(preset, slot) {
    var w = new Writer();
    w.longString(preset.uuid);
    w.string(preset.name);
    w.string(preset.version || '0.7');
    w.string(preset.description || '');
    w.string(preset.icon || 'icon.png');
    w.float(preset.bpm || 120);
    w.byte(0x90 + preset.pedals.length);
    preset.pedals.forEach(function (p) {
      w.shortString(p.name);
      w.bool(p.on);
      w.byte(0x90 + p.params.length);
      p.params.forEach(function (v, i) {
        w.byte(i).byte(0x91).float(v);
      });
    });
    var sum = 0;
    w.data.forEach(function (b) { sum = (sum + b) & 0xff; });
    return [0x00, slot].concat(w.data, [sum]);
  }

  function decodePreset(data) {
    var r = new Reader(data);
    var preset = { live: r.byte() === 0x01, slot: r.byte() };
    var start = r.p;
    preset.uuid = r.string();
    preset.name = r.string();
    preset.version = r.string();
    preset.description = r.string();
    preset.icon = r.string();
    preset.bpm = r.float();
    var count = r.byte() - 0x90;
    if (count < 1 || count > 15) throw new Error('nombre d’effets inattendu');
    preset.pedals = [];
    for (var i = 0; i < count; i++) {
      var pedal = { name: r.string(), on: r.bool(), params: [] };
      var n = r.byte() - 0x90;
      for (var j = 0; j < n; j++) {
        r.byte();
        r.byte();
        pedal.params.push(r.float());
      }
      preset.pedals.push(pedal);
    }
    var sum = 0;
    for (var k = start; k < r.p; k++) sum = (sum + data[k]) & 0xff;
    preset.checksumOk = r.p < data.length ? r.byte() === sum : null;
    return preset;
  }

  // ---------------------------------------------------------------- commandes vers l'ampli

  function zeros(n) {
    var a = [];
    while (n-- > 0) a.push(0);
    return a;
  }

  var commands = {
    getName: function () { return { cmd: 0x02, sub: 0x11, data: [], reply: [0x03, 0x11] }; },
    getFirmware: function () { return { cmd: 0x02, sub: 0x2f, data: [], reply: [0x03, 0x2f] }; },
    getCurrentSlot: function () { return { cmd: 0x02, sub: 0x10, data: [], reply: [0x03, 0x10] }; },
    getPreset: function (slot) {
      return { cmd: 0x02, sub: 0x01, data: [0x00, slot].concat(zeros(30)), reply: [0x03, 0x01] };
    },
    getLive: function () {
      return { cmd: 0x02, sub: 0x01, data: [0x01, 0x00].concat(zeros(30)), reply: [0x03, 0x01] };
    },
    selectSlot: function (slot) {
      return { cmd: 0x01, sub: 0x38, data: [0x00, slot], reply: [0x04, 0x38] };
    },
    setParam: function (effect, index, value) {
      var w = new Writer().prefixedString(effect).byte(index).float(value);
      return { cmd: 0x01, sub: 0x04, data: w.data, reply: null };
    },
    setOn: function (effect, on) {
      var w = new Writer().prefixedString(effect).bool(on);
      return { cmd: 0x01, sub: 0x15, data: w.data, reply: [0x04, 0x15] };
    },
    swapEffect: function (from, to) {
      var w = new Writer().prefixedString(from).prefixedString(to);
      return { cmd: 0x01, sub: 0x06, data: w.data, reply: [0x04, 0x06] };
    },
    sendPreset: function (preset, slot) {
      return { cmd: 0x01, sub: 0x01, data: encodePreset(preset, slot), reply: [0x05, 0x01], perChunkAck: true };
    }
  };

  var api = {
    toHex: toHex,
    fromHex: fromHex,
    ascii: ascii,
    pack7: pack7,
    unpack7: unpack7,
    buildToAmp: buildToAmp,
    buildFromAmp: buildFromAmp,
    StreamParser: StreamParser,
    Writer: Writer,
    Reader: Reader,
    encodePreset: encodePreset,
    decodePreset: decodePreset,
    commands: commands
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Protocol = api;
})(this);
