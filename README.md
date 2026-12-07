# 🌙 Smart Auto Dark Mode

A lightweight, privacy-first browser extension (Manifest V3) that automatically gives every website a clean dark appearance—prioritizing native and framework dark modes first before applying a smart semantic dark theme without degrading image quality.

---

## ✨ How It Works (3-Layer Detection Engine)

Unlike basic CSS invert extensions that wash out colors, reduce image sharpness, and break complex layouts, **Smart Auto Dark Mode** uses a 3-step pipeline:

1. **Native Dark Mode First:** Spoofs `prefers-color-scheme: dark` at `document_start` so websites with built-in dark themes (YouTube, GitHub, Reddit, etc.) automatically load their official dark interface.
2. **Framework Auto-Activation:** Detects and triggers standard dark theme hooks (`html.dark`, `data-bs-theme="dark"`, `data-theme="dark"`) used by modern Vue, Element Plus, Tailwind CSS, and Bootstrap websites—verifying actual rendered brightness before keeping the change.
3. **Semantic Dark Theme Fallback:** For websites without any native dark mode, dynamically converts bright backgrounds and dark text into balanced dark surfaces while leaving `<img>`, `<video>`, `<canvas>`, and vibrant brand buttons 100% untouched.

---

## 🚀 Key Features

* **Per-Site Mode Control:** Switch any website between **Auto**, **Force Dark**, or **Off** directly from the popup.
* **Two Dark Surface Tones:** Choose between eye-friendly **Slate Dark** (`#121316`) and pure black **AMOLED** (`#000000`).
* **One-Click Site Reporting:** Built-in **"Report broken site"** button opens a pre-filled GitHub Issue with the current hostname and detection state.
* **Zero Tracking & 100% Local:** No external servers, no analytics, and no remote code. All preferences are stored locally via `chrome.storage.local`.

---

## 🛠️ Manual Installation (Developer Mode)

1. Download or clone this repository to your computer.
2. Open your Chromium-based browser (Chrome, Edge, Brave, Cốc Cốc) and navigate to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the project folder containing `manifest.json`.

---

## 📁 Project Structure

```text
smart-dark-mode/
├── icons/              # Extension icons (16x16, 48x48, 128x128)
├── manifest.json       # Manifest V3 configuration
├── spoof-dark.js       # Early prefers-color-scheme: dark injection (MAIN world)
├── content.js          # Brightness detection, framework probing & semantic dark engine
├── popup.html          # Extension popup UI
├── popup.js            # Popup controls & state synchronization
├── PRIVACY.md          # Privacy Policy
└── LICENSE             # MIT License
```

---

## 🔒 Privacy Policy

This extension does not collect, store, or transmit any user data or browsing history. Read the full [Privacy Policy](./PRIVACY.md) for details.

## 📄 License

Distributed under the [MIT License](./LICENSE).
