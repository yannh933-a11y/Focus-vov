// Servidor sem dependências: entrega dist/ e a API com os mesmos tratadores da Vercel.
// Uso: npm run build && npm start   (PORT e HOST escolhem o endereço)
import { createReadStream, readFileSync } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createGzip } from 'node:zlib';
import { atenderApi, carregarEnv, ehApi } from './adaptador.mjs';

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm',
};
const COMPRIMIR = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.xml', '.webmanifest', '.glb', '.wasm']);

// As regras de cabeçalho vêm do vercel.json, para o teste local valer para a produção.
const REGRAS = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
  .headers.map(({ source, headers }) => ({ padrao: new RegExp(`^${source}$`), headers }));

function aplicarRegras(caminho, res) {
  for (const { padrao, headers } of REGRAS) {
    if (padrao.test(caminho)) for (const { key, value } of headers) res.setHeader(key, value);
  }
}

// Devolve o caminho real de um arquivo dentro da pasta, ou null. Links e "../" que saem dela não passam.
async function localizar(pasta, caminho) {
  let relativo;
  try { relativo = decodeURIComponent(caminho); } catch { return null; }
  if (/[\0\\]/.test(relativo) || relativo.split('/').some((parte) => parte.startsWith('.'))) return null;
  try {
    const raiz = await realpath(pasta);
    const arquivo = await realpath(resolve(raiz, `.${relativo === '/' ? '/index.html' : relativo}`));
    if (!arquivo.startsWith(raiz + sep)) return null;
    const info = await stat(arquivo);
    return info.isFile() ? { arquivo, tamanho: info.size } : null;
  } catch {
    return null;
  }
}

async function atenderArquivo(pasta, caminho, req, res) {
  const texto = (status, mensagem, cabecalhos = {}) => {
    res.removeHeader('cache-control');
    res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', ...cabecalhos });
    res.end(req.method === 'HEAD' ? undefined : mensagem);
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') return texto(405, 'Método não permitido.', { allow: 'GET, HEAD', connection: 'close' });
  let achado = await localizar(pasta, caminho);
  const status = achado ? 200 : 404;
  if (!achado) {
    achado = await localizar(pasta, '/404.html'); // como na Vercel: a página de erro do site, com status 404
    if (!achado) return texto(404, 'Página não encontrada.');
    res.removeHeader('cache-control');
  }

  const extensao = extname(achado.arquivo).toLowerCase();
  const comprimir = COMPRIMIR.has(extensao) && achado.tamanho > 1024 && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
  res.setHeader('content-type', TIPOS[extensao] ?? 'application/octet-stream');
  if (!res.hasHeader('cache-control')) res.setHeader('cache-control', 'no-cache');
  if (COMPRIMIR.has(extensao)) res.setHeader('vary', 'accept-encoding');
  if (comprimir) res.setHeader('content-encoding', 'gzip');
  else res.setHeader('content-length', achado.tamanho);
  res.writeHead(status);
  if (req.method === 'HEAD') return res.end();
  const etapas = [createReadStream(achado.arquivo), ...(comprimir ? [createGzip()] : []), res];
  return pipeline(etapas).catch(() => res.destroy()); // visitante desconectou
}

export function criarServidor({ pasta = fileURLToPath(new URL('../dist', import.meta.url)) } = {}) {
  const servidor = createServer(async (req, res) => {
    try {
      const caminho = req.url.split('?')[0];
      aplicarRegras(caminho, res);
      await (ehApi(req.url) ? atenderApi(req, res) : atenderArquivo(pasta, caminho, req, res));
    } catch (erro) {
      console.error(`[willcare] erro no servidor: ${erro.name} ${erro.code ?? ''}`);
      if (res.headersSent) res.destroy();
      else res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }).end('Erro interno.');
    }
  });
  servidor.headersTimeout = 10_000;
  servidor.requestTimeout = 30_000;
  return servidor;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  carregarEnv();
  const porta = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
  criarServidor().listen(porta, host, () => console.log(`WillCare em http://${host}:${porta}`));
}
