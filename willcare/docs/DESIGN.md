# WillCare: especificação de design

Para quem implementa: valores em `src/estilos/tokens.css`, marca em `public/marca/`, conteúdo de catálogo em `shared/catalogo.js`. Textos entre aspas são finais. Se algo aqui contrariar `BRIEF.md`, vale o brief.

## 1. Modelo de página escolhido

| Modelo | Como é | A favor | Contra |
|---|---|---|---|
| A. Vitrine | Uma ideia por tela, rolagem conduzida por animação | Impressiona, valoriza o emblema | Lento para quem quer saber "o que cobre" ou contratar; cansa no celular |
| B. Balcão | Portal de serviços: atalhos, tabelas, tudo à mão desde o topo | Rápido, é a lógica do site da Unimed | Frio, genérico, some a marca |
| **C. Recepção (escolhido)** | Uma abertura forte com o emblema e, colada nela, a pergunta "Do que você precisa?". Dali em diante cada seção responde uma dúvida e leva ao pedido | Junta a presença de A com a rapidez de B | Exige seções com desenho próprio, o que esta especificação resolve |

Escolhi C porque o cliente pediu duas coisas ao mesmo tempo: estilo Unimed (achar rápido) e fechar contrato. Como numa boa recepção: a pessoa vê onde está, alguém pergunta do que ela precisa e a leva até lá.

## 2. Princípios

1. **A ousadia fica no emblema.** Nada mais no site tem 3D, brilho ou textura.
2. **A fita aparece em cinco lugares, sempre formando algo:** o emblema, a cápsula da Farmácia, o ingresso de Vantagens, o W dos quatro passos e a confirmação do pedido. Nunca solta, como enfeite, em outra seção.
3. **Alinhamento à esquerda** em tudo. Única exceção: o texto dentro do anel de 24 horas.
4. **Fios em vez de caixas.** Listas se separam por linha de 1px, não por cartão. A única superfície com sombra é a folha do formulário.
5. **Dourado significa ação ou marca.** Em fundo claro, dourado sólido só em preenchimento; texto usa `--cor-bronze`.
6. **A condição mora ao lado do benefício**, nunca em asterisco.

### Ritmo dos fundos

| Seção | Fundo |
|---|---|
| Cabeçalho, abertura | `--cor-grafite` |
| Acesso rápido | folha branca entrando na abertura |
| Telemedicina | `--cor-branco` |
| Farmácia | `--cor-nevoa` |
| Vantagens | `--cor-branco` |
| Assistência funerária | `--cor-grafite-fundo` |
| Coberturas | `--cor-nevoa` |
| Empresas | `--cor-grafite-placa` |
| Como contratar | `--cor-branco` |
| Contratar | `--cor-nevoa` |
| Dúvidas | `--cor-branco` |
| Rodapé | `--cor-grafite-fundo` |

### Tipografia

- **Montserrat Variable** (títulos, botões, números): é a construção das letras gravadas no logo, com W de vértice reto e C quase circular. Peso 640, o do logo. Sempre em caixa normal, nunca tudo em maiúsculas.
- **Atkinson Hyperlegible Next Variable** (todo o resto): criada pelo Braille Institute para quem enxerga pouco. Distingue I, l e 1. Combina com um público de mais de 50 anos no celular.
- O zero original da Atkinson é cortado. `tokens.css` troca só esse algarismo por uma versão sem corte, feita do próprio zero da Atkinson (mesmo peso e largura); use `var(--fonte-texto)` e não escreva o nome da fonte direto.
- `text-wrap: balance` nos títulos, `text-wrap: pretty` nos parágrafos, `max-width: var(--largura-leitura)` em texto corrido.

### Grade

12 colunas, `--vao-grade`, conteúdo até 1280px, margem lateral `--margem-pagina`. Pontos de quebra: **64rem (1024px)** troca a composição de celular pela de computador; **48rem (768px)** só permite duas colunas em listas e campos curtos. Em 200% de zoom o computador cai na composição de celular, o que é o esperado.

## 3. Marca: arquivos e uso

| Arquivo | Uso |
|---|---|
| `emblema.svg` | Abertura (embutido no HTML, versão estática) e fonte da extrusão 3D. ViewBox 0 0 400 420, centro do anel em (200, 200) |
| `emblema-traco.svg` | Mesmas partes em linha central, para `stroke-dashoffset` |
| `logo-horizontal.svg` | Cabeçalho e rodapé, por `<img alt="WillCare">`. Só em fundo escuro (letras claras) |
| `logo-circular.webp` / `.png` | O logo original, 606px, fundo transparente. Página de privacidade ou materiais. Não ampliar além de 606px |
| `logo-circular-128.webp` | Rodapé, painel |
| `favicon.svg`, `apple-touch-icon.png`, `icone-512.png` | Ícones |
| `compartilhar.jpg` | `og:image`, 1200x630 |
| `fita-etapas.svg` | O W da seção "Como contratar" no computador |

