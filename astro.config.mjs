// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';
import markdoc from '@astrojs/markdoc';
import sitemap from '@astrojs/sitemap';
import cloudflare from '@astrojs/cloudflare';
import servidor from './src/integrations/servidor.mjs';

// O painel do Keystatic e o formulário de contato precisam de servidor. Eles só entram
// no build do domínio (BASE_PATH=/, publicado no Cloudflare). No staging (GitHub Pages,
// estático) ficam de fora. Localmente, `npm run dev` abre o painel em /keystatic.
const isDev = process.argv.includes('dev');

// Build na Cloudflare (Workers Builds define WORKERS_CI): é o site do domínio.
// Fica fora do Google até o lançamento. No lançamento, apagar a linha do PUBLIC_NOINDEX.
if (process.env.WORKERS_CI) {
  process.env.BASE_PATH ||= '/';
  process.env.SITE_URL ||= 'https://ivgbrasil.org';
  process.env.PUBLIC_NOINDEX ||= '1';
}
const comServidor = !isDev && process.env.BASE_PATH === '/';

// Staging: https://pedronogueiranunes.github.io/ivg-brasil/
// Produção (futuro): https://ivgbrasil.org, sem base.
const site = process.env.SITE_URL ?? 'https://pedronogueiranunes.github.io';
const base = isDev ? '/' : (process.env.BASE_PATH ?? '/ivg-brasil');

export default defineConfig({
  site,
  base,
  // No domínio, 'ignore': o retorno do login do painel chega sem barra no final, e o
  // Keystatic responde "Not found" se o endereço ganhar uma. As páginas continuam com barra.
  trailingSlash: isDev || comServidor ? 'ignore' : 'always',
  i18n: {
    locales: ['pt', 'en', 'de'],
    defaultLocale: 'pt',
    routing: { prefixDefaultLocale: false },
  },
  ...(comServidor
    ? {
        adapter: cloudflare({ imageService: 'compile' }),
        // O site não usa sessões; isto evita que o adaptador peça um KV na Cloudflare.
        session: { driver: 'memory' },
        // Binário nativo usado só para gerar as imagens de compartilhamento durante o build.
        vite: { ssr: { external: ['@resvg/resvg-js'] } },
      }
    : {}),
  integrations: [
    react(),
    markdoc(),
    sitemap({ i18n: { defaultLocale: 'pt', locales: { pt: 'pt-BR', en: 'en', de: 'de' } } }),
    ...(isDev || comServidor ? [keystatic()] : []),
    ...(comServidor ? [servidor()] : []),
  ],
});
