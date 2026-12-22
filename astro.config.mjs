// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://radio-iqra-bf-site.fly.dev',
  trailingSlash: 'always',
  // Site statique par défaut ; les pages d'administration et les pages
  // qui lisent le contenu éditable passent en rendu serveur (prerender=false).
  output: 'static',
  adapter: node({ mode: 'standalone' }),
  integrations: [sitemap()],
});
