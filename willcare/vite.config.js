import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { apiLocal } from './server/adaptador.mjs';
import { exemploWillCare } from './src/js/construcao/exemplo.js';
import { paginasWillCare } from './src/js/construcao/paginas.js';
import { seoWillCare } from './src/js/construcao/seo.js';

const pagina = (nome) => fileURLToPath(new URL(`./${nome}.html`, import.meta.url));

export default defineConfig({
  base: './', // o site funciona também dentro de uma subpasta
  appType: 'mpa',
  plugins: [apiLocal(), paginasWillCare(), exemploWillCare(), seoWillCare()],
  build: {
    rolldownOptions: {
      input: { index: pagina('index'), privacidade: pagina('privacidade'), 404: pagina('404'), painel: pagina('painel') },
    },
  },
  experimental: {
    // A página de erro aparece em qualquer endereço (/a/b/c), onde um caminho relativo quebraria.
    renderBuiltUrl: (arquivo, { hostId }) => (hostId.endsWith('404.html') ? `/${arquivo}` : undefined),
  },
});
