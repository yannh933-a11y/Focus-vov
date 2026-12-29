// Painel da equipe. Todo dado de visitante entra na página por textContent, nunca como HTML.
import { BENEFICIOS, EMPRESA, PERFIS } from '../../shared/catalogo.js';
import { STATUS, formatarWhatsApp } from '../../shared/validacao.js';
import { linkWhatsApp } from '../../shared/whatsapp.js';

const ROTA = '/api/solicitacoes';
const CHAVE_SESSAO = 'willcare-painel';
const ERROS = {
  nao_autorizado: 'Chave de acesso incorreta. Confira e tente de novo.',
  muitas_tentativas: 'Muitas tentativas. Espere 15 minutos e tente de novo.',
  painel_desativado: 'O painel está desligado: falta definir ADMIN_TOKEN na hospedagem.',
  armazenamento_indisponivel: 'O banco de dados não respondeu. Confira a configuração na hospedagem ou tente em instantes.',
  nao_encontrado: 'Este pedido não existe mais. Toque em Atualizar.',
};
const ERRO_GERAL = 'Não foi possível falar com o servidor. Confira a internet e tente de novo.';

const $ = (id) => document.getElementById(id);
const nomeDe = (lista, id) => lista.find((i) => i.id === id)?.nome ?? id;
const semAcento = (texto) => texto.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
const dataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });

let chave = sessionStorage.getItem(CHAVE_SESSAO) ?? '';
let itens = [];

class ErroPainel extends Error {
  constructor(codigo) {
    super(ERROS[codigo] ?? ERRO_GERAL);
    this.codigo = codigo;
  }
}

async function chamar(metodo, { busca = '', corpo } = {}) {
  let resposta;
  try {
    resposta = await fetch(ROTA + busca, {
      method: metodo,
      headers: { authorization: `Bearer ${chave}`, ...(corpo && { 'content-type': 'application/json' }) },
      body: corpo && JSON.stringify(corpo),
      cache: 'no-store',
    });
  } catch {
    throw new ErroPainel();
  }
  if (resposta.ok) return resposta;
  const { codigo } = await resposta.json().catch(() => ({}));
  throw new ErroPainel(codigo);
}

function avisar(texto, erro = false) {
  $('aviso').textContent = texto;
  $('aviso').classList.toggle('painel-aviso--erro', erro);
}

function tratarErro(erro) {
  if (erro.codigo === 'nao_autorizado') sair(ERROS.nao_autorizado);
  else avisar(erro instanceof ErroPainel ? erro.message : ERRO_GERAL, true);
}

// Desliga o botão enquanto a ação acontece, para um toque duplo não repetir o pedido.
async function ocupar(controle, acao) {
  controle.disabled = true;
  try { await acao(); } catch (erro) { tratarErro(erro); } finally { controle.disabled = false; }
}

function mostrar(dentro) {
  $('entrada').hidden = dentro;
  $('pedidos').hidden = !dentro;
  $('sair').hidden = !dentro;
}

function sair(motivo = '') {
  chave = '';
  itens = [];
  sessionStorage.removeItem(CHAVE_SESSAO);
  $('lista').replaceChildren();
  $('busca').value = '';
  mostrar(false);
  $('erro-entrada').textContent = motivo;
  $('chave').focus();
}

async function carregar() {
  const { itens: recebidos } = await (await chamar('GET')).json();
  itens = recebidos;
  desenharFiltro();
  desenharLista();
}

function desenharFiltro() {
  const escolhido = $('filtro-status').value;
  const total = (id) => itens.filter((i) => i.status === id).length;
  $('filtro-status').replaceChildren(
    new Option(`Todos (${itens.length})`, ''),
    ...STATUS.map(({ id, nome }) => new Option(`${nome} (${total(id)})`, id)),
  );
  $('filtro-status').value = escolhido;
}

function desenharLista() {
  const status = $('filtro-status').value;
  const busca = semAcento($('busca').value.trim());
  const visiveis = itens.filter((i) => (!status || i.status === status)
    && semAcento([i.nome, i.empresa, i.cidade, i.protocolo].join(' ')).includes(busca));
  $('lista').replaceChildren(...visiveis.map(desenharPedido));
  if (!itens.length) avisar('Nenhum pedido ainda. Quando alguém contratar pelo site, o pedido aparece aqui.');
  else if (!visiveis.length) avisar('Nenhum pedido com esse filtro. Mude o filtro ou a busca.');
  else avisar(visiveis.length === 1 ? '1 pedido na lista.' : `${visiveis.length} pedidos na lista.`);
}

