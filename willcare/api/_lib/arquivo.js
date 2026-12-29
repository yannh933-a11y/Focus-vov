// Armazenamento em disco, para desenvolvimento e servidor próprio.
// Cada pedido é um arquivo. Assim vários processos podem gravar juntos sem trava e sem perder nada.
import { randomBytes } from 'node:crypto';
import { access, link, mkdir, readFile, readdir, rename, rm, stat, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const ausente = (erro) => { if (erro.code === 'ENOENT') return null; throw erro; };

export function criarArmazenamentoArquivo({ pasta }) {
  const raiz = resolve(pasta);
  const pastas = { pedidos: join(raiz, 'pedidos'), situacoes: join(raiz, 'situacoes'), travas: join(raiz, 'travas') };
  const caminho = (tipo, protocolo) => join(pastas[tipo], `${protocolo}.json`);
  const tentativas = new Map(); // chave -> { total, membros, expira }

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

  // Mudar um pedido exige a trava dele, inclusive entre processos: uma correção nunca recria um pedido excluído.
  async function comTrava(protocolo, acao) {
    await mkdir(pastas.travas, { recursive: true, mode: 0o700 });
    const trava = join(pastas.travas, protocolo);
    for (const inicio = Date.now(); ;) {
      try {
        await writeFile(trava, '', { flag: 'wx', mode: 0o600 });
        break;
      } catch (erro) {
        if (erro.code !== 'EEXIST') throw erro;
      }
      const info = await stat(trava).catch(ausente);
      if (info && Date.now() - info.mtimeMs > 10_000) await rm(trava, { force: true }); // o dono morreu
      else if (Date.now() - inicio > 5000) throw Object.assign(new Error('pedido ocupado'), { code: 'PEDIDO_OCUPADO' });
      else await new Promise((ok) => { setTimeout(ok, 10); });
    }
    try { return await acao(); } finally { await rm(trava, { force: true }); }
  }

  function janela(chave, segundos) {
    const agora = Date.now();
    if (tentativas.size > 5000) {
      for (const [c, t] of tentativas) if (t.expira <= agora) tentativas.delete(c);
    }
    let registro = tentativas.get(chave);
    if (!registro || registro.expira <= agora) {
      registro = { total: 0, membros: new Set(), expira: agora + segundos * 1000 };
      tentativas.set(chave, registro);
    }
    return registro;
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

    obter: lerPedido,

    corrigir: (protocolo, item) => comTrava(protocolo, async () => {
      if ((await lerPedido(protocolo))?.status !== 'novo') return false;
      return gravar('pedidos', protocolo, item, { exclusivo: false });
    }),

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

    atualizar: (protocolo, situacao) => comTrava(protocolo, async () => {
      if (!(await lerPedido(protocolo))) return null;
      await gravar('situacoes', protocolo, situacao, { exclusivo: false });
      return lerPedido(protocolo);
    }),

    excluir: (protocolo) => comTrava(protocolo, async () => {
      const existia = await access(caminho('pedidos', protocolo)).then(() => true, ausente);
      await rm(caminho('situacoes', protocolo), { force: true });
      await rm(caminho('pedidos', protocolo), { force: true });
      return existia === true;
    }),

    async contar(chave, segundos) {
      const registro = janela(chave, segundos);
      registro.total += 1;
      return registro.total;
    },

    async zerar(chave) { tentativas.delete(chave); },

    async reservar(chave, membro, segundos, maximo) {
      const { membros } = janela(chave, segundos);
      if (!membros.has(membro) && membros.size >= maximo) return false;
      membros.add(membro);
      return true;
    },

    async verificar() { await mkdir(pastas.pedidos, { recursive: true, mode: 0o700 }); },
  };
}
