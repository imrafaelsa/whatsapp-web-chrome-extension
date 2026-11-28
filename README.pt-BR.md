<p align="center">
  <a href="README.md">English</a> · <b>Português (Brasil)</b> · <a href="README.es.md">Español</a>
</p>

# WhatsApp Web.js Manager: Pastas e Recursos extras

Extensão do Chrome que coloca **pastas de grupos**, **botões extras** e um **modo privado** dentro do próprio WhatsApp Web, na página que você já usa.

Este é um fork de [bioenable/whatsapp-web-chrome-extension](https://github.com/bioenable/whatsapp-web-chrome-extension). O painel lateral original continua lá, e tudo o que está abaixo foi adicionado.

![Pastas dentro do WhatsApp Web](docs/images/usage-open-folder.png)

## Sumário

1. [O que ela faz](#o-que-ela-faz)
2. [Instalação](#instalação)
3. [Como usar](#como-usar)
   - [Pastas de grupos](#pastas-de-grupos)
   - [Botões no topo da conversa](#botões-no-topo-da-conversa)
   - [Botões em cada mensagem](#botões-em-cada-mensagem)
   - [Janela de Recursos extras](#janela-de-recursos-extras)
   - [Modo privado](#modo-privado)
   - [Painel lateral](#painel-lateral)
4. [Atualizar](#atualizar)
5. [Privacidade e segurança](#privacidade-e-segurança)
6. [Problemas comuns](#problemas-comuns)
7. [Para desenvolvedores](#para-desenvolvedores)
8. [Créditos e licença](#créditos-e-licença)

## O que ela faz

| Área | Funções |
| --- | --- |
| 📁 **Pastas de grupos** | Crie pastas com nome e emoji, coloque grupos nelas, abra uma pasta para ver só os grupos dela, veja quantas mensagens não lidas cada pasta tem. |
| ➕ **Botões extras** | 👍 curtir, 🌐 traduzir, 📝 transcrever áudio, 📌 fixar, ✉️ marcar como lida/não lida, ⚡ respostas rápidas, ⏰ tarefa com lembrete, 👤 salvar contato, ℹ️ dados da conversa, 💬 conversar com qualquer número, ⬇️ baixar status. |
| 🕶️ **Modo privado** | Desfocar nomes, fotos, prévias, mensagens e a caixa de texto; esconder "digitando" e "gravando"; sem tique azul; modo invisível; ver status e ouvir áudios sem avisar; desligar chamadas; recuperar mensagens apagadas. |

Cada função pode ser ligada ou desligada separadamente.

## Instalação

Você precisa do **Google Chrome** (ou outro navegador Chromium, como Edge ou Brave). A extensão é instalada no modo do desenvolvedor porque não está na Chrome Web Store.

### 1. Baixe o código

Na página do repositório, clique em **Code ①** e depois em **Download ZIP ②**. Descompacte o arquivo num lugar onde ele vai ficar, por exemplo em `Documentos`.

![Code → Download ZIP](docs/images/install-download-zip.png)

Se você usa git: `git clone https://github.com/imrafaelsa/whatsapp-web-chrome-extension.git`

### 2. Carregue no Chrome

1. Digite `chrome://extensions` na barra de endereço e aperte Enter.
2. Ligue o **Modo do desenvolvedor ①** (no canto superior direito).
3. Clique em **Carregar sem compactação ②** e escolha a pasta descompactada: a que tem o arquivo `manifest.json`.
4. O cartão **WhatsApp Web.js Manager** aparece **③**. O botão **↻** serve para atualizar (veja [Atualizar](#atualizar)).

![chrome://extensions com a extensão carregada](docs/images/install-extensions-pt-BR.png)

> O ZIP costuma descompactar numa pasta como `whatsapp-web-chrome-extension-main`. Escolha essa pasta, não a pasta de cima.

### 3. Abra o WhatsApp Web

Entre em [web.whatsapp.com](https://web.whatsapp.com) e faça login normalmente. A barra de pastas aparece acima da lista de conversas. Se o WhatsApp Web já estava aberto, recarregue a aba uma vez (F5).

Dica: clique no ícone de quebra-cabeça da barra do Chrome e fixe a extensão. O ícone dela abre o [painel lateral](#painel-lateral).

## Como usar

### Pastas de grupos

A barra de pastas fica logo abaixo dos filtros do WhatsApp (Tudo, Não lidas, Favoritas…).

![Barra de pastas](docs/images/usage-folder-bar.png)

1. **Suas pastas.** Cada uma mostra o emoji, o nome e quantas mensagens não lidas tem. Clique para abrir, clique com o botão direito para editar ou excluir, e use o **+** no fim para criar uma nova.
2. **Recursos extras**: abre a janela de ajustes ([detalhes](#janela-de-recursos-extras)).
3. **Nova conversa por número**: abre uma conversa com qualquer número, sem salvar o contato. Sem o código do país, usa +55.

**Criar uma pasta:** clique no **+**, escreva o nome e escolha um emoji. Também dá para colar qualquer emoji ou usar `Win + .` no Windows.

![Nova pasta](docs/images/usage-new-folder.png)

Ao salvar, abre a lista dos seus grupos. Busque (acentos não importam), marque os grupos e clique em **Salvar**. "Só grupos sem pasta" mostra só os grupos que ainda não estão em nenhuma pasta. Um grupo pode estar em mais de uma pasta; o emoji à direita mostra em quais ele já está.

![Escolher os grupos](docs/images/usage-pick-groups.png)

**Abrir uma pasta:** clique nela **①**. A lista de conversas dá lugar aos grupos daquela pasta **②**, com horário e não lidas. Clique num grupo para abrir a conversa. A seta **←**, ou um novo clique na pasta, volta para todas as conversas. O **×** (ao passar o mouse) tira o grupo da pasta, e o lápis edita o nome e o emoji.

![Pasta aberta](docs/images/usage-open-folder.png)

### Botões no topo da conversa

![Botões no topo da conversa](docs/images/usage-chat-header.png)

1. **📌 Fixar**, **✉️ marcar como lida/não lida**, **⚡ respostas rápidas** (o texto entra na caixa de mensagem para você revisar), **⏰ tarefa** (o Chrome avisa na hora marcada; clicar no aviso abre a conversa) e **ℹ️ dados da conversa** (número, ID, link wa.me, participantes). Em conversas com quem não está na sua agenda, aparece também **👤 salvar contato**.
2. **Botão de pasta**: marque as pastas em que este grupo deve ficar, ou crie uma pasta nova que já inclui ele.

### Botões em cada mensagem

Passe o mouse sobre uma mensagem e os botões aparecem ao lado dela.

![Botões nas mensagens](docs/images/usage-message-tools.png)

1. **👍 Curtir** e **🌐 traduzir**. Nos áudios, aparece **📝 transcrever** no lugar de traduzir.
2. **Transcrição** do áudio, dentro do balão. Precisa de uma chave da Gemini ou da OpenAI ([veja abaixo](#janela-de-recursos-extras)).
3. **Tradução**, dentro do balão. Usa o tradutor do próprio Chrome: roda no seu computador e não precisa de chave. Na primeira vez de cada idioma, o Chrome baixa o pacote do idioma.

### Janela de Recursos extras

Abra pelo botão de ajustes no começo da barra de pastas. São seis abas:

| Aba | Para que serve |
| --- | --- |
| **Botões** | Chave geral mais uma caixa para cada botão. |
| **Privacidade** | Modo privado: chave geral mais cada opção. |
| **Respostas** | Adicionar ou excluir respostas rápidas. |
| **Tarefas** | Suas tarefas: marcar como feita ou excluir. |
| **IA** | Idioma da tradução e a chave da Gemini ou da OpenAI para transcrever. |
| **Apagadas** | Mensagens apagadas que foram recuperadas. |

![Aba Botões](docs/images/usage-settings-buttons.png)

**Chave para transcrever:** crie uma chave no [Google AI Studio](https://aistudio.google.com/apikey) (Gemini) ou na [OpenAI](https://platform.openai.com/api-keys) e cole na aba **IA**. O áudio é enviado para esse serviço, e a cobrança, se houver, é na sua conta. As chaves ficam salvas só no seu navegador.

### Modo privado

Ligue o **Modo privado** na aba **Privacidade** e marque o que quiser.

![Aba Privacidade](docs/images/usage-settings-privacy.png)

| Opção | O que faz |
| --- | --- |
| Desfocar nomes, fotos, mensagens recentes, conversa, caixa de texto | Esconde de quem olha a sua tela. Passe o mouse para ver. |
| Esconder "digitando..." / "gravando áudio..." ⚠ | A outra pessoa não vê que você está digitando ou gravando. |
| Ver status sem aparecer ⚠ | Você não aparece na lista de quem viu o status. |
| Ouvir áudios sem mostrar que ouviu ⚠ | Quem enviou não vê que você ouviu. |
| Desativar confirmação de leitura ⚠ | Sem tique azul para os outros. O "lido" vira "lido só para você", como quando você desliga a confirmação de leitura no WhatsApp. |
| Esconder "online" ⚠ | Modo invisível: você não aparece online. |
| Desativar chamadas no WhatsApp Web | Esconde os botões de chamada e bloqueia chamadas pela web. |
| Recuperar mensagens apagadas | Mostra o texto original das mensagens apagadas para todos, dentro do balão e na aba **Apagadas**. Só funciona para mensagens que chegaram com o WhatsApp Web aberto. |

> ⚠ **As opções marcadas com ⚠ mudam o que o WhatsApp Web envia aos servidores do WhatsApp.** O WhatsApp não permite clientes modificados, então existe risco de restrição da sua conta. Use por sua conta e risco. Todas as opções do modo privado começam desligadas.

### Painel lateral

Clique no ícone da extensão na barra do Chrome para abrir o painel lateral. A aba **Pastas** mostra as mesmas pastas: o que você muda num lugar aparece no outro na hora. Ali também dá para arrastar as pastas para mudar a ordem e fazer backup de tudo pelo **Export/Import** da aba **Settings**.

<p align="center"><img src="docs/images/usage-side-panel.png" alt="Painel lateral" width="360"></p>

## Atualizar

1. Baixe o ZIP novo e substitua a pasta antiga (ou rode `git pull` na pasta).
2. Em `chrome://extensions`, clique no **↻** do cartão da extensão.
3. Recarregue a aba do WhatsApp Web (F5).

Suas pastas e ajustes continuam salvos.

## Privacidade e segurança

- Pastas, ajustes, tarefas e respostas rápidas ficam salvos só no seu navegador (`chrome.storage.local`). Nada é enviado para o autor da extensão.
- A tradução roda no seu computador, com o tradutor do próprio Chrome.
- Só duas funções usam serviços de fora, e apenas se você colocar uma chave: a transcrição de áudio e, quando o Chrome não traduz um idioma, a tradução por IA. Elas vão para o Google (Gemini) ou para a OpenAI, com a sua chave.
- Este projeto não tem ligação com o WhatsApp nem com a Meta. Use de acordo com os Termos de Serviço do WhatsApp.

## Problemas comuns

| Problema | Solução |
| --- | --- |
| Erro dizendo que falta o arquivo de manifesto ao carregar | Você escolheu a pasta errada. Escolha a que tem o `manifest.json`. |
| A barra de pastas não aparece | Recarregue a aba do WhatsApp Web. Confira se a extensão está ativada e na versão 1.4.0 ou mais nova. É preciso estar logado. |
| Aparece um botão redondo de pasta no canto inferior esquerdo | O WhatsApp mudou o layout e a barra não coube acima da lista de conversas. O botão abre as mesmas pastas num painel flutuante. |
| Os botões não aparecem no topo da conversa | Abra uma conversa. Confira a aba **Botões** da janela de Recursos extras. |
| "Coloque uma chave…" ao transcrever | Coloque uma chave da Gemini ou da OpenAI na aba **IA**. |
| Tradução indisponível | Seu Chrome não tem o tradutor embutido, ou não tem aquele idioma. Atualize o Chrome, ou coloque uma chave de IA para usar como alternativa. |
| Botões ou ajustes em dobro | Outra extensão com as mesmas funções (por exemplo, WA Web Plus) está ativa. Desligue uma delas. |
| "Extension context invalidated" no console | A extensão foi recarregada. Recarregue a aba do WhatsApp Web. |

## Para desenvolvedores

**Arquivos principais**

| Arquivo | Papel |
| --- | --- |
| `manifest.json` | Manifest V3. |
| `background.js` | Service worker: mensagens, transcrição e tradução por IA, lembretes das tarefas. |
| `content.js` | Ponte entre a extensão e a página; injeta `inject.js` e `wa-tools-page.js`. |
| `inject.js` | Roda na página; lê grupos e conversas dos módulos internos do WhatsApp Web. |
| `folders-core.js` | Dados e regras das pastas, usado pela página e pelo painel lateral. |
| `wa-folders.js` / `.css` | Pastas dentro do WhatsApp Web. |
| `wa-tools.js` / `.css` | Botões extras, janela de ajustes, desfoques. |
| `wa-tools-page.js` | Roda na página: ações dos botões e modo privado. |
| `sidebar.*`, `folders.*` | Painel lateral e a aba **Pastas**. |

**Build:** `npm run build` copia a extensão para `build/` (a etapa do ZIP precisa do comando `zip`). Para desenvolver, carregue a própria pasta do repositório com **Carregar sem compactação**.

O histórico de mudanças está no [CHANGELOG.md](CHANGELOG.md). O [INSTALLATION.md](INSTALLATION.md) e o [USAGE_GUIDE.md](USAGE_GUIDE.md) são guias do projeto original e falam só do painel lateral.

## Créditos e licença

- Projeto original: [bioenable/whatsapp-web-chrome-extension](https://github.com/bioenable/whatsapp-web-chrome-extension).
- [whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js), usado como referência para os módulos internos do WhatsApp Web.
- Ícones: [Material Icons](https://fonts.google.com/icons) (Apache 2.0).

Licença **Apache License 2.0**: veja [LICENSE](LICENSE).
