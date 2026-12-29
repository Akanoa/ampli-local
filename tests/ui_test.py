"""Parcourt l'interface dans Chromium, avec un faux ampli à la place du Bluetooth.

    python3 tests/ui_test.py [dossier-captures]
"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = (ROOT / "assets/www/index.html").as_uri()
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None

# Même contrat que Bridge.java : des chaînes, et des événements asynchrones.
FAKE_NATIVE = """
window.disk = window.disk || {};
window.calls = [];
window.Native = {
  version: () => '0.1-test', deviceInfo: () => 'Banc de test', takeCrash: () => '',
  load: (n) => window.disk[n] || '', save: (n, t) => { window.disk[n] = t; return true; },
  scan: () => {
    calls.push('scan');
    setTimeout(() => onNative('device', {address: 'AA', name: 'Spark 40 Audio', kind: 'classic'}), 20);
    setTimeout(() => onNative('device', {address: 'BB', name: 'Spark 40 BLE', kind: 'ble'}), 60);
    setTimeout(() => onNative('scan-end', {}), 400);
  },
  stopScan: () => calls.push('stopScan'),
  connect: (a, k) => {
    calls.push('connect ' + a + ' ' + k);
    window.sim = new AmpSimulator.Simulator((b) => onNative('data', Protocol.toHex(b)), {packet: 90});
    setTimeout(() => onNative('connected', {}), 50);
  },
  disconnect: () => { calls.push('disconnect'); window.sim = null; },
  write: (hex) => { if (window.sim) window.sim.write(Protocol.fromHex(hex)); },
  importFile: () => onNative('import', window.nextImport),
  exportFile: (n, t) => { window.exported = t; },
  shareText: (t) => { window.shared = t; }
};
"""

checks = []


def check(name, ok):
    checks.append((name, bool(ok)))
    print(("ok      " if ok else "ÉCHEC   ") + name)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 390, "height": 780}, device_scale_factor=2, has_touch=True, locale="fr-FR")
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.add_init_script(FAKE_NATIVE)
        page.goto(PAGE)

        def shot(name):
            if SHOTS:
                SHOTS.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=str(SHOTS / (name + ".png")))

        def text(selector):
            return page.inner_text(selector)

        def toast():
            page.wait_for_selector("#toast:not([hidden])")
            t = text("#toast")
            page.evaluate("document.getElementById('toast').hidden = true")
            return t

        def more(action):
            """Actions occasionnelles de Mes presets."""
            page.click("text=Importer, exporter, récupérer…")
            page.click("#sheet >> text=" + action)

        def overflow():
            return page.evaluate("document.documentElement.scrollWidth > innerWidth || "
                                 "document.querySelector('main').scrollWidth > document.querySelector('main').clientWidth")

        shot("1-accueil")
        page.click("#tabs >> text=Mes presets")
        check("mes presets vide : explique quoi faire", "Vous n’avez pas encore de preset" in text("#view-presets")
              and page.locator("#view-presets button").count() == 2)
        shot("6-presets-vide")
        page.click("text=Importer, exporter, récupérer…")
        check("autres actions : ce qui ne sert pas encore est grisé", page.locator("#sheet button:disabled").count() == 3)
        page.click("#sheet >> text=Fermer")
        page.click("#tabs >> text=Son")
        check("écran d'accueil", "Allumez l’ampli" in text("main"))
        check("accueil : ni langue, ni journal, ni mentions", not any(w in text("#view-amp") for w in ("English", "Journal", "Positive Grid")))
        page.click("text=Chercher l’ampli")
        page.wait_for_selector("text=Choisissez votre ampli")
        names = page.locator(".device").all_inner_texts()
        check("la liaison basse consommation est proposée d'abord", "BLE" in names[0] and "Audio" in names[1])
        shot("2-recherche")
        page.click("text=Spark 40 BLE")
        page.wait_for_selector("#amp-status:text-is('Connecté')")
        page.wait_for_selector("text=Demo acoustique")
        check("connexion et lecture des quatre boutons", page.locator(".slot").count() == 4)
        check("sept effets affichés", page.locator(".pedal").count() == 7)
        check("un dessin par effet", page.locator(".pedal .art svg").count() == 7)
        shot("3-ampli")
        check("l'ampli est la première carte", "Black Duo" in text(".pedal >> nth=0"))
        check("aucun réglage ouvert d'emblée", page.locator("input[type=range]").count() == 0)
        check("modèle d'inspiration sur la carte", "Fender Twin Reverb" in text(".pedal >> nth=0"))
        for i in range(7):
            page.locator(".tune").nth(i).click()
        check("un bouton de réglages par carte", page.locator(".knobs").count() == 7)
        shot("3b-tout-ouvert")
        for i in range(7):
            page.locator(".tune").nth(i).click()
        check("les réglages se referment", page.locator(".knobs").count() == 0)

        page.click(".slot >> nth=2")
        page.wait_for_selector(".playing strong:has-text('Demo lead')")
        check("bouton 3 actif", page.get_attribute(".slot >> nth=2", "aria-pressed") == "true")

        page.click("[aria-label='Flanger actif']")
        page.wait_for_timeout(150)
        check("activer un effet arrive à l'ampli", page.evaluate("sim._pedal('Flanger').on") is True)

        page.click("[aria-label='Réglages de SLO 100']")
        slider = page.locator("input[data-effect='SLO100'][data-index='0']")
        slider.scroll_into_view_if_needed()
        box = slider.bounding_box()
        page.mouse.move(box["x"] + box["width"] * 0.7, box["y"] + box["height"] / 2)
        page.mouse.down()
        page.mouse.move(box["x"] + box["width"] * 0.3, box["y"] + box["height"] / 2, steps=12)
        page.mouse.up()
        page.wait_for_timeout(500)
        gain = page.evaluate("sim._pedal('SLO100').params[0]")
        shown = page.inner_text(".knob:has(input[data-effect='SLO100'][data-index='0']) output")
        check(f"curseur : ampli {gain:.2f}, affiché {shown}", 0.2 < gain < 0.4 and abs(float(shown.replace(",", ".")) / 10 - gain) < 0.006)
        check("son marqué comme modifié", "Modifié" in text(".playing"))
        shot("4-reglages")

        page.evaluate("sim.turnKnob('SLO100', 0, 0.9)")
        page.wait_for_timeout(120)
        check("bouton tourné sur l'ampli : curseur à jour", slider.input_value() == "90")

        page.click("[aria-label='Réglages de SLO 100']")
        page.click(".pedal strong:has-text('SLO 100')")
        check("33 amplis dessinés au choix", page.locator(".tile svg").count() == 33)
        check("l'ampli en cours est visible et marqué", page.locator(".tile[aria-pressed=true] b").inner_text() == "SLO 100"
              and page.locator(".tile[aria-pressed=true]").bounding_box()["y"] < 640)
        shot("5-choix")
        page.evaluate("document.querySelector('.results').scrollTop = 0")
        shot("5a-combos")

        def amp():
            page.wait_for_function("document.querySelector('.now span').textContent === 'Actif sur l’ampli'")
            return page.evaluate("sim.live.pedals[3].name")

        before_params = page.evaluate("JSON.stringify(sim.live.pedals[3].params.map((v) => v.toFixed(3)))")
        page.click(".tile:has-text('YJM100')")
        check("toucher un ampli le joue tout de suite", amp() == "YJM100")
        check("la grille reste ouverte", page.is_visible(".search-mode") and page.locator(".tile").count() == 33)
        check("mêmes réglages d'un ampli à l'autre", page.evaluate("JSON.stringify(sim.live.pedals[3].params.map((v) => v.toFixed(3)))") == before_params)
        page.click(".chips >> text=Metal")
        check("filtre Metal", page.locator(".tile").count() == 6)
        shot("5b-metal")
        page.click(".tile:has-text('Treadplate')")
        page.click(".tile:has-text('BE 101')")
        page.click(".tile:has-text('Rocker V')")
        page.wait_for_timeout(2500)
        check("trois touches d'affilée : seul le dernier reste", amp() == "Invader")
        shot("5f-essai")
        page.click("text=Revenir à SLO 100")
        page.wait_for_timeout(1500)
        check("retour à l'ampli de départ, avec ses réglages", amp() == "SLO100"
              and page.evaluate("JSON.stringify(sim.live.pedals[3].params.map((v) => v.toFixed(3)))") == before_params)
        check("bouton de retour masqué ensuite", not page.is_visible("text=Revenir à"))
        page.click(".chips >> text=Tous")
        page.fill("#sheet input", "marshall")
        names = page.locator(".tile b").all_inner_texts()
        check("recherche par marque", names == ["Plexiglas", "JM45", "YJM100"])
        shot("5c-marshall")
        page.fill("#sheet input", "xyz")
        check("recherche sans résultat", "Aucun résultat pour « xyz »" in text("#sheet"))
        page.fill("#sheet input", "plex")
        page.click(".tile:has-text('Plexiglas')")
        amp()

        check("un seul bouton : Terminé", page.locator(".search-bar button").all_inner_texts() == ["Terminé"])
        page.click("text=Terminé")
        page.wait_for_selector(".pedal strong:has-text('Plexiglas')")
        check("après le choix, les réglages restent fermés", page.locator(".knobs").count() == 0)

        # Une pédale : premier appui, elle joue ; second appui, elle est coupée
        note = "document.querySelector('.now span').textContent"
        page.click("#pedal-2 .open")
        page.click(".tile:has-text('Tube Drive')")
        page.wait_for_function(note + " === 'Actif sur l’ampli'")
        check("la pédale touchée joue", page.evaluate("sim.live.pedals[2].name + sim.live.pedals[2].on") == "DistortionTS9true")
        page.click(".tile:has-text('Tube Drive')")
        page.wait_for_function(note + " === 'Coupée'")
        check("second appui : pédale coupée", page.evaluate("sim.live.pedals[2].on") is False
              and "idle" in page.get_attribute(".tile:has-text('Tube Drive')", "class"))
        page.click("text=Tout annuler")
        page.wait_for_function("sim.live.pedals[2].name === 'KlonCentaurSilver' && sim.live.pedals[2].on")
        page.wait_for_selector(".undo", state="hidden")
        check("tout annuler remet la pédale de départ", True)
        page.click("text=Terminé")

        page.click(".finder")
        page.wait_for_timeout(50)
        check("recherche générale : clavier prêt", page.evaluate("document.activeElement.type") == "search")
        check("recherche générale : tous les effets", page.locator(".tile").count() == 68)
        page.set_viewport_size({"width": 390, "height": 420})
        page.keyboard.type("delay")
        shot("5d-clavier-ouvert")
        check("clavier ouvert : résultats visibles", page.locator(".tile").first.bounding_box()["y"] < 200)
        page.set_viewport_size({"width": 390, "height": 780})
        check("recherche générale : delay", page.locator(".tile").count() == 6)
        page.click("#sheet >> text=Echo Tape")
        page.wait_for_function("sim.live.pedals[5].name === 'DelayRe201' && sim.live.pedals[5].on")
        page.wait_for_function(note + " === 'Actif sur l’ampli'")
        check("retour Android : ferme la grille", page.evaluate("onBack()") is True and not page.is_visible(".search-mode"))
        check("la carte affiche l'effet choisi", "Echo Tape" in text("#pedal-5"))
        page.click("#pedal-6 .open")
        check("réverbe, modèle unique : la carte ouvre ses réglages", page.is_visible("#pedal-6 .knobs"))
        page.click("#pedal-6 .open")
        check("changement d'ampli", page.evaluate("sim._pedal('Plexi').params.length") == 5)

        # ---- Enregistrer : nouveau, mise à jour, bouton de l'ampli, récupération
        def lib():
            return page.evaluate("JSON.parse(disk['presets.json'] || '{\"presets\":[]}').presets")

        def lost():
            return page.evaluate("JSON.parse(disk['recuperation.json'] || '{\"presets\":[]}').presets")

        status = "document.getElementById('modified').textContent"
        check("son modifié signalé", page.evaluate(status) == "Modifié, pas enregistré")
        page.click(".actions >> text=Enregistrer")
        shot("7a-enregistrer")
        check("panneau : téléphone et boutons de l'ampli", page.locator("#sheet .slot").count() == 4
              and page.locator("#sheet >> text=Mettre à jour").count() == 0)
        page.click("#sheet >> text=Créer un nouveau preset")
        page.fill("#sheet input", "Solo <i>été</i>")
        page.click("#sheet >> text=Enregistrer >> nth=-1")
        check("nouveau preset", "est dans Mes presets" in toast() and lib()[0]["name"] == "Solo <i>été</i>")
        check("nom et état affichés", "Solo <i>été</i>" in text(".playing") and page.evaluate(status) == "Enregistré sur le téléphone")

        page.click("[aria-label='Phaser actif'], [aria-label='Flanger actif']")
        page.wait_for_timeout(200)
        check("modifié de nouveau", page.evaluate(status) == "Modifié, pas enregistré")
        page.click(".actions >> text=Enregistrer")
        shot("7b-mettre-a-jour")
        page.click("#sheet >> text=Mettre à jour « Solo")
        check("mise à jour du preset, sans doublon", "est à jour" in toast() and len(lib()) == 1)
        check("l'ancienne version reste récupérable", len(lost()) == 1 and lost()[0]["pedals"][4]["on"] != lib()[0]["pedals"][4]["on"])
        page.click(".actions >> text=Enregistrer")
        check("déjà enregistré : c'est dit", "Déjà enregistré sous" in text("#sheet"))
        page.click("#sheet >> text=Annuler")

        page.click("[aria-label='Echo Tape actif']")
        page.wait_for_timeout(200)
        page.click(".slot >> nth=0")
        check("quitter un son modifié le met de côté", "Récupérer un son" in toast() and len(lost()) == 2)
        page.wait_for_selector(".playing strong:has-text('Demo clair')")
        check("état d'un bouton non modifié", page.evaluate(status) == "Bouton 1")
        page.click(".slot >> nth=3")
        page.wait_for_selector(".playing strong:has-text('Demo acoustique')")
        check("rien à mettre de côté sans modification", len(lost()) == 2)

        page.click("#tabs >> text=Mes presets")
        check("nom affiché tel quel, sans interprétation", "Solo <i>été</i>" in text("#view-presets"))
        more("Récupérer un son (2)")
        shot("6a-non-enregistres")
        page.click("#sheet .row >> nth=0")
        page.click("#sheet >> text=Enregistrer comme preset")
        page.fill("#sheet input", "Recupere")
        page.click("#sheet >> text=Enregistrer >> nth=-1")
        page.wait_for_timeout(50)
        check("son récupéré", lib()[0]["name"] == "Recupere" and len(lost()) == 1)
        more("Copier les 4 boutons")
        check("copie des quatre boutons", "4 presets copiés" in toast())
        more("Copier les 4 boutons")
        check("pas de doublons", "déjà copié" in toast())
        check("le preset en cours est repéré", "Demo acoustique" in text(".row.current"))
        shot("6-presets")
        page.fill(".filter", "fender")
        check("recherche dans mes presets par marque", page.locator("#view-presets .row").count() == 1
              and "Demo clair" in text("#view-presets"))
        page.fill(".filter", "zzz")
        check("recherche sans résultat dans mes presets", "Aucun preset pour « zzz »" in text("#view-presets"))
        page.fill(".filter", "")

        before = page.evaluate("JSON.stringify(sim.slots.slice(0, 4))")
        page.click(".row:has-text('Recupere')")
        page.click("#sheet >> text=Jouer")
        page.wait_for_selector(".playing strong:has-text('Recupere')")
        check("jouer un preset ne modifie pas les boutons", page.evaluate("JSON.stringify(sim.slots.slice(0, 4))") == before)

        page.click(".actions >> text=Enregistrer")
        page.click("#sheet .slot >> nth=1")
        shot("7-confirmation")
        check("confirmation avant d'écraser", "Remplacer « Demo crunch »" in text("#sheet"))
        page.fill("#sheet input", "Live 2")
        page.click("#sheet button:has-text('Remplacer')")
        check("écriture vérifiée", "Bouton 2 mis à jour" in toast())
        check("l'ampli contient le nouveau son", page.evaluate("sim.slots[1].name + sim.slots[1].pedals[3].name") == "Live 2Plexi")
        check("les autres boutons sont intacts", page.evaluate("sim.slots[0].name + sim.slots[2].name") == "Demo clairDemo lead")

        page.click("[aria-label='Echo Tape actif']")
        page.wait_for_timeout(200)
        page.click(".actions >> text=Enregistrer")
        page.click("#sheet .slot >> nth=1")
        check("mettre à jour le bouton en cours", "Mettre à jour le bouton 2" in text("#sheet"))
        check("le bouton garde son nom", page.input_value("#sheet input") == "Live 2")
        count = len(lost())
        page.click("#sheet button:has-text('Mettre à jour')")
        toast()
        check("ancien contenu déjà dans Mes presets : pas de copie inutile", len(lost()) == count)
        check("bouton à jour", page.evaluate("sim.slots[1].pedals[5].on === sim.live.pedals[5].on"))
        for effect in ("#pedal-1", "#pedal-2"):
            page.click(effect + " .switch")
            page.wait_for_timeout(200)
            page.click(".actions >> text=Enregistrer")
            page.click("#sheet .slot >> nth=1")
            page.click("#sheet button:has-text('Mettre à jour')")
            toast()
        check("sinon, ancien contenu du bouton gardé", len(lost()) == count + 1 and lost()[0]["name"].startswith("Live 2"))

        # ---- Créer un preset, ampli connecté : on règle d'abord, on nomme à la fin
        slots_before = page.evaluate("JSON.stringify(sim.slots.slice(0, 4))")
        total = len(lib())
        page.click(".actions >> text=Repartir de zéro")
        page.wait_for_selector(".playing strong:has-text('Nouveau son')")
        check("création : effets coupés au départ, aucun nom demandé", page.locator("#sheet").is_hidden()
              and page.evaluate("sim.live.pedals.map((p) => p.on).join()") == "false,false,false,true,false,false,false")
        page.click("#pedal-3 .open")
        page.click(".tile:has-text('AC Boost')")
        amp()
        page.click("text=Terminé")
        page.wait_for_timeout(100)
        shot("8b-creation")
        page.click(".actions >> text=Créer un preset")
        page.click("#sheet >> text=Enregistrer")
        check("création : un nom est demandé", "Donnez-lui d’abord un nom" in text("#sheet"))
        page.fill("#sheet input", "Mon premier")
        shot("8a-creer")
        page.click("#sheet >> text=Enregistrer")
        check("création : enregistré avec les réglages", "Mon premier" in toast() and len(lib()) == total + 1
              and lib()[0]["name"] == "Mon premier" and lib()[0]["pedals"][3]["name"] == "AC Boost")
        check("création : le preset devient le son en cours", "Mon premier" in text(".playing")
              and page.locator(".actions >> text=Créer un preset").count() == 0)
        check("création : les 4 boutons de l'ampli n'ont pas changé", page.evaluate("JSON.stringify(sim.slots.slice(0, 4))") == slots_before)
        page.click("#pedal-6 .switch")
        page.wait_for_timeout(200)
        page.click("#tabs >> text=Mes presets")
        page.click("text=Enregistrer le son en cours")
        page.fill("#sheet input", "Mon premier")
        page.click("#sheet >> text=Enregistrer")
        toast()
        check("création : nom déjà pris, numéroté", lib()[0]["name"] == "Mon premier (2)")

        page.click("#tabs >> text=Mes presets")
        page.evaluate("window.nextImport = JSON.stringify({Name:'Ign', BPM:120, Pedals: sim.slots[0].pedals.map((p,i)=>"
                      "({Name:p.name, IsOn:!p.on, Parameters:p.params}))})")
        more("Importer un fichier")
        check("importation", "1 preset importé" in toast())
        page.evaluate("window.nextImport = 'n importe quoi'")
        more("Importer un fichier")
        check("fichier illisible signalé", "aucun preset" in toast())
        more("Exporter tous")
        check("exportation", page.evaluate("JSON.parse(exported).presets.length") == len(lib()) and len(lib()) == total + 3)

        page.click("#tabs >> text=Options")
        shot("8-options")
        check("options : langue, à propos, puis journal", all(w in text("#view-options") for w in ("Langue", "Celle du téléphone", "Positive Grid", "Journal pour développeurs")))
        page.click("text=Journal pour développeurs")
        check("journal : l'onglet Options reste actif", page.get_attribute("#tabs [data-view=options]", "aria-current") == "page")
        page.wait_for_timeout(300)
        shot("8-journal")
        page.click("text=Partager le journal")
        check("journal partagé", "0211" in page.evaluate("shared") and "Firmware 1.7.9.3" in page.evaluate("shared"))
        check("aucune erreur dans le journal", "ERREUR" not in page.evaluate("shared"))

        check("bouton retour : du journal aux options", page.evaluate("onBack()") is True and page.is_visible("#view-options") and not page.is_visible("#view-log"))
        check("bouton retour : revient à l'ampli", page.evaluate("onBack()") is True and page.is_visible("#view-amp"))
        check("bouton retour : quitte ensuite", page.evaluate("onBack()") is False)

        page.click("#pedal-0 .switch")
        page.wait_for_timeout(200)
        count = len(lost())
        page.evaluate("onNative('disconnected', {message: 'La connexion avec l’ampli a été perdue.'})")
        check("perte de connexion expliquée", "perdue" in text(".notice"))
        check("connexion perdue : le son modifié est gardé", len(lost()) == min(5, count + 1))
        check("reconnexion proposée", page.is_visible("text=Reconnecter Spark 40 BLE"))
        page.evaluate("onNative('scan-end', {message: 'x'}); onNative('data', '01fe')")

        # ---- Mode sans ampli
        total = len(lib())
        page.click("text=Mode sans ampli")
        page.wait_for_selector(".playing strong:has-text('Nouveau son')")
        check("sans ampli : ouvre directement les réglages", page.locator("#sheet").is_hidden()
              and "Pas enregistré" in text(".playing") and text("#amp-name") == "Sans ampli")
        check("sans ampli : pas de boutons d'ampli", page.locator(".slot").count() == 0)
        page.click("#pedal-3 .open")
        page.click(".tile:has-text('Plexiglas')")
        page.wait_for_function("document.querySelector('.now span').textContent === 'Sans ampli, aucun son'")
        page.click("text=Terminé")
        page.click("#pedal-5 .switch")
        page.wait_for_timeout(200)
        shot("8c-sans-ampli")
        page.click(".finish >> text=Créer un preset")
        page.fill("#sheet input", "Hors ligne")
        page.click("#sheet >> text=Choisir un logo")
        page.click("#sheet [aria-label=Flamme]")
        page.click("#sheet [aria-label=Rouge]")
        shot("8e-creer-logo")
        check("création : le nom reste après le choix du logo", page.input_value("#sheet input") == "Hors ligne")
        page.click("#sheet >> text=Enregistrer")
        check("création : logo enregistré", lib()[0].get("logo") == "flamme:rouge")
        check("sans ampli : preset créé avec les réglages", "Hors ligne" in toast() and len(lib()) == total + 1
              and lib()[0]["pedals"][3]["name"] == "Plexi" and lib()[0]["pedals"][5]["on"] is True)
        # L'appli passe en arrière-plan sans enregistrer : un seul brouillon, le plus récent
        page.evaluate("Object.defineProperty(document, 'hidden', { get: () => window.fakeHidden || false, configurable: true })")
        hide = "window.fakeHidden = true; document.dispatchEvent(new Event('visibilitychange')); window.fakeHidden = false"
        saved = """JSON.parse(Native.load('recuperation.json') || '{"presets":[]}').presets"""
        page.evaluate(hide)
        before = len(page.evaluate(saved))
        page.click("#pedal-6 .switch")
        page.wait_for_timeout(200)
        page.evaluate(hide)
        page.click("#pedal-4 .switch")
        page.wait_for_timeout(200)
        page.evaluate(hide)
        kept = page.evaluate(saved)
        check("arrière-plan : un seul brouillon gardé", kept[0]["name"] == "Hors ligne" and kept[0]["pedals"][4]["on"] is True
              and sum(1 for d in kept if d["name"].startswith("Hors ligne")) == 1 and len(kept) in (before, before + 1))
        page.click(".actions >> text=Enregistrer")
        check("sans ampli : rien n'est proposé sur l'ampli", page.locator("#sheet .slot").count() == 0
              and "bouton de l’ampli" not in text("#sheet"))
        page.click("#sheet >> text=Mettre à jour « Hors ligne »")
        toast()
        page.click("text=Quitter")
        check("quitter revient à l'accueil", "Allumez l’ampli" in text("#view-amp"))
        page.click("#tabs >> text=Mes presets")
        page.click(".row:has-text('Hors ligne')")
        page.click("#sheet >> text=Ouvrir et modifier")
        page.wait_for_selector(".playing strong:has-text('Hors ligne')")
        check("rouvrir un preset sans ampli", "Enregistré sur le téléphone" in text(".playing"))

        check("l'ampli n'a pas d'interrupteur, les pédales oui", page.locator("#pedal-3 .switch").count() == 0
              and page.locator(".pedal-head .switch").count() == 6)
        page.click("#pedal-3 .open")
        page.click(".tile[aria-pressed=true]")
        page.wait_for_timeout(200)
        page.click("text=Terminé")
        check("retoucher l'ampli choisi ne le coupe pas", page.evaluate("document.querySelector('#pedal-3').className") == "pedal")
        page.click("#tabs >> text=Mes presets")
        page.locator(".row").filter(has=page.get_by_text("Ign", exact=True)).click()
        page.click("#sheet >> text=Ouvrir et modifier")
        page.wait_for_function("document.querySelector('.playing strong').textContent === 'Ign'")
        check("ampli reçu coupé : on peut le rallumer", page.locator("#pedal-3.off .switch").count() == 1)
        page.click("#pedal-3 .switch")
        page.wait_for_selector("#pedal-3:not(.off)")
        check("une fois rallumé, plus d'interrupteur", page.locator("#pedal-3 .switch").count() == 0)
        page.click("#tabs >> text=Mes presets")
        page.click(".row:has-text('Hors ligne')")
        page.click("#sheet >> text=Ouvrir et modifier")
        page.wait_for_selector(".playing strong:has-text('Hors ligne')")
        shot("8d-ampli-sans-interrupteur")
        # ---- Changer le logo après coup
        page.click(".playing .logo")
        check("logo : choix en cours repéré", page.get_attribute("#sheet [aria-label=Flamme]", "aria-pressed") == "true")
        page.click("#sheet [aria-label=Guitare]")
        shot("8f-logo")
        page.click("text=Terminé")
        check("logo : changé depuis l'écran Son", lib()[0]["logo"] == "guitare:rouge" and page.locator(".playing .logo svg").count() == 1)
        page.click("#tabs >> text=Mes presets")
        shot("8g-liste-logos")
        page.locator(".row").filter(has=page.get_by_text("Mon premier", exact=True)).click()
        page.click("#sheet >> text=Changer le logo")
        check("logo : un logo du set est proposé d'office", page.get_attribute("#sheet [aria-label='Dessin de l’ampli']", "aria-pressed") == "false"
              and page.locator("#sheet .logos [aria-pressed=true]").count() == 1)
        page.click("#sheet [aria-label=Lune]")
        page.click("#sheet [aria-label=Bleu]")
        page.click("text=Terminé")
        logo = lambda: next(p for p in lib() if p["name"] == "Mon premier").get("logo")
        check("logo : changé depuis Mes presets", logo() == "lune:bleu")
        page.locator(".row").filter(has=page.get_by_text("Mon premier", exact=True)).click()
        shot("8h-fiche-preset")
        page.click("#sheet >> text=Changer le logo")
        page.click("#sheet [aria-label='Dessin de l’ampli']")
        page.click("text=Terminé")
        check("logo : retour au dessin de l'ampli", logo() == "ampli")
        check("logo : tous les presets en ont un", all(p.get("logo") for p in lib()))
        page.set_viewport_size({"width": 320, "height": 560})
        page.locator(".row").filter(has=page.get_by_text("Hors ligne", exact=True)).click()
        page.click("#sheet >> text=Changer le logo")
        check("logo : tient sur un petit écran", not overflow() and page.evaluate(
            "(() => { const p = document.querySelector('#sheet .panel'); return p.scrollWidth <= p.clientWidth; })()"))
        page.click("text=Terminé")
        page.set_viewport_size({"width": 390, "height": 780})
        page.click("#tabs >> text=Son")
        # Repartir de zéro puis abandonner : le travail précédent et le nouveau restent récupérables
        page.click("#pedal-1 .switch")
        page.wait_for_timeout(200)
        page.click(".actions >> text=Repartir de zéro")
        page.wait_for_selector(".playing strong:has-text('Nouveau son')")
        check("repartir de zéro met de côté le son modifié", page.evaluate(saved)[0]["name"].startswith("Hors ligne"))
        page.click("#pedal-2 .switch")
        page.wait_for_timeout(200)
        page.evaluate(hide)
        page.set_viewport_size({"width": 360, "height": 330})
        page.click(".actions >> text=Créer un preset")
        page.locator("#sheet >> text=Enregistrer").scroll_into_view_if_needed()
        box = page.locator("#sheet >> text=Enregistrer").bounding_box()
        check("création : utilisable clavier ouvert", box["y"] >= 0 and box["y"] + box["height"] <= 330)
        page.fill("#sheet input", "Deuxième")
        page.click("#sheet >> text=Enregistrer")
        toast()
        check("créer efface le brouillon devenu inutile", not any(d["name"].startswith("Nouveau son") and d["pedals"][2]["on"]
              for d in page.evaluate(saved)))
        page.click(".actions >> text=Repartir de zéro")
        page.wait_for_selector(".playing strong:has-text('Nouveau son')")

        page.set_viewport_size({"width": 320, "height": 560})
        for i in range(7):
            if page.locator('.tune').nth(i).get_attribute('aria-expanded') == 'false':
                page.locator('.tune').nth(i).click()
        check("rien ne déborde sur un petit écran", not overflow())
        page.locator(".actions").scroll_into_view_if_needed()
        shot("9-petit-ecran")
        # ---- Mise à jour de l'appli : presets d'une ancienne version, sans logo
        old = page.evaluate("""() => {
          const make = (amp, i) => { const p = Catalog.neutralPreset(['Clair du soir', 'Twin 2', 'Crunch', 'Mur de son', 'Feu de camp', 'Slap', 'Solo'][i]);
            p.uuid = Presets.uuid(); p.pedals[3] = {name: amp, on: true, params: Catalog.defaults(amp)}; return p; };
          return JSON.stringify({format: 'ampli-local', version: 1, presets:
            ['Twin', 'RolandJC120', 'Plexi', 'Rectifier', 'Acoustic', 'GK800', 'SLO100'].map(make)});
        }""")
        import json
        updated = context.new_page()
        updated.on("pageerror", lambda e: errors.append(str(e)))
        updated.add_init_script("window.disk = {'presets.json': " + json.dumps(old) + "};" + FAKE_NATIVE)
        updated.goto(PAGE)
        updated.click("#tabs >> text=Mes presets")
        now = updated.evaluate("JSON.parse(disk['presets.json']).presets")
        before = json.loads(old)["presets"]
        check("mise à jour : chaque ancien preset a son logo", len({p["logo"] for p in now}) == 7 and "ampli" not in {p["logo"] for p in now})
        check("mise à jour : noms, ordre et sons inchangés", [(p["uuid"], p["name"], p["pedals"]) for p in now]
              == [(p["uuid"], p["name"], p["pedals"]) for p in before])
        check("mes presets : la liste arrive tout de suite", updated.locator(".row").first.bounding_box()["y"] < 420
              and "Mes presets (7)" in updated.inner_text("#view-presets"))
        if SHOTS:
            updated.screenshot(path=str(SHOTS / "10-anciens-presets.png"))
        # ---- La même appli sur un téléphone en anglais
        abroad = browser.new_context(viewport={"width": 390, "height": 780}, device_scale_factor=2, has_touch=True, locale="en-US")
        en = abroad.new_page()
        en.on("pageerror", lambda e: errors.append(str(e)))
        en.add_init_script("window.disk = {'presets.json': " + json.dumps(old) + "};" + FAKE_NATIVE)
        en.goto(PAGE)
        leftovers = {}

        def seen(name):
            """Relève tout texte resté en français, étiquettes invisibles comprises."""
            found = en.evaluate("""() => {
              const table = I18n.tables.en, out = [];
              const look = (s) => { s = (s || '').trim(); if (s && ((s in table && table[s] !== s) || /[éèêàùçœÉÀ«»]| [:;?!]/.test(s))) out.push(s); };
              document.querySelectorAll('body *').forEach((e) => {
                if (e.closest('script, #log-text, [lang=fr], [lang=en]:not(html)')) return;
                e.childNodes.forEach((n) => { if (n.nodeType === 3) look(n.textContent); });
                ['aria-label', 'placeholder', 'title'].forEach((a) => look(e.getAttribute(a)));
              });
              return out;
            }""")
            if found:
                leftovers[name] = found
            if en.evaluate("document.documentElement.scrollWidth > innerWidth || "
                           "[...document.querySelectorAll('main, .panel, .results')].some((e) => e.scrollWidth > e.clientWidth)"):
                leftovers[name + " (débordement)"] = True
            if SHOTS:
                en.screenshot(path=str(SHOTS / ("en-" + name + ".png")))

        for width, suffix in ((390, ""), (320, "-petit")):
            en.set_viewport_size({"width": width, "height": 780})
            seen("1-accueil" + suffix)
            en.click("#tabs >> text=My presets")
            seen("2-presets" + suffix)
            en.locator(".row").first.click()
            seen("3-fiche" + suffix)
            en.click("text=Change the logo")
            seen("4-logo" + suffix)
            en.click("text=Done")
            en.click("#tabs >> text=Options")
            seen("5a-options" + suffix)
            en.click("text=Developer log")
            seen("5-journal" + suffix)
            en.click("#tabs >> text=Sound")
            en.click("text=Use without an amp")
            en.wait_for_selector(".playing strong:has-text('New sound')")
            for i in range(7):
                if en.locator(".tune").nth(i).get_attribute("aria-expanded") == "false":
                    en.locator(".tune").nth(i).click()
            seen("6-son" + suffix)
            for i in range(7):
                en.locator(".tune").nth(i).click()
            for i in (1, 2, 3, 4, 5):
                en.click(f"#pedal-{i} .open")
                tiles = en.locator(".tile")
                for n in range(tiles.count()):
                    tiles.nth(n).click()
                    en.wait_for_timeout(60)
                seen(f"7-choix-{i}" + suffix)
                en.click(".search-bar >> text=Done")
                en.locator(f"#pedal-{i} .tune").click()
                seen(f"8-reglages-{i}" + suffix)
                en.locator(f"#pedal-{i} .tune").click()
            en.click(".finder")
            en.fill("#sheet input", "zzz")
            seen("9-recherche" + suffix)
            en.click(".search-bar >> text=Done")
            en.click(".actions >> text=Create a preset")
            en.click("#sheet >> text=Choose a logo")
            en.click("#sheet >> text=Save")
            seen("10-creer" + suffix)
            en.fill("#sheet input", "Road trip" + suffix)
            en.click("#sheet >> text=Save")
            en.wait_for_selector("#toast:not([hidden])")
            seen("11-cree" + suffix)
            en.click("#pedal-6 .switch" if not suffix else "#pedal-0 .switch")  # un son différent à chaque passage
            en.wait_for_timeout(100)
            en.click(".actions >> text=Save")
            seen("12-enregistrer" + suffix)
            en.click("#sheet >> text=Cancel")
            en.click(".actions >> text=Start over")
            en.wait_for_selector("#toast:not([hidden])")
            seen("13-quitte" + suffix)
            en.click("#link-button")
            en.click("#tabs >> text=My presets")
            en.click("text=Import, export, recover")
            seen("14a-autres" + suffix)
            en.click("#sheet >> text=Recover a sound")
            seen("14-recuperer" + suffix)
            en.click("#sheet >> text=Close")
            en.click("#tabs >> text=Sound")

        en.click("text=Find the amp")
        en.wait_for_selector("text=Spark 40 BLE")
        seen("15-recherche-ampli")
        en.click("text=Spark 40 BLE")
        en.wait_for_selector("text=Demo acoustique")
        seen("16-connecte")
        en.click(".actions >> text=Save")
        en.click("#sheet .slot >> nth=1")
        seen("17-remplacer")
        en.click("#sheet button.main")
        en.wait_for_selector("#toast:not([hidden])")
        seen("18-remplace")
        en.evaluate("onNative('disconnected', {message: 'L’envoi vers l’ampli est bloqué. Reconnectez-vous.'})")
        seen("19-coupure")
        check("anglais : aucun texte français, rien ne déborde : " + json.dumps(leftovers, ensure_ascii=False)[:600], not leftovers)
        check("anglais : langue de la page et point décimal", en.evaluate("document.documentElement.lang") == "en")
        lang = lambda: en.evaluate("JSON.parse(disk['settings.json'] || '{}').lang || null")
        en.click("#tabs >> text=Options")
        check("langue : suit d'abord le téléphone", en.inner_text(".options [aria-pressed=true]") == "Same as the phone")
        en.click(".options >> text=Français")
        check("langue : français choisi et retenu", lang() == "fr" and "À propos" in en.inner_text("#view-options")
              and en.inner_text("#tabs").split()[0] == "Son" and en.inner_text(".options [aria-pressed=true]") == "Français")
        en.click("text=Journal pour développeurs")
        check("langue : le journal suit aussi", "Partager le journal" in en.inner_text("#view-log"))
        en.click("text=Retour aux options")
        en.click(".options >> text=Celle du téléphone")
        check("langue : retour à celle du téléphone", lang() is None and "About" in en.inner_text("#view-options"))

        check("aucune erreur JavaScript : " + "; ".join(errors), not errors)
        browser.close()

    failed = [n for n, ok in checks if not ok]
    print(f"{len(checks) - len(failed)} / {len(checks)} vérifications réussies")
    sys.exit(1 if failed else 0)


main()
