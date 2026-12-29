**English** | [Français](README.fr.md)

# Everamp

**Keep your Spark 40 playing, whatever happens to its servers.**

A small Android app to control a Spark 40 amp over Bluetooth, with no account, no server and no Internet access. Test version 0.24.

The goal is to keep the amp usable even if the original app or its servers disappear one day.

Independent project, neither made nor endorsed by Positive Grid. It contains no code or content from their app.

> **Status:** works on a real Spark 40. Automated tests run on a simulated amp, so not every case has been checked on the real one: turn the volume down for your first try.

## What it does

- connects to the amp and reads its 4 buttons and the current sound
- turns effects on and off, adjusts them and swaps them
- creates presets, with or without an amp connected, each with its own logo
- keeps presets on the phone, and imports and exports them as JSON
- writes a preset to an amp button, after a confirmation and a copy of the old one

Effects from paid packs are not offered, and nothing is done to unlock them.

## Install

Download `Everamp.apk` from the [latest release](../../releases/latest) and open it on an Android 8 or later phone. Android will ask you to allow installs from your browser or file app.

## Languages

The app follows the phone's language: French, or English for everything else. You can change it in the Options tab.

To add a language, translate the table in `assets/www/i18n.js`. `node tests/test.js` reports any missing text. The developer log (Options, Advanced) is always in English, so it can be shared.

## Layout

| File | Role |
|---|---|
| `assets/www/i18n.js` | texts in French and English |
| `assets/www/protocol.js` | message encoding and decoding |
| `assets/www/engine.js` | send queue, replies, amp state |
| `assets/www/catalog.js` | names of effects and settings |
| `assets/www/art.js` | original SVG drawings of the effects |
| `assets/www/logos.js` | original SVG preset logos |
| `assets/www/presets.js` | library and import |
| `assets/www/simulator.js` | virtual amp, for working without an amp and for the tests |
| `assets/www/app.js` | user interface |
| `src/` | Android side: Bluetooth, files, permissions |

The interface and the protocol are plain JavaScript with no dependencies, so they can be reused on another system if Android changes. Code comments are in French.

The app was first called Ampli Local. Its Android identifier is still `org.amplilocal.app`, so that updates keep existing presets.

## Build and test

```
APKTOOL=/path/to/apktool.jar ./build.sh
node tests/test.js
python3 tests/ui_test.py
```

Android Studio is not needed: the packages to install are listed at the top of `build.sh`. `ui_test.py` needs Playwright with Chromium.

The APK is signed with `cle-de-test.jks` (password `amplilocal`), which is not in the repository. Copy yours here before building: an update signed with another key would force users to uninstall the app, and lose their presets. Without that file, `build.sh` creates a new key. It is a test key; create a private one before distributing your own version.

### On GitHub

On every push to `main`, the `APK` workflow runs `tests/test.js`, then builds the signed APK. The key comes from the `APK_SIGNING_KEY` secret (Settings, Secrets and variables, Actions), which holds `cle-de-test.jks` in base64:

```
base64 -w0 cle-de-test.jks
```

Without that secret, only the tests run.

When the version number changes in `AndroidManifest.xml`, the APK is also published as a release, with the matching section of `CHANGELOG.md`.

## Preset format

```json
{"format": "everamp", "version": 1, "presets": [
  {"name": "My sound", "bpm": 120, "pedals": [
    {"name": "bias.noisegate", "on": true, "params": [0.2, 0.2]}
  ]}
]}
```

There must be 7 effects, in this order: noise gate, compressor, drive, amp, modulation, delay, reverb. Settings go from 0 to 1.

## License

Everamp is under the [MIT](LICENSE) license.

It is based on two open-source projects, which keep their own licenses:

- [Spark](https://github.com/paulhamsh/Spark) by Paul Hamshere, [Apache 2.0](licences-tiers/Spark-Apache-2.0.txt): description of the Bluetooth protocol, and recordings used in the tests
- [Ignitron](https://github.com/stangreg/Ignitron) by stangreg, [BSD 3-Clause](licences-tiers/Ignitron-BSD-3-Clause.txt): names of the effects and of their settings

The app ships these notices in `assets/www/licences.txt`.
