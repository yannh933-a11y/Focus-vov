# WillCare: guia de design

Valores em `src/estilos/tokens.css`, marca em `public/marca/`, conteúdo de catálogo em `shared/catalogo.js`. Os textos finais estão em `index.html` e, os que mudam conforme o público, em `src/js/publico.js`. Se algo aqui contrariar `BRIEF.md`, vale o brief. A primeira versão (grafite e dourado) está no histórico do git.

## 1. Organização da página

Portal de serviços, na lógica dos sites da Unimed: primeiro com quem o site fala, depois atalhos, serviços, consulta de coberturas, empresas e contratação.

| Ordem | Seção | Fundo | O que resolve |
|---|---|---|---|
| 1 | Faixa: Para você, Para a família, Para empresas | `--cor-petroleo` | Troca o fim do título, o apoio e o botão da abertura e adianta o perfil no pedido. Endereço próprio: `?para=familia`, `?para=empresa` |
| 2 | Cabeçalho | branco, fixo no topo | Menu e Contratar |
| 3 | Abertura | `--cor-saude` | O que a empresa faz e o emblema |
| 4 | Atalhos | cartões brancos sobre a abertura | Cinco necessidades, cada uma leva à resposta e marca o benefício no pedido |
| 5 | Benefícios | branco | Um cartão por benefício. Telemedicina e assistência funerária ocupam a largura toda; farmácia e vantagens dividem a linha |
| 6 | Coberturas | `--cor-nevoa` | Busca grande, filtros e lista por benefício (duas colunas no computador, acordeão no celular) |
| 7 | Empresas | `--cor-petroleo` | Argumentos e proposta |
| 8 | Como contratar | branco | Quatro passos |
| 9 | Contratar | `--cor-nevoa` | Pedido em quatro etapas |
| 10 | Dúvidas | branco | Perguntas em acordeão |
| 11 | Rodapé | `--cor-petroleo-fundo` | Contato, links, parceiros, avisos |

Não copiar da Unimed: verde, logo, letra, textos, fotos ou desenho das peças.

## 2. Princípios

1. **Cor de saúde, com folga.** Petróleo e verde-água sobre muito branco. Uma cor de ação por fundo: petróleo no claro, menta no escuro.
2. **O dourado é do logo.** Emblema, logo e losango do anel de 24 horas. Nunca em botão, texto ou fio.
3. **A ousadia fica no emblema.** Nada mais no site tem 3D, brilho ou textura.
4. **Cartões com pesos diferentes.** Largura, fundo e conteúdo mudam conforme o benefício. Só os atalhos e a folha do pedido têm sombra.
5. **Alinhamento à esquerda.** Exceção: o anel de 24 horas.
6. **A condição mora ao lado do benefício**, nunca em asterisco.

## 3. Letra

**Nunito Variable**, a única família: terminações redondas, fácil de ler em tela pequena. Títulos em peso 800, texto em 460, destaque em 700. Corpo a partir de 18px; 16px só em nota e condição. Sempre em caixa normal, nunca tudo em maiúsculas. Texto corrido até `--largura-leitura`.

## 4. Grade e formas

- 12 colunas, conteúdo até 1280px, margem `--margem-pagina`. **64rem (1024px)** troca a composição de celular pela de computador; **48rem (768px)** só permite duas colunas em listas e campos curtos.
- Botões e filtros em pílula; campos com raio de 10px; coberturas e dúvidas, 16px; benefícios, atalhos e folha do pedido, 24px.
- Alvo de toque mínimo de 48px. Foco de 3px, sempre visível.

## 5. Marca

| Arquivo | Uso |
|---|---|
| `emblema.svg` | Abertura (embutido no HTML) e fonte do 3D. ViewBox 0 0 400 420, centro do anel em (200, 200). O disco escuro atrás vem do CSS |
| `emblema-traco.svg` | As mesmas partes em linha central, para o desenho animado |
| `logo-horizontal.svg` | Fundo escuro (painel) |
| `logo-horizontal-escura.svg` | Fundo claro (cabeçalho e menu). Dourado mais fechado, para aparecer no branco |
| `logo-circular.webp` / `.png`, `logo-circular-128.webp` | O logo original. Rodapé e materiais. Não ampliar além de 606px |
| `fita-etapas.svg` | O W dos quatro passos |
| `favicon.svg`, `apple-touch-icon.png`, `icone-512.png`, `compartilhar.jpg` | Ícones e imagem de compartilhamento |

Os ícones de serviço são traços simples em `src/js/construcao/paginas.js` (`{{icone:nome}}`).

## 6. Movimento: ganchos `data-anima`

O conteúdo existe sem JavaScript. Com movimento reduzido, nada se move.

| Gancho | Computador | Celular |
|---|---|---|
| `abertura-titulo` | Linhas sobem de trás de uma máscara, uma vez | Parado |
| `data-emblema` | 3D de metal que acompanha o ponteiro e a rolagem, se houver placa de vídeo; senão, traço | Traço que se desenha uma vez |
| `atalhos` | Os cinco chegam em sequência, uma vez | Parados |
| `icones` | O ícone de cada benefício se desenha quando o cartão chega | Parados |
| `anel-24h` | Fecha com a rolagem e o losango dá a volta | Desenha uma vez |
| `filtro-coberturas` | O que fica anda até o novo lugar e o que chega aparece | Só aparece |
| `linhas-empresas` | A linha no centro da tela acende | Parado |
| `fita-etapas` | O W se desenha com a rolagem | Linha vertical acompanha a rolagem |
| `etapa-formulario`, `confirmacao` | Troca de etapa e desenho final | Mais curtos |
| Faixa de públicos | O fim do título desliza | Só aparece |

## 7. O que não fazer

- Creme, bege, grafite, roxo, degradê, brilho.
- Verde da Unimed ou qualquer peça que lembre a marca dela.
- Logo de parceiro, foto de banco, depoimento, número, CNPJ ou preço que a WillCare não tenha informado.
- Animação de entrada igual em toda seção.
- Cor menta como texto sobre fundo claro.
