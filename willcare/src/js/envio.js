// Conversa com a API e traduz cada resposta em uma situação que a tela sabe explicar.
// Só um 201 com protocolo conta como registrado; página de erro em HTML ou resposta estranha, não.
const ROTA = '/api/solicitacoes';
const TEMPO_LIMITE = 20_000;

export async function enviarPedido(dados) {
  let resposta;
  let corpo;
  try {
    resposta = await fetch(ROTA, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(dados),
      signal: AbortSignal.timeout(TEMPO_LIMITE),
    });
  } catch {
    return { tipo: navigator.onLine === false ? 'semConexao' : 'semResposta' };
  }
  try {
    corpo = await resposta.json();
  } catch {
    corpo = null;
  }

  if (resposta.status === 201) {
    return corpo?.protocolo && corpo.whatsappUrl?.startsWith('https://wa.me/')
      ? { tipo: 'registrado', protocolo: corpo.protocolo, whatsappUrl: corpo.whatsappUrl }
      : { tipo: 'semResposta' };
  }
  if (resposta.status === 422 && corpo?.erros) return { tipo: 'invalido', erros: corpo.erros };
  if (resposta.status === 429) return { tipo: 'limite' };
  return { tipo: 'semRegistro' };
}
