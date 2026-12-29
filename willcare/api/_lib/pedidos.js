// Protocolo e planilha dos pedidos.
import { randomInt } from 'node:crypto';
import { BENEFICIOS, PERFIS } from '../../shared/catalogo.js';
import { STATUS, formatarWhatsApp } from '../../shared/validacao.js';

// Sem letras e números que se confundem ao ler ou ditar: 0/O, 1/I/L, 5/S, 2/Z, 8/B.
const ALFABETO = '23456789ACDEFGHJKMNPQRTUVWXY';
const FUSO = 'America/Sao_Paulo';

export function gerarProtocolo(data = new Date()) {
  const ano = new Intl.DateTimeFormat('en-US', { timeZone: FUSO, year: 'numeric' }).format(data);
  return `WC-${ano}-${Array.from({ length: 6 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('')}`;
}

export const protocoloValido = (texto) => typeof texto === 'string' && /^WC-\d{4}-[2-9A-Z]{6}$/.test(texto);

const nomeDe = (lista, id) => lista.find((i) => i.id === id)?.nome ?? id;
const dataHora = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: FUSO }).replace(',', '') : '');

const COLUNAS = [
  ['Protocolo', (i) => i.protocolo],
  ['Data', (i) => dataHora(i.criadoEm)],
  ['Status', (i) => nomeDe(STATUS, i.status)],
  ['Status alterado em', (i) => dataHora(i.atualizadoEm)],
  ['Para quem', (i) => nomeDe(PERFIS, i.perfil)],
  ['Benefícios', (i) => i.beneficios.map((id) => nomeDe(BENEFICIOS, id)).join(', ')],
  ['Pessoas', (i) => i.vidas],
  ['Nome', (i) => i.nome],
  ['WhatsApp', (i) => formatarWhatsApp(i.whatsapp)],
  ['E-mail', (i) => i.email],
  ['Cidade', (i) => i.cidade],
  ['UF', (i) => i.uf],
  ['Empresa', (i) => i.empresa],
  ['Mensagem', (i) => i.mensagem],
];

function celula(valor) {
  let texto = String(valor ?? '');
  // O apóstrofo impede que o Excel execute como fórmula algo escrito por um visitante.
  if (/^\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/.test(texto)) texto = `'${texto}`;
  return `"${texto.replaceAll('"', '""')}"`;
}

// BOM e ponto e vírgula fazem o Excel em português abrir com acentos e colunas certas.
export const gerarCsv = (itens) =>
  `\uFEFF${[COLUNAS.map(([titulo]) => celula(titulo)), ...itens.map((i) => COLUNAS.map(([, ler]) => celula(ler(i))))]
    .map((linha) => linha.join(';')).join('\r\n')}\r\n`;
