<p align="center">
  <b>English</b> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.es.md">Español</a>
</p>

# WhatsApp Web.js Manager: Folders & Extras

A Chrome extension that adds **group folders**, **extra buttons** and a **private mode** to WhatsApp Web, right inside the page you already use.

This is a fork of [bioenable/whatsapp-web-chrome-extension](https://github.com/bioenable/whatsapp-web-chrome-extension). It keeps the original side panel and adds everything below.

![Folders inside WhatsApp Web](docs/images/usage-open-folder.png)

> **Note:** the extension's interface is in Brazilian Portuguese, and the screenshots show it that way. A short glossary is in [Interface words](#interface-words).

## Contents

1. [What it does](#what-it-does)
2. [Installation](#installation)
3. [How to use](#how-to-use)
   - [Group folders](#group-folders)
   - [Buttons in the chat header](#buttons-in-the-chat-header)
   - [Buttons on each message](#buttons-on-each-message)
   - [Extra features window](#extra-features-window)
   - [Private mode](#private-mode)
   - [Side panel](#side-panel)
4. [Updating](#updating)
5. [Privacy and safety](#privacy-and-safety)
6. [Troubleshooting](#troubleshooting)
7. [For developers](#for-developers)
8. [Credits and license](#credits-and-license)

## What it does

| Area | Features |
| --- | --- |
| 📁 **Group folders** | Create folders with a name and an emoji, put groups in them, open a folder to see only its groups, unread counter per folder. |
| ➕ **Extra buttons** | 👍 like, 🌐 translate, 📝 transcribe voice notes, 📌 pin, ✉️ mark as read/unread, ⚡ quick replies, ⏰ task with reminder, 👤 save contact, ℹ️ chat info, 💬 chat with any number, ⬇️ download status. |
| 🕶️ **Private mode** | Blur names, photos, previews, messages and the text box; hide "typing" and "recording"; no blue ticks; invisible mode; view statuses and play voice notes without notifying; turn off calls; recover deleted messages. |

Every feature can be turned on or off on its own.

## Installation

You need **Google Chrome** (or another Chromium browser such as Edge or Brave). The extension is installed in developer mode because it is not on the Chrome Web Store.

### 1. Download the code

On the repository page, click **Code ①** and then **Download ZIP ②**. Unzip the file somewhere you will keep it, for example `Documents`.

![Code → Download ZIP](docs/images/install-download-zip.png)

If you use git: `git clone https://github.com/imrafaelsa/whatsapp-web-chrome-extension.git`

### 2. Load it in Chrome

1. Type `chrome://extensions` in the address bar and press Enter.
2. Turn on **Developer mode ①** (top right).
3. Click **Load unpacked ②** and choose the unzipped folder: the one that contains `manifest.json`.
4. The **WhatsApp Web.js Manager** card appears **③**. The **↻** button is for updates (see [Updating](#updating)).

![chrome://extensions with the extension loaded](docs/images/install-extensions-en-US.png)

> The ZIP usually unzips into a folder like `whatsapp-web-chrome-extension-main`. Select that folder, not a parent folder.

### 3. Open WhatsApp Web

Go to [web.whatsapp.com](https://web.whatsapp.com) and log in as usual. The folder bar appears above the chat list. If WhatsApp Web was already open, reload the tab once (F5).

Tip: click the puzzle icon in Chrome's toolbar and pin the extension. Its icon opens the [side panel](#side-panel).

## How to use

### Group folders

The folder bar sits just below WhatsApp's own filters (All, Unread, Favorites…).

![Folder bar](docs/images/usage-folder-bar.png)

1. **Your folders.** Each shows its emoji, name and how many unread messages it has. Click one to open it, right-click it to edit or delete it, and use **+** at the end to create a new one.
2. **Extra features**: opens the settings window ([details](#extra-features-window)).
3. **New chat by number**: opens a chat with any number without saving the contact. Without a country code, +55 (Brazil) is used.

**Create a folder:** click **+**, type a name and pick an emoji. You can also paste any emoji or use `Win + .` on Windows.

![New folder](docs/images/usage-new-folder.png)

When you save, the group list opens. Search (accents are ignored), tick the groups and click **Salvar** (Save). "Só grupos sem pasta" shows only groups that are not in any folder yet. A group can be in more than one folder; the emoji on the right shows which folders it is already in.

![Choose the groups](docs/images/usage-pick-groups.png)

**Open a folder:** click it **①**. The chat list is replaced by the groups of that folder **②**, with time and unread count. Click a group to open the chat. The **←** arrow, or another click on the folder, goes back to all chats. **×** (on hover) removes a group from the folder, and the pencil edits the name and emoji.

![Open folder](docs/images/usage-open-folder.png)

### Buttons in the chat header

![Chat header buttons](docs/images/usage-chat-header.png)

1. **📌 Pin**, **✉️ mark as read/unread**, **⚡ quick replies** (the text goes into the message box for you to review), **⏰ task** (Chrome shows a reminder at the chosen time; clicking it opens the chat) and **ℹ️ chat info** (number, ID, wa.me link, participants). In chats with someone not in your contacts, **👤 save contact** also appears.
2. **Folder button**: tick the folders this group belongs to, or create a new folder that already includes it.

### Buttons on each message

Hover over a message and the buttons appear next to it.

![Message buttons](docs/images/usage-message-tools.png)

1. **👍 Like** and **🌐 translate**. On voice notes, **📝 transcribe** appears instead of translate.
2. **Transcription** of a voice note, inside the bubble. This needs a Gemini or OpenAI key ([see below](#extra-features-window)).
3. **Translation**, inside the bubble. It uses Chrome's built-in translator: it runs on your computer and needs no key. The first time for each language, Chrome downloads the language pack.

### Extra features window

Open it with the settings button at the start of the folder bar. It has six tabs:

| Tab | What it is for |
| --- | --- |
| **Botões** (Buttons) | Main switch plus a checkbox for each button. |
| **Privacidade** (Privacy) | Private mode: main switch plus each option. |
| **Respostas** (Replies) | Add or delete quick replies. |
| **Tarefas** (Tasks) | Your tasks: mark as done or delete. |
| **IA** (AI) | Translation language, and the Gemini or OpenAI key for transcription. |
| **Apagadas** (Deleted) | Deleted messages that were recovered. |

![Buttons tab](docs/images/usage-settings-buttons.png)

**Transcription key:** create a key at [Google AI Studio](https://aistudio.google.com/apikey) (Gemini) or [OpenAI](https://platform.openai.com/api-keys) and paste it in the **IA** tab. The audio is sent to that service, and any cost goes to your account. Keys are stored only in your browser.

### Private mode

Turn on **Modo privado** in the **Privacidade** tab and tick what you want.

![Privacy tab](docs/images/usage-settings-privacy.png)

| Option | What it does |
| --- | --- |
| Blur names, photos, recent messages, conversation, text box | Hides them from anyone looking at your screen. Hover to see. |
| Hide "typing…" / "recording audio…" ⚠ | The other person does not see that you are typing or recording. |
| View statuses privately ⚠ | You do not appear in the status viewers list. |
| Play voice notes privately ⚠ | The sender does not see that you listened. |
| Disable read receipts ⚠ | No blue ticks for others. "Read" becomes "read only for you", the same as when you turn off read receipts in WhatsApp. |
| Hide "online" ⚠ | Invisible mode: you do not appear online. |
| Disable calls on WhatsApp Web | Hides the call buttons and blocks calls from the web. |
| Recover deleted messages | Shows the original text of messages deleted for everyone, inside the bubble and in the **Apagadas** tab. It only works for messages that arrived while WhatsApp Web was open. |

> ⚠ **Options marked with ⚠ change what WhatsApp Web sends to WhatsApp's servers.** WhatsApp does not allow modified clients, so there is a risk of restrictions on your account. Use them at your own risk. All private mode options are off by default.

### Side panel

Click the extension icon in Chrome's toolbar to open the side panel. The **Pastas** tab shows the same folders. Changes in one place show up in the other right away. Here you can also drag folders to reorder them, and back up everything with **Export/Import** in the **Settings** tab.

<p align="center"><img src="docs/images/usage-side-panel.png" alt="Side panel" width="360"></p>

### Interface words

| Portuguese | English |
| --- | --- |
| Pastas / Nova pasta | Folders / New folder |
| Recursos extras | Extra features |
| Botões / Privacidade / Respostas / Tarefas / Apagadas | Buttons / Privacy / Replies / Tasks / Deleted |
| Modo privado | Private mode |
| Salvar / Cancelar / Excluir | Save / Cancel / Delete |
| Só grupos sem pasta | Only groups without a folder |

## Updating

1. Download the new ZIP and replace the old folder (or run `git pull` in the folder).
2. In `chrome://extensions`, click **↻** on the extension card.
3. Reload the WhatsApp Web tab (F5).

Your folders and settings are kept.

## Privacy and safety

- Folders, settings, tasks and quick replies are saved only in your browser (`chrome.storage.local`). Nothing is sent to the author of the extension.
- Translation runs on your computer, with Chrome's built-in translator.
- Only two features use outside services, and only if you add a key: voice note transcription and, when Chrome cannot translate a language, translation by AI. They go to Google (Gemini) or OpenAI with your key.
- This project is not affiliated with WhatsApp or Meta. Use it in line with WhatsApp's Terms of Service.

## Troubleshooting

| Problem | Solution |
| --- | --- |
| "Manifest file is missing or unreadable" when loading | You chose the wrong folder. Choose the one that contains `manifest.json`. |
| The folder bar does not appear | Reload the WhatsApp Web tab. Check that the extension is enabled and shows version 1.4.0 or later. You must be logged in. |
| A round folder button appears at the bottom left | WhatsApp changed its layout and the bar could not be placed above the chat list. The button opens the same folders in a floating panel. |
| Buttons do not appear in the chat header | Open a chat. Check the **Botões** tab of the extra features window. |
| "Coloque uma chave…" when transcribing | Add a Gemini or OpenAI key in the **IA** tab. |
| Translation not available | Your Chrome version has no built-in translator, or not for that language. Update Chrome, or add an AI key to use it as a fallback. |
| Duplicate buttons or settings | Another extension with the same features (for example WA Web Plus) is active. Turn one of them off. |
| "Extension context invalidated" in the console | The extension was reloaded. Reload the WhatsApp Web tab. |

## For developers

**Main files**

| File | Role |
| --- | --- |
| `manifest.json` | Manifest V3. |
| `background.js` | Service worker: messaging, transcription and AI translation, task reminders. |
| `content.js` | Bridge between the extension and the page; injects `inject.js` and `wa-tools-page.js`. |
| `inject.js` | Runs in the page; reads groups and chats from WhatsApp Web's internal modules. |
| `folders-core.js` | Folder data and rules, shared by the page and the side panel. |
| `wa-folders.js` / `.css` | Folders inside WhatsApp Web. |
| `wa-tools.js` / `.css` | Extra buttons, settings window, blurs. |
| `wa-tools-page.js` | Runs in the page: button actions and private mode. |
| `sidebar.*`, `folders.*` | Side panel and its **Pastas** tab. |

**Build:** `npm run build` copies the extension into `build/` (the ZIP step needs the `zip` command). For development, load the repository folder itself with **Load unpacked**.

The change history is in [CHANGELOG.md](CHANGELOG.md). [INSTALLATION.md](INSTALLATION.md) and [USAGE_GUIDE.md](USAGE_GUIDE.md) are the original project's guides and describe only the side panel.

## Credits and license

- Original project: [bioenable/whatsapp-web-chrome-extension](https://github.com/bioenable/whatsapp-web-chrome-extension).
- [whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js), used as a reference for WhatsApp Web's internal modules.
- Icons: [Material Icons](https://fonts.google.com/icons) (Apache 2.0).

Licensed under the **Apache License 2.0**: see [LICENSE](LICENSE).
