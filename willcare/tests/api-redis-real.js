// Quando há um redis-server na máquina, os testes também rodam contra ele, por um REST mínimo igual ao da Upstash.
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const temRedis = (() => {
  try { execFileSync('redis-server', ['--version'], { stdio: 'ignore' }); return true; } catch { return false; }
})();

const escrever = (partes) => `*${partes.length}\r\n${partes.map((p) => `$${Buffer.byteLength(String(p))}\r\n${p}\r\n`).join('')}`;

// Lê uma resposta RESP. Devolve [valor, próxima posição] ou null se faltam bytes.
function ler(b, i = 0) {
  const fim = b.indexOf('\r\n', i);
  if (fim < 0) return null;
  const tipo = String.fromCharCode(b[i]);
  const texto = b.toString('utf8', i + 1, fim);
  if (tipo === '+') return [{ result: texto }, fim + 2];
  if (tipo === '-') return [{ error: texto }, fim + 2];
  if (tipo === ':') return [{ result: Number(texto) }, fim + 2];
  if (texto === '-1') return [{ result: null }, fim + 2];
  if (tipo === '$') {
    const final = fim + 2 + Number(texto);
    return b.length < final + 2 ? null : [{ result: b.toString('utf8', fim + 2, final) }, final + 2];
  }
  const partes = [];
  let pos = fim + 2;
  for (let n = 0; n < Number(texto); n += 1) {
    const lido = ler(b, pos);
    if (!lido) return null;
    partes.push(lido[0]);
    pos = lido[1];
  }
  return [{ result: partes.map((p) => p.result), partes }, pos];
}

const enviar = (soquete, comandos) => new Promise((ok, falha) => {
  const s = connect(soquete);
  let dados = Buffer.alloc(0);
  s.on('error', falha).on('data', (parte) => {
    dados = Buffer.concat([dados, parte]);
    const respostas = [];
    for (let pos = 0; respostas.length < comandos.length;) {
      const lido = ler(dados, pos);
      if (!lido) return;
      respostas.push(lido[0]);
      pos = lido[1];
    }
    s.destroy();
    ok(respostas);
  });
  s.write(comandos.map(escrever).join(''));
});

export async function redisReal() {
  const soquete = join(tmpdir(), `willcare-redis-${process.pid}.sock`);
  const processo = spawn('redis-server', ['--port', '0', '--unixsocket', soquete, '--save', '', '--appendonly', 'no', '--dir', tmpdir()], { stdio: 'ignore' });
  for (let i = 0; ; i += 1) {
    try { await enviar(soquete, [['PING']]); break; } catch (erro) { if (i > 100) throw erro; }
    await new Promise((ok) => setTimeout(ok, 50));
  }
  const limpar = ({ result, error }) => (error ? { error } : { result });
  const servidor = createServer(async (req, res) => {
    const partes = [];
    for await (const parte of req) partes.push(parte);
    const corpo = JSON.parse(Buffer.concat(partes));
    const r = req.url === '/multi-exec'
      ? (await enviar(soquete, [['MULTI'], ...corpo, ['EXEC']])).at(-1).partes.map(limpar)
      : limpar((await enviar(soquete, [corpo]))[0]);
    res.writeHead(r.error ? 400 : 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(r));
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  return {
    url: `http://127.0.0.1:${servidor.address().port}`,
    comando: async (...partes) => (await enviar(soquete, [partes]))[0].result,
    fechar: async () => {
      servidor.closeAllConnections();
      await new Promise((ok) => servidor.close(ok));
      processo.kill();
      await new Promise((ok) => processo.once('exit', ok));
    },
  };
}
