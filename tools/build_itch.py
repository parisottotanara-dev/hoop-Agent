"""Crea lo zip da caricare su itch.io (gioco HTML che si apre nella pagina di itch).
Uso: python3 tools/build_itch.py /percorso/hoop-agent-itch.zip
Differenze dal sito: niente service worker (su itch il gioco sta in una cornice e si aggiorna caricando uno zip nuovo).
L'account resta spento da solo su itch (Acct.enabled guarda l'indirizzo): la partita si salva nel browser."""
import os, re, sys, zipfile

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FILES = ['style.css', 'manifest.webmanifest', 'favicon.ico', 'names.js', 'nations.js', 'events.js', 'events_extra.js',
         'traits.js', 'tuning.js', 'records_data.js', 'art.js', 'map_data.js', 'president.js', 'club_staff.js', 'trades.js', 'club_life.js', 'allstar.js', 'game.js', 'privacy.html', 'gioco.html']
DIRS = ['fonts', 'icons', 'voice', 'img/hero']

idx = open(os.path.join(D, 'index.html'), encoding='utf-8').read()
idx, n = re.subn(r"<script>\s*// App installabile.*?</script>\s*", '', idx, flags=re.S)
assert n == 1, 'blocco del service worker non trovato'
idx = idx.replace('<link rel="manifest" href="manifest.webmanifest">\n', '')
out = sys.argv[1] if len(sys.argv) > 1 else 'hoop-agent-itch.zip'
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('index.html', idx)
    for f in FILES:
        z.write(os.path.join(D, f), f)
    for d in DIRS:
        for f in sorted(os.listdir(os.path.join(D, d))):
            if f.startswith('.'): continue
            z.write(os.path.join(D, d, f), d + '/' + f)
print('scritto', out, round(os.path.getsize(out) / 1024), 'KB')
