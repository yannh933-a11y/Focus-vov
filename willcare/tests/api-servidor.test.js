import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { connect } from 'node:net';
import { mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { criarServidor } from '../server/local.mjs';
import { definirAmbiente, pastaTemporaria, pedido } from './api-apoio.js';

let temp; let servidor; let base; let porta;
before(async () => {
  temp = await pastaTemporaria();
  const dist = join(temp.pasta, 'dist');
  await mkdir(join(dist, 'assets'), { recursive: true });
  await mkdir(join(temp.pasta, 'dist-secreto'));
  await writeFile(join(dist, 'index.html'), '<!doctype html><title>início</title>');
  await writeFile(join(dist, 'painel.html'), 'painel');
  await writeFile(join(dist, 'assets', 'app-abc123.js'), `console.log(1);${' '.repeat(5000)}`);
  await writeFile(join(dist, '.env'), 'SEGREDO');
  await writeFile(join(temp.pasta, 'segredo.txt'), 'SEGREDO');
  await writeFile(join(temp.pasta, 'dist-secreto', 'x.txt'), 'SEGREDO');
  await symlink(join(temp.pasta, 'segredo.txt'), join(dist, 'atalho.txt'));
  definirAmbiente({ DADOS_DIR: join(temp.pasta, 'dados') });
  servidor = criarServidor({ pasta: dist });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  porta = servidor.address().port;
  base = `http://127.0.0.1:${porta}`;
});
after(async () => { servidor.closeAllConnections(); await new Promise((ok) => servidor.close(ok)); await temp.apagar(); });

// Requisição crua: fetch normalizaria os "../" antes de enviar.
const cru = (texto) => new Promise((ok, falha) => {
  let resposta = '';
  const s = connect(porta, '127.0.0.1', () => s.write(texto));
  s.setEncoding('latin1').on('data', (d) => { resposta += d; }).on('end', () => ok(resposta)).on('error', falha);
});
const caminhoCru = (c) => cru(`GET ${c} HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n`);

describe('arquivos do site', () => {
  test('entrega a página inicial e as outras páginas', async () => {
    const r = await fetch(`${base}/?origem=teste`);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.match(await r.text(), /início/);
    assert.equal(await (await fetch(`${base}/painel.html`)).text(), 'painel');
  });
  test('HEAD responde sem corpo', async () => {
    const r = await fetch(`${base}/`, { method: 'HEAD' });
    assert.equal(r.status, 200);
    assert.equal(await r.text(), '');
  });
  test('página inexistente: 404; escrita em arquivo: 405', async () => {
    assert.equal((await fetch(`${base}/nao-existe`)).status, 404);
    assert.equal((await fetch(`${base}/assets`)).status, 404);
    assert.equal((await fetch(`${base}/index.html`, { method: 'POST', body: 'x' })).status, 405);
  });
  test('com 404.html na pasta, o endereço inexistente mostra a página de erro com status 404', async () => {
    const paginaDeErro = join(temp.pasta, 'dist', '404.html');
    await writeFile(paginaDeErro, '<!doctype html><title>não encontrada</title>');
    try {
      for (const caminho of ['/nao-existe', '/a/b/c', '/assets/velho-000.js']) {
        const r = await fetch(`${base}${caminho}`);
        assert.equal(r.status, 404);
        assert.equal(r.headers.get('content-type'), 'text/html; charset=utf-8');
        assert.doesNotMatch(r.headers.get('cache-control'), /immutable/);
        assert.match(await r.text(), /não encontrada/);
      }
      const cabeca = await fetch(`${base}/nao-existe`, { method: 'HEAD' });
      assert.equal(cabeca.status, 404);
      assert.equal(await cabeca.text(), '');
      assert.match(await caminhoCru('/../segredo.txt'), /^HTTP\/1\.1 404 /);
    } finally {
      await rm(paginaDeErro);
    }
  });
  test('comprime textos quando o navegador aceita', async () => {
    const r = await fetch(`${base}/assets/app-abc123.js`);
    assert.equal(r.headers.get('content-encoding'), 'gzip');
    assert.match(await r.text(), /^console\.log\(1\);/);
    assert.equal((await fetch(`${base}/assets/app-abc123.js`, { headers: { 'accept-encoding': 'identity' } })).headers.get('content-encoding'), null);
  });
  for (const c of ['/../segredo.txt', '/..%2fsegredo.txt', '/%2e%2e/segredo.txt', '/%2e%2e%2fsegredo.txt', '/..%5csegredo.txt',
    '/assets/../../segredo.txt', '//../segredo.txt', '/../dist-secreto/x.txt', '/..%2fdist-secreto%2fx.txt', '/%00', '/index.html%00.txt', '/%zz', '/.env',
    '/assets/../.env', '/%2eenv', '/atalho.txt']) {
    test(`não entrega nada em ${c}`, async () => {
      const r = await caminhoCru(c);
      assert.match(r, /^HTTP\/1\.1 40[04] /);
      assert.doesNotMatch(r, /SEGREDO/);
    });
  }
  test('Host e URL absurdos não derrubam o servidor', async () => {
    await cru('GET / HTTP/1.1\r\nHost: a b<>:99999\r\nConnection: close\r\n\r\n');
    await cru('GET http://[ HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n');
    await cru('POST /api/solicitacoes HTTP/1.1\r\nHost: %%%\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
    assert.equal((await fetch(`${base}/`)).status, 200);
  });
});

describe('cabeçalhos do vercel.json', () => {
  test('valem no servidor local', async () => {
    const pagina = await fetch(`${base}/`);
    const politica = Object.fromEntries(pagina.headers.get('content-security-policy').split(';').map((d) => {
      const [nome, ...valores] = d.trim().split(' ');
      return [nome, valores.join(' ')];
    }));
    assert.equal(politica['script-src'], "'self'");
    assert.equal(politica['object-src'], "'none'");
    assert.equal(politica['frame-ancestors'], "'none'");
    assert.equal(pagina.headers.get('x-content-type-options'), 'nosniff');
    assert.doesNotMatch(pagina.headers.get('cache-control') ?? '', /immutable/);
    const arquivo = await fetch(`${base}/assets/app-abc123.js`);
    assert.match(arquivo.headers.get('cache-control'), /max-age=31536000.*immutable/);
    assert.match((await fetch(`${base}/painel.html`)).headers.get('x-robots-tag'), /noindex/);
  });
  test('uma API com erro ou arquivo inexistente não fica em cache longo', async () => {
    assert.equal((await fetch(`${base}/api/saude`)).headers.get('cache-control'), 'no-store');
    assert.doesNotMatch((await fetch(`${base}/assets/velho-000.js`)).headers.get('cache-control') ?? '', /immutable/);
  });
});

describe('API pelo servidor local', () => {
  const enviar = (cabecalhos = {}, corpo = pedido()) => fetch(`${base}/api/solicitacoes`, {
    method: 'POST', headers: { 'content-type': 'application/json', origin: base, ...cabecalhos }, body: JSON.stringify(corpo),
  });
  test('usa os mesmos tratadores: 201, 422, 403, 404 e 405', async () => {
    assert.equal((await enviar()).status, 201);
    assert.equal((await enviar({}, {})).status, 422);
    assert.equal((await enviar({ origin: 'https://mal.exemplo' })).status, 403);
    assert.equal((await fetch(`${base}/api/nada`)).status, 404);
    assert.equal((await fetch(`${base}/api/_lib/redis`)).status, 404);
    assert.equal((await fetch(`${base}/api/solicitacoes`, { method: 'PUT' })).status, 405);
    assert.equal((await fetch(`${base}/api/saude`)).status, 200);
  });
  test('cabeçalho de IP forjado não escapa do limite', async () => {
    let barrado = false;
    for (let i = 0; i < 12; i++) barrado ||= (await enviar({ 'x-real-ip': `9.9.9.${i}`, 'x-forwarded-for': `8.8.8.${i}` })).status === 429;
    assert.ok(barrado);
  });
});

test('vercel.json não deixa brecha para script embutido', async () => {
  const texto = await readFile(new URL('../vercel.json', import.meta.url), 'utf8');
  assert.doesNotMatch(texto, /unsafe-eval|script-src[^;]*unsafe-inline/);
});
