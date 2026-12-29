# Parecer do Juiz

Data: 29/12/2026. Critério: `BRIEF.md`. Tudo foi conferido rodando o site construído em uma cópia, com pedidos reais gravados em pasta temporária.

**Veredito: aprovado com ressalvas.** Nada impede mostrar ao cliente. Os cinco itens "Importante" devem ser corrigidos antes de publicar.

## Notas

| Agente | Nota |
|---|---|
| 1 Animações | 8,5 |
| 2 Skills | 9 |
| 3 Back | 9 |
| 4 Front | 8 |
| 5 End (finalização) | 7,5 |
| 6 Design | 8,5 |

### 1 Animações: 8,5
**Certo**
- O emblema 3D é fiel ao logo: chega de lado, assenta de frente e acompanha o ponteiro.
- No celular há só o traço do emblema, o anel e a fita dos passos. Celular e tablet deitado não baixam o 3D.
- Texto legível durante todo o movimento. A assistência funerária não anima.
- Voltar a rolagem, recarregar no meio e redimensionar (1440, 700, 1280) deixam tudo no lugar.
- Movimento reduzido: nenhuma animação, sem 3D e sem rolagem suave.

**Errado**
- Montar o 3D segura a página por cerca de 0,4 s (item 9).
- Duas dúvidas em aberto, D1 e D2.

### 2 Skills: 9
**Certo**
- As seis são só texto e licença: sem script, binário ou link simbólico. Não encontrei comando de instalação nem ordem escondida.
- São pertinentes, e as notas locais fazem o brief prevalecer, inclusive sobre a `cro`, que sugere prova social.

**Errado**
- `threejs-*` e `cro` citam skills que não foram instaladas (item 11).

### 3 Back: 9
**Certo**
- 21 envios malformados ou hostis: resposta correta em todos, sem erro 500 e sem dado pessoal no log.
- Fórmulas na planilha neutralizadas. HTML malicioso aparece como texto no painel.
- 25 chaves erradas ao mesmo tempo: 10 recusadas e 15 bloqueadas, mesmo com IP forjado no cabeçalho.
- Outra origem recebe 403; tentativas de ler arquivos fora da pasta recebem 404.
- 503 honesto sem banco, com banco fora do ar e com disco sem permissão.
- 153 testes passam.

**Errado**
- Repetir um envio cuja resposta se perdeu cria um segundo pedido (item 1).

### 4 Front: 8
**Certo**
- As três jornadas (telemedicina aos 65 anos, dono de empresa, família em luto) funcionam; as duas primeiras foram até o protocolo.
- Voltar preserva os dados. Os erros dizem como corrigir. Sem JavaScript, o conteúdo e o WhatsApp continuam.
- Zero violações no axe (WCAG A e AA) nas quatro páginas e na etapa 3 com erros. Teclado em ordem.
- Sem rolagem lateral de 320 a 1920 px.
- Nada inventado: sem preço, número, selo, percentual, nem programas gratuitos ou benefícios de funcionários da RD.

**Errado**
- A busca nega coberturas que existem (item 2).
- Falta o horário para quem está em luto (item 4), e um dos dois diferenciais do cliente está escondido (item 5).

### 5 End (finalização): 7,5
**Certo**
- Celular em 4G lento simulado: conteúdo principal em 0,84 s, sem salto de layout, 167 kB.
- Trocar preço, telefone e horário no catálogo reflete em todas as páginas.
- Metadados sem domínio inventado. README claro e honesto sobre o que falta.

**Errado**
- Preço digitado errado vai ao ar como "R$ NaN/mês" com testes e construção aprovados (item 3).
- Um teste ponta a ponta falha de forma intermitente (item 6).

### 6 Design: 8,5
**Certo**
- Parece trabalho de estúdio, não modelo pronto. A fita do logo vira cápsula, ingresso e caminho dos passos, e cada seção tem composição própria.
- Preto e dourado fiéis ao logo, letra grande, contraste alto. Lembra a Unimed só na lógica de acesso rápido.

**Errado**
- `DESIGN.md` proíbe o que o site faz de melhor (item 7).

## Correções

### Bloqueia
Nenhuma.

### Importante

1. **O site afirma "Seu pedido ainda não foi registrado" quando ele pode ter sido.** Dono: Front, com apoio do Back.
   - Onde: `src/js/pedido.js:169-185` e `:165`; `api/solicitacoes.js:13`.
   - Reproduzir: deixar o servidor gravar e derrubar a resposta. O pedido WC-2026-QQYHH6 foi gravado, a tela negou, e "Tentar de novo" criou o WC-2026-CC2MWG. A mensagem do WhatsApp repete a afirmação falsa.
   - Fazer: no caso `semResposta`, usar outro título ("Não conseguimos confirmar o seu pedido") e outra frase no WhatsApp. Mandar um identificador do envio para a repetição devolver o mesmo protocolo.

