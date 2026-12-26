# Hrvatski – Kroatisch üben

Statische Web-App ohne Build-Schritt. Fortschritt liegt im Browser (localStorage).

## Lokal ansehen
    python3 -m http.server 8080 --bind 127.0.0.1
    # dann http://127.0.0.1:8080 öffnen

## Auf GitHub Pages veröffentlichen
1. Neues Repository anlegen, den Inhalt dieses Ordners hochladen.
2. Settings > Pages > Source: "Deploy from a branch", Branch `main`, Ordner `/ (root)`.
3. Auf dem iPhone die Adresse in Safari öffnen > Teilen > "Zum Home-Bildschirm".

## Inhalte erweitern
Wörter stehen in `data.js` als `['Kroatisch', 'Deutsch']`. Neue Einträge ans Ende einer Liste setzen,
damit gespeicherter Fortschritt gültig bleibt. Bei Änderungen in `sw.js` die Zahl in `CACHE` erhöhen.
