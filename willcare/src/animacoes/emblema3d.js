/* Emblema da abertura como peça de metal. Carregado sob demanda, só no computador.
   O SVG do HTML continua no lugar: ele é o que se vê antes, e volta se algo falhar. */
import {
  Box2,
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  VSMShadowMap,
  WebGLRenderer,
} from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { gsap } from 'gsap';
import desenho from '../../public/marca/emblema.svg?raw';
import { criarFolego, esperarVista } from './folego.js';
import { criarEstudio, criarMetal } from './metal.js';

// Medidas nas unidades do SVG (viewBox 0 0 400 420).
const LARGURA = 400;
const ALTURA = 420;
const PROFUNDIDADE = 16;
const CHANFRO = 2;
const SEGMENTOS = 10; // por curva do SVG
const DISTANCIA = 1150; // câmera longe: perspectiva discreta, como a foto do logo
const FOLGA = 0.16; // área extra em volta para o giro e a sombra não serem cortados

const SOMBRA = 0.55;

const GRAU = Math.PI / 180;
const INCLINACAO_Y = 8 * GRAU;
const INCLINACAO_X = 5 * GRAU;
const GIRO_ENTRADA = -50 * GRAU;
const GIRO_SAIDA = 25 * GRAU;

/* Nas tampas a normal abre um pouco para fora, como num emblema levemente abaulado: é o que faz a
   luz correr pela peça. Nas laterais, normais suavizadas dentro de cada curva e vivas nos cantos. */
async function acertarNormais(geometria, folego) {
  const posicao = geometria.attributes.position;
  const normal = new Float32Array(posicao.count * 3);
  const vizinhos = new Map();
  const chave = (i) =>
    `${Math.round(posicao.getX(i) * 50)},${Math.round(posicao.getY(i) * 50)},${Math.round(posicao.getZ(i) * 50)}`;
  const faces = geometria.attributes.normal; // geometria sem índice: normal por face

  for (const { start, count, materialIndex } of geometria.groups) {
    for (let i = start; i < start + count; i += 1) {
      if (i % 256 === 0 && folego.acabou()) await folego.tomar();
      if (materialIndex === 0) {
        const nx = posicao.getX(i) * 0.0007;
        const ny = posicao.getY(i) * 0.0007;
        const n = Math.hypot(nx, ny, 1);
        normal.set([nx / n, ny / n, Math.sign(faces.getZ(i)) / n], i * 3);
      } else {
        const k = chave(i);
        if (!vizinhos.has(k)) vizinhos.set(k, []);
        vizinhos.get(k).push(i);
      }
    }
  }

  const vinco = Math.cos(38 * GRAU);
  for (const lista of vizinhos.values()) {
    if (folego.acabou()) await folego.tomar();
    lista.forEach((i) => {
      const [ax, ay, az] = [faces.getX(i), faces.getY(i), faces.getZ(i)];
      let [x, y, z] = [0, 0, 0];
      lista.forEach((j) => {
        const [bx, by, bz] = [faces.getX(j), faces.getY(j), faces.getZ(j)];
        if (ax * bx + ay * by + az * bz >= vinco) {
          x += bx;
          y += by;
          z += bz;
        }
      });
      const n = Math.hypot(x, y, z) || 1;
      normal.set([x / n, y / n, z / n], i * 3);
    });
  }
  geometria.setAttribute('normal', new BufferAttribute(normal, 3));
}

/* Uma geometria só: um único desenho por quadro. Os grupos guardam quem é tampa e quem é lateral. */
function juntar(partes) {
  const inteira = new BufferGeometry();
  for (const [nome, itens] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const total = partes.reduce((soma, p) => soma + p.attributes[nome].array.length, 0);
    const valores = new Float32Array(total);
    let inicio = 0;
    partes.forEach((p) => { valores.set(p.attributes[nome].array, inicio); inicio += p.attributes[nome].array.length; });
    inteira.setAttribute(nome, new BufferAttribute(valores, itens));
  }
  let vertices = 0;
  partes.forEach((p) => {
    p.groups.forEach((g) => inteira.addGroup(vertices + g.start, g.count, g.materialIndex));
    vertices += p.attributes.position.count;
  });
  return inteira;
}

