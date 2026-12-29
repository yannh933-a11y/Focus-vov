import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conferirPrecos } from '../src/js/construcao/precos.js';

const com = (precoMensal) => [{ nome: 'Telemedicina', precoMensal: null }, { nome: 'Farmácia', precoMensal }];

test('os preços do catálogo atual estão bem escritos', () => conferirPrecos());

test('aceita sem preço (null) e número maior que zero', () => {
  for (const preco of [null, 49.9, 1200, 0.5]) conferirPrecos(com(preco));
});

test('preço escrito errado interrompe, diz qual benefício e como escrever', () => {
  for (const preco of ['49,90', '49.90', 'R$ 49,90', '', 0, -10, NaN, Infinity, undefined, true, [49.9]]) {
    assert.throws(() => conferirPrecos(com(preco)), ({ message }) => /- Farmácia: /.test(message)
      && !message.includes('- Telemedicina') && message.includes('precoMensal: 49.90') && message.includes('sem aspas'), `${preco}`);
  }
});
