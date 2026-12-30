// Conversa com a API e traduz cada resposta em uma situação que a tela sabe explicar.
// Só conta como registrado o que veio com protocolo, e como não registrado o que a API negou com um código.
// Qualquer outra coisa (queda, demora, página de erro em HTML) fica sem confirmação.
import { linkWhatsApp, mensagemSolicitacao } from '../../shared/whatsapp.js';

const ROTA = '/api/solicitacoes';
const TEMPO_LIMITE = 20_000;

// UUID v4. crypto.randomUUID só existe em endereço seguro (https ou localhost).
export function novoEnvio() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hexa = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return hexa.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

// Site de exemplo (ver construcao/exemplo.js): nada sai daqui e a mensagem do WhatsApp chega marcada como teste.
function simularEnvio(dados) {
  const protocolo = 'EXEMPLO';
  return { tipo: 'registrado', protocolo, whatsappUrl: linkWhatsApp(`[TESTE do site, desconsiderar] ${mensagemSolicitacao(dados, protocolo)}`) };
}

export async function enviarPedido(dados) {
  if (import.meta.env?.MODE === 'exemplo') return simularEnvio(dados);
  const semRede = navigator.onLine === false; // antes de enviar: se já não havia internet, nada saiu daqui
  let resposta;
  let corpo;
  try {
    resposta = await fetch(ROTA, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(dados),
      signal: AbortSignal.timeout(TEMPO_LIMITE),
    });
    corpo = await resposta.json().catch(() => null);
  } catch {
    return { tipo: semRede ? 'semConexao' : 'semResposta' };
  }

  // 200 é a repetição de um envio que já tinha sido gravado.
  if (resposta.ok && corpo?.protocolo && corpo.whatsappUrl?.startsWith('https://wa.me/')) {
    return { tipo: 'registrado', protocolo: corpo.protocolo, whatsappUrl: corpo.whatsappUrl };
  }
  if (resposta.status === 422 && corpo?.erros) return { tipo: 'invalido', erros: corpo.erros };
  if (resposta.status === 429) return { tipo: 'limite' };
  if (!resposta.ok && resposta.status !== 500 && corpo?.codigo) return { tipo: 'semRegistro' };
  return { tipo: 'semResposta' };
}
