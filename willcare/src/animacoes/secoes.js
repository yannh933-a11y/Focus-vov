/* Um módulo por gancho data-anima (DESIGN.md, seção 6).
   Cada função recebe { computador } e pode devolver uma limpeza. Se o elemento não existe, não faz nada.
   Tweens e ScrollTriggers são revertidos pelo gsap.matchMedia em index.js. */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { desenharEmblema, mascararComTraco, tracar } from './emblema-traco.js';

const gancho = (nome) => document.querySelector(`[data-anima="${nome}"]`);
const visivel = (elemento) => elemento.getClientRects().length > 0;

const jaPassou = (elemento) => elemento.getBoundingClientRect().bottom < 0;

/* O anel se fecha como um mostrador, do losango ao losango. */
export function anel24h({ computador }) {
  const secao = gancho('anel-24h');
  const svg = secao?.matches('svg') ? secao : secao?.querySelector('svg');
  const anel = svg?.querySelector('[data-parte="anel"]') ?? svg?.querySelector('path');
  if (!anel || jaPassou(svg)) return;
  const mascara = mascararComTraco(anel, 'anel', 0.12);
  if (computador) {
    // O losango vai à frente do traço, dá a volta no dia e retorna ao lugar.
    const volta = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: svg, start: 'top 88%', end: 'center 54%', scrub: 0.5 },
    });
    volta.add(tracar(mascara.linhas, { ease: 'none', duration: 1 }), 0.04);
    const losango = svg.querySelector('.anel-losango, [data-parte="losango"]');
    if (losango) {
      const svgOrigin = '200.2 198';
      volta
        .fromTo(losango, { rotation: 0, svgOrigin }, { rotation: 8.6, svgOrigin, duration: 0.04 }, 0)
        .to(losango, { rotation: 351.4, svgOrigin, duration: 1 }, 0.04)
        .to(losango, { rotation: 360, svgOrigin, duration: 0.04 }, 1.04);
    }
  } else {
    tracar(mascara.linhas, {
      duration: 1,
      scrollTrigger: { trigger: svg, start: 'top 75%', once: true },
      onComplete: mascara.retirar,
    });
  }
  return mascara.retirar;
}

