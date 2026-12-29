/*
 * Ampli Local - logos des presets. Dessins originaux, un par identifiant.
 * Un logo s'écrit « dessin:couleur », par exemple « flamme:rouge ».
 */
(function (root) {
  'use strict';

  var INK = '#20160a';
  var colors = {
    ambre: ['Ambre', '#f2a33a'], rouge: ['Rouge', '#ee6a55'], rose: ['Rose', '#ee8fb4'], violet: ['Violet', '#ae95ea'],
    bleu: ['Bleu', '#74aeea'], turquoise: ['Turquoise', '#55bfb4'], vert: ['Vert', '#93bf5e'], creme: ['Crème', '#eadfc8']
  };

  function has(table, key) { return Object.prototype.hasOwnProperty.call(table, key); }
  function fill(d) { return '<path d="' + d + '"/>'; }
  function line(d, w) {
    return '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + (w || 3.5) + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function disc(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>'; }
  /** Partie évidée : elle reprend la couleur du fond. */
  function hole(shape) { return '<g class="hole">' + shape + '</g>'; }
  function around(n, shape) {
    var out = '';
    for (var i = 0; i < n; i++) out += '<g transform="rotate(' + (360 / n * i) + ' 24 24)">' + shape + '</g>';
    return out;
  }
  function star() {
    var d = '';
    for (var i = 0; i < 10; i++) {
      var r = i % 2 ? 6.8 : 15.5;
      var a = Math.PI * (i / 5 - 0.5);
      d += (i ? 'L' : 'M') + (24 + r * Math.cos(a)).toFixed(1) + ' ' + (25 + r * Math.sin(a)).toFixed(1);
    }
    return d + 'z';
  }

  var logos = {
    mediator: ['Médiator', fill('M24 38C17 32 10.500 23 10.500 16.500 10.500 11 18 10 24 10s13.500 1 13.500 6.500C37.500 23 31 32 24 38z')],
    guitare: ['Guitare', '<g transform="rotate(45 24 24)">' + fill('M22.500 8h3v16h-3z') + fill('M21 3.500h6v6h-6z') +
      fill('M24 19.500c4.500 0 6.500 2.500 6.500 5 0 2-1 2.800-1 4 0 1.600 3 3 3 7 0 4.500-4 7.500-8.500 7.500s-8.500-3-8.500-7.500c0-4 3-5.400 3-7 0-1.200-1-2-1-4 0-2.500 2-5 6.500-5z') +
      hole(disc(24, 29, 2.6) + fill('M20 36h8v2h-8z')) + '</g>'],
    note: ['Notes', disc(16, 33.500, 4.800) + disc(32, 30.500, 4.800) + fill('M17.800 13.500L36.800 9.500v21h-3V16.200l-13 2.800v14.500h-3z')],
    micro: ['Micro', '<rect x="18" y="8" width="12" height="19" rx="6"/>' + line('M13 21v1.500a11 11 0 0 0 22 0V21M24 34v5M18 39.500h12', 3)],
    casque: ['Casque', line('M11.500 29v-4a12.500 12.500 0 0 1 25 0v4', 3.500) + '<rect x="9" y="26" width="8.500" height="13" rx="3.500"/><rect x="30.500" y="26" width="8.500" height="13" rx="3.500"/>'],
    eclair: ['Éclair', fill('M28 7.500L12.500 27H22l-3 13.500L35.500 20H26z')],
    flamme: ['Flamme', fill('M25 7c1 7 10 11 10 21.500C35 35 30 40 24 40s-11-5-11-11.500c0-5 3-7.500 4-11.500 2 1 3.500 3 3.500 5.500C24 19 26 13 25 7z') +
      hole(fill('M24.500 25c.5 3 4 4.500 4 8.500a4.500 4.500 0 0 1-9 0c0-3.500 4-5 5-8.500z'))],
    etoile: ['Étoile', fill(star())],
    coeur: ['Cœur', fill('M24 38.500L11.800 26.200a7.800 7.800 0 0 1 0-11 7.800 7.800 0 0 1 11 0L24 16.400l1.200-1.200a7.800 7.800 0 0 1 11 0 7.800 7.800 0 0 1 0 11z')],
    crane: ['Crâne', fill('M24 8.500c8.500 0 14 5.500 14 13 0 5-2.500 8-5.500 9.500V37a2.500 2.500 0 0 1-2.500 2.500H18a2.500 2.500 0 0 1-2.500-2.500v-6C12.500 29.500 10 26.500 10 21.500c0-7.500 5.500-13 14-13z') +
      hole(disc(18, 22.500, 3.600) + disc(30, 22.500, 3.600) + fill('M24 26l2.200 4.200h-4.400z') + fill('M20.200 34.500h1.800v5h-1.800zM26 34.500h1.800v5H26z'))],
    couronne: ['Couronne', fill('M11.500 31.500L8.500 16l8.500 6.500L24 11l7 11.500 8.500-6.500-3 15.500z') + '<rect x="11.500" y="34" width="25" height="4" rx="1.500"/>'],
    diamant: ['Diamant', fill('M15 11h18l7.500 9.500L24 39 7.500 20.500z') + '<path class="cut" d="M8 20.500h32M18 20.500L24 38l6-17.500L24 11.500z"/>'],
    soleil: ['Soleil', disc(24, 24, 7.500) + around(8, line('M24 9v3.500', 3.500))],
    lune: ['Lune', fill('M28.500 9.500A15 15 0 1 0 39 29.500 12.500 12.500 0 0 1 28.500 9.500z') + disc(35, 15, 2)],
    nuage: ['Nuage', fill('M16 35a7.500 7.500 0 0 1-1.200-14.900A10 10 0 0 1 34 19.200 8 8 0 0 1 33 35z')],
    flocon: ['Flocon', around(6, line('M24 24V9M20 12l4 4 4-4', 3))],
    vague: ['Vagues', line('M8.500 17c4-5 7.700-5 10.300 0s6.300 5 10.400 0 7.600-5 10.300 0M8.500 26c4-5 7.700-5 10.300 0s6.300 5 10.400 0 7.600-5 10.300 0M8.500 35c4-5 7.700-5 10.300 0s6.300 5 10.400 0 7.600-5 10.300 0', 3.500)],
    montagne: ['Montagne', fill('M6.500 37L20 12l7.500 13 3.500-5.500L41.500 37z') + '<path class="cut" d="M13.500 23.500l3.800-2 2.700 2.800 2.700-2.800 3.800 2"/>'],
    cactus: ['Cactus', line('M24 38V13', 7.500) + line('M24 30h-7.500a3 3 0 0 1-3-3v-5M24 26h7.500a3 3 0 0 0 3-3v-5', 5) + line('M14 39h20', 3)],
    fleur: ['Fleur', around(6, disc(24, 14.500, 5.600)) + disc(24, 24, 7) + hole(disc(24, 24, 4.200))],
    patte: ['Patte', fill('M24 23c5 0 10 6 10 10.500 0 3-2.300 4.500-5 4.500-2 0-3-1-5-1s-3 1-5 1c-2.700 0-5-1.500-5-4.500C14 29 19 23 24 23z') +
      '<ellipse cx="11.500" cy="22.500" rx="3" ry="4"/><ellipse cx="19" cy="14" rx="3.300" ry="4.600"/><ellipse cx="29" cy="14" rx="3.300" ry="4.600"/><ellipse cx="36.500" cy="22.500" rx="3" ry="4"/>'],
    spirale: ['Spirale', line('M24 24a2.500 2.500 0 0 1 5 0 5.500 5.500 0 0 1-11 0 8.500 8.500 0 0 1 17 0 11.500 11.500 0 0 1-23 0 13 13 0 0 1 9.500-13', 3)],
    fusee: ['Fusée', '<g transform="rotate(40 24 24)">' + fill('M24 5c5 4 7 9 7 15 0 4-1 7.500-2.500 11h-9C18 27.500 17 24 17 20c0-6 2-11 7-15z') +
      fill('M16 23l-5 7v6l7-4zM32 23l5 7v6l-7-4zM21 33.500h6L24 42z') + hole(disc(24, 18, 3.200)) + '</g>']
  };

  function parse(logo) {
    var m = /^([a-z]{1,20}):([a-z]{1,20})$/.exec(logo || '');
    return m && has(logos, m[1]) && has(colors, m[2]) ? { id: m[1], color: m[2] } : null;
  }

  /** Dessin du logo, ou texte vide s'il est absent ou inconnu. */
  function svg(logo) {
    var l = parse(logo);
    if (!l) return '';
    var back = colors[l.color][1];
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="1" y="1" width="46" height="46" rx="11" fill="' + back + '"/><g fill="' + INK + '">' +
      logos[l.id][1].replace(/<g class="hole">/g, '<g fill="' + back + '">')
        .replace(/class="cut"/g, 'fill="none" stroke="' + back + '" stroke-width="1.800" stroke-linejoin="round"') + '</g></svg>';
  }

  // Logos proposés selon la famille de son de l'ampli, avec leur couleur de départ.
  var bySound = {
    'Clean': ['bleu', 'nuage', 'vague', 'lune', 'note'], 'Glassy': ['turquoise', 'diamant', 'flocon', 'etoile', 'lune'],
    'Crunch': ['ambre', 'eclair', 'mediator', 'cactus', 'soleil'], 'Hi-Gain': ['rouge', 'flamme', 'fusee', 'spirale', 'eclair'],
    'Metal': ['creme', 'crane', 'couronne', 'montagne', 'flamme'], 'Acoustic': ['vert', 'guitare', 'fleur', 'coeur', 'soleil'],
    'Bass': ['violet', 'casque', 'patte', 'note', 'montagne']
  };
  var anySound = ['rose', 'mediator', 'micro', 'etoile', 'guitare'];

  /** Premier logo de cette famille de son qui n'est pas encore pris. */
  function suggest(sound, taken) {
    var own = has(bySound, sound) ? bySound[sound] : anySound;
    var ids = own.slice(1);
    var order = [own[0]].concat(Object.keys(colors).filter(function (c) { return c !== own[0]; }));
    for (var c = 0; c < order.length; c++) {
      for (var i = 0; i < ids.length; i++) {
        if (taken.indexOf(ids[i] + ':' + order[c]) < 0) return ids[i] + ':' + order[c];
      }
    }
    return ids[0] + ':' + own[0];
  }

  var api = {
    AMP: 'ampli', // choix explicite du dessin de l'ampli à la place d'un logo
    suggest: suggest, svg: svg, parse: parse, INK: INK,
    ids: Object.keys(logos), label: function (id) { return logos[id][0]; },
    colors: Object.keys(colors).map(function (c) { return { id: c, label: colors[c][0], value: colors[c][1] }; })
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Logos = api;
})(this);