**Ids do emblema:** `anel`, `losango`, `cruz` (grupo: `cruz-topo`, `cruz-elo`, `cruz-esquerda`, `cruz-direita`, `cruz-base`), `fita` (grupo: `fita-esquerda`, `fita-direita`), `folha`. No traço, `folha` é um grupo: `folha-contorno`, `folha-nervura`. Embuta o emblema no HTML uma única vez, senão os ids se repetem.

**Notas para o 3D:** 
- Cada `<path>` gera 1 forma sem furos no SVGLoader (testado). O id está em `path.userData.node.id` e o do grupo em `parentNode.id`.
- `fita` entra cerca de 8 unidades no `anel` e na `folha`, no mesmo plano. É proposital: esconde o chanfro na emenda e a peça parece fundida. Manter a mesma `depth` e a mesma posição z nessas três partes, com o mesmo material.
- Funcionou no teste: `depth: 16`, `bevelThickness: 2`, `bevelSize: 1.4`, `bevelOffset: -1.4`, `bevelSegments: 3`, `curveSegments: 8`. O `bevelOffset` negativo conserva a largura original; chanfro maior que 2 fecha a nervura da folha.
- O eixo y do SVG é para baixo: `scale.y = -1` no grupo e centralizar em (-200, 206).
- O anel já vem dividido em 16 trechos por lado para não ficar facetado.

**Notas para o traço:** a linha padrão tem 6 de espessura. Para revelar o emblema preenchido usando o traço como máscara, engrosse: anel 20, losango 24, cruz 32, fita 34, folha 40. Com esses valores o traço cobre 100% do preenchimento (medido).

## 4. Componentes

### Botões
Altura 56px (48px no cabeçalho), raio `--raio-medio`, Montserrat 640 a 18px, recuo lateral 28px. Texto diz a ação, sem seta.

| Tipo | Normal | Hover | Pressionado | Foco |
|---|---|---|---|---|
| Principal | `--botao-fundo`, `--botao-texto`, `--sombra-botao` | fundo `--botao-fundo-ativo` | `inset 0 2px 4px rgb(16 19 22 / .35)`, sem mover | contorno 3px, respiro 3px |
| Secundário no escuro | sem fundo, contorno 2px `--borda-campo-no-escuro` | contorno `--cor-ouro-claro` | fundo `--cor-grafite-linha` | contorno 3px |
| Secundário no claro | sem fundo, contorno 2px `--texto-no-claro` | fundo `--texto-no-claro`, texto branco | igual ao hover | contorno 3px |
| Link de texto | sublinhado 2px, afastado 0,2em, cor de link | sublinhado 3px | igual | contorno 3px |

Foco: `--foco-no-escuro` ou `--foco-no-claro`, por `:focus-visible`, conforme o fundo ao redor. Enviando: rótulo vira "Enviando…", `aria-disabled="true"`, largura não muda. Nunca usar botão desabilitado para esconder campo inválido: a pessoa clica e o erro explica.

Não usar o verde nem o ícone do WhatsApp: a palavra basta e o botão continua da WillCare.

### Campos
Rótulo sempre visível acima, peso 650. Campo de 56px, fundo branco, contorno 2px `--borda-campo-no-claro`, raio `--raio-pequeno`, texto no tamanho do corpo. Ajuda entre rótulo e campo, em `--tamanho-nota`. Texto de exemplo no campo só como complemento, com `--texto-suave-no-claro`.
- Hover: contorno `--texto-no-claro`.
- Erro: contorno `--erro-no-claro`, mensagem embaixo começando por "Erro: " só para leitor de tela, ligada por `aria-describedby`, `aria-invalid="true"`. Some assim que o valor fica válido. Validar ao sair do campo e ao avançar, nunca enquanto a pessoa digita pela primeira vez.
- Correto: sem verde, sem selo.

### Opções grandes (perfil e benefícios no formulário)
`input` real (rádio ou caixa) à esquerda, 24px, e texto à direita; a linha inteira é o rótulo, no mínimo 64px, separadas por fio. Marcada: fundo `--cor-nevoa`, barra de 4px `--cor-ouro` na esquerda, texto em peso 650. A marcação do próprio `input` já informa o estado, a cor só reforça. `accent-color: var(--texto-no-claro)`.