/* Benefícios: o ícone de cada cartão se desenha quando o cartão chega. */
export function icones({ computador }) {
  const grade = gancho('icones');
  if (!grade || !computador) return;
  grade.querySelectorAll('h3 .icone').forEach((icone) => {
    if (jaPassou(icone)) return;
    const tracos = [...icone.children].filter((forma) => forma.getTotalLength() > 0.1);
    const linha = gsap.timeline({ scrollTrigger: { trigger: icone, start: 'top 84%', once: true } });
    tracos.forEach((forma, i) => {
      const comprimento = forma.getTotalLength();
      linha.fromTo(
        forma,
        { strokeDasharray: `${comprimento} ${comprimento + 4}`, strokeDashoffset: comprimento + 2 },
        { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut', clearProps: 'strokeDasharray,strokeDashoffset' },
        i * 0.22,
      );
    });
    linha.from(icone.parentElement, { scale: 0.7, duration: 0.7, ease: 'back.out(1.8)', clearProps: 'transform' }, 0);
  });
}

/* Coberturas: ao filtrar, o que fica anda até o novo lugar e o que chega aparece. */
export function filtroCoberturas({ computador, signal }) {
  const lista = gancho('filtro-coberturas');
  if (!lista) return;
  const itens = () => [...lista.querySelectorAll('tbody tr, summary, .grupo-parceiro, .nota')].filter(visivel);
  const medir = () => {
    const base = lista.getBoundingClientRect();
    return new Map(itens().map((item) => {
      const { left, top } = item.getBoundingClientRect();
      return [item, { x: left - base.left, y: top - base.top }];
    }));
  };
  let antes = null;
  let tween;

  // Guarda as posições logo antes de a pessoa mexer no filtro ou na busca (captura, antes do front).
  const guardar = () => {
    if (tween?.isActive()) {
      if (tween.time() < 0.05) return; // "change" logo depois de "input": é o mesmo gesto
      tween.progress(1);
    }
    antes = medir();
  };
  const secao = lista.closest('section') ?? document;
  ['input', 'change', 'click'].forEach((evento) => secao.addEventListener(evento, guardar, { capture: true, signal }));

  document.addEventListener('willcare:layout', () => {
    if (!antes) return;
    const depois = medir();
    const novos = [];
    const mudados = [];
    depois.forEach((lugar, item) => {
      if (!antes.has(item)) return novos.push(item);
      const x = antes.get(item).x - lugar.x; // no computador são duas colunas
      const y = antes.get(item).y - lugar.y;
      const distancia = Math.hypot(x, y);
      if (distancia < 1) return undefined;
      // Longe demais para o olho acompanhar: aparece no lugar, sem atravessar a tela.
      return distancia > 360 ? novos.push(item) : mudados.push([item, { x, y }]);
    });
    antes = null;
    if (!novos.length && !mudados.length) return;
    const duration = computador ? 0.22 : 0.12;
    tween = gsap.timeline({ defaults: { duration, ease: 'power2.out' } });
    if (computador) {
      mudados.forEach(([item, de]) => tween.fromTo(item, de, { x: 0, y: 0, clearProps: 'transform' }, 0));
    }
    if (novos.length) tween.fromTo(novos, { opacity: 0 }, { opacity: 1, clearProps: 'opacity' }, 0);
  }, { signal });
}

/* Empresas: a linha no centro da tela acende; o visual está em animacoes.css. */
export function linhasEmpresas({ computador }) {
  const quadro = gancho('linhas-empresas');
  if (!quadro || !computador) return;
  const linhas = [...quadro.children];
  linhas.forEach((linha) => {
    linha.classList.add('linha-observada');
    ScrollTrigger.create({ trigger: linha, start: 'top 55%', end: 'bottom 55%', toggleClass: 'linha-ativa' });
  });
  return () => linhas.forEach((linha) => linha.classList.remove('linha-observada', 'linha-ativa'));
}

/* Como contratar: a fita se desenha com a rolagem e a folha abre a partir da haste. */
export function fitaEtapas({ computador }) {
  const secao = gancho('fita-etapas');
  if (!secao) return;
  const fita = secao.querySelector('#etapas-fita, [data-parte="etapas-fita"]');
  const folha = secao.querySelector('#etapas-folha, [data-parte="etapas-folha"]');
  if (computador) {
    if (!fita || !visivel(fita)) return;
    const comprimento = fita.getTotalLength();
    const linha = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: fita.ownerSVGElement, start: 'top 92%', end: 'bottom 62%', scrub: 0.5 },
    });
    linha.fromTo(fita, { strokeDasharray: `${comprimento} ${comprimento + 40}`, strokeDashoffset: comprimento + 10 }, { strokeDashoffset: 0, duration: 1 }, 0);
    if (folha) {
      linha.fromTo(folha, { scale: 0, rotation: -24, svgOrigin: '1097 95' }, { scale: 1, rotation: 0, svgOrigin: '1097 95', duration: 0.18, ease: 'back.out(1.4)' }, 1);
    }
    // Cada passo chega quando a fita passa por cima dele.
    secao.querySelectorAll('.passos-lista > li').forEach((passo, i, todos) => {
      linha.fromTo(passo, { y: 32, opacity: 0.64 }, { y: 0, opacity: 1, duration: 0.24, ease: 'power2.out' }, 0.06 + i / todos.length);
    });
    return;
  }
  const vertical = secao.querySelector('[data-fita-vertical]');
  if (!vertical || !visivel(vertical)) return;
  const linha = gsap.timeline({
    defaults: { ease: 'none' },
    // O gatilho é o bloco, não a fita: encolhida, ela não teria altura para medir.
    scrollTrigger: { trigger: secao, start: 'top 70%', end: 'bottom 66%', scrub: true },
  });
  linha.fromTo(vertical, { scaleY: 0, transformOrigin: 'top center' }, { scaleY: 1, duration: 1 });
  const ponta = secao.querySelector('[data-fita-folha]');
  if (ponta) linha.fromTo(ponta, { scale: 0, transformOrigin: 'top left' }, { scale: 1, duration: 0.1 });
}

/* Formulário: a etapa entra pelo lado para onde a pessoa está indo. */
export function etapaFormulario({ computador, signal }) {
  document.addEventListener('willcare:etapa', ({ detail }) => {
    const painel = detail?.painel;
    if (!(painel instanceof Element)) return;
    const volta = detail.sentido === 'voltar' || Number(detail.sentido) < 0;
    gsap.fromTo(
      painel,
      { opacity: 0, x: computador ? (volta ? -24 : 24) : 0 },
      { opacity: 1, x: 0, duration: computador ? 0.42 : 0.22, ease: computador ? 'expo.out' : 'power1.out', overwrite: true, clearProps: 'opacity,transform' },
    );
  }, { signal });
}

/* Pedido registrado: a fita em W se desenha uma vez. */
export function confirmacao({ computador, signal }) {
  let desenho;
  document.addEventListener('willcare:confirmacao', ({ detail }) => {
    const painel = detail?.painel;
    const svg = painel?.querySelector?.('[data-anima="confirmacao"] svg, svg[data-anima="confirmacao"], svg');
    if (!svg) return;
    desenho?.kill();
    desenho?.desfazer?.();
    desenho = desenharEmblema(svg, { duracao: computador ? 1.6 : 1, fundo: 0 });
  }, { signal });
  return () => desenho?.desfazer?.();
}
