// WhatsApp Web.js Manager - Enhanced Background Script
// This script manages the extension's background processes and communication

class WhatsAppBackgroundManager {
    constructor() {
        this.isConnected = false;
        this.currentState = 'UNLAUNCHED';
        this.whatsappTab = null;
        this.sidebarPort = null;
        this.messageQueue = [];
        this.retryCount = 0;
        this.maxRetries = 3;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setupSidePanel();
        this.checkWhatsAppTab();
        console.log('WhatsApp Web.js Manager background script initialized');
    }

    setupEventListeners() {
        // Listen for messages from content scripts and popup
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true; // Keep message channel open for async responses
        });

        // Listen for tab updates
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
            if (changeInfo.status === 'complete' && tab.url && tab.url.includes('web.whatsapp.com')) {
                this.whatsappTab = tabId;
                this.retryCount = 0;
                this.checkConnection();
            }
        });

        // Listen for tab removal
        chrome.tabs.onRemoved.addListener((tabId) => {
            if (tabId === this.whatsappTab) {
                this.whatsappTab = null;
                this.isConnected = false;
                this.currentState = 'UNLAUNCHED';
                this.broadcastStateChange();
            }
        });

        // Listen for extension installation/update
        chrome.runtime.onInstalled.addListener(async (details) => {
            // WhatsApp Web tabs that were already open don't get the content scripts
            // until they reload, so inject them now (this shows the folders right away).
            const injected = await this.injectIntoOpenWhatsAppTabs();
            if (details.reason === 'install') {
                console.log('WhatsApp Web.js Manager installed');
                // A second WhatsApp Web tab would disconnect the first one
                if (injected === 0) {
                    this.openWhatsAppTab();
                }
            } else if (details.reason === 'update') {
                console.log('WhatsApp Web.js Manager updated to version', chrome.runtime.getManifest().version);
            }
        });

        // Listen for extension startup
        chrome.runtime.onStartup.addListener(() => {
            console.log('WhatsApp Web.js Manager started');
            this.checkWhatsAppTab();
        });
    }

    setupSidePanel() {
        // Set up side panel
        if (chrome.sidePanel) {
            chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
        }
    }

    async checkWhatsAppTab() {
        try {
            // The MV3 service worker restarts often, so this runs many times per session.
            // Only look for an existing tab here: opening one on every restart would keep
            // reopening WhatsApp Web after the user closes it.
            const tabId = await this.findWhatsAppTab();
            if (tabId) {
                this.checkConnection();
            }
        } catch (error) {
            console.error('Error checking WhatsApp tab:', error);
        }
    }

    async findWhatsAppTab() {
        if (this.whatsappTab) {
            try {
                const tab = await chrome.tabs.get(this.whatsappTab);
                if (tab && tab.url && tab.url.startsWith('https://web.whatsapp.com/')) {
                    return this.whatsappTab;
                }
            } catch (error) {
                // Tab was closed
            }
            this.whatsappTab = null;
        }

        const tabs = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
        if (tabs.length > 0) {
            // Prefer a tab in the focused window, so the side panel talks to the WhatsApp next to it
            const active = tabs.find(tab => tab.active) || tabs[0];
            this.whatsappTab = active.id;
        }
        return this.whatsappTab;
    }

    async focusWhatsAppTab() {
        if (!this.whatsappTab) return;
        try {
            const tab = await chrome.tabs.update(this.whatsappTab, { active: true });
            if (tab && tab.windowId !== undefined) {
                await chrome.windows.update(tab.windowId, { focused: true });
            }
        } catch (error) {
            console.warn('Could not focus WhatsApp tab:', error);
        }
    }

    async openWhatsAppTab() {
        try {
            const tab = await chrome.tabs.create({
                url: 'https://web.whatsapp.com/',
                active: true
            });
            this.whatsappTab = tab.id;
        } catch (error) {
            console.error('Error opening WhatsApp tab:', error);
        }
    }

    async checkConnection() {
        if (!this.whatsappTab) {
            this.updateConnectionStatus(false, 'NO_TAB');
            return;
        }

        try {
            const response = await this.executeScript({
                type: 'get_connection_state'
            });
            
            // Validate response before using it
            if (response && typeof response === 'object') {
                this.updateConnectionStatus(
                    response.isConnected || false, 
                    response.state || 'UNKNOWN'
                );
            } else {
                console.warn('Invalid connection response:', response);
                this.updateConnectionStatus(false, 'INVALID_RESPONSE');
            }
        } catch (error) {
            console.error('Error checking connection:', error);
            this.updateConnectionStatus(false, 'ERROR');
            
            // Retry if we haven't exceeded max retries
            if (this.retryCount < this.maxRetries) {
                this.retryCount++;
                setTimeout(() => this.checkConnection(), 2000);
            }
        }
    }

    updateConnectionStatus(isConnected, state) {
        this.isConnected = isConnected;
        this.currentState = state;
        this.retryCount = 0;
        
        this.broadcastStateChange();
    }

    broadcastStateChange() {
        const message = {
            type: 'whatsapp_event',
            data: {
                type: 'state_changed',
                data: {
                    isConnected: this.isConnected,
                    state: this.currentState
                }
            }
        };

        // Broadcast to all extension views
        chrome.runtime.sendMessage(message).catch(() => {});
        
        // Broadcast to side panel if available
        if (this.sidebarPort) {
            this.sidebarPort.postMessage(message);
        }
    }

    async handleMessage(message, sender, sendResponse) {
        try {
            switch (message.action) {
                case 'check_connection':
                    sendResponse({
                        isConnected: this.isConnected,
                        state: this.currentState
                    });
                    break;

                case 'execute_script':
                    const response = await this.executeScript(message.data);
                    sendResponse(response);
                    break;

                case 'whatsapp_event':
                    // Forward WhatsApp events to all extension views
                    this.broadcastWhatsAppEvent(message.data);
                    sendResponse({ success: true });
                    break;

                case 'open_whatsapp':
                    await this.openWhatsAppTab();
                    sendResponse({ success: true });
                    break;

                case 'get_extension_info':
                    sendResponse({
                        version: chrome.runtime.getManifest().version,
                        isConnected: this.isConnected,
                        state: this.currentState,
                        whatsappTab: this.whatsappTab
                    });
                    break;

                // Recursos extras (wa-tools.js): IA com a chave do usuário
                case 'wfx_transcribe':
                    sendResponse(await transcribeAudio(message.audio));
                    break;

                case 'wfx_ai_translate':
                    sendResponse(await translateWithAi(message.text, message.target));
                    break;

                default:
                    sendResponse({ error: 'Unknown action' });
            }
        } catch (error) {
            console.error('Error handling message:', error);
            sendResponse({ error: error.message });
        }
    }

    async executeScript(command, isRetry = false) {
        // The service worker may have restarted and lost the tab id
        await this.findWhatsAppTab();
        if (!this.whatsappTab) {
            throw new Error('Abra o WhatsApp Web (web.whatsapp.com) em uma aba');
        }

        try {
            const response = await chrome.tabs.sendMessage(this.whatsappTab, {
                action: 'execute_script',
                data: command
            });

            if (chrome.runtime.lastError) {
                throw new Error(chrome.runtime.lastError.message);
            }

            if (command && command.type === 'open_chat' && response && response.success) {
                await this.focusWhatsAppTab();
            }

            return response;
        } catch (error) {
            console.error('Error executing script:', error);

            // If content script is not ready (e.g. the tab was open before the extension was
            // installed or reloaded), inject it and retry once.
            if (!isRetry && (error.message.includes('Could not establish connection') ||
                error.message.includes('Receiving end does not exist'))) {

                await this.injectContentScript();

                // Give the content script time to inject inject.js and WhatsApp to be detected
                await new Promise(resolve => setTimeout(resolve, 2500));
                return await this.executeScript(command, true);
            }

            throw error;
        }
    }

    async injectIntoOpenWhatsAppTabs() {
        try {
            const tabs = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
            for (const tab of tabs) {
                await this.injectContentScript(tab.id);
            }
            return tabs.length;
        } catch (error) {
            console.error('Error injecting into open WhatsApp tabs:', error);
            return 0;
        }
    }

    async injectContentScript(tabId = this.whatsappTab) {
        if (!tabId) return;

        try {
            // Check if chrome.scripting is available (Manifest V3)
            if (chrome.scripting && chrome.scripting.executeScript) {
                // Same files as manifest.json content_scripts
                await chrome.scripting.insertCSS({
                    target: { tabId },
                    files: ['wa-folders.css', 'wa-tools.css']
                });
                await chrome.scripting.executeScript({
                    target: { tabId },
                    files: ['content.js', 'folders-core.js', 'wa-folders.js', 'wa-tools.js']
                });
                console.log('Content script injected via chrome.scripting');
            } else {
                // Fallback for older Chrome versions or Manifest V2
                await chrome.tabs.executeScript(tabId, {
                    file: 'content.js'
                });
                console.log('Content script injected via chrome.tabs.executeScript');
            }
        } catch (error) {
            console.error('Error injecting content script:', error);
            // Try alternative injection method
            try {
                await chrome.tabs.executeScript(tabId, {
                    file: 'content.js'
                });
                console.log('Content script injected via fallback method');
            } catch (fallbackError) {
                console.error('Fallback injection also failed:', fallbackError);
            }
        }
    }

    broadcastWhatsAppEvent(eventData) {
        const message = {
            type: 'whatsapp_event',
            data: eventData
        };

        // Broadcast to all extension views
        chrome.runtime.sendMessage(message).catch(() => {});
        
        // Broadcast to side panel if available
        if (this.sidebarPort) {
            this.sidebarPort.postMessage(message);
        }
    }

    // Side panel connection management
    handleSidePanelConnection(port) {
        this.sidebarPort = port;
        
        port.onMessage.addListener((message) => {
            this.handleSidePanelMessage(message, port);
        });
        
        port.onDisconnect.addListener(() => {
            this.sidebarPort = null;
            console.log('Side panel disconnected');
        });

        // Send current state to side panel
        port.postMessage({
            type: 'whatsapp_event',
            data: {
                type: 'state_changed',
                data: {
                    isConnected: this.isConnected,
                    state: this.currentState
                }
            }
        });

        console.log('Side panel connected');
    }

    async handleSidePanelMessage(message, port) {
        try {
            switch (message.action) {
                case 'check_connection':
                    port.postMessage({
                        type: 'connection_status',
                        data: {
                            isConnected: this.isConnected,
                            state: this.currentState
                        }
                    });
                    break;

                case 'execute_script':
                    const response = await this.executeScript(message.data);
                    port.postMessage({
                        type: 'script_response',
                        data: response
                    });
                    break;

                case 'open_whatsapp':
                    await this.openWhatsAppTab();
                    port.postMessage({
                        type: 'whatsapp_opened',
                        data: { success: true }
                    });
                    break;

                default:
                    port.postMessage({
                        type: 'error',
                        data: { error: 'Unknown action' }
                    });
            }
        } catch (error) {
            console.error('Error handling side panel message:', error);
            port.postMessage({
                type: 'error',
                data: { error: error.message }
            });
        }
    }
}

