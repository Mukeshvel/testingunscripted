# DoseBridge — Voice-First Adaptive Medication Accessibility Platform

> **Non-Clinical Prototype Notice:** DoseBridge is a hackathon prototype built strictly with fictional prescriptions and mock demonstration patient profiles. It is not a certified medical device or clinical pharmacy service.

**DoseBridge** helps people who cannot read, have partial or complete blindness, or experience temporary post-operative visual impairment understand and follow verified medication instructions independently.

At its core is an **Adaptive Medication Assistance Engine** that identifies the barrier blocking a patient, dynamically switches its explanation modality, performs a short teach-back verification, and remembers which method worked per patient and task.

---

## Three Interconnected Experiences

1. **Patient Workspace (Zero Visible Text, Voice-First)**
   - Contains **zero visible text** inside the medication plan canvas.
   - Displays sun/moon time illustrations, meal/water illustrations, real medicine package photographs, tactile symbol badges, and animated pill-counting visuals.
   - Supports **English** and **Tamil** spoken guidance via the browser Web Speech API (`speechSynthesis` / `SpeechRecognition` where supported) with clear fallback handling and an extensible `SpeechProviderAdapter` interface for **ElevenLabs**.
   - Includes **Audio-First Screenless Quadrant Mode** for completely blind users, high-contrast display toggle, camera package scanning, duplicate-confirmation guard, and 8-barrier adaptive teach-back recovery.

2. **Family & Caregiver Workspace**
   - Independent patient onboarding without requiring pharmacy registration.
   - Interactive switcher across three fictional demonstration profiles:
     - **Lakshmi Narayanan** (Tamil-speaking patient who cannot read)
     - **Arthur Pendelton** (Temporary visual impairment after cataract eye surgery)
     - **Meera Krishnan** (Completely blind patient using Audio-First screenless mode)
   - Prescription photo upload/camera capture + **server-side Gemini structured extraction** (or **Local Demo Mock Extraction** when no `GEMINI_API_KEY` is configured), highlighting uncertain/missing fields without inventing data.
   - **Proactive Event Scheduler** with Accelerated Demo Mode, follow-up tracking, unconfirmed dose escalation, caregiver alerts, contacts, notes, and `.txt` care summary export.

3. **Support Workspace (Simulated Professional Verification)**
   - Review queue comparing original prescription images side-by-side against extracted fields.
   - Resolve uncertain/missing fields, assign physical medicine package photos & tactile symbols, and **Approve & Publish** records before they appear on the patient's plan.
   - Manage escalated support requests (`unknown_package`, `supply_missing`, `unconfirmed_escalation`, `patient_confusion`) and inspect speech capability & simulated external outreach logs.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Backend:** Node.js (`v22+`) + Express 5 (`server.ts`)
- **AI Integration:** Server-side `@google/genai` (`gemini-4-hydrogen`) via `GEMINI_API_KEY` (never exposed to browser code)
- **Persistence:** Browser `localStorage` (`dosebridge.platform.state.v2`) for local demonstration persistence across refreshes, clearly separated from future cross-device database sync

---

## Local Development

```bash
npm install
cp .env.example .env   # Optional: add GEMINI_API_KEY for live extraction & package vision
npm run dev
```

Open `http://localhost:3000`.

### Running Without API Keys (Local Demo Mode)
DoseBridge runs fully without `GEMINI_API_KEY`:
- Use **Mock Extract: Clinic Rx** or **Mock Extract: Unclear Rx** in the Family Workspace to test structured extraction and uncertain-field flagging.
- Use manual prescription entry, physical package reference cards, the 8-barrier Adaptive Engine simulator, and the Accelerated Demo Mode scheduler completely offline.

---

## Production Build & Node.js Hosting

```bash
npm run lint
npm run build
NODE_ENV=production npm start
```

The repository includes `render.yaml` and `Procfile` for Node.js hosting platforms (Render, Railway, Fly.io, etc.). Configure `PORT` (defaults to `3000`) and optionally `GEMINI_API_KEY` in your host's environment variables.

---

## Security & Privacy Architecture

- `GEMINI_API_KEY` is read strictly on the Express server (`process.env.GEMINI_API_KEY`) and never bundled into Vite client assets.
- All prescription image payloads are validated on `/api/prescriptions/extract` and `/api/medicines/identify` for base64 image MIME type and size limits.
- Visual package identification and OCR extraction are explicitly treated as **candidate matches**, requiring human support verification before publishing to the patient plan.
- External notifications (Telephone, SMS, WhatsApp, ElevenLabs) are explicitly labeled as **simulated** logs unless real provider credentials are integrated.
