// Links e textos do WhatsApp, usados pelo site, pelo painel e pelo back-end.
import { BENEFICIOS, EMPRESA, PERFIS } from './catalogo.js';
import { formatarWhatsApp } from './validacao.js';

const nomeDe = (lista, id) => lista.find((item) => item.id === id)?.nome ?? id;

export function linkWhatsApp(texto = '', numero = EMPRESA.whatsapp) {
  const endereco = `https://wa.me/${String(numero).replace(/\D/g, '')}`;
  const limpo = String(texto).replace(/\p{Cs}/gu, ''); // meio emoji faria encodeURIComponent falhar
  return limpo ? `${endereco}?text=${encodeURIComponent(limpo)}` : endereco;
}

export function mensagemSolicitacao(valor, protocolo) {
  const linhas = [
    ['Protocolo', protocolo],
    ['Para quem', nomeDe(PERFIS, valor.perfil)],
    ['Empresa', valor.empresa],
    ['Benefícios', valor.beneficios.map((id) => nomeDe(BENEFICIOS, id)).join(', ')],
    ['Pessoas', valor.vidas.toLocaleString('pt-BR')],
    ['Nome', valor.nome],
    ['WhatsApp', formatarWhatsApp(valor.whatsapp)],
    ['E-mail', valor.email],
    ['Cidade', `${valor.cidade}/${valor.uf}`],
    ['Observação', valor.mensagem],
  ].filter(([, conteudo]) => conteudo).map(([rotulo, conteudo]) => `${rotulo}: ${conteudo}`);

  return [
    `Olá, ${EMPRESA.nome}! Quero contratar.`,
    linhas.join('\n'),
    protocolo
      ? 'Aguardo o termo de adesão para ler e assinar.'
      : 'Meu pedido ainda não foi registrado no site. Podem registrar e me enviar o termo de adesão?',
  ].join('\n\n');
}
