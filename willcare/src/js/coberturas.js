// Filtro e busca de coberturas. Tudo já está no HTML; aqui só se mostra, esconde e marca.
import { BENEFICIOS } from '../../shared/catalogo.js';
import { linkWhatsApp } from '../../shared/whatsapp.js';
import { $, $$, COMPUTADOR, avisar, criar } from './pagina.js';
import { contar, semAcento } from './texto.js';

const PARAMETRO = 'coberturas';

// Como as pessoas falam -> começo da palavra usada no catálogo. Só entra aqui o que o catálogo cobre.
const SINONIMOS = {
  medico: ['clinico', 'especialista'], doutor: ['clinico', 'especialista'], terapia: ['psicologia'], nutricionista: ['nutricao'],
  '24h': ['24'], remedio: ['medicament'], enterro: ['sepultament'], caixao: ['urna'], translado: ['traslado'],
  falecimento: ['funeraria'], morte: ['funeraria'],
  cachorro: ['pet'], cao: ['pet'], gato: ['pet'], animal: ['pet'], veterinario: ['pet'],
  filho: ['dependente'], filha: ['dependente'], marido: ['dependente'], esposa: ['dependente'],
  carteira: ['carteirinha'], cartao: ['carteirinha'],
};
const VAZIAS = new Set('a o as os e ou de do da dos das em no na com para por pra um uma meu minha'.split(' '));

const separar = (texto) => semAcento(texto).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// Palavras da busca, sem as que só ligam ("remédio para gato" procura "remédio" e "gato").
function lerBusca(termo) {
  const todas = separar(termo);
  const fortes = todas.filter((p) => !VAZIAS.has(p));
  return fortes.length ? fortes : todas;
}

const sinonimosDe = (palavra) => Object.entries(SINONIMOS)
  .filter(([chave]) => chave === palavra || `${chave}s` === palavra || (palavra.length > 3 && chave.startsWith(palavra)))
  .flatMap(([, alvos]) => alvos);

// Devolve os trechos do texto que respondem à palavra procurada; lista vazia quer dizer que não combina.
function encontrar(palavrasDoTexto, palavra) {
  const raiz = palavra.slice(0, -1);
  const alvos = sinonimosDe(palavra);
  return palavrasDoTexto.flatMap((p) => {
    if (p.startsWith(palavra) || (palavra.length > 3 && p.includes(palavra))) return [palavra];
    // "psicólogo" encontra "psicologia", mas "médico" não encontra "medicamentos".
    const mesmaFamilia = palavra.length > 4 && p.startsWith(raiz) && p.length <= palavra.length + 2;
    return mesmaFamilia || alvos.some((alvo) => p.startsWith(alvo)) ? [p] : [];
  });
}

// Marca cada palavra procurada. Compara letra a letra porque tirar acentos muda o tamanho do texto.
function marcar(elemento, original, palavras) {
  const letras = [...original];
  const simples = letras.map(semAcento);
  const marcadas = new Set();
  for (const palavra of palavras) {
    for (let i = 0; i < letras.length; i += 1) {
      let fim = i;
      let trecho = '';
      while (fim < letras.length && trecho.length < palavra.length) trecho += simples[fim++];
      if (trecho === palavra) for (let j = i; j < fim; j += 1) marcadas.add(j);
    }
  }
  const partes = [];
  letras.forEach((letra, i) => {
    const marcada = marcadas.has(i);
    if (partes.at(-1)?.marcada === marcada) partes.at(-1).texto += letra;
    else partes.push({ marcada, texto: letra });
  });
  elemento.replaceChildren(...partes.map((p) => (p.marcada ? criar('mark', {}, p.texto) : p.texto)));
}