/* Verdadeiro só quando o ponto está dentro do contorno e a mais de `margem` da borda. */
function enterrado({ contorno, limites }, x, y, margem = 2.2) {
  // Quase todos os triângulos estão longe da vizinha: a caixa responde sem percorrer o contorno.
  if (x < limites.min.x || x > limites.max.x || y < limites.min.y || y > limites.max.y) return false;
  let resposta = false;
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i, i += 1) {
    const a = contorno[i];
    const b = contorno[j];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (a.y > y !== b.y > y && x < (dx * (y - a.y)) / dy + a.x) resposta = !resposta;
    const t = MathUtils.clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    if (Math.hypot(a.x + t * dx - x, a.y + t * dy - y) < margem) return false;
  }
  return resposta;
}

/* Tira os chanfros e laterais que ficaram enterrados na parte vizinha: sem isso a emenda
   aparece como uma linha pontilhada na face. */
async function tirarEmendas(parte, vizinhas, folego) {
  const { position, normal, uv } = parte.attributes;
  const ficam = [];
  const grupos = [];
  for (const { start, count, materialIndex } of parte.groups) {
    const inicio = ficam.length;
    for (let i = start; i < start + count; i += 3) {
      if (i % 48 === 0 && folego.acabou()) await folego.tomar();
      const x = (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3;
      const y = (position.getY(i) + position.getY(i + 1) + position.getY(i + 2)) / 3;
      if (materialIndex === 0 || !vizinhas.some((v) => enterrado(v, x, y))) ficam.push(i, i + 1, i + 2);
    }
    grupos.push([inicio, ficam.length - inicio, materialIndex]);
  }
  [['position', position], ['normal', normal], ['uv', uv]].forEach(([nome, atributo]) => {
    const n = atributo.itemSize;
    const novo = new Float32Array(ficam.length * n);
    ficam.forEach((de, para) => { for (let k = 0; k < n; k += 1) novo[para * n + k] = atributo.array[de * n + k]; });
    parte.setAttribute(nome, new BufferAttribute(novo, n));
  });
  parte.clearGroups();
  grupos.forEach((g) => parte.addGroup(...g));
}

async function criarGeometria(folego) {
  const caminhos = new SVGLoader().parse(desenho).paths.map((caminho) => {
    const { node } = caminho.userData;
    const formas = caminho.toShapes();
    const contorno = formas[0].getPoints(SEGMENTOS);
    return {
      formas,
      contorno,
      limites: new Box2().setFromPoints(contorno),
      // Fita, folha e anel se atravessam no mesmo plano, como uma peça fundida.
      fundida: node.id === 'anel' || node.id === 'folha' || node.parentNode.id === 'fita',
    };
  });
  const partes = [];
  for (const { formas, fundida } of caminhos) {
    if (folego.acabou()) await folego.tomar();
    const parte = new ExtrudeGeometry(formas, {
      depth: PROFUNDIDADE,
      bevelThickness: CHANFRO,
      bevelSize: 1.4,
      bevelOffset: -1.4,
      bevelSegments: 3,
      curveSegments: SEGMENTOS,
    });
    if (fundida) {
      await tirarEmendas(parte, caminhos.filter((c) => c.fundida && c.formas !== formas), folego);
    }
    partes.push(parte);
  }
  const geometria = juntar(partes);
  partes.forEach((parte) => parte.dispose());
  // Centro do viewBox na origem; meia-volta em X porque o eixo y do SVG aponta para baixo.
  geometria.translate(-LARGURA / 2, -ALTURA / 2, -PROFUNDIDADE / 2);
  geometria.rotateX(Math.PI);
  await acertarNormais(geometria, folego);
  geometria.clearGroups();
  return geometria;
}

/**
 * Monta o emblema 3D sobre o SVG já presente no contêiner.
 * @param {HTMLElement} conteiner elemento [data-emblema]
 * @param {{ entrada?: boolean, sinal?: AbortSignal }} [opcoes]
 *   entrada: faz a coreografia de chegada; sinal: cancelado, interrompe a montagem no meio
 * @returns {Promise<{ destruir: () => void, definirProgresso: (p: number) => void }>}
 */
export async function montarEmblema3D(conteiner, { entrada = true, sinal } = {}) {
  const svg = conteiner.querySelector('svg');

  // O cálculo vem antes do WebGL e em pedaços: inteiro, parava a página por cerca de 0,4 s.
  const folego = criarFolego(sinal);
  const geometria = await criarGeometria(folego);
  const metal = await criarMetal(folego);
  await esperarVista(conteiner, sinal); // a pessoa pode ter rolado enquanto isso: sem placa de vídeo à toa
  await folego.tomar();

  const renderizador = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  const tela = renderizador.domElement;
  const encerrar = new AbortController();
  const { signal } = encerrar;

  renderizador.toneMapping = NeutralToneMapping;
  renderizador.toneMappingExposure = 1;
  renderizador.shadowMap.enabled = true;
  renderizador.shadowMap.type = VSMShadowMap;
  renderizador.setClearColor(0x000000, 0);
  // Conferir cada programa obriga o navegador a esperar a placa de vídeo; só interessa ao desenvolver.
  renderizador.debug.checkShaderErrors = import.meta.env.DEV;

  /* ---------- Cena ---------- */
  const cena = new Scene();
  const camera = new PerspectiveCamera(20, LARGURA / ALTURA, 700, 1600);
  const planoFrontal = PROFUNDIDADE / 2;
  camera.position.z = planoFrontal + DISTANCIA;

  const estudio = criarEstudio(renderizador);
  cena.environment = estudio.textura;

  metal.escovado.anisotropy = Math.min(8, renderizador.capabilities.getMaxAnisotropy());
  const peca = new Mesh(geometria, metal.material);
  peca.castShadow = true;

  // A sombra cai num plano invisível colado atrás da peça: é o que a prende ao grafite da página.
  const chao = new Mesh(new PlaneGeometry(1200, 1200), new ShadowMaterial({ color: 0x07090b, opacity: SOMBRA }));
  chao.position.z = -PROFUNDIDADE / 2 - CHANFRO - 2;
  chao.receiveShadow = true;

  const emblema = new Group();
  emblema.add(peca, chao);
  cena.add(emblema);

  // Luz principal de cima e da esquerda, como na foto do logo.
  const luz = new DirectionalLight(0xfff4e0, 0.25);
  luz.position.set(-280, 420, 900);
  luz.castShadow = true;
  luz.shadow.mapSize.set(1024, 1024);
  luz.shadow.radius = 12;
  luz.shadow.blurSamples = 16;
  luz.shadow.bias = -0.0006;
  luz.shadow.normalBias = 0.6;
  Object.assign(luz.shadow.camera, { left: -270, right: 270, top: 270, bottom: -270, near: 600, far: 1500 });
  cena.add(luz);

  /* ---------- Enquadramento: a face da frente cai exatamente sobre o SVG ---------- */
  Object.assign(tela.style, { position: 'absolute', opacity: '0', pointerEvents: 'none', maxWidth: 'none' });
  tela.setAttribute('aria-hidden', 'true');
  tela.dataset.emblemaTela = '';
  if (getComputedStyle(conteiner).position === 'static') conteiner.style.position = 'relative';

  let densidadeMaxima = 2;
  function enquadrar() {
    const area = svg?.getBoundingClientRect() ?? conteiner.getBoundingClientRect();
    const base = conteiner.getBoundingClientRect();
    if (!area.width || !area.height) return;
    // O SVG usa "meet": a escala é a do lado que limita.
    const escala = Math.min(area.width / LARGURA, area.height / ALTURA);
    // A folga lateral não passa da borda da janela, para nunca criar rolagem horizontal.
    const sobra = document.documentElement.clientWidth - area.right;
    const folgaX = Math.max(0, Math.min(area.width * FOLGA, sobra));
    const folgaY = area.height * FOLGA;
    const largura = area.width + folgaX * 2;
    const altura = area.height + folgaY * 2;
    renderizador.setPixelRatio(Math.min(window.devicePixelRatio || 1, densidadeMaxima));
    renderizador.setSize(largura, altura);
    tela.style.left = `${area.left - base.left - folgaX}px`;
    tela.style.top = `${area.top - base.top - folgaY}px`;
    camera.aspect = largura / altura;
    camera.fov = (2 * Math.atan(altura / escala / 2 / DISTANCIA)) / GRAU;
    camera.updateProjectionMatrix();
  }

  /* ---------- Movimento ---------- */
  const pose = { giro: 0, tombo: 0, recuo: 0, sombra: 1 }; // conduzida pela entrada
  const ponteiro = { x: 0, y: 0, alvoX: 0, alvoY: 0 };
  let progresso = 0;
  let naTela = true;
  let quadroPedido = 0;
  let anterior = 0;
  let destruido = false;
  let chegada;
  let seguido = false; // o quadro anterior foi logo antes deste
  let quieto = false;
  const ritmo = [];

  function desenhar() {
    emblema.rotation.y = pose.giro + ponteiro.x * INCLINACAO_Y + progresso * GIRO_SAIDA;
    emblema.rotation.x = pose.tombo + ponteiro.y * INCLINACAO_X;
    emblema.position.z = pose.recuo;
    chao.material.opacity = SOMBRA * pose.sombra;
    renderizador.render(cena, camera);
  }

  // Computador fraco: primeiro menos pixels; se ainda assim pesar, a peça fica parada de frente.
  function avaliarRitmo(intervalo) {
    ritmo.push(intervalo);
    if (ritmo.length < 12) return;
    // Mediana, para um engasgo isolado (compilar a sombra, por exemplo) não contar.
    const tipico = ritmo.splice(0).sort((a, b) => a - b)[6];
    if (tipico > 40 && densidadeMaxima > 1) {
      densidadeMaxima = 1;
      enquadrar();
    } else if (tipico > 140) {
      quieto = true;
      progresso = 0;
      ponteiro.alvoX = 0;
      ponteiro.alvoY = 0;
      chegada?.progress(1);
    }
  }

  function quadro(agora) {
    quadroPedido = 0;
    if (seguido) avaliarRitmo(agora - anterior);
    const passo = Math.min((agora - anterior) / 1000, 0.05);
    anterior = agora;
    ponteiro.x = MathUtils.damp(ponteiro.x, ponteiro.alvoX, 5, passo);
    ponteiro.y = MathUtils.damp(ponteiro.y, ponteiro.alvoY, 5, passo);
    const falta = Math.abs(ponteiro.x - ponteiro.alvoX) + Math.abs(ponteiro.y - ponteiro.alvoY);
    desenhar();
    seguido = false;
    if (falta > 0.002) pedirQuadro();
    seguido = quadroPedido !== 0 || chegada?.isActive() === true;
  }

  // Só existe quadro quando algo mudou; parado, o emblema não gasta nada.
  function pedirQuadro() {
    if (quadroPedido || destruido || !naTela || document.hidden) return;
    quadroPedido = requestAnimationFrame(quadro);
  }

  window.addEventListener('pointermove', (evento) => {
    if (!naTela || quieto || evento.pointerType === 'touch') return;
    const r = conteiner.getBoundingClientRect();
    const meiaLargura = window.innerWidth / 2;
    const meiaAltura = window.innerHeight / 2;
    ponteiro.alvoX = MathUtils.clamp((evento.clientX - (r.left + r.width / 2)) / meiaLargura, -1, 1);
    ponteiro.alvoY = MathUtils.clamp((evento.clientY - (r.top + r.height / 2)) / meiaAltura, -1, 1);
    pedirQuadro();
  }, { passive: true, signal });
  document.documentElement.addEventListener('pointerleave', () => {
    ponteiro.alvoX = 0;
    ponteiro.alvoY = 0;
    pedirQuadro();
  }, { signal });
  document.addEventListener('visibilitychange', pedirQuadro, { signal });

  const observadorTela = new IntersectionObserver(([item]) => {
    naTela = item.isIntersecting;
    if (naTela) pedirQuadro();
  }, { rootMargin: '80px' });
  const observadorTamanho = new ResizeObserver(() => {
    if (destruido) return;
    enquadrar();
    if (!naTela || document.hidden) return;
    desenhar(); // mudar o tamanho apaga o canvas: redesenha na mesma hora, sem piscar
  });

  function destruir() {
    if (destruido) return;
    destruido = true;
    encerrar.abort();
    chegada?.kill();
    cancelAnimationFrame(quadroPedido);
    observadorTela.disconnect();
    observadorTamanho.disconnect();
    if (svg) svg.style.visibility = '';
    tela.remove();
    geometria.dispose();
    chao.geometry.dispose();
    chao.material.dispose();
    metal.descartar();
    estudio.descartar();
    luz.dispose();
    renderizador.dispose();
    if (!renderizador.getContext().isContextLost()) renderizador.forceContextLoss();
  }

  // Sem placa de vídeo no meio do caminho: volta ao SVG e desmonta tudo.
  tela.addEventListener('webglcontextlost', (evento) => {
    evento.preventDefault();
    destruir();
  }, { signal });

  /* ---------- Primeiro quadro e troca ---------- */
  try {
    await folego.tomar();
    await renderizador.compileAsync(cena, camera);
    await folego.tomar();
    desenhar(); // ensaio na tela pequena e fora da página: prepara a sombra
    await folego.tomar();
    if (destruido) throw new Error('Emblema desmontado durante a montagem');
    conteiner.append(tela);
    enquadrar();
    desenhar();
  } catch (erro) {
    destruir();
    throw erro;
  }
  observadorTela.observe(conteiner);
  observadorTamanho.observe(conteiner);

  const esconderSvg = () => { if (svg && !destruido) svg.style.visibility = 'hidden'; };
  chegada = gsap.timeline({ onUpdate: pedirQuadro });
  // A silhueta é a mesma: o desenho chapado vira metal no próprio lugar…
  chegada.to(tela, { opacity: 1, duration: 0.35, ease: 'none' }).call(esconderSvg);
  if (entrada && window.scrollY < 80) {
    // …a peça se solta, mostra a espessura de lado e volta para assentar de frente.
    chegada
      .to(pose, { sombra: 0, duration: 0.3, ease: 'power2.in' }, '-=0.05')
      .to(pose, { giro: GIRO_ENTRADA, tombo: 4 * GRAU, recuo: 40, duration: 0.55, ease: 'power2.inOut' }, '<')
      .to(pose, { giro: 0, tombo: 0, duration: 1.35, ease: 'expo.out' })
      .to(pose, { recuo: 0, duration: 0.9, ease: 'power3.out' }, '<')
      .to(pose, { sombra: 1, duration: 0.7, ease: 'power2.out' }, '<0.3');
  }

  return {
    destruir,
    definirProgresso(p) {
      const novo = MathUtils.clamp(p, 0, 1);
      if (novo === progresso || quieto) return;
      progresso = novo;
      pedirQuadro();
    },
  };
}
