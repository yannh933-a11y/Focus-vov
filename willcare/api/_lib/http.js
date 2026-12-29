// Peças de segurança e resposta usadas pelas rotas.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const LIMITE_CORPO = 16 * 1024;
const TOKEN_MINIMO = 16;

export class ErroHttp extends Error {
  constructor(status, codigo, cabecalhos) {
    super(codigo);
    Object.assign(this, { status, codigo, cabecalhos });
  }
}

export const responder = (status, corpo, cabecalhos = {}) =>
  Response.json(corpo, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cabecalhos } });

// Registra a falha sem a mensagem do erro, que poderia conter dados do cliente.
export function registrarFalha(onde, erro) {
  const pilha = String(erro?.stack ?? '').split('\n').filter((l) => /^\s+at /.test(l)).slice(0, 3).join('');
  console.error(`[willcare] ${onde}: ${erro?.name ?? 'Erro'}${erro?.code ? ` ${erro.code}` : ''}${pilha}`);
}

// Transforma ErroHttp em resposta e qualquer outra falha em 500 sem detalhes.
export const rota = (tratar) => async (request) => {
  try {
    return await tratar(request);
  } catch (erro) {
    if (erro instanceof ErroHttp) return responder(erro.status, { codigo: erro.codigo }, erro.cabecalhos);
    registrarFalha('erro interno', erro);
    return responder(500, { codigo: 'erro_interno' });
  }
};

export async function lerJson(request) {
  const tipo = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (tipo !== 'application/json') throw new ErroHttp(415, 'tipo_nao_suportado');
  if (Number(request.headers.get('content-length')) > LIMITE_CORPO) throw new ErroHttp(413, 'corpo_grande_demais');

  const partes = [];
  let total = 0;
  for await (const parte of request.body ?? []) {
    total += parte.byteLength;
    if (total > LIMITE_CORPO) throw new ErroHttp(413, 'corpo_grande_demais');
    partes.push(parte);
  }
  try {
    return JSON.parse(Buffer.concat(partes).toString('utf8'));
  } catch {
    throw new ErroHttp(400, 'json_invalido');
  }
}

// Só o próprio site (ou os endereços de SITE_ORIGENS) pode enviar o formulário pelo navegador.
export function exigirOrigem(request) {
  const origem = request.headers.get('origin');
  if (origem === null) {
    if (request.headers.get('sec-fetch-site') === 'cross-site') throw new ErroHttp(403, 'origem_invalida');
    return;
  }
  const liberadas = (process.env.SITE_ORIGENS ?? '').split(',').map((o) => o.trim().replace(/\/+$/, ''));
  if (liberadas.includes(origem) && origem) return;
  // Compara só o endereço: atrás de um proxy, o protocolo interno pode ser http.
  if (!URL.canParse(origem) || new URL(origem).host !== new URL(request.url).host) throw new ErroHttp(403, 'origem_invalida');
}

const segredoDoProcesso = randomBytes(32);

// x-real-ip é preenchido pela Vercel e pelo servidor local; o visitante não consegue forjar.
export function identificarVisitante(request) {
  const ip = (request.headers.get('x-real-ip') ?? 'desconhecido').trim().toLowerCase();
  const segredo = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || segredoDoProcesso;
  return createHmac('sha256', segredo).update(redeDe(ip)).digest('hex').slice(0, 32);
}

// Em IPv6 cada casa recebe uma faixa /64 inteira, então o limite vale para a faixa.
function redeDe(ip) {
  const mapeado = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip);
  if (mapeado) return mapeado[1];
  if (!ip.includes(':')) return ip;
  const [inicio, fim = ''] = ip.split('%')[0].split('::');
  const grupos = inicio ? inicio.split(':') : [];
  const finais = fim ? fim.split(':') : [];
  while (ip.includes('::') && grupos.length + finais.length < 8) grupos.push('0');
  return [...grupos, ...finais].slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
}

export const muitasTentativas = ({ segundos }) => new ErroHttp(429, 'muitas_tentativas', { 'retry-after': String(segundos) });

export async function limitar(armazenamento, chave, { maximo, segundos }) {
  if ((await armazenamento.contar(chave, segundos)) > maximo) {
    throw muitasTentativas({ segundos });
  }
}

export const painelAtivo = () => (process.env.ADMIN_TOKEN ?? '').trim().length >= TOKEN_MINIMO;

const resumo = (texto) => createHash('sha256').update(texto).digest();

export function tokenCorreto(request) {
  const enviado = /^Bearer (.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
  return painelAtivo() && timingSafeEqual(resumo(enviado.trim()), resumo(process.env.ADMIN_TOKEN.trim()));
}
