// Regras do pedido de adesão. O mesmo arquivo roda no site (aviso imediato) e no back-end (decisão final).
import { BENEFICIOS, PERFIS } from './catalogo.js';

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

// Limites de tamanho, para o site usar também em maxlength.
export const LIMITES = { nome: 120, email: 254, cidade: 80, empresa: 120, mensagem: 600, vidas: 100000 };

export const STATUS = [
  { id: 'novo', nome: 'Novo' },
  { id: 'em_contato', nome: 'Em contato' },
  { id: 'termo_enviado', nome: 'Termo enviado' },
  { id: 'fechado', nome: 'Fechado' },
  { id: 'perdido', nome: 'Perdido' },
];

const DDDS = new Set(
  ('11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 ' +
    '61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99').split(' '),
);

// Devolve { numero } no formato 55 + DDD + número, ou { erro } explicando como corrigir.
function analisarWhatsApp(entrada) {
  const texto = typeof entrada === 'string' ? entrada.trim() : '';
  if (!texto) return { erro: 'Escreva seu WhatsApp com DDD. Exemplo: (31) 91234-5678.' };
  if (/\p{L}/u.test(texto)) return { erro: 'Use só números no WhatsApp, com DDD. Exemplo: (31) 91234-5678.' };

  let digitos = texto.replace(/\D/g, '');
  const internacional = texto.startsWith('+') || digitos.startsWith('00');
  digitos = digitos.replace(/^00/, '');
  if (internacional && !digitos.startsWith('55')) {
    return { erro: 'Atendemos números do Brasil. Escreva o DDD e o número, sem código de outro país.' };
  }
  // Com 10 ou 11 dígitos, "55" no começo é o DDD do Rio Grande do Sul, não o código do país.
  if (digitos.startsWith('55') && (internacional || digitos.length > 11)) digitos = digitos.slice(2);
  digitos = digitos.replace(/^0/, '');

  if (digitos.length === 8 || digitos.length === 9) {
    return { erro: 'Falta o DDD. Escreva os 2 números da sua região antes do WhatsApp. Exemplo: (31) 91234-5678.' };
  }
  if (digitos.length < 10) return { erro: 'Faltam números no WhatsApp. Escreva o DDD e o número completo.' };
  if (digitos.length > 11) return { erro: 'Há números demais no WhatsApp. Escreva só o DDD e o número.' };
  if (!DDDS.has(digitos.slice(0, 2))) return { erro: 'Esse DDD não existe. Confira os 2 primeiros números.' };

  const numero = digitos.slice(2);
  if (numero.length === 8 && /^[6-9]/.test(numero)) {
    return { erro: 'Falta o 9 na frente do celular. Exemplo: (31) 91234-5678.' };
  }
  if (!/^(9\d{8}|[2-5]\d{7})$/.test(numero)) {
    return { erro: 'Confira o número do WhatsApp. O celular começa com 9 depois do DDD.' };
  }
  return { numero: `55${digitos}` };
}

export const normalizarWhatsApp = (entrada) => analisarWhatsApp(entrada).numero ?? null;

export function formatarWhatsApp(numero) {
  const partes = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(numero);
  return partes ? `(${partes[1]}) ${partes[2]}-${partes[3]}` : String(numero ?? '');
}

// Tira caracteres de controle, marcas que invertem a leitura e meios emojis (que quebram links).
export function limparTexto(entrada, { variasLinhas = false } = {}) {
  if (typeof entrada !== 'string') return '';
  const texto = entrada
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]|\p{Cs}/gu, '');
  const limpo = variasLinhas
    ? texto.replace(/[^\P{Cc}\n]/gu, '')
    : texto.replace(/\n/g, ' ').replace(/\p{Cc}/gu, '').replace(/\s+/g, ' ');
  return limpo.trim().normalize('NFC');
}

function lerVidas(entrada) {
  if (typeof entrada === 'number') return entrada;
  const texto = typeof entrada === 'string' ? entrada.trim() : '';
  // "1.000" no Brasil é mil, não um.
  return /^(\d+|\d{1,3}(\.\d{3})+)$/.test(texto) ? Number(texto.replaceAll('.', '')) : NaN;
}

