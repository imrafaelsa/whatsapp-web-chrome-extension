# WhatsApp Web.js Manager Extension

A comprehensive and modern Chrome extension that provides a powerful interface for managing WhatsApp Web through the whatsapp-web.js library. This extension integrates directly with WhatsApp Web in your browser, offering advanced features for message management, contact handling, and automation.

## 📁 Pastas de grupos (neste fork)

Organize seus grupos do WhatsApp em pastas, cada uma com nome e emoji próprios, direto dentro do WhatsApp Web.

### Dentro do WhatsApp Web
- **Barra de pastas**: aparece logo abaixo dos filtros do WhatsApp ("Tudo", "Não lidas"...), com o emoji, o nome e as mensagens não lidas de cada pasta.
- **Abrir uma pasta**: clique nela. A lista de conversas mostra só os grupos daquela pasta (com horário e não lidas); clique num grupo para abrir a conversa. A seta ou um novo clique na pasta voltam para todas as conversas.
- **Criar pasta**: o `+` no fim da barra. Escolha o nome e um emoji da grade, ou qualquer outro (cole ou use `Win + .`).
- **Colocar grupos na pasta**:
  - com a pasta aberta, o `+` no topo abre a lista dos seus grupos, com busca (ignora acentos) e o filtro "Só grupos sem pasta";
  - ou abra o grupo e clique no ícone de pasta no topo da conversa: marque as pastas em que ele deve ficar, ou crie uma nova já com ele.
- **Editar ou excluir**: botão direito na pasta (ou o lápis com ela aberta) para mudar nome e emoji. A exclusão pede confirmação e não apaga nenhum grupo do WhatsApp.
- Um grupo pode estar em mais de uma pasta. O `×` na linha tira o grupo só daquela pasta.

### No painel lateral
A aba **Pastas** do painel da extensão mostra as mesmas pastas (é o mesmo dado: o que muda num lado aparece no outro na hora). Lá também dá para arrastar as pastas para mudar a ordem e fazer backup pelo Export/Import da aba Settings.

As pastas ficam salvas só neste navegador (`chrome.storage.local`). Nada é enviado para fora.

## ⚙️ Recursos extras (neste fork)

O botão de ajustes no começo da barra de pastas abre **Recursos extras**, com tudo ligável item por item.

**Botões extras**
- 👍 **Curtir** e 🌐 **Traduzir**: aparecem ao lado da mensagem quando você passa o mouse. A tradução usa o tradutor embutido do Chrome (roda no computador, sem chave); se o Chrome não tiver o idioma, usa a chave de IA.
- 📝 **Transcrever áudio**: ao lado dos áudios. Precisa de uma chave da Gemini ou da OpenAI (aba IA); o áudio vai para esse serviço.
- No topo da conversa: 📌 **fixar**, ✉️ **marcar como lida/não lida**, ⚡ **respostas rápidas** (o texto entra na caixa para você revisar), ⏰ **tarefa** com lembrete do Chrome, 👤 **salvar contato** (conversas com quem não está na agenda) e ℹ️ **dados da conversa** (número, ID, link wa.me, participantes).
- 💬 **Nova conversa por número**, sem salvar o contato (sem código do país, usa +55).
- ⬇️ **Baixar status**: um botão aparece enquanto o status (foto ou vídeo) está aberto.

**Modo privado**
- Desfocar nomes, fotos, prévias da lista, mensagens da conversa e a caixa de digitação (some ao passar o mouse).
- Esconder "digitando" e "gravando", ver status e ouvir áudios sem avisar, desativar o tique azul, ficar invisível (sem "online"), desativar chamadas no WhatsApp Web e recuperar mensagens apagadas (só as que chegaram com o WhatsApp Web aberto).
- As opções marcadas com ⚠ mudam o que o WhatsApp Web envia ao servidor. O WhatsApp não permite clientes modificados, então existe risco de restrição da conta.

Se você usa outra extensão com as mesmas funções (por exemplo WA Web Plus), desligue uma das duas para não ter botões e ajustes em dobro.

