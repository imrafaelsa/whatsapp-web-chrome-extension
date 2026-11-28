// WhatsApp Web.js Manager - Pastas de grupos: dados e utilitários compartilhados
// Usado pelo painel lateral (folders.js) e pela interface dentro do WhatsApp Web (wa-folders.js).
// Os dados ficam em chrome.storage.local, só neste navegador.

(function (global) {
    'use strict';

    if (global.WAFoldersCore) {
        return;
    }

    const STORAGE_KEY = 'groupFolders';
    const DEFAULT_EMOJI = '📁';
    const MAX_NAME = 60;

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

    // Monta DOM sem innerHTML: nomes de grupo são escritos por terceiros.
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

    function sanitize(raw) {
        const value = raw && typeof raw === 'object' ? raw : {};
        const folders = Array.isArray(value.folders) ? value.folders : [];
        const seen = new Set();
        return {
            folders: folders
                .filter(f => f && typeof f === 'object')
                .map(f => ({
                    id: typeof f.id === 'string' ? f.id : createId(),
                    name: (typeof f.name === 'string' && f.name.trim()) ? f.name.trim().slice(0, MAX_NAME) : 'Sem nome',
                    emoji: (typeof f.emoji === 'string' && f.emoji.trim()) ? f.emoji.trim() : DEFAULT_EMOJI,
                    groupIds: Array.isArray(f.groupIds) ? [...new Set(f.groupIds.filter(id => typeof id === 'string'))] : [],
                    collapsed: Boolean(f.collapsed),
                    createdAt: f.createdAt || Date.now()
                }))
                .filter(f => !seen.has(f.id) && seen.add(f.id)),
            groupCache: value.groupCache && typeof value.groupCache === 'object' ? value.groupCache : {}
        };
    }

    // Estado das pastas + persistência. Os dois lados (painel e WhatsApp Web) usam a mesma
    // chave do storage, então uma mudança feita em um aparece no outro na hora.
    class FolderStore {
        constructor() {
            this.state = { folders: [], groupCache: {} };
            this.listeners = new Set();
            this.watching = false;
        }

        subscribe(listener) {
            this.listeners.add(listener);
            return () => this.listeners.delete(listener);
        }

        emit() {
            this.listeners.forEach(listener => {
                try {
                    listener(this.state);
                } catch (error) {
                    console.error('[Pastas] listener error:', error);
                }
            });
        }

        async load() {
            const result = await chrome.storage.local.get([STORAGE_KEY]);
            this.state = sanitize(result[STORAGE_KEY]);
            if (!this.watching) {
                this.watching = true;
                chrome.storage.onChanged.addListener((changes, area) => {
                    if (area === 'local' && changes[STORAGE_KEY]) {
                        this.state = sanitize(changes[STORAGE_KEY].newValue);
                        this.emit();
                    }
                });
            }
            this.emit();
        }

        async save() {
            this.emit();
            await chrome.storage.local.set({ [STORAGE_KEY]: this.state });
        }

        get folders() {
            return this.state.folders;
        }

        getFolder(id) {
            return this.state.folders.find(f => f.id === id) || null;
        }

        foldersOfGroup(groupId) {
            return this.state.folders.filter(f => f.groupIds.includes(groupId));
        }

        async createFolder(name, emoji, groupIds = []) {
            const folder = {
                id: createId(),
                name: String(name || '').trim().slice(0, MAX_NAME) || 'Sem nome',
                emoji: emoji || DEFAULT_EMOJI,
                groupIds: [...new Set(groupIds)],
                collapsed: false,
                createdAt: Date.now()
            };
            this.state.folders.push(folder);
            await this.save();
            return folder;
        }

        async updateFolder(id, changes) {
            const folder = this.getFolder(id);
            if (!folder) return null;
            if (typeof changes.name === 'string') changes.name = changes.name.trim().slice(0, MAX_NAME) || folder.name;
            Object.assign(folder, changes);
            await this.save();
            return folder;
        }

        async deleteFolder(id) {
            const folder = this.getFolder(id);
            if (!folder) return null;
            this.state.folders = this.state.folders.filter(f => f.id !== id);
            await this.save();
            return folder;
        }

        async addGroup(folderId, group) {
            const folder = this.getFolder(folderId);
            if (!folder || folder.groupIds.includes(group.id)) return;
            folder.groupIds.push(group.id);
            this.state.groupCache[group.id] = { name: group.name };
            await this.save();
        }

        async removeGroup(folderId, groupId) {
            const folder = this.getFolder(folderId);
            if (!folder) return;
            folder.groupIds = folder.groupIds.filter(id => id !== groupId);
            await this.save();
        }

        // Define os grupos da pasta mantendo a ordem dos que já estavam.
        async setFolderGroups(folderId, groupIds, knownGroups = []) {
            const folder = this.getFolder(folderId);
            if (!folder) return null;
            const wanted = new Set(groupIds);
            const kept = folder.groupIds.filter(id => wanted.has(id));
            const added = groupIds.filter(id => !folder.groupIds.includes(id));
            folder.groupIds = [...kept, ...added];
            knownGroups.filter(g => wanted.has(g.id)).forEach(g => {
                this.state.groupCache[g.id] = { name: g.name };
            });
            await this.save();
            return folder;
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
        }

        // Guarda o nome dos grupos que estão em pastas, para mostrar mesmo com o WhatsApp fechado.
        async updateCache(groups) {
            const used = new Set(this.state.folders.flatMap(f => f.groupIds));
            let changed = false;
            groups.forEach(group => {
                if (!used.has(group.id)) return;
                const cached = this.state.groupCache[group.id];
                if (!cached || cached.name !== group.name) {
                    this.state.groupCache[group.id] = { name: group.name };
                    changed = true;
                }
            });
            Object.keys(this.state.groupCache).forEach(id => {
                if (!used.has(id)) {
                    delete this.state.groupCache[id];
                    changed = true;
                }
            });
            if (changed) await this.save();
        }

        async replaceAll(data) {
            this.state = sanitize(data);
            await this.save();
        }

        exportData() {
            return JSON.parse(JSON.stringify(this.state));
        }
    }

    global.WAFoldersCore = {
        STORAGE_KEY,
        DEFAULT_EMOJI,
        EMOJI_SET,
        MAX_NAME,
        createId,
        normalize,
        firstGrapheme,
        el,
        sanitize,
        FolderStore
    };
})(typeof window !== 'undefined' ? window : globalThis);
