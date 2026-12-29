[English](README.md) | **Français**

# Everamp

**Votre Spark 40 continue de jouer, quoi qu'il arrive à ses serveurs.**

Petite appli Android pour piloter un Spark 40 en Bluetooth, sans compte, sans serveur et sans accès à Internet. Version de test 0.24.

Projet indépendant, ni fait ni approuvé par Positive Grid. Il ne contient aucun code ni contenu de leur appli.

## Ce qu'elle fait

- se connecter à l'ampli et lire ses 4 boutons et le son en cours
- activer, régler et remplacer les effets
- créer des presets, avec ou sans ampli connecté, et leur choisir un logo
- garder des presets sur le téléphone, les importer et les exporter en JSON
- écrire un preset sur un bouton, après confirmation et copie de l'ancien

Les effets des packs payants ne sont pas proposés et rien n'est fait pour les débloquer.

## Organisation

| Fichier | Rôle |
|---|---|
| `assets/www/i18n.js` | textes en français et en anglais |
| `assets/www/protocol.js` | codage et décodage des messages |
| `assets/www/engine.js` | file d'envoi, réponses, état de l'ampli |
| `assets/www/catalog.js` | noms des effets et des réglages |
| `assets/www/art.js` | dessins SVG originaux des effets |
| `assets/www/logos.js` | logos SVG originaux des presets |
| `assets/www/presets.js` | bibliothèque et importation |
| `assets/www/simulator.js` | ampli virtuel, pour travailler sans ampli et pour les tests |
| `assets/www/app.js` | interface |
| `src/` | partie Android : Bluetooth, fichiers, autorisations |

L'interface et le protocole sont en JavaScript simple, sans dépendance : ils peuvent être repris sur un autre système si Android change.

L'appli suit la langue du téléphone : français, ou anglais pour toutes les autres. On peut en changer dans l'onglet Options. Pour ajouter une langue, traduisez la table de `assets/www/i18n.js` ; `node tests/test.js` signale les textes oubliés. Le journal pour développeurs (Options, Avancé) est toujours en anglais, pour pouvoir être partagé.

L'appli s'appelait d'abord Ampli Local. Son identifiant Android reste `org.amplilocal.app`, pour que les mises à jour gardent les presets.

## Construire et tester

```
APKTOOL=/chemin/apktool.jar ./build.sh
node tests/test.js
python3 tests/ui_test.py
```

L'APK est signé avec `cle-de-test.jks` (mot de passe `amplilocal`), qui n'est pas dans le dépôt. Copiez la vôtre ici avant de construire : une mise à jour signée avec une autre clé obligerait à désinstaller l'appli, donc à perdre ses presets. Sans ce fichier, `build.sh` en crée une nouvelle. C'est une clé de test ; créez-en une privée avant de diffuser l'appli.

### Sur GitHub

À chaque envoi sur `main`, le workflow `APK` lance `tests/test.js` puis construit l'APK signé, à télécharger en bas de la page de l'exécution. La clé vient du secret `APK_SIGNING_KEY` (Settings, Secrets and variables, Actions), qui contient `cle-de-test.jks` en base64 :

```
base64 -w0 cle-de-test.jks
```

Sans ce secret, seuls les tests sont lancés.

Quand le numéro de version change dans `AndroidManifest.xml`, l'APK est aussi publié dans les « Releases », avec la section correspondante de `CHANGELOG.md`.

## Format des presets

```json
{"format": "everamp", "version": 1, "presets": [
  {"name": "Mon son", "bpm": 120, "pedals": [
    {"name": "bias.noisegate", "on": true, "params": [0.2, 0.2]}
  ]}
]}
```

Il faut 7 effets, dans l'ordre noise gate, compresseur, saturation, ampli, modulation, delay, réverbe. Les réglages vont de 0 à 1.

## Licence

Everamp est sous licence [MIT](LICENSE).

Il s'appuie sur deux projets libres, qui gardent leur propre licence :

- [Spark](https://github.com/paulhamsh/Spark) de Paul Hamshere, [Apache 2.0](licences-tiers/Spark-Apache-2.0.txt) : description du protocole Bluetooth et enregistrements utilisés dans les tests
- [Ignitron](https://github.com/stangreg/Ignitron) de stangreg, [BSD 3 clauses](licences-tiers/Ignitron-BSD-3-Clause.txt) : noms des effets et de leurs réglages, traduits en français

L'appli embarque ces mentions dans `assets/www/licences.txt`.
