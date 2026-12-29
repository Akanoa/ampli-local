/*
 * Ampli Local - noms des effets et de leurs réglages.
 * Correspondances tirées de la référence publiée par Ignitron (BSD 3 clauses).
 * Les effets des packs payants (JH.*) ne sont pas proposés au choix.
 */
(function (root) {
  'use strict';

  var I18n = typeof module !== 'undefined' && module.exports ? require('./i18n.js') : root.I18n;
  var t = I18n.t;

  var AMP = ['Gain', 'Aigus', 'Médiums', 'Graves', 'Volume'];

  // Un réglage entre crochets est un interrupteur.
  var families = [
    { id: 'gate', label: 'Noise gate', effects: {
      'bias.noisegate': ['Noise gate', ['Seuil', 'Déclin']]
    } },
    { id: 'comp', label: 'Compresseur', effects: {
      'LA2AComp': ['LA Comp', ['[Limiteur]', 'Gain', 'Réduction']],
      'BlueComp': ['Sustain Comp', ['Niveau', 'Tonalité', 'Attaque', 'Sustain']],
      'Compressor': ['Red Comp', ['Sortie', 'Sensibilité']],
      'BassComp': ['Bass Comp', ['Compression', 'Gain']],
      'BBEOpticalComp': ['Optical Comp', ['Volume', 'Compression', '[Pad]']]
    } },
    { id: 'drive', label: 'Saturation', effects: {
      'Booster': ['Booster', ['Gain']],
      'KlonCentaurSilver': ['Clone Drive', ['Sortie', 'Aigus', 'Gain']],
      'DistortionTS9': ['Tube Drive', ['Saturation', 'Tonalité', 'Niveau']],
      'Overdrive': ['Over Drive', ['Niveau', 'Tonalité', 'Saturation']],
      'Fuzz': ['Fuzz Face', ['Volume', 'Fuzz']],
      'ProCoRat': ['Black Op', ['Distorsion', 'Filtre', 'Volume']],
      'BassBigMuff': ['Bass Muff', ['Volume', 'Tonalité', 'Sustain']],
      'GuitarMuff': ['Guitar Muff', ['Volume', 'Tonalité', 'Sustain']],
      'MaestroBassmaster': ['Bassmaster', ['Volume cuivré', 'Sensibilité', 'Volume basse']],
      'SABdriver': ['SAB Driver', ['Volume', 'Tonalité', 'Saturation', '[LP / HP]']]
    } },
    { id: 'amp', label: 'Ampli', effects: {
      'RolandJC120': ['Silver 120', AMP],
      'Twin': ['Black Duo', AMP],
      'ADClean': ['AD Clean', AMP],
      '94MatchDCV2': ['Match DC', AMP],
      'ODS50CN': ['ODS 50', AMP],
      'BluesJrTweed': ['Blues Boy', AMP],
      'Bassman': ['Tweed Bass', AMP],
      'AC Boost': ['AC Boost', AMP],
      'Checkmate': ['Checkmate', AMP],
      'TwoStoneSP50': ['Two Stone SP50', AMP],
      'Deluxe65': ['American Deluxe', AMP],
      'Plexi': ['Plexiglas', AMP],
      'OverDrivenJM45': ['JM45', AMP],
      'OverDrivenLuxVerb': ['Lux Verb', AMP],
      'Bogner': ['RB 101', AMP],
      'OrangeAD30': ['British 30', AMP],
      'AmericanHighGain': ['American High Gain', AMP],
      'SLO100': ['SLO 100', AMP],
      'YJM100': ['YJM100', AMP],
      'Rectifier': ['Treadplate', AMP],
      'EVH': ['Insane', AMP],
      '6505Plus': ['Insane 6508', AMP],
      'SwitchAxeLead': ['SwitchAxe', AMP],
      'Invader': ['Rocker V', AMP],
      'BE101': ['BE 101', AMP],
      'Acoustic': ['Pure Acoustic', AMP],
      'AcousticAmpV2': ['Fishboy', AMP],
      'FatAcousticV2': ['Jumbo', AMP],
      'FlatAcoustic': ['Flat Acoustic', AMP],
      'GK800': ['RB-800', AMP],
      'Sunny3000': ['Sunny 3000', AMP],
      'W600': ['W600', AMP],
      'Hammer500': ['Hammer 500', AMP]
    } },
    { id: 'mod', label: 'Modulation', effects: {
      'Tremolo': ['Tremolo', ['Vitesse', 'Profondeur', 'Niveau']],
      'ChorusAnalog': ['Chorus', ['Niveau d’effet', 'Vitesse', 'Profondeur', 'Tonalité']],
      'Flanger': ['Flanger', ['Vitesse', 'Mélange', 'Profondeur']],
      'Phaser': ['Phaser', ['Vitesse', 'Intensité']],
      'Vibrato01': ['Vibrato', ['Vitesse', 'Profondeur']],
      'UniVibe': ['UniVibe', ['Vitesse', '[Vibrato / chorus]', 'Intensité']],
      'Cloner': ['Cloner Chorus', ['Vitesse', '[Profondeur]']],
      'MiniVibe': ['Classic Vibe', ['Vitesse', 'Intensité']],
      'Tremolator': ['Tremolator', ['Profondeur', 'Vitesse', '[Caler sur le tempo]']],
      'TremoloSquare': ['Tremolo Square', ['Vitesse', 'Profondeur', 'Niveau']],
      'GuitarEQ6': ['Guitar EQ', ['Niveau', '100 Hz', '200 Hz', '400 Hz', '800 Hz', '1,6 kHz', '3,2 kHz']],
      'BassEQ6': ['Bass EQ', ['Niveau', '50 Hz', '120 Hz', '400 Hz', '800 Hz', '4,5 kHz', '10 kHz']]
    } },
    { id: 'delay', label: 'Delay', effects: {
      'DelayMono': ['Digital Delay', ['Niveau d’effet', 'Répétitions', 'Temps', 'Mode', '[Caler sur le tempo]']],
      'DelayEchoFilt': ['Echo Filt', ['Temps', 'Répétitions', 'Niveau', 'Tonalité', '[Caler sur le tempo]']],
      'VintageDelay': ['Vintage Delay', ['Temps', 'Intensité', 'Écho', '[Caler sur le tempo]']],
      'DelayReverse': ['Reverse Delay', ['Mélange', 'Déclin', 'Filtre', 'Temps', '[Caler sur le tempo]']],
      'DelayMultiHead': ['Multi Head', ['Temps', 'Intensité', 'Volume d’écho', 'Têtes', '[Caler sur le tempo]']],
      'DelayRe201': ['Echo Tape', ['Sustain', 'Volume', 'Tonalité', 'Court / long']]
    } },
    { id: 'reverb', label: 'Réverbe', effects: {
      'bias.reverb': ['Réverbe', ['Niveau', 'Amortissement', 'Densité', 'Durée', 'Coupe-bas', 'Coupe-haut', 'Type']]
    } }
  ];

  // Les sept positions du sélecteur du Spark 40, avec leurs équivalents français pour la recherche.
  var sounds = [
    { id: 'Clean', words: 'clair propre' }, { id: 'Glassy', words: 'cristallin' },
    { id: 'Crunch', words: 'crunch' }, { id: 'Hi-Gain', words: 'highgain sature' },
    { id: 'Metal', words: 'metal' }, { id: 'Acoustic', words: 'acoustique' }, { id: 'Bass', words: 'basse' }
  ];

  // Ampli : famille de son, modèle réel qui l'a inspiré (liste publiée par electrikjam.com),
  // puis format de ce modèle : « 2x12 » pour un combo, « tete » sinon, et sa puissance en watts.
  // Vide quand l'information n'est pas sûre.
  var ampInfo = {
    'RolandJC120': ['Clean', 'Roland JC-120', '2x12', 120], 'Twin': ['Clean', 'Fender Twin Reverb', '2x12', 85],
    'ADClean': ['Clean', 'Orange AD30, canal clair', '2x12', 30], '94MatchDCV2': ['Clean', 'Matchless DC-30', '2x12', 30],
    'ODS50CN': ['Clean', 'Dumble ODS 50', 'tete', 50],
    'Bassman': ['Glassy', 'Fender Bassman', '4x10', 45], 'AC Boost': ['Glassy', 'Vox AC30', '2x12', 30],
    'Checkmate': ['Glassy', 'Teisco Checkmate 20', 'combo', 0], 'TwoStoneSP50': ['Glassy', 'Two-Rock Studio Pro 50', 'tete', 50],
    'Deluxe65': ['Crunch', 'Fender ’57 Custom Deluxe', '1x12', 12], 'Plexi': ['Crunch', 'Marshall Super Lead 100', 'tete', 100],
    'OverDrivenJM45': ['Crunch', 'Marshall JTM45', 'tete', 45],
    'OverDrivenLuxVerb': ['Crunch', 'Fender Deluxe Reverb', '1x12', 22],
    'BluesJrTweed': ['Crunch', 'Fender Blues Junior', '1x12', 15],
    'Bogner': ['Hi-Gain', 'Bogner Ecstasy 101', 'tete', 100], 'OrangeAD30': ['Hi-Gain', 'Orange AD30', 'tete', 30],
    'AmericanHighGain': ['Hi-Gain', 'Mesa Boogie JP-2C', 'tete', 100], 'SLO100': ['Hi-Gain', 'Soldano SLO-100', 'tete', 100],
    'YJM100': ['Hi-Gain', 'Marshall YJM100', 'tete', 100],
    'Rectifier': ['Metal', 'Mesa Boogie Triple Rectifier', 'tete', 150], 'EVH': ['Metal', 'EVH 5150 III', 'tete', 100],
    '6505Plus': ['Metal', 'Peavey 6505', 'tete', 120], 'SwitchAxeLead': ['Metal', 'Hughes & Kettner Switchblade', 'tete', 100],
    'Invader': ['Metal', 'Orange Rockerverb 50', 'tete', 50], 'BE101': ['Metal', 'Friedman BE-100', 'tete', 100],
    'Acoustic': ['Acoustic', '', '', 0], 'AcousticAmpV2': ['Acoustic', 'Ampli Fishman', '', 0],
    'FatAcousticV2': ['Acoustic', '', '', 0], 'FlatAcoustic': ['Acoustic', '', '', 0],
    'GK800': ['Bass', 'Gallien-Krueger 800RB', 'tete', 0], 'Sunny3000': ['Bass', 'Sunn 300T', 'tete', 300],
    'W600': ['Bass', 'Eden WTP600', 'tete', 600], 'Hammer500': ['Bass', 'Aguilar Tone Hammer 500', 'tete', 500]
  };

  /** « Combo 2 x 12, 85 W », « Tête, 100 W » ou rien. */
  function ampSpecs(name) {
    var a = ampInfo[name];
    if (!a || !a[2]) return '';
    var format = a[2] === 'tete' ? t('Tête') : a[2] === 'combo' ? t('Combo') : 'Combo ' + a[2].replace('x', '×');
    return format + (a[3] ? ', ' + a[3] + ' W' : '');
  }

  // Réglages qui n'acceptent que quelques valeurs.
  var choices = {
    'DelayMono:3': [[0.3, '50 ms'], [0.4, '200 ms'], [0.6, '500 ms'], [0.72, '1 s']],
    'DelayMultiHead:3': [[0, '1 + 3'], [0.35, '1 + 2'], [0.65, '2 + 3'], [0.95, '1 + 2 + 3']],
    'bias.reverb:6': [[0, 'Room Studio A'], [0.1, 'Room Studio B'], [0.2, 'Chamber'],
      [0.3, 'Hall Natural'], [0.4, 'Hall Medium'], [0.5, 'Hall Ambient'],
      [0.6, 'Plate Short'], [0.7, 'Plate Rich'], [0.8, 'Plate Long']]
  };

  function find(name) {
    for (var i = 0; i < families.length; i++) {
      var e = families[i].effects[name];
      if (e) return { family: families[i], label: e[0], params: e[1] };
    }
    return null;
  }

  function effectLabel(name) {
    var e = find(name);
    if (e) return t(e.label);
    return name.indexOf('JH.') === 0 ? t('{0} (pack payant)', name.slice(3)) : name;
  }

  function param(name, index) {
    var e = find(name);
    var raw = e && e.params[index];
    var isSwitch = !!raw && raw.charAt(0) === '[';
    return {
      known: !!raw,
      label: raw ? t(raw.replace(/^\[|\]$/g, '')) : t('Réglage {0}', index + 1),
      isSwitch: isSwitch,
      choices: choices[name + ':' + index] || null
    };
  }

  /** Réglages de départ quand on change d'effet : un ampli garde ceux du précédent. */
  function defaults(name, previous) {
    var e = find(name);
    if (e.family.id === 'amp' && previous && previous.length === 5) return previous.slice();
    return e.params.map(function (p, i) {
      if (p.charAt(0) === '[') return 0;
      var c = choices[name + ':' + i];
      return c ? c[1][0] : 0.5;
    });
  }

  /** Point de départ d'un nouveau preset : un ampli clair à mi-course, tous les effets coupés. */
  function neutralPreset(name) {
    var start = ['bias.noisegate', 'LA2AComp', 'Booster', 'Twin', 'ChorusAnalog', 'DelayMono', 'bias.reverb'];
    return {
      name: name, version: '0.7', description: '', icon: 'icon.png', bpm: 120,
      pedals: start.map(function (effect, i) {
        return { name: effect, on: i === 3, params: defaults(effect) };
      })
    };
  }

  function norm(text) {
    var s = String(text).toLowerCase();
    if (s.normalize) s = s.normalize('NFD');
    return s.replace(/[^a-z0-9]/g, '');
  }

  /**
   * Cherche par nom, sans tenir compte des accents, de la casse ni des espaces.
   * Comptent aussi : le nom technique, le modèle d'inspiration et la famille de son.
   * @param family limite à une famille d'effets ; sound limite à une famille de son (amplis)
   */
  function search(query, family, sound) {
    var words = String(query).split(/\s+/).map(norm).filter(Boolean);
    var found = [];
    (family ? [family] : families).forEach(function (f) {
      var group = [];
      Object.keys(f.effects).forEach(function (name) {
        var info = ampInfo[name] || ['', ''];
        if (sound && info[0] !== sound) return;
        var kind = sounds.filter(function (x) { return x.id === info[0]; })[0];
        var fields = [norm(f.effects[name][0]), norm(t(f.effects[name][0])), norm(name), norm(info[1]), norm(t(info[1])), norm(ampSpecs(name).replace('×', 'x'))]
          .concat(kind ? [norm(kind.id)].concat(kind.words.split(' ')) : [], family ? [] : [norm(f.label), norm(t(f.label))]);
        var ok = words.every(function (w) {
          return fields.some(function (field) { return field.indexOf(w) >= 0; });
        });
        if (ok) {
          group.push({ family: f, name: name, label: t(f.effects[name][0]), sound: info[0], like: t(info[1]),
            rank: kind ? sounds.indexOf(kind) * 100 + group.length : group.length });
        }
      });
      group.sort(function (x, y) { return x.rank - y.rank; });
      found = found.concat(group);
    });
    return found;
  }

  var api = {
    norm: norm, neutralPreset: neutralPreset, search: search, sounds: sounds, ampInfo: ampInfo, ampSpecs: ampSpecs,
    families: families, find: find, effectLabel: effectLabel, param: param, defaults: defaults,
    isPaidPack: function (name) { return name.indexOf('JH.') === 0; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Catalog = api;
})(this);
