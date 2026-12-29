// Roda só na construção (e no `npm run dev`): escreve o catálogo dentro do HTML, para o conteúdo existir sem JavaScript.
// No HTML, {{nome}} chama uma peça e {{nome:parametro}} passa um parâmetro. Peça desconhecida interrompe a construção.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AVISO_LEGAL, BENEFICIOS, EMPRESA, PERFIS } from '../../../shared/catalogo.js';
import { LIMITES, UFS } from '../../../shared/validacao.js';
import { linkWhatsApp } from '../../../shared/whatsapp.js';
import { SEM_PRECO, contar, precoMensal } from '../texto.js';
import { conferirPrecos } from './precos.js';

const ESTADOS = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal',
  ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais',
  PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro',
  RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina',
  SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins',
};

const MENSAGENS = {
  geral: 'Olá, WillCare! Quero saber mais sobre os benefícios.',
  empresa: 'Olá, WillCare! Quero uma proposta de benefícios para a minha empresa.',
  funeraria: 'Olá, WillCare! Preciso de informações sobre a assistência funerária.',
  duvida: 'Olá, WillCare! Tenho uma dúvida sobre os benefícios.',
  contratar: 'Olá, WillCare! Quero contratar. Podem me ajudar a montar o pedido e enviar o termo de adesão?',
  exclusao: 'Olá, WillCare! Quero pedir a exclusão dos meus dados. O protocolo do meu pedido é: ',
};

const esc = (valor) => String(valor).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const marca = (nome) => readFileSync(fileURLToPath(new URL(`../../../public/marca/${nome}.svg`, import.meta.url)), 'utf8').trim();
const tracado = (svg, id) => new RegExp(`id="${id}"[^>]*? d="([^"]+)"`).exec(svg)[1];
const beneficio = (id) => {
  const achado = BENEFICIOS.find((b) => b.id === id);
  if (!achado) throw new Error(`Benefício desconhecido no HTML: ${id}`);
  return achado;
};

const linhas = (coberturas) => coberturas.map((c) => `
          <tr role="row" class="cobertura" data-cobertura>
            <td role="cell" class="cobertura-nome" data-texto>${esc(c.nome)}</td>
            <td role="cell" class="cobertura-condicao" data-texto>${esc(c.condicao ?? '')}</td>
          </tr>`).join('');

const tabela = (legenda, coberturas) => `
      <table role="table" class="tabela-coberturas" aria-label="${esc(legenda)}">
        <thead role="rowgroup" class="so-leitor"><tr role="row"><th role="columnheader" scope="col">Cobertura</th><th role="columnheader" scope="col">Condição</th></tr></thead>
        <tbody role="rowgroup">${linhas(coberturas)}
        </tbody>
      </table>`;

const precoDe = (b) => (b.precoMensal === null ? SEM_PRECO : precoMensal(b.precoMensal));

// Nas outras páginas os links do menu voltam para a inicial.
const LINKS = [
  ['beneficios', 'Benefícios'], ['coberturas', 'Coberturas'], ['empresas', 'Empresas'],
  ['como-contratar', 'Como contratar'], ['duvidas', 'Dúvidas'],
];
const inicio = { '/index.html': '', '/404.html': '/' };
const raiz = (pagina) => inicio[pagina] ?? './index.html';
const itensMenu = (pagina) => LINKS.map(([id, nome]) => `<li><a href="${raiz(pagina)}#${id}">${nome}</a></li>`).join('');
const novaAba = '<span class="so-leitor"> (abre em outra aba)</span>';

// A fonte é pedida junto com o CSS, e não só depois dele: o título da abertura já nasce com as linhas certas.
const FONTE_DO_TEXTO = '/node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2';

