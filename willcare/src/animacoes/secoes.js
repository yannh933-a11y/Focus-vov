/* Um módulo por gancho data-anima (DESIGN.md, seção 6).
   Cada função recebe { computador } e pode devolver uma limpeza. Se o elemento não existe, não faz nada.
   Tweens e ScrollTriggers são revertidos pelo gsap.matchMedia em index.js. */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { desenharEmblema, mascararComTraco, tracar } from './emblema-traco.js';

const gancho = (nome) => document.querySelector(`[data-anima="${nome}"]`);
const visivel = (elemento) => elemento.getClientRects().length > 0;

/* Prepara um traço para ser desenhado. A parte do caminho que fica fora da janela não conta:
   o desenho começa na borda visível. Os valores são funções para refazer a conta ao redimensionar. */
function traco(caminho) {
  const total = caminho.getTotalLength();
  // Percorrer o caminho é caro: guarda os pontos e, ao redimensionar, só refaz a projeção na tela.
  const pontos = [];
  const inicioVisivel = () => {
    const matriz = caminho.getScreenCTM();
    const largura = document.documentElement.clientWidth;
    if (!matriz) return 0;
    for (let i = 0, d = 0; d < total; i += 1, d += 20) {
      pontos[i] ??= caminho.getPointAtLength(d);
      const { x } = pontos[i].matrixTransform(matriz);
      if (x > -20 && x < largura + 20) return d;
    }
    return 0;
  };
  return [
    // Folga de 10 no vão: sem ela sobra um risquinho na ponta antes de começar.
    { strokeDasharray: `${total} ${total + 40}`, strokeDashoffset: () => total + 10 - inicioVisivel() },
    { strokeDashoffset: 0 },
  ];
}

const jaPassou = (elemento) => elemento.getBoundingClientRect().bottom < 0;

/* A folha branca sobe ao encontro da pessoa durante a primeira rolagem. */
export function folhaAcesso({ computador }) {
  const folha = gancho('folha-acesso');
  if (!folha || !computador) return;
  gsap.fromTo(folha, { y: 48 }, {
    y: 0,
    ease: 'none',
    scrollTrigger: { start: 0, end: () => Math.max(1, window.innerHeight * 0.4), scrub: true, invalidateOnRefresh: true },
  });
}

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

/* Farmácia: a fita entra pela borda da tela, contorna meia cápsula, e a outra metade se enche. */
export function capsula({ computador }) {
  const svg = gancho('capsula');
  if (!svg || !computador || jaPassou(svg)) return;
  const linha = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: svg, start: 'top 85%', end: 'center 66%', scrub: 0.5, invalidateOnRefresh: true },
  });
  const [de, para] = traco(svg.querySelector('[data-fita]'));
  linha.fromTo(svg.querySelector('[data-fita]'), de, { ...para, duration: 0.72 }, 0);
  const [vazia, cheia] = traco(svg.querySelector('[data-enche]'));
  linha.fromTo(svg.querySelector('[data-enche]'), { ...vazia, strokeDashoffset: parseFloat(vazia.strokeDasharray) + 10 }, { ...cheia, duration: 0.3 }, 0.7);
}

/* Vantagens: a fita contorna o ingresso, cruza sobre si mesma e termina em folha, como no logo. */
export function ingresso({ computador }) {
  const svg = gancho('ingresso');
  if (!svg || !computador || jaPassou(svg)) return;
  const parte = (nome) => svg.querySelector(`[data-${nome}]`);
  const linha = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: svg, start: 'top 88%', end: 'center 64%', scrub: 0.5, invalidateOnRefresh: true },
  });
  const desenhar = (nome, duration, quando) => {
    const [de, para] = traco(parte(nome));
    linha.fromTo(parte(nome), de, { ...para, duration }, quando);
  };
  desenhar('fita', 0.76, 0);
  linha.fromTo(parte('picote'), { opacity: 0 }, { opacity: 1, duration: 0.14 }, 0.6);
  desenhar('haste', 0.1, 0.76);
  desenhar('vao', 0.05, 0.79);
  const svgOrigin = '22 -48';
  linha.fromTo(parte('ponta'), { scale: 0, rotation: -28, svgOrigin }, { scale: 1, rotation: 0, svgOrigin, duration: 0.16, ease: 'back.out(1.3)' }, 0.85);
}