export function iniciarCoberturas() {
  const formulario = $('[data-filtro]');
  if (!formulario) return;
  const lista = $('.coberturas-lista');
  const busca = $('#busca');
  const resultado = $('[data-resultado]');
  const vazio = $('[data-vazio]');
  const grupos = $$('[data-grupo]').map((elemento) => ({
    elemento,
    id: elemento.dataset.grupo,
    nome: separar($('h3', elemento).textContent),
    total: $('[data-total]', elemento),
    itens: $$('[data-cobertura]', elemento).map((item) => ({
      elemento: item,
      texto: separar(item.textContent),
      partes: $$('[data-texto]', item).map((parte) => [parte, parte.textContent]),
    })),
  }));
  formulario.hidden = false;

  const escolhido = () => formulario.elements.filtro.value;
  let abertosAntesDaBusca = null;

  // No computador os grupos ficam sempre abertos; no celular começam fechados, menos o primeiro.
  function ajustarGrupos() {
    lista.classList.toggle('fixa', COMPUTADOR.matches);
    grupos.forEach(({ elemento }, i) => {
      $('summary', elemento).tabIndex = COMPUTADOR.matches ? -1 : 0;
      elemento.open = COMPUTADOR.matches || i === 0;
    });
    abertosAntesDaBusca = null;
  }
  lista.addEventListener('click', (evento) => {
    if (COMPUTADOR.matches && evento.target.closest('summary')) evento.preventDefault();
  });

  function aplicar({ abrirGrupo = false } = {}) {
    const termo = busca.value.trim();
    const palavras = lerBusca(termo);
    const filtro = escolhido();
    if (palavras.length && !abertosAntesDaBusca) abertosAntesDaBusca = grupos.map((g) => g.elemento.open);
    let total = 0;
    let foraDoFiltro = 0;

    for (const grupo of grupos) {
      const noFiltro = filtro === 'todas' || filtro === grupo.id;
      let achados = 0;
      for (const item of grupo.itens) {
        const trechos = palavras.map((p) => encontrar(item.texto, p));
        const combina = palavras.every((p, i) => trechos[i].length || encontrar(grupo.nome, p).length);
        const serve = noFiltro && combina;
        if (combina && !noFiltro) foraDoFiltro += 1;
        item.elemento.hidden = !serve;
        achados += serve;
        for (const [parte, original] of item.partes) marcar(parte, original, trechos.flat());
      }
      grupo.elemento.hidden = achados === 0;
      grupo.total.textContent = contar(achados);
      if (!COMPUTADOR.matches && achados && (palavras.length || (abrirGrupo && filtro === grupo.id))) grupo.elemento.open = true;
      total += achados;
    }
    if (!palavras.length && abertosAntesDaBusca) {
      if (!COMPUTADOR.matches) grupos.forEach((g, i) => { g.elemento.open = abertosAntesDaBusca[i] || (abrirGrupo && filtro === g.id); });
      abertosAntesDaBusca = null;
    }

    // Psiquiatria aparece em Para empresas, mas não na lista: o site não afirma nem nega, manda perguntar.
    const psiquiatria = total === 0 && palavras.some((p) => p.startsWith('psiquiatr'));
    resultado.textContent = palavras.length ? `${contar(total)} para “${termo}”` : contar(total);
    if (psiquiatria) resultado.textContent = 'Psiquiatria: confirme no WhatsApp';
    vazio.hidden = total > 0;
    const verTodas = $('[data-ver-todas]');
    verTodas.hidden = foraDoFiltro === 0;
    if (!total) {
      verTodas.textContent = `Ver ${contar(foraDoFiltro)} em outros benefícios`;
      const onde = filtro === 'todas' ? '' : ` em ${BENEFICIOS.find((b) => b.id === filtro).nome}`;
      $('[data-vazio-titulo]').textContent = psiquiatria ? 'Pergunte sobre psiquiatria no WhatsApp' : `Nenhuma cobertura com “${termo}”${onde}.`;
      $('[data-vazio-texto]').textContent = psiquiatria
        ? 'Esse atendimento depende do plano contratado. A WillCare confirma o que vale no seu caso.'
        : 'Tente uma palavra mais curta ou pergunte para a gente no WhatsApp.';
      $('[data-perguntar]').href = linkWhatsApp(psiquiatria
        ? 'Olá, WillCare! Quero saber se há atendimento com psiquiatra e em quais planos.'
        : `Olá, WillCare! Procurei “${termo}” nas coberturas do site e não encontrei. Podem me ajudar?`);
    }

    // O filtro fica no endereço, para poder ser compartilhado. O termo buscado não.
    const endereco = new URL(location.href);
    if (filtro === 'todas') endereco.searchParams.delete(PARAMETRO);
    else endereco.searchParams.set(PARAMETRO, filtro);
    if (endereco.href !== location.href) history.replaceState(history.state, '', endereco);
    avisar('layout');
  }

  function filtrar(id) {
    busca.value = '';
    formulario.elements.filtro.value = id;
    aplicar({ abrirGrupo: true });
  }

  let espera;
  busca.addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(aplicar, 150);
  });
  formulario.addEventListener('change', ({ target }) => target.name === 'filtro' && aplicar({ abrirGrupo: true }));
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    clearTimeout(espera);
    aplicar();
  });
  $('[data-ver-todas]').addEventListener('click', () => {
    formulario.elements.filtro.value = 'todas';
    aplicar();
    busca.focus();
  });
  $('[data-limpar]').addEventListener('click', () => {
    filtrar('todas');
    busca.focus();
  });
  document.addEventListener('click', ({ target }) => {
    const link = target.closest?.('[data-filtrar]');
    if (link) filtrar(link.dataset.filtrar);
  });

  ajustarGrupos();
  COMPUTADOR.addEventListener('change', () => { ajustarGrupos(); aplicar(); });
  const inicial = new URLSearchParams(location.search).get(PARAMETRO);
  if (BENEFICIOS.some((b) => b.id === inicial)) filtrar(inicial);
}