// Traço simples, desenhado para o site. As animações desenham estes caminhos na entrada.
const ICONES = {
  telemedicina: '<rect x="2.500" y="6" width="13.500" height="12" rx="3"/><path d="m16 11 5.500-3v8L16 13"/><path d="M9.250 9.500v5M6.750 12h5"/>',
  farmacia: '<rect x="1.500" y="8" width="21" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="m9.200 9.200 5.600 5.600"/>',
  vantagens: '<path d="M3 11.500V4.200C3 3.500 3.500 3 4.200 3h7.300l9 9-8.500 8.500z"/><circle cx="7.750" cy="7.750" r="1.400"/>',
  funeraria: '<path d="M12 21.500V10.500"/><path d="M12 10.500C8 10.500 6 8 6 3.500c4 0 6 2.500 6 7Z"/><path d="M12 15.500c3.500 0 5.500-2 5.500-6-3.500 0-5.500 2-5.500 6Z"/>',
  empresa: '<path d="M4 21V5.200L13 3v18"/><path d="M13 9h7v12"/><path d="M2 21h20"/><path d="M8 8.500v.01M8 12.500v.01M8 16.500v.01M16.500 13v.01M16.500 17v.01"/>',
  certo: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  busca: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m15.500 15.500 5 5"/>',
};

// Os três públicos da faixa do topo. O texto da abertura de cada um está em src/js/publico.js.
const PUBLICOS = [['individual', 'Para você'], ['familia', 'Para a família'], ['empresa', 'Para empresas']];
const itensFaixa = (pagina) => PUBLICOS.map(([id, nome]) => {
  const atual = pagina === '/index.html' && id === 'individual' ? ' aria-current="true"' : '';
  return `<li><a href="${raiz(pagina)}?para=${id}" data-publico="${id}"${atual}>${nome}</a></li>`;
}).join('');

