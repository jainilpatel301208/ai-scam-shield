# AI Scam Shield — 5-Minute Live Demo Script & Pitch Outline

## Part 1: 5-Minute Live Demo Script (6 Verified Sample Inputs)

> All 6 sample inputs below have been verified directly against the AI Scam Shield backend scoring pipeline (`rule_engine` + `url_analyzer` + `risk_scoring`). Expect live LLM enrichment to preserve the exact `Dangerous` / `Suspicious` / `Safe` verdict bands when `GEMINI_API_KEY` or `OPENAI_API_KEY` is active.

| # | Category | Channel | Sample Input (Copy & Paste) | Verified Verdict & Score | Key Flags Demonstrated |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Scam #1** (Indian KYC Phishing) | **Message** | `URGENT: Your SBI bank account will be blocked today. Complete PAN KYC within 2 hours at https://sbi-kyc-update.xyz/login or share OTP.` | **Dangerous (`99/100`)** | Urgency, legal/account threat, KYC lure, OTP request, SBI impersonation, lookalike `.xyz` link |
| **2** | **Scam #2** (Digital Arrest Coercion) | **Message** | `CBI Cyber Crime Branch notice: An arrest warrant is issued in your courier narcotics case. Stay on the video call, do not tell anyone, and transfer Rs 25,000 fee via gift card immediately.` | **Dangerous (`96/100`)** | Fake CBI authority, arrest warrant intimidation, secrecy/isolation coercion, upfront fee via gift card |
| **3** | **Scam #3** (Community Blocklist URL) | **URL** | `https://ebill-disconnect-alert.xyz/pay` | **Dangerous (`99/100`)** | **`community_blocklist_match`** (`3` anonymized reports), suspicious `.xyz` TLD, hyphen spoof domain |
| **4** | **Borderline #4** (Shortened Urgent Link) | **Message** | `Courier update: Confirm your delivery slot urgently via https://bit.ly/parcel-rebook` | **Suspicious (`54/100`)** | Artificial urgency + hidden destination link shortener (`bit.ly`) without an explicit OTP/money demand |
| **5** | **Safe #5** (Real Bank Debit Alert) | **Message** | `Rs 1,250.00 debited from HDFC Bank A/c XX4821 via UPI txn 63491820. Available balance Rs 24,810.50. If not done by you call 18002026161.` | **Safe (`25/100`)** | Bank-alert false-positive guard recognizes no suspicious link/OTP request and caps score to `Safe` |
| **6** | **Safe #6** (Verified Official Site) | **URL** | `https://www.hdfcbank.com` | **Safe (`2/100`)** | Official brand allowlist + valid SSL + zero lexical red flags |

---

### Minute-by-Minute Walkthrough (5:00 Total)

#### `0:00 – 0:45` · Hook & Problem Statement (Home Page)
- Open `http://localhost:5173`.
- **Say**: *"Every day in India, people lose life savings to a single SMS, fake UPI collect QR, or 'digital arrest' video call. Traditional tools say 'Spam' with zero explanation—or cry wolf on real bank alerts. AI Scam Shield detects scams across text, links, emails, screenshots, QR codes, and call audio, explains every trigger in plain English or Hindi, and guides safe action."*
- Briefly switch `EN` → `हिंदी` in the top bar to show bilingual readiness, then switch back (or demo one scan in Hindi).

#### `0:45 – 1:45` · Live Scam Walkthrough & Explainability (**Scam #1** + **Scam #2**)
- Click **Analyze content** → paste **Scam #1** (`URGENT: Your SBI bank account...`).
- Click **Run inspection** → show the animated circular risk meter landing on **`99/100` (Dangerous — KYC fraud)**.
- Scroll to **Why is this risky?**: hover over the highlighted `https://sbi-kyc-update.xyz/login` and `OTP` marks to show plain-English tooltips.
- Scroll to **What should you do?**: highlight tailored **Don't / Do**, **Call 1930**, **cybercrime.gov.in**, and open **Family Protection Mode** to show a ready-to-send WhatsApp/Email warning alert.
- Optionally show **Scam #2** (Digital Arrest script) or mention the **Voice/Call** tab + India 15-Scam Knowledge Base card automatically attached below.

