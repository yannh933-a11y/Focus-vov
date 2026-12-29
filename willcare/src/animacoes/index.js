/* Entrada das animações do site. Chamada por src/js/principal.js.
   Três composições: computador (aparente), celular (mínima) e movimento reduzido (nenhuma). */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import './animacoes.css';
import { desenharEmblema } from './emblema-traco.js';
import { esperarSossego, esperarVista } from './folego.js';
import * as secoes from './secoes.js';

const COMPUTADOR = '(min-width: 64rem) and (pointer: fine)';
const REDUZIDO = '(prefers-reduced-motion: reduce)';

// De cima para baixo na página: a ordem de criação é a ordem de cálculo do ScrollTrigger.
const MODULOS = [
  secoes.folhaAcesso,
  secoes.anel24h,
  secoes.capsula,
  secoes.tabelaFarmacia,
  secoes.ingresso,
  secoes.fraseVantagens,
  secoes.funeraria,
  secoes.filtroCoberturas,
  secoes.linhasEmpresas,
  secoes.fitaEtapas,
  secoes.etapaFormulario,
  secoes.confirmacao,
];

function economiaDeDados() {
  const { connection } = navigator;
  return Boolean(connection?.saveData || /2g$/.test(connection?.effectiveType ?? '') || matchMedia('(prefers-reduced-data: reduce)').matches);
}

/* Sem placa de vídeo o navegador desenha o 3D no processador: pesa, esquenta e chega a segurar a saída
   da página. Nesse caso fica o traço. Para ver o 3D assim mesmo (testes e prints em máquina sem placa),
   abra a página com ?emblema=3d no endereço. */
const PROGRAMAS_SEM_PLACA = /swiftshader|llvmpipe|softpipe|software|basic render/i;
const FORCAR_3D = new URLSearchParams(window.location.search).get('emblema') === '3d';

function temPlacaDeVideo() {
  try {
    const contexto = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: !FORCAR_3D });
    if (!contexto) return false;
    const info = contexto.getExtension('WEBGL_debug_renderer_info');
    const nome = contexto.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? contexto.RENDERER);
    contexto.getExtension('WEBGL_lose_context')?.loseContext();
    return FORCAR_3D || !PROGRAMAS_SEM_PLACA.test(nome);
  } catch {
    return false;
  }
}

/* O destino de um link interno, se o clique for comum e nesta mesma página. */
function destinoInterno(evento) {
  if (evento.defaultPrevented || evento.button || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return null;
  const link = evento.target.closest?.('a[href*="#"]');
  if (!link || (link.target && link.target !== '_self')) return null;
  const { origin, pathname } = window.location;
  if (link.origin !== origin || link.pathname !== pathname || !link.hash) return null;
  return document.getElementById(decodeURIComponent(link.hash.slice(1)));
}

function rolagemSuave() {
  const lenis = new Lenis({ lerp: 0.12, stopInertiaOnNavigate: true });
  const passo = (tempo) => lenis.raf(tempo * 1000);
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(passo);
  gsap.ticker.lagSmoothing(0);

  /* O Lenis calcula o destino a partir da posição que ele guardou. Se a página acabou de rolar por outro
     caminho, ou mudou de altura, essa posição está velha e a chegada sai errada pela mesma diferença. */
  const acertar = () => {
    lenis.stop(); // larga a inércia e relê a posição real
    lenis.start();
    lenis.resize(); // relê a altura da página
  };
  const falta = (alvo) => {
    const margem = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0)
      + (parseFloat(getComputedStyle(alvo).scrollMarginTop) || 0);
    const destino = window.scrollY + alvo.getBoundingClientRect().top - margem;
    return gsap.utils.clamp(0, lenis.limit, destino) - window.scrollY;
  };
  const irAte = (alvo, tentativas = 3) => {
    acertar();
    const distancia = falta(alvo);
    if (Math.abs(distancia) < 1) return;
    lenis.scrollTo(window.scrollY + distancia, {
      immediate: tentativas === 0,
      // Chegou: confere onde a seção está agora, porque a altura pode ter mudado no caminho.
      onComplete: () => { if (tentativas > 0) irAte(alvo, tentativas - 1); },
    });
  };

  const encerrar = new AbortController();
  const { signal } = encerrar;
  // Em window, para rodar depois dos cliques do front, que podem mudar a altura da página.
  window.addEventListener('click', (evento) => {
    const alvo = destinoInterno(evento);
    if (alvo) irAte(alvo);
  }, { signal });
  // O formulário posiciona a própria folha ao trocar de etapa: a inércia não pode levá-la embora.
  ['willcare:etapa', 'willcare:confirmacao'].forEach((nome) => document.addEventListener(nome, acertar, { signal }));

  return () => {
    encerrar.abort();
    gsap.ticker.remove(passo);
    gsap.ticker.lagSmoothing(500, 33);
    lenis.destroy();
  };
}

