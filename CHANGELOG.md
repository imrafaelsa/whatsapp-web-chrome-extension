# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.4.0] - 2026-11-28

### Added
- **Recursos extras** inside WhatsApp Web (`wa-tools.js`, `wa-tools.css`, page side `wa-tools-page.js`), opened from a settings button in the folder bar, each item toggleable:
  - Message buttons on hover: like (👍 reaction), translate (Chrome built-in Translator API, AI key fallback), transcribe voice notes (Gemini or OpenAI with the user's key, sent from the background worker).
  - Chat header buttons: pin/unpin, mark read/unread, quick replies (inserted into the composer), task with Chrome reminder (`alarms` + notification that opens the chat), save contact (non-contacts), chat info (number, ID, wa.me link, participants).
  - Folder bar: start a chat with any number; download the open status (photo/video).
  - Private mode: blur names, photos, chat list previews, conversation and composer (unblur on hover); hide typing/recording (`WASmaxChatstateClientNotificationRPC`), view statuses and play voice notes privately, disable read receipts (`sendAggregateReceipts` read → read-self, as WhatsApp does when receipts are off), invisible mode (`sendAvailabilityRPC` available → unavailable), disable calls (`WAWebVoipGatingUtils`), restore deleted messages (snapshots before `change:type` → revoked, shown inside the bubble and listed in settings).
- `alarms` permission and host permissions for `generativelanguage.googleapis.com` and `api.openai.com` (only used when the user adds a key).

### Fixed
- Folder button: the chat title lost its `title` attribute in current WhatsApp Web; the fallback now reads `span[dir=auto]`.

### Docs
- README rewritten in English (`README.md`), Portuguese (`README.pt-BR.md`) and Spanish (`README.es.md`) with install and usage screenshots in `docs/images/` (Chrome's extensions page captured in each language; usage shots use fictional demo data).
- License corrected to Apache-2.0 in the README (the old text said MIT; `LICENSE` is Apache-2.0).
- Manifest description now describes the fork.

## [1.3.0] - 2026-11-28

### Added
- **Pastas dentro do WhatsApp Web** (`wa-folders.js`, `wa-folders.css`): a folder bar above the chat list; opening a folder replaces the list with that folder's groups (time, unread, open on click); folder button in the chat header to put the open group into folders or create a folder with it; right-click a folder to edit name/emoji or delete; follows WhatsApp's light/dark theme; floating panel fallback if the chat list (`#pane-side`) is not found.
- `get_active_chat` command and `active_chat` event in the page integration.

### Changed
- Folder data and rules moved to `folders-core.js`, shared by the side panel and the WhatsApp Web UI (same `chrome.storage.local` key, changes show up in both at once).
- On install/update, the content scripts are injected into WhatsApp Web tabs that are already open; on install a new WhatsApp tab is opened only if none exists (a second one disconnects the first).

## [1.2.0] - 2026-11-28

### Added
- **Pastas de grupos**: new "Pastas" side panel tab to group WhatsApp groups into folders with an editable name and emoji, open a group in WhatsApp Web with one click, live unread counts per folder, drag to reorder, and folders included in Export/Import.
- `get_groups` and `open_chat` commands in the page integration, plus live `groups_updated` events.

### Fixed
- Icons were SVG files saved as `.png`, so Chrome refused to load the extension; they are real PNGs now (`icons/icon.svg` keeps the source).
- Clicking the toolbar icon opened a popup whose script (`scripts/popup.js`) does not exist; it now opens the side panel.
- Side panel requests after the first one never resolved (port listener kept the first promise only).
- Content script never answered requests: the listener did not keep the channel open and response names did not match.
- Commands lost their parameters on the way to the page (`payload.data` was always undefined).
- The integration gave up if WhatsApp Web took more than 30 s to load, and could run twice after a re-injection.
- The service worker reopened WhatsApp Web on every restart and retried content-script injection forever; it now finds the existing tab and retries once (`scripting` permission added).
- The build skipped the side panel files.

## [1.1.0] - 2024-12-19

### 🚀 Major Improvements
- **Complete Architecture Overhaul**: Transformed from Node.js library to robust Chrome extension
- **Removed Puppeteer Dependencies**: Eliminated all CSP violations and external dependencies
- **Local Library Integration**: Packaged whatsapp-web.js library locally for direct WhatsApp Web access
- **Enhanced Error Handling**: Comprehensive error recovery and timeout mechanisms
- **Real-time Communication**: Live message synchronization between extension and WhatsApp Web

### ✨ New Features
- **Direct WhatsApp Web API Access**: Uses WhatsApp Web's internal APIs directly
- **Auto-Reply System**: Configurable automatic message responses with delay settings
- **Message Monitoring**: Real-time message tracking with keyword alerts
- **Contact Management**: Full contact list access and management
- **Chat Management**: Message history, read status, and chat organization
- **Cross-tab Support**: Works across multiple WhatsApp Web tabs
- **Desktop Notifications**: Chrome notification integration for important events

### 🔧 Technical Enhancements
- **Background Script**: Enhanced service worker with comprehensive event handling
- **Content Script**: Robust message relay system with error recovery
- **Inject Script**: Direct WhatsApp Web integration with full API access
- **Message Queuing**: Intelligent message queuing and timeout handling
- **State Management**: Real-time connection state monitoring
- **Settings Persistence**: Local storage for user preferences and settings

### 🛠️ Architecture Components
- **Background Script** (`background.js`): Manages extension state and communication
- **Content Script** (`content.js`): Injects and manages WhatsApp Web integration
- **Inject Script** (`inject.js`): Direct WhatsApp Web API access and utilities
- **WhatsApp Web.js Library** (`lib/`): Adapted library for Chrome extension context

### 🔒 Security & Privacy
- **Local Data Storage**: All data stays local, no external servers
- **Privacy Focused**: No cloud synchronization or data collection
- **Secure Communication**: Encrypted message logs and secure session management
- **Permission Management**: Minimal required permissions for functionality

### 📚 Documentation
- **Comprehensive README**: Detailed architecture and usage documentation
- **Installation Guide**: Clear setup instructions for different installation methods
- **Troubleshooting Section**: Helpful error resolution and common issues
- **API Documentation**: Complete reference for extension capabilities

### 🐛 Bug Fixes
- **CSP Violations**: Fixed all Content Security Policy violations
- **External Dependencies**: Removed reliance on CDN and external scripts
- **Connection Issues**: Improved error handling and reconnection logic
- **Message Handling**: Enhanced message parsing and serialization
- **Cross-browser Compatibility**: Optimized for Chrome extension environment

### 📦 Build System
- **Automated Build Process**: Streamlined build and packaging system
- **Version Management**: Proper semantic versioning and release management
- **Quality Assurance**: Build validation and error checking
- **Distribution Ready**: Chrome Web Store compatible packaging

### 🔄 Migration Notes
- **From Node.js to Chrome Extension**: Complete platform migration
- **API Changes**: Updated all API endpoints and communication patterns
- **Configuration Updates**: New settings and preferences system
- **Installation Process**: New installation methods and requirements

## [1.0.0] - 2024-12-18

### 🎉 Initial Release
- **Basic Chrome Extension Structure**: Foundation for WhatsApp Web integration
- **Core Functionality**: Basic message handling and contact management
- **Extension Framework**: Manifest V3 compliant Chrome extension
- **Documentation**: Initial README and setup instructions

---

## Version History

### v1.1.0 (Current)
- **Major Release**: Complete architecture overhaul and feature enhancement
- **Stable**: Production-ready Chrome extension with robust error handling
- **Documented**: Comprehensive documentation and usage guides

### v1.0.0 (Previous)
- **Initial Release**: Basic Chrome extension framework
- **Foundation**: Core structure and basic functionality
- **Experimental**: Early development version

---

## Future Roadmap

### Planned Features
- **Chrome Web Store Release**: Official store publication
- **Advanced Automation**: Scheduled messages and complex workflows
- **Media Management**: Enhanced media file handling and organization
- **Group Management**: Advanced group administration features
- **Analytics Dashboard**: Message statistics and usage analytics
- **Backup & Sync**: Optional cloud backup and synchronization
- **Multi-language Support**: Internationalization and localization
- **Mobile Companion**: Mobile app integration and synchronization

### Technical Improvements
- **Performance Optimization**: Enhanced speed and efficiency
- **Memory Management**: Improved resource usage and cleanup
- **Security Enhancements**: Additional security measures and validation
- **API Extensions**: Additional WhatsApp Web API integrations
- **Testing Framework**: Comprehensive automated testing suite
- **CI/CD Pipeline**: Automated build and deployment processes

---

## Contributing

We welcome contributions! Please see our [Contributing Guidelines](CONTRIBUTING.md) for details.

## Support

For support and questions:
- **Issues**: [GitHub Issues](https://github.com/bioenable/whatsapp-web-chrome-extension/issues)
- **Discussions**: [GitHub Discussions](https://github.com/bioenable/whatsapp-web-chrome-extension/discussions)
- **Email**: support@bioenable.com

---

*This changelog follows the [Keep a Changelog](https://keepachangelog.com/) format and is maintained by the development team.*