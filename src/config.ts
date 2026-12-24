/**
 * Identité et services de RADIO IQRA BF pour le site.
 * Aucune donnée inventée : les valeurs absentes restent `null` et sont masquées.
 */
export const SITE_URL = 'https://radio-iqra-bf-site.fly.dev';

export const SITE = {
  name: 'RADIO IQRA BF',
  tagline: 'La Voix du saint Coran',
  title: 'RADIO IQRA BF · La Voix du saint Coran',
  description:
    'Écoutez RADIO IQRA BF en direct, retrouvez les replays de RADIO IQRA TV et découvrez les programmes de la radio islamique du Burkina Faso.',
  url: SITE_URL,
  youtube: {
    handle: '@RADIOIQRA-TV',
    url: 'https://www.youtube.com/@RADIOIQRA-TV',
    liveUrl: 'https://www.youtube.com/@RADIOIQRA-TV/live',
    channelId: 'UCJ9nE4p5YlbTsP_fLZvxRLw',
    rss: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCJ9nE4p5YlbTsP_fLZvxRLw',
  },
  stream: {
    mp3: 'https://a10.asurahosting.com:8170/radio.mp3',
    nowPlaying: 'https://a10.asurahosting.com/api/nowplaying/524',
    onDemand: 'https://a10.asurahosting.com/api/station/524/ondemand',
    apiOrigin: 'https://a10.asurahosting.com',
    publicPage: 'https://a10.asurahosting.com/public/radio_iqra_bf',
  },
} as const;

/** Navigation principale : 5 entrées + un menu « Plus » pour les pages secondaires. */
export const NAV_PRIMARY = [
  { href: '/', label: 'Accueil' },
  { href: '/direct/', label: 'Direct' },
  { href: '/emissions/', label: 'Émissions' },
  { href: '/replays/', label: 'Replay' },
  { href: '/priere/', label: 'Prière' },
] as const;

export const NAV_SECONDARY = [
  { href: '/actualites/', label: 'Actualités' },
  { href: '/apprendre/', label: 'Apprentissage' },
  { href: '/tafsir/', label: 'Tafsir' },
  { href: '/hadiths/', label: 'Hadiths' },
  { href: '/a-propos/', label: 'À propos' },
  { href: '/contact/', label: 'Contact' },
] as const;
