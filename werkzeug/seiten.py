#!/usr/bin/env python3
"""Baut die Nebenseiten aus dem Spiel im Hauptordner neu: test/ (Testseite) und beddlbattle/ (Seite nur für BeddlBattle).

    python3 werkzeug/seiten.py test
    python3 werkzeug/seiten.py beddlbattle

Beide sind eine Kopie des Spiels mit eigener config.js. Alles, was nur der Nebenseite gehört (config.js, Icons, Manifest,
Vorschaubild), bleibt beim Bauen, wie es ist. Ein zweites Wort nennt einen anderen Zielordner, zum Ausprobieren.
"""
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ONLINE = 'https://sibop-mur.github.io/beddlrush/'
NOINDEX = '<meta name="robots" content="noindex">'


def swap(text, *pairs):
    """Ersetzt jede Stelle genau einmal, damit eine Änderung am Spiel nicht unbemerkt danebengeht."""
    for old, new in pairs:
        assert text.count(old) == 1, f'{text.count(old)}× gefunden: {old}'
        text = text.replace(old, new)
    return text


def meta(text, name, value):
    """Neuer Inhalt für ein <meta name=…> oder <meta property=…>"""
    text, n = re.subn(rf'(<meta (?:name|property)="{re.escape(name)}" content=")[^"]*', lambda m: m[1] + value, text)
    assert n == 1, f'{n}× gefunden: {name}'
    return text


def test_page(html):
    return swap(
        html,
        ('<title>BeddlRush</title>', '<title>BeddlRush Test</title>'),
        ('<link rel="manifest" href="manifest.webmanifest">', NOINDEX),
    )


def battle_page(html):
    about = '24 Mini-Spiele zu zweit, live von Handy zu Handy oder gegen den Computer. Gratis, ohne Installation.'
    html = re.sub(r'<meta name="claude:search".*\n', '', html)
    for name, value in {
        'apple-mobile-web-app-title': 'BeddlBattle',
        'description': about,
        'og:site_name': 'BeddlBattle',
        'og:title': 'BeddlBattle – traust du dich?',
        'og:description': about,
        'og:image': ONLINE + 'beddlbattle/vorschau.jpg',
        'og:image:alt': 'Erdnüssli und Mandarinli gehen im Einkaufswägeli aufeinander los',
    }.items():
        html = meta(html, name, value)
    preload = '<link rel="modulepreload" href="js/start.js">\n'
    extra = ''.join(
        f'<link rel="modulepreload" href="js/einzeltest/{f}.js">\n'
        for f in ('bausteine', 'fenster', 'gegner', 'kabel', 'seite')
    )
    html = swap(
        html,
        ('<title>BeddlRush</title>', f'<title>BeddlBattle</title>\n{NOINDEX}'),
        ('<link rel="stylesheet" href="css/style.css">',
         '<link rel="stylesheet" href="css/style.css">\n<link rel="stylesheet" href="css/einzeltest.css">'),
        (preload, preload + extra),
        ('<h1>Beddl<span>Rush</span></h1>', '<h1>Beddl<span>Battle</span></h1>'),
    )
    return html


PAGES = {
    # Name: (index.html anpassen, Bilder aus dem Hauptordner)
    'test': (test_page, ['apple-touch-icon.png', 'icon-192.png']),
    'beddlbattle': (battle_page, []),
}


def build(page, target):
    adapt, pictures = PAGES[page]
    target.mkdir(parents=True, exist_ok=True)
    for folder in ('js', 'css', 'fonts'):
        shutil.rmtree(target / folder, ignore_errors=True)
        shutil.copytree(ROOT / folder, target / folder)
    for name in ['produkte.js', 'produkte-de.js', *pictures]:
        shutil.copy(ROOT / name, target / name)
    (target / 'index.html').write_text(adapt((ROOT / 'index.html').read_text()))
    # der Offline-Modus gehört nur zum richtigen Spiel
    start = target / 'js/start.js'
    text = start.read_text()
    a = text.index('// Offline-Modus auf der eigenen Website')
    end = '} catch (e) {}\n'
    b = text.index(end, a) + len(end)
    start.write_text(text[:a] + text[b:].lstrip('\n'))


if __name__ == '__main__':
    if len(sys.argv) < 2 or sys.argv[1] not in PAGES:
        sys.exit(__doc__)
    name = sys.argv[1]
    build(name, Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / name)
