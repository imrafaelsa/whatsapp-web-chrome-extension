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
                    files: ['wa-folders.css']
                });
                await chrome.scripting.executeScript({
                    target: { tabId },
                    files: ['content.js', 'folders-core.js', 'wa-folders.js']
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

// Initialize background manager
const backgroundManager = new WhatsAppBackgroundManager();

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