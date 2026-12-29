// Liga os tratadores de api/ (Request/Response) ao servidor HTTP do Node e ao servidor de desenvolvimento do Vite.
import { existsSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import * as saude from '../api/saude.js';
import * as solicitacoes from '../api/solicitacoes.js';

const ROTAS = { '/api/solicitacoes': solicitacoes, '/api/saude': saude };
const METODOS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

export function carregarEnv() {
  const arquivo = fileURLToPath(new URL('../.env', import.meta.url));
  if (existsSync(arquivo)) process.loadEnvFile(arquivo); // o que já está no ambiente tem prioridade
}

// Atrás de um proxy (CONFIAR_PROXY=1), o último endereço da lista é o que o proxy viu.
function ipDe(req) {
  const repassados = process.env.CONFIAR_PROXY === '1' ? String(req.headers['x-forwarded-for'] ?? '') : '';
  return repassados.split(',').at(-1).trim() || req.socket.remoteAddress || 'desconhecido';
}

export async function atenderApi(req, res) {
  const responder = (status, codigo, cabecalhos = {}) => {
    if (!req.complete) res.setHeader('connection', 'close');
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', ...cabecalhos });
    res.end(JSON.stringify({ codigo }));
  };
  const rota = ROTAS[req.url.split('?')[0]];
  if (!rota) return responder(404, 'nao_encontrado');
  const tratar = METODOS.includes(req.method) ? rota[req.method] : undefined;
  if (!tratar) return responder(405, 'metodo_nao_permitido', { allow: METODOS.filter((m) => rota[m]).join(', ') });

  let request;
  try {
    const headers = new Headers();
    for (const [nome, valor] of Object.entries(req.headers)) headers.set(nome, [valor].flat().join(', '));
    headers.set('x-real-ip', ipDe(req)); // substitui o que o visitante tiver enviado
    request = new Request(`http://${req.headers.host}${req.url}`, {
      method: req.method, headers, ...(req.method === 'GET' ? {} : { body: Readable.toWeb(req), duplex: 'half' }),
    });
  } catch {
    return responder(400, 'requisicao_invalida');
  }

  const resposta = await tratar(request);
  if (!req.complete) res.setHeader('connection', 'close');
  res.writeHead(resposta.status, Object.fromEntries(resposta.headers));
  await pipeline(Readable.fromWeb(resposta.body), res).catch(() => res.destroy()); // visitante desconectou
}

const ehApi = (url) => /^\/api(\/|\?|$)/.test(url);

// Plugin para o vite.config.js: `npm run dev` e `vite preview` passam a ter a API junto.
export function apiLocal() {
  const instalar = (servidor) => {
    carregarEnv();
    servidor.middlewares.use((req, res, next) => (ehApi(req.url) ? atenderApi(req, res).catch(next) : next()));
  };
  return { name: 'willcare-api-local', configureServer: instalar, configurePreviewServer: instalar };
}

export { ehApi };
