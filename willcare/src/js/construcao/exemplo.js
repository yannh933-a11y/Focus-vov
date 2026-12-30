// Site de exemplo: `npm run build:exemplo`. Simula o envio, avisa no fim do pedido que nada foi gravado e fica fora do Google.
// O site definitivo é `npm run build`. Para trocar na Vercel, mude buildCommand em vercel.json.
export const MODO_EXEMPLO = 'exemplo';

const TROCAS = [
  ['tabindex="-1">Pedido registrado<', 'tabindex="-1">Pedido de exemplo, não gravado<'],
  ['<p>Falta um passo: mande a mensagem no WhatsApp', '<p>Num pedido de verdade, o próximo passo é mandar a mensagem no WhatsApp'],
];

export function marcarExemplo(html, pagina) {
  let saida = html.replace('</title>', '</title>\n  <meta name="robots" content="noindex">');
  if (pagina !== '/index.html') return saida;
  for (const [de, para] of TROCAS) {
    if (!saida.includes(de)) throw new Error(`Site de exemplo: não encontrei o texto "${de}"`);
    saida = saida.replace(de, para);
  }
  return saida;
}

export const exemploWillCare = () => ({
  name: 'willcare-exemplo',
  apply: (_, { mode }) => mode === MODO_EXEMPLO,
  transformIndexHtml: { order: 'pre', handler: (html, { path }) => (path === '/painel.html' ? html : marcarExemplo(html, path)) },
});