const PECAS = {
  'fonte-do-texto': () => `<link rel="preload" href="${FONTE_DO_TEXTO}" as="font" type="font/woff2" crossorigin>`,

  cabecalho: (_, pagina) => `
  <a class="pular" href="#conteudo">Pular para o conteúdo</a>
  <nav class="faixa escuro" aria-label="Para quem é">
    <div class="conteudo">
      <ul>${itensFaixa(pagina)}</ul>
      <a class="faixa-contato" href="${esc(linkWhatsApp(MENSAGENS.geral))}" target="_blank" rel="noopener">WhatsApp ${esc(EMPRESA.whatsappExibicao)}${novaAba}</a>
    </div>
  </nav>
  <header class="cabecalho claro" data-cabecalho>
    <div class="conteudo cabecalho-linha">
      <a class="cabecalho-logo" href="${raiz(pagina) || '#topo'}"><img src="/marca/logo-horizontal-escura.svg" alt="WillCare, página inicial" width="178" height="48"></a>
      <nav class="cabecalho-menu" aria-label="Principal"><ul>${itensMenu(pagina)}</ul></nav>
      <a class="botao botao-principal botao-cabecalho" href="${raiz(pagina)}#contratar">Contratar</a>
      <a class="menu-abrir" href="#rodape" data-menu-abrir>Menu</a>
    </div>
  </header>
  <dialog class="menu claro" id="menu" aria-label="Menu" data-lenis-prevent>
    <div class="conteudo cabecalho-linha">
      <img src="/marca/logo-horizontal-escura.svg" alt="" width="149" height="40">
      <button type="button" class="menu-abrir" data-menu-fechar>Fechar</button>
    </div>
    <div class="conteudo menu-corpo">
      <nav aria-label="Menu do celular"><ul>${itensMenu(pagina)}</ul></nav>
      <a class="botao botao-principal" href="${raiz(pagina)}#contratar">Contratar</a>
      <a class="botao botao-secundario" href="${esc(linkWhatsApp(MENSAGENS.geral))}" target="_blank" rel="noopener">Falar no WhatsApp${novaAba}</a>
      <p>WhatsApp ${esc(EMPRESA.whatsappExibicao)}<br>${esc(EMPRESA.horario)}</p>
    </div>
  </dialog>`,

  rodape: (_, pagina) => `
  <footer class="rodape escuro" id="rodape" tabindex="-1">
    <div class="conteudo">
      <div class="rodape-colunas">
        <img class="rodape-logo" src="/marca/logo-circular-128.webp" alt="" width="128" height="128" loading="lazy">
        <div class="rodape-contato">
          <h2>Fale com a WillCare</h2>
          <p>WhatsApp <a href="${esc(linkWhatsApp(MENSAGENS.geral))}" target="_blank" rel="noopener">${esc(EMPRESA.whatsappExibicao)}${novaAba}</a></p>
          <p>${esc(EMPRESA.horario)}</p>
        </div>
        <nav aria-labelledby="rodape-site">
          <h2 id="rodape-site">Site</h2>
          <ul>${itensMenu(pagina)}<li><a href="${raiz(pagina)}#contratar">Contratar</a></li></ul>
        </nav>
        <div>
          <h2>Parceiros</h2>
          <ul><li>Rapidoc</li><li>RD Saúde</li><li>Grupo Zelo</li><li>Zelo Empresas</li></ul>
        </div>
      </div>
      <div class="rodape-fim">
        <p class="rodape-aviso">${esc(AVISO_LEGAL)}</p>
        <p class="rodape-assinatura">${esc(EMPRESA.nomeCompleto)}<a href="${pagina === '/404.html' ? '/' : './'}privacidade.html">Política de privacidade</a></p>
      </div>
    </div>
  </footer>`,

  // {{whatsapp:geral|Texto do link|classes}}
  whatsapp: (parametro) => {
    const [assunto, texto, classes = 'link'] = parametro.split('|');
    if (!MENSAGENS[assunto]) throw new Error(`Mensagem de WhatsApp desconhecida: ${assunto}`);
    return `<a class="${classes}" href="${esc(linkWhatsApp(MENSAGENS[assunto]))}" target="_blank" rel="noopener">${esc(texto)}${novaAba}</a>`;
  },

  icone: (nome) => {
    if (!ICONES[nome]) throw new Error(`Ícone desconhecido: ${nome}`);
    return `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONES[nome]}</svg>`;
  },
  emblema: () => marca('emblema').replace('<svg ', '<svg aria-hidden="true" focusable="false" '),
  'fita-etapas': () => marca('fita-etapas').replace('<svg ', '<svg class="etapas-fita" aria-hidden="true" focusable="false" '),
  anel: () => {
    const svg = marca('emblema');
    return `<svg class="anel-desenho" viewBox="0 0 400 420" aria-hidden="true" focusable="false"><path class="anel-forma" data-parte="anel" d="${tracado(svg, 'anel')}"/><path class="anel-losango" d="${tracado(svg, 'losango')}"/></svg>`;
  },
  // A folha de cabeça para baixo, para nascer da ponta da fita vertical.
  folha: () => `<svg class="etapas-folha-celular" data-fita-folha viewBox="172 54 90 176" aria-hidden="true" focusable="false"><path transform="matrix(1 0 0 -1 0 284)" d="${tracado(marca('emblema'), 'folha')}"/></svg>`,
  'fita-confirmacao': () => {
    const fitas = ['fita-esquerda', 'fita-direita'].map((id) => `<path class="confirmacao-fita" data-parte="${id}" d="${tracado(marca('emblema-traco'), id)}"/>`);
    return `<svg class="confirmacao-desenho" viewBox="12 56 376 240" aria-hidden="true" focusable="false">${fitas.join('')}<path data-parte="folha" d="${tracado(marca('emblema'), 'folha')}"/></svg>`;
  },

  preco: (id) => `<p class="preco">${esc(precoDe(beneficio(id)))}</p>`,
  acoes: (id) => `
          <div class="acoes">
            <a class="botao botao-principal" href="#contratar" data-incluir="${id}">Incluir no meu pedido<span class="so-leitor">: ${esc(beneficio(id).nome)}</span></a>
            <a class="link" href="#coberturas" data-filtrar="${id}">Ver as coberturas<span class="so-leitor">: ${esc(beneficio(id).nome)}</span></a>
          </div>`,

  // {{destaques:farmacia|3}}: as primeiras coberturas do benefício, cada uma com a sua condição.
  destaques: (parametro) => {
    const [id, quantas] = parametro.split('|');
    const itens = beneficio(id).coberturas.slice(0, Number(quantas));
    return `<ul class="destaques">${itens.map((c) => `<li>${PECAS.icone('certo')}<span><strong>${esc(c.nome)}</strong>${c.condicao ? `<small>${esc(c.condicao)}</small>` : ''}</span></li>`).join('')}</ul>`;
  },

  filtros: () => [{ id: 'todas', nome: 'Todas' }, ...BENEFICIOS].map(({ id, nome }, i) => `
            <label class="filtro"><input type="radio" name="filtro" value="${id}"${i ? '' : ' checked'}><span>${esc(nome)}</span></label>`).join(''),
  'total-coberturas': () => contar(BENEFICIOS.flatMap((b) => b.coberturas).length),
  coberturas: () => BENEFICIOS.map((b, i) => `
        <details class="grupo" data-grupo="${b.id}"${i ? '' : ' open'}>
          <summary>${PECAS.icone(b.id)}<h3 data-texto>${esc(b.nome)}</h3><span class="grupo-total" data-total>${contar(b.coberturas.length)}</span></summary>
          <p class="grupo-parceiro">${esc(b.parceiro)}</p>${tabela(`Coberturas de ${b.nome}`, b.coberturas)}
        </details>`).join(''),

  perfis: () => PERFIS.map((p) => `
              <label class="opcao"><input type="radio" name="perfil" value="${p.id}"><span class="opcao-nome">${esc(p.nome)}</span></label>`).join(''),
  opcoes: () => BENEFICIOS.map((b) => `
              <label class="opcao"><input type="checkbox" name="beneficios" value="${b.id}" aria-describedby="erro-beneficios"><span class="opcao-texto"><span class="opcao-nome">${esc(b.nome)}</span><span>${esc(b.resumo)}</span><span class="opcao-detalhe"><span>${esc(b.parceiro)}</span><span class="opcao-preco">${esc(precoDe(b))}</span></span></span></label>`).join(''),
  estados: () => UFS.map((uf) => [uf, ESTADOS[uf]]).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
    .map(([uf, nome]) => `<option value="${uf}">${esc(nome)}</option>`).join(''),
  limite: (campo) => String(LIMITES[campo]),
  aviso: () => esc(AVISO_LEGAL),
  telefone: () => `<span class="junto">${esc(EMPRESA.whatsappExibicao)}</span>`,
  horario: () => esc(EMPRESA.horario[0].toLowerCase() + EMPRESA.horario.slice(1)), // no meio da frase

  'quanto-custa': () => {
    const comPreco = BENEFICIOS.filter((b) => b.precoMensal !== null);
    if (!comPreco.length) return '<p>O valor vem na proposta, antes de você assinar o termo de adesão.</p>';
    return `<ul>${BENEFICIOS.map((b) => `<li>${esc(b.nome)}: ${esc(b.precoMensal === null ? 'valor na proposta' : precoDe(b))}</li>`).join('')}</ul>`;
  },
};

export function montarPagina(html, pagina) {
  return html.replace(/\{\{([\w-]+)(?::([^}]*))?\}\}/g, (_, nome, parametro) => {
    if (!PECAS[nome]) throw new Error(`Peça desconhecida em ${pagina}: ${nome}`);
    return PECAS[nome](parametro, pagina);
  });
}

export const paginasWillCare = () => ({
  name: 'willcare-paginas',
  configResolved: () => conferirPrecos(), // vale para `npm run build` e `npm run dev`
  transformIndexHtml: { order: 'pre', handler: (html, { path }) => montarPagina(html, path) },
});
