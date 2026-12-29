// Protocolo e planilha dos pedidos.
import { createHash } from 'node:crypto';
import { BENEFICIOS, PERFIS } from '../../shared/catalogo.js';
import { STATUS, formatarWhatsApp } from '../../shared/validacao.js';

// Sem letras e números que se confundem ao ler ou ditar: 0/O, 1/I/L, 5/S, 2/Z, 8/B.
const ALFABETO = '23456789ACDEFGHJKMNPQRTUVWXY';
const FUSO = 'America/Sao_Paulo';

const anoDe = (instante) => new Intl.DateTimeFormat('en-US', { timeZone: FUSO, year: 'numeric' }).format(instante);
const resumo = (texto) => createHash('sha256').update(texto).digest();

// Guardada no pedido para reconhecer a repetição do mesmo envio. Some junto com ele na exclusão.
export const marcaDoEnvio = (envio) => resumo(`marca:${envio}`).toString('hex').slice(0, 32);
export const semMarca = ({ marca, ...item }) => item;

// O protocolo nasce do envio, um UUID sorteado que só aquele navegador conhece. O mesmo envio dá sempre o mesmo
// protocolo, então a gravação exclusiva do pedido já impede duplicatas, sem outra chave para guardar ou expirar.
// Se dois envios diferentes caírem no mesmo protocolo, a próxima opção resolve. `podeCriar` é falso para o ano
// anterior, consultado só para achar um pedido feito pouco antes da virada.
export function* protocolosDoEnvio(envio, agora = Date.now()) {
  const ano = anoDe(agora);
  const anoAntes = anoDe(agora - 24 * 60 * 60 * 1000);
  for (let opcao = 0; opcao < 5; opcao += 1) {
    let numero = resumo(`protocolo:${opcao}:${envio}`).readUIntBE(0, 6); // 2^48, folga ampla sobre 28^6
    let codigo = '';
    while (codigo.length < 6) {
      codigo += ALFABETO[numero % ALFABETO.length];
      numero = Math.floor(numero / ALFABETO.length);
    }
    if (anoAntes !== ano) yield { protocolo: `WC-${anoAntes}-${codigo}`, podeCriar: false };
    yield { protocolo: `WC-${ano}-${codigo}`, podeCriar: true };
  }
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
