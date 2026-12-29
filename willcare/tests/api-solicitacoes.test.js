import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GET, POST, PATCH, DELETE } from '../api/solicitacoes.js';
import { EMPRESA } from '../shared/catalogo.js';
import {
  TOKEN, ORIGEM, definirAmbiente, ipNovo, pastaTemporaria, pedido, redisFalso, requisicao,
} from './api-apoio.js';
import { redisReal, temRedis } from './api-redis-real.js';

const enviar = (mudancas, opcoes) => POST(requisicao('POST', { corpo: pedido(mudancas), ...opcoes }));
const listar = async () => (await (await GET(requisicao('GET', { token: TOKEN }))).json()).itens;
const PROTOCOLO = /^WC-\d{4}-[2-9A-HJKMNP-Z]{6}$/;

const ambientes = {
  arquivo: async () => {
    const { pasta, apagar } = await pastaTemporaria();
    return {
      env: { DADOS_DIR: pasta }, fechar: apagar,
      conteudo: async () => {
        const nomes = await readdir(pasta, { recursive: true, withFileTypes: true });
        return (await Promise.all(nomes.filter((n) => n.isFile()).map((n) => readFile(join(n.parentPath, n.name), 'utf8')))).join('\n');
      },
    };
  },
  redis: async () => {
    const falso = await redisFalso();
    return {
      env: { NODE_ENV: 'production', VERCEL: '1', KV_REST_API_URL: falso.url, KV_REST_API_TOKEN: 'segredo-redis' },
      fechar: falso.fechar,
      conteudo: async () => JSON.stringify([...falso.dados].map(([c, v]) => [c, typeof v === 'string' ? v : [...v]])),
    };
  },
  ...(temRedis && {
    'redis real': async () => {
      const real = await redisReal();
      return {
        env: { VERCEL: '1', KV_REST_API_URL: real.url, KV_REST_API_TOKEN: 'segredo-redis' },
        fechar: real.fechar,
        conteudo: async () => JSON.stringify([
          await real.comando('KEYS', '*'),
          await real.comando('HGETALL', 'willcare:pedidos'),
          await real.comando('HGETALL', 'willcare:situacoes'),
        ]),
      };
    },
  }),
};

