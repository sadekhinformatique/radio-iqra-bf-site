# RADIO IQRA BF - site web

Site public de RADIO IQRA BF / RADIO IQRA TV, construit avec Astro.

- En ligne : https://radio-iqra-bf-site.fly.dev/
- Chaîne YouTube : https://www.youtube.com/@RADIOIQRA-TV
- Langue : français uniquement
- Pas de page de donation

## Contenu

- Accueil, direct audio, replays de la chaîne YouTube, programmes, actualités, à propos,
  contact, sources, confidentialité, téléchargement APK / PWA.
- Prière et Qibla : horaires calculés localement (`adhan`), villes GeoNames, date hégirienne,
  boussole du navigateur en option.
- Lecteur audio global persistant (direct + émissions à la demande), flux podcast RSS
  (`/podcast.xml`) et annonces RSS (`/annonces.xml`).
- Recherche globale (`/recherche/`) et pagination des replays.
- Le catalogue des vidéos est généré dans `src/data/videos.json` à partir des données publiques de
  la chaîne (aucune donnée inventée) ; les dates de publication sont complétées par
  `scripts/fetch-video-dates.mjs`.
- Les vidéos sont intégrées via YouTube (`youtube-nocookie.com`) et jamais réhébergées.
- Le flux radio utilise `https://a10.asurahosting.com:8170/radio.mp3` et les métadonnées publiques
  d'AzuraCast.
- Langue de l'interface : français uniquement (la version multilingue reste à faire).

## Commandes

```bash
npm install
npm run dev          # serveur local (http://localhost:4321)
npm run check        # vérification TypeScript/Astro
npm test             # tests Vitest (auth, contenu)
npm run build        # build Astro (site statique + serveur admin)
npm run sync:youtube # met à jour src/data/videos.json
```

## Déploiement sur Render (Blueprint)

Le site est prêt à être déployé via [render.yaml](render.yaml) (Docker, `region: frankfurt`,
`healthCheckPath: /robots.txt`) :

1. Sur [dashboard.render.com](https://dashboard.render.com/) → **New → Blueprint** → sélectionner le dépôt `sadekhinformatique/radio-iqra-bf-site`.
2. Le Blueprint lit ce fichier à la racine du dépôt. Il crée un service **Starter** (requis sur Render pour disposer d'un disque persistant et éviter la mise en veille) avec un disque `iqra-data` (1 Go) monté sur `/data`. Le build utilise le `Dockerfile` du dépôt.
3. Renseigner `ADMIN_PASSWORD` (12 caractères minimum) dans le tableau de bord Render ; `SESSION_SECRET` est généré automatiquement (`generateValue: true`), et `DATA_DIR=/data`, `HOST=0.0.0.0`, `PORT=8080` sont préconfigurés.
4. Vérifier `/robots.txt` (point de santé) puis `/admin/login/`, et refaire un envoi d'image dans les annonces.

### Variables d'environnement (Render)

- `DATA_DIR=/data` : dossier des annonces, images et pièces jointes, sur le disque persistant `/data`. Il est défini par le Blueprint ; ne pas le changer.
- `ADMIN_PASSWORD` : mot de passe de l'administration (12 caractères minimum). À saisir dans Render (champ `sync: false`, secret de service).
- `SESSION_SECRET` : secret de signature des sessions (32 caractères minimum). Le Blueprint le génère automatiquement ; ne pas le supprimer après le premier déploiement, sinon toutes les sessions sont invalides.
- `HOST=0.0.0.0` et `PORT=8080` : défauts du serveur sur Render.

Le plan gratuit de Render ne propose pas de disque persistant et met le service en veille après 15 minutes : les uploads seraient perdus au redémarrage. Le plan Starter est donc requis.

### Formats d'images et pièces jointes (annonces)

- **Images acceptées** (converties en WebP 1600 px + vignette 480 px, **12 Mo max. par fichier**) : JPG, PNG, WebP, GIF, AVIF, BMP, TIFF.
- **HEIC / HEIF non pris en charge** : les binaires précompilés `sharp`/`libvips` n'incluent pas le décodeur HEVC. Un fichier `.heic` ou `.heif` est refusé avec le message « format non pris en charge (HEIC/HEIF) : exportez en JPG, PNG ou WebP ». Exportez ces photos en JPG, PNG ou WebP avant l'envoi.
- **Pièces jointes** (**10 Mo max.**, 3 fichiers par annonce) : PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, ODT/ODS, TXT, MP3/M4A, ZIP.

## APK Android

L'APK (102 Mo) dépasse la limite GitHub de 100 Mo par fichier Git : il est publié comme
**asset de GitHub Release** dans ce dépôt. Le site expose un lien stable
`/telechargements/radio-iqra-bf.apk` qui redirige (302) vers l'asset.

À chaque nouvelle release, mettre à jour `src/data/apk.ts` (version, taille, SHA-256, URL),
puis redéployer. L'APK actuel est signé par EAS : `com.radioiqrabf.app`, version 0.1.0.

## Administration

Panneau : `https://radio-iqra-bf-site.fly.dev/admin/` (connexion par mot de passe unique).

- Gestion des coordonnées et des liens de communauté (WhatsApp, Telegram, Facebook).
- Gestion des annonces publiées (page Actualités et accueil) et des descriptions de programmes.
- Le verset du jour et le hadith du jour sont choisis automatiquement (aucune saisie manuelle) ;
  les textes viennent de `src/data` et du Coran intégré.
- Double authentification TOTP, journal d'audit et export JSON des contenus.
- Session signée (HMAC), cookie `HttpOnly`/`Secure`/`SameSite=Strict`, jeton CSRF,
  limitation des tentatives de connexion, en-têtes de sécurité (CSP, HSTS, frame-ancestors).
- Le contenu est stocké dans `DATA_DIR` (`/data` sur Render, disque persistant `iqra-data`), jamais dans le dépôt.

Variables d'environnement de production (jamais commitées) :

- `DATA_DIR=/data` (préconfiguré dans `render.yaml`)
- `ADMIN_PASSWORD` : mot de passe administrateur (12 caractères minimum, à saisir dans Render)
- `SESSION_SECRET` : secret aléatoire (32 caractères minimum, généré automatiquement par le Blueprint Render)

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