// Identificador que o navegador cria uma vez por pedido, para repetir o envio sem duplicar.
// Fora do formato, é ignorado: um detalhe técnico não pode impedir alguém de contratar.
function lerEnvio(entrada) {
  const valido = typeof entrada === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(entrada);
  return valido ? { envio: entrada.toLowerCase() } : {};
}

const longo = (limite) => `Texto muito longo. Use até ${limite} letras.`;

export function validarSolicitacao(dados) {
  const d = dados !== null && typeof dados === 'object' ? dados : {};
  const erros = {};

  const perfil = PERFIS.some((p) => p.id === d.perfil) ? d.perfil : null;
  if (!perfil) erros.perfil = 'Escolha para quem é: você, sua família ou sua empresa.';

  const pedidos = Array.isArray(d.beneficios) ? d.beneficios : [];
  const beneficios = BENEFICIOS.map((b) => b.id).filter((id) => pedidos.includes(id));
  if (!pedidos.length) erros.beneficios = 'Escolha pelo menos um benefício.';
  else if (pedidos.some((id) => !beneficios.includes(id))) {
    erros.beneficios = 'Um dos benefícios escolhidos não está disponível. Escolha de novo na lista.';
  }

  const nome = limparTexto(d.nome);
  if ((nome.match(/\p{L}/gu) ?? []).length < 2) erros.nome = 'Escreva seu nome completo.';
  else if (nome.length > LIMITES.nome) erros.nome = longo(LIMITES.nome);

  const whatsapp = analisarWhatsApp(d.whatsapp);
  if (whatsapp.erro) erros.whatsapp = whatsapp.erro;

  const email = limparTexto(d.email).toLowerCase();
  if (email && (email.length > LIMITES.email || !/^[^\s@<>"',;]+@[^\s@<>"',;.]+(\.[^\s@<>"',;.]+)+$/.test(email))) {
    erros.email = 'Confira o e-mail. Exemplo: nome@exemplo.com. Se preferir, deixe em branco.';
  }

  const cidade = limparTexto(d.cidade);
  if ((cidade.match(/\p{L}/gu) ?? []).length < 2) erros.cidade = 'Escreva o nome da sua cidade.';
  else if (cidade.length > LIMITES.cidade) erros.cidade = longo(LIMITES.cidade);

  const uf = limparTexto(d.uf).toUpperCase();
  if (!UFS.includes(uf)) erros.uf = 'Escolha o seu estado na lista.';

  const semVidas = d.vidas === undefined || d.vidas === null || d.vidas === '';
  const vidas = perfil === 'individual' && semVidas ? 1 : lerVidas(d.vidas);
  if (!Number.isInteger(vidas) || vidas < 1 || vidas > LIMITES.vidas) {
    erros.vidas = 'Escreva quantas pessoas vão usar, de 1 a 100.000, só com números.';
  }

  const empresa = perfil === 'empresa' ? limparTexto(d.empresa) : '';
  if (perfil === 'empresa' && empresa.length < 2) erros.empresa = 'Escreva o nome da empresa.';
  else if (empresa.length > LIMITES.empresa) erros.empresa = longo(LIMITES.empresa);

  const mensagem = limparTexto(d.mensagem, { variasLinhas: true });
  if (mensagem.length > LIMITES.mensagem) erros.mensagem = longo(LIMITES.mensagem);

  if (d.consentimento !== true) {
    erros.consentimento = 'Marque a autorização para a WillCare usar seus dados e falar com você.';
  }

  // Armadilha: campo invisível para pessoas. Recusamos às claras, porque o navegador pode preenchê-lo sozinho.
  if (d.site !== undefined && d.site !== null && d.site !== '') {
    erros.site = 'Não foi possível confirmar o envio. Recarregue a página ou fale com a gente pelo WhatsApp.';
  }

  const ok = Object.keys(erros).length === 0;
  return {
    ok,
    erros,
    valor: ok
      ? { perfil, beneficios, nome, whatsapp: whatsapp.numero, email, cidade, uf, vidas, empresa, mensagem, consentimento: true, ...lerEnvio(d.envio) }
      : null,
  };
}