for (const [nome, montar] of Object.entries(ambientes)) {
  describe(`API com armazenamento em ${nome}`, () => {
    let ambiente;
    before(async () => { ambiente = await montar(); definirAmbiente({ ...ambiente.env, ADMIN_TOKEN: TOKEN }); });
    after(() => ambiente.fechar());

    test('pedido válido: 201 com protocolo, data e link que cita o protocolo', async () => {
      const r = await enviar({ nome: 'Ana Souza' });
      assert.equal(r.status, 201);
      assert.equal(r.headers.get('cache-control'), 'no-store');
      const corpo = await r.json();
      assert.deepEqual(Object.keys(corpo).sort(), ['criadoEm', 'protocolo', 'whatsappUrl']);
      assert.match(corpo.protocolo, PROTOCOLO);
      assert.ok(Math.abs(Date.parse(corpo.criadoEm) - Date.now()) < 5000);
      const link = new URL(corpo.whatsappUrl);
      assert.equal(link.pathname, `/${EMPRESA.whatsapp}`);
      assert.ok(link.searchParams.get('text').includes(corpo.protocolo));

      const salvo = (await listar()).find((i) => i.protocolo === corpo.protocolo);
      assert.equal(salvo.nome, 'Ana Souza');
      assert.equal(salvo.whatsapp, '5531971264856');
      assert.equal(salvo.status, 'novo');
      assert.equal(salvo.consentimento, true);
      assert.equal(salvo.criadoEm, corpo.criadoEm);
    });

    test('pedido inválido: 422 com erro por campo e nada salvo', async () => {
      const antes = (await listar()).length;
      const r = await enviar({ nome: '', whatsapp: '123' });
      assert.equal(r.status, 422);
      assert.deepEqual(Object.keys((await r.json()).erros).sort(), ['nome', 'whatsapp']);
      assert.equal((await listar()).length, antes);
    });

    test('armadilha preenchida: não salva e não finge sucesso', async () => {
      const antes = (await listar()).length;
      const r = await enviar({ site: 'http://spam.exemplo' });
      assert.equal(r.status, 422);
      assert.ok((await r.json()).erros.site);
      assert.equal((await listar()).length, antes);
    });

    test('40 pedidos ao mesmo tempo: todos salvos, protocolos únicos', async () => {
      const antes = (await listar()).length;
      const respostas = await Promise.all(Array.from({ length: 40 }, (_, i) => enviar({ nome: `Cliente Numero${i}` })));
      assert.ok(respostas.every((r) => r.status === 201));
      const protocolos = await Promise.all(respostas.map(async (r) => (await r.json()).protocolo));
      assert.equal(new Set(protocolos).size, 40);
      const itens = await listar();
      assert.equal(itens.length, antes + 40);
      const datas = itens.map((i) => i.criadoEm);
      assert.deepEqual(datas, [...datas].sort().reverse(), 'mais recentes primeiro');
    });

    test('limite por IP vale mesmo com envios simultâneos e não atinge outro IP', async () => {
      const ip = ipNovo();
      const codigos = (await Promise.all(Array.from({ length: 14 }, () => enviar({}, { ip })))).map((r) => r.status);
      assert.equal(codigos.filter((c) => c === 201).length, 10);
      assert.equal(codigos.filter((c) => c === 429).length, 4);
      const r = await enviar({}, { ip });
      assert.deepEqual(await r.json(), { codigo: 'muitas_tentativas' });
      assert.ok(Number(r.headers.get('retry-after')) > 0);
      assert.equal((await enviar()).status, 201);
    });

    test('correções de formulário não gastam o limite', async () => {
      const ip = ipNovo();
      for (let i = 0; i < 15; i++) assert.equal((await enviar({ nome: '' }, { ip })).status, 422);
      assert.equal((await enviar({}, { ip })).status, 201);
    });

    test('trocar o final do IPv6 não escapa do limite', async () => {
      for (let i = 1; i <= 10; i++) assert.equal((await enviar({}, { ip: `2001:db8:1:2::${i}` })).status, 201);
      assert.equal((await enviar({}, { ip: '2001:db8:1:2:aaaa:bbbb:cccc:dddd' })).status, 429);
      assert.equal((await enviar({}, { ip: '2001:db8:1:3::1' })).status, 201);
    });

    test('o IP não fica gravado em lugar nenhum', async () => {
      await enviar({}, { ip: '198.51.100.77' });
      assert.ok(!(await ambiente.conteudo()).includes('198.51.100.77'));
    });

    test('mudar status: grava, devolve o item e mantém o resto', async () => {
      const { protocolo } = await (await enviar({ nome: 'Bruno Lima' })).json();
      const r = await PATCH(requisicao('PATCH', { token: TOKEN, corpo: { protocolo, status: 'termo_enviado' } }));
      assert.equal(r.status, 200);
      assert.equal((await r.json()).item.status, 'termo_enviado');
      const salvo = (await listar()).find((i) => i.protocolo === protocolo);
      assert.equal(salvo.status, 'termo_enviado');
      assert.equal(salvo.nome, 'Bruno Lima');
      assert.ok(salvo.atualizadoEm >= salvo.criadoEm);
    });

    test('mudar status recusa status e protocolo inválidos', async () => {
      const { protocolo } = await (await enviar()).json();
      const mudar = (corpo) => PATCH(requisicao('PATCH', { token: TOKEN, corpo }));
      assert.equal((await mudar({ protocolo, status: 'pago' })).status, 422);
      assert.equal((await mudar({ protocolo: '../../etc/passwd', status: 'novo' })).status, 422);
      assert.equal((await mudar({ protocolo: 'WC-2026-ZZZZZZ', status: 'novo' })).status, 404);
      assert.equal((await mudar([])).status, 422);
    });

    test('excluir apaga os dados pessoais de vez', async () => {
      const { protocolo } = await (await enviar({ nome: 'Pessoa Que Pediu Exclusao' })).json();
      await PATCH(requisicao('PATCH', { token: TOKEN, corpo: { protocolo, status: 'perdido' } }));
      const excluir = () => DELETE(requisicao('DELETE', { token: TOKEN, busca: `?protocolo=${protocolo}` }));
      assert.equal((await excluir()).status, 200);
      const guardado = await ambiente.conteudo();
      assert.ok(!guardado.includes('Pessoa Que Pediu Exclusao'));
      assert.ok(!guardado.includes(protocolo));
      assert.equal((await excluir()).status, 404);
      assert.equal((await DELETE(requisicao('DELETE', { token: TOKEN, busca: '?protocolo=..%2f..%2fx' }))).status, 422);
    });

    test('mudar status durante a exclusão não ressuscita os dados', async () => {
      const { protocolo } = await (await enviar({ nome: 'Corrida Dupla' })).json();
      await Promise.all([
        ...Array.from({ length: 5 }, () => PATCH(requisicao('PATCH', { token: TOKEN, corpo: { protocolo, status: 'fechado' } }))),
        DELETE(requisicao('DELETE', { token: TOKEN, busca: `?protocolo=${protocolo}` })),
      ]);
      assert.ok(!(await listar()).some((i) => i.protocolo === protocolo));
      assert.ok(!(await ambiente.conteudo()).includes('Corrida Dupla'));
    });

    describe('mesmo envio repetido', () => {
      const achar = async (protocolo) => (await listar()).filter((i) => i.protocolo === protocolo);

      test('20 repetições simultâneas criam um pedido só, sem esbarrar no limite', async () => {
        const antes = (await listar()).length;
        const envio = randomUUID();
        const ip = ipNovo();
        const respostas = await Promise.all(Array.from({ length: 20 }, () => enviar({ envio }, { ip })));
        const codigos = respostas.map((r) => r.status);
        assert.equal(codigos.filter((c) => c === 201).length, 1, codigos.join());
        assert.equal(codigos.filter((c) => c === 200).length, 19, codigos.join());
        const corpos = await Promise.all(respostas.map((r) => r.json()));
        assert.equal(new Set(corpos.map((c) => JSON.stringify(c))).size, 1, 'todas as respostas são iguais');
        assert.equal((await listar()).length, antes + 1);
        // As 20 valeram por uma: ainda cabem 9 pedidos novos.
        for (let i = 0; i < 9; i++) assert.equal((await enviar({}, { ip })).status, 201);
        assert.equal((await enviar({}, { ip })).status, 429);
        assert.equal((await enviar({ envio }, { ip })).status, 200, 'repetir continua valendo com o limite cheio');
      });

      test('a repetição corrigida atualiza o pedido e a resposta só traz protocolo, data e link', async () => {
        const envio = randomUUID();
        const primeiro = await (await enviar({ envio, nome: 'Carla Errada', email: 'errado@exemplo.com' })).json();
        const r = await enviar({ envio: envio.toUpperCase(), nome: 'Carla Certa', email: '', vidas: 7 });
        assert.equal(r.status, 200);
        const corpo = await r.json();
        assert.deepEqual(Object.keys(corpo).sort(), ['criadoEm', 'protocolo', 'whatsappUrl']);
        assert.equal(corpo.protocolo, primeiro.protocolo);
        assert.equal(corpo.criadoEm, primeiro.criadoEm);
        const texto = new URL(corpo.whatsappUrl).searchParams.get('text');
        assert.ok(texto.includes('Carla Certa') && texto.includes(primeiro.protocolo));
        assert.doesNotMatch(texto, /Errada|errado@/);
        const [salvo, ...outros] = await achar(primeiro.protocolo);
        assert.equal(outros.length, 0);
        assert.deepEqual([salvo.nome, salvo.email, salvo.vidas, salvo.status, salvo.criadoEm], ['Carla Certa', '', 7, 'novo', primeiro.criadoEm]);
      });

      test('depois que a equipe assume, a repetição não altera o pedido nem revela o que está guardado', async () => {
        const envio = randomUUID();
        const { protocolo } = await (await enviar({ envio, nome: 'Davi Original' })).json();
        await PATCH(requisicao('PATCH', { token: TOKEN, corpo: { protocolo, status: 'em_contato' } }));
        const r = await enviar({ envio, nome: 'Davi Trocado' });
        assert.equal(r.status, 200);
        const texto = await r.text();
        assert.ok(texto.includes(protocolo));
        assert.ok(!decodeURIComponent(texto).includes('Original'));
        const [salvo] = await achar(protocolo);
        assert.deepEqual([salvo.nome, salvo.status], ['Davi Original', 'em_contato']);
        await PATCH(requisicao('PATCH', { token: TOKEN, corpo: { protocolo, status: 'novo' } }));
        await enviar({ envio, nome: 'Davi Trocado' });
        assert.equal((await achar(protocolo))[0].nome, 'Davi Trocado', 'voltou a novo: aceita correção');
      });

      test('correção e exclusão ao mesmo tempo não ressuscitam os dados', async () => {
        for (let volta = 0; volta < 10; volta++) {
          const envio = randomUUID();
          const { protocolo } = await (await enviar({ envio, nome: 'Fantasma Zero' })).json();
          const arquivoOuBanco = await ambiente.conteudo();
          assert.ok(arquivoOuBanco.includes(protocolo));
          const [, , apagou] = await Promise.all([
            enviar({ envio, nome: 'Fantasma Um' }), enviar({ envio, nome: 'Fantasma Dois' }),
            DELETE(requisicao('DELETE', { token: TOKEN, busca: `?protocolo=${protocolo}` })),
          ]);
          assert.equal(apagou.status, 200);
          // Uma repetição que chegou inteira depois da exclusão é um pedido novo; apaga e confere que não sobra nada.
          await DELETE(requisicao('DELETE', { token: TOKEN, busca: `?protocolo=${protocolo}` }));
          assert.ok(!(await ambiente.conteudo()).includes('Fantasma'));
        }
      });

      test('o envio não fica guardado nem aparece para a equipe', async () => {
        const envio = randomUUID();
        const { protocolo } = await (await enviar({ envio })).json();
        assert.ok(!(await ambiente.conteudo()).includes(envio));
        const campos = ['atualizadoEm', 'beneficios', 'cidade', 'consentimento', 'criadoEm', 'email', 'empresa', 'mensagem',
          'nome', 'perfil', 'protocolo', 'status', 'uf', 'vidas', 'whatsapp'];
        const { item } = await (await PATCH(requisicao('PATCH', { token: TOKEN, corpo: { protocolo, status: 'fechado' } }))).json();
        assert.deepEqual(Object.keys(item).sort(), campos);
        assert.deepEqual(Object.keys((await achar(protocolo))[0]).sort(), campos);
      });

      test('envio malformado é ignorado: o pedido entra, sem proteção contra repetição', async () => {
        for (const envio of ['abc', 12, null, {}, '00000000-0000-0000-0000-000000000000']) {
          assert.equal((await enviar({ envio })).status, 201, JSON.stringify(envio));
          assert.equal((await enviar({ envio })).status, 201);
        }
      });

      test('repetir na virada do ano mantém o protocolo', async (t) => {
        t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-01T02:59:50Z') }); // 23h59 em Brasília
        const envio = randomUUID();
        const { protocolo } = await (await enviar({ envio })).json();
        assert.match(protocolo, /^WC-2026-/);
        t.mock.timers.tick(20_000);
        const r = await enviar({ envio });
        assert.equal(r.status, 200);
        assert.equal((await r.json()).protocolo, protocolo);
      });
    });

    test('CSV: BOM, ponto e vírgula, nomes legíveis e sem fórmula', async () => {
      const { protocolo } = await (await enviar({
        nome: '=HYPERLINK("http://mal.exemplo";"clique") Zé', mensagem: 'linha 1\n"citação"; fim', beneficios: ['farmacia', 'funeraria'],
      })).json();
      const r = await GET(requisicao('GET', { token: TOKEN, busca: '?formato=csv' }));
      assert.match(r.headers.get('content-type'), /^text\/csv; *charset=utf-8/);
      assert.match(r.headers.get('content-disposition'), /^attachment; filename="[\w-]+\.csv"$/);
      const bytes = new Uint8Array(await r.arrayBuffer());
      assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf]);
      const csv = new TextDecoder().decode(bytes);
      assert.doesNotMatch(csv.split('\r\n')[0], /envio|marca/i);
      const linha = csv.split('\r\n').find((l) => l.includes(protocolo));
      assert.ok(linha.includes(`"'=HYPERLINK(""http://mal.exemplo"";""clique"") Zé"`), linha);
      assert.ok(linha.includes('"linha 1\n""citação""; fim"'));
      assert.ok(linha.includes('"Farmácia, Assistência funerária"'));
      assert.ok(linha.includes('"(31) 97126-4856"'));
      assert.ok(linha.includes('"Novo"'));
    });
  });
}

