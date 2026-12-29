/* Entrada das animações do site. Chamada por src/js/principal.js.
   Três composições: computador (aparente), celular (mínima) e movimento reduzido (nenhuma). */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import './animacoes.css';
import { desenharEmblema } from './emblema-traco.js';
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

function temWebGL() {
  try {
    const contexto = document.createElement('canvas').getContext('webgl2');
    contexto?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(contexto);
  } catch {
    return false;
  }
}

function rolagemSuave() {
  const lenis = new Lenis({ anchors: true, lerp: 0.12, stopInertiaOnNavigate: true });
  const passo = (tempo) => lenis.raf(tempo * 1000);
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(passo);
  gsap.ticker.lagSmoothing(0);
  return () => {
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
  let peca;
  let desenho;
  let cancelado = false;
  const naVista = () => conteiner.getBoundingClientRect().bottom > 0;

  const desenhar = () => {
    if (cancelado || emblemaJaEntrou || !naVista()) return;
    emblemaJaEntrou = true;
    desenho = desenharEmblema(svg);
  };

  conteiner.classList.add('emblema-pronto');
  if (!computador) {
    desenhar();
  } else if (economiaDeDados() || !temWebGL()) {
    desenhar();
  } else {
    let progresso = 0;
    const abertura = conteiner.closest('[data-abertura], section') ?? conteiner;
    ScrollTrigger.create({
      trigger: abertura,
      start: 'top top',
      end: 'bottom top',
      onUpdate: (s) => { progresso = s.progress; peca?.definirProgresso(progresso); },
      onRefresh: (s) => { progresso = s.progress; peca?.definirProgresso(progresso); },
    });
    import('./emblema3d.js')
      .then(({ montarEmblema3D }) => (cancelado ? null : montarEmblema3D(conteiner, { entrada: !emblemaJaEntrou && naVista() && window.scrollY < 80 })))
      .then((montada) => {
        if (!montada) return;
        if (cancelado) { montada.destruir(); return; }
        peca = montada;
        emblemaJaEntrou = true;
        peca.definirProgresso(progresso);
      })
      .catch(() => { /* fica o SVG, que nunca saiu do lugar */ });
  }

  return () => {
    cancelado = true;
    desenho?.kill();
    desenho?.desfazer?.();
    peca?.destruir();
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
