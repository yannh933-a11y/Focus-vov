// Confere os preços do catálogo antes de construir o site: um valor digitado errado não pode ir ao ar.
import { BENEFICIOS } from '../../../shared/catalogo.js';

const valido = (preco) => preco === null || (Number.isFinite(preco) && preco > 0);
const comoEsta = (preco) => (typeof preco === 'string' ? `'${preco}'` : String(preco));

export function conferirPrecos(beneficios = BENEFICIOS) {
  const errados = beneficios.filter((b) => !valido(b.precoMensal));
  if (!errados.length) return;
  const erro = new Error([
    'Preço escrito errado em shared/catalogo.js. O site não foi construído.',
    ...errados.map((b) => `- ${b.nome}: está precoMensal: ${comoEsta(b.precoMensal)}`),
    'Escreva só o número, com ponto e sem aspas, como precoMensal: 49.90 (para mil e duzentos, 1200).',
    'Se ainda não houver preço, escreva precoMensal: null.',
  ].join('\n'));
  erro.stack = erro.message; // quem edita o preço não precisa ver a pilha de chamadas
  throw erro;
}