describe('acesso da equipe', () => {
  let temp;
  before(async () => { temp = await pastaTemporaria(); });
  after(() => temp.apagar());
  beforeEach(() => definirAmbiente({ DADOS_DIR: temp.pasta, ADMIN_TOKEN: TOKEN }));
  const rotas = (opcoes) => [
    () => GET(requisicao('GET', opcoes)),
    () => GET(requisicao('GET', { ...opcoes, busca: '?formato=csv' })),
    () => PATCH(requisicao('PATCH', { ...opcoes, corpo: { protocolo: 'WC-2026-ABCDEF', status: 'novo' } })),
    () => DELETE(requisicao('DELETE', { ...opcoes, busca: '?protocolo=WC-2026-ABCDEF' })),
  ];

  test('sem token, ou com token errado, todas as rotas respondem 401', async () => {
    for (const rota of [...rotas({}), ...rotas({ token: 'errado' }), ...rotas({ token: `${TOKEN}x` }),
      ...rotas({ cabecalhos: { authorization: `Basic ${TOKEN}` } })]) {
      const r = await rota();
      assert.equal(r.status, 401);
      assert.deepEqual(await r.json(), { codigo: 'nao_autorizado' });
      assert.equal(r.headers.get('cache-control'), 'no-store');
    }
  });

  test('ADMIN_TOKEN ausente ou curto fecha as rotas, até para quem manda o mesmo valor', async () => {
    for (const valor of [undefined, '', 'curto']) {
      definirAmbiente({ DADOS_DIR: temp.pasta, ...(valor === undefined ? {} : { ADMIN_TOKEN: valor }) });
      for (const rota of [...rotas({ token: valor || 'undefined' }), ...rotas({ cabecalhos: { authorization: 'Bearer ' } })]) {
        const r = await rota();
        assert.equal(r.status, 503);
        assert.deepEqual(await r.json(), { codigo: 'painel_desativado' });
      }
    }
  });

  test('depois de 10 erros o IP é barrado, mesmo acertando o token', async () => {
    const ip = ipNovo();
    const tentar = async (token) => (await GET(requisicao('GET', { ip, token }))).status;
    const codigos = await Promise.all(Array.from({ length: 15 }, () => tentar('errado')));
    assert.equal(codigos.filter((c) => c === 401).length, 10);
    assert.equal(codigos.filter((c) => c === 429).length, 5);
    assert.equal(await tentar(TOKEN), 429);
    assert.equal((await GET(requisicao('GET', { token: TOKEN }))).status, 200);
  });

  test('uso normal da equipe não esgota o limite, e acertar zera os erros', async () => {
    const ip = ipNovo();
    for (let i = 0; i < 30; i++) assert.equal((await GET(requisicao('GET', { ip, token: TOKEN }))).status, 200);
    for (let volta = 0; volta < 3; volta++) {
      for (let i = 0; i < 9; i++) assert.equal((await GET(requisicao('GET', { ip, token: 'errado' }))).status, 401);
      assert.equal((await GET(requisicao('GET', { ip, token: TOKEN }))).status, 200);
    }
  });

  test('os limites expiram', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
    const ip = ipNovo();
    for (let i = 0; i < 11; i++) await GET(requisicao('GET', { ip, token: 'errado' }));
    assert.equal((await GET(requisicao('GET', { ip, token: TOKEN }))).status, 429);
    t.mock.timers.tick(15 * 60 * 1000 + 1);
    assert.equal((await GET(requisicao('GET', { ip, token: TOKEN }))).status, 200);
  });
});

