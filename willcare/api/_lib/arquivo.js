// Armazenamento em disco, para desenvolvimento e servidor próprio.
// Cada pedido é um arquivo. Assim vários processos podem gravar juntos sem trava e sem perder nada.
import { randomBytes } from 'node:crypto';
import { access, link, mkdir, readFile, readdir, rename, rm, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const ausente = (erro) => { if (erro.code === 'ENOENT') return null; throw erro; };

export function criarArmazenamentoArquivo({ pasta }) {
  const raiz = resolve(pasta);
  const pastas = { pedidos: join(raiz, 'pedidos'), situacoes: join(raiz, 'situacoes') };
  const caminho = (tipo, protocolo) => join(pastas[tipo], `${protocolo}.json`);
  const tentativas = new Map();

  // Grava em um arquivo provisório e só depois dá o nome final: ninguém lê um pedido pela metade.
  async function gravar(tipo, protocolo, dados, { exclusivo }) {
    await mkdir(pastas[tipo], { recursive: true, mode: 0o700 });
    const provisorio = join(pastas[tipo], `.${randomBytes(8).toString('hex')}.tmp`);
    await writeFile(provisorio, JSON.stringify(dados), { mode: 0o600, flush: true });
    if (!exclusivo) {
      await rename(provisorio, caminho(tipo, protocolo));
      return true;
    }
    try {
      await link(provisorio, caminho(tipo, protocolo)); // falha se o protocolo já existir
      return true;
    } catch (erro) {
      if (erro.code === 'EEXIST') return false;
      throw erro;
    } finally {
      await unlink(provisorio);
    }
  }

  async function ler(tipo, protocolo) {
    const texto = await readFile(caminho(tipo, protocolo), 'utf8').catch(ausente);
    return texto === null ? null : JSON.parse(texto);
  }

  async function lerPedido(protocolo) {
    const pedido = await ler('pedidos', protocolo);
    return pedido && { ...pedido, ...(await ler('situacoes', protocolo)) };
  }

  return {
    criar: (item) => gravar('pedidos', item.protocolo, item, { exclusivo: true }),

    async listar() {
      const nomes = (await readdir(pastas.pedidos).catch(ausente)) ?? [];
      const itens = await Promise.all(nomes.filter((n) => /^WC-.*\.json$/.test(n)).map(async (nome) => {
        try {
          return await lerPedido(nome.slice(0, -5));
        } catch {
          console.error(`[willcare] arquivo de pedido ilegível: ${nome}`);
          return null;
        }
      }));
      return itens.filter(Boolean);
    },

    // A situação fica em arquivo separado: uma mudança atrasada nunca recria um pedido excluído.
    async atualizar(protocolo, situacao) {
      if (!(await lerPedido(protocolo))) return null;
      await gravar('situacoes', protocolo, situacao, { exclusivo: false });
      return lerPedido(protocolo);
    },

    async excluir(protocolo) {
      const existia = await access(caminho('pedidos', protocolo)).then(() => true, ausente);
      await rm(caminho('pedidos', protocolo), { force: true });
      await rm(caminho('situacoes', protocolo), { force: true });
      return existia === true;
    },

    async contar(chave, segundos) {
      const agora = Date.now();
      if (tentativas.size > 5000) {
        for (const [c, t] of tentativas) if (t.expira <= agora) tentativas.delete(c);
      }
      let registro = tentativas.get(chave);
      if (!registro || registro.expira <= agora) {
        registro = { total: 0, expira: agora + segundos * 1000 };
        tentativas.set(chave, registro);
      }
      registro.total += 1;
      return registro.total;
    },

    async zerar(chave) { tentativas.delete(chave); },

    async verificar() { await mkdir(pastas.pedidos, { recursive: true, mode: 0o700 }); },
  };
}