### Acordeão (Dúvidas; Coberturas no celular)
`<details>` e `<summary>` nativos. Pergunta em `--tamanho-item`, linha inteira clicável, no mínimo 64px. Sinal de mais feito com dois traços de 2px à direita; aberto, o traço vertical gira e vira menos. Várias podem ficar abertas.

### Filtro de coberturas
Busca (`type="search"`) e grupo de rádios com aparência de botão, 48px, raio `--raio-pequeno`, quebrando em linhas (sem rolagem lateral escondida). Selecionado: fundo `--texto-no-claro`, texto branco. Resultado em `aria-live="polite"`: "24 coberturas", "3 coberturas para “traslado”", "1 cobertura para “cremação”".

### Barra fixa do celular
`--altura-barra-celular` mais `env(safe-area-inset-bottom)`, fundo `--cor-grafite`, `--sombra-barra`. Dois botões de 52px: "Contratar" (principal, 3 partes) e "WhatsApp" (secundário, 2 partes). Aparece quando os botões da abertura saem da tela. Some dentro de `#contratar` e enquanto um campo tem foco, para não cobrir o formulário. Sem JavaScript, fica sempre visível. O `body` reserva a altura dela no fim.

### Link "Pular para o conteúdo"
Primeiro item da página, visível ao receber foco.

## 5. Seções

### 5.1 Cabeçalho

```
1440  [emblema WillCare]        Benefícios  Coberturas  Para empresas  Como contratar  Dúvidas  [Contratar]
390   [emblema WillCare]                                                                    [Menu]
```

Fixo no topo (`sticky`), grafite, 76px no computador e 64px no celular. Logo com 46px e 40px de altura. Depois de rolar 8px, ganha um fio inferior `--cor-grafite-linha`. Itens em 17px, texto claro; hover sublinha em ouro 2px; seção atual com o mesmo sublinhado e `aria-current="true"`.

Celular: botão com a palavra "Menu" (não só o ícone), 48px. Abre painel de tela cheia, grafite, itens em `--tamanho-h3` separados por fio, "Contratar" e "Falar no WhatsApp" no fim, telefone e horário embaixo. O botão vira "Fechar". Prende o foco, fecha com Esc e ao tocar num item. Sem JavaScript, o botão leva ao rodapé, que repete os links.

### 5.2 Abertura

```
1440 (altura natural, cerca de 670px; não forçar 100vh)
| col 1 a 7                              | col 8 a 12                    |
| Médico, farmácia                       |        ( emblema 3D )         |
| e amparo para                          |        largura 500px          |
| toda a família.                        |        losango aponta para    |
| apoio (3 a 4 linhas, 33rem)            |        a folha branca         |
| [Contratar] [Falar no WhatsApp]        |                               |

390
| (emblema 148px, à esquerda)            |
| Médico, farmácia                       |
| e amparo para                          |
| toda a família.                        |
| apoio                                  |
| [ Contratar                          ] |
| [ Falar no WhatsApp                  ] |
| ,-- folha branca já visível em 844px --|
```

- Título (`h1`): "Médico, farmácia e amparo para toda a família."
- Apoio: "A WillCare reúne telemedicina, desconto em medicamentos, clube de vantagens e assistência funerária. Para você, sua família ou sua empresa, em todo o Brasil."
- Botões: "Contratar" (vai a `#contratar`), "Falar no WhatsApp".

**Emblema 3D:** fica em `[data-emblema]`, colunas 8 a 12, proporção 400/420 reservada em CSS para não haver salto. O SVG embutido está sempre lá; o canvas entra por cima quando estiver pronto e só então o SVG fica invisível (`visibility: hidden`, sem remover). Fundo do canvas transparente. Luz principal de cima e da esquerda, como na foto do logo. É decorativo: `aria-hidden="true"`, porque o nome já está no cabeçalho.

### 5.3 Acesso rápido

```
1440  folha branca, 1280px, cantos de cima com raio 24, encostada no fim da abertura
| Do que           | Falar com um médico          | Pagar menos no remédio         |
| você precisa?    | Por vídeo, a qualquer dia…   | Na Droga Raia e na Drogasil    |
| (4 colunas)      |------------------------------|--------------------------------|
|                  | Amparo na hora da perda      | Benefícios para minha empresa  |
|                  | Assistência funerária…       | Saúde e farmácia para a equipe |

390  folha de borda a borda; título e quatro linhas de no mínimo 80px, com fio entre elas
```

