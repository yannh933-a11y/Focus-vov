import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPRESA } from '../shared/catalogo.js';
import { linkWhatsApp, mensagemSolicitacao } from '../shared/whatsapp.js';

const valor = {
  perfil: 'empresa', beneficios: ['telemedicina', 'funeraria'], nome: 'Ana & Cia', whatsapp: '5531971264856',
  email: 'ana@exemplo.com', cidade: 'Contagem', uf: 'MG', vidas: 1200, empresa: 'Padaria Sol', mensagem: 'Pode ser hoje?',
};

test('o link leva ao número da WillCare e devolve o texto intacto', () => {
  const u = new URL(linkWhatsApp('Olá & tchau\n100% #1'));
  assert.equal(u.origin + u.pathname, `https://wa.me/${EMPRESA.whatsapp}`);
  assert.equal(u.searchParams.get('text'), 'Olá & tchau\n100% #1');
});
test('o link aceita outro número, para a equipe falar com o cliente', () => {
  assert.equal(linkWhatsApp('', '+55 (11) 98888-7777'), 'https://wa.me/5511988887777');
});
test('texto com meio emoji não quebra o link', () => {
  assert.equal(new URL(linkWhatsApp('oi\ud83d')).searchParams.get('text'), 'oi');
});
test('a mensagem traz os dados do pedido com nomes legíveis', () => {
  const m = mensagemSolicitacao(valor, 'WC-2026-ABC234');
  for (const trecho of ['WC-2026-ABC234', 'Telemedicina', 'Assistência funerária', 'Para minha empresa', 'Padaria Sol',
    'Ana & Cia', 'Contagem/MG', '1.200', 'ana@exemplo.com', 'Pode ser hoje?', 'termo de adesão']) {
    assert.ok(m.includes(trecho), `faltou ${trecho}`);
  }
  assert.doesNotMatch(m, /ainda não foi registrado/);
});
test('sem protocolo, a mensagem avisa que o pedido não foi registrado', () => {
  const m = mensagemSolicitacao(valor);
  assert.match(m, /ainda não foi registrado/);
  assert.doesNotMatch(m, /undefined|Protocolo/);
});
test('campos vazios não viram linhas vazias', () => {
  const m = mensagemSolicitacao({ ...valor, perfil: 'individual', empresa: '', email: '', mensagem: '', vidas: 1 }, 'WC-2026-ABC234');
  assert.doesNotMatch(m, /Empresa:|E-mail:|Observação:|: *\n/);
});
test('sem confirmação, a mensagem diz que enviou e não recebeu resposta, sem afirmar que registrou nem que não registrou', () => {
  for (const m of [mensagemSolicitacao(valor, undefined, { semConfirmacao: true }), mensagemSolicitacao(valor, null, { semConfirmacao: true })]) {
    assert.match(m, /enviei meu pedido pelo site/i);
    assert.match(m, /não recebi a confirmação/i);
    assert.doesNotMatch(m, /ainda não foi registrado|Protocolo:|null|undefined/);
    assert.ok(m.includes('Ana & Cia'));
  }
});
