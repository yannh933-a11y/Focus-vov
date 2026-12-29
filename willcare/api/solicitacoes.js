// Pedidos de adesão. POST é público; GET, PATCH e DELETE são da equipe (Authorization: Bearer ADMIN_TOKEN).
import { STATUS, validarSolicitacao } from '../shared/validacao.js';
import { linkWhatsApp, mensagemSolicitacao } from '../shared/whatsapp.js';
import { obterArmazenamento } from './_lib/armazenamento.js';
import {
  ErroHttp, exigirOrigem, identificarVisitante, lerJson, limitar, painelAtivo, registrarFalha, responder, rota, tokenCorreto,
} from './_lib/http.js';
import { gerarCsv, gerarProtocolo, protocoloValido } from './_lib/pedidos.js';

const LIMITE_PEDIDOS = { maximo: 10, segundos: 10 * 60 };
const LIMITE_ACESSO = { maximo: 10, segundos: 15 * 60 };

async function registrar(armazenamento, valor) {
  const criadoEm = new Date().toISOString();
  for (let tentativa = 0; tentativa < 5; tentativa += 1) {
    const protocolo = gerarProtocolo();
    if (await armazenamento.criar({ protocolo, criadoEm, status: 'novo', ...valor })) return { protocolo, criadoEm };
  }
  throw new Error('protocolos repetidos');
}

export const POST = rota(async (request) => {
  exigirOrigem(request);
  const { ok, erros, valor } = validarSolicitacao(await lerJson(request));
  if (!ok) return responder(422, { erros });

  const armazenamento = obterArmazenamento();
  try {
    if (!armazenamento) throw Object.assign(new Error(), { code: 'BANCO_NAO_CONFIGURADO' });
    await limitar(armazenamento, `pedido:${identificarVisitante(request)}`, LIMITE_PEDIDOS);
    const { protocolo, criadoEm } = await registrar(armazenamento, valor);
    return responder(201, { protocolo, criadoEm, whatsappUrl: linkWhatsApp(mensagemSolicitacao(valor, protocolo)) });
  } catch (erro) {
    if (erro instanceof ErroHttp) throw erro;
    registrarFalha('pedido não registrado', erro);
    return responder(503, { codigo: 'armazenamento_indisponivel', whatsappUrl: linkWhatsApp(mensagemSolicitacao(valor)) });
  }
});

// Confere o acesso e entrega o armazenamento à rota. Falha do banco vira 503.
const rotaDaEquipe = (tratar) => rota(async (request) => {
  if (!painelAtivo()) throw new ErroHttp(503, 'painel_desativado');
  const armazenamento = obterArmazenamento();
  if (!armazenamento) throw new ErroHttp(503, 'armazenamento_indisponivel');
  try {
    // Conta antes de conferir: nem uma rajada simultânea passa do limite. Quem acerta zera a conta.
    const chave = `acesso:${identificarVisitante(request)}`;
    await limitar(armazenamento, chave, LIMITE_ACESSO);
    if (!tokenCorreto(request)) throw new ErroHttp(401, 'nao_autorizado', { 'www-authenticate': 'Bearer' });
    await armazenamento.zerar(chave);
    return await tratar(request, armazenamento);
  } catch (erro) {
    if (erro instanceof ErroHttp) throw erro;
    registrarFalha('rota da equipe', erro);
    throw new ErroHttp(503, 'armazenamento_indisponivel');
  }
});

export const GET = rotaDaEquipe(async (request, armazenamento) => {
  const itens = (await armazenamento.listar()).sort((a, b) => (a.criadoEm < b.criadoEm ? 1 : -1));
  if (new URL(request.url).searchParams.get('formato') !== 'csv') return responder(200, { itens });
  return new Response(gerarCsv(itens), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="pedidos-willcare-${new Date().toISOString().slice(0, 10)}.csv"`,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
});

export const PATCH = rotaDaEquipe(async (request, armazenamento) => {
  const { protocolo, status } = (await lerJson(request)) ?? {};
  const erros = {};
  if (!protocoloValido(protocolo)) erros.protocolo = 'Protocolo inválido.';
  if (!STATUS.some((s) => s.id === status)) erros.status = 'Status inválido.';
  if (Object.keys(erros).length) return responder(422, { erros });
  const item = await armazenamento.atualizar(protocolo, { status, atualizadoEm: new Date().toISOString() });
  if (!item) throw new ErroHttp(404, 'nao_encontrado');
  return responder(200, { item });
});

export const DELETE = rotaDaEquipe(async (request, armazenamento) => {
  const protocolo = new URL(request.url).searchParams.get('protocolo');
  if (!protocoloValido(protocolo)) return responder(422, { erros: { protocolo: 'Protocolo inválido.' } });
  if (!(await armazenamento.excluir(protocolo))) throw new ErroHttp(404, 'nao_encontrado');
  return responder(200, { excluido: protocolo });
});
