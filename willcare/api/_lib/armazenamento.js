// Escolhe onde os pedidos ficam guardados. A pasta _lib não vira rota na Vercel (nome começa com "_").
//
// Todo armazenamento tem os mesmos métodos:
//   criar(item)                          true se gravou, false se o protocolo já existe
//   obter(protocolo)                     pedido ou null
//   corrigir(protocolo, item)            troca os dados só se o pedido existe e está "novo"; diz se trocou
//   listar()                             todos os pedidos, sem ordem definida
//   atualizar(protocolo, situacao)       pedido atualizado ou null
//   excluir(protocolo)                   true se existia
//   contar(chave, segundos)              soma 1 e devolve o total dentro da janela
//   zerar(chave)
//   reservar(chave, membro, segundos, maximo)  false se já há `maximo` membros na janela; repetir o membro não gasta
//   verificar()                          falha se o banco não responde
import { criarArmazenamentoArquivo } from './arquivo.js';
import { criarArmazenamentoRedis } from './redis.js';

let atual = { chave: null, armazenamento: null };

function configuracao(env) {
  for (const [url, token] of [
    [env.KV_REST_API_URL, env.KV_REST_API_TOKEN],
    [env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN],
  ]) {
    if (url && token) return { tipo: 'redis', url, token, tempoLimite: Number(env.REDIS_TEMPO_LIMITE_MS) || 3000 };
  }
  // Na Vercel o disco some a cada execução: gravar ali seria fingir que salvou.
  if (env.VERCEL) return null;
  if (env.ARMAZENAMENTO === 'arquivo' || env.NODE_ENV !== 'production') {
    return { tipo: 'arquivo', pasta: env.DADOS_DIR || '.dados' };
  }
  return null;
}

// Devolve null quando não há onde guardar com segurança.
export function obterArmazenamento(env = process.env) {
  const config = configuracao(env);
  if (!config) return null;
  const chave = JSON.stringify(config);
  if (atual.chave !== chave) {
    atual = { chave, armazenamento: config.tipo === 'redis' ? criarArmazenamentoRedis(config) : criarArmazenamentoArquivo(config) };
  }
  return atual.armazenamento;
}
