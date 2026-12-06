# AI Scam Shield — Detect, Explain & Prevent Digital Scams

AI Scam Shield is a privacy-first, multilingual digital safety platform that helps everyday users detect scams **before** they click, reply, scan a QR code, or share an OTP—while explaining every red flag in plain English and Hindi.

---

## The Problem

Digital fraud across SMS, WhatsApp, email, spoofed links, UPI QR codes, and "digital arrest" video calls relies on urgency, authority impersonation, and technical obfuscation (typosquatted domains, hidden `@` redirects, UPI collect requests). Existing security tools either:
- Output opaque black-box verdicts (*"Blocked"* or *"Spam"*) without teaching users **why** a message is dangerous,
- Miss India-specific Hinglish/Devanagari lures (`khata band`, `bijli kat`, KYC threats, UPI collect traps), or
- Over-flag genuine bank debit/OTP notifications, training users to ignore warnings.

**AI Scam Shield bridges detection with plain-language education and immediate prevention.**

---

## Core Features

- **Six Inspection Channels**:
  - **Message**: Detects phishing, OTP/PIN/CVV requests, KYC lures, urgency pressure, and gift card/crypto demands in English, Hindi, and Hinglish.
  - **URL / Website**: Runs static lexical checks (brand lookalikes, typosquatting, `@` tricks, raw IPs, high-risk TLDs, shorteners), safe SSRF-guarded WHOIS age, SSL verification, redirect chain checks, and **Community Blocklist** lookup.
  - **Email**: Parses raw RFC 822 headers (`From` vs `Reply-To` mismatch, `SPF`/`DKIM`/`DMARC` failures, display-name spoofing, anchor text mismatch, double-extension attachments).
  - **Screenshot OCR**: Drag-and-drop image scan using Tesseract OCR (`eng+hin+mar` / Google Vision fallback), automatically extracting text and scanning embedded URLs before immediately deleting the file.
  - **QR Code Scanner**: Upload QR images or use live webcam scanning (`jsQR` / `zxing-cpp`) to classify URL, plain text, or `upi://pay` links—flagging **UPI collect requests** and traps where scanning asks you to pay when expecting money.
  - **Voice / Call Inspector**: Transcribes call recordings via Whisper (`HI`/`MR`/`EN`) and flags social-engineering patterns (fake CBI/police authority, threats of arrest, stay-on-call coercion, `AnyDesk`/`TeamViewer` demands, and secrecy isolation).
- **Explainable Risk Dashboard**:
  - Animated `0–100` circular risk gauge (`Safe` 0–30, `Suspicious` 31–69, `Dangerous` 70–100) blending deterministic rule scores (55%) with strict JSON LLM reasoning (45%) and false-positive guards.
  - **"Why is this risky?" Panel**: Highlights exact matched words/URL segments inline with severity-coded red-flag cards and jargon-free hover tooltips.
- **Immediate Action, Family Protection & Reporting**:
  - Tailored **Do / Don't** steps, **Safe alternative**, quick buttons for **cybercrime.gov.in**, **1930 helpline**, **Download PDF report**, and **Family Protection Mode** (pre-written warning summary via **WhatsApp** or **Email**).
  - **Report a Scam & Community Blocklist**: Anonymized reporting storing strictly `(scam_type, normalized_domain, UTC date)` that immediately updates URL analyzer checks.
- **Learning & Bilingual Accessibility**:
  - Interactive **Learn Hub** (*Scam of the Week*, illustrated safety habits, 10-question **Scam or Safe** quiz with unlockable badges including *Empower Everyone*, and searchable **15 Common India-Specific Scams** knowledge base).
  - Full UI + backend detection & explanation support in **English** and **Hindi (`EN` / `हिंदी`)**.
- **Omnichannel Browser & Messaging Extensions**:
  - **Chrome Extension (Manifest V3)** adding right-click **"Check with AI Scam Shield"** on links and selected text (`chrome-extension/`).
  - **Telegram & WhatsApp Bot Webhooks** (`/api/webhooks/telegram`, `/api/webhooks/whatsapp`) returning concise verdicts and advice to forwarded messages.