// ---------- Recursos extras: transcrição e tradução com IA (chave do usuário) ----------

const GEMINI_MODEL = 'gemini-flash-latest';
const OPENAI_TRANSCRIBE_MODELS = ['gpt-4o-mini-transcribe', 'whisper-1'];

async function getAiSettings() {
    const { waTools } = await chrome.storage.local.get('waTools');
    const ai = (waTools && waTools.ai) || {};
    return {
        provider: ai.provider || 'auto',
        geminiKey: (ai.geminiKey || '').trim(),
        openaiKey: (ai.openaiKey || '').trim()
    };
}

function providerOrder(ai) {
    const order = ai.provider === 'openai' ? ['openai', 'gemini'] : ['gemini', 'openai'];
    if (ai.provider === 'gemini' || ai.provider === 'openai') return order.slice(0, 1).filter(p => ai[p + 'Key']);
    return order.filter(p => ai[p + 'Key']);
}

async function readError(response) {
    try {
        const json = await response.json();
        return (json.error && (json.error.message || json.error)) || response.statusText;
    } catch (error) {
        return response.statusText || ('HTTP ' + response.status);
    }
}

async function geminiGenerate(key, parts) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ role: 'user', parts }] })
    });
    if (!response.ok) throw new Error('Gemini: ' + await readError(response));
    const json = await response.json();
    const candidate = json.candidates && json.candidates[0];
    const text = candidate && candidate.content && candidate.content.parts
        ? candidate.content.parts.map(p => p.text || '').join('').trim()
        : '';
    return text;
}

