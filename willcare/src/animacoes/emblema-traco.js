/* Traço: desenha uma forma preenchida "por dentro", usando a linha central como máscara.
   Serve ao emblema no celular (e no computador sem 3D), ao anel de 24 horas e à confirmação. */
import { gsap } from 'gsap';
import tracos from '../../public/marca/emblema-traco.svg?raw';

const NS = 'http://www.w3.org/2000/svg';
// Espessuras medidas pelo design: cobrem 100% do preenchimento de cada parte.
const ESPESSURA = { anel: 20, losango: 24, cruz: 32, fita: 34, folha: 40 };
let serie = 0;
let modelo;

function linhasDe(parte) {
  modelo ??= new DOMParser().parseFromString(tracos, 'image/svg+xml');
  const origem = modelo.getElementById(parte);
  if (!origem) return [];
  return (origem.localName === 'path' ? [origem] : [...origem.querySelectorAll('path')]).map((p) => p.getAttribute('d'));
}

function espessuraDe(parte) {
  return ESPESSURA[parte.split('-')[0]] ?? 34;
}

const criar = (nome, atributos) => {
  const elemento = document.createElementNS(NS, nome);
  Object.entries(atributos).forEach(([chave, valor]) => elemento.setAttribute(chave, valor));
  return elemento;
};

/**
 * Cobre um elemento do SVG com uma máscara que se abre junto com o traço.
 * @param {SVGElement} alvo forma preenchida, no sistema de coordenadas do emblema
 * @param {string} parte id da parte em emblema-traco.svg ("anel", "fita-esquerda", "folha"...)
 * @param {number} fundo quanto da forma já se vê antes do traço (0 a 1)
 * @returns {{ linhas: SVGPathElement[], retirar: () => void }}
 */
export function mascararComTraco(alvo, parte, fundo = 0) {
  const svg = alvo.ownerSVGElement;
  const id = `traco-${(serie += 1)}`;
  const area = { x: -20, y: -20, width: 440, height: 460 };
  const mascara = criar('mask', { id, maskUnits: 'userSpaceOnUse', ...area });
  const base = criar('rect', { ...area, fill: '#fff', 'fill-opacity': fundo, stroke: 'none' });
  const linhas = linhasDe(parte).map((d) =>
    criar('path', {
      d,
      pathLength: 1,
      fill: 'none',
      stroke: '#fff',
      'stroke-width': espessuraDe(parte),
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'stroke-dasharray': '1 2',
      'stroke-dashoffset': 1,
      // Com ponta redonda, um traço de tamanho zero ainda pinta uma bolinha: fica oculto até começar.
      visibility: 'hidden',
    }),
  );
  mascara.append(base, ...linhas);
  svg.append(mascara);
  alvo.setAttribute('mask', `url(#${id})`);
  return {
    linhas,
    retirar() {
      alvo.removeAttribute('mask');
      mascara.remove();
    },
  };
}

/** Tween de um traço, do nada ao completo. Pode entrar em timeline ou ser preso à rolagem. */
export function tracar(linhas, opcoes = {}) {
  return gsap.fromTo(
    linhas,
    { attr: { 'stroke-dashoffset': 1 } },
    {
      attr: { 'stroke-dashoffset': 0 },
      ease: 'power2.inOut',
      ...opcoes,
      onUpdate() {
        this.targets().forEach((linha) => {
          linha.setAttribute('visibility', Number(linha.getAttribute('stroke-dashoffset')) < 0.999 ? 'visible' : 'hidden');
        });
      },
    },
  );
}

/* Ordem em que a mão faria: o anel, a fita que nasce dele, a folha, e a cruz por trás. */
const ORDEM = [
  ['anel', 0, 0.62],
  ['fita-esquerda', 0.3, 0.42],
  ['fita-direita', 0.36, 0.42],
  ['folha', 0.62, 0.34],
  ['cruz-topo', 0.5, 0.3],
  ['cruz-esquerda', 0.54, 0.3],
  ['cruz-direita', 0.58, 0.3],
  ['cruz-elo', 0.62, 0.16],
  ['cruz-base', 0.62, 0.3],
  ['losango', 0.76, 0.24],
];

/**
 * Desenha uma vez as partes do emblema presentes no SVG e devolve o SVG como estava.
 * @param {SVGSVGElement} svg partes identificadas por id ou data-parte
 * @param {{ duracao?: number, fundo?: number }} [opcoes]
 * @returns {gsap.core.Timeline & { desfazer?: () => void } | null}
 */
export function desenharEmblema(svg, { duracao = 1.4, fundo = 0.16 } = {}) {
  const mascaras = [];
  const presentes = ORDEM.map(([parte, inicio, tempo]) => {
    const alvo = svg.querySelector(`[data-parte="${parte}"]`) ?? svg.querySelector(`[id="${parte}"]`);
    return alvo && { alvo, parte, inicio, tempo };
  }).filter(Boolean);
  if (!presentes.length) return null;

  // Fundo gravado: uma cópia apagada, em grupo único para as emendas não ficarem mais claras.
  let gravura;
  if (fundo > 0) {
    gravura = criar('g', { opacity: fundo });
    presentes.forEach(({ alvo }) => {
      const copia = alvo.cloneNode(true);
      [copia, ...copia.querySelectorAll('[id]')].forEach((no) => no.removeAttribute('id'));
      gravura.append(copia);
    });
    svg.prepend(gravura);
  }

  const desfazer = () => {
    mascaras.splice(0).forEach((m) => m.retirar());
    gravura?.remove();
  };
  // Só parte do emblema (a fita, por exemplo): o desenho ocupa a duração inteira.
  const primeiro = Math.min(...presentes.map((p) => p.inicio));
  const ultimo = Math.max(...presentes.map((p) => p.inicio + p.tempo));
  const escala = duracao / (ultimo - primeiro);

  const linha = gsap.timeline({ onComplete: desfazer });
  presentes.forEach(({ alvo, parte, inicio, tempo }) => {
    const mascara = mascararComTraco(alvo, parte);
    mascaras.push(mascara);
    linha.add(tracar(mascara.linhas, { duration: tempo * escala, immediateRender: true }), (inicio - primeiro) * escala);
  });
  linha.desfazer = desfazer;
  return linha;
}
