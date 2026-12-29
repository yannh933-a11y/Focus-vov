/* Material e luz do emblema: latão escovado num estúdio desenhado para repetir a foto do logo.
   Tudo é gerado em código (nenhuma imagem para baixar). Só é carregado junto com o emblema 3D. */
import {
  BackSide,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  SphereGeometry,
  Vector2,
} from 'three';

/* Sorteio com semente: o escovado sai igual em toda visita. */
function criarSorteio(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Riscos finos e compridos, que se repetem sem emenda. Vermelho e verde guardam a normal;
   o verde também varia a rugosidade, então uma textura só serve aos dois mapas. */
async function criarTexturaEscovada(folego, lado = 512) {
  const sorteio = criarSorteio(1907);
  const altura = new Float32Array(lado * lado);
  const riscos = lado * 13;
  for (let i = 0; i < riscos; i += 1) {
    if (i % 64 === 0 && folego.acabou()) await folego.tomar();
    const y = Math.floor(sorteio() * lado);
    const inicio = Math.floor(sorteio() * lado);
    const comprimento = Math.floor(lado * (0.12 + sorteio() ** 2 * 0.7));
    const forca = (sorteio() - 0.5) * (sorteio() < 0.06 ? 2.2 : 0.8);
    for (let k = 0; k < comprimento; k += 1) {
      const suave = Math.sin((Math.PI * k) / comprimento);
      altura[y * lado + ((inicio + k) % lado)] += forca * suave;
    }
  }

  const dados = new Uint8Array(lado * lado * 4);
  const em = (x, y) => altura[((y + lado) % lado) * lado + ((x + lado) % lado)];
  for (let y = 0; y < lado; y += 1) {
    if (folego.acabou()) await folego.tomar();
    for (let x = 0; x < lado; x += 1) {
      const nx = (em(x - 1, y) - em(x + 1, y)) * 0.5;
      const ny = (em(x, y - 1) - em(x, y + 1)) * 0.5;
      const n = Math.hypot(nx, ny, 1);
      const i = (y * lado + x) * 4;
      dados[i] = ((nx / n) * 0.5 + 0.5) * 255;
      dados[i + 1] = ((ny / n) * 0.5 + 0.5) * 255;
      dados[i + 2] = ((1 / n) * 0.5 + 0.5) * 255;
      dados[i + 3] = 255;
    }
  }

  const textura = new DataTexture(dados, lado, lado, RGBAFormat);
  textura.wrapS = RepeatWrapping;
  textura.wrapT = RepeatWrapping;
  textura.minFilter = LinearMipmapLinearFilter;
  textura.magFilter = LinearFilter;
  textura.generateMipmaps = true;
  // A extrusão usa as unidades do SVG como coordenada: 1 repetição a cada 150 unidades,
  // riscos subindo para a direita como no logo.
  textura.repeat.set(1 / 150, 1 / 150);
  textura.rotation = -0.38;
  textura.needsUpdate = true;
  return textura;
}

/** @param {ReturnType<import('./folego.js').criarFolego>} folego */
export async function criarMetal(folego) {
  const escovado = await criarTexturaEscovada(folego);
  const material = new MeshStandardMaterial({
    color: new Color('#d8bd8a'),
    metalness: 1,
    roughness: 0.62, // multiplicado pelo mapa (média 0,5): cerca de 0,31
    roughnessMap: escovado,
    normalMap: escovado,
    normalScale: new Vector2(0.062, 0.062),
  });
  return { material, escovado, descartar: () => { escovado.dispose(); material.dispose(); } };
}

/* Estúdio: sala escura, painel grande e quente à direita (a borda direita do anel é a parte
   mais clara do logo), luz de teto à esquerda para o chanfro e rebatedor fraco embaixo. */
export function criarEstudio(renderizador) {
  const cena = new Scene();
  const descartaveis = [];

  const sala = new Mesh(new SphereGeometry(20, 24, 12), new MeshBasicMaterial({ side: BackSide }));
  sala.material.color.setRGB(0.2, 0.185, 0.165);
  cena.add(sala);
  descartaveis.push(sala);

  const painel = ({ azimute, elevacao, largura, altura, intensidade, cor = [1, 1, 1] }) => {
    const m = new Mesh(new PlaneGeometry(largura, altura), new MeshBasicMaterial());
    m.material.color.setRGB(...cor.map((c) => c * intensidade));
    const a = (azimute * Math.PI) / 180;
    const e = (elevacao * Math.PI) / 180;
    m.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(10);
    m.lookAt(0, 0, 0);
    cena.add(m);
    descartaveis.push(m);
  };

  painel({ azimute: 36, elevacao: 14, largura: 7, altura: 12, intensidade: 5.8, cor: [0.98, 1, 0.94] });
  painel({ azimute: -84, elevacao: 40, largura: 9, altura: 9, intensidade: 5 });
  painel({ azimute: -16, elevacao: 6, largura: 8, altura: 14, intensidade: 0.5, cor: [1, 0.95, 0.86] });

  const gerador = new PMREMGenerator(renderizador);
  const alvo = gerador.fromScene(cena, 0.03);
  gerador.dispose();
  descartaveis.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
  return { textura: alvo.texture, descartar: () => alvo.dispose() };
}
