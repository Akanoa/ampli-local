/*
 * Ampli Local - languages. French texts are the keys; English is looked up here.
 * To add a language: copy the `en` table under a new code, translate the right-hand side,
 * then add the code to `names`. tests/test.js reports any missing text.
 */
(function (root) {
  'use strict';

  var names = { fr: 'Français', en: 'English' };

  var en = {
    // en-tête et onglets
    'Non connecté': 'Not connected', 'Recherche de l’ampli…': 'Looking for the amp…', 'Connexion…': 'Connecting…',
    'Ouverture…': 'Opening…', 'Lecture des presets…': 'Reading presets…', 'Connecté': 'Connected', 'Aucun son': 'No sound output',
    'Sans ampli': 'Without amp', 'Quitter': 'Exit', 'Déconnecter': 'Disconnect', 'Annuler': 'Cancel',
    'Son': 'Sound', 'Mes presets': 'My presets', 'Options': 'Options',

    // connexion
    'Lecture des réglages de l’ampli…': 'Reading the amp’s settings…', 'Connexion à l’ampli…': 'Connecting to the amp…',
    'Recherche en cours': 'Searching', 'Choisissez votre ampli': 'Choose your amp',
    'À essayer en premier': 'Try this one first', 'Si l’autre ne marche pas': 'If the other one doesn’t work',
    'Les amplis Spark trouvés s’afficheront ici.': 'Spark amps will appear here as they are found.',
    'Chercher à nouveau': 'Search again', 'Allumez l’ampli': 'Turn on the amp',
    'Fermez d’abord l’appli d’origine : l’ampli n’accepte qu’un téléphone à la fois. Baissez aussi le volume pour ce premier essai.':
      'Close the original app first: the amp accepts only one phone at a time. Turn the volume down too for this first try.',
    'Reconnecter {0}': 'Reconnect {0}', 'Chercher l’ampli': 'Find the amp', 'Mode sans ampli': 'Use without an amp',
    'Version de test {0}, prévue pour le Spark 40. Cette appli n’a pas l’autorisation d’accéder à Internet. Elle n’est ni faite ni approuvée par Positive Grid.':
      'Test version {0}, made for the Spark 40. This app has no permission to access the Internet. It is neither made nor endorsed by Positive Grid.',
    'D’après les projets libres Spark de Paul Hamshere (Apache 2.0) et Ignitron de stangreg (BSD 3 clauses).':
      'Based on the open-source projects Spark by Paul Hamshere (Apache 2.0) and Ignitron by stangreg (BSD 3-Clause).',
    'Connecté, mais l’ampli ne répond pas. Fermez l’appli d’origine si elle est ouverte, puis réessayez. Si cela continue, partagez le journal, dans Options.':
      'Connected, but the amp isn’t answering. Close the original app if it is open, then try again. If this keeps happening, share the log, in Options.',
    'Aucun ampli trouvé. Vérifiez qu’il est allumé, proche, et que l’appli d’origine est fermée.':
      'No amp found. Check that it is on and nearby, and that the original app is closed.',
    'La connexion avec l’ampli a été perdue.': 'The connection to the amp was lost.',
    'L’appli s’est arrêtée la dernière fois. Le détail est dans le journal, dans Options.': 'The app stopped unexpectedly last time. Details are in the log, in Options.',

    // écran Son
    'Boutons de l’ampli': 'Amp buttons', 'Illisible': 'Unreadable', 'Changer le logo de {0}': 'Change the logo of {0}',
    'Repartir de zéro': 'Start over', 'Chercher un ampli ou un effet': 'Search for an amp or effect',
    'Avant l’ampli': 'Before the amp', 'Après l’ampli': 'After the amp',
    'Créer un preset': 'Create a preset', 'Enregistrer': 'Save',
    'Modifié, pas enregistré': 'Changed, not saved', 'Bouton {0}': 'Button {0}', 'Bouton {0}, aussi sur le téléphone': 'Button {0}, also on the phone',
    'Enregistré sur le téléphone': 'Saved on the phone', 'Pas enregistré': 'Not saved',
    'Joué depuis le téléphone': 'Played from the phone', 'Son actuel de l’ampli': 'Current amp sound',
    'Choisir : {0}, {1}': 'Choose: {0}, {1}', 'Réglages : {0}, {1}': 'Settings: {0}, {1}', 'Réglages de {0}': '{0} settings', '{0} actif': '{0} on',
    'Nouveau son': 'New sound', 'Sans nom': 'Untitled',

    // choix d'un ampli ou d'un effet
    'Filtrer': 'Filter', 'Chercher par nom': 'Search by name', 'Nom ou marque : twin, marshall…': 'Name or brand: twin, marshall…',
    'Nom : plexi, chorus, delay…': 'Name: plexi, chorus, delay…', 'Tous': 'All',
    'Aucun résultat.': 'No results.', 'Aucun résultat pour « {0} ».': 'No results for “{0}”.',
    'Aucun résultat dans ce filtre.': 'No results with this filter.', 'Aucun résultat pour « {0} » dans ce filtre.': 'No results for “{0}” with this filter.',
    'Touchez un modèle': 'Tap a model', 'Second appui : coupe la pédale': 'Tap again to turn a pedal off', 'Envoi à l’ampli…': 'Sending to the amp…',
    'Coupé': 'Off', 'Coupée': 'Off', 'Sans ampli, aucun son': 'No amp, no sound output', 'Actif sur l’ampli': 'On, playing on the amp',
    'Revenir à {0}': 'Back to {0}', 'Tout annuler': 'Undo all', 'Choisir l’ampli': 'Choose an amp', 'Chercher partout': 'Search everything', 'Terminé': 'Done',

    // création, logo, enregistrement
    'Nom': 'Name', 'Nom du preset': 'Preset name', 'Donnez-lui d’abord un nom.': 'Give it a name first.',
    'Ce son n’a pas pu être enregistré.': 'This sound could not be saved.', '« {0} » est dans Mes presets.': '“{0}” is in My presets.',
    'Dessin': 'Drawing', 'Dessin de l’ampli': 'Amp drawing', 'Couleur': 'Color', 'Choisir un logo': 'Choose a logo',
    'Enregistrer ce son': 'Save this sound', 'Sur le téléphone': 'On the phone', 'Déjà enregistré sous « {0} ».': 'Already saved as “{0}”.',
    'Mettre à jour « {0} »': 'Update “{0}”', '« {0} » est à jour.': '“{0}” is up to date.', 'Créer un nouveau preset': 'Create a new preset',
    'Sur un bouton de l’ampli': 'On an amp button', 'Bouton {0}, {1}': 'Button {0}, {1}', 'illisible': 'unreadable',
    'Le son précédent n’était pas enregistré. Retrouvez-le dans Mes presets, « Récupérer un son ».': 'Your previous sound wasn’t saved. Find it in My presets, “Recover a sound”.',
    'L’enregistrement sur le téléphone a échoué.': 'Saving to the phone failed.',

    // Mes presets
    'Mes presets ({0})': 'My presets ({0})',
    'Vos sons enregistrés sur ce téléphone. Touchez-en un pour le jouer, le modifier ou le mettre sur un bouton de l’ampli.':
      'Your sounds saved on this phone. Tap one to play it, edit it or put it on an amp button.',
    'Vous n’avez pas encore de preset. Réglez un son, puis enregistrez-le : il apparaîtra ici.': 'You have no presets yet. Set up a sound, then save it: it will appear here.',
    'Enregistrer le son en cours': 'Save the current sound',
    'Importer, exporter, récupérer…': 'Import, export, recover…', 'Importer, exporter, récupérer': 'Import, export, recover',
    'Copier les 4 boutons de l’ampli': 'Copy the amp’s 4 buttons', 'Enregistre leurs sons sur ce téléphone.': 'Saves their sounds on this phone.', 'Connectez d’abord l’ampli.': 'Connect the amp first.',
    'Importer un fichier': 'Import a file', 'Ajoute à votre liste les presets d’un fichier.': 'Adds the presets from a file to your list.',
    'Exporter tous mes presets': 'Export all my presets', 'Crée un fichier, pour les garder ou les partager.': 'Creates a file, to keep or share them.', 'Vous n’avez pas encore de preset.': 'You have no presets yet.',
    'Récupérer un son ({0})': 'Recover a sound ({0})', 'Récupérer un son': 'Recover a sound',
    'Retrouve un son quitté sans être enregistré.': 'Brings back a sound you left without saving.', 'Rien à récupérer pour le moment.': 'Nothing to recover right now.',
    'Disponible dans l’appli Android.': 'Available in the Android app.', 'mes-presets.json': 'my-presets.json',
    'Chercher dans mes presets': 'Search my presets', 'Aucun preset pour « {0} ».': 'No presets for “{0}”.',
    'En cours': 'Playing', 'Jouer': 'Play', 'Ouvrir et modifier': 'Open and edit', 'Fermer': 'Close',
    'Quand vous quittez un son sans l’enregistrer, il est gardé ici.': 'When you leave a sound without saving it, it is kept here.',
    'Vous y trouvez aussi les anciens réglages des presets que vous avez mis à jour. L’appli garde les 5 derniers sons.':
      'You will also find the old settings of presets you have updated. The app keeps the last 5 sounds.',
    'Enregistrer comme preset': 'Save as a preset', 'Supprimer': 'Delete',
    'Ce son utilise un effet d’un pack payant : l’ampli peut le refuser.': 'This sound uses an effect from a paid pack: the amp may refuse it.',
    'Mettre sur un bouton de l’ampli': 'Put on an amp button', 'Renommer': 'Rename', 'Changer le logo': 'Change the logo',
    'Supprimer « {0} » ?': 'Delete “{0}”?', 'Il sera effacé de ce téléphone. L’ampli ne change pas.': 'It will be erased from this phone. The amp doesn’t change.', 'Garder': 'Keep',
    'Sur quel bouton ?': 'Which button?', '{0} : {1}': '{0}: {1}', 'Nom sur l’ampli': 'Name on the amp',
    'Mettre à jour le bouton {0} ?': 'Update button {0}?', 'Remplacer « {0} » ?': 'Replace “{0}”?', 'Nom sur le bouton {0} de l’ampli :': 'Name on amp button {0}:',
    'L’ancien son est déjà dans Mes presets.': 'The old sound is already in My presets.',
    'Vous pourrez retrouver l’ancien son dans Mes presets, « Récupérer un son ».': 'You can get the old sound back in My presets, “Recover a sound”.',
    'Mettre à jour': 'Update', 'Remplacer': 'Replace', 'L’ancien son n’a pas pu être copié : rien n’a été modifié.': 'The old sound could not be copied: nothing was changed.',
    'Bouton {0} mis à jour et vérifié.': 'Button {0} updated and checked.',
    'Boutons lus : {0} sur 4. Réessayez pour les autres.': 'Buttons read: {0} of 4. Try again for the others.', 'Tout était déjà copié.': 'Everything was already copied.',
    '{0} presets copiés.': '{0} presets copied.', '1 preset copié.': '1 preset copied.', '{0} presets importés.': '{0} presets imported.', '1 preset importé.': '1 preset imported.',
    'Ce fichier ne contient aucun preset lisible.': 'This file contains no readable presets.', 'Ces presets étaient déjà là.': 'These presets were already here.',

    // options et journal
    'Langue': 'Language', 'Celle du téléphone': 'Same as the phone', 'À propos': 'About', 'Avancé': 'Advanced',
    'Journal pour développeurs': 'Developer log', 'Retour aux options': 'Back to options',
    'Rien pour le moment.': 'Nothing yet.', 'Partager le journal': 'Share the log',
    'Les échanges avec l’ampli. En cas de problème, partagez ce texte pour qu’on trouve la cause. Il contient les noms et réglages des presets.':
      'Messages exchanged with the amp. If something goes wrong, share this text to help find the cause. It contains preset names and settings.',

    // messages du moteur et de la partie Android
    'L’ampli ne répond pas.': 'The amp isn’t answering.', 'La relecture ne correspond pas au preset envoyé.': 'What the amp stored doesn’t match the preset sent.',
    'Connexion impossible. Éteignez et rallumez l’ampli, puis réessayez.': 'Could not connect. Turn the amp off and on, then try again.',
    'L’envoi vers l’ampli est bloqué. Reconnectez-vous.': 'Sending to the amp is stuck. Please reconnect.',
    'Cet appareil ne répond pas comme un Spark 40.': 'This device doesn’t answer like a Spark 40.',
    'Connexion impossible. Vérifiez que l’ampli est appairé dans les réglages Bluetooth du téléphone.': 'Could not connect. Check that the amp is paired in the phone’s Bluetooth settings.',
    'Le Bluetooth est éteint.': 'Bluetooth is off.', 'Ampli sans nom': 'Unnamed amp',
    'La recherche Bluetooth a échoué. Éteignez puis rallumez le Bluetooth du téléphone.': 'The Bluetooth search failed. Turn the phone’s Bluetooth off and on.',
    'Android bloque l’accès aux appareils à proximité. Autorisez-le dans Réglages > Applications > Ampli Local > Autorisations.':
      'Android is blocking access to nearby devices. Allow it in Settings > Apps > Ampli Local > Permissions.',
    'Ce téléphone n’a pas de Bluetooth.': 'This phone has no Bluetooth.', 'Activez le Bluetooth pour joindre l’ampli.': 'Turn on Bluetooth to reach the amp.',
    'Le Bluetooth du téléphone a renvoyé une erreur. Le détail est dans le journal, dans Options.': 'The phone’s Bluetooth returned an error. Details are in the log, in Options.',
    'Activez la localisation du téléphone : cette version d’Android l’exige pour chercher des appareils Bluetooth.':
      'Turn on the phone’s location: this version of Android needs it to search for Bluetooth devices.',
    'Ce fichier n’a pas pu être lu.': 'This file could not be read.', 'Presets exportés.': 'Presets exported.',
    'Le fichier n’a pas pu être écrit.': 'The file could not be written.', 'Aucune appli de fichiers n’est disponible.': 'No file app is available.',

    // familles et réglages
    'Noise gate': 'Noise gate', 'Compresseur': 'Compressor', 'Saturation': 'Drive', 'Ampli': 'Amp', 'Modulation': 'Modulation', 'Delay': 'Delay', 'Réverbe': 'Reverb',
    'Gain': 'Gain', 'Aigus': 'Treble', 'Médiums': 'Mid', 'Graves': 'Bass', 'Volume': 'Volume', 'Seuil': 'Threshold', 'Déclin': 'Decay',
    'Limiteur': 'Limiter', 'Réduction': 'Reduction', 'Niveau': 'Level', 'Tonalité': 'Tone', 'Attaque': 'Attack', 'Sustain': 'Sustain', 'Sortie': 'Output',
    'Sensibilité': 'Sensitivity', 'Compression': 'Compression', 'Pad': 'Pad', 'Fuzz': 'Fuzz', 'Distorsion': 'Distortion', 'Filtre': 'Filter',
    'Volume cuivré': 'Brass volume', 'Volume basse': 'Bass volume', 'LP / HP': 'LP / HP', 'Vitesse': 'Speed', 'Profondeur': 'Depth', 'Niveau d’effet': 'Effect level',
    'Mélange': 'Mix', 'Intensité': 'Intensity', 'Vibrato / chorus': 'Vibrato / chorus', 'Caler sur le tempo': 'Sync to tempo',
    '100 Hz': '100 Hz', '200 Hz': '200 Hz', '400 Hz': '400 Hz', '800 Hz': '800 Hz', '1,6 kHz': '1.6 kHz', '3,2 kHz': '3.2 kHz',
    '50 Hz': '50 Hz', '120 Hz': '120 Hz', '4,5 kHz': '4.5 kHz', '10 kHz': '10 kHz',
    'Répétitions': 'Feedback', 'Temps': 'Time', 'Mode': 'Mode', 'Écho': 'Echo', 'Volume d’écho': 'Echo volume', 'Têtes': 'Heads', 'Court / long': 'Short / long',
    'Amortissement': 'Damping', 'Densité': 'Density', 'Durée': 'Length', 'Coupe-bas': 'Low cut', 'Coupe-haut': 'High cut', 'Type': 'Type',
    'Réglage {0}': 'Setting {0}', '{0} (pack payant)': '{0} (paid pack)',
    'Tête': 'Head', 'Combo': 'Combo', 'Orange AD30, canal clair': 'Orange AD30, clean channel', 'Ampli Fishman': 'Fishman amp',

    // logos
    'Médiator': 'Pick', 'Guitare': 'Guitar', 'Notes': 'Notes', 'Micro': 'Microphone', 'Casque': 'Headphones', 'Éclair': 'Lightning', 'Flamme': 'Flame',
    'Étoile': 'Star', 'Cœur': 'Heart', 'Crâne': 'Skull', 'Couronne': 'Crown', 'Diamant': 'Diamond', 'Soleil': 'Sun', 'Lune': 'Moon', 'Nuage': 'Cloud',
    'Flocon': 'Snowflake', 'Vagues': 'Waves', 'Montagne': 'Mountain', 'Cactus': 'Cactus', 'Fleur': 'Flower', 'Patte': 'Paw', 'Spirale': 'Spiral', 'Fusée': 'Rocket',
    'Ambre': 'Amber', 'Rouge': 'Red', 'Rose': 'Pink', 'Violet': 'Purple', 'Bleu': 'Blue', 'Turquoise': 'Turquoise', 'Vert': 'Green', 'Crème': 'Cream'
  };

  var tables = { fr: {}, en: en };

  var api = {
    lang: 'fr',
    names: names,
    tables: tables,
    /** Phone language if we have it, English otherwise. */
    pick: function (wanted) {
      var code = String(wanted || '').slice(0, 2).toLowerCase();
      return Object.prototype.hasOwnProperty.call(names, code) ? code : 'en';
    },
    use: function (code) { api.lang = api.pick(code); },
    /** t('Bouton {0}', 2). An unknown text is returned as is, so names pass through unchanged. */
    t: function (text) {
      var table = tables[api.lang];
      var out = Object.prototype.hasOwnProperty.call(table, text) ? table[text] : text;
      var values = arguments;
      return out.replace(/\{(\d)\}/g, function (all, n) { return Number(n) + 1 < values.length ? String(values[Number(n) + 1]) : all; });
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.I18n = api;
})(this);
