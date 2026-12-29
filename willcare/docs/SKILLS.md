# Skills instaladas para o site da WillCare

Instaladas em `/home/user/Focus-vov/.claude/skills/` em 29/12/2026. São seis, todas só de texto: nenhum script, hook ou instalador foi copiado ou executado.

## Instaladas

| Skill | Origem e commit | Licença | Para que serve aqui | Verificação e ajustes |
|---|---|---|---|---|
| `gsap-scrolltrigger` | [greensock/gsap-skills](https://github.com/greensock/gsap-skills) `aed9cfd3277740755f6bfc1155c7aa645403b760` | MIT (GreenSock) | Referência oficial de ScrollTrigger: `pin`, `scrub`, `batch`, limpeza | Lida inteira. Dois erros do original corrigidos após conferir o GSAP 3.15.1 instalado: ordem do `refreshPriority` e exemplo de rolagem horizontal |
| `threejs-materials` | [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills) `9dd1234d3a3bbc23be6d0d46bce63c2962b940c6` | MIT (CloudAI-X) | Metal do emblema: rugosidade, anisotropia (metal escovado), reflexo de ambiente | Lida inteira, sem alteração. Escrita para o r188, a versão do projeto; propriedades citadas conferidas por amostragem no pacote instalado |
| `threejs-performance` | mesmo repositório e commit | MIT (CloudAI-X) | Emblema 3D leve: pixels, compilação, descarte de memória | Lida inteira, sem alteração. Mesma conferência por amostragem |
| `web-design-guidelines` | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) `18e8440f8e9eebe072fe1617bf19af957e942a97`; regras de [web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) `434b7f91364665f2f733b310ec54809bf8f37937` | MIT (Vercel Labs). O `LICENSE` é do repositório das regras; `agent-skills` só declara MIT no README | Revisão de formulário, foco, toque, menus e textos longos, com saída em `arquivo:linha` | Lida inteira. SHA-256 das regras confere com o declarado. Retirada a seção que ensinava a baixar regras novas da internet |
| `core-web-vitals` | [addyosmani/web-quality-skills](https://github.com/addyosmani/web-quality-skills) `afa8da942115f2961fdbfa80807ea0b232ff6c00` | MIT (Addy Osmani) | Medir e corrigir LCP, INP e CLS com evidência | Lida inteira, com as 5 referências. Duas delas vieram da skill `performance` do mesmo repositório; links ajustados |
| `cro` | [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) `47035bbd89c1b472dc54c011189d234d68e9c234` | MIT (Corey Haines) | Formulário em etapas, erros, botões, primeira tela do celular | Lida inteira. Copiados só `SKILL.md` e `form.md`; links para o que ficou de fora foram retirados |

As quatro skills ajustadas terminam com uma "Nota local (WillCare)" que resume o que mudou e o que não vale aqui.

**Segurança, em todos os arquivos copiados:** leitura completa; busca automática por caracteres invisíveis, blocos codificados, links simbólicos, binários, comandos de download, pedidos de credencial e mudança de configuração. Nenhum alerta na varredura final; as demais ocorrências (por exemplo, "password" em regra de formulário) foram lidas e são inofensivas.

**Atenção com a `cro`:** ela sugere prova social, garantias, "leva 30 segundos" e prazo de resposta. O BRIEF proíbe inventar qualquer um desses. O BRIEF prevalece sobre todas as skills.

## Recusadas

| Skill | Motivo |
|---|---|
| `webapp-testing` (anthropics/skills) | Lida inteira, sem risco encontrado, mas exige Playwright para Python, ausente aqui. O Playwright para Node já existe e foi testado (ver o fim) |
| `playwright-cli` (microsoft/playwright-cli) | Não lida por inteiro. Pré-autoriza comandos no terminal (`allowed-tools`) e manda instalar um programa global |
| `playwright-best-practices` (currents-dev) | Lido só o início. São mais de 50 arquivos, quase todos fora do projeto (Electron, React, Angular, GraphQL, CI) |
| `gsap-performance` (GreenSock) | Lida inteira. Repete a skill `animacoes-web-gsap`, já presente; o que acrescenta está nas orientações abaixo |
| Outras da GreenSock (`core`, `timeline`, `utils`, `plugins`, `react`, `frameworks`) | Não lidas por inteiro. Cobertas pela skill já presente ou voltadas a frameworks |
| `threejs-geometry` | Lida inteira. Não trata de SVG extrudado, que é o caso do emblema |
| `accessibility`, `seo`, `best-practices`, `web-quality-audit`, `performance` (addyosmani) | Não lidas por inteiro. Sobrepõem as skills de acessibilidade, SEO e revisão já presentes; da `performance` vieram duas referências |
| Demais da Vercel (React, React Native, deploy, CLI com token) | Não lidas. Não há React no projeto e publicar está fora desta etapa |
| Script `screen-counts.mjs` da `cro` | Lido, inofensivo, mas só reconhece palavras em inglês |

## Orientações práticas para esta equipe

1. **Emblema, forma:** use `shapePath.toShapes()`; `SVGLoader.createShapes()` está obsoleto desde o r185. Extrusão usa `depth`. Corrija o eixo Y do SVG com rotação de 180° em X, não com escala negativa.
2. **Emblema, metal:** metal sem ambiente para refletir fica quase preto. Defina `scene.environment` (o `RoomEnvironment` já vem no pacote). `anisotropy` dá o aspecto escovado.
3. **Emblema, custo:** `setPixelRatio(Math.min(devicePixelRatio, 2))`, `await renderer.compileAsync(scene, camera)` antes do primeiro quadro, sem `transmission`.
4. **Emblema, ciclo:** pare o laço fora da tela e com a aba oculta; ao desmontar, `dispose()` em geometria, material, textura e renderer. `Clock` está obsoleto: use `Timer`.
5. **Emblema, carga:** Three.js por `import()` dinâmico, só no computador e sem movimento reduzido. O SVG estático fica até o 3D estar pronto, no mesmo espaço.
6. **ScrollTrigger:** no tween principal ou na timeline, nunca em tween filho. `scrub` ou `toggleActions`, não os dois.
7. **ScrollTrigger:** crie de cima para baixo. Se for preciso `refreshPriority`, o número **maior** é recalculado primeiro.
8. **Pin:** anime os filhos, não o elemento fixado. Remova `markers` na entrega.
9. **Recalcular:** `ScrollTrigger.refresh()` depois das fontes e quando filtro, dúvida ou etapa mudar a altura da página.
10. **Lenis:** `lenis.on('scroll', ScrollTrigger.update)`; não use `scrollerProxy()`.
11. **Ponteiro:** `gsap.quickTo()` para seguir o mouse, nunca um tween novo por evento.
12. **CSS:** anime só `transform` e `opacity`; nunca `transition: all`. `will-change` só no que anima.
13. **LCP:** título e emblema SVG no HTML inicial, visíveis sem JS. Nunca comece com `opacity: 0` no maior elemento da abertura.
14. **CLS:** `width` e `height` em toda imagem; espaço reservado para mensagens de erro e para o canvas.
15. **INP:** no envio e no filtro, mostre a resposta visual antes do trabalho pesado.
16. **Campos:** rótulo sempre visível, `name`, `autocomplete` (`name`, `tel`, `email`, `organization`), `type` e `inputmode` corretos. Nunca bloquear colar.
17. **Etapas:** "Etapa 2 de 4", voltar sem perder dados, um assunto por etapa, o mais fácil primeiro, uma coluna.
18. **Erros:** valide ao sair do campo, não a cada tecla. Mensagem ao lado, dizendo como corrigir; ao enviar, foco no primeiro erro; `aria-live="polite"`.
19. **Envio:** botão ativo até o pedido começar, depois "Enviando…". Em falha, preserve tudo que foi digitado.
20. **Botões:** diga o que acontece ("Enviar pedido"), não "Enviar" ou "Saiba mais". Uma ação principal por tela.
21. **Celular:** promessa e botão principal visíveis sem rolar. Barra inferior com `env(safe-area-inset-bottom)` e sem cobrir o campo em foco.
22. **Âncoras e filtro:** `scroll-margin-top` nas seções; filtro de coberturas refletido no endereço; estado "nada encontrado" com saída.
23. **Menu e tema:** `overscroll-behavior: contain` no menu aberto; `theme-color` igual ao fundo; `select` com cor e fundo explícitos.
24. **Medição:** três execuções iguais, mediana e condições anotadas. Resultado de laboratório não é experiência de usuário real.
25. **Testes:** Playwright 1.63 para Node, com `NODE_PATH=/opt/node-tools/node_modules`; Chromium abriu com WebGL2 e movimento reduzido.