Título `h2`: "Do que você precisa?". Cada atalho é um link inteiro (título em bronze, `--tamanho-item`; apoio em `--texto-suave-no-claro`):

| Título | Apoio | Destino |
|---|---|---|
| "Falar com um médico" | "Por vídeo, a qualquer dia e hora" | `#telemedicina` |
| "Pagar menos no remédio" | "Na Droga Raia e na Drogasil" | `#farmacia` |
| "Amparo na hora da perda" | "Assistência funerária para a família" | `#funeraria` |
| "Benefícios para minha empresa" | "Saúde e farmácia para a equipe" | `#empresas` |

Hover: o fio de cima passa a ouro 3px, crescendo da esquerda. Sem ícones.

### 5.4 Benefícios (`#beneficios`)

Quatro blocos, cada um com seu id (`telemedicina`, `farmacia`, `vantagens`, `funeraria`) e um `h2`. Um `h2` só para leitor de tela, "Benefícios", abre o conjunto e os quatro títulos descem para `h3` com aparência de `h2`. Todos terminam com as mesmas duas ações, na ordem: "Incluir no meu pedido" (marca o benefício no formulário e leva a `#contratar`) e "Ver as coberturas" (leva a `#coberturas` já filtrado). Preço, se `precoMensal` existir, vem logo acima das ações; senão "Valor na proposta".

**a) Telemedicina: o maior bloco.** O anel do logo vira um mostrador de 24 horas.

```
1440
 (anel 620px, sangrando 150px |  Um médico por vídeo,
  para fora da tela à         |  a qualquer dia e hora
  esquerda, com "24h"         |  texto
  dentro)      col 1 a 6      |  Psicologia, nutrição e especialistas  (condição)
                              |  [Incluir no meu pedido]  Ver as coberturas
390
 | Um médico por vídeo, a qualquer dia e hora      |
 | texto                                           |
 | ações                                           |
 | clínico geral por vídeo,   ( anel 240px, "24h", |
 | todos os dias                sangra 50px )      |
```

O anel fica à **esquerda** e cortado pela borda, para não repetir a composição da abertura, que tem o emblema inteiro à direita. Usar o `d` de `#anel` em `--texto-no-claro` e o losango em ouro. "24h" em `--tamanho-numero`. A legenda "clínico geral por vídeo, todos os dias" fica embaixo do número, dentro do anel, no computador; no celular ela vai para a esquerda do anel, senão a borda da tela a corta. A seção usa `overflow-x: clip`; acima de 1440px, aumentar o recuo negativo para o anel continuar saindo da tela.
- Título: "Um médico por vídeo, a qualquer dia e hora"
- Texto: "Consulta com clínico geral sem sair de casa. Quando o médico indicar, a receita, o atestado e o pedido de exame chegam por e-mail ou SMS."
- Segundo parágrafo: "Também há consultas com especialistas, com agendamento, sessões de psicologia e consultas de nutrição, conforme o plano contratado."
- Nota: "Prestado pela Rapidoc. Telemedicina não é plano de saúde."

**b) Farmácia: tipografia e tabela.**

```
1440
| Pague menos no remédio,            (largura toda, h2)                    |
| na Droga Raia e na Drogasil                                             |
| texto e ações (col 1 a 5)  | Medicamentos genéricos e de marca | condição |
|                            | Exames, vacinas e serviços        | condição |
|                            | Lembretes de uso e de recompra    | condição |
390  título, texto, lista com a condição embaixo de cada item, ações
```

- Título: "Pague menos no remédio, na Droga Raia e na Drogasil"
- Texto: "O desconto vale para medicamentos genéricos e de marca, pelo convênio Univers. O percentual depende do plano contratado."
- Tabela: itens e condições vindos do catálogo, exceto vacinação na empresa, que está em Empresas.
- Nota: "Benefício da RD Saúde."

**c) Vantagens: uma frase grande no lugar de cartões.** Um parágrafo em `--tamanho-h3`, Montserrat peso `--peso-titulo-leve`, ocupando as colunas 1 a 9; ações e nota nas colunas 10 a 12, alinhadas embaixo.
- Título: "Vantagens para o dia a dia"
- Frase: "Descontos em lojas físicas e online, cashback, ingressos de cinema, giftcards, clínicas e laboratórios parceiros. E teleconsulta para o seu pet."
- Texto menor: "A carteirinha é virtual e o acesso é por CPF, para titulares e dependentes elegíveis. A teleconsulta para pets depende do plano contratado."
- Nota: "Clube do Grupo Zelo (Du Benefícios). Não é plano de saúde."
- Celular: a mesma frase em 24px, depois texto, nota e ações.

