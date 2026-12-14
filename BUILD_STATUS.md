# DoseBridge — Build Status & Engineering Audit Report

> **Non-Clinical Prototype Notice:** DoseBridge is a prototype medication accessibility platform operating exclusively on fictional prescriptions and demonstration patient profiles. It is not a certified medical device, pharmacy system, or substitute for licensed clinical oversight.

---

## 1. Implemented Features

- **Four Interconnected Workspaces (`Patient`, `Family`, `Live Demo`, `Support`)**:
  - **Patient Voice Assistant Experience**: Zero visible text and zero visible numerals inside the medication plan canvas; prominent animated **Voice Assistant Orb** (`idle` / `listening` / `processing` / `speaking` / `blocked`), **Audio-First 4-Quadrant Screenless Mode** for blind patients, Tamil and English speech synthesis + Web Audio chimes + haptic cues, keyboard navigation (`ArrowLeft` / `ArrowRight`), duplicate-intake protection, camera package identification modal, and 8-barrier teach-back recovery.
  - **Family & Caregiver Workspace**: Independent onboarding without pharmacy registration, 3 demonstration patient profiles (*Lakshmi Narayanan*, *Arthur Pendelton*, *Meera Krishnan*), prescription image/PDF upload with structured extraction & manual entry, approved daily schedule with explicit *Reported Intake* framing, proactive event scheduler, Adaption policy & JSONL/CSV dataset viewer, Caregiver OTP login separated from explicit patient consent, and Supabase/localStorage persistence sync.
  - **Live Demo & Adaptive Intelligence Studio (`/src/components/DemoWorkspace.tsx`)**: Interactive runner for all 6 live scenarios (Tamil non-reader, temporary post-cataract low vision, completely blind audio-first, unidentifiable newly delivered package, repeated misunderstanding -> teach-back failure -> method pivot -> memory update, and unresponsive reminder -> follow-up escalation), real-time **Task-Level Accessibility Map & Assistance Memory Timeline**, and **"Same Verified Prescription, Different Patient Experiences"** cross-profile comparison.
  - **Support Workspace (`/src/components/SupportWorkspace.tsx`)**: Side-by-side Rx image/PDF verification queue, incomplete clinical field validation blocking premature publishing, package photo and tactile symbol assignment, open escalation ticket resolution, live Backend Integration Readiness Matrix, Browser Speech & Mic diagnostics, and Notification Delivery Log.
- **Theme & Accessibility Modes**: Full Light Mode, Dark Mode (`html.dark` + semantic CSS tokens), and 21:1 High-Contrast Accessibility Mode (`html.a11y-high-contrast`) + Large Text scaling (`html.a11y-large-text`), respecting `prefers-reduced-motion`.
- **Resilient Media & Network Recovery**: All medicine package photos render via `<PackagePhoto />` (`referrerPolicy="no-referrer"` + automatic `<PillGraphic />` SVG fallback on error); client requests enforce `AbortController` timeouts (`6s–25s`) with retry controls on failure; server Rx/package uploads enforce MIME validation and a `9 MB` payload cap.

---

## 2. Verified Working Integrations & Fallback Behavior

Verified against the running Express + Vite server (`http://127.0.0.1:3000`):

| Integration | Verification Status | Behavior in Verified Environment |
| --- | --- | --- |
| **Gemini Server API (`@google/genai`, `gemini-4-hydrogen`)** | **Configured (`GEMINI_API_KEY` active)** | Server-side Rx image/PDF extraction, package OCR candidate ID, and 10-tool agent verified. Crisp single-intent voice commands (`I took my medicine`, `next dose`, Tamil quantity questions) execute via deterministic fast-path (`deterministic-fastpath`) without unnecessary LLM latency; complex turns route through Gemini with timeout/retry and deterministic fallback. |
| **Adaption Policy & Synthetic Dataset** | **Verified (15 rows, 10 categories)** | `/api/adaption/policy`, `/api/adaption/dataset?format=jsonl`, and `?format=csv` return 15 reviewed EN/TA/mixed examples; uses deterministic barrier-to-assistance policy fallback when `ADAPTION_POLICY_ENDPOINT` is not set. |
| **Node.js Proactive Scheduler** | **Verified Running** | Background scheduler ticks continuously, synchronizes events (`/api/scheduler/sync`), handles reminders (`/api/scheduler/trigger-reminder`), escalates unconfirmed doses (`/api/scheduler/simulate-escalation`), and confirms intake (`/api/scheduler/confirm`). |
| **ElevenLabs Neural Voice (TTS/STT/Agent)** | **Graceful Fallback Verified (HTTP 503)** | `ELEVENLABS_API_KEY` was not configured in this environment; `/api/voice/tts` and `/api/voice/stt` cleanly return HTTP `503` (`ELEVENLABS_UNCONFIGURED`), and the client automatically falls back to Browser Web Speech synthesis/recognition. |
| **Supabase Auth (OTP + Consent) & Sync** | **Local Demo Mode Verified** | Without `SUPABASE_URL` / keys, `/api/auth/otp-request` returns demo OTP `123456`, `/api/auth/otp-verify` keeps `otpVerifiedOnly: true` and `caregiverAuthorized: false` until `/api/auth/grant-consent` explicitly records patient authorization, and workspace state persists in `localStorage`. |
| **Twilio Telephony / SMS / WhatsApp** | **Simulated Demo Mode Verified** | Without Twilio credentials, escalations record explicit `simulated_demo` notification payloads rather than claiming real carrier delivery. |