/* A entrada do título acontece uma vez por visita. Redimensionar, girar o aparelho, dar zoom ou
   voltar ao topo não pode recomeçá-la (ver animacoes.css). */
function encerrarEntradaDoTitulo() {
  const emCurso = document.querySelector('[data-anima="abertura-titulo"]')?.getAnimations?.({ subtree: true }) ?? [];
  // "finished" também é rejeitado se a regra deixar de valer no meio: nos dois casos, acabou.
  Promise.allSettled(emCurso.map((animacao) => animacao.finished))
    .then(() => document.documentElement.classList.add('entrada-feita'));
}

let emblemaJaEntrou = false;

/* Emblema da abertura: 3D no computador que aguenta; nos demais casos, o traço. */
function emblema({ computador }) {
  const conteiner = document.querySelector('[data-emblema]');
  const svg = conteiner?.querySelector('svg');
  if (!svg) return undefined;
  const naVista = () => conteiner.getBoundingClientRect().bottom > 0;
  conteiner.classList.add('emblema-pronto');

  let peca;
  let montagem;
  let progresso = 0;
  const acompanhar = (s) => { progresso = s.progress; peca?.definirProgresso(progresso); };
  // Existe no computador mesmo sem o 3D: com um gatilho já na abertura, o ScrollTrigger recalcula ao carregar e o
  // navegador restaura a rolagem de novo. Sem isso, recarregar no meio da página para até 130 px fora do lugar,
  // porque a primeira restauração acontece ainda com a fonte provisória.
  if (computador) ScrollTrigger.create({
    trigger: conteiner.closest('[data-abertura], section') ?? conteiner,
    start: 'top top',
    end: 'bottom top',
    onUpdate: acompanhar,
    onRefresh: acompanhar,
  });

  if (!computador || economiaDeDados() || !temPlacaDeVideo()) {
    if (emblemaJaEntrou || !naVista()) return undefined;
    emblemaJaEntrou = true;
    const desenho = desenharEmblema(svg);
    return () => { desenho?.kill(); desenho?.desfazer?.(); };
  }

  const desmontar = () => {
    montagem?.abort();
    peca?.destruir();
    peca = undefined;
  };
  const montar = async () => {
    desmontar();
    montagem = new AbortController();
    const { signal: sinal } = montagem;
    try {
      await esperarSossego();
      await esperarVista(conteiner, sinal); // quem chega no meio da página não baixa o 3D à toa
      const { montarEmblema3D } = await import('./emblema3d.js');
      sinal.throwIfAborted();
      const montada = await montarEmblema3D(conteiner, { sinal, entrada: !emblemaJaEntrou });
      if (sinal.aborted) { montada.destruir(); return; }
      peca = montada;
      emblemaJaEntrou = true;
      peca.definirProgresso(progresso);
    } catch { /* fica o SVG, que nunca saiu do lugar */ }
  };

  // Ao sair da página, solta a placa de vídeo na hora: desenho na fila segura a navegação.
  const ouvintes = new AbortController();
  window.addEventListener('pagehide', desmontar, { signal: ouvintes.signal });
  // De volta pelo botão "voltar", a página vem da memória como estava: monta de novo, sem repetir a entrada.
  window.addEventListener('pageshow', ({ persisted }) => { if (persisted) montar(); }, { signal: ouvintes.signal });
  montar();

  return () => {
    ouvintes.abort();
    desmontar();
  };
}

let iniciado = false;

export function iniciarAnimacoes() {
  if (iniciado) return;
  iniciado = true;
  encerrarEntradaDoTitulo();
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  gsap.matchMedia().add({ computador: COMPUTADOR, reduzido: REDUZIDO, sempre: 'all' }, (contexto) => {
    const { computador, reduzido } = contexto.conditions;
    if (reduzido) return undefined; // tudo já está no estado final em HTML e CSS

    const encerrar = new AbortController();
    const limpezas = [];
    if (computador) limpezas.push(rolagemSuave());
    limpezas.push(emblema({ computador }));

    // Um módulo com problema não derruba os outros nem a página.
    const iniciar = () => {
      if (encerrar.signal.aborted) return;
      contexto.add(() => {
        MODULOS.forEach((modulo) => {
          try {
            limpezas.push(modulo({ computador, signal: encerrar.signal }));
          } catch (erro) {
            console.error('Animação desligada:', modulo.name, erro);
          }
        });
      });
      ScrollTrigger.refresh();
    };
    // Medir só com as fontes prontas; se uma fonte travar, segue sem ela.
    Promise.race([document.fonts.ready, new Promise((r) => { setTimeout(r, 2500); })]).then(iniciar);

    return () => {
      encerrar.abort();
      limpezas.forEach((limpar) => limpar?.());
    };
  });

  // Filtro, acordeão e etapas mudam a altura da página: recalcula uma vez, depois que assentar.
  let espera;
  document.addEventListener('willcare:layout', () => {
    clearTimeout(espera);
    espera = setTimeout(() => ScrollTrigger.refresh(), 140);
  });
}