**d) Assistência funerária: silêncio.** Fundo `--cor-grafite-fundo`, `--espaco-secao` maior em cima e embaixo, coluna única de 38rem começando na coluna 4. Sem imagem, sem ouro, sem animação de entrada. As duas ações aparecem como links de texto claros, não como botão.

```
1440 |            | Alguém para resolver tudo,                  |            |
     |            | quando a família mais precisa               |            |
     |            | texto                                       |            |
     |            | links                                       |            |
390  coluna única com margem normal
```

- Título: "Alguém para resolver tudo, quando a família mais precisa"
- Texto: "Dos documentos à cerimônia, a equipe do Grupo Zelo orienta a família e cuida das providências previstas no plano: remoção, preparação, velório, sepultamento e traslado."
- Segundo parágrafo: "A rede do Grupo Zelo atende em mais de 2.000 cidades. A cremação é possível quando incluída no plano ou contratada como adicional. O traslado tem limite de distância definido em contrato."
- Links: "Incluir no meu pedido", "Ver as coberturas", "Falar com a WillCare no WhatsApp".

### 5.5 Coberturas (`#coberturas`)

```
1440
| Quais são as coberturas?   | Telemedicina                    7 coberturas |
| texto                      | Rapidoc                                       |
| [ Buscar cobertura      ]  |-----------------------------------------------|
| [Todas][Telemedicina]…     | Clínico geral por vídeo, 24 horas |           |
| 24 coberturas              |-----------------------------------------------|
| (acompanha a rolagem)      | Sessões de psicologia  | Conforme o plano…    |
  col 1 a 4                    col 5 a 12: item 1fr, condição 1fr

390
| título, texto, busca, filtro em linhas          |
| Telemedicina, 7 coberturas                 [+]  |  grupos em <details>,
| Farmácia, 4 coberturas                     [+]  |  o primeiro já aberto
```

- Título: "Quais são as coberturas?"
- Texto: "Procure pelo que você precisa. Quando existe uma condição, ela aparece junto do item."
- Rótulo da busca: "Buscar cobertura". Exemplo: "Ex.: psicologia".
- Filtros: "Todas" e o `nome` de cada benefício.
- Item com `condicao: null`: célula vazia, sem traço nem "sem restrição" (isso seria promessa).
- Busca ignora acento e maiúscula, procura em nome, condição e benefício, e marca o trecho com `<mark>` (fundo `--cor-ouro-claro`, texto escuro). Ao buscar no celular, os grupos com resultado abrem sozinhos.
- Vazio: "Nenhuma cobertura com “{termo}”." e "Tente uma palavra mais curta ou pergunte para a gente no WhatsApp." com "Limpar busca" e "Perguntar no WhatsApp" (mensagem pronta com o termo).
- Fim da lista: "Coberturas, limites e carências seguem o termo de adesão de cada benefício."
- Semântica: `<table>` por grupo, com cabeçalhos "Cobertura" e "Condição" (só para leitor de tela). Em celular, a condição vai para baixo do item, 16px, `--texto-suave-no-claro`.

### 5.6 Empresas (`#empresas`)

Fundo `--cor-grafite-placa`. Composição de pergunta e resposta: a necessidade à esquerda, como a WillCare ajuda à direita.

```
1440
| Cuide da equipe e da operação                                          |
| texto (col 1 a 7)                                                      |
|------------------------------------------------------------------------|
| Menos faltas               | O funcionário fala com um clínico geral…  |
| Saúde mental e NR-1        | …                                         |
| Remédio mais barato        | …                                         |
| Vacinação                  | …                                         |
| Benefício com a sua marca  | …                                         |
| [Pedir proposta para minha empresa]   Falar no WhatsApp                |
390  cada linha empilhada: necessidade em destaque, ajuda embaixo
```

- Título: "Cuide da equipe e da operação"
- Texto: "Um só atendimento para levar telemedicina, farmácia e vantagens a quem trabalha com você."