---

## System Architecture

```mermaid
flowchart TD
    User["Web App (React + Vite) / Chrome Extension MV3 / WhatsApp & Telegram"]
    API["FastAPI Backend + Security Middleware\n(Rate Limiting · API Key Guard · Input Sanitization · CORS)"]
    Channels["Channel Processors\nMessage Rules · URL/WHOIS/SSL · Email Parser · Tesseract OCR · QR/UPI · Whisper Audio"]
    Intel["Shared Intelligence\nCommunity Blocklist (JSON) · 15-Scam India KB · EN/HI/Hinglish Patterns"]
    LLM["LLM JSON Engine\n(Gemini / OpenAI + Prompt-Injection Guard + Deterministic Fallback)"]
    Score["Weighted Risk Scoring & False-Positive Guard (0-100)\nSafe (0-30) · Suspicious (31-69) · Dangerous (70-100)"]
    Output["Explainable Response\nRed-Flag Snippets · Tailored Do/Don't · PDF Report · Family Alert"]

    User --> API
    API --> Channels
    Channels --> Intel
    Channels --> LLM
    Intel --> Score
    LLM --> Score
    Score --> Output
    Output --> User
```

---

## Benchmark Evaluation (50 Labeled Samples)

Evaluated deterministically across 50 labeled inputs (`25` scam, `25` safe) using offline/fallback scoring (`backend/tests/data/labeled_scam_dataset_50.json`, executed via `pytest -v -s`):

| Evaluation Slice | Samples (Scam / Safe) | TP | FP | TN | FN | Accuracy | Precision | Recall | False Positive Rate | F1 Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Overall (All 50 Samples)** | **50 (25 / 25)** | **25** | **1** | **24** | **0** | **98.00%** | **96.15%** | **100.00%** | **4.00%** | **98.04%** |
| Message Channel (EN/HI/Hinglish) | 36 (18 / 18) | 18 | 1 | 17 | 0 | 97.22% | 94.74% | 100.00% | 5.56% | 97.30% |
| URL & Community Blocklist Channel | 14 (7 / 7) | 7 | 0 | 7 | 0 | 100.00% | 100.00% | 100.00% | 0.00% | 100.00% |

---

## Application Views & Screenshots