2. **A busca de coberturas nega o que existe.** Dono: Front.
   - Onde: `src/js/coberturas.js:10-14` e `:112`.
   - Reproduzir: buscar "remédio", palavra que o próprio site usa. Resposta: "Nenhuma cobertura com “remédio”". O mesmo com "enterro", "caixão" e "cachorro". "Médico" traz 8 itens, porque combina com "medicamentos".
   - "Psiquiatra" também dá zero, embora a seção Empresas ofereça apoio psiquiátrico (`index.html:167`).
   - Fazer: lista curta de sinônimos (remédio e medicamento, enterro e sepultamento, caixão e urna, cachorro ou gato e pet). Para "psiquiatra", levar a "especialistas" só depois de confirmar com o cliente (D4).

3. **Preço digitado errado é publicado como "R$ NaN/mês".** Dono: End.
   - Onde: `src/js/construcao/paginas.js:49`; promessa em `README.md:46`.
   - Reproduzir: `precoMensal: '49,90'` no catálogo. `npm test` e `npm run build` passam, e o erro aparece em toda a página.
   - Fazer: interromper a construção se o valor não for `null` nem número maior que zero, com mensagem em português, e cobrir com teste.

4. **Quem está em luto não vê horário nem carência perto do contato.** Dono: Front.
   - Onde: `index.html:121-126`.
   - Reproduzir: no celular, tocar em "Amparo na hora da perda". A seção oferece o WhatsApp sem dizer que o atendimento é das 9h às 17h. Carência só aparece no fim das coberturas, na conferência e no rodapé.
   - Fazer: junto dos links, uma frase com `{{horario}}` e "Limites e carências seguem o termo de adesão."

5. **"Sem limite de idade" está escondido.** Dono: Front.
   - Onde: `index.html:331`, única ocorrência, dentro de uma dúvida fechada.
   - É um dos dois diferenciais que o cliente informou e interessa ao público acima de 50 anos.
   - Fazer: levar para o apoio da abertura (`index.html:30`), como "sem limite de idade para aderir". Manter a explicação das faixas etárias na dúvida, que está correta.

### Detalhe

6. **Teste ponta a ponta instável.** Dono: End. Onde: `tests/ponta-a-ponta.mjs`, caso "sem rolagem lateral em 1440px". Falhou em 2 de 4 execuções, ao sair para `/privacidade.html` (15 s). Sem o 3D, a mesma saída leva 51 ms. Fazer: abrir as outras páginas em aba nova ou bloquear o 3D nesse caso. Ver D1.
7. **`DESIGN.md` desatualizado.** Dono: Design. Linha 18: a fita "só aparece três vezes". O site usa a fita também em Farmácia e Vantagens, e a tabela de movimento não traz `capsula` nem `ingresso`. Fazer: atualizar o documento, não o site.
8. **Privacidade imprecisa sobre o WhatsApp.** Dono: Front. Onde: `privacidade.html:48`. Diz que a mensagem "só é enviada se você tocar em enviar", mas nome, telefone e cidade já vão no endereço `wa.me/?text=` quando a pessoa abre o link. Fazer: dizer que, ao abrir o link, o WhatsApp recebe o texto.
9. **Montagem do 3D trava a página por cerca de 0,4 s.** Dono: Animações. Onde: `src/animacoes/emblema3d.js:144-178`. Medido: uma tarefa de 390 a 408 ms. Fazer: dividir a criação das partes em etapas ou adiar para um momento ocioso.
10. **A barra fixa do celular pisca ao abrir.** Dono: Front. Onde: `src/estilos/componentes.css:161`. Em 4G lento fica cerca de 1 s sobre "Do que você precisa?", repetindo "Contratar", e some. Fazer: com JavaScript ligado (`@media (scripting: enabled)`), começar recolhida.
11. **Skills citam outras não instaladas.** Dono: Skills. "See Also" de `threejs-materials` e `threejs-performance`, e as skills relacionadas da `cro`. Fazer: retirar ou avisar na nota local.

### Dúvidas (não confirmadas para um visitante real)

- **D1. 3D em computador fraco** (Animações). Sem placa de vídeo, sair da página logo depois de rolar e preencher o formulário travou a navegação em todas as tentativas; esperando 6 s, não travou. Só vi em placa simulada por software. Testar em um computador simples de verdade.
- **D2. Links internos no computador** (Animações). Quando a automação rolou e clicou no mesmo instante, a página parou até 1.030 px longe da seção, e os links seguintes herdaram o desvio. Com roda do mouse e teclado em ritmo humano, todos pararam no lugar certo.
- **D3. "24 horas" sem ressalva** (catálogo, confirmar com o cliente). O texto dele condiciona a telemedicina 24/7 do Grupo Zelo a regras do plano e faixa etária. O catálogo não traz condição para o clínico geral da Rapidoc.
- **D4. Psiquiatria** (catálogo, confirmar com o cliente). Aparece em Empresas, mas não na lista de coberturas.

## O que não foi verificado
Celular real, placa de vídeo real, leitor de tela, publicação na Vercel e banco Upstash de verdade.

## Situação depois das correções (nota da coordenação, não do Juiz)

Itens 1 a 11 corrigidos pelos donos. D1 e D2 investigadas e corrigidas em `src/animacoes/`. D3 e D4 dependem de resposta da WillCare. O Juiz não reavaliou as notas.
Para ver o emblema 3D em máquina sem placa de vídeo, abra o site com `?emblema=3d`.
