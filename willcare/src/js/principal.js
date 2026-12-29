// Entrada do site. Cada parte cuida de um pedaço da página e desiste em silêncio se ele não existir.
import { iniciarAnimacoes } from '../animacoes/index.js';
import { iniciarCoberturas } from './coberturas.js';
import { iniciarNavegacao } from './navegacao.js';
import { iniciarPedido } from './pedido.js';

iniciarNavegacao();
iniciarCoberturas();
iniciarPedido();

// Uma falha no movimento não pode derrubar menu, filtro nem pedido.
try {
  Promise.resolve(iniciarAnimacoes()).catch((erro) => console.error('Animações desligadas:', erro));
} catch (erro) {
  console.error('Animações desligadas:', erro);
}