| Necessidade (Montserrat, `--tamanho-item`, ouro) | Como ajuda |
|---|---|
| "Menos faltas" | "O funcionário fala com um clínico geral por vídeo, a qualquer hora, sem precisar se deslocar. Isso ajuda a reduzir faltas." |
| "Saúde mental e NR-1" | "Apoio psicológico e psiquiátrico, conforme o plano contratado. Ajuda a empresa na adequação à NR-1, mas não substitui as demais exigências da norma." |
| "Remédio mais barato" | "Benefício farmácia com desconto na Droga Raia e na Drogasil. O percentual depende do plano." |
| "Vacinação" | "Campanhas agendadas, na farmácia ou na própria empresa." |
| "Benefício com a sua marca" | "Telemedicina com a identidade da sua empresa." |

O botão marca o perfil "Para minha empresa" no formulário.

### 5.7 Como contratar (`#como-contratar`)

A fita do logo, aberta: um W largo com quatro traços, um por passo, terminando na folha quando o contrato é ativado. A numeração é legítima porque é sequência (`<ol>`).

```
1440
| Quatro passos até o benefício ativo                                    |
|  /\                 __                                      folha      |
| /  \              /    \                                  /            |
|     \           /        \                              /              |
|       \_______/            \__________________________/                |
| 1. Escolha…    | 2. Envie…       | 3. Leia…        | 4. Assine…       |
390
| | 1. Escolha os benefícios       fita vertical de 6px à esquerda,
| |    texto                       folha pequena no fim do passo 4
| | 2. Envie o pedido
```

Computador: `fita-etapas.svg` embutido, largura toda, `aria-hidden`, quatro colunas de texto embaixo alinhadas às colunas 1, 4, 7 e 10. Celular: borda vertical em ouro e a `folha` com 28px no fim.
- Título: "Quatro passos até o benefício ativo"
1. "Escolha os benefícios": "Monte o pedido aqui no site, para você, sua família ou sua empresa."
2. "Envie o pedido": "Você recebe um número de protocolo e segue para o WhatsApp da WillCare."
3. "Leia o termo de adesão": "A WillCare envia o termo oficial. Confira as coberturas, os limites e as regras antes de assinar."
4. "Assine e ative": "Com o termo assinado, cada benefício é ativado conforme as suas regras."
- Ação: "Começar meu pedido".

### 5.8 Contratar (`#contratar`)

```
1440
| Monte o seu pedido                                                     |
| ,---- folha branca, 44rem ------------.   Seu pedido (acompanha)       |
| | Etapa 2 de 4: Benefícios            |   Para minha família           |
| | ====------                          |   Telemedicina                 |
| | (opções)                            |   Farmácia                     |
| | [Voltar]              [Continuar]   |   Valor na proposta            |
| '-------------------------------------'                                |
390  folha sem moldura, de borda a borda; "Seu pedido" só na etapa Conferir
```

- Título: "Monte o seu pedido". Apoio: "São quatro etapas curtas. Enviar o pedido não é assinar contrato: o termo de adesão vem depois, para você ler com calma."
- Folha: branca, `--raio-grande`, `--sombra-folha`, recuo 40px (20px no celular).
- Progresso: texto "Etapa 2 de 4: Benefícios" e barra de 4px em `--texto-no-claro` sobre `--cor-nevoa-linha`. Ao trocar de etapa o foco vai para o título dela. As respostas não se perdem ao voltar.
- "Seu pedido": texto simples sobre a névoa, sem caixa. Vazio: "Os benefícios escolhidos aparecem aqui."
- Sem JavaScript: as quatro etapas aparecem em sequência, e um aviso com o link do WhatsApp explica que o envio pelo site precisa de JavaScript.

| Etapa | Conteúdo |
|---|---|
| 1. "Para quem é?" | Rádios com os nomes de `PERFIS` |
| 2. "Quais benefícios você quer?" | Caixas de marcar com `nome`, `resumo`, `parceiro` e preço ou "Valor na proposta". Ajuda: "Pode escolher mais de um." |
| 3. "Seus dados" | Ver campos abaixo |
| 4. "Confira o pedido" | Resumo com "Alterar" em cada bloco, `AVISO_LEGAL` visível (16px, sem rolagem interna), consentimento e botão "Enviar pedido" |

Campos: "Nome completo"; "WhatsApp com DDD" (ajuda: "É por aqui que enviamos o termo de adesão."); "E-mail (opcional)"; "Cidade"; "Estado" (lista); "Nome da empresa" (só no perfil empresa); "Quantas pessoas vão usar?" (some no perfil individual e vale 1); "Quer contar mais alguma coisa? (opcional)" com a ajuda "Não escreva CPF nem informações de saúde aqui.". Usar `autocomplete` e `inputmode` adequados. Cidade e estado lado a lado só a partir de 768px.

Consentimento: "Concordo que a WillCare use estes dados para responder ao meu pedido. Leia a política de privacidade."

