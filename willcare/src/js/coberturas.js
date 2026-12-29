// Filtro e busca de coberturas. Tudo já está no HTML; aqui só se mostra, esconde e marca.
import { BENEFICIOS } from '../../shared/catalogo.js';
import { linkWhatsApp } from '../../shared/whatsapp.js';
import { $, $$, COMPUTADOR, avisar, criar } from './pagina.js';
import { contar, semAcento } from './texto.js';

const PARAMETRO = 'coberturas';

// Acha a palavra ou, sem a última letra, a família dela: "psicólogo" encontra "psicologia".
function encontrar(texto, palavra) {
  if (texto.includes(palavra)) return palavra;
  const raiz = palavra.slice(0, -1);
  return palavra.length > 4 && texto.includes(raiz) ? raiz : null;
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
    nome: semAcento($('h3', elemento).textContent),
    total: $('[data-total]', elemento),
    itens: $$('[data-cobertura]', elemento).map((item) => ({
      elemento: item,
      texto: semAcento(item.textContent),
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
    const palavras = semAcento(termo).split(/\s+/).filter(Boolean);
    const filtro = escolhido();
    // "o" e "de" ajudam a buscar, mas marcados só atrapalham a leitura.
    const paraMarcar = palavras.some((p) => p.length > 2) ? palavras.filter((p) => p.length > 2) : palavras;
    if (palavras.length && !abertosAntesDaBusca) abertosAntesDaBusca = grupos.map((g) => g.elemento.open);
    let total = 0;
    let foraDoFiltro = 0;

    for (const grupo of grupos) {
      const noFiltro = filtro === 'todas' || filtro === grupo.id;
      let achados = 0;
      for (const item of grupo.itens) {
        const combina = palavras.every((p) => encontrar(item.texto, p) || encontrar(grupo.nome, p));
        const serve = noFiltro && combina;
        if (combina && !noFiltro) foraDoFiltro += 1;
        item.elemento.hidden = !serve;
        achados += serve;
        for (const [parte, original] of item.partes) marcar(parte, original, paraMarcar.map((p) => encontrar(item.texto, p)).filter(Boolean));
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

    resultado.textContent = palavras.length ? `${contar(total)} para “${termo}”` : contar(total);
    vazio.hidden = total > 0;
    const verTodas = $('[data-ver-todas]');
    verTodas.hidden = foraDoFiltro === 0;
    if (!total) {
      verTodas.textContent = `Ver ${contar(foraDoFiltro)} em outros benefícios`;
      const onde = filtro === 'todas' ? '' : ` em ${BENEFICIOS.find((b) => b.id === filtro).nome}`;
      $('[data-vazio-titulo]').textContent = `Nenhuma cobertura com “${termo}”${onde}.`;
      $('[data-perguntar]').href = linkWhatsApp(`Olá, WillCare! Procurei “${termo}” nas coberturas do site e não encontrei. Podem me ajudar?`);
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
