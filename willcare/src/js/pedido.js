// Pedido em etapas. O próprio formulário guarda as respostas: nada vai para o armazenamento do navegador.
import { BENEFICIOS, PERFIS } from '../../shared/catalogo.js';
import { formatarWhatsApp, normalizarWhatsApp, validarSolicitacao } from '../../shared/validacao.js';
import { linkWhatsApp, mensagemSolicitacao } from '../../shared/whatsapp.js';
import { enviarPedido, novoEnvio } from './envio.js';
import { $, $$, COMPUTADOR, avisar, criar } from './pagina.js';
import { SEM_PRECO, precoMensal } from './texto.js';

const CAMPOS = {
  1: ['perfil'],
  2: ['beneficios'],
  3: ['nome', 'whatsapp', 'email', 'cidade', 'uf', 'empresa', 'vidas', 'mensagem'],
  4: ['consentimento'],
};
const ULTIMA = 4;
const etapaDo = (campo) => Number(Object.keys(CAMPOS).find((n) => CAMPOS[n].includes(campo)));

export function iniciarPedido() {
  const formulario = $('#formulario');
  if (!formulario) return;
  const campos = formulario.elements;
  const folha = $('[data-folha]');
  const confirmacao = $('[data-confirmacao]');
  const recado = $('[data-recado]');
  const falha = $('[data-falha]');
  const botaoEnviar = $('[data-enviar]');
  const painel = (n) => $(`[data-etapa="${n}"]`);

  let etapa = 1;
  let enviando = false;
  let escolheuBeneficios = false; // a pessoa já mexeu nas caixas: os atalhos não mudam mais nada
  let mexeu = false;
  let envio = novoEnvio(); // código deste pedido: repetir, mesmo com dados corrigidos, não cria outro no servidor
  let semConfirmacao = false; // algum envio deste pedido ficou sem resposta: ele pode ter sido gravado

  $('[data-sem-formulario]').hidden = true;
  $('[data-pedido]').hidden = false;

  // ---------- Leitura ----------
  const caixas = $$('input[name="beneficios"]', formulario);
  const marcados = () => BENEFICIOS.filter((b) => caixas.some((c) => c.checked && c.value === b.id));
  const lerDados = () => ({
    perfil: campos.perfil.value,
    beneficios: marcados().map((b) => b.id),
    nome: campos.nome.value,
    whatsapp: campos.whatsapp.value,
    email: campos.email.value,
    cidade: campos.cidade.value,
    uf: campos.uf.value,
    vidas: campos.perfil.value === 'individual' ? 1 : campos.vidas.value,
    empresa: campos.perfil.value === 'empresa' ? campos.empresa.value : '',
    mensagem: campos.mensagem.value,
    consentimento: campos.consentimento.checked,
    site: campos.site.value,
  });

  // ---------- Erros ----------
  const controles = (campo) => $$(`[name="${campo}"]`, formulario);
  function mostrarErro(campo, texto) {
    const lugar = $(`#erro-${campo}`);
    if (!lugar) return;
    lugar.replaceChildren(...(texto ? [criar('span', { className: 'so-leitor' }, 'Erro: '), texto] : []));
    // Em botões de rádio, quem fica inválido é o grupo.
    const alvos = campo === 'perfil' ? [$('[data-campo="perfil"]')] : controles(campo);
    for (const alvo of alvos) {
      if (texto) alvo.setAttribute('aria-invalid', 'true');
      else alvo.removeAttribute('aria-invalid');
    }
  }
  const temErro = (campo) => Boolean($(`#erro-${campo}`)?.textContent);
  const focarCampo = (campo) => (controles(campo).find((c) => c.checked) ?? controles(campo)[0]).focus();

  // Mostra os erros da etapa e devolve os campos com problema, na ordem da tela.
  function conferirEtapa(n, erros = validarSolicitacao(lerDados()).erros) {
    for (const campo of CAMPOS[n]) mostrarErro(campo, erros[campo]);
    return CAMPOS[n].filter((campo) => erros[campo]);
  }

  // ---------- Resumo e conferência ----------
  const nomePerfil = () => PERFIS.find((p) => p.id === campos.perfil.value)?.nome;

  function listaDoPedido() {
    const itens = marcados();
    const comPreco = itens.filter((b) => b.precoMensal !== null);
    const valor = (b) => (b.precoMensal === null ? SEM_PRECO : precoMensal(b.precoMensal));
    const partes = [criar('ul', { className: 'pedido-itens' }, ...itens.map((b) => criar('li', {},
      criar('span', {}, b.nome), ...(comPreco.length ? [criar('span', { className: 'pedido-valor' }, valor(b))] : []))))];
    if (!comPreco.length) return [...partes, criar('p', { className: 'pedido-soma' }, SEM_PRECO)];

    const soma = comPreco.reduce((total, b) => total + b.precoMensal, 0);
    partes.push(criar('p', { className: 'pedido-soma' }, `Soma dos valores do site: ${precoMensal(soma)}`));
    const notas = [];
    if (comPreco.length < itens.length) notas.push('Os demais benefícios têm o valor na proposta.');
    // O catálogo não diz como o preço muda com a quantidade de pessoas, então o site não multiplica.
    if (campos.perfil.value !== 'individual') notas.push('O valor para todas as pessoas do pedido vem na proposta.');
    if (notas.length) partes.push(criar('p', { className: 'nota' }, notas.join(' ')));
    return partes;
  }

  function atualizarResumo() {
    const perfil = nomePerfil();
    const partes = [];
    if (perfil) partes.push(criar('p', { className: 'pedido-para' }, perfil));
    if (marcados().length) partes.push(...listaDoPedido());
    else partes.push(criar('p', {}, 'Os benefícios escolhidos aparecem aqui.'));
    $('[data-resumo]').replaceChildren(...partes);
  }

  function atualizarConferencia() {
    const { valor } = validarSolicitacao({ ...lerDados(), consentimento: true, site: '' });
    if (!valor) return;
    const linhas = (...textos) => textos.filter(Boolean).map((t) => criar('p', {}, t));
    const pessoas = valor.vidas === 1 ? '1 pessoa' : `${valor.vidas.toLocaleString('pt-BR')} pessoas`;
    $('[data-conferir="perfil"]').replaceChildren(...linhas(nomePerfil(), valor.empresa, valor.perfil !== 'individual' && pessoas));
    $('[data-conferir="beneficios"]').replaceChildren(...listaDoPedido());
    $('[data-conferir="dados"]').replaceChildren(
      ...linhas(valor.nome, formatarWhatsApp(valor.whatsapp), valor.email, `${valor.cidade}, ${valor.uf}`, valor.mensagem),
    );
  }

  function atualizarPerfil() {
    $('[data-so-empresa]').hidden = campos.perfil.value !== 'empresa';
    $('[data-so-grupo]').hidden = !['familia', 'empresa'].includes(campos.perfil.value);
    for (const campo of ['empresa', 'vidas']) mostrarErro(campo, '');
  }

  // ---------- Etapas ----------
  // Traz a folha para a vista só quando o começo dela ficou fora da tela.
  function mostrarFolha() {
    const { top } = folha.getBoundingClientRect();
    const cabecalho = $('[data-cabecalho]').offsetHeight;
    if (top < cabecalho || top > innerHeight * 0.6) scrollTo({ top: scrollY + top - cabecalho - (COMPUTADOR.matches ? 32 : 0), behavior: 'instant' });
  }

  function irPara(nova, { focar = true } = {}) {
    const sentido = nova < etapa ? 'voltar' : 'avancar';
    painel(etapa).hidden = true;
    etapa = nova;
    const atual = painel(nova);
    if (nova === ULTIMA) atualizarConferencia();
    atual.hidden = false;
    falha.replaceChildren();
    $('[data-progresso-numero]').textContent = nova;
    $('[data-progresso-nome]').textContent = atual.dataset.nome;
    $('[data-progresso-barra]').style.transform = `scaleX(${nova / ULTIMA})`;
    if (focar) {
      mostrarFolha();
      $('h3', atual).focus({ preventScroll: true });
    }
    avisar('layout');
    avisar('etapa', { painel: atual, sentido });
  }

  // Vai à primeira etapa com problema e põe o foco no campo.
  function irAoErro(erros) {
    const primeiro = Object.values(CAMPOS).flat().find((campo) => erros[campo]);
    if (!primeiro) return false;
    const destino = etapaDo(primeiro);
    if (destino !== etapa) irPara(destino);
    conferirEtapa(destino, erros);
    focarCampo(primeiro);
    avisar('layout');
    return true;
  }

  // ---------- Envio ----------
  const linkDoPedido = (valor, tipo) => criar('a', {
    className: `botao ${tipo}`, href: linkWhatsApp(mensagemSolicitacao(valor, undefined, { semConfirmacao })), target: '_blank', rel: 'noopener',
  }, 'Enviar pelo WhatsApp', criar('span', { className: 'so-leitor' }, ' (abre em outra aba)'));

  function mostrarFalha(motivo, valor, erroGeral) {
    if (motivo === 'semResposta') semConfirmacao = true;
    const textos = {
      limite: 'Recebemos muitos envios seguidos deste aparelho. Aguarde 10 minutos e envie de novo ou continue pelo WhatsApp, a mensagem já está pronta.',
      semConexao: 'Sem conexão com a internet. Suas respostas continuam aqui; tente de novo quando a conexão voltar ou envie pelo WhatsApp.',
      semRegistro: 'O site não conseguiu guardar os dados agora. Envie o mesmo pedido pelo WhatsApp, a mensagem já está pronta.',
      semResposta: 'A resposta do site não chegou, e o pedido pode ou não ter sido registrado. Tente de novo: repetir não cria outro pedido. Se preferir, a WillCare confere pelo WhatsApp, a mensagem já está pronta.',
      recusado: erroGeral,
    };
    const paragrafos = [textos[motivo]];
    if (semConfirmacao && motivo !== 'semResposta') paragrafos.push('Um envio anterior ficou sem resposta e pode ter sido registrado. A WillCare confere pelo WhatsApp.');

    const repetir = motivo === 'semConexao' || motivo === 'semResposta';
    const acoes = criar('div', { className: 'acoes' });
    if (repetir) {
      const denovo = criar('button', { type: 'button', className: 'botao botao-principal' }, 'Tentar de novo');
      denovo.addEventListener('click', () => enviar());
      acoes.append(denovo);
    }
    acoes.append(linkDoPedido(valor, repetir ? 'botao-secundario' : 'botao-principal'));
    falha.replaceChildren(
      criar('p', { className: 'falha-titulo' }, semConfirmacao ? 'Não conseguimos confirmar o seu pedido' : 'Seu pedido ainda não foi registrado'),
      ...paragrafos.map((texto) => criar('p', {}, texto)),
      acoes,
    );
    falha.scrollIntoView({ block: 'nearest' });
    avisar('layout');
  }

  function mostrarSucesso({ protocolo, whatsappUrl }) {
    mexeu = false;
    $('[data-protocolo]').textContent = protocolo;
    $('[data-continuar]').href = whatsappUrl;
    formulario.hidden = true;
    confirmacao.hidden = false;
    mostrarFolha();
    $('#titulo-confirmacao').focus({ preventScroll: true });
    avisar('layout');
    avisar('confirmacao', { painel: confirmacao });
  }

  async function enviar() {
    if (enviando) return;
    const dados = lerDados();
    const { ok, erros, valor } = validarSolicitacao({ ...dados, site: '' });
    if (!ok) { irAoErro(erros); return; }

    enviando = true;
    falha.replaceChildren();
    botaoEnviar.style.minWidth = `${botaoEnviar.offsetWidth}px`;
    botaoEnviar.setAttribute('aria-disabled', 'true');
    botaoEnviar.textContent = 'Enviando…';
    const resposta = await enviarPedido({ ...dados, envio });
    botaoEnviar.removeAttribute('aria-disabled');
    botaoEnviar.textContent = 'Enviar pedido';
    enviando = false;

    if (resposta.tipo === 'registrado') mostrarSucesso(resposta);
    else if (resposta.tipo === 'invalido' && irAoErro(resposta.erros)) return;
    else if (resposta.tipo === 'invalido' && resposta.erros.site) mostrarFalha('recusado', valor, resposta.erros.site);
    else mostrarFalha(resposta.tipo === 'invalido' ? 'semRegistro' : resposta.tipo, valor);
  }

  function recomecar() {
    formulario.reset();
    envio = novoEnvio();
    semConfirmacao = false;
    escolheuBeneficios = false;
    mexeu = false;
    recado.textContent = '';
    for (const campo of Object.values(CAMPOS).flat()) mostrarErro(campo, '');
    confirmacao.hidden = true;
    formulario.hidden = false;
    atualizarPerfil();
    atualizarResumo();
  }

  // ---------- Atalhos do resto da página ----------
  function incluir(id) {
    if (!confirmacao.hidden) { recomecar(); irPara(1, { focar: false }); }
    caixas.find((c) => c.value === id).checked = true;
    escolheuBeneficios = true;
    mostrarErro('beneficios', '');
    const { nome } = BENEFICIOS.find((b) => b.id === id);
    recado.textContent = campos.perfil.value ? `${nome} está no seu pedido.` : `${nome} está no seu pedido. Agora diga para quem é.`;
    aposAtalho();
  }

  // Quem veio de "Do que você precisa?" encontra a opção já marcada, até começar a escolher por conta própria.
  function sugerir(id) {
    if (escolheuBeneficios || !confirmacao.hidden) return;
    for (const caixa of caixas) caixa.checked = caixa.value === id;
    recado.textContent = `Já marcamos ${BENEFICIOS.find((b) => b.id === id).nome}, que você procurou. Você pode mudar na etapa Benefícios.`;
    aposAtalho();
  }

  function escolherPerfil(id) {
    if (!confirmacao.hidden) { recomecar(); irPara(1, { focar: false }); }
    if (campos.perfil.value !== id) {
      campos.perfil.value = id;
      mostrarErro('perfil', '');
      atualizarPerfil();
    }
    recado.textContent = `Já marcamos “${PERFIS.find((p) => p.id === id).nome}”. Confira e continue.`;
    aposAtalho();
  }

  function aposAtalho() {
    atualizarResumo();
    if (etapa === ULTIMA) irPara(validarSolicitacao({ ...lerDados(), consentimento: true }).ok ? ULTIMA : 3, { focar: false });
    avisar('layout');
  }

  document.addEventListener('click', ({ target }) => {
    const link = target.closest?.('[data-incluir], [data-sugerir], [data-perfil]');
    if (!link) return;
    const { incluir: novo, sugerir: sugestao, perfil } = link.dataset;
    if (novo) incluir(novo);
    if (sugestao) sugerir(sugestao);
    if (perfil) escolherPerfil(perfil);
  });

  // A faixa do topo só adianta a escolha de quem ainda não mexeu no pedido.
  document.addEventListener('willcare:publico', ({ detail }) => {
    if (confirmacao.hidden && !mexeu) escolherPerfil(detail.perfil);
  });

  // ---------- Eventos do formulário ----------
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (etapa === ULTIMA) { enviar(); return; }
    const comErro = conferirEtapa(etapa);
    if (comErro.length) {
      focarCampo(comErro[0]);
      avisar('layout');
      return;
    }
    recado.textContent = '';
    irPara(etapa + 1);
  });

  formulario.addEventListener('click', ({ target }) => {
    if (enviando) return;
    const alterar = target.closest('[data-alterar]');
    if (alterar) irPara(Number(alterar.dataset.alterar));
    else if (target.closest('[data-voltar]')) irPara(etapa - 1);
  });

  formulario.addEventListener('input', ({ target }) => {
    mexeu = true;
    const campo = target.name;
    if (campo === 'beneficios') escolheuBeneficios = true;
    if (campo === 'perfil') atualizarPerfil();
    if (campo === 'perfil' || campo === 'beneficios') atualizarResumo();
    if (temErro(campo) && !validarSolicitacao(lerDados()).erros[campo]) {
      mostrarErro(campo, '');
      avisar('layout');
    }
  });

  // Ao sair do campo: arruma o telefone e avisa do erro, sem cobrar o que ainda está em branco.
  formulario.addEventListener('focusout', ({ target }) => {
    if (!CAMPOS[3].includes(target.name) || !target.value.trim()) return;
    if (target.name === 'whatsapp') {
      const numero = normalizarWhatsApp(target.value);
      if (numero) target.value = formatarWhatsApp(numero);
    }
    mostrarErro(target.name, validarSolicitacao(lerDados()).erros[target.name]);
    avisar('layout');
  });

  $('[data-copiar]').addEventListener('click', async ({ currentTarget: botao }) => {
    const protocolo = $('[data-protocolo]');
    try {
      await navigator.clipboard.writeText(protocolo.textContent);
      botao.textContent = 'Protocolo copiado';
      $('[data-copiado]').textContent = 'Protocolo copiado';
    } catch {
      getSelection().selectAllChildren(protocolo);
      botao.textContent = 'Protocolo selecionado: copie';
      $('[data-copiado]').textContent = 'Não foi possível copiar sozinho. O protocolo está selecionado.';
    }
    setTimeout(() => {
      botao.textContent = 'Copiar protocolo';
      $('[data-copiado]').textContent = '';
    }, 4000);
  });
  $('[data-outro]').addEventListener('click', () => { recomecar(); irPara(1); });

  // Só pergunta antes de sair se houver algo digitado e ainda não enviado.
  addEventListener('beforeunload', (evento) => {
    if (mexeu && CAMPOS[3].some((campo) => campo !== 'uf' && campos[campo].value.trim())) evento.preventDefault();
  });

  atualizarPerfil();
  atualizarResumo();
  avisar('layout');
}
