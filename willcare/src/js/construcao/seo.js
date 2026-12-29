// Roda só na construção: metadados de busca e compartilhamento.
// O endereço do site vem de SITE_URL ou, na Vercel, de VERCEL_PROJECT_PRODUCTION_URL.
// Sem nenhum dos dois, tudo o que exige endereço completo fica de fora: o site não inventa um domínio.
import { loadEnv } from 'vite';
import { EMPRESA } from '../../../shared/catalogo.js';

// Páginas que podem aparecer na busca e o endereço de cada uma. Painel e página de erro ficam de fora.
const PUBLICAS = { '/index.html': '', '/privacidade.html': 'privacidade.html' };

export function enderecoDoSite({ SITE_URL, VERCEL_PROJECT_PRODUCTION_URL: daVercel } = {}) {
  const informado = SITE_URL?.trim() || daVercel?.trim();
  if (!informado) return null;
  const completo = /^https?:\/\//i.test(informado) ? informado : `https://${informado}`; // a Vercel manda sem https://
  if (!URL.canParse(completo)) throw new Error(`SITE_URL não é um endereço válido (recebido: ${informado}). Exemplo: https://www.exemplo.com.br`);
  const url = new URL(completo);
  return `${url.origin}${url.pathname.replace(/\/*$/, '/')}`;
}

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
const semHtml = (html) => html
  .replace(/<\/li>(?=\s*<li>)/g, '; ').replace(/<\/p>/g, ' ').replace(/<[^>]+>/g, '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&(\w+);/g, (tudo, nome) => ENTIDADES[nome] ?? tudo)
  .replace(/\s+/g, ' ').trim();

// As perguntas saem do próprio HTML, para nunca divergirem do que a pessoa lê.
function perguntas(html) {
  const [, lista = ''] = /<div class="duvidas-lista">([\s\S]*?)<\/section>/.exec(html) ?? [];
  const achadas = [...lista.matchAll(/<summary><h3>(.*?)<\/h3><\/summary>([\s\S]*?)<\/details>/g)];
  if (!achadas.length) throw new Error('SEO: nenhuma pergunta encontrada em .duvidas-lista');
  return achadas.map(([, pergunta, resposta]) => ({
    '@type': 'Question', name: semHtml(pergunta), acceptedAnswer: { '@type': 'Answer', text: semHtml(resposta) },
  }));
}

function dadosEstruturados(html, site) {
  const organizacao = {
    '@type': 'Organization',
    name: EMPRESA.nomeCompleto,
    alternateName: EMPRESA.nome,
    telephone: `+${EMPRESA.whatsapp}`,
    areaServed: { '@type': 'Country', name: 'Brasil' },
    ...(site && { '@id': `${site}#empresa`, url: site, logo: `${site}marca/icone-512.png` }),
  };
  return { '@context': 'https://schema.org', '@graph': [organizacao, { '@type': 'FAQPage', mainEntity: perguntas(html) }] };
}

const meta = (property, content) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' });

function etiquetas(html, pagina, site) {
  if (!(pagina in PUBLICAS)) return [];
  const partes = [];
  if (site) {
    const endereco = site + PUBLICAS[pagina];
    partes.push(
      { tag: 'link', attrs: { rel: 'canonical', href: endereco }, injectTo: 'head' },
      meta('og:url', endereco),
      meta('og:image', `${site}marca/compartilhar.jpg`),
      meta('og:image:width', '1200'),
      meta('og:image:height', '630'),
      meta('og:image:alt', 'Logo da WillCare e a frase: Médico, farmácia e amparo para toda a família.'),
      { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' },
    );
  }
  if (pagina === '/index.html') {
    // "<" escapado: nenhum texto do site consegue fechar o bloco antes da hora.
    const json = JSON.stringify(dadosEstruturados(html, site)).replace(/</g, '\\u003c');
    partes.push({ tag: 'script', attrs: { type: 'application/ld+json' }, children: json, injectTo: 'head' });
  }
  return partes;
}

export function seoWillCare() {
  let site = null;
  return {
    name: 'willcare-seo',
    configResolved({ root, mode }) {
      site = enderecoDoSite(loadEnv(mode, root, ['SITE_URL', 'VERCEL_PROJECT_PRODUCTION_URL']));
    },
    transformIndexHtml: { order: 'post', handler: (html, { path }) => etiquetas(html, path, site) },
    generateBundle() {
      const robots = ['User-agent: *', 'Disallow: /api/', ...(site ? ['', `Sitemap: ${site}sitemap.xml`] : [])];
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `${robots.join('\n')}\n` });
      if (!site) return;
      const enderecos = Object.values(PUBLICAS).map((caminho) => `  <url><loc>${(site + caminho).replaceAll('&', '&amp;')}</loc></url>`);
      this.emitFile({
        type: 'asset', fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${enderecos.join('\n')}\n</urlset>\n`,
      });
    },
  };
}
