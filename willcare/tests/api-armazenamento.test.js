import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fork } from 'node:child_process';
import { mkdir, readdir, stat, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GET, POST } from '../api/solicitacoes.js';
import { GET as saude } from '../api/saude.js';
import { obterArmazenamento } from '../api/_lib/armazenamento.js';
import { TOKEN, definirAmbiente, pastaTemporaria, pedido, redisFalso, requisicao } from './api-apoio.js';

const enviar = (m) => POST(requisicao('POST', { corpo: pedido(m) }));
const pedirSaude = () => saude(new Request('https://willcare.exemplo/api/saude'));

describe('Redis REST', () => {
  let redis;
  before(async () => { redis = await redisFalso(); });
  after(() => redis.fechar());
  beforeEach(() => { redis.modo = 'normal'; });

  test('aceita as duas convenções de variáveis', async () => {
    for (const [url, token] of [['KV_REST_API_URL', 'KV_REST_API_TOKEN'], ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']]) {
      definirAmbiente({ VERCEL: '1', [url]: `${redis.url}/`, [token]: 'segredo-redis' });
      const antes = redis.comandos.length;
      assert.equal((await enviar()).status, 201);
      assert.ok(redis.comandos.length > antes, url);
    }
  });

  test('contadores de limite sempre nascem com expiração', async () => {
    definirAmbiente({ KV_REST_API_URL: redis.url, KV_REST_API_TOKEN: 'segredo-redis' });
    await enviar();
    const contadores = [...redis.dados.keys()].filter((c) => c.includes(':limite:'));
    assert.ok(contadores.length > 0);
    for (const c of contadores) assert.ok(redis.expira.get(c) > Date.now(), c);
  });

  test('gravação que falha no meio não prende o envio: repetir registra um pedido só', async (t) => {
    t.mock.method(console, 'error', () => {});
    definirAmbiente({ KV_REST_API_URL: redis.url, KV_REST_API_TOKEN: 'segredo-redis' });
    for (const [quando, repeticao] of [['falharAntes', 201], ['falharDepois', 200]]) {
      const envio = randomUUID();
      const antes = redis.dados.get('willcare:pedidos')?.size ?? 0;
      redis[quando] = 'HSETNX';
      assert.equal((await enviar({ envio })).status, 503, quando);
      assert.equal((await enviar({ envio })).status, repeticao, quando);
      assert.equal(redis.dados.get('willcare:pedidos').size, antes + 1, quando);
    }
  });

  for (const [modo, codigo] of [
    ['erro', 'REDIS_HTTP_500'], ['html', 'REDIS_SyntaxError'], ['travado', 'REDIS_TimeoutError'],
    ['senha errada', 'REDIS_HTTP_401'], ['fora do ar', 'REDIS_TypeError'],
  ]) {
    test(`banco com problema (${modo}): 503 com WhatsApp, sem protocolo e sem dado pessoal no log`, async (t) => {
      const registros = [];
      for (const m of ['log', 'info', 'warn', 'error']) t.mock.method(console, m, (...a) => registros.push(a.map(String).join(' ')));
      redis.modo = modo;
      definirAmbiente({
        VERCEL: '1', ADMIN_TOKEN: TOKEN, REDIS_TEMPO_LIMITE_MS: '150',
        KV_REST_API_URL: modo === 'fora do ar' ? 'http://127.0.0.1:9' : redis.url,
        KV_REST_API_TOKEN: modo === 'senha errada' ? 'x' : 'segredo-redis',
      });
      const r = await enviar({ nome: 'Nome Secreto' });
      assert.equal(r.status, 503);
      const corpo = await r.json();
      assert.deepEqual(Object.keys(corpo).sort(), ['codigo', 'whatsappUrl']);
      assert.equal(corpo.codigo, 'armazenamento_indisponivel');
      const texto = new URL(corpo.whatsappUrl).searchParams.get('text');
      assert.match(texto, /Nome Secreto/);
      assert.match(texto, /ainda não foi registrado/);

      const lista = await GET(requisicao('GET', { token: TOKEN }));
      assert.equal(lista.status, 503);
      assert.deepEqual(await lista.json(), { codigo: 'armazenamento_indisponivel' });
      assert.equal((await pedirSaude()).status, 503);

      assert.ok(registros.length > 0 && registros.every((l) => l.includes(codigo)), registros.join('\n'));
      assert.doesNotMatch(registros.join('\n'), /Secreto|97126|maria@|segredo-redis/);
    });
  }
});

describe('escolha do armazenamento', () => {
  let temp;
  before(async () => { temp = await pastaTemporaria(); });
  after(() => temp.apagar());

  test('produção sem banco: 503 honesto e nada gravado em disco', async (t) => {
    t.mock.method(console, 'error', () => {});
    for (const env of [{ VERCEL: '1' }, { NODE_ENV: 'production' }, { VERCEL: '1', ARMAZENAMENTO: 'arquivo' }, { VERCEL: '1', KV_REST_API_URL: 'http://127.0.0.1:9' }]) {
      definirAmbiente({ ...env, DADOS_DIR: temp.pasta });
      const r = await enviar();
      assert.equal(r.status, 503, JSON.stringify(env));
      assert.equal((await r.json()).codigo, 'armazenamento_indisponivel');
      const s = await pedirSaude();
      assert.equal(s.status, 503);
      assert.equal((await s.json()).armazenamento, 'nao_configurado');
    }
    assert.deepEqual(await readdir(temp.pasta), []);
  });

  test('pedido inválido continua recebendo 422 mesmo sem banco', async () => {
    definirAmbiente({ VERCEL: '1' });
    assert.equal((await enviar({ nome: '' })).status, 422);
  });

  test('servidor próprio pode escolher arquivo em produção', async () => {
    definirAmbiente({ NODE_ENV: 'production', ARMAZENAMENTO: 'arquivo', DADOS_DIR: temp.pasta, ADMIN_TOKEN: TOKEN });
    assert.equal((await enviar()).status, 201);
    const s = await pedirSaude();
    assert.equal(s.status, 200);
    assert.deepEqual(await s.json(), { ok: true, armazenamento: 'disponivel', painel: 'ativo' });
  });
});

describe('armazenamento em arquivo', () => {
  let temp;
  before(async () => { temp = await pastaTemporaria(); definirAmbiente({ DADOS_DIR: temp.pasta, ADMIN_TOKEN: TOKEN }); });
  after(() => temp.apagar());
  const item = (protocolo, nome = 'A') => ({ protocolo, criadoEm: '2026-01-01T00:00:00.000Z', status: 'novo', nome });

  test('nunca sobrescreve um protocolo existente', async () => {
    const a = obterArmazenamento();
    const r = await Promise.all(Array.from({ length: 10 }, (_, i) => a.criar(item('WC-2026-AAAAAA', `n${i}`))));
    assert.equal(r.filter(Boolean).length, 1);
  });

  test('dois processos gravando juntos não perdem pedidos', async () => {
    const antes = (await obterArmazenamento().listar()).length;
    const codigo = new URL('./api-processo.js', import.meta.url);
    await Promise.all(['B', 'C', 'D'].map((letra) => new Promise((ok, falha) => {
      fork(codigo, [letra], { env: { ...process.env, DADOS_DIR: temp.pasta } })
        .on('error', falha).on('exit', (c) => (c === 0 ? ok() : falha(new Error(`saiu com ${c}`))));
    })));
    assert.equal((await obterArmazenamento().listar()).length, antes + 60);
  });

  test('processo que morreu segurando a trava não bloqueia o pedido para sempre', async () => {
    const a = obterArmazenamento();
    const protocolo = 'WC-2026-TTTTTT';
    await a.criar(item(protocolo));
    const trava = join(temp.pasta, 'travas', protocolo);
    await mkdir(join(temp.pasta, 'travas'), { recursive: true });
    await writeFile(trava, '');
    const antigo = new Date(Date.now() - 60_000);
    await utimes(trava, antigo, antigo);
    assert.equal(await a.excluir(protocolo), true);
  });

  test('arquivos só podem ser lidos pelo dono', { skip: process.platform === 'win32' }, async () => {
    await enviar();
    for (const f of await readdir(temp.pasta, { recursive: true, withFileTypes: true })) {
      if (f.isFile()) assert.equal((await stat(join(f.parentPath, f.name))).mode & 0o077, 0, f.name);
    }
  });

  test('um arquivo corrompido não esconde os outros pedidos', async (t) => {
    t.mock.method(console, 'error', () => {});
    const antes = (await obterArmazenamento().listar()).length;
    await writeFile(join(temp.pasta, 'pedidos', 'WC-2026-RRRRRR.json'), '{"nome":');
    assert.equal((await obterArmazenamento().listar()).length, antes);
  });
});
