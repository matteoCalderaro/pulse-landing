# Pulse – landing page

Design concept: pagina di lancio per Pulse, un bracciale per il recupero senza schermo e la sua app. Prodotto, persone e dati sono inventati.

Sito statico, nessun build: HTML, CSS e JavaScript puri. Tutti i percorsi sono relativi, quindi funziona sia alla radice di un dominio sia in una sottocartella come `https://<utente>.github.io/<repository>/`.

## Contenuto

```
index.html                     la pagina
styles.css                     stili (token del design system Pulse v1)
main.js                        animazioni allo scroll, film, card, anteprime app, modulo
favicon.svg                    icona del sito (la P del logotipo Pulse)
assets/fonts/                  Montserrat 400 / 600 / 700 + licenza OFL
assets/img/                    immagini WebP ottimizzate
assets/video/                  film della hero (Claude Motion, 15 s, audio italiano)
.nojekyll                      dice a GitHub Pages di servire i file così come sono
```

## Pubblicare su GitHub Pages

Questa cartella è pensata per essere la **radice del repository**.

1. Crea un repository vuoto su GitHub, per esempio `pulse-landing`.
2. Da questa cartella:

   ```
   git init
   git add .
   git commit -m "Pulse landing page"
   git branch -M main
   git remote add origin https://github.com/<utente>/pulse-landing.git
   git push -u origin main
   ```

3. Su GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, cartella `/ (root)`, poi **Save**.
4. GitHub pubblica il sito da solo a ogni push su `main` (workflow automatico *pages build and deployment*, visibile nella scheda **Actions**). Dopo circa un minuto il sito è su `https://<utente>.github.io/pulse-landing/`.

Sito pubblicato: https://matteocalderaro.github.io/pulse-landing/

## Provare in locale

Il film e i font si caricano solo via HTTP, non aprendo il file con doppio clic:

```
python -m http.server 8000
```

poi apri `http://localhost:8000`.

## Aggiornare

- I link a `styles.css` e `main.js` hanno un numero di versione (`?v=22`): aumentalo quando modifichi quei file, così i browser non usano la copia vecchia in cache.
- Se sostituisci il film, cambia anche il nome del file (es. `pulse-hero-film-it-2.mp4`) e aggiorna `index.html`, per lo stesso motivo.
- Il video pesa circa 9 MB: sotto il limite di GitHub (100 MB per file), nessun Git LFS necessario.

## Note

- Il film parte solo quando è a tutto schermo e con l’audio. I browser bloccano l’audio finché il visitatore non ha cliccato o toccato la pagina (lo scroll non basta): in quel caso il film parte muto, compare l’avviso "Tocca per attivare l’audio" e il primo clic o tocco attiva la musica.
- Con l’impostazione di sistema "Riduci movimento" la pagina non anima lo scroll e il film si apre nel tutto schermo del browser.
- Il modulo demo non invia dati: per un sito reale va collegato a un servizio (per esempio Formspree o un endpoint proprio).
