# WillCare: brief e contrato de trabalho

Todo agente lê este arquivo inteiro antes de começar. O juiz avalia contra ele.

## Marca, público e objetivo

WillCare Gerenciamento reúne benefícios de parceiros: telemedicina (Rapidoc), farmácia (RD Saúde: Droga Raia e Drogasil, convênio Univers), clube de vantagens e assistência funerária (Grupo Zelo / Zelo Empresas). Atende pessoas, famílias e empresas, em todo o Brasil, sem limite de idade para aderir.

Ação que o site precisa gerar: **fechar o contrato**. A contratação é por termo de adesão. No site a pessoa monta o pedido, recebe um protocolo e segue para o WhatsApp da WillCare, que envia o termo oficial para assinar.

Público amplo, com muitas pessoas acima de 50 anos no celular. Letra grande, contraste alto, linguagem simples.

Referência de estrutura: site da Unimed. Isso quer dizer acesso rápido ao que a pessoa precisa, separação entre pessoa, família e empresa, clareza de cobertura. Não copiar cores, textos, marca nem layout da Unimed.

## Direção de arte

**Conceito:** um portal de saúde claro e direto, em azul-petróleo e verde-água, com o emblema dourado do logo como única peça de metal. (Mudou em 29/12/2026 a pedido do cliente, que não gostou da letra, da organização e do grafite com dourado da primeira versão e pediu a organização da Unimed com cores de saúde.)

**Onde está a ousadia (um lugar só):** o emblema. No computador ele é um objeto 3D de verdade (Three.js, extrudado a partir do SVG do logo). O resto é calmo e disciplinado.

- Cores: azul-petróleo, verde-água e branco. Longe do verde da Unimed, para as marcas não se confundirem. O dourado fica só no logo, no emblema e no losango do anel. NÃO usar creme nem bege.
- Tipografia: no máximo 2 famílias, via `@fontsource` (npm), com personalidade que combine com as letras geométricas largas do logo. Não usar Inter, Roboto, Playfair, Cormorant nem mono. Corpo de no mínimo 18px.
- Evitar: rótulo em caixa-alta espaçada acima de título, "→" em botão, textos ligados por "·", palavra única destacada com outra cor no título, cartões arredondados idênticos repetidos, três cards com ícone em sequência, degradê decorativo, fade-up em toda seção, numeração em algo que não é sequência.
- Celular é composição própria, não o desktop encolhido.

## Mapa da página inicial (`index.html`)

1. Faixa "Para você, Para a família, Para empresas", que adapta a abertura. Cabeçalho: logo, Benefícios, Coberturas, Empresas, Como contratar, Dúvidas, botão "Contratar". No celular: menu e barra fixa inferior com "Contratar" e "WhatsApp".
2. Abertura: título "Médico, farmácia e amparo para toda a família." (pode ser lapidado), apoio curto, "Contratar" e "Falar no WhatsApp", emblema.
3. Acesso rápido, colado à abertura: "Do que você precisa?" com cinco atalhos em linguagem de gente (falar com um médico, pagar menos no remédio, clube de vantagens, assistência funerária, benefícios para minha empresa).
4. Benefícios (`#beneficios`): os quatro do catálogo, cada um com peso visual próprio. A assistência funerária pede tom sóbrio.
5. Coberturas (`#coberturas`): responde a dúvida mais comum, "quais as coberturas?". Busca + filtro por benefício, cada item com a sua condição visível.
6. Empresas (`#empresas`): menos faltas, apoio psicológico e psiquiátrico que ajuda na adequação à NR-1, benefício farmácia, vacinação, telemedicina com a marca da empresa.
7. Como contratar (`#como-contratar`): sequência real: escolher, enviar o pedido, receber e ler o termo de adesão, assinar e ativar.
8. Contratar (`#contratar`): formulário em etapas (para quem, benefícios, dados, conferir). Mostra preço quando `precoMensal` existir; senão "Valor na proposta". Termina no protocolo e no botão do WhatsApp.
9. Dúvidas (`#duvidas`): só perguntas respondíveis com fatos deste brief e do catálogo.
10. Rodapé: contato, horário, parceiros, aviso legal, privacidade.

Outras páginas: `privacidade.html`, `painel.html` (noindex, para a equipe ver os pedidos).

## Regras de honestidade (quebrar uma delas reprova o trabalho)

- NÃO inventar: preço, número de clientes, anos de mercado, depoimento, selo, nota, prêmio, CNPJ, e-mail, endereço, Instagram, dias da semana de atendimento, prazo de resposta.
- Não usar logotipo de parceiro, só o nome em texto.
- Grafia correta: Rapidoc.
- "Mais de 2.000 cidades" é a rede do Grupo Zelo; dizer isso.
- Não prometer percentual de desconto; depende do plano.
- Programas gratuitos da Droga Raia/Drogasil abertos a todos (Mais Saúde, Stix) e benefícios dos funcionários da RD não são benefícios da WillCare. Não citar.
- Condição de um item aparece junto dele. O `AVISO_LEGAL` aparece no rodapé e na etapa de conferência.
- O site não simula assinatura de contrato: o texto oficial do termo ainda não foi fornecido.
- Nada de botão, link ou contador que finge funcionar.

