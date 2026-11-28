// WhatsApp Web.js Manager - Recursos extras (lado da página do WhatsApp Web)
//
// Roda no mundo da página (como o inject.js), onde estão os módulos internos do WhatsApp
// (window.require). Faz as ações dos botões extras e aplica o modo privado trocando, só
// quando a opção está ligada, as funções que enviam os avisos para o servidor:
//   - confirmação de leitura e status visto: WAWebSendReceiptJobCommon.sendAggregateReceipts
//     ("read" vira "read-self", o mesmo que o WhatsApp faz quando você desliga a confirmação de leitura)
//   - digitando / gravando: WASmaxChatstateClientNotificationRPC.sendClientNotificationRPC
//   - online: WASmaxPresenceAvailabilityRPC.sendAvailabilityRPC
//   - áudio ouvido: WAWebMarkPlayedMsgAction.markPlayed
//   - chamadas: WAWebVoipGatingUtils.isCallingEnabled / isWebCallingUiEnabled
// Conversa com o content script (wa-tools.js) por window.postMessage, num canal próprio.

(function () {
    'use strict';

    if (window.__wfxToolsPage) {
        return;
    }
    window.__wfxToolsPage = true;

    const REQ = 'WFX_TOOLS_REQ';
    const RES = 'WFX_TOOLS_RES';
    const EVT = 'WFX_TOOLS_EVT';

    function req(name) {
        try {
            return typeof window.require === 'function' ? window.require(name) : null;
        } catch (error) {
            return null;
        }
    }

    function emit(type, data) {
        window.postMessage({ type: EVT, event: type, data }, '*');
    }

    // ---------- Modo privado ----------

    let P = {};
    const installed = new Set();

    function wrap(modName, fnName, factory) {
        const key = modName + '.' + fnName;
        if (installed.has(key)) return true;
        const mod = req(modName);
        if (!mod || typeof mod[fnName] !== 'function') return false;
        const original = mod[fnName];
        if (original.__wfxOriginal) {
            installed.add(key);
            return true;
        }
        const wrapped = factory(original);
        wrapped.__wfxOriginal = original;
        try {
            mod[fnName] = wrapped;
        } catch (error) {
            return false;
        }
        if (mod[fnName] !== wrapped) return false;
        installed.add(key);
        return true;
    }

    function installPrivacyPatches() {
        const results = {};

        if (P.disableReadReceipts || P.viewStatusPrivately || P.playAudioPrivately) {
            results.receipts = wrap('WAWebSendReceiptJobCommon', 'sendAggregateReceipts', (original) => function (args, ...rest) {
                try {
                    if (args && typeof args === 'object') {
                        const isStatus = args.isStatusReceipt === true || String(args.to) === 'status@broadcast';
                        if (args.type === 'read' && ((isStatus && P.viewStatusPrivately) || (!isStatus && P.disableReadReceipts))) {
                            args = Object.assign({}, args, { type: 'read-self' });
                        } else if (args.type === 'played' && P.playAudioPrivately) {
                            args = Object.assign({}, args, { type: 'played-self' });
                        }
                    }
                } catch (error) {
                    // segue com os argumentos originais
                }
                return original.call(this, args, ...rest);
            });
        }

        if (P.playAudioPrivately) {
            results.played = wrap('WAWebMarkPlayedMsgAction', 'markPlayed', (original) => function (msg) {
                if (!P.playAudioPrivately) return original.apply(this, arguments);
                // Marca como ouvido só aqui, sem mandar o aviso para quem enviou.
                try {
                    const ack = req('WAWebAck');
                    const state = req('WAWebStateUtils');
                    const model = state && state.unproxy ? state.unproxy(msg) : msg;
                    if (ack && model && model.ack < ack.ACK.PLAYED) model.ack = ack.ACK.PLAYED;
                } catch (error) {
                    // sem efeito visual, só o tique
                }
                return undefined;
            });
        }

        if (P.hideTyping || P.hideRecording) {
            results.chatstate = wrap('WASmaxChatstateClientNotificationRPC', 'sendClientNotificationRPC', (original) => function (args) {
                try {
                    const state = args && args.stateTypesArgs;
                    if (state && state.composing) {
                        const audio = Boolean(state.composing.hasComposingMediaAudio);
                        if ((audio && P.hideRecording) || (!audio && P.hideTyping)) return Promise.resolve();
                    }
                } catch (error) {
                    // envia normalmente
                }
                return original.apply(this, arguments);
            });
            wrap('WASendChatStateProtocol', 'sendChatStateProtocol', (original) => function (jid, state) {
                if ((state === 'typing' && P.hideTyping) || (state === 'recording_audio' && P.hideRecording)) {
                    return Promise.resolve();
                }
                return original.apply(this, arguments);
            });
        }

        if (P.hideOnline) {
            results.presence = wrap('WASmaxPresenceAvailabilityRPC', 'sendAvailabilityRPC', (original) => function (args, ...rest) {
                if (P.hideOnline && args && args.presenceType === 'available') {
                    args = Object.assign({}, args, { presenceType: 'unavailable' });
                }
                return original.call(this, args, ...rest);
            });
        }

        if (P.disableCalls) {
            ['isCallingEnabled', 'isWebCallingUiEnabled'].forEach(fn => {
                results[fn] = wrap('WAWebVoipGatingUtils', fn, (original) => function () {
                    return P.disableCalls ? false : original.apply(this, arguments);
                });
            });
            ['startWAWebVoipCall', 'startWAWebVoipGroupCallFromChat', 'startWAWebVoipGroupCallFromContacts', 'startWAWebVoipGroupCallFromWids', 'beginOutgoingCallWithMiniplayer'].forEach(fn => {
                wrap('WAWebVoipStartCall', fn, (original) => function () {
                    if (!P.disableCalls) return original.apply(this, arguments);
                    emit('toast', { message: 'As chamadas estão desativadas no WhatsApp Web (Recursos extras).' });
                    return Promise.resolve();
                });
            });
        }

        if (P.restoreDeleted) watchDeletedMessages();

        return results;
    }

    function setPresence(status) {
        try {
            const protocol = req('WASendPresenceStatusProtocol');
            const conn = req('WAWebConnModel');
            if (protocol && protocol.sendPresenceStatusProtocol) {
                protocol.sendPresenceStatusProtocol({ status, name: conn && conn.Conn ? conn.Conn.pushname : undefined });
            }
        } catch (error) {
            // ignora
        }
    }

    function setPrivacy(next) {
        const wasHidden = Boolean(P.hideOnline);
        P = Object.assign({}, next || {});
        const results = installPrivacyPatches();
        if (P.hideOnline && !wasHidden) setPresence('unavailable');
        if (!P.hideOnline && wasHidden) setPresence('available');
        return results;
    }

    // Alguns módulos só carregam depois do login ou da primeira chamada: tenta de novo.
    let retries = 0;
    setInterval(() => {
        if (retries++ > 120) return;
        if (Object.values(P).some(Boolean)) installPrivacyPatches();
    }, 5000);

    // ---------- Mensagens apagadas ----------

    const snapshots = new Map();
    let watchingDeleted = false;
    const MEDIA_LABEL = {
        image: '📷 Foto', video: '🎥 Vídeo', ptt: '🎤 Áudio', audio: '🎵 Áudio', document: '📄 Documento',
        sticker: '💟 Figurinha', location: '📍 Localização', vcard: '👤 Contato', poll_creation: '📊 Enquete'
    };

    function senderName(msg) {
        try {
            if (msg.id.fromMe) return 'Você';
            const author = msg.author || msg.from;
            const collections = req('WAWebCollections');
            const contact = collections && author ? collections.Contact.get(author) : null;
            return (contact && (contact.name || contact.pushname || contact.formattedName)) || msg.notifyName || '';
        } catch (error) {
            return '';
        }
    }

    function snapshot(msg) {
        try {
            if (!msg || !msg.id || !msg.id.id) return;
            const type = msg.type;
            if (!type || type === 'revoked' || type === 'protocol' || type === 'e2e_notification' || type === 'notification_template' || type === 'gp2' || type === 'ciphertext') return;
            const text = type === 'chat' ? (msg.body || '') : (msg.caption || '');
            if (!text && !MEDIA_LABEL[type]) return;
            snapshots.set(msg.id.id, {
                id: msg.id.id,
                chatId: msg.id.remote ? String(msg.id.remote._serialized || msg.id.remote) : '',
                fromMe: Boolean(msg.id.fromMe),
                type,
                label: MEDIA_LABEL[type] || '',
                text: String(text).slice(0, 4000),
                author: senderName(msg),
                t: msg.t || 0
            });
            if (snapshots.size > 8000) {
                snapshots.delete(snapshots.keys().next().value);
            }
        } catch (error) {
            // ignora mensagens que não dá para ler
        }
    }

    function onRevoked(msg) {
        if (!P.restoreDeleted || !msg || !msg.id) return;
        const snap = snapshots.get(msg.id.id);
        if (!snap) return;
        let chatName = '';
        try {
            const collections = req('WAWebCollections');
            const chat = collections.Chat.get(msg.id.remote);
            chatName = chat ? chat.formattedTitle || '' : '';
        } catch (error) {
            chatName = '';
        }
        emit('msg_revoked', Object.assign({}, snap, { chatName, revokedAt: Date.now() }));
    }

    function watchDeletedMessages() {
        if (watchingDeleted) return;
        const collections = req('WAWebCollections');
        if (!collections || !collections.Msg || typeof collections.Msg.on !== 'function') return;
        watchingDeleted = true;
        collections.Msg.getModelsArray().forEach(snapshot);
        collections.Msg.on('add', (msg) => {
            if (msg && msg.type === 'revoked') onRevoked(msg);
            else snapshot(msg);
        });
        collections.Msg.on('change:type', (msg) => {
            if (msg && msg.type === 'revoked') onRevoked(msg);
        });
        collections.Msg.on('change:body', snapshot);
    }

    // ---------- Ações ----------

    function activeChat() {
        const collections = req('WAWebCollections');
        if (!collections || !collections.Chat) return null;
        try {
            if (typeof collections.Chat.getActive === 'function') {
                const chat = collections.Chat.getActive();
                if (chat) return chat;
            }
        } catch (error) {
            // cai no find abaixo
        }
        return collections.Chat.getModelsArray().find(c => c.active) || null;
    }

    function findMsg(hex) {
        const chat = activeChat();
        if (chat && chat.msgs) {
            const found = chat.msgs.getModelsArray().find(m => m.id && m.id.id === hex);
            if (found) return found;
        }
        const collections = req('WAWebCollections');
        return collections ? collections.Msg.getModelsArray().find(m => m.id && m.id.id === hex) || null : null;
    }

    function textOf(msg) {
        if (!msg) return '';
        if (msg.type === 'chat') return msg.body || '';
        return msg.caption || '';
    }

    const NOT_REACTABLE = new Set(['revoked', 'e2e_notification', 'notification_template', 'gp2', 'call_log', 'protocol', 'ciphertext', 'notification', 'broadcast_notification']);

    function msgInfo(hex) {
        const msg = findMsg(hex);
        if (!msg) return { found: false };
        return {
            found: true,
            type: msg.type,
            fromMe: Boolean(msg.id.fromMe),
            hasText: Boolean(textOf(msg).trim()),
            isAudio: msg.type === 'ptt' || msg.type === 'audio',
            canReact: !NOT_REACTABLE.has(msg.type)
        };
    }

    async function react(hex, emoji) {
        const msg = findMsg(hex);
        if (!msg) throw new Error('Mensagem não encontrada');
        const action = req('WAWebSendReactionMsgAction');
        if (!action || !action.sendReactionToMsg) throw new Error('Reação indisponível nesta versão do WhatsApp');
        await action.sendReactionToMsg(msg, emoji);
        return { ok: true };
    }

    function blobToBase64(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
        });
    }

    async function getAudio(hex) {
        const msg = findMsg(hex);
        if (!msg) throw new Error('Mensagem não encontrada');
        if (msg.type !== 'ptt' && msg.type !== 'audio') throw new Error('Esta mensagem não é um áudio');
        await msg.downloadMedia({ downloadEvenIfExpensive: true, rmrReason: 1, isUserInitiated: true });
        const stage = msg.mediaData && String(msg.mediaData.mediaStage || '');
        if (stage.includes('ERROR') || stage === 'FETCHING') throw new Error('Não consegui baixar o áudio');
        const cacheModule = req('WAWebMediaInMemoryBlobCache');
        let blob = cacheModule && msg.mediaObject ? cacheModule.InMemoryMediaBlobCache.get(msg.mediaObject.filehash) : null;
        if (!blob && msg.mediaObject && msg.mediaObject.mediaBlob) blob = msg.mediaObject.mediaBlob.forceToBlob();
        if (!blob) throw new Error('Não consegui ler o áudio');
        if (blob.size > 20 * 1024 * 1024) throw new Error('Áudio grande demais para transcrever (mais de 20 MB)');
        return {
            data: await blobToBase64(blob),
            mimetype: String(msg.mimetype || blob.type || 'audio/ogg').split(';')[0],
            duration: msg.duration || 0
        };
    }

    // Tradução no próprio Chrome (Translator API, roda no computador).
    const translators = new Map();
    let detector = null;

    async function translate(text, target) {
        if (typeof self.Translator === 'undefined') {
            const error = new Error('O tradutor do Chrome não está disponível');
            error.code = 'no-translator';
            throw error;
        }
        let source = 'en';
        if (typeof self.LanguageDetector !== 'undefined') {
            if (!detector) detector = await self.LanguageDetector.create();
            const results = await detector.detect(text);
            const best = results && results[0];
            if (best && best.detectedLanguage && best.detectedLanguage !== 'und') source = best.detectedLanguage;
        }
        const base = lang => String(lang).split('-')[0];
        if (base(source) === base(target)) return { text, source, same: true };
        const availability = await self.Translator.availability({ sourceLanguage: source, targetLanguage: target });
        if (availability === 'unavailable') {
            const error = new Error(`O Chrome não traduz de "${source}" para "${target}"`);
            error.code = 'pair-unavailable';
            throw error;
        }
        const key = source + '>' + target;
        if (!translators.has(key)) {
            translators.set(key, await self.Translator.create({ sourceLanguage: source, targetLanguage: target }));
        }
        return { text: await translators.get(key).translate(text), source };
    }

    function chatState() {
        const chat = activeChat();
        if (!chat) return null;
        const getters = req('WAWebChatGetters');
        const server = chat.id.server;
        const isGroup = Boolean(chat.isGroup);
        let pinned = false;
        try {
            pinned = getters && getters.getPin ? Boolean(getters.getPin(chat)) : Boolean(chat.pin);
        } catch (error) {
            pinned = Boolean(chat.pin);
        }
        const contact = chat.contact || null;
        let phone = '';
        if (server === 'c.us') phone = chat.id.user;
        else if (contact && contact.phoneNumber) phone = String(contact.phoneNumber.user || contact.phoneNumber).split('@')[0];
        return {
            id: chat.id._serialized,
            name: chat.formattedTitle || '',
            isGroup,
            isUser: server === 'c.us' || server === 'lid',
            pinned,
            unreadCount: chat.unreadCount || 0,
            isMyContact: Boolean(contact && contact.isMyContact),
            phone
        };
    }

    async function togglePin() {
        const chat = activeChat();
        if (!chat) throw new Error('Nenhuma conversa aberta');
        const state = chatState();
        req('WAWebCmd').Cmd.pinChat(chat, !state.pinned);
        await new Promise(resolve => setTimeout(resolve, 400));
        return chatState();
    }

    async function toggleUnread() {
        const chat = activeChat();
        if (!chat) throw new Error('Nenhuma conversa aberta');
        const unread = req('WAWebUpdateUnreadChatAction');
        if (!unread) throw new Error('Ação indisponível nesta versão do WhatsApp');
        if (chat.unreadCount > 0) {
            await unread.sendSeen({ chat, threadId: undefined });
        } else if (chat.unreadCount === -1) {
            await unread.markUnread(chat, { unread: false, showToast: true });
        } else {
            await unread.markUnread(chat, { unread: true, showToast: true });
        }
        await new Promise(resolve => setTimeout(resolve, 300));
        return chatState();
    }

    async function openNumber(phone) {
        const digits = String(phone || '').replace(/\D/g, '');
        if (digits.length < 8) throw new Error('Número inválido');
        const widFactory = req('WAWebWidFactory');
        let target = widFactory.createWid(digits + '@c.us');
        const exists = req('WAWebQueryExistsJob');
        if (exists && exists.queryWidExists) {
            const result = await exists.queryWidExists(target);
            if (!result) throw new Error('Este número não tem WhatsApp');
            if (result.wid) target = result.wid;
        }
        const finder = req('WAWebFindChatAction');
        const found = await finder.findOrCreateLatestChat(target);
        const chat = found && found.chat ? found.chat : found;
        if (!chat) throw new Error('Não consegui abrir a conversa');
        await req('WAWebCmd').Cmd.openChatBottom({ chat });
        return { ok: true };
    }

    function chatInfo() {
        const chat = activeChat();
        if (!chat) throw new Error('Nenhuma conversa aberta');
        const base = chatState();
        const info = Object.assign({}, base);
        try {
            if (chat.groupMetadata) {
                const meta = chat.groupMetadata;
                const participants = meta.participants;
                info.participants = participants ? (participants.length !== undefined ? participants.length : (participants.getModelsArray ? participants.getModelsArray().length : 0)) : 0;
                info.created = meta.creation || 0;
            }
            const contact = chat.contact;
            if (contact) {
                info.pushname = contact.pushname || '';
                info.isBusiness = Boolean(contact.isBusiness);
            }
        } catch (error) {
            // informação parcial
        }
        return info;
    }

    async function saveContact(firstName, lastName) {
        const state = chatState();
        if (!state || !state.phone) throw new Error('Não achei o número desta conversa');
        const action = req('WAWebSaveContactAction');
        if (!action || !action.saveContactAction) throw new Error('Salvar contato não está disponível nesta versão do WhatsApp');
        await action.saveContactAction({
            firstName,
            lastName,
            phoneNumber: state.phone,
            prevPhoneNumber: state.phone,
            syncToAddressbook: false,
            username: undefined
        });
        return { ok: true };
    }

    const handlers = {
        ping: () => ({ ok: true, ready: Boolean(req('WAWebCollections')) }),
        set_privacy: (data) => setPrivacy(data.privacy),
        msg_info: (data) => msgInfo(data.hex),
        msg_text: (data) => ({ text: textOf(findMsg(data.hex)) }),
        react: (data) => react(data.hex, data.emoji),
        msg_audio: (data) => getAudio(data.hex),
        translate: (data) => translate(data.text, data.target || 'pt'),
        chat_state: () => chatState(),
        toggle_pin: () => togglePin(),
        toggle_unread: () => toggleUnread(),
        open_number: (data) => openNumber(data.phone),
        chat_info: () => chatInfo(),
        open_chat_drawer: () => {
            const chat = activeChat();
            if (chat) req('WAWebCmd').Cmd.chatInfoDrawer(chat);
            return { ok: Boolean(chat) };
        },
        save_contact: (data) => saveContact(data.firstName, data.lastName)
    };

    window.addEventListener('message', async (event) => {
        if (event.source !== window || !event.data || event.data.type !== REQ) return;
        const { requestId, action, data } = event.data;
        const handler = handlers[action];
        let response;
        try {
            if (!handler) throw new Error('Ação desconhecida: ' + action);
            response = { ok: true, result: await handler(data || {}) };
        } catch (error) {
            response = { ok: false, error: (error && error.message) || String(error), code: error && error.code };
        }
        window.postMessage(Object.assign({ type: RES, requestId }, response), '*');
    });
})();