function desenharPedido(item) {
  const elemento = $('modelo-pedido').content.firstElementChild.cloneNode(true);
  const pessoas = item.vidas === 1 ? '1 pessoa' : `${item.vidas.toLocaleString('pt-BR')} pessoas`;
  const campos = {
    nome: item.nome,
    empresa: item.empresa,
    protocolo: item.protocolo,
    data: dataHora.format(new Date(item.criadoEm)),
    beneficios: item.beneficios.map((id) => nomeDe(BENEFICIOS, id)).join(', '),
    perfil: `${nomeDe(PERFIS, item.perfil)} (${pessoas})`,
    cidade: `${item.cidade}/${item.uf}`,
    whatsapp: formatarWhatsApp(item.whatsapp),
    email: item.email,
    mensagem: item.mensagem,
  };
  for (const [campo, texto] of Object.entries(campos)) {
    const alvo = elemento.querySelector(`[data-campo="${campo}"]`);
    if (texto) alvo.textContent = texto;
    else (alvo.closest('dl > div') ?? alvo).remove();
  }
  elemento.querySelector('time').dateTime = item.criadoEm;
  elemento.dataset.status = item.status;

  const selecao = elemento.querySelector('[data-acao="status"]');
  selecao.replaceChildren(...STATUS.map(({ id, nome }) => new Option(nome, id)));
  selecao.value = item.status;
  selecao.setAttribute('aria-label', `Status do pedido de ${item.nome}`);
  selecao.addEventListener('change', () => mudarStatus(item, selecao, elemento));

  const conversa = elemento.querySelector('[data-acao="conversar"]');
  conversa.href = linkWhatsApp(
    `Olá, ${item.nome}! Aqui é da ${EMPRESA.nome}. Recebemos seu pedido ${item.protocolo}.`,
    item.whatsapp,
  );
  conversa.setAttribute('aria-label', `Abrir WhatsApp de ${item.nome}`);

  const excluir = elemento.querySelector('[data-acao="excluir"]');
  excluir.setAttribute('aria-label', `Excluir pedido de ${item.nome}`);
  excluir.addEventListener('click', () => pedirExclusao(item, excluir));
  return elemento;
}

function mudarStatus(item, selecao, elemento) {
  const novo = selecao.value;
  return ocupar(selecao, async () => {
    try {
      const { item: salvo } = await (await chamar('PATCH', { corpo: { protocolo: item.protocolo, status: novo } })).json();
      Object.assign(item, salvo);
    } catch (erro) {
      selecao.value = item.status;
      throw erro;
    }
    // O pedido continua à vista até o próximo filtro, para dar chance de corrigir um toque errado.
    elemento.dataset.status = item.status;
    desenharFiltro();
    avisar(`${item.nome}: status mudado para ${nomeDe(STATUS, item.status)}.`);
  });
}

async function pedirExclusao(item, botao) {
  const dialogo = $('confirmar');
  $('texto-confirmar').textContent = `Os dados de ${item.nome} (${item.protocolo}) serão apagados de vez. Não dá para desfazer.`;
  dialogo.returnValue = '';
  dialogo.showModal();
  await new Promise((ok) => dialogo.addEventListener('close', ok, { once: true }));
  if (dialogo.returnValue !== 'excluir') return;
  await ocupar(botao, async () => {
    await chamar('DELETE', { busca: `?protocolo=${encodeURIComponent(item.protocolo)}` });
    itens = itens.filter((i) => i !== item);
    desenharFiltro();
    desenharLista();
    avisar(`Pedido ${item.protocolo} excluído.`);
    $('titulo-pedidos').focus();
  });
}

async function baixarPlanilha() {
  const resposta = await chamar('GET', { busca: '?formato=csv' });
  const endereco = URL.createObjectURL(await resposta.blob());
  const nome = /filename="([\w.-]+)"/.exec(resposta.headers.get('content-disposition') ?? '')?.[1];
  const link = Object.assign(document.createElement('a'), { href: endereco, download: nome ?? 'pedidos-willcare.csv' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(endereco), 10_000);
  avisar('Planilha baixada com todos os pedidos. Ela contém dados pessoais: guarde em lugar seguro.');
}

async function entrar() {
  await carregar();
  sessionStorage.setItem(CHAVE_SESSAO, chave);
  $('chave').value = '';
  $('erro-entrada').textContent = '';
  mostrar(true);
}

$('entrada').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  chave = $('chave').value.trim();
  if (!chave) {
    $('erro-entrada').textContent = 'Escreva a chave de acesso.';
    $('chave').focus();
    return;
  }
  const botao = evento.submitter ?? $('entrada').querySelector('button');
  botao.disabled = true;
  try {
    await entrar();
    $('titulo-pedidos').focus();
  } catch (erro) {
    sair(erro instanceof ErroPainel ? erro.message : ERRO_GERAL);
  } finally {
    botao.disabled = false;
  }
});
$('sair').addEventListener('click', () => sair());
$('atualizar').addEventListener('click', (e) => ocupar(e.currentTarget, carregar));
$('planilha').addEventListener('click', (e) => ocupar(e.currentTarget, baixarPlanilha));
$('filtro-status').addEventListener('change', desenharLista);
$('busca').addEventListener('input', desenharLista);

if (chave) entrar().catch((erro) => sair(erro instanceof ErroPainel ? erro.message : ERRO_GERAL));
