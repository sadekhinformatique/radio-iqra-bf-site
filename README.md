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
npm test             # tests Vitest (auth, contenu)
npm run build        # build Astro (site statique + serveur admin)
npm run sync:youtube # met à jour src/data/videos.json
fly deploy           # déploie sur Fly.io
```

## Administration

Panneau : `https://radio-iqra-bf-site.fly.dev/admin/` (connexion par mot de passe unique).

- Gestion des coordonnées affichées sur la page Contact.
- Gestion des annonces publiées (page Actualités et accueil).
- Session signée (HMAC), cookie `HttpOnly`/`Secure`/`SameSite=Strict`, jeton CSRF,
  limitation des tentatives de connexion, en-têtes de sécurité.
- Le contenu est stocké dans `DATA_DIR` (`/data` sur Fly.io, volume `iqra_data`), jamais dans le dépôt.

Secrets de production (jamais commités) :

```bash
fly secrets set ADMIN_PASSWORD=<mot de passe> SESSION_SECRET=<secret aléatoire> -a radio-iqra-bf-site
```

En développement, définir ces variables d'environnement et `DATA_DIR` vers un dossier local
ignoré par Git. Sans ces secrets, l'administration refuse la connexion (aucune valeur par défaut).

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
