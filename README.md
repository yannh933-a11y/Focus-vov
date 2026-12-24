# FOCUS.

Aplicativo simples para organizar a rotina em três categorias: **Empresa**, **Pessoal** e **Academia**. Feito com HTML, CSS e JavaScript puro, sem dependências.

```
├── index.html             telas, estilos e código do app
├── manifest.webmanifest   dados de instalação
├── sw.js                  funcionamento offline
├── README.md
└── icons/
```

## Publicar na Vercel

1. **Coloque no GitHub.** Crie um repositório em [github.com/new](https://github.com/new), toque em **uploading an existing file**, envie todos os arquivos e a pasta `icons` e confirme em **Commit changes**. O `index.html` precisa ficar na raiz do repositório.
2. **Importe na Vercel.** Entre em [vercel.com/new](https://vercel.com/new) com sua conta do GitHub e clique em **Import** no repositório.
3. **Escolha o preset `Other`** em *Framework Preset*.
4. **Não há build.** Deixe *Build Command*, *Output Directory* e *Install Command* como estão e clique em **Deploy**.
5. **Obtenha a URL.** Ao terminar, abra o projeto na Vercel e copie o endereço em **Domains** (algo como `seu-projeto.vercel.app`). Envie esse endereço ao usuário: os links de prévia de cada deploy podem pedir login.

A Vercel publica a branch principal (`main`). Cada alteração enviada para ela é publicada automaticamente e aparece no celular na segunda vez que o app for aberto com internet.

Escolha o endereço definitivo antes de entregar: as tarefas ficam ligadas à URL. Se ela mudar, exporte o backup no endereço antigo e importe no novo.

## Instalar no Android

1. Abra a URL no **Chrome**.
2. Toque nos três pontinhos, no alto da tela.
3. Toque em **Instalar aplicativo** ou **Adicionar à tela inicial** e confirme.

Também é possível instalar pelo próprio app, em **Ajustes > Instalar aplicativo**.

## Dados

- As tarefas ficam salvas somente no aparelho, no armazenamento do navegador.
- Não há nuvem, login nem sincronização entre aparelhos.
- Limpar os dados do navegador ou trocar de aparelho pode apagar tudo.
- Por isso, é importante exportar um backup com frequência, em **Ajustes > Exportar backup**, e guardar o arquivo em local seguro, como o Google Drive ou o e-mail.
- Para restaurar, use **Ajustes > Importar backup**. O backup substitui as tarefas atuais.

## Testar no computador

```
python3 -m http.server 8000
```

Abra `http://localhost:8000`.
