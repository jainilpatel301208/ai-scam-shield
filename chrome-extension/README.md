# AI Scam Shield — Chrome Extension (Manifest V3)

Right-click any selected text or hyperlink on any webpage and select **Check with AI Scam Shield** to get an instant risk score (`0-100`), risk badge (`Safe` / `Suspicious` / `Dangerous`), red flags, and recommended safety actions powered by the FastAPI backend.

## Features
- **Context Menu Integration**: Adds `Check with AI Scam Shield` to right-click menus for text selections and links.
- **Toolbar Risk Badge**: Updates the extension icon badge with the live `0-100` risk score in green, amber, or red.
- **Instant Risk Popup**: Automatically opens a dark-mode risk breakdown popup showing the verdict, explanation, red flags, and next steps, with English & Hindi (`EN | हिंदी`) toggle.
- **Active Tab & Blocklist Support**: One-click scan for the current tab URL and one-click anonymized reporting of suspicious domains to `/api/reports`.

## Install Unpacked in Chrome
1. Start the AI Scam Shield backend server (`uvicorn main:app --reload` in `backend/` on port `8000`).
2. Open `chrome://extensions` in Google Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select this `chrome-extension/` folder.