async function transcribeAudio(audio) {
    if (!audio || !audio.data) return { error: 'Áudio vazio' };
    const ai = await getAiSettings();
    const providers = providerOrder(ai);
    if (!providers.length) return { error: 'Coloque uma chave da Gemini ou da OpenAI em Recursos extras > IA' };
    const mimetype = audio.mimetype || 'audio/ogg';
    const errors = [];

    for (const provider of providers) {
        try {
            if (provider === 'gemini') {
                const text = await geminiGenerate(ai.geminiKey, [
                    { text: 'Transcreva este áudio palavra por palavra, no idioma em que foi falado. Responda só com a transcrição, sem comentários nem aspas.' },
                    { inline_data: { mime_type: mimetype, data: audio.data } }
                ]);
                return { text, provider: 'Gemini' };
            }

            const bytes = Uint8Array.from(atob(audio.data), c => c.charCodeAt(0));
            const extension = mimetype.includes('mpeg') ? 'mp3' : mimetype.includes('mp4') ? 'm4a' : 'ogg';
            let lastError = null;
            for (const model of OPENAI_TRANSCRIBE_MODELS) {
                const form = new FormData();
                form.append('file', new Blob([bytes], { type: mimetype }), 'audio.' + extension);
                form.append('model', model);
                const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
                    method: 'POST',
                    headers: { Authorization: 'Bearer ' + ai.openaiKey },
                    body: form
                });
                if (response.ok) {
                    const json = await response.json();
                    return { text: (json.text || '').trim(), provider: 'OpenAI' };
                }
                lastError = 'OpenAI: ' + await readError(response);
                // Modelo indisponível na conta: tenta o próximo
                if (response.status !== 404 && response.status !== 400) break;
            }
            throw new Error(lastError || 'OpenAI falhou');
        } catch (error) {
            errors.push(error.message);
        }
    }
    return { error: errors.join(' | ') };
}

