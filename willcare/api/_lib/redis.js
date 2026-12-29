// Armazenamento em Redis por REST (Upstash ou Vercel KV), só com fetch.
const falha = (motivo) => Object.assign(new Error('Redis indisponível'), { code: `REDIS_${motivo}` });

const PEDIDOS = 'willcare:pedidos'; // hash protocolo -> pedido em JSON
const SITUACOES = 'willcare:situacoes'; // hash protocolo -> { status, atualizadoEm } em JSON

// Troca os dados de um pedido só se ele ainda existe e continua "novo", sem brecha entre conferir e gravar:
// uma correção atrasada nunca recria um pedido excluído nem altera um que a equipe já assumiu.
const CORRIGIR = `
local situacao = redis.call('HGET', KEYS[2], ARGV[1])
if redis.call('HEXISTS', KEYS[1], ARGV[1]) == 0 then return 0 end
if situacao and not string.find(situacao, '"status":"novo"', 1, true) then return 0 end
redis.call('HSET', KEYS[1], ARGV[1], ARGV[2])
return 1`;

export function criarArmazenamentoRedis({ url, token, tempoLimite }) {
  const base = url.replace(/\/+$/, '');

  async function chamar(rota, corpo) {
    let resposta;
    let dados;
    try {
      resposta = await fetch(`${base}${rota}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(corpo),
        signal: AbortSignal.timeout(tempoLimite),
      });
      dados = await resposta.json();
    } catch (erro) {
      throw falha(erro.name);
    }
    // O texto do erro do Redis pode repetir o comando, com dados pessoais. Por isso ele não segue adiante.
    const partes = Array.isArray(dados) ? dados : [dados];
    if (!resposta.ok || partes.some((p) => !p || p.error || !('result' in p))) {
      throw falha(`HTTP_${resposta.status}`);
    }
    return Array.isArray(dados) ? dados.map((p) => p.result) : dados.result;
  }

  const comando = (...partes) => chamar('', partes);
  const transacao = (...comandos) => chamar('/multi-exec', comandos);

  return {
    criar: async (item) => (await comando('HSETNX', PEDIDOS, item.protocolo, JSON.stringify(item))) === 1,

    async obter(protocolo) {
      const pedido = await comando('HGET', PEDIDOS, protocolo);
      return pedido && JSON.parse(pedido);
    },

    corrigir: async (protocolo, item) => (await comando('EVAL', CORRIGIR, 2, PEDIDOS, SITUACOES, protocolo, JSON.stringify(item))) === 1,

    async listar() {
      // Em páginas, para não passar do tamanho máximo de resposta do serviço.
      const pedidos = new Map();
      let cursor = '0';
      do {
        const [proximo, pares] = await comando('HSCAN', PEDIDOS, cursor, 'COUNT', 300);
        for (let i = 0; i < pares.length; i += 2) pedidos.set(pares[i], JSON.parse(pares[i + 1]));
        cursor = String(proximo);
      } while (cursor !== '0');

      const situacoes = (await comando('HGETALL', SITUACOES)) ?? [];
      for (let i = 0; i < situacoes.length; i += 2) {
        if (pedidos.has(situacoes[i])) Object.assign(pedidos.get(situacoes[i]), JSON.parse(situacoes[i + 1]));
      }
      return [...pedidos.values()];
    },

    // A situação fica em outro hash: uma mudança atrasada nunca recria um pedido excluído.
    async atualizar(protocolo, situacao) {
      const pedido = await comando('HGET', PEDIDOS, protocolo);
      if (!pedido) return null;
      await comando('HSET', SITUACOES, protocolo, JSON.stringify(situacao));
      return { ...JSON.parse(pedido), ...situacao };
    },

    async excluir(protocolo) {
      const [apagados] = await transacao(['HDEL', PEDIDOS, protocolo], ['HDEL', SITUACOES, protocolo]);
      return apagados === 1;
    },

    async contar(chave, segundos) {
      const c = `willcare:limite:${chave}`;
      const [, total] = await transacao(['SET', c, 0, 'EX', segundos, 'NX'], ['INCR', c]);
      return total;
    },

    async zerar(chave) { await comando('DEL', `willcare:limite:${chave}`); },

    async reservar(chave, membro, segundos, maximo) {
      const c = `willcare:limite:${chave}`;
      const [novo, , total] = await transacao(['SADD', c, membro], ['EXPIRE', c, segundos, 'NX'], ['SCARD', c]);
      if (total <= maximo) return true;
      if (novo) await comando('SREM', c, membro); // recusado não ocupa lugar, e o conjunto não cresce sem fim
      return false;
    },

    async verificar() { await comando('PING'); },
  };
}
