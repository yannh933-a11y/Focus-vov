// Processo filho usado em api-armazenamento.test.js: grava 20 pedidos na mesma pasta.
import { obterArmazenamento } from '../api/_lib/armazenamento.js';

const [, , letra] = process.argv;
const a = obterArmazenamento();
await Promise.all(Array.from({ length: 20 }, (_, i) => a.criar({
  protocolo: `WC-2026-${letra}${String.fromCharCode(65 + i % 8)}${String(Math.floor(i / 8) + 2)}222`,
  criadoEm: new Date().toISOString(), status: 'novo', nome: 'X',
})));