---

## 3. Required Environment Variables & Credentials

All secrets remain server-side only (`.env` is gitignored; see `.env.example`):

- `GEMINI_API_KEY` — Enables live Gemini vision extraction, package OCR candidate matching, and multi-turn tool calling.
- `ELEVENLABS_API_KEY`, `ELEVENLABS_ENGLISH_VOICE_ID`, `ELEVENLABS_TAMIL_VOICE_ID`, `ELEVENLABS_AGENT_ID` — Enables neural TTS with server caching, Scribe STT, and conversational voice agent sessions.
- `ADAPTION_POLICY_ENDPOINT`, `ADAPTION_API_KEY` — Enables external Barrier-to-Assistance policy inference.
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — Enables real email OTP login, `caregiver_authorizations` consent checks, and cloud workspace snapshot sync.
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, `TWILIO_WHATSAPP_FROM` — Enables real caregiver voice, SMS, and WhatsApp alerts.

---

## 4. Explicitly Simulated Behavior

- **Prescription Approval Sign-Off**: Support Workspace verification simulates clinical review (`Verified via Support Workspace (Simulated)`) on fictional prescriptions.
- **Unconfigured Outreach & Calls**: Without Twilio credentials, caregiver telephone calls, SMS, and WhatsApp dispatches are explicitly marked `simulated_demo` / `[Simulated]`.
- **Self-Reported Intake vs. Ingestion**: Confirmations log patient- or caregiver-reported intake, never clinically verified ingestion; unanswered reminders transition to `unconfirmed` / `escalated`, never assumed missed.
- **Package OCR Identification**: Camera/Gemini package scans act strictly as candidate identification aids requiring visual/tactile confirmation or Support review.

---

## 5. Known Limitations

- **Browser Speech Dependencies**: When `ELEVENLABS_API_KEY` is unconfigured, Tamil (`ta-IN`) spoken clarity and `SpeechRecognition` depend on voices and speech APIs installed on the user's OS/browser.
- **In-Memory Server Scheduler**: Server-side scheduler event/notification snapshots reside in Node process memory (unless paired with Supabase sync on the client) and reset if the Node process restarts.
- **No Automated Headless Browser E2E Suite**: Type-check, production build, server syntax check, `npm audit`, and automated HTTP API verification tests ran directly against the live Node server; UI layout/responsiveness across Dark/High-Contrast modes was audited directly in component code.

---

## 6. Verification Results (Latest Run)

- `npx tsc --noEmit` (`npm run lint`): **Passed (0 errors)**
- `npm run build` (`vite build`): **Passed**
- `node --check server.ts server/*.ts`: **Passed**
- `npm audit --omit=dev --audit-level=high`: **0 vulnerabilities found**
- Live HTTP API Verification Script against `http://127.0.0.1:3000`: **8/8 test groups passed** (health & integration matrix, Rx 400 validation + unclear field non-invention, package 400 validation, fast-path agent confirmation + duplicate guard + Tamil barrier teach-back + voice navigation, Adaption 15-row JSONL/CSV export, OTP vs explicit caregiver consent isolation, scheduler reminder -> escalation lifecycle, ElevenLabs 503 graceful fallback).
- Secret scan on `dist/`: **No API keys or secrets bundled into client build.**

---

## 7. Local Execution & Deployment Instructions

```bash
# Install dependencies
npm install

# Configure optional environment variables
cp .env.example .env

# Run locally (Express + Vite on http://localhost:3000)
npm run dev

# Type-check and build for production
npm run lint
npm run build

# Start production server (serves dist/ and /api/* on PORT, default 3000)
NODE_ENV=production npm start
```

- **Supabase Migration**: Execute `/supabase/migrations/001_dosebridge_schema.sql` in the Supabase SQL Editor before enabling Supabase credentials (see `/supabase/README.md`).
- **Hosting**: Ready for standard Node.js deployment (`render.yaml`, `Procfile`, `package.json` `"start": "tsx server.ts"` or `"node server.ts"` on Node `>=22.6` with `--experimental-strip-types` or `tsx`).

---

## 8. Recommended Live Demo Walkthrough Sequence

1. **Patient Experience (`Patient` tab)**: Trigger the animated **Voice Assistant Orb** or **Play** button on *Lakshmi Narayanan* to hear Tamil guidance while seeing zero visible text on the medication plan; confirm a dose, then press Confirm again to demonstrate duplicate-dose blocking.
2. **Switch to `Live Demo` tab**:
   - Run **Scenario 2 (Post-Cataract Low Vision)** and **Scenario 3 (Completely Blind Audio-First)** to show instant accessibility shifts, then open `Patient` to preview the 4-quadrant screenless layout.
   - Run **Scenario 5 (Repeated Confusion -> Pivot)** to demonstrate a live teach-back failure lowering the first method's score, pivoting to `package_photo_tactile`, and persisting the preference in the **Task-Level Accessibility Map**.
   - Run **Scenario 6 (Unresponsive -> Escalation)** to observe live reminder follow-ups escalating to Caregiver Alerts, Support Tickets, and `[Simulated]` outreach logs.
3. **Rx Safety Gate (`Family` -> `Support`)**: Submit **Mock Extract: Unclear Rx** from `Family`, then switch to `Support` to show that incomplete required fields block publishing until a human reviewer supplies the missing values.
