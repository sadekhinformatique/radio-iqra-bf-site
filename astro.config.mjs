// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://www.radioiqrabf.com',
  // 'ignore' permet de servir aussi les fichiers sans slash final (/media/*.webp, /podcast.xml, etc.).
  trailingSlash: 'ignore',
  // Site statique par défaut ; les pages d'administration et les pages
  // qui lisent le contenu éditable passent en rendu serveur (prerender=false).
  output: 'static',
  adapter: node({ mode: 'standalone' }),
  integrations: [sitemap()],
  // Nécessaire pour que Astro fasse confiance à Host et X-Forwarded-* derrière
  // le proxy HTTPS (Render, Fly.io) lors de la vérification CSRF d'origine.
  security: {
    allowedDomains: [
      { protocol: 'https', hostname: 'www.radioiqrabf.com' },
      { protocol: 'https', hostname: 'radioiqrabf.com' },
      { protocol: 'https', hostname: 'radio-iqra-bf-site.onrender.com' },
      { protocol: 'https', hostname: 'radio-iqra-bf-site.fly.dev' },
      { protocol: 'http', hostname: 'localhost' },
      { protocol: 'http', hostname: '127.0.0.1' },
    ],
  },
});