describe('proteção da entrada', () => {
  let temp;
  before(async () => { temp = await pastaTemporaria(); definirAmbiente({ DADOS_DIR: temp.pasta }); });
  after(() => temp.apagar());
  const postar = (o) => POST(requisicao('POST', { corpo: pedido(), ...o }));

  test('origem de outro site é recusada', async () => {
    for (const origin of ['https://mal.exemplo', 'null', `${ORIGEM}.mal.exemplo`]) {
      const r = await postar({ cabecalhos: { origin } });
      assert.equal(r.status, 403);
      assert.deepEqual(await r.json(), { codigo: 'origem_invalida' });
    }
    assert.equal((await postar({ cabecalhos: { origin: null, 'sec-fetch-site': 'cross-site' } })).status, 403);
  });
  test('origem extra liberada em SITE_ORIGENS é aceita', async (t) => {
    t.after(() => delete process.env.SITE_ORIGENS);
    process.env.SITE_ORIGENS = 'https://outro.exemplo, https://www.willcare.exemplo/';
    assert.equal((await postar({ cabecalhos: { origin: 'https://www.willcare.exemplo' } })).status, 201);
    assert.equal((await postar({ cabecalhos: { origin: 'https://mal.exemplo' } })).status, 403);
  });
  test('só aceita JSON', async () => {
    for (const tipo of ['text/plain', 'application/x-www-form-urlencoded', 'application/jsonp']) {
      assert.equal((await postar({ cabecalhos: { 'content-type': tipo } })).status, 415);
    }
    assert.equal((await postar({ cabecalhos: { 'content-type': 'Application/JSON; charset=utf-8' } })).status, 201);
  });
  test('JSON quebrado: 400', async () => {
    const r = await postar({ texto: '{"nome":' });
    assert.equal(r.status, 400);
    assert.deepEqual(await r.json(), { codigo: 'json_invalido' });
  });
  test('corpo grande: 413, mesmo sem Content-Length', async () => {
    assert.equal((await postar({ corpo: pedido({ mensagem: 'a'.repeat(20000) }) })).status, 413);
    let lidos = 0;
    const fluxo = new ReadableStream({
      pull(c) { lidos += 1; c.enqueue(new Uint8Array(8192).fill(32)); if (lidos > 1000) c.close(); },
    });
    const r = await POST(new Request(`${ORIGEM}/api/solicitacoes`, {
      method: 'POST', body: fluxo, duplex: 'half', headers: { 'content-type': 'application/json', 'x-real-ip': ipNovo() },
    }));
    assert.equal(r.status, 413);
    assert.ok(lidos < 10, 'parou de ler cedo');
  });
});
