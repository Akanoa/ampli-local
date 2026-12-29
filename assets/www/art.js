/*
 * Ampli Local - un petit dessin SVG par effet.
 * Dessins originaux : une forme par famille, puis une couleur et un motif par effet.
 * Tout tient dans une case de 48 x 48 ; aucun fichier image.
 */
(function (root) {
  'use strict';

  var Catalog = typeof module !== 'undefined' && module.exports ? require('./catalog.js') : root.Catalog;

  var LIGHT = '#f7e9d7';
  var DARK = '#2a1a14';

  // Couleur du boîtier, encre du motif.
  var paint = {
    brique: ['#a6432f', LIGHT], corail: ['#d0694a', DARK], ocre: ['#c4912f', DARK], sable: ['#c2a67c', DARK],
    olive: ['#6b7434', LIGHT], sapin: ['#2f6b57', LIGHT], menthe: ['#7fb09a', DARK], canard: ['#2b6c7e', LIGHT],
    ciel: ['#84aec4', DARK], bleu: ['#3f5f97', LIGHT], prune: ['#6c4177', LIGHT], lilas: ['#a991bf', DARK],
    vin: ['#7e2639', LIGHT], rose: ['#c77b90', DARK], ardoise: ['#59636d', LIGHT], craie: ['#d8cdbd', DARK]
  };

  // Motifs au trait, dans un cadre de 24 x 16. « F: » marque une forme pleine.
  var motifs = {
    // noise gate : du bruit, puis le silence
    gate: 'M1 8l2 -5l2 10l2 -8l2 6l2 -3M13 2v12M15 8h8',

    // compresseurs
    vu: 'M2 14a10 10 0 0 1 20 0M12 14l5 -8M5 14h14',
    squeeze: 'M2 1h20M2 15h20M3 8q3 -7 6 0t6 0t6 0',
    inward: 'M2 3l6 5l-6 5M22 3l-6 5l6 5M12 1v14',
    bars: 'M4 15v-13M9 15v-8M14 15v-8M19 15v-8M7 3h14',
    eye: 'M1 8q11 -13 22 0q-11 13 -22 0zM12 5a3 3 0 1 0 .01 0z',

    // saturations
    up: 'M12 15v-13M5 8l7 -7l7 7M4 15h16',
    twins: 'M9 2a6 6 0 1 0 .01 0zM15 2a6 6 0 1 0 .01 0z',
    tube: 'M7 15v-9q0 -5 5 -5t5 5v9zM10 12v-6h4v6',
    clipped: 'M1 8l3 -6h5l4 12h5l5 -6',
    fuzz: 'M12 5a3 3 0 1 0 .01 0zM12 1v2M12 13v2M5 8h2M17 8h2M7 3l2 2M17 3l-2 2M7 13l2 -2M17 13l-2 -2',
    bolt: 'F:M14 0l-9 9h6l-2 7l10 -10h-6z',
    muffs: 'M5 9a7 7 0 0 1 14 0M3 8h4v6h-4zM17 8h4v6h-4z',
    pick: 'M4 3q8 -4 16 0q-1 8 -8 12q-7 -4 -8 -12z',
    clef: 'M7 5q2 -4 6 -3t3 6q-1 5 -9 7M7 5h1M20 5h0M20 9h0',
    wheel: 'M12 1a7 7 0 1 0 .01 0zM5 8h5M14 8h5M12 10v5M12 6a2 2 0 1 0 .01 0z',

    // modulations
    bursts: 'M1 8l1 -2l1 4l1 -7l1 10l1 -7l1 4l1 -2h4l1 -2l1 4l1 -7l1 10l1 -7l1 4l1 -2h2',
    triple: 'M0 3.500q3 -5 6 0t6 0t6 0t6 0M0 8.500q3 -5 6 0t6 0t6 0t6 0M0 13.500q3 -5 6 0t6 0t6 0t6 0',
    comb: 'M2 2h20M3 2v12M7 2v9M11 2v7M15 2v5M19 2v3',
    cross: 'M1 8q5.500 -14 11 0t11 0M1 8q5.500 14 11 0t11 0',
    bend: 'M1 8q1 -7 2 0t2 0q2 -7 4 0t4 0q3 -7 5 0t5 0',
    spiral: 'M12 8q0 -2 2 -2t2 3q-1 3 -5 3t-5 -4q0 -6 7 -6t7 7q-1 5 -6 6',
    squares: 'M4 1h10v10h-10zM10 5h10v10h-10z',
    rings: 'M12 6.500a1.500 1.500 0 1 0 .01 0zM8 4a6 6 0 0 0 0 8M16 4a6 6 0 0 1 0 8M4.500 1.500a10 10 0 0 0 0 13M19.500 1.500a10 10 0 0 1 0 13',
    metronome: 'M7 15l3 -14h4l3 14zM12 12l6 -9M8 12h8',
    square: 'M1 13h3v-10h5v10h5v-10h5v10h4',
    eqHigh: 'M2 1v14M6 1v14M10 1v14M14 1v14M18 1v14M22 1v14M1 11h2M5 8h2M9 9h2M13 6h2M17 4h2M21 5h2',
    eqLow: 'M2 1v14M6 1v14M10 1v14M14 1v14M18 1v14M22 1v14M1 4h2M5 5h2M9 8h2M13 11h2M17 10h2M21 12h2',

    // delays
    steps: 'M2 15v-14M7 15v-11M12 15v-8M17 15v-5M22 15v-2',
    funnel: 'M2 1l7 7v6M22 1l-7 7v6M9 3a4 4 0 0 0 6 0M11 11h2M11 14h2',
    dots: 'F:M4 4a4 4 0 1 0 .01 0zM12 5a3 3 0 1 0 .01 0zM18 6a2 2 0 1 0 .01 0zM22 7a1 1 0 1 0 .01 0z',
    back: 'M22 3v10M17 5v6M12 7v2M9 2l-7 6l7 6',
    heads: 'M12 4a4 4 0 1 0 .01 0zM10 0h4M10 16h4M2 6v4M22 6v4M6 1l1 2M18 1l-1 2',
    reels: 'M6 2a4 4 0 1 0 .01 0zM18 2a4 4 0 1 0 .01 0zM6 14h12M6 6h0M18 6h0M10 6h4',

    // réverbes
    room: 'M1 1h22v14h-22zM7 5h10v6h-10zM1 1l6 4M23 1l-6 4M1 15l6 -4M23 15l-6 -4',
    chamber: 'M3 15v-8q0 -6 9 -6t9 6v8zM8 15v-5q0 -3 4 -3t4 3v5',
    hall: 'M2 15v-10M7 15v-13M12 15v-14M17 15v-13M22 15v-10M1 15h22',
    plate: 'M3 2h18v10h-18zM3 2l-2 -1M21 2l2 -1M3 12l-2 2M21 12l2 2M7 9q2.500 -5 5 -2t5 -2'
  };

  // Effet : couleur, motif.
  var pedals = {
    'bias.noisegate': ['ardoise', 'gate'],

    'LA2AComp': ['craie', 'vu'], 'BlueComp': ['bleu', 'squeeze'], 'Compressor': ['brique', 'inward'],
    'BassComp': ['olive', 'bars'], 'BBEOpticalComp': ['menthe', 'eye'],

    'Booster': ['corail', 'up'], 'KlonCentaurSilver': ['canard', 'twins'], 'DistortionTS9': ['vin', 'tube'],
    'Overdrive': ['lilas', 'clipped'], 'Fuzz': ['ocre', 'fuzz'], 'ProCoRat': ['ardoise', 'bolt'],
    'BassBigMuff': ['prune', 'muffs'], 'GuitarMuff': ['ciel', 'pick'], 'MaestroBassmaster': ['sapin', 'clef'],
    'SABdriver': ['sable', 'wheel'],

    'Tremolo': ['sapin', 'bursts'], 'ChorusAnalog': ['ciel', 'triple'], 'Flanger': ['brique', 'comb'],
    'Phaser': ['prune', 'cross'], 'Vibrato01': ['rose', 'bend'], 'UniVibe': ['canard', 'spiral'],
    'Cloner': ['menthe', 'squares'], 'MiniVibe': ['ocre', 'rings'], 'Tremolator': ['bleu', 'metronome'],
    'TremoloSquare': ['olive', 'square'], 'GuitarEQ6': ['ardoise', 'eqHigh'], 'BassEQ6': ['vin', 'eqLow'],

    'DelayMono': ['bleu', 'steps'], 'DelayEchoFilt': ['menthe', 'funnel'], 'VintageDelay': ['sable', 'dots'],
    'DelayReverse': ['prune', 'back'], 'DelayMultiHead': ['corail', 'heads'], 'DelayRe201': ['sapin', 'reels']
  };

  // Une couleur par famille de son, en deux tons : un ampli se reconnaît d'abord à sa famille.
  var soundPaint = {
    'Clean': ['#3f6fa8', '#8db8d6'], 'Glassy': ['#2b7f74', '#83c3b2'], 'Crunch': ['#b98322', '#e2bd6a'],
    'Hi-Gain': ['#a83a64', '#dc92ad'], 'Metal': ['#59636d', '#a3adb6'],
    'Acoustic': ['#7d5233', '#bd9163'], 'Bass': ['#5f4590', '#a996cf']
  };

  // Ampli : famille, format, haut-parleurs, ton du coffre (0 ou 1), toile (0 sombre, 1 claire, 2 teintée),
  // nombre de boutons (décoratif). Une tête n'a pas de haut-parleur : on y lit sa puissance.
  // Zéro haut-parleur pour un combo veut dire « nombre inconnu » : la grille reste unie.
  var amps = {
    'RolandJC120': ['Clean', 'combo', 2, 0, 0, 6], 'Twin': ['Clean', 'combo', 2, 1, 0, 5],
    'ADClean': ['Clean', 'combo', 2, 0, 1, 4], '94MatchDCV2': ['Clean', 'combo', 2, 1, 2, 4],
    'ODS50CN': ['Clean', 'tete', 0, 0, 0, 5],
    'Bassman': ['Glassy', 'combo', 4, 0, 1, 5], 'AC Boost': ['Glassy', 'combo', 2, 0, 0, 4],
    'Checkmate': ['Glassy', 'combo', 0, 1, 0, 3], 'TwoStoneSP50': ['Glassy', 'tete', 0, 1, 2, 5],
    'Deluxe65': ['Crunch', 'combo', 1, 1, 0, 3], 'Plexi': ['Crunch', 'tete', 0, 0, 1, 6],
    'OverDrivenJM45': ['Crunch', 'tete', 0, 1, 2, 6], 'OverDrivenLuxVerb': ['Crunch', 'combo', 1, 0, 1, 5],
    'BluesJrTweed': ['Crunch', 'combo', 1, 0, 0, 4],
    'Bogner': ['Hi-Gain', 'tete', 0, 0, 0, 6], 'OrangeAD30': ['Hi-Gain', 'tete', 0, 1, 1, 4],
    'AmericanHighGain': ['Hi-Gain', 'tete', 0, 0, 1, 6], 'SLO100': ['Hi-Gain', 'tete', 0, 1, 0, 6],
    'YJM100': ['Hi-Gain', 'tete', 0, 0, 2, 5],
    'Rectifier': ['Metal', 'tete', 0, 0, 1, 6], 'EVH': ['Metal', 'tete', 0, 1, 1, 6],
    '6505Plus': ['Metal', 'tete', 0, 0, 0, 5], 'SwitchAxeLead': ['Metal', 'tete', 0, 1, 2, 5],
    'Invader': ['Metal', 'tete', 0, 0, 2, 4], 'BE101': ['Metal', 'tete', 0, 1, 0, 5],
    'Acoustic': ['Acoustic', 'bois', 0, 0, 0, 3], 'AcousticAmpV2': ['Acoustic', 'bois', 0, 1, 0, 5],
    'FatAcousticV2': ['Acoustic', 'bois', 0, 0, 1, 4], 'FlatAcoustic': ['Acoustic', 'bois', 0, 1, 2, 3],
    'GK800': ['Bass', 'tete', 0, 0, 0, 6], 'Sunny3000': ['Bass', 'tete', 0, 1, 0, 5],
    'W600': ['Bass', 'tete', 0, 0, 1, 6], 'Hammer500': ['Bass', 'tete', 0, 1, 2, 4]
  };

  var REVERBS = ['room', 'room', 'chamber', 'hall', 'hall', 'hall', 'plate', 'plate', 'plate'];

  function rect(x, y, w, h, r, fill) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + fill + '"/>';
  }
  function circle(x, y, r, fill, cls) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"' +
      (cls ? ' class="' + cls + '" stroke="#161310" stroke-width="1"' : '') + '/>';
  }
  function line(d, color, width) {
    return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + width +
      '" stroke-linecap="round" stroke-linejoin="round"/>';
  }

  function motif(name, ink, x, y, scale) {
    var d = motifs[name];
    var solid = d.indexOf('F:') === 0;
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + scale + ')">' +
      (solid ? '<path d="' + d.slice(2) + '" fill="' + ink + '"/>' : line(d, ink, 1.6)) + '</g>';
  }

  // Pédale compacte : motif en haut, voyant et interrupteur en bas.
  function compact(color, drawing) {
    var c = paint[color];
    return rect(7, 2, 34, 44, 5, c[0]) + (drawing ? motif(drawing, c[1], 12, 8, 1) : '') +
      circle(24, 37, 5, c[1]) + circle(13, 37, 2, c[1], 'led');
  }

  // Boîtier large pour les delays et la réverbe : deux interrupteurs.
  function wide(color, drawing) {
    var c = paint[color];
    return rect(1, 7, 46, 34, 5, c[0]) + motif(drawing, c[1], 12, 11, 1) +
      circle(12, 34, 3.5, c[1]) + circle(36, 34, 3.5, c[1]) + circle(24, 34, 2, c[1], 'led');
  }

  // Haut-parleurs : de simples contours fins, ton sur ton, pour rester lisible en petit.
  function speakers(count, x, y, w, h, ring, soft) {
    if (!count) return '';
    var cols = count === 1 ? 1 : 2;
    var rows = Math.ceil(count / cols);
    var r = Math.min(w / cols, h / rows) / 2 - (count === 1 ? 3.5 : 2);
    var out = '';
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        out += '<circle class="hp" cx="' + (x + w * (i + 0.5) / cols).toFixed(1) + '" cy="' + (y + h * (j + 0.5) / rows).toFixed(1) +
          '" r="' + r.toFixed(1) + '" fill="none" stroke="' + ring + '" stroke-width="0.7"' + (soft ? ' opacity=".45"' : '') + '/>';
      }
    }
    return out;
  }

  // Façade : une rangée de boutons, et le voyant à droite.
  function panel(count, x, y, w, ink) {
    var d = '';
    for (var i = 0; i < count; i++) d += 'M' + (x + 3 + i * (w - 12) / 5.5).toFixed(1) + ' ' + y + 'h0';
    return line(d, ink, 2) + circle(x + w - 3.5, y, 1.8, ink, 'led');
  }

  function amp(a, watts) {
    var tones = soundPaint[a[0]];
    var body = tones[a[3]];
    var ink = a[3] ? DARK : LIGHT;
    var cloth = ['#241c18', '#e9dfcf', tones[1 - a[3]]][a[4]];
    var ring = a[4] === 0 ? '#54483f' : a[4] === 1 ? '#c6baa8' : a[3] ? tones[1] : tones[0];
    var box = function (x, y, w, h) { return rect(x, y, w, h, 1.5, cloth) + speakers(a[2], x + 1, y + 1, w - 2, h - 2, ring, a[4] === 2); };

    if (a[1] === 'combo') {
      if (a[2] <= 1) return rect(7, 6, 34, 38, 3, body) + panel(a[5], 9, 11, 30, ink) + box(10, 16, 28, 25);
      if (a[2] === 2) return rect(1, 9, 46, 32, 3, body) + panel(a[5], 4, 14.5, 40, ink) + box(4, 19.5, 40, 18.5);
      return rect(4, 2, 40, 44, 3, body) + panel(a[5], 7, 7, 34, ink) + box(7, 12, 34, 31);
    }
    if (a[1] === 'tete') {
      // Poignée, façade, puis la puissance en watts si elle est connue.
      var digits = a[4] === 1 || (a[4] === 2 && (!a[3] || a[0] === 'Crunch')) ? DARK : LIGHT;
      return line('M17 11.500v-2.500h14v2.500', body, 2.2) + rect(1, 11, 46, 28, 3, body) + panel(a[5], 4, 16.5, 40, ink) +
        rect(4, 21.5, 40, 14.5, 1.5, cloth) + (watts ? '<text x="24" y="32.800" text-anchor="middle" font-size="11.500" ' +
        'font-weight="700" font-family="system-ui, Roboto, sans-serif" fill="' + digits + '">' + watts + '</text>' : '');
    }
    // Acoustique : caisse arrondie, grille unie.
    return rect(4, 7, 40, 34, 8, body) + panel(a[5], 8, 13, 32, ink) + rect(9, 18, 30, 19, 4, cloth);
  }

  /** Rend le dessin d'un effet. Un effet inconnu reçoit une pédale unie. */
  function svg(name, params) {
    var body;
    if (amps.hasOwnProperty(name)) {
      body = amp(amps[name], Catalog.ampInfo[name][3]);
    } else if (name === 'bias.reverb') {
      var type = Math.min(8, Math.max(0, Math.round(((params && params[6]) || 0) * 10)));
      body = wide('lilas', REVERBS[type]);
    } else if (pedals.hasOwnProperty(name)) {
      var p = pedals[name];
      body = /Delay/.test(name) ? wide(p[0], p[1]) : compact(p[0], p[1]);
    } else {
      body = compact('ardoise', null);
    }
    return '<svg viewBox="0 0 48 48" aria-hidden="true">' + body + '</svg>';
  }

  var api = {
    svg: svg,
    soundColor: function (sound) { return soundPaint[sound] ? soundPaint[sound][0] : null; },
    soundOf: function (name) { return amps.hasOwnProperty(name) ? amps[name][0] : null; },
    formatOf: function (name) { return amps.hasOwnProperty(name) ? amps[name].slice(1, 3) : null; },
    has: function (name) { return amps.hasOwnProperty(name) || pedals.hasOwnProperty(name) || name === 'bias.reverb'; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Art = api;
})(this);