Erros:

| Situação | Texto |
|---|---|
| Sem perfil | "Escolha para quem é o benefício." |
| Sem benefício | "Escolha pelo menos um benefício." |
| Nome | "Escreva seu nome completo." |
| WhatsApp | "Confira o número com DDD, por exemplo (31) 91234-5678." |
| E-mail | "Confira o e-mail. Falta algo como @ ou .com." |
| Cidade / estado | "Escreva sua cidade." / "Escolha o estado." |
| Empresa | "Escreva o nome da empresa." |
| Vidas | "Informe um número de 1 a 100000." |
| Consentimento | "Marque esta opção para enviar o pedido." |
| 422 | Volta à primeira etapa com problema, foco no campo, mensagem vinda da API |
| 429 | "Recebemos muitos envios seguidos deste aparelho. Aguarde alguns minutos ou continue pelo WhatsApp." |
| 503 | Título "Seu pedido ainda não foi registrado"; "O site não conseguiu guardar os dados agora. Envie o mesmo pedido pelo WhatsApp, a mensagem já está pronta." Botão "Enviar pelo WhatsApp" |
| Sem conexão | "Sem conexão com a internet. Suas respostas continuam aqui; tente de novo quando a conexão voltar." Botão "Tentar de novo" |

Sucesso (troca o conteúdo da folha, foco no título): desenho da fita em W com folha, 120px; título "Pedido registrado"; "Seu protocolo" com o número em `--tamanho-h3` e botão "Copiar protocolo" (vira "Protocolo copiado"); "Falta um passo: mande a mensagem no WhatsApp para a WillCare enviar o termo de adesão. O atendimento é das 9h às 17h."; botão principal "Continuar no WhatsApp"; link "Fazer outro pedido". Não abrir o WhatsApp sozinho. Não usar a palavra "contratado": nada foi assinado ainda.

### 5.9 Dúvidas (`#duvidas`)

```
1440 | Dúvidas frequentes (col 1 a 4) | acordeão (col 5 a 12) |
     | "Não achou a sua?"  Perguntar no WhatsApp              |
390  título, acordeão, convite ao WhatsApp no fim
```

1. **"Quais são as coberturas?"** "Depende dos benefícios que você escolher: telemedicina, farmácia, vantagens do dia a dia e assistência funerária. A lista completa, com a condição de cada item, está em Coberturas." (link)
2. **"Quem pode contratar?"** "Pessoas, famílias e empresas de todo o Brasil. Não há limite de idade para aderir. Alguns benefícios têm faixas etárias e regras próprias, que constam no termo de adesão."
3. **"Como funciona a contratação?"** "Por termo de adesão. Você monta o pedido no site, recebe um protocolo e continua no WhatsApp. A WillCare envia o termo oficial para você ler e assinar."
4. **"Quanto custa?"** Com `precoMensal` vazio: "O valor vem na proposta, antes de você assinar o termo de adesão." Com preço: mostrar os valores do catálogo.
5. **"Telemedicina é plano de saúde?"** "Não. Telemedicina e clube de descontos não são plano de saúde. A telemedicina oferece consultas por vídeo, com receita, atestado e pedido de exame quando o médico indicar."
6. **"Posso incluir dependentes?"** "Na telemedicina, conforme o plano contratado. No clube de vantagens, a carteirinha virtual vale para titulares e dependentes elegíveis."
7. **"De quanto é o desconto na farmácia?"** "O percentual depende do plano contratado. O desconto vale na Droga Raia e na Drogasil, para medicamentos genéricos e de marca."
8. **"A cremação está incluída?"** "Quando faz parte do plano ou é contratada como adicional. O termo de adesão informa o que está incluído no seu caso."
9. **"Qual é o horário de atendimento?"** "A WillCare atende no WhatsApp das 9h às 17h. O clínico geral por vídeo, da telemedicina, atende 24 horas."

### 5.10 Rodapé

```
1440 | logo-circular 128px | Fale com a WillCare       | Site          | Parceiros          |
     |                     | WhatsApp (31) 97126-4856  | Benefícios…   | Rapidoc            |
     |                     | Das 9h às 17h             |               | RD Saúde           |
     |                     |                           |               | Grupo Zelo         |
     |                     |                           |               | Zelo Empresas      |
     |---------------------------------------------------------------------------------------|
     | AVISO_LEGAL (largura de leitura)          WillCare Gerenciamento   Privacidade        |
390  contato primeiro, depois links, parceiros, aviso; espaço para a barra fixa
```

