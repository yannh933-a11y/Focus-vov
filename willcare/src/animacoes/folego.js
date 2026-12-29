/* Divide trabalho pesado em pedaços: entre um e outro, a página responde a toque, tecla e rolagem. */
const LIMITE = 8; // ms por pedaço: sobra metade de um quadro de 60 Hz

const ceder = () => globalThis.scheduler?.yield?.() ?? new Promise((seguir) => { setTimeout(seguir, 0); });

/**
 * Uso num laço: `if (folego.acabou()) await folego.tomar();`
 * @param {AbortSignal} [sinal] cancelado, `tomar()` lança e a montagem para ali
 */
export function criarFolego(sinal) {
  let inicio = performance.now();
  return {
    acabou: () => performance.now() - inicio > LIMITE,
    async tomar() {
      await ceder();
      sinal?.throwIfAborted();
      inicio = performance.now();
    },
  };
}

/* Espera a página sossegar, mas não para sempre. */
export const esperarSossego = (prazo = 1200) => new Promise((seguir) => {
  if ('requestIdleCallback' in window) requestIdleCallback(() => seguir(), { timeout: prazo });
  else setTimeout(seguir, 200);
});

/* Espera o elemento estar na tela (ou quase). Cancelado o sinal, lança. */
export const esperarVista = (elemento, sinal) => new Promise((seguir, desistir) => {
  const observador = new IntersectionObserver((itens) => {
    if (!itens.at(-1).isIntersecting) return;
    observador.disconnect();
    seguir();
  }, { rootMargin: '80px' });
  observador.observe(elemento);
  sinal?.addEventListener('abort', () => { observador.disconnect(); desistir(sinal.reason); }, { once: true });
});
