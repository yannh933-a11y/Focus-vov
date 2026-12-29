import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  validarSolicitacao, normalizarWhatsApp, formatarWhatsApp, UFS,
} from '../shared/validacao.js';

const base = () => ({
  perfil: 'familia', beneficios: ['telemedicina', 'farmacia'], nome: 'Maria da Silva',
  whatsapp: '(31) 97126-4856', email: '', cidade: 'Belo Horizonte', uf: 'MG', vidas: 4,
  consentimento: true, site: '',
});
const erroDe = (mudanca, campo) => {
  const r = validarSolicitacao({ ...base(), ...mudanca });
  assert.equal(r.ok, false, `deveria recusar ${JSON.stringify(mudanca)}`);
  assert.deepEqual(Object.keys(r.erros), [campo]);
  assert.ok(r.erros[campo].length > 10);
  return r.erros[campo];
};

test('pedido completo é aceito e sai normalizado', () => {
  const r = validarSolicitacao({
    ...base(), nome: '  Maria   da Silva ', email: ' Maria@Exemplo.COM ', uf: 'mg',
    beneficios: ['farmacia', 'telemedicina', 'farmacia'], vidas: '4', campoEstranho: 'x',
  });
  assert.deepEqual(r, {
    ok: true, erros: {},
    valor: {
      perfil: 'familia', beneficios: ['telemedicina', 'farmacia'], nome: 'Maria da Silva',
      whatsapp: '5531971264856', email: 'maria@exemplo.com', cidade: 'Belo Horizonte', uf: 'MG',
      vidas: 4, empresa: '', mensagem: '', consentimento: true,
    },
  });
});

test('envio: UUID v4 sai em valor; ausente ou malformado não aparece nem atrapalha', () => {
  const envio = '9f1c2e4a-7b3d-4c5e-8f60-1a2b3c4d5e6f';
  assert.equal(validarSolicitacao({ ...base(), envio: envio.toUpperCase() }).valor.envio, envio);
  for (const ruim of [undefined, '', 'abc', 5, null, [envio], `${envio}x`, '9f1c2e4a-7b3d-1c5e-8f60-1a2b3c4d5e6f']) {
    const r = validarSolicitacao({ ...base(), envio: ruim });
    assert.equal(r.ok, true);
    assert.ok(!('envio' in r.valor), String(ruim));
  }
});

describe('WhatsApp', () => {
  for (const [entrada, esperado] of [
    ['31971264856', '5531971264856'],
    ['+55 (31) 97126-4856', '5531971264856'],
    ['55 31 97126 4856', '5531971264856'],
    ['0055 31 97126-4856', '5531971264856'],
    ['031 97126-4856', '5531971264856'],
    ['31\u00a097126\u20114856', '5531971264856'],
    ['(55) 99126-4856', '5555991264856'], // DDD 55 não é o código do país
    ['+55 55 99126-4856', '5555991264856'],
    ['(31) 3222-4856', '553132224856'], // WhatsApp Business em telefone fixo
  ]) test(`aceita ${entrada}`, () => assert.equal(normalizarWhatsApp(entrada), esperado));

  for (const entrada of ['', '97126-4856', '(20) 97126-4856', '(31) 7126-4856', '+1 415 555 2671',
    '31 97126-4856 ramal 2', '319712648567', '5511', null, 31, {}, ['31971264856']]) {
    test(`recusa ${JSON.stringify(entrada)}`, () => assert.equal(normalizarWhatsApp(entrada), null));
  }
  test('número digitado sem DDD explica que falta o DDD', () => {
    assert.match(erroDe({ whatsapp: '97126-4856' }, 'whatsapp'), /DDD/);
  });
  test('celular sem o nono dígito explica que falta o 9', () => {
    assert.match(erroDe({ whatsapp: '(31) 7126-4856' }, 'whatsapp'), /\b9\b/);
  });
  test('formata para leitura', () => {
    assert.equal(formatarWhatsApp('5531971264856'), '(31) 97126-4856');
    assert.equal(formatarWhatsApp('553132224856'), '(31) 3222-4856');
  });
});

