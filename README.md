# RADIO IQRA BF - site web

Site public de RADIO IQRA BF / RADIO IQRA TV, construit avec Astro.

- En ligne : https://radio-iqra-bf-site.fly.dev/
- Chaîne YouTube : https://www.youtube.com/@RADIOIQRA-TV
- Langue : français uniquement
- Pas de page de don

## Contenu

- Accueil, direct audio, replays de la chaîne YouTube, page BINSGA, à propos, contact,
  confidentialité.
- Le catalogue des vidéos est généré dans `src/data/videos.json` à partir des données publiques de
  la chaîne (aucune donnée inventée).
- Les vidéos sont intégrées via YouTube (`youtube-nocookie.com`) et jamais réhébergées.
- Le flux radio utilise `https://a10.asurahosting.com:8170/radio.mp3` et les métadonnées publiques
  d'AzuraCast.

## Commandes

```bash
npm install
npm run dev          # serveur local (http://localhost:4321)
npm run check        # vérification TypeScript/Astro
npm run build        # site statique dans dist/
npm run sync:youtube # met à jour src/data/videos.json
fly deploy           # déploie sur Fly.io
```

Pour synchroniser depuis un fichier yt-dlp existant :

```bash
node scripts/sync-youtube.mjs "https://www.youtube.com/@RADIOIQRA-TV" --from <fichier.json>
```

## Coordonnées

L'adresse e-mail et le téléphone officiels n'ont pas été fournis : la page Contact affiche un
état honnête et sera complétée dès réception.

## Droits

Les vidéos, titres et visuels YouTube appartiennent à RADIO IQRA TV et à leurs ayants droit.
Le logo officiel est fourni par la radio. Les polices Crimson Pro et PT Sans sont sous licence
SIL OFL.
