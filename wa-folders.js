// WhatsApp Web.js Manager - Pastas de grupos dentro do WhatsApp Web
//
// Mostra uma barra de pastas logo acima da lista de conversas. Ao escolher uma pasta, a lista
// do WhatsApp dá lugar aos grupos daquela pasta; clicar num grupo abre a conversa. Com um grupo
// aberto, o botão de pasta no topo da conversa coloca ou tira o grupo das pastas.
//
// Roda como content script (mundo isolado). Os dados do WhatsApp (grupos, não lidas, conversa
// aberta) vêm do inject.js pelo window.postMessage; as pastas ficam em chrome.storage.local,
// as mesmas do painel lateral.

(function () {
    'use strict';

    const Core = window.WAFoldersCore;
    if (!Core) {
        return;
    }
    // Injetado de novo (extensão atualizada): a instância antiga sai e esta assume.
    if (window.__wfxApp && typeof window.__wfxApp.destroy === 'function') {
        window.__wfxApp.destroy();
    }
    const INSTANCE = 'wfx' + Math.random().toString(36).slice(2, 8);

    const { DEFAULT_EMOJI, EMOJI_SET, MAX_NAME, normalize, firstGrapheme, el, FolderStore } = Core;

    // ---------- Ícones (Material Icons, Apache 2.0) ----------

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const ICON_PATHS = {
        folder: 'M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z',
        folderAdd: 'M20 6h-8l-2-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-1 8h-3v3h-2v-3h-3v-2h3V9h2v3h3v2z',
        plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
        edit: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
        close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
        back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
        trash: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
        group: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z'
    };

    function svgIcon(name, size = 20) {
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('width', String(size));
        svg.setAttribute('height', String(size));
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('class', 'wfx-icon');
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', ICON_PATHS[name]);
        path.setAttribute('fill', 'currentColor');
        svg.appendChild(path);
        return svg;
    }

    // ---------- Utilitários ----------

    function formatCount(n) {
        return n > 999 ? '999+' : String(n);
    }

    function formatTime(t) {
        if (!t) return '';
        const date = new Date(t * 1000);
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const time = date.getTime();
        if (time >= startOfToday) {
            return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        }
        if (time >= startOfToday - 86400000) return 'Ontem';
        if (time >= startOfToday - 6 * 86400000) return date.toLocaleDateString('pt-BR', { weekday: 'long' });
        return date.toLocaleDateString('pt-BR');
    }

    function isContextGone(error) {
        return Boolean(error && /Extension context invalidated/i.test(String(error.message || error)));
    }

    // Evita que o WhatsApp trate o que é digitado nas nossas janelas como atalho
    // ou mande o texto para a caixa de mensagem.
    // Também segura cliques, para o React do WhatsApp não reagir a cliques nos nossos botões
    // (por exemplo, abrir os dados do grupo ao clicar no botão de pasta do topo da conversa).
    function isolateEvents(node) {
        ['keydown', 'keyup', 'keypress', 'paste', 'copy', 'cut', 'beforeinput', 'input',
            'compositionstart', 'compositionend', 'drop', 'dragover',
            'click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'contextmenu'].forEach(type => {
            node.addEventListener(type, (event) => event.stopPropagation());
        });
    }

    // ---------- Ponte com o inject.js ----------

    let requestCounter = 0;
    const pending = new Map();

    function pageRequest(type, data = {}, timeout = 10000) {
        return new Promise((resolve, reject) => {
            const requestId = 'local_' + INSTANCE + '_' + (++requestCounter);
            const timer = setTimeout(() => {
                pending.delete(requestId);
                reject(new Error('O WhatsApp Web não respondeu'));
            }, timeout);
            pending.set(requestId, (response) => {
                clearTimeout(timer);
                pending.delete(requestId);
                resolve(response || {});
            });
            window.postMessage({
                type: 'FROM_EXTENSION',
                payload: Object.assign({}, data, { type, requestId })
            }, '*');
        });
    }

    // ---------- Interface ----------

    class WAFolders {
        constructor() {
            this.store = new FolderStore();
            this.groups = new Map();
            this.groupsLoaded = false;
            this.activeFolderId = null;
            this.activeChat = null;
            this.paneSeen = false;
            this.floating = false;
            this.floatingOpen = false;
            this.theme = 'light';
            this.editing = null;
            this.picking = null;
            this.popover = null;
            this.destroyed = false;
            this.startedAt = Date.now();
        }

        async start() {
            document.querySelectorAll('.wfx-root, .wfx-layer, .wfx-header-btn, .wfx-fab').forEach(node => node.remove());
            document.documentElement.classList.remove('wfx-folder-open');

            this.store.subscribe(() => this.scheduleRender());
            try {
                await this.store.load();
            } catch (error) {
                if (isContextGone(error)) return this.destroy();
                console.warn('[Pastas] Não foi possível ler as pastas:', error);
            }

            this.buildRoot();
            this.buildLayer();
            this.buildHeaderButton();
            this.listenToPage();
            this.observe();
            this.ensureMounted();
            this.render();
            this.loadGroups({ retry: true });
            this.refreshActiveChat();
        }

        destroy() {
            this.destroyed = true;
            if (this.observer) this.observer.disconnect();
            if (this.resizeObserver) this.resizeObserver.disconnect();
            [this.root, this.layer, this.headerBtn, this.fab].forEach(node => node && node.remove());
            document.documentElement.classList.remove('wfx-folder-open');
        }

        async persist(action) {
            try {
                return await action();
            } catch (error) {
                if (isContextGone(error)) {
                    this.destroy();
                    return null;
                }
                console.error('[Pastas] Erro ao salvar:', error);
                this.toast('Não foi possível salvar: ' + error.message);
                return null;
            }
        }

        // ---------- Dados do WhatsApp ----------

        listenToPage() {
            window.addEventListener('message', (event) => {
                if (event.source !== window || !event.data || event.data.type !== 'FROM_INJECT_SCRIPT') return;
                const payload = event.data.payload || {};
                if (payload.requestId && pending.has(payload.requestId)) {
                    pending.get(payload.requestId)(payload.data);
                    return;
                }
                if (this.destroyed) return;
                const data = payload.data || {};
                if (payload.type === 'groups_updated' && Array.isArray(data.groups)) {
                    this.mergeGroups(data.groups);
                } else if (payload.type === 'active_chat') {
                    this.setActiveChat(data.chat || null);
                } else if (payload.type === 'integration_ready') {
                    this.loadGroups({ retry: true });
                    this.refreshActiveChat();
                }
            });
        }

        async loadGroups({ retry = false, attempt = 0 } = {}) {
            if (this.destroyed) return;
            try {
                const response = await pageRequest('get_groups');
                if (!response || !Array.isArray(response.groups)) {
                    throw new Error((response && response.error) || 'sem resposta');
                }
                this.groups = new Map(response.groups.map(g => [g.id, g]));
                this.groupsLoaded = response.groups.length > 0 || attempt >= 10;
                this.persist(() => this.store.updateCache(response.groups));
                this.scheduleRender();
                // Logo depois do login o WhatsApp ainda está sincronizando: tenta de novo.
                if (retry && response.groups.length === 0 && attempt < 40) {
                    setTimeout(() => this.loadGroups({ retry, attempt: attempt + 1 }), 3000);
                }
            } catch (error) {
                if (retry && attempt < 40) {
                    setTimeout(() => this.loadGroups({ retry, attempt: attempt + 1 }), 3000);
                }
            }
        }

        mergeGroups(list) {
            list.forEach(update => {
                if (!update || !update.id) return;
                const current = this.groups.get(update.id);
                this.groups.set(update.id, current ? Object.assign(current, update) : update);
            });
            if (list.length) this.groupsLoaded = true;
            this.scheduleRender();
        }

        async refreshActiveChat() {
            try {
                const response = await pageRequest('get_active_chat');
                if (response && response.success) this.setActiveChat(response.chat || null);
            } catch (error) {
                // O WhatsApp ainda não carregou; o evento active_chat chega depois.
            }
        }

        setActiveChat(chat) {
            this.activeChat = chat && chat.id ? chat : null;
            if (this.activeChat && this.activeChat.isGroup) {
                const known = this.groups.get(this.activeChat.id);
                this.groups.set(this.activeChat.id, Object.assign(known || {}, this.activeChat));
            }
            if (this.popover && this.popover.kind === 'chat') this.closePopover();
            this.scheduleRender();
            this.scheduleMount();
        }

        getGroup(id) {
            const live = this.groups.get(id);
            if (live) return live;
            const cached = this.store.state.groupCache[id];
            return {
                id,
                name: (cached && cached.name) || 'Grupo indisponível',
                unreadCount: 0,
                timestamp: 0,
                missing: this.groupsLoaded
            };
        }

        folderUnread(folder) {
            return folder.groupIds.reduce((sum, id) => {
                const group = this.groups.get(id);
                return sum + (group && group.unreadCount > 0 ? group.unreadCount : 0);
            }, 0);
        }

        // Grupo aberto agora. Se o evento do inject.js não chegou, tenta pelo título do topo da conversa.
        currentGroup() {
            if (this.activeChat) {
                return this.activeChat.isGroup ? this.getGroup(this.activeChat.id) : null;
            }
            const header = document.querySelector('#main header');
            if (!header || !this.groups.size) return null;
            // O WhatsApp tirou o atributo title do nome no topo; vale o primeiro span[dir=auto].
            const titleNode = header.querySelector('span[title]') || header.querySelector('span[dir="auto"]');
            const title = titleNode ? (titleNode.getAttribute('title') || titleNode.textContent).trim() : '';
            if (!title) return null;
            const matches = [...this.groups.values()].filter(g => g.name === title);
            return matches.length === 1 ? matches[0] : null;
        }

        async openGroup(id) {
            const group = this.getGroup(id);
            try {
                const response = await pageRequest('open_chat', { chatId: id });
                if (!response || response.success === false) {
                    throw new Error((response && response.error) || 'sem resposta');
                }
                if (this.floating) {
                    this.floatingOpen = false;
                    this.updateFloating();
                }
            } catch (error) {
                this.toast(`Não consegui abrir "${group.name}": ${error.message}`);
            }
        }

        // ---------- Montagem na página do WhatsApp ----------

        observe() {
            this.observer = new MutationObserver(() => this.scheduleMount());
            this.observer.observe(document.body, { childList: true, subtree: true });
            window.addEventListener('resize', () => this.fitHeight());
        }

        scheduleMount() {
            if (this.mountTimer || this.destroyed) return;
            this.mountTimer = setTimeout(() => {
                this.mountTimer = null;
                this.ensureMounted();
            }, 150);
        }

        ensureMounted() {
            if (this.destroyed || !document.body) return;
            // Depois que a extensão é recarregada, este script fica órfão: sai de cena
            // para não disputar a página com a versão nova.
            if (!chrome.runtime || !chrome.runtime.id) {
                this.destroy();
                return;
            }

            if (!this.layer.isConnected) document.body.appendChild(this.layer);

            const pane = document.getElementById('pane-side');
            if (pane && pane.parentElement) {
                this.paneSeen = true;
                this.setFloating(false);
                if (this.root.parentElement !== pane.parentElement || this.root.nextElementSibling !== pane) {
                    pane.parentElement.insertBefore(this.root, pane);
                    this.watchSize(document.getElementById('side') || pane.parentElement);
                }
                this.pane = pane;
            } else if (!this.paneSeen && this.groupsLoaded && Date.now() - this.startedAt > 15000) {
                // A lista de conversas não foi encontrada (o WhatsApp mudou a página): usa o painel flutuante.
                this.setFloating(true);
            } else if (this.root.isConnected && !this.floating) {
                // Outra tela do WhatsApp (Status, Canais, Comunidades): sai junto com a lista.
                this.root.remove();
            }

            this.mountHeaderButton();
            this.applyTheme();
            this.updateOpenState();
        }

        watchSize(parent) {
            if (this.resizeObserver) this.resizeObserver.disconnect();
            if (typeof ResizeObserver === 'undefined') return;
            this.resizeObserver = new ResizeObserver(() => this.fitHeight());
            this.resizeObserver.observe(parent);
        }

        setFloating(on) {
            if (this.floating === on) return;
            this.floating = on;
            if (on) {
                if (!this.fab) this.buildFab();
                document.body.appendChild(this.fab);
                document.body.appendChild(this.root);
                this.root.classList.add('wfx-floating');
            } else {
                this.root.classList.remove('wfx-floating');
                if (this.fab) this.fab.remove();
            }
            this.updateFloating();
        }

        updateFloating() {
            if (!this.floating) {
                this.root.hidden = false;
                return;
            }
            this.root.hidden = !this.floatingOpen;
            if (this.fab) this.fab.classList.toggle('wfx-fab-open', this.floatingOpen);
        }

        // Esconde a lista do WhatsApp enquanto uma pasta está aberta, e ajusta a altura da nossa.
        updateOpenState() {
            const open = Boolean(this.activeFolderId) && !this.floating && this.root.isConnected;
            document.documentElement.classList.toggle('wfx-folder-open', open);
            this.root.classList.toggle('wfx-expanded', Boolean(this.activeFolderId));
            this.fitHeight();
        }

        fitHeight() {
            if (!this.root) return;
            if (!this.activeFolderId || this.floating || !this.root.isConnected) {
                this.root.style.height = '';
                return;
            }
            // #side ocupa a coluna inteira; o pai direto da lista pode ter altura automática.
            const parent = this.root.parentElement;
            const column = document.getElementById('side');
            const container = column && column.contains(this.root) ? column : parent;
            const top = this.root.getBoundingClientRect().top;
            let bottom = Math.min(container.getBoundingClientRect().bottom, window.innerHeight);
            let sibling = this.root.nextElementSibling;
            while (sibling) {
                if (sibling !== this.pane) bottom -= sibling.getBoundingClientRect().height;
                sibling = sibling.nextElementSibling;
            }
            this.root.style.height = Math.max(220, Math.floor(bottom - top)) + 'px';
        }

        applyTheme() {
            const theme = this.detectTheme();
            if (theme === this.theme) return;
            this.theme = theme;
            [this.root, this.layer, this.headerBtn, this.fab].forEach(node => {
                if (node) node.dataset.wfxTheme = theme;
            });
        }

        detectTheme() {
            let node = document.getElementById('pane-side') || document.getElementById('side') || document.getElementById('app');
            while (node && node !== document.documentElement) {
                const match = getComputedStyle(node).backgroundColor.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
                if (match && (match[4] === undefined || Number(match[4]) > 0.5)) {
                    const luminance = (0.299 * match[1] + 0.587 * match[2] + 0.114 * match[3]) / 255;
                    return luminance < 0.45 ? 'dark' : 'light';
                }
                node = node.parentElement;
            }
            const cls = document.body.classList;
            return cls.contains('dark') || document.documentElement.classList.contains('dark') ? 'dark' : 'light';
        }

        mountHeaderButton() {
            const header = document.querySelector('#main header');
            const group = header ? this.currentGroup() : null;
            if (!header || !group) {
                if (this.headerBtn.isConnected) this.headerBtn.remove();
                return;
            }
            if (this.headerBtn.parentElement !== header) {
                const anchor = header.lastElementChild;
                if (anchor && anchor !== this.headerBtn) header.insertBefore(this.headerBtn, anchor);
                else header.appendChild(this.headerBtn);
            }
            const count = this.store.foldersOfGroup(group.id).length;
            this.headerBtn.classList.toggle('wfx-header-btn-on', count > 0);
            this.headerBtn.title = count > 0
                ? `Este grupo está em ${count} pasta(s). Clique para mudar.`
                : 'Colocar este grupo numa pasta';
        }

        // ---------- Construção dos elementos ----------

        buildRoot() {
            this.barEl = el('div', { className: 'wfx-bar', role: 'toolbar', 'aria-label': 'Pastas de grupos' });
            this.barEl.addEventListener('wheel', (e) => {
                if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && this.barEl.scrollWidth > this.barEl.clientWidth) {
                    this.barEl.scrollLeft += e.deltaY;
                    e.preventDefault();
                }
            }, { passive: false });

            this.panelHead = el('div', { className: 'wfx-panel-head' });
            this.listEl = el('div', { className: 'wfx-list', role: 'list' });
            this.panelEl = el('div', { className: 'wfx-panel' }, [this.panelHead, this.listEl]);

            this.root = el('div', { className: 'wfx-root', dataset: { wfxTheme: this.theme, wfxInstance: INSTANCE } }, [this.barEl, this.panelEl]);
            isolateEvents(this.root);
        }

        buildFab() {
            this.fab = el('button', {
                className: 'wfx-fab',
                type: 'button',
                title: 'Pastas de grupos',
                'aria-label': 'Pastas de grupos',
                dataset: { wfxTheme: this.theme },
                onclick: () => {
                    this.floatingOpen = !this.floatingOpen;
                    this.updateFloating();
                }
            }, svgIcon('folder', 26));
        }

        buildHeaderButton() {
            this.headerBtn = el('button', {
                className: 'wfx-header-btn',
                type: 'button',
                'aria-label': 'Pastas deste grupo',
                dataset: { wfxTheme: this.theme },
                onclick: (e) => {
                    e.stopPropagation();
                    if (this.popover && this.popover.kind === 'chat') this.closePopover();
                    else this.openChatPopover();
                }
            }, svgIcon('folderAdd', 24));
            isolateEvents(this.headerBtn);
        }

        buildLayer() {
            this.layer = el('div', { className: 'wfx-layer', dataset: { wfxTheme: this.theme } });
            isolateEvents(this.layer);
            this.layer.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                if (this.popover) this.closePopover();
                else if (this.picking) this.closePicker();
                else if (this.editing) this.closeEditor();
            });
            document.addEventListener('mousedown', (e) => {
                if (!this.popover) return;
                const path = e.composedPath();
                if (path.includes(this.popover.node) || path.includes(this.popover.anchor)) return;
                this.closePopover();
            }, true);
        }

        // ---------- Render ----------

        scheduleRender() {
            if (this.renderTimer || this.destroyed) return;
            this.renderTimer = setTimeout(() => {
                this.renderTimer = null;
                this.render();
            }, 60);
        }

        render() {
            if (this.destroyed || !this.root) return;
            if (this.activeFolderId && !this.store.getFolder(this.activeFolderId)) {
                this.activeFolderId = null;
            }
            this.renderBar();
            this.renderPanel();
            this.updateOpenState();
            this.mountHeaderButton();
            if (this.popover && this.popover.kind === 'chat') this.renderChatPopover();
        }

        renderBar() {
            const folders = this.store.folders;
            const bar = this.barEl;
            // Botões de Recursos extras (wa-tools.js), quando estão ativos
            let extras = [];
            try {
                extras = typeof window.WAFoldersBarExtras === 'function' ? window.WAFoldersBarExtras() || [] : [];
            } catch (error) {
                extras = [];
            }
            bar.replaceChildren(...extras, el('span', { className: 'wfx-bar-label', title: 'Pastas de grupos' }, svgIcon('folder', 18)));

            if (folders.length === 0) {
                bar.appendChild(el('button', {
                    className: 'wfx-chip wfx-chip-create',
                    type: 'button',
                    onclick: () => this.openEditor(null)
                }, [svgIcon('plus', 16), el('span', { className: 'wfx-chip-name', text: 'Criar pasta de grupos' })]));
                return;
            }

            folders.forEach(folder => {
                const active = folder.id === this.activeFolderId;
                const unread = this.folderUnread(folder);
                const chip = el('button', {
                    className: 'wfx-chip' + (active ? ' wfx-chip-active' : ''),
                    type: 'button',
                    'aria-pressed': String(active),
                    title: `${folder.name}: ${folder.groupIds.length} grupo(s)` + (unread ? `, ${unread} não lida(s)` : '') + '\nClique com o botão direito para editar',
                    dataset: { folderId: folder.id },
                    onclick: () => this.toggleFolder(folder.id),
                    oncontextmenu: (e) => {
                        e.preventDefault();
                        this.openFolderMenu(folder.id, chip);
                    }
                }, [
                    el('span', { className: 'wfx-chip-emoji', text: folder.emoji }),
                    el('span', { className: 'wfx-chip-name', text: folder.name }),
                    unread > 0 ? el('span', { className: 'wfx-badge', text: formatCount(unread) }) : null
                ]);
                bar.appendChild(chip);
            });

            bar.appendChild(el('button', {
                className: 'wfx-chip wfx-chip-add',
                type: 'button',
                title: 'Nova pasta',
                'aria-label': 'Nova pasta',
                onclick: () => this.openEditor(null)
            }, svgIcon('plus', 18)));
        }

        toggleFolder(id) {
            this.activeFolderId = this.activeFolderId === id ? null : id;
            this.listEl.scrollTop = 0;
            this.render();
            if (this.activeFolderId) {
                const chip = this.barEl.querySelector(`[data-folder-id="${CSS.escape(id)}"]`);
                if (chip) chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }
        }

        renderPanel() {
            const folder = this.activeFolderId ? this.store.getFolder(this.activeFolderId) : null;
            this.panelEl.hidden = !folder;
            if (!folder) {
                this.panelHead.replaceChildren();
                this.listEl.replaceChildren();
                return;
            }

            this.panelHead.replaceChildren(
                el('button', {
                    className: 'wfx-icon-btn',
                    type: 'button',
                    title: 'Voltar para todas as conversas',
                    'aria-label': 'Voltar para todas as conversas',
                    onclick: () => this.toggleFolder(folder.id)
                }, svgIcon('back')),
                el('span', { className: 'wfx-panel-emoji', text: folder.emoji }),
                el('div', { className: 'wfx-panel-title' }, [
                    el('span', { className: 'wfx-panel-name', text: folder.name }),
                    el('span', { className: 'wfx-panel-sub', text: folder.groupIds.length === 1 ? '1 grupo' : `${folder.groupIds.length} grupos` })
                ]),
                el('button', {
                    className: 'wfx-icon-btn',
                    type: 'button',
                    title: 'Adicionar ou remover grupos',
                    'aria-label': 'Adicionar ou remover grupos',
                    onclick: () => this.openPicker(folder.id)
                }, svgIcon('plus')),
                el('button', {
                    className: 'wfx-icon-btn',
                    type: 'button',
                    title: 'Editar nome e emoji',
                    'aria-label': 'Editar nome e emoji',
                    onclick: () => this.openEditor(folder.id)
                }, svgIcon('edit'))
            );

            if (folder.groupIds.length === 0) {
                this.listEl.replaceChildren(el('div', { className: 'wfx-empty' }, [
                    el('div', { className: 'wfx-empty-emoji', text: folder.emoji }),
                    el('p', { text: 'Nenhum grupo nesta pasta ainda.' }),
                    el('button', {
                        className: 'wfx-btn wfx-btn-primary',
                        type: 'button',
                        onclick: () => this.openPicker(folder.id)
                    }, [svgIcon('plus', 18), ' Adicionar grupos'])
                ]));
                return;
            }

            const activeId = this.activeChat ? this.activeChat.id : null;
            const rows = folder.groupIds
                .map(id => this.getGroup(id))
                .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
                .map(group => this.renderRow(folder, group, group.id === activeId));
            this.listEl.replaceChildren(...rows);
        }

        renderRow(folder, group, isActive) {
            const subtitle = group.missing ? 'Não encontrado no WhatsApp (você saiu do grupo?)' : (group.archived ? 'Arquivado' : '');
            return el('div', {
                className: 'wfx-row' + (isActive ? ' wfx-row-active' : '') + (group.missing ? ' wfx-row-missing' : ''),
                role: 'listitem',
                tabindex: '0',
                title: group.name,
                onclick: (e) => {
                    if (e.target.closest('.wfx-row-remove')) return;
                    this.openGroup(group.id);
                },
                onkeydown: (e) => {
                    if (e.key === 'Enter') this.openGroup(group.id);
                }
            }, [
                this.renderAvatar(group, 'wfx-avatar'),
                el('div', { className: 'wfx-row-main' }, [
                    el('div', { className: 'wfx-row-line' }, [
                        el('span', { className: 'wfx-row-name', text: group.name }),
                        el('span', { className: 'wfx-row-time' + (group.unreadCount > 0 ? ' wfx-row-time-unread' : ''), text: formatTime(group.timestamp) })
                    ]),
                    el('div', { className: 'wfx-row-line' }, [
                        el('span', { className: 'wfx-row-sub', text: subtitle }),
                        group.unreadCount > 0 ? el('span', { className: 'wfx-badge', text: formatCount(group.unreadCount) }) : null,
                        el('button', {
                            className: 'wfx-row-remove',
                            type: 'button',
                            title: 'Tirar desta pasta',
                            'aria-label': `Tirar ${group.name} desta pasta`,
                            onclick: () => this.persist(() => this.store.removeGroup(folder.id, group.id))
                        }, svgIcon('close', 16))
                    ])
                ])
            ]);
        }

        renderAvatar(group, className) {
            const avatar = el('span', { className }, svgIcon('group', 22));
            if (group.pic) {
                const img = el('img', { src: group.pic, alt: '', referrerpolicy: 'no-referrer', loading: 'lazy' });
                img.addEventListener('error', () => img.remove());
                avatar.appendChild(img);
            }
            return avatar;
        }

        // ---------- Menus (popover) ----------

        openPopover(kind, anchor, build, extra = {}) {
            this.closePopover();
            const node = el('div', { className: 'wfx-popover', role: 'menu' });
            this.popover = Object.assign({ kind, anchor, node, build }, extra);
            build(node);
            this.layer.appendChild(node);
            this.positionPopover();
        }

        positionPopover() {
            if (!this.popover) return;
            const { node, anchor } = this.popover;
            const rect = anchor.getBoundingClientRect();
            const width = node.offsetWidth;
            const height = node.offsetHeight;
            let left = Math.min(rect.left, window.innerWidth - width - 8);
            if (this.popover.alignRight) left = rect.right - width;
            left = Math.max(8, left);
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

        openFolderMenu(folderId, anchor) {
            const folder = this.store.getFolder(folderId);
            if (!folder) return;
            this.openPopover('folder', anchor, (node) => {
                const deleteItem = el('button', {
                    className: 'wfx-menu-item wfx-menu-danger',
                    type: 'button',
                    role: 'menuitem',
                    onclick: async () => {
                        if (deleteItem.dataset.confirm !== 'yes') {
                            deleteItem.dataset.confirm = 'yes';
                            deleteItem.lastChild.textContent = 'Clique de novo para excluir';
                            return;
                        }
                        this.closePopover();
                        if (this.activeFolderId === folder.id) this.activeFolderId = null;
                        await this.persist(() => this.store.deleteFolder(folder.id));
                        this.toast(`Pasta excluída: ${folder.emoji} ${folder.name}`);
                    }
                }, [svgIcon('trash', 18), el('span', { text: 'Excluir pasta' })]);

                node.append(
                    el('div', { className: 'wfx-menu-title', text: `${folder.emoji} ${folder.name}` }),
                    el('button', {
                        className: 'wfx-menu-item',
                        type: 'button',
                        role: 'menuitem',
                        onclick: () => {
                            this.closePopover();
                            this.openEditor(folder.id);
                        }
                    }, [svgIcon('edit', 18), el('span', { text: 'Editar nome e emoji' })]),
                    el('button', {
                        className: 'wfx-menu-item',
                        type: 'button',
                        role: 'menuitem',
                        onclick: () => {
                            this.closePopover();
                            this.openPicker(folder.id);
                        }
                    }, [svgIcon('plus', 18), el('span', { text: 'Adicionar ou remover grupos' })]),
                    deleteItem
                );
            });
        }

        openChatPopover() {
            const group = this.currentGroup();
            if (!group) return;
            this.openPopover('chat', this.headerBtn, (node) => this.fillChatPopover(node, group), { alignRight: true, groupId: group.id });
        }

        renderChatPopover() {
            if (!this.popover || this.popover.kind !== 'chat') return;
            const group = this.getGroup(this.popover.groupId);
            this.popover.node.replaceChildren();
            this.fillChatPopover(this.popover.node, group);
        }

        fillChatPopover(node, group) {
            node.appendChild(el('div', { className: 'wfx-menu-title' }, [
                el('span', { text: 'Pastas de ' }),
                el('strong', { text: group.name })
            ]));

            if (this.store.folders.length === 0) {
                node.appendChild(el('div', { className: 'wfx-menu-empty', text: 'Você ainda não tem pastas.' }));
            }

            this.store.folders.forEach(folder => {
                const inFolder = folder.groupIds.includes(group.id);
                node.appendChild(el('label', { className: 'wfx-menu-item wfx-menu-check' }, [
                    el('input', {
                        type: 'checkbox',
                        checked: inFolder,
                        onchange: (e) => {
                            const action = e.target.checked
                                ? () => this.store.addGroup(folder.id, group)
                                : () => this.store.removeGroup(folder.id, group.id);
                            this.persist(action);
                        }
                    }),
                    el('span', { className: 'wfx-menu-emoji', text: folder.emoji }),
                    el('span', { className: 'wfx-menu-label', text: folder.name })
                ]));
            });

            node.appendChild(el('button', {
                className: 'wfx-menu-item wfx-menu-accent',
                type: 'button',
                role: 'menuitem',
                onclick: () => {
                    this.closePopover();
                    this.openEditor(null, { withGroup: group });
                }
            }, [svgIcon('folderAdd', 18), el('span', { text: 'Nova pasta com este grupo' })]));
        }

        // ---------- Janela: criar / editar pasta ----------

        openEditor(folderId, { withGroup = null } = {}) {
            this.closePopover();
            const folder = folderId ? this.store.getFolder(folderId) : null;
            this.editing = {
                folderId: folder ? folder.id : null,
                emoji: folder ? folder.emoji : DEFAULT_EMOJI,
                name: folder ? folder.name : '',
                withGroup
            };

            const preview = el('span', { className: 'wfx-emoji-preview', text: this.editing.emoji });
            const nameInput = el('input', {
                type: 'text',
                className: 'wfx-input',
                maxlength: String(MAX_NAME),
                placeholder: 'Ex.: Clientes, Família, Trabalho',
                autocomplete: 'off',
                'aria-label': 'Nome da pasta'
            });
            nameInput.value = this.editing.name;
            const saveBtn = el('button', { className: 'wfx-btn wfx-btn-primary', type: 'button', text: 'Salvar' });

            const grid = el('div', { className: 'wfx-emoji-grid' });
            const refresh = () => {
                preview.textContent = this.editing.emoji;
                grid.querySelectorAll('.wfx-emoji-option').forEach(btn => {
                    btn.classList.toggle('wfx-emoji-selected', btn.textContent === this.editing.emoji);
                });
                saveBtn.disabled = !this.editing.name.trim();
            };
            EMOJI_SET.forEach(emoji => grid.appendChild(el('button', {
                className: 'wfx-emoji-option',
                type: 'button',
                text: emoji,
                'aria-label': 'Usar ' + emoji,
                onclick: () => {
                    this.editing.emoji = emoji;
                    refresh();
                }
            })));

            const customInput = el('input', {
                type: 'text',
                className: 'wfx-input wfx-input-emoji',
                placeholder: '😀',
                'aria-label': 'Outro emoji'
            });
            customInput.addEventListener('input', () => {
                const value = firstGrapheme(customInput.value);
                if (value) {
                    this.editing.emoji = value;
                    refresh();
                }
            });
            nameInput.addEventListener('input', () => {
                this.editing.name = nameInput.value;
                refresh();
            });
            nameInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') this.saveEditor();
            });
            saveBtn.addEventListener('click', () => this.saveEditor());

            let deleteBtn = null;
            if (folder) {
                deleteBtn = el('button', { className: 'wfx-btn wfx-btn-danger', type: 'button' }, [svgIcon('trash', 18), el('span', { text: 'Excluir' })]);
                deleteBtn.addEventListener('click', async () => {
                    if (deleteBtn.dataset.confirm !== 'yes') {
                        deleteBtn.dataset.confirm = 'yes';
                        deleteBtn.lastChild.textContent = 'Confirmar exclusão';
                        return;
                    }
                    this.closeEditor();
                    if (this.activeFolderId === folder.id) this.activeFolderId = null;
                    await this.persist(() => this.store.deleteFolder(folder.id));
                    this.toast(`Pasta excluída: ${folder.emoji} ${folder.name}`);
                });
            }

            const title = folder ? 'Editar pasta' : (withGroup ? 'Nova pasta com este grupo' : 'Nova pasta');
            const dialog = this.buildDialog(title, [
                el('label', { className: 'wfx-label', text: 'Nome' }),
                el('div', { className: 'wfx-name-row' }, [preview, nameInput]),
                el('div', { className: 'wfx-label', text: 'Emoji' }),
                grid,
                el('div', { className: 'wfx-emoji-custom' }, [
                    customInput,
                    el('span', { text: 'Outro emoji: cole aqui ou use Win + .' })
                ])
            ], [
                deleteBtn,
                el('span', { className: 'wfx-spacer' }),
                el('button', { className: 'wfx-btn', type: 'button', text: 'Cancelar', onclick: () => this.closeEditor() }),
                saveBtn
            ], () => this.closeEditor());

            this.editing.dialog = dialog;
            this.layer.appendChild(dialog);
            refresh();
            nameInput.focus();
        }

        closeEditor() {
            if (!this.editing) return;
            this.editing.dialog.remove();
            this.editing = null;
        }

        async saveEditor() {
            const editing = this.editing;
            if (!editing) return;
            const name = editing.name.trim();
            if (!name) return;
            this.closeEditor();

            if (editing.folderId) {
                await this.persist(() => this.store.updateFolder(editing.folderId, { name, emoji: editing.emoji }));
                return;
            }

            const groupIds = editing.withGroup ? [editing.withGroup.id] : [];
            const folder = await this.persist(() => this.store.createFolder(name, editing.emoji, groupIds));
            if (!folder) return;
            if (editing.withGroup) {
                await this.persist(() => this.store.updateCache([...this.groups.values()]));
                this.toast(`"${editing.withGroup.name}" está em ${folder.emoji} ${folder.name}`);
            } else {
                this.openPicker(folder.id);
            }
        }

        // ---------- Janela: escolher grupos ----------

        openPicker(folderId) {
            this.closePopover();
            const folder = this.store.getFolder(folderId);
            if (!folder) return;

            const search = el('input', {
                type: 'text',
                className: 'wfx-input',
                placeholder: 'Buscar grupo',
                autocomplete: 'off',
                'aria-label': 'Buscar grupo'
            });
            const unfiled = el('input', { type: 'checkbox' });
            const counter = el('span', { className: 'wfx-picker-count' });
            const list = el('div', { className: 'wfx-picker-list' });

            this.picking = { folderId, selected: new Set(folder.groupIds), filter: '', onlyUnfiled: false, list, counter };

            search.addEventListener('input', () => {
                this.picking.filter = search.value;
                this.renderPickerList();
            });
            unfiled.addEventListener('change', () => {
                this.picking.onlyUnfiled = unfiled.checked;
                this.renderPickerList();
            });

            const dialog = this.buildDialog(`${folder.emoji} ${folder.name}`, [
                search,
                el('div', { className: 'wfx-picker-options' }, [
                    el('label', {}, [unfiled, el('span', { text: 'Só grupos sem pasta' })]),
                    counter
                ]),
                list
            ], [
                el('span', { className: 'wfx-spacer' }),
                el('button', { className: 'wfx-btn', type: 'button', text: 'Cancelar', onclick: () => this.closePicker() }),
                el('button', { className: 'wfx-btn wfx-btn-primary', type: 'button', text: 'Salvar', onclick: () => this.savePicker() })
            ], () => this.closePicker(), 'wfx-dialog-tall');

            this.picking.dialog = dialog;
            this.layer.appendChild(dialog);
            this.renderPickerList();
            search.focus();

            // Recarrega a lista completa de grupos para incluir os mais novos.
            this.picking.loading = true;
            this.loadGroups().finally(() => {
                if (this.picking && this.picking.folderId === folderId) {
                    this.picking.loading = false;
                    this.renderPickerList();
                }
            });
        }

        renderPickerList() {
            if (!this.picking) return;
            const { folderId, selected, filter, onlyUnfiled, list, counter } = this.picking;

            const known = new Map(this.groups);
            selected.forEach(id => {
                if (!known.has(id)) known.set(id, this.getGroup(id));
            });

            const otherFolders = new Map();
            this.store.folders.forEach(f => {
                if (f.id === folderId) return;
                f.groupIds.forEach(id => {
                    if (!otherFolders.has(id)) otherFolders.set(id, []);
                    otherFolders.get(id).push(f.emoji);
                });
            });

            const term = normalize(filter);
            const items = [...known.values()]
                .filter(g => !term || normalize(g.name).includes(term))
                .filter(g => !onlyUnfiled || selected.has(g.id) || !otherFolders.has(g.id))
                .sort((a, b) => (selected.has(b.id) - selected.has(a.id)) || a.name.localeCompare(b.name, 'pt-BR'));

            counter.textContent = `${selected.size} selecionado(s)`;

            if (items.length === 0) {
                list.replaceChildren(el('div', {
                    className: 'wfx-picker-empty',
                    text: this.picking.loading && this.groups.size === 0
                        ? 'Carregando seus grupos...'
                        : (this.groups.size ? 'Nenhum grupo encontrado.' : 'Ainda não consegui ler seus grupos. Espere o WhatsApp terminar de carregar e abra de novo.')
                }));
                return;
            }

            list.replaceChildren(...items.map(group => {
                const tags = otherFolders.get(group.id);
                return el('label', { className: 'wfx-picker-row' + (group.missing ? ' wfx-row-missing' : '') }, [
                    el('input', {
                        type: 'checkbox',
                        checked: selected.has(group.id),
                        onchange: (e) => {
                            if (e.target.checked) selected.add(group.id);
                            else selected.delete(group.id);
                            counter.textContent = `${selected.size} selecionado(s)`;
                        }
                    }),
                    this.renderAvatar(group, 'wfx-avatar wfx-avatar-small'),
                    el('span', { className: 'wfx-row-name', text: group.name }),
                    tags ? el('span', { className: 'wfx-picker-tags', title: 'Já está em outra pasta', text: tags.join(' ') }) : null
                ]);
            }));
        }

        closePicker() {
            if (!this.picking) return;
            this.picking.dialog.remove();
            this.picking = null;
        }

        async savePicker() {
            const { folderId, selected } = this.picking;
            this.closePicker();
            await this.persist(() => this.store.setFolderGroups(folderId, [...selected], [...this.groups.values()]));
        }

        // ---------- Janela genérica e avisos ----------

        buildDialog(title, body, footer, onClose, extraClass = '') {
            const overlay = el('div', { className: 'wfx-overlay' });
            const box = el('div', { className: 'wfx-dialog ' + extraClass, role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, [
                el('div', { className: 'wfx-dialog-head' }, [
                    el('span', { className: 'wfx-dialog-title', text: title }),
                    el('button', { className: 'wfx-icon-btn', type: 'button', 'aria-label': 'Fechar', onclick: onClose }, svgIcon('close'))
                ]),
                el('div', { className: 'wfx-dialog-body' }, body),
                el('div', { className: 'wfx-dialog-foot' }, footer)
            ]);
            overlay.appendChild(box);
            overlay.addEventListener('mousedown', (e) => {
                if (e.target === overlay) onClose();
            });
            return overlay;
        }

        toast(message) {
            const node = el('div', { className: 'wfx-toast', role: 'status', text: message });
            this.layer.appendChild(node);
            setTimeout(() => node.classList.add('wfx-toast-hide'), 3500);
            setTimeout(() => node.remove(), 4000);
        }
    }

    function boot() {
        const app = new WAFolders();
        window.__wfxApp = app;
        app.start().catch(error => console.error('[Pastas] Falha ao iniciar:', error));
    }

    if (document.body) {
        boot();
    } else {
        document.addEventListener('DOMContentLoaded', boot, { once: true });
    }
})();
