// WhatsApp Web.js Manager - Enhanced Content Script
// This script runs on WhatsApp Web pages to provide integration

(function() {
    'use strict';

    let injectScriptLoaded = false;
    let messageQueue = [];
    let isExtensionContextValid = true;

    // Check if extension context is still valid
    function checkExtensionContext() {
        try {
            // Try to access chrome.runtime to check if context is valid
            if (chrome.runtime && chrome.runtime.id) {
                return true;
            }
        } catch (error) {
            console.warn('Extension context invalidated:', error);
            isExtensionContextValid = false;
            return false;
        }
        return true;
    }

    // Inject the main script into the page context
    function injectScript() {
        if (injectScriptLoaded) return;

        const script = document.createElement('script');
        script.src = chrome.runtime.getURL('inject.js');
        script.onload = function() {
            this.remove();
            injectScriptLoaded = true;
            console.log('WhatsApp Web.js Manager inject script loaded');

            // Recursos extras (botões e modo privado) também rodam no contexto da página
            const tools = document.createElement('script');
            tools.src = chrome.runtime.getURL('wa-tools-page.js');
            tools.onload = function() { this.remove(); };
            (document.head || document.documentElement).appendChild(tools);

            // Process any queued messages
            while (messageQueue.length > 0) {
                const message = messageQueue.shift();
                window.postMessage({
                    type: 'FROM_EXTENSION',
                    payload: message
                }, '*');
            }
        };
        script.onerror = function() {
            console.error('Failed to load inject script');
            sendToBackground({
                action: 'whatsapp_event',
                data: {
                    type: 'integration_failed',
                    data: { error: 'Failed to load inject script' }
                }
            });
        };
        (document.head || document.documentElement).appendChild(script);
    }

    // Safe function to send messages to background script
    function sendToBackground(message) {
        if (!checkExtensionContext()) {
            console.warn('Cannot send message - extension context invalid');
            return;
        }

        try {
            chrome.runtime.sendMessage(message).catch(error => {
                console.error('Failed to send message to background script:', error);
                // Don't mark context as invalid for communication errors
                // as they might be temporary
            });
        } catch (error) {
            console.error('Error sending message to background script:', error);
            if (error.message.includes('Extension context invalidated')) {
                isExtensionContextValid = false;
            }
        }
    }

    // Communication bridge between injected script and extension
    window.addEventListener('message', function(event) {
        // Only accept messages from same origin
        if (event.source !== window) return;

        if (event.data.type && event.data.type === 'FROM_INJECT_SCRIPT') {
            // Answers to the folders UI inside WhatsApp Web (wa-folders.js) stay in the page
            const payload = event.data.payload;
            if (payload && typeof payload.requestId === 'string' && payload.requestId.startsWith('local_')) {
                return;
            }
            // Forward to background script
            sendToBackground({
                action: 'whatsapp_event',
                data: event.data.payload
            });
        }
    });

    // Response event names sent by inject.js for commands that don't echo a requestId
    const LEGACY_RESPONSE_TYPES = {
        get_contacts: 'contacts_data',
        get_chats: 'chats_data',
        get_messages: 'messages_data',
        send_message: 'message_sent',
        send_message_to_user: 'message_sent',
        get_chat: 'chat_data',
        get_contact: 'contact_data',
        mark_as_read: 'mark_as_read_result',
        get_connection_state: 'connection_state'
    };

    let requestCounter = 0;

    // Listen for messages from extension
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (!message || message.action !== 'execute_script') {
            return false;
        }

        if (!checkExtensionContext()) {
            sendResponse({ success: false, error: 'Extension context invalid' });
            return false;
        }

        if (!injectScriptLoaded) {
            sendResponse({
                success: false,
                error: 'WhatsApp Web integration not ready yet'
            });
            return false;
        }

        const command = message.data || {};
        const requestId = 'req_' + Date.now().toString(36) + '_' + (++requestCounter);
        const legacyType = LEGACY_RESPONSE_TYPES[command.type];
        let finished = false;

        const finish = (data) => {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            window.removeEventListener('message', responseListener);
            sendResponse(data);
        };

        const responseListener = (event) => {
            if (event.source !== window || !event.data || event.data.type !== 'FROM_INJECT_SCRIPT') return;
            const payload = event.data.payload || {};
            const matches = payload.requestId
                ? payload.requestId === requestId
                : Boolean(legacyType) && payload.type === legacyType;
            if (matches) {
                finish(payload.data);
            }
        };

        const timer = setTimeout(() => {
            finish({ success: false, error: 'No response from WhatsApp Web' });
        }, 15000);

        window.addEventListener('message', responseListener);
        window.postMessage({
            type: 'FROM_EXTENSION',
            payload: Object.assign({}, command, { requestId })
        }, '*');

        // Keep the channel open: the answer arrives asynchronously from the page.
        return true;
    });

    // Inject script when page loads
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', injectScript);
    } else {
        injectScript();
    }

    // Also inject when page is updated (for SPA navigation)
    let lastUrl = location.href;
    new MutationObserver(() => {
        const url = location.href;
        if (url !== lastUrl) {
            lastUrl = url;
            injectScriptLoaded = false;
            injectScript();
        }
    }).observe(document, { subtree: true, childList: true });

    // Periodic context check
    setInterval(() => {
        checkExtensionContext();
    }, 5000);

    console.log('WhatsApp Web.js Manager content script loaded');
})();