describe('campos obrigatórios e limites', () => {
  for (const [nome, mudanca, campo] of [
    ['perfil desconhecido', { perfil: 'governo' }, 'perfil'],
    ['nenhum benefício', { beneficios: [] }, 'beneficios'],
    ['benefício fora do catálogo', { beneficios: ['telemedicina', 'odonto'] }, 'beneficios'],
    ['benefícios que não são lista', { beneficios: 'telemedicina' }, 'beneficios'],
    ['benefício com nome de método', { beneficios: ['constructor'] }, 'beneficios'],
    ['nome vazio', { nome: '   ' }, 'nome'],
    ['nome sem letras', { nome: '12345' }, 'nome'],
    ['nome que não é texto', { nome: { a: 1 } }, 'nome'],
    ['nome longo demais', { nome: 'a'.repeat(121) }, 'nome'],
    ['cidade vazia', { cidade: '' }, 'cidade'],
    ['cidade longa demais', { cidade: 'a'.repeat(81) }, 'cidade'],
    ['UF inexistente', { uf: 'XX' }, 'uf'],
    ['e-mail sem domínio', { email: 'maria@' }, 'email'],
    ['e-mail com espaço', { email: 'ma ria@exemplo.com' }, 'email'],
    ['e-mail longo demais', { email: `${'a'.repeat(250)}@x.com` }, 'email'],
    ['mensagem longa demais', { mensagem: 'a'.repeat(601) }, 'mensagem'],
    ['consentimento ausente', { consentimento: undefined }, 'consentimento'],
    ['consentimento como texto', { consentimento: 'true' }, 'consentimento'],
    ['armadilha preenchida', { site: 'http://spam' }, 'site'],
  ]) test(`recusa ${nome}`, () => erroDe(mudanca, campo));

  for (const vidas of [0, -1, 1.5, 100001, 'abc', '1,5', '', null, NaN, Infinity, true, [3]]) {
    test(`recusa vidas = ${JSON.stringify(vidas)}`, () => erroDe({ vidas }, 'vidas'));
  }
  test('vidas aceita os extremos e o ponto de milhar brasileiro', () => {
    for (const [v, n] of [[1, 1], [100000, 100000], ['1.000', 1000], [' 12 ', 12]]) {
      assert.equal(validarSolicitacao({ ...base(), vidas: v }).valor.vidas, n);
    }
  });
  test('"para mim" sem vidas informadas vale 1 pessoa', () => {
    assert.equal(validarSolicitacao({ ...base(), perfil: 'individual', vidas: '' }).valor.vidas, 1);
  });
  test('há 27 unidades da federação', () => assert.equal(new Set(UFS).size, 27));
});

describe('empresa', () => {
  test('é obrigatória quando o perfil é empresa', () => erroDe({ perfil: 'empresa' }, 'empresa'));
  test('é guardada quando o perfil é empresa', () => {
    assert.equal(validarSolicitacao({ ...base(), perfil: 'empresa', empresa: 'Padaria Sol' }).valor.empresa, 'Padaria Sol');
  });
  test('é ignorada nos outros perfis', () => {
    const r = validarSolicitacao({ ...base(), empresa: 'a'.repeat(500) });
    assert.equal(r.ok, true);
    assert.equal(r.valor.empresa, '');
  });
});

describe('texto hostil', () => {
  test('remove controles e inversão de direção, mantém acentos, emoji e quebra de linha da mensagem', () => {
    const { valor } = validarSolicitacao({
      ...base(), nome: 'Jo\u0000ão\u202E Ávila\nSouza', mensagem: ' Oi\r\nTudo 👨‍👩‍👧 bem?\u0007 ',
    });
    assert.equal(valor.nome, 'João Ávila Souza');
    assert.equal(valor.mensagem, 'Oi\nTudo 👨‍👩‍👧 bem?');
  });
  test('meio par de emoji não passa adiante', () => {
    assert.equal(validarSolicitacao({ ...base(), mensagem: 'oi \ud83d' }).valor.mensagem, 'oi');
  });
  for (const d of [null, undefined, 'x', 3, []]) {
    test(`entrada ${JSON.stringify(d)} devolve erros em vez de quebrar`, () => {
      const r = validarSolicitacao(d);
      assert.equal(r.ok, false);
      assert.equal(r.valor, null);
      for (const c of ['perfil', 'beneficios', 'nome', 'whatsapp', 'cidade', 'uf', 'vidas', 'consentimento']) assert.ok(r.erros[c], c);
    });
  }
});
