// WhatsApp Web.js Manager - Pastas de grupos
// Organiza grupos do WhatsApp em pastas com nome e emoji editáveis.
// Os dados ficam em chrome.storage.local, só neste navegador.

(function () {
    'use strict';

    const STORAGE_KEY = 'groupFolders';
    const DEFAULT_EMOJI = '📁';

    const EMOJI_SET = [
        '📁', '📂', '🗂️', '📌', '⭐', '🔥', '💼', '🏢',
        '💰', '💸', '📈', '📊', '🛒', '🎯', '🚀', '💡',
        '👨‍👩‍👧', '❤️', '🏠', '👥', '🤝', '🎓', '📚', '✏️',
        '⚽', '🎮', '🎵', '🎉', '✈️', '🚗', '🍔', '☕',
        '🏋️', '🩺', '⛪', '🐶', '🌱', '🔔', '⚠️', '✅',
        '🟢', '🟡', '🔴', '🔵', '🟣', '⚫', '🛠️', '📣'
    ];

    function createId() {
        return 'f_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    // Pequeno helper para montar DOM sem innerHTML (nomes de grupo vêm de terceiros).
    function el(tag, props = {}, children = []) {
        const node = document.createElement(tag);
        Object.entries(props).forEach(([key, value]) => {
            if (value === undefined || value === null || value === false) return;
            if (key === 'className') node.className = value;
            else if (key === 'text') node.textContent = value;
            else if (key === 'dataset') Object.assign(node.dataset, value);
            else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
            else node.setAttribute(key, value === true ? '' : value);
        });
        (Array.isArray(children) ? children : [children]).forEach(child => {
            if (child === null || child === undefined || child === false) return;
            node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
        });
        return node;
    }

    function icon(name) {
        return el('i', { className: 'fas fa-' + name, 'aria-hidden': 'true' });
    }

    function normalize(text) {
        return (text || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    }

    function firstGrapheme(text) {
        const value = (text || '').trim();
        if (!value) return '';
        if (typeof Intl !== 'undefined' && Intl.Segmenter) {
            const segment = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value)[Symbol.iterator]().next();
            return segment.done ? '' : segment.value.segment;
        }
        return Array.from(value)[0];
    }

    class GroupFolders {
        constructor(options) {
            this.request = options.request;          // (data) => Promise<response>
            this.log = options.log || (() => {});    // (message, type) => void
            this.state = { folders: [], groupCache: {} };
            this.groups = [];                        // grupos vivos vindos do WhatsApp Web
            this.groupsLoaded = false;
            this.loadingGroups = false;
            this.dragFolderId = null;
            this.editing = null;                     // { folderId|null, emoji, name }
            this.picking = null;                     // { folderId, selected:Set, filter, onlyUnfiled }

            this.root = document.getElementById('folders');
            this.listEl = document.getElementById('foldersList');
            this.hintEl = document.getElementById('foldersHint');
            this.editModal = document.getElementById('folderEditModal');
            this.pickModal = document.getElementById('groupPickerModal');
        }

        async init() {
            await this.load();
            this.bindStaticEvents();
            this.render();

            chrome.storage.onChanged.addListener((changes, area) => {
                if (area === 'local' && changes[STORAGE_KEY] && changes[STORAGE_KEY].newValue) {
                    this.state = this.sanitize(changes[STORAGE_KEY].newValue);
                    this.render();
                }
            });
        }

        // ---------- Persistência ----------

        sanitize(raw) {
            const value = raw && typeof raw === 'object' ? raw : {};
            const folders = Array.isArray(value.folders) ? value.folders : [];
            return {
                folders: folders
                    .filter(f => f && typeof f === 'object')
                    .map(f => ({
                        id: typeof f.id === 'string' ? f.id : createId(),
                        name: (typeof f.name === 'string' && f.name.trim()) ? f.name.trim().slice(0, 60) : 'Sem nome',
                        emoji: (typeof f.emoji === 'string' && f.emoji.trim()) ? f.emoji.trim() : DEFAULT_EMOJI,
                        groupIds: Array.isArray(f.groupIds) ? [...new Set(f.groupIds.filter(id => typeof id === 'string'))] : [],
                        collapsed: Boolean(f.collapsed),
                        createdAt: f.createdAt || Date.now()
                    })),
                groupCache: value.groupCache && typeof value.groupCache === 'object' ? value.groupCache : {}
            };
        }

        async load() {
            try {
                const result = await chrome.storage.local.get([STORAGE_KEY]);
                this.state = this.sanitize(result[STORAGE_KEY]);
            } catch (error) {
                console.error('Erro ao carregar pastas:', error);
            }
        }

        async save() {
            try {
                await chrome.storage.local.set({ [STORAGE_KEY]: this.state });
            } catch (error) {
                console.error('Erro ao salvar pastas:', error);
                this.log('Não foi possível salvar as pastas: ' + error.message, 'error');
            }
        }

        exportData() {
            return JSON.parse(JSON.stringify(this.state));
        }

        async importData(data) {
            this.state = this.sanitize(data);
            await this.save();
            this.render();
        }

        async clear() {
            this.state = { folders: [], groupCache: {} };
            await this.save();
            this.render();
        }

        getFolder(id) {
            return this.state.folders.find(f => f.id === id);
        }

        // ---------- Grupos do WhatsApp Web ----------

        async loadGroups({ silent = false } = {}) {
            if (this.loadingGroups) return;
            this.loadingGroups = true;
            this.renderHint();

            try {
                const response = await this.request({ type: 'get_groups' });
                if (response && Array.isArray(response.groups)) {
                    this.groups = response.groups;
                    this.groupsLoaded = true;
                    this.lastError = null;
                    this.updateCache(response.groups);
                    if (!silent) this.log(`${response.groups.length} grupos carregados para as pastas`, 'success');
                } else {
                    throw new Error((response && response.error) || 'Sem resposta do WhatsApp Web');
                }
            } catch (error) {
                this.lastError = error.message;
                if (!silent) this.log('Não foi possível carregar os grupos: ' + error.message, 'error');
            } finally {
                this.loadingGroups = false;
                this.render();
            }
        }

        updateCache(groups) {
            let changed = false;
            groups.forEach(group => {
                const cached = this.state.groupCache[group.id];
                if (!cached || cached.name !== group.name) {
                    this.state.groupCache[group.id] = { name: group.name };
                    changed = true;
                }
            });
            // Só guarda no cache os grupos que estão em alguma pasta.
            const used = new Set(this.state.folders.flatMap(f => f.groupIds));
            Object.keys(this.state.groupCache).forEach(id => {
                if (!used.has(id)) {
                    delete this.state.groupCache[id];
                    changed = true;
                }
            });
            if (changed) this.save();
        }

        // Atualização ao vivo vinda do inject.js (não lidas, nome do grupo).
        handleGroupUpdate(update) {
            if (!update || !update.id) return;
            const group = this.groups.find(g => g.id === update.id);
            if (group) {
                Object.assign(group, update);
            } else if (this.groupsLoaded && update.isGroup !== false && update.name) {
                this.groups.push(update);
            }
            this.render();
        }

        getGroupInfo(id) {
            const live = this.groups.find(g => g.id === id);
            if (live) return live;
            const cached = this.state.groupCache[id];
            return { id, name: (cached && cached.name) || 'Grupo indisponível', unreadCount: 0, missing: this.groupsLoaded };
        }

        async openGroup(id) {
            const info = this.getGroupInfo(id);
            try {
                const response = await this.request({ type: 'open_chat', chatId: id });
                if (!response || response.success === false) {
                    throw new Error((response && response.error) || 'Sem resposta do WhatsApp Web');
                }
            } catch (error) {
                this.log(`Não foi possível abrir "${info.name}": ${error.message}`, 'error');
            }
        }

        // ---------- Ações nas pastas ----------

        async createFolder(name, emoji) {
            const folder = {
                id: createId(),
                name: name.trim().slice(0, 60),
                emoji: emoji || DEFAULT_EMOJI,
                groupIds: [],
                collapsed: false,
                createdAt: Date.now()
            };
            this.state.folders.push(folder);
            await this.save();
            this.render();
            this.log(`Pasta criada: ${folder.emoji} ${folder.name}`, 'success');
            return folder;
        }

        async updateFolder(id, changes) {
            const folder = this.getFolder(id);
            if (!folder) return;
            Object.assign(folder, changes);
            await this.save();
            this.render();
        }

        async deleteFolder(id) {
            const folder = this.getFolder(id);
            if (!folder) return;
            this.state.folders = this.state.folders.filter(f => f.id !== id);
            await this.save();
            this.render();
            this.log(`Pasta excluída: ${folder.emoji} ${folder.name}`);
        }

        async removeGroup(folderId, groupId) {
            const folder = this.getFolder(folderId);
            if (!folder) return;
            folder.groupIds = folder.groupIds.filter(id => id !== groupId);
            await this.save();
            this.render();
        }

        async setFolderGroups(folderId, groupIds) {
            const folder = this.getFolder(folderId);
            if (!folder) return;
            // Mantém a ordem dos que já estavam e acrescenta os novos no fim.
            const wanted = new Set(groupIds);
            const kept = folder.groupIds.filter(id => wanted.has(id));
            const added = groupIds.filter(id => !folder.groupIds.includes(id));
            folder.groupIds = [...kept, ...added];
            this.groups.filter(g => wanted.has(g.id)).forEach(g => {
                this.state.groupCache[g.id] = { name: g.name };
            });
            await this.save();
            this.render();
            this.log(`${folder.emoji} ${folder.name}: ${folder.groupIds.length} grupo(s)`, 'success');
        }

        async moveFolder(dragId, targetId, after) {
            if (dragId === targetId) return;
            const folders = this.state.folders;
            const from = folders.findIndex(f => f.id === dragId);
            if (from < 0) return;
            const [moved] = folders.splice(from, 1);
            let to = folders.findIndex(f => f.id === targetId);
            if (to < 0) to = folders.length;
            folders.splice(after ? to + 1 : to, 0, moved);
            await this.save();
            this.render();
        }

        // ---------- Render ----------

        bindStaticEvents() {
            document.getElementById('newFolderBtn').addEventListener('click', () => this.openEditor(null));
            document.getElementById('reloadGroupsBtn').addEventListener('click', () => this.loadGroups());

            // Modal de edição
            document.getElementById('folderEmojiInput').addEventListener('input', (e) => {
                const value = firstGrapheme(e.target.value);
                if (value) {
                    this.editing.emoji = value;
                    this.renderEditorPreview();
                }
            });
            document.getElementById('folderNameInput').addEventListener('input', (e) => {
                this.editing.name = e.target.value;
                this.renderEditorPreview();
            });
            document.getElementById('folderNameInput').addEventListener('keydown', (e) => {
                if (e.key === 'Enter') this.saveEditor();
            });
            document.getElementById('folderEditSave').addEventListener('click', () => this.saveEditor());
            document.getElementById('folderEditCancel').addEventListener('click', () => this.closeModal(this.editModal));
            document.getElementById('folderEditDelete').addEventListener('click', () => this.deleteFromEditor());

            // Modal de seleção de grupos
            document.getElementById('groupPickerSearch').addEventListener('input', (e) => {
                this.picking.filter = e.target.value;
                this.renderPickerList();
            });
            document.getElementById('groupPickerUnfiled').addEventListener('change', (e) => {
                this.picking.onlyUnfiled = e.target.checked;
                this.renderPickerList();
            });
            document.getElementById('groupPickerSave').addEventListener('click', () => this.savePicker());
            document.getElementById('groupPickerCancel').addEventListener('click', () => this.closeModal(this.pickModal));

            [this.editModal, this.pickModal].forEach(modal => {
                modal.addEventListener('click', (e) => {
                    if (e.target === modal) this.closeModal(modal);
                });
            });
            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                if (!this.pickModal.hidden) this.closeModal(this.pickModal);
                else if (!this.editModal.hidden) this.closeModal(this.editModal);
            });
        }

        renderHint() {
            if (!this.hintEl) return;
            this.hintEl.replaceChildren();
            if (this.loadingGroups) {
                this.hintEl.append(icon('spinner fa-spin'), ' Carregando grupos do WhatsApp Web...');
                this.hintEl.hidden = false;
            } else if (!this.groupsLoaded) {
                this.hintEl.append(
                    icon('circle-info'),
                    ' ',
                    this.lastError
                        ? `Não consegui ler seus grupos: ${this.lastError}. Com o WhatsApp Web aberto e conectado, clique em atualizar.`
                        : 'Abra o WhatsApp Web nesta janela para carregar seus grupos.'
                );
                this.hintEl.hidden = false;
            } else {
                this.hintEl.hidden = true;
            }
        }

        render() {
            if (!this.listEl) return;
            this.renderHint();
            this.listEl.replaceChildren();

            if (this.state.folders.length === 0) {
                this.listEl.appendChild(el('div', { className: 'folders-empty' }, [
                    el('div', { className: 'folders-empty-emoji', text: '🗂️' }),
                    el('p', { text: 'Nenhuma pasta ainda.' }),
                    el('p', { className: 'muted', text: 'Crie uma pasta, escolha um emoji e coloque seus grupos nela.' }),
                    el('button', { className: 'folder-primary-btn', onclick: () => this.openEditor(null) }, [icon('folder-plus'), ' Criar primeira pasta'])
                ]));
                return;
            }

            this.state.folders.forEach(folder => this.listEl.appendChild(this.renderFolder(folder)));
        }

        renderFolder(folder) {
            const groups = folder.groupIds.map(id => this.getGroupInfo(id));
            const unread = groups.reduce((sum, g) => sum + (g.unreadCount > 0 ? g.unreadCount : 0), 0);

            const header = el('div', {
                className: 'folder-header',
                draggable: 'true',
                title: 'Clique para abrir ou fechar. Arraste para reordenar.',
                onclick: (e) => {
                    if (e.target.closest('button')) return;
                    this.updateFolder(folder.id, { collapsed: !folder.collapsed });
                }
            }, [
                el('span', { className: 'folder-chevron' }, icon(folder.collapsed ? 'chevron-right' : 'chevron-down')),
                el('span', { className: 'folder-emoji', text: folder.emoji }),
                el('span', { className: 'folder-name', text: folder.name }),
                el('span', { className: 'folder-count', text: String(folder.groupIds.length) }),
                unread > 0 ? el('span', { className: 'unread-badge', text: unread > 999 ? '999+' : String(unread), title: `${unread} mensagens não lidas` }) : null,
                el('button', {
                    className: 'folder-icon-btn',
                    title: 'Adicionar ou remover grupos',
                    'aria-label': `Adicionar grupos em ${folder.name}`,
                    onclick: () => this.openPicker(folder.id)
                }, icon('plus')),
                el('button', {
                    className: 'folder-icon-btn',
                    title: 'Editar nome e emoji',
                    'aria-label': `Editar pasta ${folder.name}`,
                    onclick: () => this.openEditor(folder.id)
                }, icon('pen'))
            ]);

            header.addEventListener('dragstart', (e) => {
                this.dragFolderId = folder.id;
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', folder.id);
                card.classList.add('dragging');
            });
            header.addEventListener('dragend', () => {
                this.dragFolderId = null;
                card.classList.remove('dragging');
                this.listEl.querySelectorAll('.drop-before, .drop-after').forEach(n => n.classList.remove('drop-before', 'drop-after'));
            });

            const card = el('div', { className: 'folder-card' + (folder.collapsed ? ' collapsed' : ''), dataset: { id: folder.id } }, [header]);

            card.addEventListener('dragover', (e) => {
                if (!this.dragFolderId || this.dragFolderId === folder.id) return;
                e.preventDefault();
                const rect = card.getBoundingClientRect();
                const after = e.clientY > rect.top + rect.height / 2;
                card.classList.toggle('drop-after', after);
                card.classList.toggle('drop-before', !after);
            });
            card.addEventListener('dragleave', () => card.classList.remove('drop-before', 'drop-after'));
            card.addEventListener('drop', (e) => {
                e.preventDefault();
                const after = card.classList.contains('drop-after');
                card.classList.remove('drop-before', 'drop-after');
                if (this.dragFolderId) this.moveFolder(this.dragFolderId, folder.id, after);
            });

            if (!folder.collapsed) {
                const body = el('div', { className: 'folder-body' });
                if (groups.length === 0) {
                    body.appendChild(el('button', { className: 'folder-add-inline', onclick: () => this.openPicker(folder.id) }, [icon('plus'), ' Adicionar grupos']));
                } else {
                    groups
                        .slice()
                        .sort((a, b) => (b.unreadCount > 0) - (a.unreadCount > 0) || (b.timestamp || 0) - (a.timestamp || 0))
                        .forEach(group => body.appendChild(this.renderGroupRow(folder, group)));
                }
                card.appendChild(body);
            }

            return card;
        }

        renderGroupRow(folder, group) {
            return el('div', {
                className: 'group-row' + (group.missing ? ' missing' : ''),
                role: 'button',
                tabindex: '0',
                title: group.missing ? 'Este grupo não apareceu no WhatsApp Web (você pode ter saído dele)' : 'Abrir no WhatsApp Web',
                onclick: (e) => {
                    if (e.target.closest('button')) return;
                    this.openGroup(group.id);
                },
                onkeydown: (e) => {
                    if (e.key === 'Enter') this.openGroup(group.id);
                }
            }, [
                this.renderAvatar(group),
                el('span', { className: 'group-name', text: group.name }),
                group.unreadCount > 0 ? el('span', { className: 'unread-badge', text: String(group.unreadCount) }) : null,
                el('button', {
                    className: 'group-remove-btn',
                    title: 'Tirar da pasta',
                    'aria-label': `Tirar ${group.name} da pasta`,
                    onclick: () => this.removeGroup(folder.id, group.id)
                }, icon('xmark'))
            ]);
        }

        renderAvatar(group) {
            const avatar = el('span', { className: 'group-avatar', text: firstGrapheme(group.name).toUpperCase() || '#' });
            if (group.pic) {
                const img = el('img', { src: group.pic, alt: '', referrerpolicy: 'no-referrer' });
                img.addEventListener('error', () => img.remove());
                avatar.appendChild(img);
            }
            return avatar;
        }

        // ---------- Modal: criar / editar pasta ----------

        openEditor(folderId) {
            const folder = folderId ? this.getFolder(folderId) : null;
            this.editing = {
                folderId: folder ? folder.id : null,
                emoji: folder ? folder.emoji : DEFAULT_EMOJI,
                name: folder ? folder.name : ''
            };

            document.getElementById('folderEditTitle').textContent = folder ? 'Editar pasta' : 'Nova pasta';
            document.getElementById('folderEditDelete').hidden = !folder;
            document.getElementById('folderNameInput').value = this.editing.name;
            document.getElementById('folderEmojiInput').value = '';

            const grid = document.getElementById('emojiGrid');
            grid.replaceChildren(...EMOJI_SET.map(emoji => el('button', {
                className: 'emoji-option',
                type: 'button',
                text: emoji,
                'aria-label': 'Usar ' + emoji,
                onclick: () => {
                    this.editing.emoji = emoji;
                    this.renderEditorPreview();
                }
            })));

            this.renderEditorPreview();
            this.openModal(this.editModal);
            document.getElementById('folderNameInput').focus();
        }

        renderEditorPreview() {
            document.getElementById('folderEmojiPreview').textContent = this.editing.emoji;
            document.querySelectorAll('#emojiGrid .emoji-option').forEach(btn => {
                btn.classList.toggle('selected', btn.textContent === this.editing.emoji);
            });
            const saveBtn = document.getElementById('folderEditSave');
            saveBtn.disabled = !this.editing.name.trim();
        }

        async saveEditor() {
            const name = this.editing.name.trim();
            if (!name) {
                document.getElementById('folderNameInput').focus();
                return;
            }
            const { folderId, emoji } = this.editing;
            this.closeModal(this.editModal);

            if (folderId) {
                await this.updateFolder(folderId, { name: name.slice(0, 60), emoji });
                this.log(`Pasta atualizada: ${emoji} ${name}`, 'success');
            } else {
                const folder = await this.createFolder(name, emoji);
                // Já abre a seleção de grupos para a pasta nova.
                this.openPicker(folder.id);
            }
        }

        deleteFromEditor() {
            const folder = this.getFolder(this.editing.folderId);
            if (!folder) return;
            const btn = document.getElementById('folderEditDelete');
            if (btn.dataset.confirm !== 'yes') {
                btn.dataset.confirm = 'yes';
                btn.replaceChildren(icon('trash'), ' Confirmar exclusão');
                setTimeout(() => {
                    btn.dataset.confirm = '';
                    btn.replaceChildren(icon('trash'), ' Excluir pasta');
                }, 4000);
                return;
            }
            btn.dataset.confirm = '';
            btn.replaceChildren(icon('trash'), ' Excluir pasta');
            this.closeModal(this.editModal);
            this.deleteFolder(folder.id);
        }

        // ---------- Modal: escolher grupos ----------

        async openPicker(folderId) {
            const folder = this.getFolder(folderId);
            if (!folder) return;

            this.picking = {
                folderId,
                selected: new Set(folder.groupIds),
                filter: '',
                onlyUnfiled: false
            };

            document.getElementById('groupPickerTitle').replaceChildren(
                el('span', { text: folder.emoji + ' ' }),
                el('span', { text: folder.name })
            );
            document.getElementById('groupPickerSearch').value = '';
            document.getElementById('groupPickerUnfiled').checked = false;
            this.renderPickerList();
            this.openModal(this.pickModal);
            document.getElementById('groupPickerSearch').focus();

            if (!this.groupsLoaded) {
                await this.loadGroups({ silent: true });
                if (this.picking && this.picking.folderId === folderId) this.renderPickerList();
            }
        }

        renderPickerList() {
            const list = document.getElementById('groupPickerList');
            const counter = document.getElementById('groupPickerCount');
            const { folderId, selected, filter, onlyUnfiled } = this.picking;
            list.replaceChildren();

            // Grupos que estão na pasta mas não vieram do WhatsApp continuam visíveis para poder tirar.
            const known = new Map(this.groups.map(g => [g.id, g]));
            selected.forEach(id => {
                if (!known.has(id)) known.set(id, this.getGroupInfo(id));
            });

            const otherFolders = new Map();
            this.state.folders.forEach(f => {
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

            if (this.loadingGroups && this.groups.length === 0) {
                list.appendChild(el('div', { className: 'picker-empty' }, [icon('spinner fa-spin'), ' Carregando grupos...']));
                return;
            }
            if (items.length === 0) {
                list.appendChild(el('div', {
                    className: 'picker-empty',
                    text: this.groupsLoaded
                        ? 'Nenhum grupo encontrado.'
                        : 'Não consegui ler seus grupos. Abra o WhatsApp Web, espere carregar e tente de novo.'
                }));
                return;
            }

            items.forEach(group => {
                const checkbox = el('input', {
                    type: 'checkbox',
                    checked: selected.has(group.id),
                    onchange: (e) => {
                        if (e.target.checked) selected.add(group.id);
                        else selected.delete(group.id);
                        counter.textContent = `${selected.size} selecionado(s)`;
                    }
                });
                const tags = otherFolders.get(group.id);
                list.appendChild(el('label', { className: 'picker-row' + (group.missing ? ' missing' : '') }, [
                    checkbox,
                    this.renderAvatar(group),
                    el('span', { className: 'group-name', text: group.name }),
                    tags ? el('span', { className: 'picker-tags', title: 'Já está em outra pasta', text: tags.join(' ') }) : null
                ]));
            });
        }

        async savePicker() {
            const { folderId, selected } = this.picking;
            this.closeModal(this.pickModal);
            await this.setFolderGroups(folderId, [...selected]);
        }

        // ---------- Modais ----------

        openModal(modal) {
            modal.hidden = false;
        }

        closeModal(modal) {
            modal.hidden = true;
            if (modal === this.pickModal) this.picking = null;
        }
    }

    window.GroupFolders = GroupFolders;
})();
