# DoseBridge — Voice-First Adaptive Medication Accessibility Platform

> **Non-Clinical Prototype Notice:** DoseBridge is built strictly with fictional prescriptions and mock demonstration patient profiles. It is not a certified medical device or clinical pharmacy service.

**DoseBridge** helps people who cannot read, have partial or complete blindness, or experience temporary post-operative visual impairment understand and follow verified medication instructions independently.

At its core is an **Adaptive Medication Assistance Engine** and a **10-tool Contextual Voice Agent** that identify the barrier blocking a patient, dynamically switch assistance modalities, conduct teach-back verification, and remember which explanation method worked per patient and task.

---

## Three Interconnected Experiences

1. **Patient Workspace (Zero Visible Text, Voice-First)**
   - Contains **zero visible text** inside the medication plan canvas across all accessibility modes.
   - Displays sun/moon time illustrations, meal/water illustrations, real medicine package photographs, tactile symbol badges, and animated pill-counting visuals.
   - Connects directly to the **10-Tool Contextual Medication Assistance Agent** (`/api/agent/converse`), **ElevenLabs Neural TTS & STT** (`/api/voice/tts` with server audio caching + `/api/voice/stt`), and Browser Web Speech fallback in **English** and **Tamil**.
   - Supports voice-guided navigation (next/previous dose, package camera scanner, Audio-First mode toggle), **Audio-First Screenless 4-Quadrant Mode** for blind users, high-contrast display toggle, duplicate-confirmation protection, and adaptive teach-back recovery.

2. **Family & Caregiver Workspace**
   - Independent patient onboarding without requiring pharmacy registration.
   - Interactive switcher across three fictional demonstration profiles:
     - **Lakshmi Narayanan** (Tamil-speaking patient who cannot read)
     - **Arthur Pendelton** (Temporary visual impairment after cataract eye surgery)
     - **Meera Krishnan** (Completely blind patient using Audio-First screenless mode)
   - Prescription **Image & PDF** upload + **server-side Gemini structured extraction** (or **Local Demo Mock Extraction** without `GEMINI_API_KEY`), flagging uncertain/missing fields without inventing details.
   - **Proactive Event Scheduler** synchronized with the continuous **Node.js Background Scheduler** (`/api/scheduler/*`), dispatching real Twilio Voice/SMS/WhatsApp alerts when configured or explicit `simulated_demo` logs otherwise.
   - **Adaption Policy & Synthetic Dataset Export**: Interactive viewer and **JSONL / CSV** export (`/api/adaption/dataset?format=jsonl|csv`) covering 10 barrier/language categories in English, Tamil, and mixed Tamil-English.
   - **Caregiver OTP Login & Explicit Consent**: Demonstrates OTP verification strictly separated from explicit patient consent (`caregiver_authorizations.consent_granted = true`) alongside **Supabase Cross-Device Snapshot Sync**.

3. **Support Workspace (Simulated Professional Verification & Diagnostics)**
   - Review queue comparing original prescription images/PDFs side-by-side against extracted fields.
   - Resolve uncertain/missing fields, assign physical medicine package photos & tactile symbols, and **Approve & Publish** records before they appear on the patient's plan.
   - Real-time **Backend Integration Readiness Matrix** (Gemini, ElevenLabs, Adaption, Supabase, Twilio, Node Scheduler) and **Notification Delivery Log** (`delivered_real` vs `simulated_demo`).

---

## Tech Stack & Integrations

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Backend:** Node.js (`v22+`) + Express 5 (`server.ts`, `server/*.ts`)
- **AI & Voice:** Server-side `@google/genai` (`gemini-4-hydrogen`), ElevenLabs REST TTS/STT + audio cache, Browser Web Speech fallback
- **Adaptive Policy:** Configurable `ADAPTION_POLICY_ENDPOINT` with deterministic barrier-to-assistance fallback + reviewed synthetic training/eval dataset
- **Database & Auth:** Supabase PostgreSQL schema & RLS migrations (`/supabase/migrations/001_dosebridge_schema.sql`), OTP authentication + explicit caregiver consent table, plus `localStorage` offline demo mode
- **Telephony & Scheduler:** Background Node.js `setInterval` medication scheduler + Twilio Voice/SMS/WhatsApp REST dispatch

---

## Local Development

```bash
npm install
cp .env.example .env   # Optional: configure Gemini, ElevenLabs, Adaption, Supabase, Twilio
npm run dev
```

Open `http://localhost:3000`.

### Running Without API Keys (Local Demo Mode)
DoseBridge runs cleanly with zero external credentials:
- Prescription extraction provides **Mock Extract: Clinic Rx** and **Mock Extract: Unclear Rx** plus manual entry.
- Patient voice agent falls back to deterministic 10-tool routing with Browser Web Speech TTS/STT.
- Supabase auth/sync and Twilio notifications run in explicit local demonstration mode without fabricating external deliveries.

### Supabase Setup
1. Create a Supabase project and run `/supabase/migrations/001_dosebridge_schema.sql` in the SQL Editor (see `/supabase/README.md`).
2. Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to `.env`.

---

## Production Build & Hosting

```bash
npm run lint
npm run build
NODE_ENV=production npm start
```

Includes `render.yaml` and `Procfile` for standard Node.js hosting (`PORT` defaults to `3000`).

---

## Security & Privacy Architecture

- All API keys (`GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `ADAPTION_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TWILIO_AUTH_TOKEN`) stay strictly on the Express server and are never exposed to browser/Vite code.
- Base64 prescription uploads (`image/*`, `application/pdf`) and audio uploads are validated on the server with size limits.
- Visual package identification and OCR are explicitly treated as **candidate matches** requiring human verification.
- Caregiver OTP authentication never automatically authorizes patient data access without explicit patient consent (`consent_granted = true`).