| View | Route / Component | What It Shows |
| :--- | :--- | :--- |
| **Threat Console & Home** | [HomePage.jsx](file:///Users/jainil.30/Downloads/Ai%20scam%20Shileld/frontend/src/pages/HomePage.jsx) | Interactive glyph shield hero, channel overview (`Messages`, `Emails`, `Websites`, `Screenshots`), and live threat preview |
| **6-Channel Analyzer** | [AnalyzePage.jsx](file:///Users/jainil.30/Downloads/Ai%20scam%20Shileld/frontend/src/pages/AnalyzePage.jsx) | Tabbed analyzer for Message, Email, URL, Screenshot OCR, QR/Webcam UPI check, and Voice/Call recording |
| **Explainable Results** | [ResultsPage.jsx](file:///Users/jainil.30/Downloads/Ai%20scam%20Shileld/frontend/src/pages/ResultsPage.jsx) | Animated `0–100` risk ring, highlighted trigger spans, plain-language tooltips, tailored guidance, Family Protection share, and PDF export |
| **Report & Blocklist** | [ReportPage.jsx](file:///Users/jainil.30/Downloads/Ai%20scam%20Shileld/frontend/src/pages/ReportPage.jsx) | Anonymized `(scam_type, domain, date)` submission form and live searchable community blocklist |
| **Learn & Quiz Hub** | [LearnPage.jsx](file:///Users/jainil.30/Downloads/Ai%20scam%20Shileld/frontend/src/pages/LearnPage.jsx) | *Scam of the Week*, 4 illustrated SVG tips, 10-question interactive quiz with badges, and 15-scam India directory |
| **Chrome Extension** | [popup.html](file:///Users/jainil.30/Downloads/Ai%20scam%20Shileld/chrome-extension/popup.html) | MV3 right-click *"Check with AI Scam Shield"* context menu + risk badge popup |

> To include captured UI screenshots in documentation or slides, run the local servers, open `http://localhost:5173`, and save PNG captures into `docs/screenshots/`.

---

## Tech Stack

- **Frontend**: React 19, Vite 7, Tailwind CSS v4, Lucide Icons, `jsQR` (webcam QR decoding), `jsPDF` (PDF inspection reports)
- **Backend**: Python 3.12, FastAPI, Pydantic v2, `httpx`, `pytesseract` + Tesseract (`eng`, `hin`, `mar`), `zxing-cpp`, `Pillow`
- **AI & Intelligence**: Gemini / OpenAI strict JSON schema integration with prompt-injection sanitization and deterministic rule-based fallback
- **Security**: Sliding-window rate limiting, Unicode NFKC + zero-width sanitization, SSRF private-IP block on URL/redirect probes, optional `X-API-Key` auth, strict CORS
- **Extensions & Bots**: Chrome Extension Manifest V3, Telegram Bot API webhook, Twilio / Meta WhatsApp Cloud webhook
- **Testing & Deploy**: `pytest`, Docker & Docker Compose, Render, Railway, Vercel

---

## Local Setup

### 1. Configure Environment
```bash
cp .env.example .env
# Optional: set GEMINI_API_KEY or OPENAI_API_KEY for live LLM explanations
```

### 2. Start the Backend (FastAPI)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
API docs: `http://localhost:8000/docs` · Health check: `http://localhost:8000/health`

### 3. Start the Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Web app: `http://localhost:5173`

### 4. Load the Chrome Extension (Optional)
1. Keep the backend running on port `8000`.
2. Open `chrome://extensions`, toggle **Developer mode**, click **Load unpacked**, and select `chrome-extension/`.
3. Highlight any text or right-click any link and choose **Check with AI Scam Shield**.

### 5. Run Tests & Benchmark
```bash
cd backend
.venv/bin/python -m pytest -v -s
```

---

## Docker & Cloud Deployment

### Run Everything with Docker Compose
```bash
docker compose up --build
```
- Frontend served on `http://localhost:5173`
- Backend API served on `http://localhost:8000`

### Deploy Backend on Render
1. Push this repository to GitHub/GitLab.
2. On [Render](https://render.com), choose **New → Blueprint** and select this repo (configured via [render.yaml](file:///Users/jainil.30/Downloads/Ai%20scam%20Shileld/render.yaml) using [backend/Dockerfile](file:///Users/jainil.30/Downloads/Ai%20scam%20Shileld/backend/Dockerfile)).
3. Set `FRONTEND_URL` and `CORS_ALLOWED_ORIGINS` to your deployed Vercel URL, plus optional `GEMINI_API_KEY` / `APP_API_KEY`.

### Deploy Backend on Railway
1. Create a new Railway project from GitHub and point it to the repo root (configured via [backend/railway.json](file:///Users/jainil.30/Downloads/Ai%20scam%20Shileld/backend/railway.json) and [backend/Dockerfile](file:///Users/jainil.30/Downloads/Ai%20scam%20Shileld/backend/Dockerfile)).
2. Add environment variables (`FRONTEND_URL`, `CORS_ALLOWED_ORIGINS`, `GEMINI_API_KEY`). Railway automatically injects `PORT`.

### Deploy Frontend on Vercel
1. Import the repo into [Vercel](https://vercel.com) and set **Root Directory** to `frontend` ([frontend/vercel.json](file:///Users/jainil.30/Downloads/Ai%20scam%20Shileld/frontend/vercel.json) is preconfigured for Vite + SPA rewrites).
2. Add environment variable `VITE_API_BASE_URL=https://<your-render-or-railway-api-url>`.
3. Deploy and copy the resulting `https://*.vercel.app` URL back into the backend's `FRONTEND_URL` and `CORS_ALLOWED_ORIGINS`.