/* Os fios da tabela crescem da esquerda, um após o outro. São cópias por cima; no fim voltam os originais. */
export function tabelaFarmacia({ computador }) {
  const tabela = gancho('tabela-farmacia');
  if (!tabela || !computador || jaPassou(tabela)) return;
  const linhas = [...tabela.querySelectorAll('tr, li, [data-linha-tabela]')].filter(visivel);
  if (!linhas.length) return;

  const lerFio = (linha, lado) => {
    for (const elemento of [linha, ...linha.children]) {
      const estilo = getComputedStyle(elemento);
      const espessura = parseFloat(estilo[`border${lado}Width`]);
      if (espessura > 0 && estilo[`border${lado}Style`] !== 'none') return { espessura, cor: estilo[`border${lado}Color`] };
    }
    return null;
  };
  const fios = linhas.flatMap((linha) => ['Top', 'Bottom'].map((lado) => ({ linha, lado, ...lerFio(linha, lado) }))).filter((f) => f.espessura);
  if (!fios.length) return;

  let camada;
  const limpar = () => {
    tabela.classList.remove('fios-ocultos');
    camada?.remove();
    camada = null;
  };
  tabela.classList.add('fios-ocultos');

  ScrollTrigger.create({
    trigger: tabela,
    start: 'top 78%',
    once: true,
    onEnter: () => {
      camada = document.createElement('div');
      camada.setAttribute('aria-hidden', 'true');
      Object.assign(camada.style, { position: 'absolute', left: 0, top: 0, width: 0, height: 0 });
      document.body.append(camada);
      const origem = camada.getBoundingClientRect();
      const vistos = new Set();
      const riscos = fios.flatMap(({ linha, lado, espessura, cor }) => {
        const r = linha.getBoundingClientRect();
        const y = lado === 'Top' ? r.top : r.bottom - espessura;
        const chave = Math.round(y);
        if (vistos.has(chave) || vistos.has(chave - 1) || vistos.has(chave + 1)) return [];
        vistos.add(chave);
        const risco = document.createElement('span');
        risco.className = 'fio-animado';
        Object.assign(risco.style, {
          left: `${r.left - origem.left}px`,
          top: `${y - origem.top}px`,
          width: `${r.width}px`,
          height: `${espessura}px`,
          background: cor,
        });
        camada.append(risco);
        return [risco];
      });
      gsap.from(riscos, { scaleX: 0, duration: 0.9, stagger: 0.06, ease: 'expo.out', onComplete: limpar });
    },
  });
  return limpar;
}

/* As palavras ganham força conforme a leitura avança. Nunca ficam abaixo do contraste mínimo. */
export function fraseVantagens({ computador }) {
  const frase = gancho('frase-vantagens');
  if (!frase || !computador) return;
  const original = [...frase.childNodes].map((no) => no.cloneNode(true));
  const palavras = [];
  const caminhar = (no) => {
    [...no.childNodes].forEach((filho) => {
      if (filho.nodeType === Node.ELEMENT_NODE) return caminhar(filho);
      if (filho.nodeType !== Node.TEXT_NODE || !filho.data.trim()) return;
      const pedaco = document.createDocumentFragment();
      filho.data.split(/(\s+)/).forEach((texto) => {
        if (!texto.trim()) return pedaco.append(texto);
        const palavra = document.createElement('span');
        palavra.textContent = texto;
        palavras.push(palavra);
        pedaco.append(palavra);
      });
      filho.replaceWith(pedaco);
    });
  };
  caminhar(frase);
  gsap.set(palavras, { opacity: 0.64 });
  gsap.to(palavras, {
    opacity: 1,
    ease: 'none',
    duration: 0.3,
    stagger: 0.1,
    scrollTrigger: { trigger: frase, start: 'top 88%', end: 'bottom 72%', scrub: 0.3 },
  });
  return () => frase.replaceChildren(...original);
}

/* Assistência funerária: nenhum movimento, por respeito. A função existe para deixar a decisão explícita. */
export function funeraria() {}

/* Coberturas: ao filtrar, o que fica anda até o novo lugar e o que chega aparece. */
export function filtroCoberturas({ computador, signal }) {
  const lista = gancho('filtro-coberturas');
  if (!lista) return;
  const itens = () => [...lista.querySelectorAll('tbody tr, summary, .grupo-parceiro, .nota')].filter(visivel);
  const medir = () => {
    const base = lista.getBoundingClientRect().top;
    return new Map(itens().map((item) => [item, item.getBoundingClientRect().top - base]));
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
    depois.forEach((topo, item) => {
      if (!antes.has(item)) return novos.push(item);
      const distancia = antes.get(item) - topo;
      if (Math.abs(distancia) < 1) return undefined;
      // Longe demais para o olho acompanhar: aparece no lugar, sem atravessar a tela.
      return Math.abs(distancia) > 360 ? novos.push(item) : mudados.push([item, distancia]);
    });
    antes = null;
    if (!novos.length && !mudados.length) return;
    const duration = computador ? 0.22 : 0.12;
    tween = gsap.timeline({ defaults: { duration, ease: 'power2.out' } });
    if (computador) {
      mudados.forEach(([item, distancia]) => tween.fromTo(item, { y: distancia }, { y: 0, clearProps: 'transform' }, 0));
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
