// Rotas que rodam no servidor (Cloudflare). Só entram no build do domínio; ver astro.config.mjs.
export default function servidor() {
  return {
    name: 'ivg-servidor',
    hooks: {
      'astro:config:setup': ({ injectRoute }) => {
        injectRoute({ pattern: '/api/contato', entrypoint: './src/server/contato.ts', prerender: false });
      },
    },
  };
}
