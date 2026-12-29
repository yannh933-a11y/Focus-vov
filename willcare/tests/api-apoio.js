// Apoio dos testes da API: pedidos prontos e um Redis REST falso, no mesmo protocolo da Upstash.
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const TOKEN = 'token-de-teste-com-tamanho-seguro';
export const ORIGEM = 'https://willcare.exemplo';

const VARIAVEIS = [
  'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN',
  'VERCEL', 'NODE_ENV', 'ARMAZENAMENTO', 'DADOS_DIR', 'ADMIN_TOKEN', 'SITE_ORIGENS', 'REDIS_TEMPO_LIMITE_MS',
];
export function definirAmbiente(valores = {}) {
  for (const nome of VARIAVEIS) delete process.env[nome];
  Object.assign(process.env, valores);
}

export const pastaTemporaria = async () => {
  const pasta = await mkdtemp(join(tmpdir(), 'willcare-'));
  return { pasta, apagar: () => rm(pasta, { recursive: true, force: true }) };
};

export const pedido = (mudancas = {}) => ({
  perfil: 'familia', beneficios: ['telemedicina'], nome: 'Maria da Silva', whatsapp: '(31) 97126-4856',
  email: 'maria@exemplo.com', cidade: 'Belo Horizonte', uf: 'MG', vidas: 3, mensagem: '', consentimento: true, site: '',
  ...mudancas,
});

let ultimoIp = 0;
export const ipNovo = () => `203.0.${Math.floor(++ultimoIp / 250)}.${(ultimoIp % 250) + 1}`;

export function requisicao(metodo, { corpo, busca = '', ip = ipNovo(), token, cabecalhos = {}, texto } = {}) {
  const headers = { 'x-real-ip': ip, ...cabecalhos };
  if (token) headers.authorization = `Bearer ${token}`;
  if (corpo !== undefined || texto !== undefined) headers['content-type'] ??= 'application/json';
  if (metodo === 'POST' && !('origin' in headers)) headers.origin = ORIGEM;
  for (const nome of Object.keys(headers)) if (headers[nome] === null) delete headers[nome];
  return new Request(`${ORIGEM}/api/solicitacoes${busca}`, {
    method: metodo, headers, body: texto ?? (corpo === undefined ? undefined : JSON.stringify(corpo)),
  });
}

export async function redisFalso() {
  const dados = new Map(); // chave -> Map (hash) ou string
  const expira = new Map();
  const estado = { modo: 'normal', comandos: [], dados, expira };
  const vivo = (chave) => {
    if (expira.has(chave) && expira.get(chave) <= Date.now()) { dados.delete(chave); expira.delete(chave); }
    return dados.get(chave);
  };
  const hash = (chave) => { if (!vivo(chave)) dados.set(chave, new Map()); return dados.get(chave); };
  const comandos = {
    PING: () => 'PONG',
    HSETNX: (c, campo, v) => (hash(c).has(campo) ? 0 : (hash(c).set(campo, v), 1)),
    HSET: (c, campo, v) => { const novo = !hash(c).has(campo); hash(c).set(campo, v); return novo ? 1 : 0; },
    HGET: (c, campo) => hash(c).get(campo) ?? null,
    HDEL: (c, campo) => (hash(c).delete(campo) ? 1 : 0),
    HGETALL: (c) => [...hash(c)].flat(),
    // Devolve no máximo 2 por página, para obrigar o cliente a seguir o cursor.
    HSCAN: (c, cursor) => {
      const tudo = [...hash(c)]; const i = Number(cursor);
      return [i + 2 >= tudo.length ? '0' : String(i + 2), tudo.slice(i, i + 2).flat()];
    },
    SET: (c, v, ...o) => {
      const opcoes = o.map(String);
      if (opcoes.includes('NX') && vivo(c) !== undefined) return null;
      dados.set(c, String(v));
      const ex = opcoes.indexOf('EX');
      if (ex >= 0) expira.set(c, Date.now() + Number(opcoes[ex + 1]) * 1000);
      return 'OK';
    },
    SADD: (c, membro) => {
      if (!vivo(c)) dados.set(c, new Set());
      return dados.get(c).has(membro) ? 0 : (dados.get(c).add(membro), 1);
    },
    SREM: (c, membro) => (vivo(c)?.delete(membro) ? 1 : 0),
    SCARD: (c) => vivo(c)?.size ?? 0,
    EXPIRE: (c, segundos, opcao) => {
      if (!vivo(c) || (opcao === 'NX' && expira.has(c))) return 0;
      expira.set(c, Date.now() + Number(segundos) * 1000);
      return 1;
    },
    // O único script do projeto (corrigir pedido). O script em si é provado contra o Redis real.
    EVAL: (script, n, pedidos, situacoes, protocolo, novo) => {
      const s = hash(situacoes).get(protocolo);
      if (!hash(pedidos).has(protocolo) || (s && JSON.parse(s).status !== 'novo')) return 0;
      hash(pedidos).set(protocolo, novo);
      return 1;
    },
    INCR: (c) => { const n = Number(vivo(c) ?? 0) + 1; dados.set(c, String(n)); return n; },
    DEL: (c) => { expira.delete(c); return dados.delete(c) ? 1 : 0; },
  };
  const executar = ([nome, ...args]) => {
    const f = comandos[String(nome).toUpperCase()];
    if (!f) return { error: `ERR comando desconhecido ${nome}` };
    estado.comandos.push([nome, ...args]);
    if (estado.falharAntes === nome) { estado.falharAntes = null; return { error: 'ERR falha simulada' }; }
    if (estado.falharDepois === nome) { estado.falharDepois = null; f(...args); return { error: 'ERR falha simulada' }; }
    return { result: f(...args) };
  };
  const servidor = createServer(async (req, res) => {
    let texto = '';
    for await (const parte of req) texto += parte;
    if (estado.modo === 'travado') return; // nunca responde
    const responder = (codigo, corpo) => {
      res.writeHead(codigo, { 'content-type': 'application/json' });
      res.end(typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
    };
    if (estado.modo === 'erro') return responder(500, { error: `ERR interno, command was: ${texto}` });
    if (estado.modo === 'html') return responder(200, '<html>manutenção</html>');
    if (req.headers.authorization !== 'Bearer segredo-redis') return responder(401, { error: 'WRONGPASS' });
    const corpo = JSON.parse(texto);
    if (req.url === '/multi-exec') return responder(200, corpo.map(executar));
    const r = executar(corpo);
    return responder(r.error ? 400 : 200, r);
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  estado.url = `http://127.0.0.1:${servidor.address().port}`;
  estado.fechar = () => { servidor.closeAllConnections(); return new Promise((ok) => servidor.close(ok)); };
  return estado;
}
