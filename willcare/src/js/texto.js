// Textos e números que o HTML construído e o site aberto escrevem do mesmo jeito.
export const SEM_PRECO = 'Valor na proposta';

const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const precoMensal = (valor) => `${reais.format(valor)}/mês`;

export const contar = (n) => `${n} ${n === 1 ? 'cobertura' : 'coberturas'}`;

export const semAcento = (texto) => texto.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