#### `1:45 – 2:30` · Community Defense & URL Analyzer (**Scam #3**)
- Navigate to **Report scam** → point out the **100% anonymized privacy guarantee** (only `scam_type`, normalized `domain`, and `date`—query params & OTPs stripped).
- Click **Scan URL** next to `ebill-disconnect-alert.xyz` (**Scam #3**).
- Show it lands on **`99/100` (Dangerous)** triggered by **`community_blocklist_match`**, proving crowd-sourced reports protect every future URL, screenshot, and QR scan.

#### `2:30 – 3:15` · Nuance & Low False Positives (**Borderline #4**, **Safe #5**, **Safe #6**)
- Run **Borderline #4** (`Courier update: Confirm your delivery slot urgently via https://bit.ly/parcel-rebook`): lands in **Amber `54/100` (Suspicious)** — *"We don't cry wolf with red panic on ambiguous shorteners; we advise verifying in the official app."*
- Run **Safe #5** (`Rs 1,250.00 debited from HDFC Bank...`) and **Safe #6** (`https://www.hdfcbank.com`): both return **Green `Safe` (`25/100` and `2/100`)**, demonstrating the bank-alert & official-domain false-positive controls (`4.00%` FPR across our 50-sample benchmark).

#### `3:15 – 4:15` · Multimodal Protection & Learn Hub (Screenshots, QR, Quiz)
- Open **Learn** → show **Scam of the Week**, the 4 geometric illustrated tips, the 10-question interactive quiz + *Empower Everyone* badge, and note that users can also scan screenshots (`Tesseract eng+hin+mar`), UPI QR traps (`upi://pay` collect warnings), and Chrome right-click links (**MV3 Extension**).

#### `4:15 – 5:00` · Evaluation Results & Closing
- Present the 50-sample benchmark metrics (**98.00% accuracy**, **96.15% precision**, **100.00% recall**, **4.00% false-positive rate**) and close on empowerment: *"Detect, Explain, and Prevent—so one verified scan protects an entire family."*

---

## Part 2: Pitch Outline

### 1. Problem
- Digital payments (UPI) and messaging apps have expanded rapidly faster than digital literacy, making India and emerging markets prime targets for KYC SMS phishing, UPI collect QR traps, electricity disconnection threats, and fake "digital arrest" video calls.
- Victims rarely fail because they lack antivirus software—they fail because urgency, fear, and fake authority bypass critical thinking, and existing spam filters give **no explanation** that teaches users what to look for next time.

### 2. Solution
- **AI Scam Shield** is an accessible, zero-friction web workspace, Chrome extension (MV3), and WhatsApp/Telegram bot webhook that inspects **6 everyday threat channels** (SMS/chat, URLs, raw emails, screenshots via EN/HI/MR OCR, UPI QR codes via upload/webcam, and voice call recordings via Whisper).
- Users receive a unified **`0–100` risk verdict**, exact inline highlighted triggers, a **15-scam India knowledge base match**, bilingual **English & Hindi** explanations, one-click **1930 / `cybercrime.gov.in`** actions, downloadable PDF reports, and **Family Protection Mode** to warn relatives immediately.

### 3. Differentiator (Explainability + Hybrid Precision)
- **Glass-Box Explainability Over Black-Box Scores**: Instead of returning an unexplained probability, AI Scam Shield pairs weighted rules (`55%`) with structured JSON LLM reasoning (`45%`), highlights exact words/URL segments (`@` tricks, `.xyz`/`.top` TLDs, typosquats, UPI pull requests), and translates technical indicators into jargon-free tooltips.
- **False-Positive Resilience**: Dedicated bank-alert and RBI OTP-delivery guards avoid false alarms on genuine debit SMS messages, reaching **98.00% accuracy, 100.00% recall, and 4.00% FPR** on our 50-sample benchmark.
- **Privacy by Architecture**: Uploaded images and audio are deleted immediately after processing, saved history masks OTPs/cards/phones locally, and community threat reports strip paths/PII to store only `(type, domain, date)`.

### 4. Impact
- **Protects Vulnerable Families**: Turns any tech-comfortable family member into a shield for parents and seniors via one-click **WhatsApp/Email Family Protection alerts** and Hindi support.
- **Collective Community Immunity**: Every anonymized domain report strengthens the live blocklist checked during URL, screenshot, and QR inspections.
- **Verified Educational Empowerment**: Combines reactive detection with proactive learning (*Scam of the Week* + 10-question interactive quiz + *Empower Everyone* badges) so users spot the next scam on their own.

### 5. Future Scope
- **Direct Telecom & Banking API Integrations**: Partner with CERT-In / Chakshu / NPCI advisories to ingest verified malicious VPAs and domains in real time.
- **Regional Voice & Vernacular Expansion**: Expand UI, rules, and voice/OCR coverage beyond English, Hindi, Hinglish, and Marathi to Tamil, Telugu, Bengali, Gujarati, and Kannada.
- **On-Device Privacy Mode**: Run quantized lightweight classifiers and OCR/QR decoding directly in mobile PWAs and the browser extension for offline SMS/link screening.
- **Real-Time Call Coercion Guard**: Opt-in local audio stream warnings that detect fake authority + secrecy + AnyDesk requests mid-call before money is transferred.
