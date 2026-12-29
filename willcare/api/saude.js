// Diz se o site consegue registrar pedidos agora. Útil logo depois de publicar.
import { obterArmazenamento } from './_lib/armazenamento.js';
import { painelAtivo, registrarFalha, responder, rota } from './_lib/http.js';

export const GET = rota(async () => {
  const armazenamento = obterArmazenamento();
  let situacao = 'nao_configurado';
  if (armazenamento) {
    situacao = await armazenamento.verificar().then(() => 'disponivel', (erro) => {
      registrarFalha('banco não responde', erro);
      return 'indisponivel';
    });
  }
  const ok = situacao === 'disponivel';
  return responder(ok ? 200 : 503, { ok, armazenamento: situacao, painel: painelAtivo() ? 'ativo' : 'desativado' });
});