Aviso em 16px, `--texto-suave-no-escuro`. Parceiros só em texto. Não informar CNPJ, e-mail, endereço, redes sociais nem dias da semana enquanto o cliente não enviar.

### Privacidade
Mesmo cabeçalho e rodapé, fundo branco, coluna única de `--largura-leitura`, `h1` em `--tamanho-h2`.

## 6. Movimento: ganchos `data-anima`

Regra: conteúdo visível por padrão. A animação parte do estado final em CSS e só esconde algo depois de carregada, e nunca em `prefers-reduced-motion`. Seções fora desta tabela não animam. "Computador" quer dizer 1024px ou mais **e** `(pointer: fine)`.

| Gancho | Onde | Computador | Celular | Intenção |
|---|---|---|---|---|
| `[data-emblema]` | Abertura | O emblema 3D chega de lado (cerca de 50 graus) e assenta de frente em 1,6s. Depois acompanha o ponteiro em até 8 graus. Ao sair da abertura, gira cerca de 25 graus presos à rolagem. Parado quando fora da tela | Sem 3D: traço desenhado uma vez em 1,4s e troca pelo preenchido | Mostrar que o logo é objeto, com peso |
| `abertura-titulo` | `h1` | Linhas sobem de trás de uma máscara, 0,9s, 80ms entre linhas, junto do emblema | Nenhum | Uma entrada só, orquestrada |
| `folha-acesso` | Folha branca | Sobe 48px presa à rolagem inicial | Nenhum | A pergunta vem ao encontro da pessoa |
| `anel-24h` | Telemedicina | O anel se fecha como mostrador durante a rolagem, do losango ao losango | Desenha uma vez, 1s | O dia inteiro coberto |
| `tabela-farmacia` | Farmácia | Os fios das linhas crescem da esquerda, 60ms entre eles | Nenhum | Dar leitura à tabela |
| `capsula` | Farmácia | A fita entra pela direita, contorna meia cápsula, e a outra metade se enche com a rolagem | Pequena e parada | A fita do logo vira o remédio |
| `ingresso` | Vantagens | A fita contorna um ingresso grande e termina em folha | Só um ramo curto e parado | O clube como algo que se tem na mão |
| `frase-vantagens` | Vantagens | Palavras passam de cinza (`--texto-suave-no-claro`, ainda legível) para texto pleno com a rolagem | Nenhum | Ler a lista como conversa |
| `funeraria` | Funerária | **Nenhum movimento.** O gancho existe para deixar isso explícito | Nenhum | Respeito |
| `filtro-coberturas` | Coberturas | Itens mudam de lugar em 220ms ao filtrar | Só opacidade, 120ms | Mostrar o que mudou |
| `linhas-empresas` | Empresas | A necessidade da linha mais próxima do centro fica em ouro claro | Nenhum | Guiar a leitura |
| `fita-etapas` | Como contratar | A fita se desenha presa à rolagem (`#etapas-fita`); a folha (`#etapas-folha`) abre a partir da haste no fim | Fita vertical cresce com a rolagem, `scaleY` | O segundo momento da marca |
| `etapa-formulario` | Contratar | Etapa desliza 24px no sentido do avanço, 420ms | Troca por opacidade, 220ms | Indicar direção |
| `confirmacao` | Sucesso | Fita em W se desenha em 1,6s | Igual, 1s | Recompensa única |

Curvas: chegada com `--curva-saida`, traço com `--curva-desenho`, ligado à rolagem sem curva. Só `transform`, `opacity` e `stroke-dashoffset`. Com movimento reduzido: tudo no estado final, emblema estático, Lenis desligado.

## 7. O que não fazer

- Rótulo pequeno em maiúsculas acima de título, "→" em botão, textos ligados por ponto no meio, palavra do título em outra cor.
- Três ou quatro cartões iguais com ícone. Não há ícones decorativos no site.
- Fotos de banco de imagem de família sorrindo, médico apontando ou aperto de mãos. Também não desenhar tela falsa de aplicativo nem carteirinha falsa: as reais são dos parceiros.
- Dourado em texto, ícone ou contorno sobre fundo claro. Degradê dourado em texto.
- Creme, bege ou preto puro.
- Raio em seções, listas e tabelas; sombra fora da folha do formulário e dos botões.
- Contador animado, "mais de X clientes", selo, nota, depoimento, "resposta em X minutos".
- Emblema girando sem parar, cursor personalizado, partículas, som.
- Logotipo de parceiro.
- Vender com urgência na assistência funerária.