async function translateWithAi(text, target) {
    if (!text) return { error: 'Mensagem sem texto' };
    const ai = await getAiSettings();
    const providers = providerOrder(ai);
    if (!providers.length) return { error: 'O Chrome não traduziu e não há chave de IA configurada' };
    const prompt = `Traduza a mensagem abaixo para o idioma de código "${target || 'pt'}". Responda só com a tradução.\n\n${text}`;
    const errors = [];
    for (const provider of providers) {
        try {
            if (provider === 'gemini') {
                return { text: await geminiGenerate(ai.geminiKey, [{ text: prompt }]) };
            }
            const response = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ai.openaiKey },
                body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'user', content: prompt }] })
            });
            if (!response.ok) throw new Error('OpenAI: ' + await readError(response));
            const json = await response.json();
            return { text: (json.choices[0].message.content || '').trim() };
        } catch (error) {
            errors.push(error.message);
        }
    }
    return { error: errors.join(' | ') };
}

// ---------- Recursos extras: lembretes das tarefas ----------

const TASK_ALARM = 'wfx-task:';

async function syncTaskAlarms(tasks) {
    const list = Array.isArray(tasks) ? tasks : [];
    const wanted = new Map(list.filter(t => !t.done && t.due && t.due > Date.now()).map(t => [TASK_ALARM + t.id, t.due]));
    const existing = await chrome.alarms.getAll();
    for (const alarm of existing) {
        if (alarm.name.startsWith(TASK_ALARM) && (!wanted.has(alarm.name) || Math.abs(alarm.scheduledTime - wanted.get(alarm.name)) > 1000)) {
            await chrome.alarms.clear(alarm.name);
        }
    }
    const current = new Set((await chrome.alarms.getAll()).map(a => a.name));
    for (const [name, when] of wanted) {
        if (!current.has(name)) chrome.alarms.create(name, { when });
    }
}

chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.wfxTasks) {
        syncTaskAlarms(changes.wfxTasks.newValue).catch(error => console.error('Task alarms:', error));
    }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (!alarm.name.startsWith(TASK_ALARM)) return;
    const id = alarm.name.slice(TASK_ALARM.length);
    const { wfxTasks = [] } = await chrome.storage.local.get('wfxTasks');
    const task = wfxTasks.find(t => t.id === id);
    if (!task || task.done) return;
    chrome.notifications.create(TASK_ALARM + id, {
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: 'Tarefa: ' + (task.chatName || 'WhatsApp'),
        message: task.text,
        priority: 2,
        requireInteraction: true
    });
});

chrome.notifications.onClicked.addListener(async (notificationId) => {
    if (!notificationId.startsWith(TASK_ALARM)) return;
    chrome.notifications.clear(notificationId);
    const id = notificationId.slice(TASK_ALARM.length);
    const { wfxTasks = [] } = await chrome.storage.local.get('wfxTasks');
    const task = wfxTasks.find(t => t.id === id);
    if (!task) return;
    try {
        await backgroundManager.executeScript({ type: 'open_chat', chatId: task.chatId });
    } catch (error) {
        await backgroundManager.openWhatsAppTab();
    }
});

// Initialize background manager
const backgroundManager = new WhatsAppBackgroundManager();
chrome.storage.local.get('wfxTasks').then(({ wfxTasks }) => syncTaskAlarms(wfxTasks)).catch(() => {});

// Handle side panel connections
if (chrome.runtime.onConnect) {
    chrome.runtime.onConnect.addListener((port) => {
        if (port.name === 'sidebar') {
            backgroundManager.handleSidePanelConnection(port);
        }
    });
}

// Export for testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = WhatsAppBackgroundManager;
}