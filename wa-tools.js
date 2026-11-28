// WhatsApp Web.js Manager - Recursos extras dentro do WhatsApp Web
//
// Botões extras (curtir, fixar, nova conversa por número, lida/não lida, transcrever áudio,
// traduzir, baixar status, respostas rápidas, tarefa, salvar contato, dados da conversa) e
// modo privado (desfoques + opções que o wa-tools-page.js aplica dentro do WhatsApp).
//
// Content script (mundo isolado). Fala com o wa-tools-page.js pelo canal WFX_TOOLS_* e com o
// background para transcrição (chave de API) e lembretes das tarefas.

(function () {
    'use strict';

    const Core = window.WAFoldersCore;
    if (!Core) return;
    if (window.__wfxTools && typeof window.__wfxTools.destroy === 'function') {
        window.__wfxTools.destroy();
    }
    const { el, normalize } = Core;

    const KEY = 'waTools';
    const TASKS_KEY = 'wfxTasks';
    const DELETED_KEY = 'wfxDeleted';

    const DEFAULTS = {
        buttons: {
            enabled: true, like: true, pin: true, newChat: true, readUnread: true, transcribe: true,
            translate: true, downloadStatus: true, quickReplies: true, task: true, saveContact: true, chatInfo: true
        },
        privacy: {
            enabled: false, blurNames: false, blurPhotos: false, blurPreviews: false, blurMessages: false,
            blurComposer: false, hideTyping: false, hideRecording: false, viewStatusPrivately: false,
            playAudioPrivately: false, disableReadReceipts: false, hideOnline: false, disableCalls: false,
            restoreDeleted: false
        },
        quickReplies: [],
        ai: { provider: 'auto', geminiKey: '', openaiKey: '', targetLang: 'pt' }
    };

    const BUTTON_OPTIONS = [
        ['like', 'Botão de curtir (👍 nas mensagens)'],
        ['pin', 'Botão de fixar conversa'],
        ['newChat', 'Iniciar conversa com qualquer número'],
        ['readUnread', 'Marcar conversa como lida / não lida'],
        ['transcribe', 'Botão de transcrever áudios'],
        ['translate', 'Botão de traduzir mensagem'],
        ['downloadStatus', 'Botão de baixar status'],
        ['quickReplies', 'Botão de respostas rápidas'],
        ['task', 'Botão de adicionar tarefa'],
        ['saveContact', 'Botão de salvar contato'],
        ['chatInfo', 'Botão de dados da conversa']
    ];

    const PRIVACY_OPTIONS = [
        ['blurNames', 'Desfocar nomes dos contatos'],
        ['blurPhotos', 'Desfocar fotos dos contatos'],
        ['blurPreviews', 'Desfocar mensagens recentes (lista de conversas)'],
        ['blurMessages', 'Desfocar mensagens da conversa'],
        ['blurComposer', 'Desfocar o campo de digitação'],
        ['hideTyping', 'Esconder "digitando..."', true],
        ['hideRecording', 'Esconder "gravando áudio..."', true],
        ['viewStatusPrivately', 'Ver status sem aparecer na lista de visualizações', true],
        ['playAudioPrivately', 'Ouvir áudios sem mostrar que ouviu', true],
        ['disableReadReceipts', 'Desativar confirmação de leitura (sem tique azul)', true],
        ['hideOnline', 'Esconder "online" (modo invisível)', true],
        ['disableCalls', 'Desativar chamadas de voz e vídeo no WhatsApp Web'],
        ['restoreDeleted', 'Recuperar mensagens apagadas']
    ];

    const LANGUAGES = [['pt', 'Português'], ['en', 'Inglês'], ['es', 'Espanhol'], ['fr', 'Francês'], ['it', 'Italiano'], ['de', 'Alemão'], ['ja', 'Japonês'], ['zh', 'Chinês'], ['ko', 'Coreano'], ['ru', 'Russo'], ['ar', 'Árabe'], ['hi', 'Hindi']];

    // ---------- Ícones (Material Icons, Apache 2.0) ----------

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const ICONS = {
        thumb: 'M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z',
        translate: 'M12.87 15.07l-2.54-2.51.03-.03A17.52 17.52 0 0 0 14.07 6H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z',
        transcribe: 'M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zM4 12h4v2H4v-2zm10 6H4v-2h10v2zm6 0h-4v-2h4v2zm0-4H10v-2h10v2z',
        pin: 'M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z',
        unread: 'M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z',
        read: 'M21.99 8c0-.72-.37-1.35-.94-1.7L12 1 2.95 6.3C2.38 6.65 2 7.28 2 8v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2l-.01-10zM12 13 3.74 7.84 12 3l8.26 4.84L12 13z',
        bolt: 'M11 21h-1l1-7H7.5c-.58 0-.57-.32-.38-.66.19-.34.05-.08.07-.12C8.48 10.94 10.42 7.54 13 3h1l-1 7h3.5c.49 0 .56.33.47.51l-.07.15C12.96 17.55 11 21 11 21z',
        task: 'M7.88 3.39 6.6 1.86 2 5.71l1.29 1.53 4.59-3.85zM22 5.72l-4.6-3.86-1.29 1.53 4.6 3.86L22 5.72zM12 4c-4.97 0-9 4.03-9 9s4.02 9 9 9a9 9 0 0 0 0-18zm0 16c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7zm1-11h-2v3H8v2h3v3h2v-3h3v-2h-3V9z',
        personAdd: 'M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
        info: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
        download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
        tune: 'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z',
        newChat: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-3 9h-4v4h-2v-4H7V9h4V5h2v4h4v2z',
        close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
        copy: 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z',
        trash: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
        check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z'
    };

    function svgIcon(name, size = 20) {
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('width', String(size));
        svg.setAttribute('height', String(size));
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('class', 'wfx-icon');
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', ICONS[name]);
        path.setAttribute('fill', 'currentColor');
        svg.appendChild(path);
        return svg;
    }

    function isolateEvents(node) {
        ['keydown', 'keyup', 'keypress', 'paste', 'copy', 'cut', 'beforeinput', 'input',
            'compositionstart', 'compositionend', 'drop', 'dragover',
            'click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'contextmenu'].forEach(type => {
            node.addEventListener(type, (event) => event.stopPropagation());
        });
    }

    function uid() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    function merge(defaults, value) {
        const out = {};
        Object.keys(defaults).forEach(key => {
            const d = defaults[key];
            const v = value ? value[key] : undefined;
            if (Array.isArray(d)) out[key] = Array.isArray(v) ? v : d.slice();
            else if (d && typeof d === 'object') out[key] = merge(d, v && typeof v === 'object' ? v : {});
            else out[key] = v === undefined ? d : v;
        });
        return out;
    }

    function formatDateTime(ms) {
        return new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    }

    function isContextGone() {
        return !chrome.runtime || !chrome.runtime.id;
    }

    // ---------- Ponte com o wa-tools-page.js ----------

    let counter = 0;
    const pending = new Map();

    function pageCall(action, data = {}, timeout = 15000) {
        return new Promise((resolve, reject) => {
            const requestId = 'wt_' + (++counter) + '_' + Math.random().toString(36).slice(2, 6);
            const timer = setTimeout(() => {
                pending.delete(requestId);
                reject(new Error('O WhatsApp Web não respondeu'));
            }, timeout);
            pending.set(requestId, (response) => {
                clearTimeout(timer);
                pending.delete(requestId);
                if (response.ok) resolve(response.result);
                else {
                    const error = new Error(response.error || 'Falhou');
                    error.code = response.code;
                    reject(error);
                }
            });
            window.postMessage({ type: 'WFX_TOOLS_REQ', requestId, action, data }, '*');
        });
    }

    function background(message) {
        return new Promise((resolve, reject) => {
            try {
                chrome.runtime.sendMessage(message, (response) => {
                    if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
                    else if (response && response.error) reject(new Error(response.error));
                    else resolve(response || {});
                });
            } catch (error) {
                reject(error);
            }
        });
    }

    // ---------- App ----------

    class WATools {
        constructor() {
            this.settings = merge(DEFAULTS, {});
            this.tasks = [];
            this.deleted = [];
            this.extras = new Map();         // hex -> [{ kind, text, label }]
            this.msgInfoCache = new Map();   // hex -> info
            this.chat = null;
            this.theme = 'light';
            this.destroyed = false;
            this.popover = null;
            this.dialog = null;
            this.pageReady = false;
        }

        async start() {
            document.querySelectorAll('.wfx-tools-layer, .wfx-tools-header, .wfx-msg-tools, .wfx-status-dl').forEach(n => n.remove());

            try {
                const stored = await chrome.storage.local.get([KEY, TASKS_KEY, DELETED_KEY]);
                this.settings = merge(DEFAULTS, stored[KEY]);
                this.tasks = Array.isArray(stored[TASKS_KEY]) ? stored[TASKS_KEY] : [];
                this.deleted = Array.isArray(stored[DELETED_KEY]) ? stored[DELETED_KEY] : [];
            } catch (error) {
                return;
            }
            this.deleted.forEach(item => this.addExtra(item.id, { kind: 'deleted', text: item.text, label: item.label }));

            chrome.storage.onChanged.addListener((changes, area) => {
                if (area !== 'local' || this.destroyed) return;
                if (changes[KEY]) {
                    this.settings = merge(DEFAULTS, changes[KEY].newValue);
                    this.applySettings();
                }
                if (changes[TASKS_KEY]) {
                    this.tasks = changes[TASKS_KEY].newValue || [];
                    if (this.dialog && this.dialog.tab === 'tasks') this.renderSettingsTab();
                }
            });

            this.buildLayer();
            this.buildHeader();
            this.buildStatusButton();
            this.listen();
            this.applySettings();

            window.WAFoldersBarExtras = () => this.barExtras();
            this.refreshBar();

            this.observer = new MutationObserver(() => this.scheduleMount());
            this.observer.observe(document.body, { childList: true, subtree: true });
            this.scheduleMount();
            this.waitForPage();
        }

        destroy() {
            this.destroyed = true;
            if (this.observer) this.observer.disconnect();
            [this.layer, this.headerEl, this.statusBtn, this.msgTools].forEach(n => n && n.remove());
            document.documentElement.classList.remove(...[...document.documentElement.classList].filter(c => c.startsWith('wfx-p-')));
            if (window.WAFoldersBarExtras) window.WAFoldersBarExtras = null;
        }

        async waitForPage(attempt = 0) {
            if (this.destroyed) return;
            try {
                const result = await pageCall('ping', {}, 3000);
                if (result && result.ready) {
                    this.pageReady = true;
                    this.pushPrivacy();
                    this.refreshChat();
                    return;
                }
            } catch (error) {
                // ainda carregando
            }
            if (attempt < 200) setTimeout(() => this.waitForPage(attempt + 1), 3000);
        }

        listen() {
            window.addEventListener('message', (event) => {
                if (event.source !== window || !event.data) return;
                const data = event.data;
                if (data.type === 'WFX_TOOLS_RES' && pending.has(data.requestId)) {
                    pending.get(data.requestId)(data);
                } else if (data.type === 'WFX_TOOLS_EVT' && !this.destroyed) {
                    if (data.event === 'msg_revoked') this.onRevoked(data.data);
                    else if (data.event === 'toast') this.toast(data.data.message);
                } else if (data.type === 'FROM_INJECT_SCRIPT' && data.payload && data.payload.type === 'active_chat' && !this.destroyed) {
                    this.closePopover();
                    this.refreshChat();
                }
            });

            // Botões nas mensagens: aparecem ao passar o mouse
            document.addEventListener('mouseover', (event) => this.onHover(event), { passive: true });
        }

        // ---------- Configurações ----------

        get buttonsOn() {
            return this.settings.buttons.enabled;
        }

        btn(name) {
            return this.settings.buttons.enabled && this.settings.buttons[name];
        }

        priv(name) {
            return this.settings.privacy.enabled && this.settings.privacy[name];
        }

        async saveSettings() {
            try {
                await chrome.storage.local.set({ [KEY]: this.settings });
            } catch (error) {
                if (isContextGone()) this.destroy();
                else this.toast('Não foi possível salvar: ' + error.message);
            }
            this.applySettings();
        }

        applySettings() {
            const root = document.documentElement;
            const map = {
                blurNames: 'wfx-p-blur-names', blurPhotos: 'wfx-p-blur-photos', blurPreviews: 'wfx-p-blur-previews',
                blurMessages: 'wfx-p-blur-messages', blurComposer: 'wfx-p-blur-composer', disableCalls: 'wfx-p-no-calls'
            };
            Object.entries(map).forEach(([key, cls]) => root.classList.toggle(cls, Boolean(this.priv(key))));
            this.pushPrivacy();
            this.refreshBar();
            this.headerSignature = null;
            this.scheduleMount();
            if (!this.buttonsOn) this.hideMsgTools();
        }

        pushPrivacy() {
            if (!this.pageReady) return;
            const effective = {};
            PRIVACY_OPTIONS.forEach(([key]) => { effective[key] = Boolean(this.priv(key)); });
            pageCall('set_privacy', { privacy: effective }).catch(() => {});
        }

        refreshBar() {
            if (window.__wfxApp && typeof window.__wfxApp.scheduleRender === 'function') window.__wfxApp.scheduleRender();
        }

        // Botões que entram no começo da barra de pastas
        barExtras() {
            if (this.destroyed) return [];
            const items = [];
            items.push(el('button', {
                className: 'wfx-chip wfx-chip-add wfx-chip-tool',
                type: 'button',
                title: 'Recursos extras: botões e modo privado',
                'aria-label': 'Recursos extras',
                onclick: () => this.openSettings()
            }, svgIcon('tune', 18)));
            if (this.btn('newChat')) {
                items.push(el('button', {
                    className: 'wfx-chip wfx-chip-add wfx-chip-tool',
                    type: 'button',
                    title: 'Conversar com um número que não está nos contatos',
                    'aria-label': 'Nova conversa por número',
                    onclick: () => this.openNewChat()
                }, svgIcon('newChat', 18)));
            }
            if (this.priv('restoreDeleted') && this.deleted.length) {
                items.push(el('button', {
                    className: 'wfx-chip wfx-chip-tool',
                    type: 'button',
                    title: 'Mensagens apagadas recuperadas',
                    onclick: () => this.openSettings('deleted')
                }, [el('span', { className: 'wfx-chip-emoji', text: '🗑️' }), el('span', { className: 'wfx-badge', text: String(this.deleted.length) })]));
            }
            return items;
        }

        // ---------- Montagem ----------

        scheduleMount() {
            if (this.mountTimer || this.destroyed) return;
            this.mountTimer = setTimeout(() => {
                this.mountTimer = null;
                this.ensureMounted();
            }, 200);
        }

        ensureMounted() {
            if (this.destroyed) return;
            if (isContextGone()) {
                this.destroy();
                return;
            }
            if (!this.layer.isConnected && document.body) document.body.appendChild(this.layer);
            this.applyTheme();
            // O WhatsApp recria o topo ao trocar de conversa: aproveita para reler a conversa aberta.
            const header = document.querySelector('#main header');
            if (header !== this.lastHeader) {
                this.lastHeader = header;
                this.msgInfoCache.clear();
                this.hideMsgTools();
                if (header) this.refreshChat();
            }
            this.mountHeader();
            this.renderExtras();
            this.checkStatusViewer();
        }

        applyTheme() {
            const theme = window.__wfxApp && window.__wfxApp.theme
                ? window.__wfxApp.theme
                : (document.body.classList.contains('dark') ? 'dark' : 'light');
            if (theme === this.theme) return;
            this.theme = theme;
            [this.layer, this.headerEl, this.statusBtn, this.msgTools].forEach(n => {
                if (n) n.dataset.wfxTheme = theme;
            });
            document.querySelectorAll('.wfx-msg-extra').forEach(n => { n.dataset.wfxTheme = theme; });
        }

        buildLayer() {
            this.layer = el('div', { className: 'wfx-layer wfx-tools-layer', dataset: { wfxTheme: this.theme } });
            isolateEvents(this.layer);
            this.layer.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                if (this.popover) this.closePopover();
                else if (this.dialog) this.closeDialog();
            });
            document.addEventListener('mousedown', (e) => {
                if (!this.popover) return;
                const path = e.composedPath();
                if (path.includes(this.popover.node) || path.includes(this.popover.anchor)) return;
                this.closePopover();
            }, true);
        }

        // ---------- Conversa aberta: botões do topo ----------

        async refreshChat() {
            if (!this.pageReady) return;
            try {
                this.chat = await pageCall('chat_state');
            } catch (error) {
                this.chat = null;
            }
            this.headerSignature = null;
            this.mountHeader();
        }

        buildHeader() {
            this.headerEl = el('div', { className: 'wfx-tools-header', dataset: { wfxTheme: this.theme } });
            isolateEvents(this.headerEl);
        }

        headerButtons() {
            const chat = this.chat;
            if (!chat || !this.buttonsOn) return [];
            const list = [];
            if (this.btn('pin')) {
                list.push(['pin', chat.pinned ? 'Desafixar conversa' : 'Fixar conversa', () => this.togglePin(), chat.pinned]);
            }
            if (this.btn('readUnread')) {
                const unread = chat.unreadCount !== 0;
                list.push([unread ? 'read' : 'unread', unread ? 'Marcar como lida' : 'Marcar como não lida', () => this.toggleUnread(), false]);
            }
            if (this.btn('quickReplies')) list.push(['bolt', 'Respostas rápidas', (b) => this.openQuickReplies(b), false]);
            if (this.btn('task')) list.push(['task', 'Adicionar tarefa sobre esta conversa', () => this.openTaskDialog(), false]);
            if (this.btn('saveContact') && !chat.isGroup && chat.isUser && !chat.isMyContact && chat.phone) {
                list.push(['personAdd', 'Salvar contato', () => this.openSaveContact(), false]);
            }
            if (this.btn('chatInfo')) list.push(['info', 'Dados da conversa', (b) => this.openChatInfo(b), false]);
            return list;
        }

        mountHeader() {
            const header = document.querySelector('#main header');
            const buttons = header ? this.headerButtons() : [];
            if (!header || buttons.length === 0) {
                if (this.headerEl.isConnected) this.headerEl.remove();
                return;
            }

            const signature = buttons.map(b => b[0] + b[1] + b[3]).join('|');
            if (signature !== this.headerSignature) {
                this.headerSignature = signature;
                this.headerEl.replaceChildren(...buttons.map(([iconName, label, action, on]) => {
                    const button = el('button', {
                        className: 'wfx-tool-btn' + (on ? ' wfx-tool-btn-on' : ''),
                        type: 'button',
                        title: label,
                        'aria-label': label
                    }, svgIcon(iconName, 22));
                    button.addEventListener('click', (e) => {
                        e.stopPropagation();
                        action(button);
                    });
                    return button;
                }));
            }

            // Ordem no topo: [título] [nossos botões] [botão de pasta] [ícones do WhatsApp]
            let ref = header.querySelector(':scope > .wfx-header-btn');
            if (!ref) {
                const others = [...header.children].filter(child => child !== this.headerEl);
                ref = others.length > 1 ? others[others.length - 1] : null;
            }
            const placed = this.headerEl.parentElement === header &&
                (ref ? this.headerEl.nextElementSibling === ref : this.headerEl === header.lastElementChild);
            if (!placed) {
                if (ref) header.insertBefore(this.headerEl, ref);
                else header.appendChild(this.headerEl);
            }
        }

        async togglePin() {
            try {
                this.chat = await pageCall('toggle_pin');
                this.headerSignature = null;
                this.mountHeader();
            } catch (error) {
                this.toast('Não consegui fixar: ' + error.message);
            }
        }

        async toggleUnread() {
            try {
                this.chat = await pageCall('toggle_unread');
                this.headerSignature = null;
                this.mountHeader();
            } catch (error) {
                this.toast('Não consegui mudar: ' + error.message);
            }
        }

        // ---------- Botões nas mensagens ----------

        onHover(event) {
            if (this.destroyed || !this.buttonsOn) return;
            if (!(this.btn('like') || this.btn('translate') || this.btn('transcribe'))) return;
            const target = event.target;
            if (!(target instanceof Element)) return;
            if (this.msgTools && this.msgTools.contains(target)) return;
            const row = target.closest('#main [role="row"]');
            if (!row) {
                if (this.hoverRow && !target.closest('#main')) this.hideMsgTools();
                return;
            }
            if (row === this.hoverRow) return;
            this.hoverRow = row;
            this.hideMsgTools(false);
            const idEl = row.querySelector(':scope > [data-id]');
            if (!idEl) return;
            this.showMsgTools(row, idEl);
        }

        findBubble(row, idEl) {
            if (this.bubbleCache && this.bubbleCache.has(idEl)) {
                const cached = this.bubbleCache.get(idEl);
                if (cached.isConnected) return cached;
            }
            const rowWidth = row.getBoundingClientRect().width;
            for (const div of idEl.querySelectorAll('div')) {
                const bg = getComputedStyle(div).backgroundColor;
                if (!bg || bg === 'transparent' || /rgba\(0, 0, 0, 0\)/.test(bg)) continue;
                const rect = div.getBoundingClientRect();
                if (rect.width > 40 && rect.width < rowWidth * 0.95 && rect.height > 20) {
                    if (!this.bubbleCache) this.bubbleCache = new WeakMap();
                    this.bubbleCache.set(idEl, div);
                    return div;
                }
            }
            return null;
        }

        async showMsgTools(row, idEl) {
            const hex = idEl.getAttribute('data-id');
            let info = this.msgInfoCache.get(hex);
            if (!info) {
                try {
                    info = await pageCall('msg_info', { hex }, 4000);
                } catch (error) {
                    return;
                }
                if (info && info.found) this.msgInfoCache.set(hex, info);
            }
            if (!info || !info.found || this.hoverRow !== row) return;

            const buttons = [];
            if (this.btn('like') && info.canReact) buttons.push(['thumb', 'Curtir (👍)', () => this.react(hex)]);
            if (this.btn('translate') && info.hasText) buttons.push(['translate', 'Traduzir', () => this.translateMsg(hex)]);
            if (this.btn('transcribe') && info.isAudio) buttons.push(['transcribe', 'Transcrever áudio', () => this.transcribeMsg(hex)]);
            if (!buttons.length) return;

            const bubble = this.findBubble(row, idEl);
            if (!bubble) return;
            const rowRect = row.getBoundingClientRect();
            const rect = bubble.getBoundingClientRect();
            const outgoing = info.fromMe || (rect.left - rowRect.left) > (rowRect.right - rect.right);

            this.msgTools = el('div', {
                className: 'wfx-msg-tools ' + (outgoing ? 'wfx-msg-tools-out' : 'wfx-msg-tools-in'),
                dataset: { wfxTheme: this.theme }
            }, buttons.map(([iconName, label, action]) => {
                const button = el('button', { className: 'wfx-msg-tool', type: 'button', title: label, 'aria-label': label }, svgIcon(iconName, 18));
                button.addEventListener('click', (e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    action(button);
                });
                return button;
            }));
            isolateEvents(this.msgTools);
            bubble.appendChild(this.msgTools);
        }

        hideMsgTools(resetRow = true) {
            if (this.msgTools) this.msgTools.remove();
            this.msgTools = null;
            if (resetRow) this.hoverRow = null;
        }

        async react(hex) {
            try {
                await pageCall('react', { hex, emoji: '👍' });
            } catch (error) {
                this.toast('Não consegui curtir: ' + error.message);
            }
        }

        addExtra(hex, extra) {
            const list = (this.extras.get(hex) || []).filter(item => item.kind !== extra.kind);
            list.push(extra);
            this.extras.set(hex, list);
        }

        setExtra(hex, extra) {
            this.addExtra(hex, extra);
            this.renderExtras();
        }

        async translateMsg(hex) {
            this.setExtra(hex, { kind: 'translate', label: '🌐 Tradução', text: 'Traduzindo...' });
            const target = this.settings.ai.targetLang || 'pt';
            let text = '';
            try {
                text = (await pageCall('msg_text', { hex })).text || '';
                const result = await pageCall('translate', { text, target }, 120000);
                this.setExtra(hex, {
                    kind: 'translate',
                    label: '🌐 Tradução' + (result.source && !result.same ? ` (${result.source} → ${target})` : ''),
                    text: result.same ? 'A mensagem já está nesse idioma.' : result.text
                });
            } catch (error) {
                if (text && (error.code === 'no-translator' || error.code === 'pair-unavailable') && this.hasAiKey()) {
                    try {
                        const response = await background({ action: 'wfx_ai_translate', text, target });
                        this.setExtra(hex, { kind: 'translate', label: '🌐 Tradução (IA)', text: response.text });
                        return;
                    } catch (aiError) {
                        this.setExtra(hex, { kind: 'translate', label: '🌐 Tradução', text: 'Não consegui traduzir: ' + aiError.message });
                        return;
                    }
                }
                this.setExtra(hex, { kind: 'translate', label: '🌐 Tradução', text: 'Não consegui traduzir: ' + error.message });
            }
        }

        hasAiKey() {
            const ai = this.settings.ai;
            return Boolean((ai.geminiKey || '').trim() || (ai.openaiKey || '').trim());
        }

        async transcribeMsg(hex) {
            if (!this.hasAiKey()) {
                this.setExtra(hex, { kind: 'transcribe', label: '📝 Transcrição', text: 'Para transcrever, coloque uma chave da Gemini ou da OpenAI em Recursos extras > IA.' });
                return;
            }
            this.setExtra(hex, { kind: 'transcribe', label: '📝 Transcrição', text: 'Baixando o áudio...' });
            try {
                const audio = await pageCall('msg_audio', { hex }, 60000);
                this.setExtra(hex, { kind: 'transcribe', label: '📝 Transcrição', text: 'Transcrevendo...' });
                const response = await background({ action: 'wfx_transcribe', audio });
                this.setExtra(hex, { kind: 'transcribe', label: '📝 Transcrição' + (response.provider ? ` (${response.provider})` : ''), text: response.text || '(áudio sem fala)' });
            } catch (error) {
                this.setExtra(hex, { kind: 'transcribe', label: '📝 Transcrição', text: 'Não consegui transcrever: ' + error.message });
            }
        }

        // Tradução, transcrição e mensagem recuperada aparecem dentro do balão
        renderExtras() {
            if (!this.extras.size) return;
            const main = document.getElementById('main');
            if (!main) return;
            main.querySelectorAll('[role="row"] > [data-id]').forEach(idEl => {
                const hex = idEl.getAttribute('data-id');
                const list = this.extras.get(hex);
                if (!list) return;
                const visible = list.filter(item => item.kind !== 'deleted' || this.priv('restoreDeleted'));
                const row = idEl.parentElement;
                const bubble = this.findBubble(row, idEl);
                if (!bubble) return;
                let box = bubble.querySelector(':scope > .wfx-msg-extra');
                const signature = visible.map(i => i.kind + i.label + i.text).join('|');
                if (!visible.length) {
                    if (box) box.remove();
                    return;
                }
                if (box && box.dataset.sig === signature) return;
                if (!box) {
                    box = el('div', { className: 'wfx-msg-extra', dataset: { wfxTheme: this.theme } });
                    isolateEvents(box);
                    bubble.appendChild(box);
                }
                box.dataset.sig = signature;
                box.replaceChildren(...visible.map(item => el('div', { className: 'wfx-msg-extra-item' + (item.kind === 'deleted' ? ' wfx-msg-extra-deleted' : '') }, [
                    el('div', { className: 'wfx-msg-extra-label', text: item.kind === 'deleted' ? 'Mensagem apagada, recuperada:' : item.label }),
                    el('div', { className: 'wfx-msg-extra-text', text: item.kind === 'deleted' ? [item.label, item.text].filter(Boolean).join(' ') : item.text })
                ])));
            });
        }

        // ---------- Mensagens apagadas ----------

        async onRevoked(item) {
            if (!this.priv('restoreDeleted') || !item || !item.id) return;
            this.deleted = [item].concat(this.deleted.filter(d => d.id !== item.id)).slice(0, 300);
            this.addExtra(item.id, { kind: 'deleted', text: item.text, label: item.label });
            try {
                await chrome.storage.local.set({ [DELETED_KEY]: this.deleted });
            } catch (error) {
                if (isContextGone()) this.destroy();
            }
            this.renderExtras();
            this.refreshBar();
            if (this.dialog && this.dialog.tab === 'deleted') this.renderSettingsTab();
        }

        // ---------- Baixar status ----------

        buildStatusButton() {
            this.statusBtn = el('button', {
                className: 'wfx-status-dl',
                type: 'button',
                title: 'Baixar este status',
                dataset: { wfxTheme: this.theme },
                onclick: (e) => {
                    e.stopPropagation();
                    this.downloadStatus();
                }
            }, [svgIcon('download', 22), el('span', { text: 'Baixar' })]);
            isolateEvents(this.statusBtn);
        }

        // O visualizador de status (e o de fotos) mostra a mídia num <img>/<video> grande fora da conversa.
        findStatusMedia() {
            const candidates = document.querySelectorAll('img[src^="blob:"], video[src^="blob:"]');
            let best = null;
            let bestArea = 0;
            candidates.forEach(node => {
                if (node.closest('#main, #side, .wfx-root, .wfx-layer')) return;
                const rect = node.getBoundingClientRect();
                if (rect.width < 200 || rect.height < 200) return;
                const area = rect.width * rect.height;
                if (area > bestArea) {
                    best = node;
                    bestArea = area;
                }
            });
            return best;
        }

        checkStatusViewer() {
            const media = this.btn('downloadStatus') ? this.findStatusMedia() : null;
            this.statusMedia = media;
            if (media && !this.statusBtn.isConnected) document.body.appendChild(this.statusBtn);
            if (!media && this.statusBtn.isConnected) this.statusBtn.remove();
        }

        downloadStatus() {
            const media = this.findStatusMedia() || this.statusMedia;
            if (!media) return;
            const isVideo = media.tagName === 'VIDEO';
            const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
            const link = el('a', { href: media.currentSrc || media.src, download: `status-${stamp}.${isVideo ? 'mp4' : 'jpg'}` });
            document.body.appendChild(link);
            link.click();
            link.remove();
        }

        // ---------- Janelas, menus e avisos ----------

        dialogShell(title, body, footer, extraClass = '') {
            this.closeDialog();
            const overlay = el('div', { className: 'wfx-overlay' });
            const box = el('div', { className: 'wfx-dialog ' + extraClass, role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, [
                el('div', { className: 'wfx-dialog-head' }, [
                    el('span', { className: 'wfx-dialog-title', text: title }),
                    el('button', { className: 'wfx-icon-btn', type: 'button', 'aria-label': 'Fechar', onclick: () => this.closeDialog() }, svgIcon('close'))
                ]),
                el('div', { className: 'wfx-dialog-body' }, body),
                footer ? el('div', { className: 'wfx-dialog-foot' }, footer) : null
            ]);
            overlay.appendChild(box);
            overlay.addEventListener('mousedown', (e) => {
                if (e.target === overlay) this.closeDialog();
            });
            this.layer.appendChild(overlay);
            this.dialog = { node: overlay, box };
            return this.dialog;
        }

        closeDialog() {
            if (!this.dialog) return;
            this.dialog.node.remove();
            this.dialog = null;
        }

        openPopover(anchor, build) {
            this.closePopover();
            const node = el('div', { className: 'wfx-popover', role: 'menu' });
            build(node);
            this.layer.appendChild(node);
            this.popover = { node, anchor };
            const rect = anchor.getBoundingClientRect();
            const width = node.offsetWidth;
            const height = node.offsetHeight;
            let left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
            let top = rect.bottom + 6;
            if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 6);
            node.style.left = left + 'px';
            node.style.top = top + 'px';
        }

        closePopover() {
            if (!this.popover) return;
            this.popover.node.remove();
            this.popover = null;
        }

        toast(message) {
            const node = el('div', { className: 'wfx-toast', role: 'status', text: message });
            this.layer.appendChild(node);
            setTimeout(() => node.classList.add('wfx-toast-hide'), 3500);
            setTimeout(() => node.remove(), 4000);
        }

        input(props = {}) {
            const node = el('input', Object.assign({ type: 'text', className: 'wfx-input', autocomplete: 'off' }, props));
            if (props.value !== undefined) node.value = props.value;
            return node;
        }

        // ---------- Nova conversa por número ----------

        openNewChat() {
            const phone = this.input({ placeholder: 'Ex.: 11 91234-5678 ou +55 11 91234-5678', 'aria-label': 'Número', inputmode: 'tel' });
            const hint = el('div', { className: 'wfx-note', text: 'Sem o código do país, uso +55 (Brasil). Não precisa salvar o contato.' });
            const go = async () => {
                let digits = phone.value.replace(/\D/g, '');
                if (!digits) return;
                if (!phone.value.trim().startsWith('+') && digits.length <= 11) digits = '55' + digits.replace(/^0+/, '');
                openBtn.disabled = true;
                try {
                    await pageCall('open_number', { phone: digits }, 20000);
                    this.closeDialog();
                } catch (error) {
                    hint.textContent = error.message;
                    hint.classList.add('wfx-note-error');
                    openBtn.disabled = false;
                }
            };
            phone.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') go();
            });
            const openBtn = el('button', { className: 'wfx-btn wfx-btn-primary', type: 'button', text: 'Abrir conversa', onclick: go });
            this.dialogShell('Nova conversa por número', [el('label', { className: 'wfx-label', text: 'Número de telefone' }), phone, hint], [
                el('span', { className: 'wfx-spacer' }),
                el('button', { className: 'wfx-btn', type: 'button', text: 'Cancelar', onclick: () => this.closeDialog() }),
                openBtn
            ]);
            phone.focus();
        }

        // ---------- Respostas rápidas ----------

        openQuickReplies(anchor) {
            const replies = this.settings.quickReplies;
            this.openPopover(anchor, (node) => {
                node.appendChild(el('div', { className: 'wfx-menu-title', text: 'Respostas rápidas' }));
                if (!replies.length) node.appendChild(el('div', { className: 'wfx-menu-empty', text: 'Nenhuma resposta salva ainda.' }));
                replies.forEach(reply => node.appendChild(el('button', {
                    className: 'wfx-menu-item wfx-menu-reply',
                    type: 'button',
                    title: reply.text,
                    onclick: () => {
                        this.closePopover();
                        this.insertIntoComposer(reply.text);
                    }
                }, el('span', { className: 'wfx-menu-label', text: reply.text }))));
                node.appendChild(el('button', {
                    className: 'wfx-menu-item wfx-menu-accent',
                    type: 'button',
                    onclick: () => {
                        this.closePopover();
                        this.openSettings('replies');
                    }
                }, [svgIcon('tune', 18), el('span', { text: 'Gerenciar respostas' })]));
            });
        }

        insertIntoComposer(text) {
            const box = document.querySelector('#main footer [contenteditable="true"][role="textbox"]') ||
                document.querySelector('#main footer [contenteditable="true"]');
            if (!box) {
                this.toast('Abra uma conversa para usar a resposta rápida.');
                return;
            }
            box.focus();
            let ok = false;
            try {
                ok = document.execCommand('insertText', false, text);
            } catch (error) {
                ok = false;
            }
            if (!ok) {
                const data = new DataTransfer();
                data.setData('text/plain', text);
                box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
            }
        }

        // ---------- Tarefas ----------

        openTaskDialog() {
            const chat = this.chat;
            if (!chat) return;
            const text = el('textarea', { className: 'wfx-textarea', rows: '3', placeholder: 'Ex.: Responder o orçamento', 'aria-label': 'Tarefa' });
            const when = el('input', { type: 'datetime-local', className: 'wfx-input', 'aria-label': 'Quando lembrar' });
            const soon = new Date(Date.now() + 60 * 60 * 1000);
            soon.setSeconds(0, 0);
            when.value = new Date(soon.getTime() - soon.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
            const note = el('div', { className: 'wfx-note', text: 'O Chrome mostra um aviso na hora marcada; clique nele para abrir esta conversa.' });
            const save = async () => {
                const due = when.value ? new Date(when.value).getTime() : 0;
                if (!text.value.trim()) {
                    text.focus();
                    return;
                }
                const task = { id: uid(), text: text.value.trim().slice(0, 500), chatId: chat.id, chatName: chat.name, due, done: false, createdAt: Date.now() };
                this.tasks = [task].concat(this.tasks);
                try {
                    await chrome.storage.local.set({ [TASKS_KEY]: this.tasks });
                    this.closeDialog();
                    this.toast(due ? `Tarefa criada para ${formatDateTime(due)}` : 'Tarefa criada');
                } catch (error) {
                    this.toast('Não foi possível salvar a tarefa: ' + error.message);
                }
            };
            this.dialogShell('Nova tarefa', [
                el('div', { className: 'wfx-note', text: 'Conversa: ' + chat.name }),
                el('label', { className: 'wfx-label', text: 'O que fazer' }), text,
                el('label', { className: 'wfx-label', text: 'Lembrar em' }), when,
                note
            ], [
                el('span', { className: 'wfx-spacer' }),
                el('button', { className: 'wfx-btn', type: 'button', text: 'Cancelar', onclick: () => this.closeDialog() }),
                el('button', { className: 'wfx-btn wfx-btn-primary', type: 'button', text: 'Salvar tarefa', onclick: save })
            ]);
            text.focus();
        }

        // ---------- Salvar contato ----------

        openSaveContact() {
            const chat = this.chat;
            if (!chat) return;
            const first = this.input({ placeholder: 'Nome', 'aria-label': 'Nome' });
            const last = this.input({ placeholder: 'Sobrenome (opcional)', 'aria-label': 'Sobrenome' });
            const note = el('div', { className: 'wfx-note', text: 'Número: +' + chat.phone });
            const save = async () => {
                if (!first.value.trim()) {
                    first.focus();
                    return;
                }
                try {
                    await pageCall('save_contact', { firstName: first.value.trim(), lastName: last.value.trim() }, 20000);
                    this.closeDialog();
                    this.toast('Contato salvo');
                    this.refreshChat();
                } catch (error) {
                    note.textContent = 'Não consegui salvar: ' + error.message;
                    note.classList.add('wfx-note-error');
                }
            };
            this.dialogShell('Salvar contato', [
                el('label', { className: 'wfx-label', text: 'Nome' }), first,
                el('label', { className: 'wfx-label', text: 'Sobrenome' }), last,
                note
            ], [
                el('span', { className: 'wfx-spacer' }),
                el('button', { className: 'wfx-btn', type: 'button', text: 'Cancelar', onclick: () => this.closeDialog() }),
                el('button', { className: 'wfx-btn wfx-btn-primary', type: 'button', text: 'Salvar', onclick: save })
            ]);
            first.focus();
        }

        // ---------- Dados da conversa ----------

        async openChatInfo(anchor) {
            let info;
            try {
                info = await pageCall('chat_info');
            } catch (error) {
                this.toast('Não consegui ler os dados: ' + error.message);
                return;
            }
            const copy = (value, label) => el('button', {
                className: 'wfx-icon-btn wfx-copy',
                type: 'button',
                title: 'Copiar ' + label,
                'aria-label': 'Copiar ' + label,
                onclick: async () => {
                    try {
                        await navigator.clipboard.writeText(value);
                        this.toast(label + ' copiado');
                    } catch (error) {
                        this.toast('Não consegui copiar');
                    }
                }
            }, svgIcon('copy', 16));
            const line = (label, value, copyable) => el('div', { className: 'wfx-info-line' }, [
                el('span', { className: 'wfx-info-label', text: label }),
                el('span', { className: 'wfx-info-value', text: value }),
                copyable ? copy(value, label.toLowerCase()) : null
            ]);
            this.openPopover(anchor, (node) => {
                node.classList.add('wfx-info');
                node.appendChild(el('div', { className: 'wfx-menu-title' }, el('strong', { text: info.name || 'Conversa' })));
                if (info.phone) node.appendChild(line('Número', '+' + info.phone, true));
                if (info.pushname && info.pushname !== info.name) node.appendChild(line('Nome no WhatsApp', info.pushname));
                if (info.isGroup) {
                    if (info.participants) node.appendChild(line('Participantes', String(info.participants)));
                    if (info.created) node.appendChild(line('Criado em', new Date(info.created * 1000).toLocaleDateString('pt-BR')));
                }
                if (!info.isGroup) node.appendChild(line('Na agenda', info.isMyContact ? 'Sim' : 'Não'));
                if (info.isBusiness) node.appendChild(line('Conta', 'Comercial'));
                node.appendChild(line('ID', info.id, true));
                if (info.phone) node.appendChild(line('Link', 'https://wa.me/' + info.phone, true));
                node.appendChild(el('button', {
                    className: 'wfx-menu-item wfx-menu-accent',
                    type: 'button',
                    onclick: () => {
                        this.closePopover();
                        pageCall('open_chat_drawer').catch(() => {});
                    }
                }, [svgIcon('info', 18), el('span', { text: 'Abrir dados no WhatsApp' })]));
            });
        }

        // ---------- Configurações (Recursos extras) ----------

        openSettings(tab = 'buttons') {
            const tabs = [['buttons', 'Botões'], ['privacy', 'Privacidade'], ['replies', 'Respostas'], ['tasks', 'Tarefas'], ['ai', 'IA'], ['deleted', 'Apagadas']];
            const tabBar = el('div', { className: 'wfx-tabs', role: 'tablist' });
            const content = el('div', { className: 'wfx-tab-content' });
            const dialog = this.dialogShell('Recursos extras', [tabBar, content], null, 'wfx-dialog-tall wfx-settings');
            dialog.tab = tab;
            dialog.content = content;
            dialog.tabBar = tabBar;
            tabs.forEach(([id, label]) => tabBar.appendChild(el('button', {
                className: 'wfx-tab',
                type: 'button',
                role: 'tab',
                dataset: { tab: id },
                onclick: () => {
                    dialog.tab = id;
                    this.renderSettingsTab();
                }
            }, el('span', { text: label }))));
            this.renderSettingsTab();
        }

        renderSettingsTab() {
            const dialog = this.dialog;
            if (!dialog || !dialog.content) return;
            dialog.tabBar.querySelectorAll('.wfx-tab').forEach(t => t.classList.toggle('wfx-tab-active', t.dataset.tab === dialog.tab));
            const render = {
                buttons: () => this.renderOptions('buttons', 'Botões extras', 'Botões novos com funções a mais.', BUTTON_OPTIONS),
                privacy: () => this.renderOptions('privacy', 'Modo privado', 'Contra quem olha a sua tela e contra os avisos de leitura, digitação e online.', PRIVACY_OPTIONS, true),
                replies: () => this.renderReplies(),
                tasks: () => this.renderTasks(),
                ai: () => this.renderAi(),
                deleted: () => this.renderDeleted()
            }[dialog.tab];
            dialog.content.replaceChildren(...render());
        }

        toggleRow(label, checked, onChange, disabled = false, mark = false) {
            const input = el('input', { type: 'checkbox', checked, disabled, onchange: (e) => onChange(e.target.checked) });
            return el('label', { className: 'wfx-check-row' + (disabled ? ' wfx-check-disabled' : '') }, [
                input,
                el('span', { text: label }),
                mark ? el('span', { className: 'wfx-net-mark', title: 'Muda o que o WhatsApp Web envia ao servidor', text: '⚠' }) : null
            ]);
        }

        renderOptions(group, title, subtitle, options, isPrivacy = false) {
            // Sempre lê this.settings na hora do clique: o objeto é trocado quando o storage avisa da mudança.
            const values = this.settings[group];
            const master = el('label', { className: 'wfx-master' }, [
                el('div', {}, [el('div', { className: 'wfx-master-title', text: title }), el('div', { className: 'wfx-note', text: subtitle })]),
                el('span', { className: 'wfx-switch' }, [
                    el('input', {
                        type: 'checkbox',
                        checked: values.enabled,
                        'aria-label': title,
                        onchange: (e) => {
                            this.settings[group].enabled = e.target.checked;
                            this.saveSettings();
                            this.renderSettingsTab();
                        }
                    }),
                    el('span', { className: 'wfx-switch-track' })
                ])
            ]);
            const rows = options.map(([key, label, net]) => this.toggleRow(label, values[key], (checked) => {
                this.settings[group][key] = checked;
                this.saveSettings();
            }, !values.enabled, net));
            const out = [master, el('div', { className: 'wfx-check-list' }, rows)];
            if (isPrivacy) {
                out.push(el('div', { className: 'wfx-note wfx-note-box' }, [
                    el('strong', { text: 'Sobre as opções com ⚠: ' }),
                    'elas mudam o que o WhatsApp Web envia ao servidor (o aviso de "lido" vira "lido só para você", e "digitando", "gravando" e "online" deixam de ser enviados). O WhatsApp não permite clientes modificados, então existe risco de restrição da conta. Os desfoques somem ao passar o mouse.'
                ]));
            }
            return out;
        }

        renderReplies() {
            const list = el('div', { className: 'wfx-item-list' });
            const draw = () => {
                list.replaceChildren(...(this.settings.quickReplies.length ? this.settings.quickReplies.map(reply => el('div', { className: 'wfx-item' }, [
                    el('div', { className: 'wfx-item-text', text: reply.text }),
                    el('button', {
                        className: 'wfx-icon-btn',
                        type: 'button',
                        title: 'Excluir resposta',
                        'aria-label': 'Excluir resposta',
                        onclick: () => {
                            this.settings.quickReplies = this.settings.quickReplies.filter(r => r.id !== reply.id);
                            this.saveSettings();
                            draw();
                        }
                    }, svgIcon('trash', 18))
                ])) : [el('div', { className: 'wfx-note', text: 'Nenhuma resposta rápida ainda.' })]));
            };
            const text = el('textarea', { className: 'wfx-textarea', rows: '3', placeholder: 'Ex.: Olá! Recebi sua mensagem e já te respondo.', 'aria-label': 'Nova resposta rápida' });
            const add = el('button', {
                className: 'wfx-btn wfx-btn-primary',
                type: 'button',
                text: 'Adicionar',
                onclick: () => {
                    const value = text.value.trim();
                    if (!value) return;
                    this.settings.quickReplies = this.settings.quickReplies.concat([{ id: uid(), text: value.slice(0, 2000) }]);
                    text.value = '';
                    this.saveSettings();
                    draw();
                }
            });
            draw();
            return [
                el('div', { className: 'wfx-note', text: 'Aparecem no botão ⚡ do topo da conversa. O texto entra na caixa de mensagem para você revisar antes de enviar.' }),
                text,
                el('div', { className: 'wfx-row-actions' }, add),
                list
            ];
        }

        renderTasks() {
            const save = async () => {
                try {
                    await chrome.storage.local.set({ [TASKS_KEY]: this.tasks });
                } catch (error) {
                    this.toast('Não foi possível salvar: ' + error.message);
                }
                this.renderSettingsTab();
            };
            if (!this.tasks.length) {
                return [el('div', { className: 'wfx-note', text: 'Nenhuma tarefa. Crie uma pelo botão de tarefa no topo de uma conversa.' })];
            }
            const sorted = this.tasks.slice().sort((a, b) => (a.done - b.done) || ((a.due || Infinity) - (b.due || Infinity)));
            return [el('div', { className: 'wfx-item-list' }, sorted.map(task => el('div', { className: 'wfx-item' + (task.done ? ' wfx-item-done' : '') }, [
                el('input', {
                    type: 'checkbox',
                    checked: task.done,
                    title: 'Concluída',
                    onchange: (e) => {
                        const done = e.target.checked;
                        this.tasks = this.tasks.map(t => (t.id === task.id ? Object.assign({}, t, { done }) : t));
                        save();
                    }
                }),
                el('div', { className: 'wfx-item-text' }, [
                    el('div', { text: task.text }),
                    el('div', { className: 'wfx-note', text: task.chatName + (task.due ? ' · ' + formatDateTime(task.due) : '') })
                ]),
                el('button', {
                    className: 'wfx-icon-btn',
                    type: 'button',
                    title: 'Excluir tarefa',
                    'aria-label': 'Excluir tarefa',
                    onclick: () => {
                        this.tasks = this.tasks.filter(t => t.id !== task.id);
                        save();
                    }
                }, svgIcon('trash', 18))
            ])))];
        }

        renderAi() {
            const ai = this.settings.ai;
            const select = (options, value, onChange) => {
                const node = el('select', { className: 'wfx-select', onchange: (e) => onChange(e.target.value) }, options.map(([v, label]) => {
                    const option = el('option', { value: v, text: label });
                    if (v === value) option.selected = true;
                    return option;
                }));
                return node;
            };
            const keyInput = (field, placeholder) => {
                const node = this.input({ type: 'password', placeholder, 'aria-label': placeholder, value: ai[field] || '' });
                node.addEventListener('change', () => {
                    this.settings.ai[field] = node.value.trim();
                    this.saveSettings();
                    this.toast('Chave salva');
                });
                return node;
            };
            return [
                el('label', { className: 'wfx-label', text: 'Traduzir para' }),
                select(LANGUAGES, ai.targetLang, (v) => {
                    this.settings.ai.targetLang = v;
                    this.saveSettings();
                }),
                el('div', { className: 'wfx-note', text: 'A tradução usa o tradutor do próprio Chrome: roda no computador, sem enviar a mensagem para fora. Na primeira vez de cada idioma o Chrome baixa o pacote. Se o Chrome não tiver o idioma, usa a chave abaixo.' }),
                el('label', { className: 'wfx-label', text: 'Transcrição de áudio' }),
                select([['auto', 'Automático (Gemini, depois OpenAI)'], ['gemini', 'Gemini'], ['openai', 'OpenAI']], ai.provider, (v) => {
                    this.settings.ai.provider = v;
                    this.saveSettings();
                }),
                el('label', { className: 'wfx-label', text: 'Chave da API Gemini (Google AI Studio)' }),
                keyInput('geminiKey', 'Chave Gemini'),
                el('label', { className: 'wfx-label', text: 'Chave da API OpenAI' }),
                keyInput('openaiKey', 'Chave OpenAI'),
                el('div', { className: 'wfx-note wfx-note-box', text: 'Para transcrever, o áudio é enviado ao serviço escolhido (Google ou OpenAI) com a sua chave, e a cobrança é na sua conta. As chaves ficam salvas só neste navegador.' })
            ];
        }

        renderDeleted() {
            const items = this.deleted;
            const out = [];
            if (!this.priv('restoreDeleted')) {
                out.push(el('div', { className: 'wfx-note wfx-note-box', text: 'Ligue "Recuperar mensagens apagadas" em Privacidade. Só dá para recuperar o que chegou com o WhatsApp Web aberto.' }));
            }
            if (!items.length) {
                out.push(el('div', { className: 'wfx-note', text: 'Nenhuma mensagem apagada recuperada até agora.' }));
                return out;
            }
            out.push(el('div', { className: 'wfx-row-actions' }, el('button', {
                className: 'wfx-btn wfx-btn-danger',
                type: 'button',
                onclick: async () => {
                    this.deleted = [];
                    [...this.extras.keys()].forEach(hex => {
                        const rest = this.extras.get(hex).filter(i => i.kind !== 'deleted');
                        if (rest.length) this.extras.set(hex, rest);
                        else this.extras.delete(hex);
                    });
                    try {
                        await chrome.storage.local.set({ [DELETED_KEY]: [] });
                    } catch (error) {
                        // ignora
                    }
                    document.querySelectorAll('.wfx-msg-extra').forEach(n => { n.dataset.sig = ''; });
                    this.renderExtras();
                    this.refreshBar();
                    this.renderSettingsTab();
                }
            }, [svgIcon('trash', 18), el('span', { text: 'Limpar lista' })])));
            out.push(el('div', { className: 'wfx-item-list' }, items.map(item => el('div', { className: 'wfx-item' }, [
                el('div', { className: 'wfx-item-text' }, [
                    el('div', { text: [item.label, item.text].filter(Boolean).join(' ') || '(sem texto)' }),
                    el('div', { className: 'wfx-note', text: [item.chatName, item.author, item.revokedAt ? 'apagada ' + formatDateTime(item.revokedAt) : ''].filter(Boolean).join(' · ') })
                ])
            ]))));
            return out;
        }
    }

    function boot() {
        const app = new WATools();
        window.__wfxTools = app;
        app.start().catch(error => console.error('[Recursos extras] Falha ao iniciar:', error));
    }

    if (document.body) boot();
    else document.addEventListener('DOMContentLoaded', boot, { once: true });
})();