## Técnica

- Vite multipágina, HTML + CSS + JS modular, sem framework. `base: './'` (precisa funcionar em subpasta). GSAP + ScrollTrigger, Lenis e Three.js por npm. Tudo em português, inclusive nomes de arquivos, classes e comentários.
- Conteúdo de catálogo sai de `shared/catalogo.js` e é escrito no HTML durante o build (plugin `transformIndexHtml`), para existir sem JavaScript.
- Funciona sem JavaScript de animação: o conteúdo nunca depende dela para aparecer.
- WCAG 2.1 AA, alvo de toque de 48px, foco visível, `prefers-reduced-motion`.

### Contrato da API

`POST /api/solicitacoes`
Entrada: `{ perfil, beneficios: [id], nome, whatsapp, email?, cidade, uf, vidas, empresa?, mensagem?, consentimento: true, site: '', envio? }` (`site` é a armadilha para robôs; `empresa` obrigatória quando `perfil = 'empresa'`; `vidas` inteiro de 1 a 100000).
Respostas:
- `201 { protocolo, criadoEm, whatsappUrl }`
- `200 { protocolo, criadoEm, whatsappUrl }`: este `envio` já estava registrado. Mesmo protocolo e data; para o site, vale como registrado.
- `422 { erros: { campo: 'mensagem em português' } }`
- `429 { codigo: 'muitas_tentativas' }`
- `503 { codigo: 'armazenamento_indisponivel', whatsappUrl }`: o site segue pelo WhatsApp e diz que o pedido ainda não foi registrado.

`envio` (opcional): UUID v4 que o navegador cria uma vez por pedido e repete ao tentar de novo.
- Repetir não cria outro pedido nem gasta o limite de tentativas.
- Se a pessoa corrigiu algo antes de repetir, o registro é atualizado enquanto o status for `novo`. Depois disso, o registro fica como está.
- Fora do formato, é ignorado: o pedido entra, sem proteção contra repetição.
- Não aparece no painel nem na planilha. Só um resumo dele fica dentro do pedido e some na exclusão.

Não pedir CPF nem dado de saúde: quem coleta isso é o termo oficial.

Equipe, com `Authorization: Bearer <ADMIN_TOKEN>`: `GET /api/solicitacoes` → `{ itens: [...] }`; `GET /api/solicitacoes?formato=csv`; `PATCH /api/solicitacoes { protocolo, status }` (`novo`, `em_contato`, `termo_enviado`, `fechado`, `perdido`); `DELETE /api/solicitacoes?protocolo=...` (pedido de exclusão, LGPD).

Módulos usados pelo site e pelo back: `shared/validacao.js` → `validarSolicitacao(dados)` retorna `{ ok, erros, valor }`; `shared/whatsapp.js` → `linkWhatsApp(texto)` e `mensagemSolicitacao(valor, protocolo?, { semConfirmacao }?)` (`semConfirmacao: true`: o envio saiu, mas a resposta não chegou).

### Ganchos entre front e animações

O front marca, o agente de animações usa: `data-anima="nome"` nos elementos, `[data-emblema]` no contêiner do emblema da abertura (com o SVG já dentro como versão estática). Entrada: `src/animacoes/index.js` exporta `iniciarAnimacoes()`, chamada por `src/js/principal.js`.

## Donos dos arquivos

| Agente | Pode escrever em |
|---|---|
| 1 Animações | `src/animacoes/**`; atributos `data-anima` no HTML |
| 2 Skills | `/home/user/Focus-vov/.claude/skills/**`, `docs/SKILLS.md` |
| 3 Back | `api/**`, `server/**`, `shared/validacao.js`, `shared/whatsapp.js`, `tests/api*`, `.env.exemplo`, `vercel.json`, `painel.html`, `src/js/painel.js`, `src/estilos/painel.css` |
| 4 Front | `index.html`, `privacidade.html`, `src/js/**` (menos painel), `src/estilos/**` (menos tokens e painel), `vite.config.js` |
| 5 End (finalização) | SEO, metadados, desempenho, testes ponta a ponta em `tests/`, `README.md`, ajustes de integração |
| 6 Design | `docs/DESIGN.md`, `src/estilos/tokens.css`, `public/marca/**` |
| 7 Juiz | `docs/PARECER.md` apenas; não corrige, aponta |

Ninguém altera o app FOCUS na raiz do repositório, ninguém faz commit, push ou deploy, ninguém altera `shared/catalogo.js` (se achar erro, relata).
Dependências: use `npm install <pacote>` dentro de `willcare/`. Arquivos temporários em `/tmp/claude-0/s/375836019334/scratchpad/<agente>/`, nunca no repositório.
