# Site da WillCare

Site de benefícios da WillCare Gerenciamento. A pessoa monta o pedido, recebe um protocolo e continua no WhatsApp, onde a WillCare envia o termo de adesão. A equipe acompanha os pedidos em um painel com chave de acesso.

Este guia é para quem não programa.

## Ver o site no computador

1. Instale o [Node.js](https://nodejs.org), versão 22 ou mais nova.
2. Abra o terminal dentro da pasta do projeto e rode uma única vez:
   ```
   npm install
   ```
3. Abra o site em modo de edição. As mudanças nos arquivos aparecem na hora:
   ```
   npm run dev
   ```
   O terminal mostra o endereço, normalmente `http://localhost:5173`. Para encerrar, aperte `Ctrl + C`.

Para ver exatamente o que vai ao ar:

```
npm run build
npm start
```

O endereço é `http://127.0.0.1:3000`. Os pedidos feitos no computador ficam na pasta `.dados`, só nele.

## Mudar preços, telefone e textos

| O que mudar | Onde |
|---|---|
| **Preço** de cada benefício | `shared/catalogo.js`, em `precoMensal` |
| Nome, resumo e coberturas dos benefícios | `shared/catalogo.js`, em `BENEFICIOS` |
| Telefone, horário e aviso legal | `shared/catalogo.js`, em `EMPRESA` e `AVISO_LEGAL` |
| Títulos, textos e dúvidas da página inicial | `index.html` |
| Política de privacidade | `privacidade.html` |
| Mensagens prontas do WhatsApp e lista de parceiros do rodapé | `src/js/construcao/paginas.js` |
| Cores e letras | `src/estilos/tokens.css` |
| Logo e imagem de compartilhamento | `public/marca/` |

- **Preço:** troque `null` pelo valor, com ponto e sem aspas: `precoMensal: 49.9` aparece como "R$ 49,90/mês" em todo o site. Com `null`, aparece "Valor na proposta".
- **Telefone:** mude as duas linhas, `whatsapp` (só números, com 55 e DDD) e `whatsappExibicao` (como aparece na tela). A imagem `public/marca/compartilhar.jpg` também mostra o telefone e precisa ser refeita.
- Nos arquivos `.html`, não mexa no que está entre `{{` e `}}`: são partes preenchidas sozinhas.

Depois de mudar, rode `npm test` e `npm run build`. Um preço escrito errado interrompe os dois, e a mensagem diz qual benefício corrigir.

## Site de exemplo e site definitivo

- **Exemplo** (`npm run build:exemplo`): simula o pedido, avisa no fim que ele não foi gravado e fica fora do Google. Serve para mostrar o site.
- **Definitivo** (`npm run build`): grava os pedidos e aparece no Google.

Quem escolhe é a linha `buildCommand` de `vercel.json`. Para trocar, mude só essa linha e publique de novo.

## Publicar na Vercel

O plano gratuito da Vercel (Hobby) é só para uso pessoal, não comercial. Para o site da empresa, confira os [termos](https://vercel.com/legal/terms) e o plano pago antes de publicar.

1. Envie o projeto para o GitHub.
2. Em [vercel.com/new](https://vercel.com/new), importe o repositório como um projeto **novo**.
3. Se o site estiver dentro de uma pasta do repositório, escolha essa pasta em **Root Directory**. O resto a Vercel lê de `vercel.json`.
4. Em **Environment Variables**, cadastre:

   | Nome | Valor |
   |---|---|
   | `ADMIN_TOKEN` | A chave do painel, com 16 caracteres ou mais. Para criar uma, rode o comando abaixo |
   | `SITE_URL` | O endereço definitivo, como `https://www.seudominio.com.br`. Sem domínio próprio, não cadastre: o site usa o endereço da Vercel |

   ```
   node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
   ```
5. Clique em **Deploy**.
6. **Banco dos pedidos:** no projeto, abra **Storage**, crie um banco **Upstash Redis** e conecte ao projeto. A Vercel cadastra o endereço e a senha do banco sozinha. Sem o banco, o site avisa que o pedido não foi registrado e leva a pessoa ao WhatsApp.
7. Publique de novo (**Deployments**, menu do último, **Redeploy**). Isso é necessário sempre que uma variável ou o banco mudar.
8. Confira: abra `seu-endereço/api/saude`. O certo é `"armazenamento":"disponivel"` e `"painel":"ativo"`. Depois faça um pedido de teste no celular e exclua no painel.

O domínio próprio é ligado em **Settings > Domains**. Ao trocar de domínio, atualize `SITE_URL` e publique de novo.

## Usar o painel

1. Abra `seu-endereço/painel.html` e digite a chave (`ADMIN_TOKEN`). O painel não aparece no menu nem no Google.
2. Procure por nome, empresa, cidade ou protocolo, ou filtre pela situação.
3. **Abrir WhatsApp** começa a conversa com o cliente. Em **Status**, marque em que ponto o pedido está.
4. **Baixar planilha** gera um arquivo para o Excel, com dados pessoais: guarde com cuidado.
5. **Excluir** apaga o pedido de vez. Use quando alguém pedir a exclusão dos dados (LGPD).

Quem tem a chave vê todos os pedidos. Se ela vazar ou alguém sair da equipe, troque `ADMIN_TOKEN` na Vercel e publique de novo.

Para usar o painel no computador, copie `.env.exemplo` com o nome `.env`, preencha `ADMIN_TOKEN` e rode `npm start` outra vez.

## O que falta receber da WillCare

- Preço de cada benefício, e se ele muda com a quantidade de pessoas ou a idade.
- Texto oficial do termo de adesão.
- Razão social e CNPJ, para o rodapé e a política de privacidade.
- E-mail, endereço e Instagram, se quiserem mostrar.
- Dias da semana de atendimento. Hoje o site diz só "Das 9h às 17h".
- Domínio, e quem vai pagar por ele e pela hospedagem.
- Fotos autorizadas, se quiserem usar.
- Confirmação dos parceiros sobre os textos que falam de cada um.

## Para quem programa

- `npm test`: API, servidor e metadados.
- `npm run test:e2e`: navegador de verdade, do pedido ao painel. Precisa do Playwright, que não faz parte do projeto; o começo de `tests/ponta-a-ponta.mjs` explica.
- `docs/BRIEF.md` tem as regras do projeto e `docs/DESIGN.md`, as do visual.
