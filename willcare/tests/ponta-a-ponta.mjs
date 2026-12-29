// Testes ponta a ponta: um navegador de verdade usando o site construído, com a API e a gravação reais.
// Uso: npm run test:e2e
//
// Constrói o site em uma pasta temporária, sobe o próprio servidor e apaga tudo no fim; não toca em dist/ nem em .dados/.
// O Playwright não é dependência do projeto. O teste usa o que encontrar no projeto ou em NODE_PATH:
//   NODE_PATH=/caminho/para/node_modules npm run test:e2e
// Sem ele: npm install --no-save playwright && npx playwright install chromium
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { BENEFICIOS } from '../shared/catalogo.js';

const ADMIN_TOKEN = 'chave-do-teste-ponta-a-ponta';
const SITE = 'https://exemplo.com.br/';
const CELULAR = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const COMPUTADOR = { viewport: { width: 1440, height: 900 } };
const TOTAL = BENEFICIOS.flatMap((b) => b.coberturas).length;
const PEDIDO = '**/api/solicitacoes';

function acharPlaywright() {
  const require = createRequire(import.meta.url); // respeita NODE_PATH, que o import não respeita
  for (const nome of ['playwright', '@playwright/test', 'playwright-core']) {
    try { return require(nome); } catch (erro) { if (erro.code !== 'MODULE_NOT_FOUND') throw erro; }
  }
  throw new Error('Playwright não encontrado. Veja no começo de tests/ponta-a-ponta.mjs como indicar ou instalar.');
}

let temp; let servidor; let chromium; let base;

