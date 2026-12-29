/* Lancer avec : node tests/test.js */
'use strict';
const assert = require('assert');
const P = require('../assets/www/protocol.js');
const { Engine } = require('../assets/www/engine.js');
const { Simulator } = require('../assets/www/simulator.js');
const Catalog = require('../assets/www/catalog.js');
const Art = require('../assets/www/art.js');
const Presets = require('../assets/www/presets.js');
const I18n = require('../assets/www/i18n.js');
const fs = require('fs');
const path = require('path');
const Logos = require('../assets/www/logos.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Enregistrement d'un vrai Spark 40, publié dans paulhamsh/Spark (Apache 2.0).
const REAL_FROM_AMP = [
  '01fe000041ff6a000000000000000000f001046b0301200f001900005924003734323532313100372d433241412d00343133352d3846f7f00104190301000f011939322d370043464441303146103531363727312d20436c65616e2330f7f00104420301200f02192e37',
  '01fe000041ff6a0000000000000000002731402d436c65616e280069636f6e2e706e4a674a4270000017f7f00104090301080f03192e62696100732e6e6f69736530676174654313003b114a3d756e4301f7f001046d0301580f0419114a3e29192f1202114a00000400',
  '01fe000041ff6a000000000000000000002a436f6d7040726573736f7243f7f00104260301680f05191200114a6e3e2a3b1001114a143f7f474b27426f606f737465724311f7f001041d0301300f061900114a3f080f1f7824547769366e431500114a3f341d09790111',
  '01fe000041ff6a0000000000000000004a3ef7f00104460301280f071961740a021b114a3e417054032b114a3e7b13490453114a3f2079532cf7f00104370301000f081943686f72007573416e616c6f3667421400114a3e3541153201114a3ff7f001042c0301000f09',
  '01fe000041ff6a00000000000000000019115b1e0223114a3e5d4944034b114a3e000000290044656c61794d6ff7f00104760301600f0a196e6f43156600114a3e1f31206601114a3e6e24611602114a3e7b2457f7f00104590301300f0b1903114a3f341b556a04114a',
  '01fe000041ff6a0000000000000000003f090000002b62696100732e7265766572f7f00104070301300f0c19624317000b114a3e2d3027013b114a3e28193b023b114a3e60173203f7f00104240301180f0d19114a3f315b162004114a3e795b797a05114a3e6e594a38',
  '01fe000041ff2400000000000000000006114a3e19f7f00104640301180f0e03191a7df7'
].join('');

// Preset envoyé par l'appli d'origine, même source.
const REAL_TO_AMP = [
  '01fe000053fead000000000000000000f0013a15010124030000007f5924003037303739303600332d393441392d00343142312d41420031442d30324342004335443030373902302b53696c7665407220536869702308302e3727312d43106c65616e286963406f6e2e706e674a3242700000172e62006961732e6e6f6940736567617465424d1300114a3e0d210d6c01114a3e66080d5102114a0000000200284c41324143186f6d704313f7',
  '01fe000053fead000000000000000000f0013a1501013403010000114a003000000001114a3f305a367e02114a3e093f034b27426f6f307374657242110073114a3f387b4a2b00526f6c616e644a304331323043150033114a3f215964012b114a3e104a360223114a3e22285d0333114a3f2b5b210463114a3f4e476d2640436c6f6e6572430d1200114a3e4c620c1b01114a00000002002c56696e746100676544656c61791b421400114af7',
  '01fe000053fe81000000000000000000f0013a150101300302593e416a143601114a3e597b403602114a3e56721f1603114a3f000000012b626961732e7260657665726243171600114a3e12491b5601114a3e5113475602114a3e1437673603114a3e46517c0604114a3f1507530605114a3f2666666606114a3e4c4c4d0134f7'
];

function parseAll(hex, sizes) {
  const out = [];
  const warnings = [];
  const parser = new P.StreamParser((m) => out.push(m), (w) => warnings.push(w));
  const bytes = P.fromHex(hex);
  for (let i = 0, k = 0; i < bytes.length; k++) {
    const n = sizes ? sizes[k % sizes.length] : bytes.length;
    parser.push(bytes.slice(i, i + n));
    i += n;
  }
  return { out, warnings };
}

test('exemple de la documentation : réglage de LA2AComp', () => {
  const view = new DataView(new ArrayBuffer(4));
  view.setUint32(0, 0x3f4d42c4);
  const c = P.commands.setParam('LA2AComp', 1, view.getFloat32(0));
  const [block] = P.buildToAmp(c.cmd, c.sub, c.data, 0x32);
  assert.strictEqual(P.toHex(block),
    '01fe000053fe2a00' + '0000000000000000' + 'f00132400104' +
    '0208284c41324143' + '106f6d70014a3f4d' + '024244' + 'f7');
});

test('preset réel reçu du Spark 40', () => {
  const { out, warnings } = parseAll(REAL_FROM_AMP);
  assert.strictEqual(out.length, 1);
  assert.deepStrictEqual(warnings, []);
  const p = P.decodePreset(out[0].data);
  assert.strictEqual(p.name, '1-Clean');
  assert.strictEqual(p.pedals.length, 7);
  assert.deepStrictEqual(p.pedals.map((e) => e.name),
    ['bias.noisegate', 'Compressor', 'Booster', 'Twin', 'ChorusAnalog', 'DelayMono', 'bias.reverb']);
  assert.strictEqual(p.checksumOk, true);
  assert.ok(p.pedals.every((e) => e.params.every((v) => v >= 0 && v <= 1)));
});

test('même résultat quel que soit le découpage des paquets Bluetooth', () => {
  const ref = JSON.stringify(parseAll(REAL_FROM_AMP).out);
  for (const sizes of [[1], [2], [7], [20], [100, 6], [90, 16], [13, 1, 1, 50]]) {
    assert.strictEqual(JSON.stringify(parseAll(REAL_FROM_AMP, sizes).out), ref, 'découpage ' + sizes);
  }
});

test('preset réel de l’appli : décodé puis réencodé à l’identique', () => {
  const { out } = parseAll(REAL_TO_AMP.join(''));
  assert.strictEqual(out.length, 1);
  const p = P.decodePreset(out[0].data);
  assert.strictEqual(p.name, 'Silver Ship');
  const again = P.encodePreset(p, 0x7f);
  // Le dernier octet de cet exemple a été écrit à la main par son auteur.
  assert.strictEqual(P.toHex(again.slice(0, -1)), P.toHex(out[0].data.slice(0, -1)));
  const blocks = P.buildToAmp(0x01, 0x01, out[0].data, 0x3a);
  assert.strictEqual(blocks.length, 3);
  blocks.forEach((b, i) => {
    const expected = P.fromHex(REAL_TO_AMP[i]);
    expected[19] = b[19]; // somme de contrôle fixe (0x15) dans l'exemple
    assert.strictEqual(P.toHex(b), P.toHex(expected), 'bloc ' + i);
    assert.ok(b.length <= 0xad);
    assert.strictEqual(b[6], b.length);
  });
});

test('demande de preset conforme à la documentation', () => {
  const c = P.commands.getPreset(2);
  const [b] = P.buildToAmp(c.cmd, c.sub, c.data, 4);
  assert.strictEqual(b.length, 0x3c);
  assert.strictEqual(P.toHex(b.slice(16, 18)), 'f001');
  assert.strictEqual(P.toHex(b.slice(20, 25)), '0201000002');
});

test('un preset tenant en un seul morceau garde son en-tête', () => {
  const [b] = P.buildToAmp(0x01, 0x01, [0, 0x7f, 1, 2], 1);
  assert.deepStrictEqual(P.unpack7(b.slice(22, -1)), [1, 0, 4, 0, 0x7f, 1, 2]);
});

test('octets parasites et messages coupés ignorés sans blocage', () => {
  const { out, warnings } = parseAll('ff00f0010203' + REAL_FROM_AMP);
  assert.strictEqual(out.length, 1);
  assert.ok(warnings.length >= 1);
});

function link(options) {
  const log = [];
  const changes = [];
  let engine;
  const sim = new Simulator((b) => engine.receive(b), options);
  engine = new Engine((b) => sim.write(b), (r) => changes.push(r), (t) => log.push(t));
  return { engine, sim, log, changes };
}

test('connexion : lecture complète sans rien modifier', async () => {
  const { engine, sim } = link();
  await engine.start();
  assert.strictEqual(engine.state.name, 'Spark 40');
  assert.strictEqual(engine.state.firmware, '1.7.9.3');
  assert.strictEqual(engine.state.live.name, 'Demo clair');
  assert.deepStrictEqual(engine.state.slots.map((s) => s.name),
    ['Demo clair', 'Demo crunch', 'Demo lead', 'Demo acoustique']);
  assert.ok(sim.received.every((m) => m.cmd === 0x02), 'uniquement des lectures');
  engine.stop();
});

test('état courant reconnu même si l’ampli ne le marque pas', async () => {
  const { engine, sim } = link();
  sim._reply = (function (reply) {
    return function (cmd, sub, data, seq) {
      if (cmd === 3 && sub === 1 && data[0] === 1) data = [0].concat(data.slice(1));
      return reply.call(sim, cmd, sub, data, seq);
    };
  })(sim._reply);
  await engine.start();
  assert.strictEqual(engine.state.live.name, 'Demo clair');
  engine.stop();
});

test('un message perdu est renvoyé', async () => {
  const { engine, sim, log } = link();
  sim.dropNext = 1;
  await engine.start();
  assert.strictEqual(engine.state.live.name, 'Demo clair');
  assert.ok(log.some((l) => l.includes('trying again')));
  engine.stop();
});

test('changement de bouton, effet et réglage', async () => {
  const { engine, sim } = link({ packet: 20 });
  await engine.start();
  await engine.selectSlot(2);
  assert.strictEqual(engine.state.live.name, 'Demo lead');
  await engine.setOn('Flanger', true);
  assert.strictEqual(sim._pedal('Flanger').on, true);
  for (let i = 0; i <= 50; i++) {
    engine.setParam('SLO100', 0, i / 50);
    await wait(4);
  }
  await wait(400);
  assert.ok(Math.abs(sim._pedal('SLO100').params[0] - 1) < 1e-6, 'la dernière valeur arrive');
  const sent = sim.received.filter((m) => m.cmd === 1 && m.sub === 4).length;
  assert.ok(sent < 12, 'curseur régulé : ' + sent + ' envois pour 51 mouvements');
  engine.stop();
});

test('remplacement d’un effet', async () => {
  const { engine, sim } = link();
  await engine.start();
  await engine.swapEffect('Twin', 'Plexi', Catalog.defaults('Plexi', engine.state.live.pedals[3].params));
  assert.strictEqual(engine.state.live.pedals[3].name, 'Plexi');
  assert.strictEqual(engine.state.live.pedals[3].params.length, 5);
  assert.ok(Math.abs(sim._pedal('Plexi').params[0] - 0.35) < 1e-6, 'réglages conservés');
  engine.stop();
});

test('jouer un preset du téléphone ne touche pas aux quatre boutons', async () => {
  const { engine, sim } = link();
  await engine.start();
  const before = JSON.stringify(sim.slots.slice(0, 4));
  const preset = Presets.clean(P.decodePreset(parseAll(REAL_FROM_AMP).out[0].data));
  await engine.playPreset(preset);
  assert.strictEqual(sim.lastChecksumOk, true);
  assert.strictEqual(engine.state.slot, 127);
  assert.strictEqual(engine.state.live.name, '1-Clean');
  assert.strictEqual(JSON.stringify(sim.slots.slice(0, 4)), before);
  engine.stop();
});

test('écrire sur un bouton ne change que celui-là', async () => {
  const { engine, sim } = link();
  await engine.start();
  const others = JSON.stringify([sim.slots[0], sim.slots[1], sim.slots[2]]);
  const preset = Presets.clean(P.decodePreset(parseAll(REAL_FROM_AMP).out[0].data));
  preset.name = 'Été à la plage';
  await engine.storePreset(preset, 3);
  assert.strictEqual(sim.slots[3].name, 'Ete a la plage');
  assert.strictEqual(engine.state.slots[3].name, 'Ete a la plage');
  assert.strictEqual(JSON.stringify([sim.slots[0], sim.slots[1], sim.slots[2]]), others);
  engine.stop();
});

test('gestes faits sur l’ampli', async () => {
  const { engine, sim } = link();
  await engine.start();
  sim.turnKnob('Twin', 0, 0.9);
  await wait(60);
  assert.ok(Math.abs(engine.state.live.pedals[3].params[0] - 0.9) < 1e-6);
  assert.strictEqual(engine.state.modified, true);
  sim.pressButton(1);
  await wait(600);
  assert.strictEqual(engine.state.slot, 1);
  assert.strictEqual(engine.state.live.name, 'Demo crunch');
  engine.stop();
});

test('déconnexion pendant un échange : pas de promesse suspendue', async () => {
  const { engine } = link({ delay: 5000 });
  const p = engine.start();
  await wait(30);
  engine.stop();
  await assert.rejects(p, /disconnected/);
});

test('ampli muet : erreur claire', async () => {
  const { engine, sim } = link();
  await engine.start();
  sim.dropNext = 99;
  await assert.rejects(engine.setOn('Twin', false), /ne répond pas/);
  engine.stop();
});

test('importation : les trois formats donnent le même preset', () => {
  const pedals = P.decodePreset(parseAll(REAL_FROM_AMP).out[0].data).pedals;
  const mine = { presets: [{ name: 'X', bpm: 100, pedals }] };
  const ignitron = { Name: 'X', BPM: 100, Pedals: pedals.map((p) => ({ Name: p.name, IsOn: p.on, Parameters: p.params })) };
  const original = { bpm: 100, meta: { name: 'X' }, sigpath: pedals.map((p) => ({
    dspId: p.name, active: p.on, params: p.params.map((value, index) => ({ value, index })).reverse() })) };
  const keys = [mine, ignitron, [original]].map((o) => Presets.soundKey(Presets.parseFile(JSON.stringify(o))[0]));
  assert.strictEqual(keys[0], keys[1]);
  assert.strictEqual(keys[0], keys[2]);
  assert.deepStrictEqual(Presets.parseFile('{"bonjour":1}'), []);
  assert.throws(() => Presets.parseFile('pas du json'));
});

test('bibliothèque : enregistrer, relire, renommer, supprimer', () => {
  let disk = null;
  const open = () => new Presets.Library(() => disk, (t) => { disk = t; });
  const lib = open();
  const preset = P.decodePreset(parseAll(REAL_FROM_AMP).out[0].data);
  const a = lib.add(preset);
  const b = lib.add(preset);
  assert.strictEqual(b.name, '1-Clean (2)');
  assert.ok(lib.hasSound(preset));
  lib.rename(a.uuid, 'Répète <b>');
  const again = open();
  assert.deepStrictEqual(again.items.map((i) => i.name), ['1-Clean (2)', 'Répète <b>']);
  again.remove(b.uuid);
  assert.strictEqual(open().items.length, 1);
  disk = '{abîmé';
  assert.strictEqual(open().broken, true);
});

test('bibliothèque : mise à jour, lien avec le bouton, liste limitée', () => {
  let disk = null;
  const lib = new Presets.Library(() => disk, (t) => { disk = t; });
  const preset = P.decodePreset(parseAll(REAL_FROM_AMP).out[0].data);
  const a = lib.add(preset, 'Solo');
  assert.strictEqual(a.uuid, preset.uuid, 'identifiant conservé');
  assert.notStrictEqual(lib.add(preset, 'Autre').uuid, preset.uuid, 'jamais deux fois le même');
  const louder = JSON.parse(JSON.stringify(preset));
  louder.pedals[3].params[4] = 1;
  assert.ok(lib.update(a.uuid, louder));
  assert.strictEqual(lib.get(a.uuid).name, 'Solo', 'nom conservé');
  assert.strictEqual(lib.findSound(louder).name, 'Solo');
  assert.strictEqual(lib.update('inconnu', louder), false);
  const short = new Presets.Library(() => null, () => true, 5);
  for (let i = 0; i < 8; i++) { louder.pedals[3].params[0] = i / 10; short.add(louder, 'n' + i); }
  assert.deepStrictEqual(short.items.map((i) => i.name), ['n7', 'n6', 'n5', 'n4', 'n3']);
});

test('le moteur prévient avant de quitter un son modifié', async () => {
  const { engine, sim, changes } = link();
  await engine.start();
  await engine.selectSlot(1);
  assert.ok(!changes.includes('leaving'), 'rien à garder sans modification');
  await engine.setOn('Phaser', true);
  await engine.selectSlot(2);
  assert.strictEqual(changes.filter((c) => c === 'leaving').length, 1);
  await engine.setOn('Flanger', true);
  sim.pressButton(0);
  await wait(500);
  assert.strictEqual(changes.filter((c) => c === 'leaving').length, 2, 'aussi depuis les boutons de l’ampli');
  engine.stop();
});

test('catalogue : chaque effet a des réglages de départ valides', () => {
  Catalog.families.forEach((f) => Object.keys(f.effects).forEach((name) => {
    const d = Catalog.defaults(name);
    assert.strictEqual(d.length, f.effects[name][1].length, name);
    assert.ok(d.every((v) => v >= 0 && v <= 1), name);
    assert.ok(name.length <= 31);
  }));
});

test('recherche par nom', () => {
  const names = (q, f) => Catalog.search(q, f).map((x) => x.label);
  const amps = Catalog.families[3];
  assert.strictEqual(names('').length, 68);
  assert.strictEqual(names('', amps).length, 33);
  assert.deepStrictEqual(names('PLEXI'), ['Plexiglas']);
  assert.deepStrictEqual(names('slo100'), ['SLO 100']);
  assert.deepStrictEqual(names('slo 100'), ['SLO 100']);
  assert.deepStrictEqual(names('blues boy'), ['Blues Boy']);
  assert.deepStrictEqual(names('twin'), ['Black Duo']);
  assert.deepStrictEqual(names('ts9'), ['Tube Drive']);
  assert.deepStrictEqual(names('réverbe'), names('reverbe'));
  assert.strictEqual(names('delay').length, 6);
  assert.ok(names('ampli').length >= 33);
  assert.deepStrictEqual(names('chorus', amps), []);
  assert.deepStrictEqual(names('zzz'), []);
  assert.deepStrictEqual(names('.*('), names(''));
  assert.deepStrictEqual(names('marshall').sort(), ['JM45', 'Plexiglas', 'YJM100']);
  assert.deepStrictEqual(names('mesa', amps), ['American High Gain', 'Treadplate']);
  assert.deepStrictEqual(names('AC30'), ['AC Boost']);
  assert.deepStrictEqual(names('clair', amps).length, 5);
  assert.deepStrictEqual(names('basse', amps), ['RB-800', 'Sunny 3000', 'W600', 'Hammer 500']);
  assert.deepStrictEqual(Catalog.search('fender', amps, 'Crunch').map((x) => x.label).sort(), ['American Deluxe', 'Blues Boy', 'Lux Verb']);
  const counts = Catalog.sounds.map((s) => Catalog.search('', amps, s.id).length);
  assert.deepStrictEqual(counts, [5, 4, 5, 5, 6, 4, 4]);
  assert.deepStrictEqual(Object.keys(Catalog.ampInfo).sort(), Object.keys(amps.effects).sort());
});

test('dessins des amplis conformes au catalogue', () => {
  Object.keys(Catalog.ampInfo).forEach((name) => {
    const [sound, , format] = Catalog.ampInfo[name];
    const [shape, count] = Art.formatOf(name);
    assert.strictEqual(Art.soundOf(name), sound, name);
    if (format === 'tete') assert.strictEqual(shape, 'tete', name);
    else if (format) assert.strictEqual(shape, 'combo', name);
    // Le nombre de haut-parleurs dessinés est exactement celui du modèle, zéro si c'est une tête ou inconnu.
    const expected = /^\dx/.test(format) ? Number(format[0]) : 0;
    assert.strictEqual(count, expected, name);
    assert.strictEqual((Art.svg(name).match(/class="hp"/g) || []).length, expected, name + ' : haut-parleurs visibles');
    const watts = Catalog.ampInfo[name][3];
    assert.strictEqual(Art.svg(name).includes('<text'), format === 'tete' && watts > 0, name + ' : puissance');
  });
  assert.strictEqual(Catalog.ampSpecs('Twin'), 'Combo 2×12, 85 W');
  assert.strictEqual(Catalog.ampSpecs('Checkmate'), 'Combo');
  assert.strictEqual(Catalog.ampSpecs('Acoustic'), '');
  assert.strictEqual(Catalog.search('4x10').length, 1);
});

test('dessins : un par effet, tous différents, sans fichier externe', () => {
  const seen = new Map();
  Catalog.families.forEach((f) => Object.keys(f.effects).forEach((name) => {
    assert.ok(Art.has(name), 'pas de dessin pour ' + name);
    const svg = Art.svg(name);
    assert.ok(!/undefined|NaN|href|url\(/.test(svg), name);
    assert.ok(!seen.has(svg), name + ' identique à ' + seen.get(svg));
    seen.set(svg, name);
  }));
  assert.strictEqual(new Set([0, 0.2, 0.3, 0.6].map((t) => Art.svg('bias.reverb', [0, 0, 0, 0, 0, 0, t]))).size, 4);
  assert.ok(!Art.svg('<img src=x>').includes('img'), 'un nom importé n’entre jamais dans le SVG');
  assert.ok(Art.svg('toString').includes('<svg'));
});

test('preset neutre : complet, un seul ampli actif, identique après un aller-retour', () => {
  const p = Catalog.neutralPreset('Essai');
  assert.strictEqual(p.pedals.length, 7);
  p.pedals.forEach((pedal, i) => {
    const effect = Catalog.families[i].effects[pedal.name];
    assert.ok(effect, pedal.name + ' n’est pas dans la famille ' + i);
    assert.strictEqual(pedal.on, i === 3);
    assert.ok(pedal.params.length && pedal.params.every((v) => v >= 0 && v <= 1), pedal.name);
  });
  assert.notStrictEqual(Catalog.neutralPreset('a').pedals[0].params, Catalog.neutralPreset('b').pedals[0].params);
});

test('logos : tous différents, lisibles sur chaque couleur, inconnus ignorés', () => {
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.substr(i, 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  Logos.colors.forEach((c) => assert.ok((lum(c.value) + 0.05) / (lum(Logos.INK) + 0.05) > 4.5, c.label));
  const drawings = Logos.ids.map((id) => Logos.svg(id + ':ambre'));
  assert.strictEqual(new Set(drawings).size, 23);
  drawings.forEach((svg) => assert.ok(svg && !/undefined|NaN|class=|href|url\(/.test(svg)));
  ['', null, undefined, 'flamme', 'flamme:inconnu', 'constructor:ambre', '<img src=x>:ambre'].forEach((l) => assert.strictEqual(Logos.svg(l), ''));
});

test('logo d’un preset : gardé, exporté, relu, retiré, sans rien changer au son', () => {
  let disk = '';
  const open = () => new Presets.Library(() => disk, (t) => { disk = t; return true; });
  const lib = open();
  const p = lib.add(Catalog.neutralPreset('Essai'));
  const sound = Presets.soundKey(p);
  assert.ok(!('logo' in p));
  lib.setLogo(p.uuid, 'flamme:rouge');
  assert.strictEqual(open().get(p.uuid).logo, 'flamme:rouge');
  lib.update(p.uuid, Catalog.neutralPreset('Autre'));
  assert.strictEqual(open().get(p.uuid).logo, 'flamme:rouge', 'mettre à jour le son garde le logo');
  assert.strictEqual(Presets.parseFile(lib.toJson())[0].logo, 'flamme:rouge');
  assert.strictEqual(Presets.soundKey(p), sound);
  lib.setLogo(p.uuid, '<img src=x>');
  assert.ok(!('logo' in open().get(p.uuid)));
});

test('presets existants : chacun reçoit un logo selon son ampli, sans toucher aux choix déjà faits', () => {
  let disk = '';
  let writes = 0;
  const open = () => new Presets.Library(() => disk, (t) => { disk = t; writes++; return true; });
  const lib = open();
  const make = (amp) => { const p = Catalog.neutralPreset(amp); p.pedals[3] = { name: amp, on: true, params: Catalog.defaults(amp) }; return p; };
  ['Twin', 'RolandJC120', 'Rectifier', 'Plexi', 'Acoustic', 'JH.Inconnu'].forEach((a) => lib.add(a[0] === 'J' ? { ...make('Twin'), pedals: make('Twin').pedals.map((e, i) => (i === 3 ? { ...e, name: a } : e)) } : make(a)));
  const chosen = lib.add(make('Bogner'));
  lib.setLogo(chosen.uuid, 'coeur:rose');
  const drawing = lib.add(make('W600'));
  lib.setLogo(drawing.uuid, Logos.AMP);
  const old = open();
  const sounds = old.items.map(Presets.soundKey);
  old.useLogos((p) => Logos.suggest(Art.soundOf(p.pedals[3].name), old.items.map((i) => i.logo)));
  const after = open();
  assert.strictEqual(after.get(chosen.uuid).logo, 'coeur:rose');
  assert.strictEqual(after.get(drawing.uuid).logo, 'ampli');
  const logos = after.items.map((i) => i.logo);
  assert.strictEqual(new Set(logos).size, logos.length, 'tous différents');
  logos.forEach((l) => assert.ok(l === 'ampli' || Logos.svg(l), l));
  assert.ok(logos.includes('nuage:bleu') && logos.includes('crane:creme') && logos.includes('mediator:rose'));
  assert.deepStrictEqual(after.items.map(Presets.soundKey), sounds);
  writes = 0;
  after.useLogos(() => 'lune:bleu');
  assert.strictEqual(writes, 0, 'rien à refaire au lancement suivant');
  Catalog.sounds.forEach((s) => {
    const taken = [];
    for (let i = 0; i < 40; i++) { const l = Logos.suggest(s.id, taken); assert.ok(Logos.svg(l), l); taken.push(l); }
    assert.strictEqual(new Set(taken).size, 32);
  });
});

// ---- traductions

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const www = (file) => read('assets/www/' + file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/** Tous les textes que l'appli peut demander à traduire. */
function wanted() {
  const texts = new Set();
  ['app.js', 'catalog.js', 'presets.js'].forEach((file) => {
    for (const m of www(file).matchAll(/\bt\((?=([^\n]*))/g)) {
      const first = /^'((?:[^'\\]|\\.)*)'/.exec(m[1]);
      if (first) texts.add(first[1]);
      const either = /^[\w. ]+ \? '([^']*)' : '([^']*)'/.exec(m[1]);
      if (either) { texts.add(either[1]); texts.add(either[2]); }
    }
  });
  for (const m of read('assets/www/index.html').matchAll(/data-t="([^"]*)"/g)) texts.add(m[1]);
  for (const m of www('engine.js').matchAll(/new Error\('([^']*[A-ZÀ-Ý][^']* [^']*)'\)/g)) texts.add(m[1]);
  Catalog.families.forEach((f) => {
    texts.add(f.label);
    Object.keys(f.effects).forEach((name) => {
      if (/[^\x00-\x7f]|bias/.test(f.effects[name][0] + name)) texts.add(f.effects[name][0]);
      f.effects[name][1].forEach((p) => texts.add(p.replace(/^\[|\]$/g, '')));
    });
  });
  Object.values(Catalog.ampInfo).forEach((a) => { if (/canal|Ampli/.test(a[1])) texts.add(a[1]); });
  Logos.ids.forEach((id) => texts.add(Logos.label(id)));
  Logos.colors.forEach((c) => texts.add(c.label));
  // Côté Android : les phrases passées à l'interface, y compris celles coupées en deux lignes.
  ['BleLink', 'ClassicLink', 'Finder', 'MainActivity'].forEach((file) => {
    const java = read('src/org/amplilocal/app/' + file + '.java').replace(/"\s*\+\s*"/g, '');
    for (const m of java.matchAll(/(?:fail|lost|onEnd|emitMessage|emitText)\((?:"toast", |"[a-z-]+", |failureEvent, )?"([^"]*\.)"/g)) texts.add(m[1]);
  });
  texts.add('Ampli sans nom');
  return texts;
}

test('traduction : aucun texte ne manque et aucun ne sert à rien', () => {
  const texts = wanted();
  assert.ok(texts.size > 230, String(texts.size));
  Object.keys(I18n.names).filter((l) => l !== 'fr').forEach((l) => {
    const table = I18n.tables[l];
    assert.deepStrictEqual([...texts].filter((x) => !(x in table)), [], 'manquants en ' + l);
    assert.deepStrictEqual(Object.keys(table).filter((x) => !texts.has(x)), [], 'inutiles en ' + l);
    const holes = (x) => (x.match(/\{\d\}/g) || []).sort().join();
    Object.keys(table).forEach((x) => {
      assert.strictEqual(holes(table[x]), holes(x), x);
      assert.ok(table[x] && !/[«»]|[éèêàùç]| [:;?!]/.test(table[x]), 'encore du français : ' + table[x]);
    });
  });
});

test('traduction : pas de texte français écrit hors de t()', () => {
  ['app.js', 'engine.js', 'protocol.js'].forEach((file) => {
    www(file).split('\n').forEach((row) => {
      for (const m of row.matchAll(/'((?:[^'\\]|\\.)*)'/g)) {
        if (!/[éèêàùçÉÀ«»’…]/.test(m[1]) || m[1] === '…' || m[1] === 'Passer en français') continue;
        const before = row.slice(0, m.index);
        assert.ok(/\bt\([^)]*$/.test(before) || file === 'engine.js' && /new Error\($/.test(before), file + ' : ' + row.trim());
      }
    });
  });
});

test('traduction : langue inconnue en anglais, recherche dans les deux langues', () => {
  assert.deepStrictEqual(['fr-CA', 'en-GB', 'de-DE', '', undefined, 'constructor'].map(I18n.pick), ['fr', 'en', 'en', 'en', 'en', 'en']);
  try {
    I18n.use('en');
    assert.strictEqual(Catalog.effectLabel('bias.reverb'), 'Reverb');
    assert.strictEqual(Catalog.effectLabel('JH.Truc'), 'Truc (paid pack)');
    assert.strictEqual(Catalog.param('Twin', 1).label, 'Treble');
    assert.strictEqual(Catalog.ampSpecs('Plexi'), 'Head, 100 W');
    assert.strictEqual(Catalog.param('GuitarEQ6', 5).label, '1.6 kHz');
    ['reverb', 'réverbe'].forEach((q) => assert.ok(Catalog.search(q).some((x) => x.name === 'bias.reverb'), q));
    ['compressor', 'compresseur'].forEach((q) => assert.strictEqual(Catalog.search(q).filter((x) => x.family.id === 'comp').length, 5, q));
    assert.strictEqual(I18n.t('Bouton {0}, {1}', 2, 'Solo {0}'), 'Button 2, Solo {0}');
    assert.strictEqual(I18n.t('Mon preset à moi'), 'Mon preset à moi');
  } finally { I18n.use('fr'); }
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log('ok      ' + name);
    } catch (e) {
      failed++;
      console.log('ÉCHEC   ' + name + '\n        ' + (e.stack || e).toString().split('\n').slice(0, 6).join('\n        '));
    }
  }
  console.log(failed ? failed + ' échec(s)' : tests.length + ' tests réussis');
  process.exit(failed ? 1 : 0);
})();
