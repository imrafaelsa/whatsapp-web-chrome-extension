// WhatsApp Web.js Manager - Pastas de grupos (painel lateral)
// Os dados e as regras ficam em folders-core.js, compartilhado com a interface dentro do WhatsApp Web.

(function () {
    'use strict';

    const { DEFAULT_EMOJI, EMOJI_SET, normalize, firstGrapheme, el, FolderStore } = window.WAFoldersCore;

    function icon(name) {
        return el('i', { className: 'fas fa-' + name, 'aria-hidden': 'true' });
    }

    class GroupFolders {
        constructor(options) {
            this.request = options.request;          // (data) => Promise<response>
            this.log = options.log || (() => {});    // (message, type) => void
            this.store = new FolderStore();
            this.groups = [];                        // grupos vivos vindos do WhatsApp Web
            this.groupsLoaded = false;
            this.loadingGroups = false;
            this.dragFolderId = null;
            this.editing = null;                     // { folderId|null, emoji, name }
            this.picking = null;                     // { folderId, selected:Set, filter, onlyUnfiled }

            this.listEl = document.getElementById('foldersList');
            this.hintEl = document.getElementById('foldersHint');
            this.editModal = document.getElementById('folderEditModal');
            this.pickModal = document.getElementById('groupPickerModal');
        }

        get state() {
            return this.store.state;
        }

        async init() {
            this.store.subscribe(() => this.render());
            try {
                await this.store.load();
            } catch (error) {
                console.error('Erro ao carregar pastas:', error);
            }
            this.bindStaticEvents();
            this.render();
        }

        async persist(action) {
            try {
                return await action();
            } catch (error) {
                console.error('Erro ao salvar pastas:', error);
                this.log('Não foi possível salvar as pastas: ' + error.message, 'error');
                return null;
            }
        }

        exportData() {
            return this.store.exportData();
        }

        async importData(data) {
            await this.persist(() => this.store.replaceAll(data));
        }

        async clear() {
            await this.persist(() => this.store.replaceAll({}));
        }

        getFolder(id) {
            return this.store.getFolder(id);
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
                    this.persist(() => this.store.updateCache(response.groups));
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

        // Atualização ao vivo vinda do inject.js (não lidas, nome do grupo).
        handleGroupUpdate(update) {
            if (!update || !update.id) return;
            const group = this.groups.find(g => g.id === update.id);
            if (group) {
                Object.assign(group, update);
            } else if (this.groupsLoaded && update.name) {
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
                    this.persist(() => this.store.updateFolder(folder.id, { collapsed: !folder.collapsed }));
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

            const card = el('div', { className: 'folder-card' + (folder.collapsed ? ' collapsed' : ''), dataset: { id: folder.id } }, [header]);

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
                if (this.dragFolderId) {
                    const dragId = this.dragFolderId;
                    this.persist(() => this.store.moveFolder(dragId, folder.id, after));
                }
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
                    onclick: () => this.persist(() => this.store.removeGroup(folder.id, group.id))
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
            document.getElementById('folderEditSave').disabled = !this.editing.name.trim();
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
                await this.persist(() => this.store.updateFolder(folderId, { name, emoji }));
                this.log(`Pasta atualizada: ${emoji} ${name}`, 'success');
            } else {
                const folder = await this.persist(() => this.store.createFolder(name, emoji));
                if (folder) {
                    this.log(`Pasta criada: ${folder.emoji} ${folder.name}`, 'success');
                    // Já abre a seleção de grupos para a pasta nova.
                    this.openPicker(folder.id);
                }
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
            this.persist(() => this.store.deleteFolder(folder.id));
            this.log(`Pasta excluída: ${folder.emoji} ${folder.name}`);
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
            const folder = await this.persist(() => this.store.setFolderGroups(folderId, [...selected], this.groups));
            if (folder) this.log(`${folder.emoji} ${folder.name}: ${folder.groupIds.length} grupo(s)`, 'success');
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
