# 🌙 Smart Auto Dark Mode

[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-Install_Extension-10b981?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/smart-auto-dark-mode/oibofflkdjlcdpjihiecaeljkbnljnfj)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-38bdf8?style=for-the-badge)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![License: MIT](https://img.shields.io/badge/License-MIT-facc15?style=for-the-badge)](./LICENSE)

A lightweight, privacy-first browser extension (Manifest V3) that automatically gives every website a clean dark appearance—prioritizing native and framework dark modes first before applying a smart semantic dark theme without degrading image quality.

---

## ✨ How It Works (3-Layer Detection Engine)

Unlike basic CSS invert extensions that wash out colors, reduce image sharpness, and break complex layouts, **Smart Auto Dark Mode** uses a fast 3-step pipeline:

1. **Native Dark Mode First:** Spoofs `prefers-color-scheme: dark` at `document_start` so websites with built-in dark themes (YouTube, GitHub, etc.) automatically load their official dark interface with zero white flash.
2. **Framework Auto-Activation:** Detects and triggers standard dark theme hooks (`html.dark`, `theme-dark`, `data-bs-theme="dark"`, `data-theme="dark"`, and Wikipedia's `skin-theme-clientpref-night`) used by modern Vue, Tailwind CSS, Bootstrap, Reddit, and MediaWiki websites—verifying actual rendered brightness before keeping the change.
3. **Semantic Dark Theme Fallback:** For websites without any native dark mode, dynamically converts bright backgrounds, light CSS gradients, Shadow DOM components, and frosted-glass (`backdrop-filter`) navbars into balanced dark surfaces while leaving `<img>`, `<video>`, `<canvas>`, and vibrant brand buttons 100% untouched.

---

## 🚀 Key Features

* **Zero-Flash Page Loads:** Eliminates bright white flashes when reloading pages or opening links in new tabs.
* **All Sites or Selected Sites (Whitelist Mode):** Choose whether to apply dark mode across all websites or only on specific sites you hand-pick.
* **Three Curated Dark Palettes:** Switch between balanced **Slate** (`#121316`), eye-soothing **Warm** (`#161310`) for late-night reading, and pure black **AMOLED** (`#000000`).
* **Smart Web App Exclusions:** Automatically yields to built-in account themes on major web apps (Facebook, Messenger, Google Docs/Sheets/Slides, Figma, Notion, Canva) while still allowing manual **Force** override.
* **Instant Keyboard Shortcut:** Press `Alt + Shift + D` anytime to toggle dark mode for the current website without opening the popup.
* **Bilingual UI & One-Click Reporting:** Automatically adapts to your browser language with an instant **EN / VI** switcher and a built-in **"Report site"** button for pre-filled GitHub issues.
* **Zero Tracking & 100% Local:** No external servers, no analytics, and no remote code.

---

## 📦 Installation

### Option 1: Chrome Web Store (Recommended)
1. Visit the **[Smart Auto Dark Mode page on Chrome Web Store](https://chromewebstore.google.com/detail/smart-auto-dark-mode/oibofflkdjlcdpjihiecaeljkbnljnfj)**.
2. Click **Add to Chrome** to install and receive automatic updates.

### Option 2: Manual Installation (Developer Mode)
1. Download or clone this repository to your computer.
2. Open your Chromium-based browser (Chrome, Edge, Brave, Cốc Cốc) and navigate to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the project folder containing `manifest.json`.

---

## 📁 Project Structure

```text
smart-dark-mode/
├── icons/              # Extension icons (16x16, 48x48, 128x128)
├── manifest.json       # Manifest V3 configuration & keyboard shortcut bindings
├── background.js       # Service worker for Alt+Shift+D quick toggle
├── spoof-dark.js       # Early prefers-color-scheme: dark & zero-flash veil (MAIN world)
├── content.js          # Brightness detection, framework probing & semantic dark engine
├── popup.html          # Bento-style extension popup UI
├── popup.js            # Popup controls, i18n (EN/VI) & state synchronization
├── PRIVACY.md          # Privacy Policy
└── LICENSE             # MIT License
```

---

## 🔒 Privacy Policy

This extension does not collect, store, or transmit any user data or browsing history. Read the full [Privacy Policy](./PRIVACY.md) for details.

## 📄 License

Distributed under the [MIT License](./LICENSE).
