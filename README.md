# DoseBridge

**DoseBridge** is an accessible, mobile-first healthcare web application designed to help patients who cannot read or have visual limitations independently manage their daily medications—while keeping family members and caregivers informed.

This Phase 1 release establishes a portable, zero-backend foundation that runs completely offline in the browser with `localStorage` persistence and browser-native Web Speech audio guidance.

## Core Screens & Features

1. **Voice-First Visual Guide** — Text-free visual medication cards displaying exact pill shape, color, dose count, time-of-day icon, and meal cues, paired with one-tap spoken instructions (`window.speechSynthesis`) and oversized confirmation controls.
2. **Patient Onboarding & Accessibility Preferences** — Configure patient profile, high-contrast display mode, extra-large typography, haptic feedback, and voice reading speed (`Slow`, `Normal`, `Crisp`) with live visual and audio previews.
3. **Prescription Upload & Manual Entry** — Attach prescription bottle photos with live zoomable preview (plus a sample label loader for quick testing) alongside a structured manual medication form and visual pill appearance builder.
4. **Medication Plan & Daily Schedule** — Organized by Morning, Midday, Evening, and Bedtime slots with adherence progress ring, time/status filters, audio playback, and edit/delete controls.
5. **Family & Caregiver Overview** — Adherence metrics, missed/skipped alerts, caregiver check-off controls, care notes, emergency/pharmacy contacts directory, and downloadable `.txt` care summaries.
6. **Medication History & Settings** — Chronological dose log with filtering by medication and status, accessibility controls, and one-click reset to demonstration data.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 8**
- **Tailwind CSS v4**
- **Lucide React** icons
- **Browser Web Speech API** (`speechSynthesis` + optional `SpeechRecognition`) & `localStorage`

No API keys, databases, or external runtime dependencies are required.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Production Build

```bash
npm run lint
npm run build
npm run preview
```

## Deployment (Vercel & Netlify)

The project includes `vercel.json` and `public/_redirects` for zero-config static SPA deployment:

- **Vercel**: Connect the repository and deploy (build command: `npm run build`, output directory: `dist`).
- **Netlify**: Connect the repository and deploy (build command: `npm run build`, publish directory: `dist`).

## Project Structure

```text
src/
  components/
    AccessibilityDrawer.tsx
    AddMedicationScreen.tsx
    CaregiverScreen.tsx
    HeaderNav.tsx
    OnboardingScreen.tsx
    PillVisual.tsx
    ScheduleScreen.tsx
    SettingsHistoryScreen.tsx
    VoiceGuideScreen.tsx
  data/
    demoData.ts
  services/
    speechService.ts
    storageService.ts
  types/
    dosebridge.ts
  App.tsx
  index.css
  main.tsx
```

## Future Phase Extensibility

Type definitions (`PrescriptionExtractionAdapter`) and service boundaries (`storageService.ts`, `speechService.ts`) are intentionally decoupled so future phases can plug in:
- Prescription label OCR / AI extraction services
- Patient & caregiver authentication and real-time cloud sync
- Automated voice/SMS telephony reminders