before(async () => {
  ({ chromium } = acharPlaywright());
  temp = await mkdtemp(join(tmpdir(), 'willcare-e2e-'));
  // O ambiente de quem roda o teste não pode levar pedidos de mentira para o banco de verdade.
  for (const nome of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'VERCEL', 'NODE_ENV', 'SITE_ORIGENS', 'CONFIAR_PROXY']) delete process.env[nome];
  Object.assign(process.env, { DADOS_DIR: join(temp, 'dados'), ADMIN_TOKEN, SITE_URL: SITE });
  const pasta = join(temp, 'dist');
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pasta, emptyOutDir: true } });
  delete process.env.NODE_ENV; // o build marca "production", e o servidor deixaria de gravar em arquivo

  const { criarServidor } = await import('../server/local.mjs');
  servidor = criarServidor({ pasta });
  await new Promise((ok, falha) => servidor.once('error', falha).listen(Number(process.env.E2E_PORTA) || 0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${servidor.address().port}`;
}, { timeout: 60_000 });

after(async () => {
  servidor?.closeAllConnections();
  if (servidor) await new Promise((ok) => servidor.close(ok));
  if (temp) await rm(temp, { recursive: true, force: true });
});

// Cada caso tem o seu próprio navegador. Sem placa de vídeo, o Chromium leva até 15 s para desmontar o emblema 3D
// quando a página é trocada ou fechada, e isso para também as outras abas do mesmo navegador.
// Erro no console, exceção ou arquivo que não carrega reprova o caso.
function caso(nome, opcoes, roteiro) {
  test(nome, { timeout: 60_000 }, async () => {
    const { caminho = '/', esperados = [], ...contexto } = opcoes;
    const navegador = await chromium.launch();
    const aba = await navegador.newContext({ locale: 'pt-BR', ...contexto });
    const page = await aba.newPage();
    page.setDefaultTimeout(15_000);
    const erros = [];
    const anotar = (texto) => { if (!esperados.some((e) => e.test(texto))) erros.push(texto); };
    page.on('console', (m) => m.type() === 'error' && anotar(`console: ${m.text()}`));
    page.on('pageerror', (e) => anotar(`exceção: ${e.message}`));
    page.on('response', (r) => r.status() >= 400 && anotar(`${r.status()} em ${r.url()}`));
    page.on('requestfailed', (r) => anotar(`falhou: ${r.url()}`));
    // Nada sai para a internet: o WhatsApp é conferido pelo endereço do link.
    await aba.route((url) => url.origin !== base && url.protocol.startsWith('http'), (rota) => rota.abort());
    try {
      await page.goto(base + caminho, { waitUntil: 'load' });
      await roteiro(page, aba);
      assert.deepEqual(erros, []);
    } finally {
      await navegador.close();
    }
  });
}

const etapa = (page, n) => page.locator(`[data-etapa="${n}"]`);
const continuar = (page, n) => etapa(page, n).getByRole('button', { name: 'Continuar' }).click();
const mensagemDe = async (link) => new URL(await link.getAttribute('href')).searchParams.get('text');
const COBERTURA = '.coberturas-lista [data-cobertura]';
const texto = async (local) => (await local.textContent()).trim();

async function preencherDados(page, dados) {
  await page.locator('#nome').fill(dados.nome);
  await page.locator('#whatsapp').fill(dados.whatsapp);
  await page.locator('#cidade').fill(dados.cidade);
  await page.locator('#uf').selectOption(dados.uf);
  if (dados.empresa) await page.locator('#empresa').fill(dados.empresa);
  if (dados.vidas) await page.locator('#vidas').fill(dados.vidas);
}

async function chegarNaConferencia(page, nome) {
  await page.getByRole('radio', { name: 'Para mim' }).check();
  await continuar(page, 1);
  await etapa(page, 2).getByRole('checkbox', { name: /^Farmácia/ }).check();
  await continuar(page, 2);
  await preencherDados(page, { nome, whatsapp: '31912345678', cidade: 'Betim', uf: 'MG' });
  await continuar(page, 3);
  await page.locator('#consentimento').check();
}

async function pedidosGravados() {
  const r = await fetch(`${base}/api/solicitacoes`, { headers: { authorization: `Bearer ${ADMIN_TOKEN}` } });
  assert.equal(r.status, 200);
  return (await r.json()).itens;
}
const pedidoGravado = async (protocolo) => (await pedidosGravados()).find((i) => i.protocolo === protocolo);

describe('site da WillCare', { concurrency: 4 }, () => {
  caso('família, no celular: do erro de preenchimento ao protocolo', CELULAR, async (page) => {
    await page.locator('.abertura').getByRole('link', { name: 'Contratar' }).click();
    await continuar(page, 1);
    assert.match(await texto(page.locator('#erro-perfil')), /\S/, 'sem escolha, a etapa 1 explica o que falta');
    await page.getByRole('radio', { name: 'Para minha família' }).check();
    await continuar(page, 1);
    await etapa(page, 2).getByRole('checkbox', { name: /^Telemedicina/ }).check();
    await etapa(page, 2).getByRole('checkbox', { name: /^Assistência funerária/ }).check();
    await continuar(page, 2);

    await preencherDados(page, { nome: 'Maria Teste da Silva', whatsapp: '123', cidade: 'Belo Horizonte', uf: 'MG', vidas: '4' });
    await continuar(page, 3);
    await page.locator('#whatsapp[aria-invalid="true"]:focus').waitFor();
    await page.locator('#whatsapp').fill('31 91234-5678');
    await continuar(page, 3);

    const conferencia = await texto(etapa(page, 4));
    for (const trecho of ['Para minha família', '4 pessoas', 'Telemedicina', 'Assistência funerária', 'Maria Teste da Silva', '(31) 91234-5678', 'Belo Horizonte, MG']) {
      assert.ok(conferencia.includes(trecho), `a conferência mostra "${trecho}"`);
    }
    await page.locator('#consentimento').check();
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await page.getByRole('heading', { name: 'Pedido registrado' }).waitFor();
    const protocolo = await texto(page.locator('[data-protocolo]'));
    assert.match(protocolo, /^WC-\d{4}-[A-Z0-9]+$/);
    assert.match(await mensagemDe(page.locator('[data-continuar]')), new RegExp(protocolo));
    const gravado = await pedidoGravado(protocolo);
    assert.deepEqual(gravado.beneficios, ['telemedicina', 'funeraria']);
    assert.equal(gravado.perfil, 'familia');
    assert.equal(gravado.vidas, 4);
  });

  caso('empresa, no computador: protocolo, painel da equipe e novo pedido', COMPUTADOR, async (page, aba) => {
    await page.getByRole('link', { name: 'Pedir proposta para minha empresa' }).click();
    assert.ok(await page.getByRole('radio', { name: 'Para minha empresa' }).isChecked());
    await continuar(page, 1);
    await etapa(page, 2).getByRole('checkbox', { name: /^Farmácia/ }).check();
    await continuar(page, 2);
    await continuar(page, 3);
    assert.match(await texto(page.locator('#erro-empresa')), /\S/, 'o nome da empresa é obrigatório');
    await preencherDados(page, { nome: 'João Teste', whatsapp: '(11) 98765-4321', cidade: 'Santos', uf: 'SP', empresa: 'Padaria de Teste', vidas: '1200' });
    await continuar(page, 3);
    assert.match(await texto(etapa(page, 4)), /1\.200 pessoas/);
    await page.locator('#consentimento').check();
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await page.getByRole('heading', { name: 'Pedido registrado' }).waitFor();
    const protocolo = await texto(page.locator('[data-protocolo]'));
    assert.match(await mensagemDe(page.locator('[data-continuar]')), /Padaria de Teste/);

    const painel = await aba.newPage();
    await painel.goto(`${base}/painel.html`);
    await painel.getByLabel('Chave de acesso').fill(ADMIN_TOKEN);
    await painel.getByRole('button', { name: 'Entrar' }).click();
    const cartao = painel.locator('.pedido', { hasText: protocolo });
    await cartao.waitFor();
    assert.match(await cartao.textContent(), /Padaria de Teste/);
    await Promise.all([
      painel.waitForResponse((r) => r.request().method() === 'PATCH' && r.ok()),
      cartao.getByLabel('Status').selectOption('termo_enviado'),
    ]);
    assert.equal((await pedidoGravado(protocolo)).status, 'termo_enviado');

    await page.getByRole('button', { name: 'Fazer outro pedido' }).click();
    await etapa(page, 1).waitFor();
    assert.equal(await page.locator('#nome').inputValue(), '');
  });

  const SEM_API = [/ERR_FAILED/, /falhou: .*\/api\//, /503/];
  caso('API fora do ar: nada finge ter sido registrado e o pedido segue pelo WhatsApp', { ...CELULAR, esperados: SEM_API }, async (page) => {
    await chegarNaConferencia(page, 'Rita Teste');
    const enviar = page.getByRole('button', { name: 'Enviar pedido' });
    const falha = page.locator('[data-falha]');
    const mensagem = () => mensagemDe(falha.getByRole('link', { name: 'Enviar pelo WhatsApp' }));

    // O servidor responde que não guardou: o site pode afirmar que não há registro.
    await page.route(PEDIDO, (rota) => rota.fulfill({ status: 503, json: { codigo: 'armazenamento_indisponivel', whatsappUrl: 'https://wa.me/5531971264856' } }));
    await enviar.click();
    await falha.getByText('Seu pedido ainda não foi registrado').waitFor();
    assert.match(await mensagem(), /ainda não foi registrado/);
    assert.match(await mensagem(), /Rita Teste/);

    // A conexão cai: ninguém sabe se gravou, e o site não afirma nem uma coisa nem outra.
    await page.unroute(PEDIDO);
    await page.route(PEDIDO, (rota) => rota.abort());
    await enviar.click();
    await falha.getByText('Não conseguimos confirmar o seu pedido').waitFor();
    assert.match(await mensagem(), /não recebi a confirmação/);
    assert.doesNotMatch(await mensagem(), /ainda não foi registrado/);
    assert.ok(await page.locator('[data-confirmacao]').isHidden());

    await page.unroute(PEDIDO);
    await falha.getByRole('button', { name: 'Tentar de novo' }).click();
    await page.getByRole('heading', { name: 'Pedido registrado' }).waitFor();
  });

  caso('resposta perdida depois de gravar: repetir devolve o mesmo protocolo e não duplica o pedido', { ...CELULAR, esperados: SEM_API }, async (page) => {
    const nome = 'Lia Resposta Perdida';
    await chegarNaConferencia(page, nome);
    let primeira;
    await page.route(PEDIDO, async (rota) => {
      const resposta = await rota.fetch(); // chega ao servidor e grava…
      primeira = { status: resposta.status(), ...(await resposta.json()) };
      await rota.abort(); // …mas a pessoa não recebe
    });
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    const falha = page.locator('[data-falha]');
    await falha.getByText('Não conseguimos confirmar o seu pedido').waitFor();
    assert.equal(primeira.status, 201);
    assert.ok(await pedidoGravado(primeira.protocolo), 'o primeiro envio foi gravado');

    await page.unroute(PEDIDO);
    const [segunda] = await Promise.all([page.waitForResponse(PEDIDO), falha.getByRole('button', { name: 'Tentar de novo' }).click()]);
    assert.equal(segunda.status(), 200);
    await page.getByRole('heading', { name: 'Pedido registrado' }).waitFor();
    assert.equal(await texto(page.locator('[data-protocolo]')), primeira.protocolo);
    assert.equal((await pedidosGravados()).filter((i) => i.nome === nome).length, 1);
  });

  caso('coberturas: filtro, endereço compartilhável e busca sem acento', COMPUTADOR, async (page, aba) => {
    const visiveis = page.locator(`${COBERTURA}:visible`);
    const resultado = page.locator('[data-resultado]');
    const busca = page.getByLabel('Buscar cobertura');
    assert.equal(await visiveis.count(), TOTAL);

    const funeraria = BENEFICIOS.find((b) => b.id === 'funeraria');
    await page.locator('.filtro', { hasText: funeraria.nome }).click();
    assert.equal(await visiveis.count(), funeraria.coberturas.length);
    assert.match(page.url(), /[?&]coberturas=funeraria/);
    const compartilhada = await aba.newPage();
    await compartilhada.goto(page.url());
    assert.equal(await compartilhada.locator(`${COBERTURA}:visible`).count(), funeraria.coberturas.length, 'o filtro volta pelo endereço');
    await compartilhada.close();

    await page.locator('.filtro', { hasText: 'Todas' }).click();
    await busca.fill('cremacao');
    await resultado.getByText('1 cobertura para “cremacao”').waitFor();
    assert.equal(await texto(page.locator(`${COBERTURA}:visible mark`).first()), 'Cremação');

    await busca.fill('foguete');
    await page.getByText('Nenhuma cobertura com “foguete”').waitFor();
    await page.getByRole('button', { name: 'Limpar busca' }).click();
    assert.equal(await visiveis.count(), TOTAL);
  });

  caso('acesso rápido: o benefício procurado chega marcado no pedido', CELULAR, async (page) => {
    await page.locator('.acesso').getByRole('link', { name: /Pagar menos no remédio/ }).click();
    await page.waitForFunction(() => Math.abs(document.querySelector('#farmacia').getBoundingClientRect().top) < 200);
    assert.match(await texto(page.locator('[data-recado]')), /Já marcamos Farmácia/);
    await page.getByRole('radio', { name: 'Para mim' }).check();
    await continuar(page, 1);
    const marcados = await etapa(page, 2).locator('input:checked').evaluateAll((caixas) => caixas.map((c) => c.value));
    assert.deepEqual(marcados, ['farmacia']);

    await page.locator('.acesso').getByRole('link', { name: /Benefícios para minha empresa/ }).click();
    assert.equal(await page.locator('input[name="perfil"]:checked').getAttribute('value'), 'empresa');
  });

  caso('faixa do topo: troca a abertura, adianta o perfil e pode ser compartilhada', COMPUTADOR, async (page, aba) => {
    const faixa = page.getByRole('navigation', { name: 'Para quem é' });
    const titulo = page.locator('#titulo-abertura');
    assert.match(await texto(titulo), /cuidar de você\.$/);
    assert.equal(await page.locator('input[name="perfil"]:checked').count(), 0, 'sem escolha, nada vem marcado');
    await faixa.getByRole('link', { name: 'Para empresas' }).click();
    assert.match(await texto(titulo), /a sua equipe\.$/);
    assert.equal(await faixa.locator('[aria-current]').textContent(), 'Para empresas');
    assert.equal(await page.locator('input[name="perfil"]:checked').getAttribute('value'), 'empresa');
    assert.match(page.url(), /[?&]para=empresa/);

    const outra = await aba.newPage();
    await outra.goto(`${base}/privacidade.html`);
    await outra.getByRole('navigation', { name: 'Para quem é' }).getByRole('link', { name: 'Para a família' }).click();
    await outra.locator('#titulo-abertura', { hasText: 'toda a família.' }).waitFor();
    assert.equal(await outra.locator('input[name="perfil"]:checked').getAttribute('value'), 'familia');
    await outra.close();
  });

  caso('menu do celular: abre, prende o foco, fecha com Esc e leva à seção', CELULAR, async (page) => {
    const abrir = page.locator('.cabecalho').getByRole('button', { name: 'Menu' });
    const menu = page.locator('#menu');
    await abrir.click();
    await menu.waitFor();
    assert.ok(await menu.evaluate((m) => m.contains(document.activeElement)));
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    assert.ok(await abrir.evaluate((b) => b === document.activeElement), 'o foco volta ao botão');
    await abrir.click();
    await menu.getByRole('link', { name: 'Coberturas' }).click();
    await menu.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => Math.abs(document.querySelector('#coberturas').getBoundingClientRect().top) < 200);
  });

  // Além da rolagem, confere se algum texto passa da borda: seções com overflow: clip o esconderiam sem rolar.
  const sobras = (page) => page.evaluate(() => {
    const largura = document.documentElement.clientWidth;
    const trecho = document.createRange();
    const fora = [...document.querySelectorAll('body *')].filter((e) => {
      if (e.closest('.so-leitor, .armadilha, .pular, svg')) return false;
      return [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()).some((n) => {
        trecho.selectNodeContents(n);
        const { left, right, width } = trecho.getBoundingClientRect();
        return width > 0 && (left < -1 || right > largura + 1);
      });
    });
    return { rolagem: document.documentElement.scrollWidth - largura, fora: fora.map((e) => e.outerHTML.slice(0, 120)) };
  });
  // Cada endereço abre em um navegador próprio, em vez de sair da página inicial: ver a nota em caso().
  for (const width of [320, 390, 768, 1440]) {
    const tela = { viewport: { width, height: 800 }, isMobile: width < 1024, hasTouch: width < 1024 };
    for (const caminho of ['/privacidade.html', '/painel.html', '/404.html']) {
      caso(`sem rolagem lateral em ${width}px: ${caminho}`, { ...tela, caminho }, async (page) => {
        assert.deepEqual(await sobras(page), { rolagem: 0, fora: [] });
      });
    }
    caso(`sem rolagem lateral em ${width}px: página inicial e formulário`, tela, async (page) => {
      const conferir = async (onde) => assert.deepEqual(await sobras(page), { rolagem: 0, fora: [] }, onde);
      await conferir('página inicial');
      // Rola até o fim, para as animações das seções também entrarem na conta.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((ok) => { setTimeout(ok, 60); }); }
      });
      await conferir('depois de rolar');
      await page.getByRole('radio', { name: 'Para minha empresa' }).check();
      await continuar(page, 1);
      await conferir('etapa 2');
      await etapa(page, 2).getByRole('checkbox', { name: /^Vantagens/ }).check();
      await continuar(page, 2);
      await continuar(page, 3); // com todos os erros à vista
      await conferir('etapa 3');
      await preencherDados(page, { nome: 'Nome-Comprido-Sem-Espaço-Nenhum-Para-Quebrar', whatsapp: '31912345678', cidade: 'Vila Bela da Santíssima Trindade', uf: 'MT', empresa: 'Empresa', vidas: '3' });
      await continuar(page, 3);
      await conferir('etapa 4');
    });
  }

  caso('sem JavaScript: o conteúdo e o caminho pelo WhatsApp continuam lá', { ...CELULAR, javaScriptEnabled: false }, async (page) => {
    await page.getByRole('heading', { level: 1 }).waitFor();
    assert.equal(await page.locator(COBERTURA).count(), TOTAL);
    await page.locator('[data-grupo="funeraria"] summary').click();
    await page.getByText('Cremação', { exact: true }).waitFor();
    await page.getByRole('link', { name: /Fazer o pedido no WhatsApp/ }).waitFor();
    assert.ok(await page.locator('#formulario').isHidden(), 'não mostra formulário que não funcionaria');
    await page.locator('#duvidas summary').first().click();
    await page.getByText('Depende dos benefícios que você escolher').waitFor();
    // As animações escondem coisas antes de mostrar; sem elas nada pode ficar invisível.
    const apagados = await page.locator('main h1, main h2, main h3, main p, main li, main dd, main td').evaluateAll(
      (lista) => lista.filter((e) => getComputedStyle(e).opacity === '0' || getComputedStyle(e).visibility === 'hidden').map((e) => e.textContent.trim().slice(0, 60)),
    );
    assert.deepEqual(apagados, []);
  });

  caso('endereço que não existe: página de erro do site, com status 404', { ...COMPUTADOR, caminho: '/a/b/nao-existe', esperados: [/404/] }, async (page) => {
    assert.equal((await fetch(`${base}/a/b/nao-existe`)).status, 404);
    await page.getByRole('heading', { name: 'Página não encontrada' }).waitFor();
    assert.notEqual(await page.locator('main').evaluate((m) => getComputedStyle(m).backgroundColor), 'rgba(0, 0, 0, 0)', 'o estilo carregou');
    await page.locator('main').getByRole('link', { name: 'Ir para a página inicial' }).click();
    await page.locator('.abertura').waitFor();
  });

  caso('busca e compartilhamento: endereços completos e dúvidas iguais às da tela', { ...COMPUTADOR, reducedMotion: 'reduce' }, async (page) => {
    const atributo = (seletor, nome) => page.locator(seletor).getAttribute(nome);
    assert.equal(await atributo('link[rel="canonical"]', 'href'), SITE);
    assert.equal(await atributo('meta[property="og:image"]', 'content'), `${SITE}marca/compartilhar.jpg`);
    const dados = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
    const daTela = await page.locator('.duvidas-lista summary').allTextContents();
    assert.deepEqual(dados['@graph'].find((d) => d['@type'] === 'FAQPage').mainEntity.map((q) => q.name), daTela.map((t) => t.trim()));
    assert.match(await (await fetch(`${base}/sitemap.xml`)).text(), /<loc>https:\/\/exemplo\.com\.br\/privacidade\.html<\/loc>/);
    for (const caminho of ['/painel.html', '/404.html']) {
      const html = await (await fetch(base + caminho)).text();
      assert.match(html, /<meta name="robots" content="noindex/);
      assert.doesNotMatch(html, /canonical|ld\+json/);
    }
    assert.equal((await fetch(`${base}/site.webmanifest`)).headers.get('content-type'), 'application/manifest+json');
  });
});