### Instalar
1. Baixe este repositório (Code → Download ZIP) e descompacte, ou faça `git clone`.
2. Abra `chrome://extensions`, ligue o **Modo do desenvolvedor** e clique em **Carregar sem compactação**, escolhendo a pasta do projeto.
3. Abra o [WhatsApp Web](https://web.whatsapp.com). A barra de pastas aparece acima da lista de conversas; o ícone da extensão abre o painel lateral.

Se a barra não aparecer num WhatsApp Web que já estava aberto antes da instalação, recarregue a aba uma vez.

## 🚀 Features

### Core Functionality
- **Direct WhatsApp Web Integration**: Seamlessly connects to WhatsApp Web without external dependencies
- **Real-time Message Management**: Send, receive, and manage messages directly from the extension
- **Contact Management**: View, search, and manage your WhatsApp contacts
- **Chat Management**: Access and manage all your WhatsApp chats
- **Right Sidebar Interface**: Modern sidebar interface for easy access and management

### Advanced Features
- **Message Automation**: Set up auto-replies and message monitoring
- **Data Export/Import**: Export and import your WhatsApp data
- **Real-time Notifications**: Get notified of new messages and events
- **Search & Filter**: Advanced search and filtering capabilities
- **Activity Logging**: Track all extension activities and events

### Sidebar Interface
- **Dashboard**: Overview of messages, contacts, and chats with quick actions
- **Messages Tab**: View, search, and filter messages by chat
- **Contacts Tab**: Manage contacts with search and filtering options
- **Automation Tab**: Configure auto-replies and monitoring settings
- **Settings Tab**: Extension configuration and data management

## 📦 Installation

### From Source
1. Clone the repository:
   ```bash
   git clone https://github.com/bioenable/whatsapp-web-chrome-extension.git
   cd whatsapp-web-chrome-extension
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Build the extension:
   ```bash
   npm run build
   ```

4. Load the extension in Chrome:
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" and select the `build` folder

### From Release
1. Download the latest release ZIP file
2. Extract the ZIP file
3. Load the extracted folder in Chrome as described above

## 🔧 Usage

### Initial Setup
1. Install the extension
2. Open WhatsApp Web (https://web.whatsapp.com)
3. Scan the QR code with your phone
4. The extension will automatically connect to WhatsApp Web

### Using the Sidebar
1. Click the extension icon in your browser toolbar
2. The sidebar will open on the right side of your browser
3. Navigate between tabs to access different features:
   - **Dashboard**: Overview and quick actions
   - **Messages**: View and manage messages
   - **Contacts**: Manage your contacts
   - **Automation**: Configure automation settings
   - **Settings**: Extension configuration

### Key Features
- **Refresh Data**: Click the refresh button to update contacts, chats, and messages
- **Search**: Use the search boxes to filter messages and contacts
- **Export Data**: Export your WhatsApp data for backup
- **Auto-reply**: Set up automatic replies to incoming messages
- **Message Logging**: Enable logging to track all messages

## 🛠️ Technical Details

### Architecture
- **Background Script**: Manages extension state and communication
- **Content Script**: Injects into WhatsApp Web pages
- **Inject Script**: Integrates with WhatsApp Web's internal APIs
- **Sidebar**: Modern UI for extension management
- **Popup**: Quick access interface

### Communication Flow
1. **Background Script** ↔ **Content Script**: Manages WhatsApp Web integration
2. **Content Script** ↔ **Inject Script**: Executes WhatsApp Web operations
3. **Sidebar** ↔ **Background Script**: UI interactions and data requests
4. **WhatsApp Web** ↔ **Inject Script**: Direct API access

### Fixed Issues
- **Module Loading**: Resolved WhatsApp Web module dependency issues
- **Communication**: Fixed extension context invalidation errors
- **Connection**: Improved connection stability and retry mechanisms
- **UI Responsiveness**: Enhanced sidebar interface with proper state management

## 📁 Project Structure

```
whatsapp-web-chrome-extension/
├── src/
│   ├── background.js          # Background service worker
│   ├── content.js             # Content script for WhatsApp Web
│   ├── inject.js              # WhatsApp Web integration script
│   ├── sidebar.html           # Sidebar interface
│   ├── sidebar.js             # Sidebar functionality
│   ├── sidebar.css            # Sidebar styling
│   ├── popup.html             # Extension popup
│   ├── options.html           # Options page
│   └── manifest.json          # Extension manifest
├── lib/                       # whatsapp-web.js library
├── styles/                    # CSS styles
├── icons/                     # Extension icons
├── build/                     # Built extension
├── package.json               # Project configuration
└── README.md                  # This file
```

## 🔒 Permissions

The extension requires the following permissions:
- `storage`: Save settings and data
- `activeTab`: Access current tab
- `tabs`: Manage browser tabs
- `sidePanel`: Display sidebar interface
- `notifications`: Show desktop notifications
- `background`: Run background processes
- `downloads`: Export data
- `clipboardWrite/Read`: Copy/paste functionality

## 🚨 Important Notes

### WhatsApp Web Requirements
- You must be logged into WhatsApp Web for the extension to work
- The extension only works on https://web.whatsapp.com
- Keep WhatsApp Web open for the extension to function

### Privacy & Security
- The extension only accesses WhatsApp Web data
- No data is sent to external servers
- All data is stored locally in your browser
- You can export and delete your data at any time

### Limitations
- The extension requires WhatsApp Web to be open
- Some features may be limited by WhatsApp Web's API
- The extension cannot bypass WhatsApp Web's security measures

## 🐛 Troubleshooting

### Common Issues

**Extension shows "Disconnected"**
- Make sure WhatsApp Web is open and you're logged in
- Refresh the WhatsApp Web page
- Check if the extension is enabled

**"Extension context invalidated" error**
- Reload the extension from chrome://extensions/
- Close and reopen WhatsApp Web
- Clear browser cache and cookies

**Sidebar not loading**
- Check if the extension has the `sidePanel` permission
- Try refreshing the page
- Restart the browser

**Messages not loading**
- Ensure you're logged into WhatsApp Web
- Check the browser console for errors
- Try refreshing the data from the sidebar

### Debug Mode
1. Open Chrome DevTools
2. Go to the Console tab
3. Look for messages starting with "WhatsApp Web.js Manager"
4. Check for any error messages

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Make your changes
4. Test thoroughly
5. Commit your changes: `git commit -am 'Add feature'`
6. Push to the branch: `git push origin feature-name`
7. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js) - The underlying WhatsApp Web library
- Chrome Extension APIs - For the extension framework
- WhatsApp Web - For the web interface

## 📞 Support

If you encounter any issues or have questions:
1. Check the troubleshooting section above
2. Search existing issues on GitHub
3. Create a new issue with detailed information
4. Include browser version, extension version, and error messages

---

**Note**: This extension is not affiliated with WhatsApp Inc. Use at your own risk and in compliance with WhatsApp's Terms of Service.
