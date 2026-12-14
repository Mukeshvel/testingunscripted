import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getAdaptionStatus,
  getReviewedSyntheticDataset,
  selectAssistancePolicy,
  serializeDatasetAsCsv,
  serializeDatasetAsJsonl,
} from './server/adaptionService.ts';
import {
  getElevenLabsAgentSignedUrl,
  getElevenLabsStatus,
  synthesizeWithElevenLabs,
  transcribeWithElevenLabs,
} from './server/elevenLabsService.ts';
import {
  extractPrescriptionWithGemini,
  getGeminiStatus,
  identifyPackageWithGemini,
  runMedicationAgentTurn,
  type AgentContextPayload,
  type ExtractedPrescriptionResultItem,
} from './server/geminiService.ts';
import {
  confirmEventOnServer,
  escalateEventToCaregiver,
  getSchedulerSnapshot,
  startBackgroundScheduler,
  syncSchedulerSnapshot,
  triggerReminderForEvent,
} from './server/schedulerService.ts';
import {
  getSupabaseStatus,
  grantLocalDemoCaregiverConsent,
  loadWorkspaceFromSupabase,
  requestOtpLogin,
  syncWorkspaceToSupabase,
  verifyOtpAndCheckCaregiverConsent,
} from './server/supabaseService.ts';
import { getTelephonyStatus } from './server/telephonyService.ts';
import type {
  AdaptiveBarrier,
  ServerMedication,
  ServerMedicationEvent,
  ServerPatientProfile,
} from './server/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_RX_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

function parseDataUrl(
  dataUrl: string,
  allowedSet: Set<string>
): { mimeType: string; base64Data: string } | null {
  const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const base64Data = match[2];
  if (!allowedSet.has(mimeType)) return null;
  return {
    mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
    base64Data,
  };
}

const DEMO_SAMPLE_EXTRACTIONS: Record<
  string,
  { source: string; items: ExtractedPrescriptionResultItem[] }
> = {
  'clinic-tamil-rx': {
    source: 'mock-demo',
    items: [
      {
        medicineName: 'Metformin',
        strength: '500 mg',
        quantity: 1,
        timing: ['morning', 'evening'],
        duration: '30 days',
        route: 'Oral tablet',
        specialInstructions: 'Take twice daily after meals',
        uncertainFields: [],
        missingFields: [],
        confidenceNote: 'Sample clinic prescription extracted in Local Demo Mode.',
      },
      {
        medicineName: 'Amlodipine',
        strength: '5 mg',
        quantity: 1,
        timing: ['morning'],
        duration: '30 days',
        route: 'Oral tablet',
        specialInstructions: 'Once daily in the morning before food',
        uncertainFields: [],
        missingFields: [],
        confidenceNote: 'Sample clinic prescription extracted in Local Demo Mode.',
      },
    ],
  },
  'handwritten-unclear-rx': {
    source: 'mock-demo',
    items: [
      {
        medicineName: 'Atorvastatin',
        strength: '20 mg',
        quantity: 1,
        timing: ['bedtime'],
        duration: '',
        route: 'Oral tablet',
        specialInstructions: 'Take at night',
        uncertainFields: ['strength'],
        missingFields: ['duration'],
        confidenceNote:
          'Handwritten strength appears as 20 mg and requires Support review; duration was omitted.',
      },
    ],
  },
};

const app = express();
app.use(express.json({ limit: '12mb' }));

// =========================================================================
// 1. HEALTH & INTEGRATION READINESS
// =========================================================================
app.get('/api/health', (_req: Request, res: Response) => {
  const gemini = getGeminiStatus();
  const elevenLabs = getElevenLabsStatus();
  const adaption = getAdaptionStatus();
  const supabase = getSupabaseStatus();
  const telephony = getTelephonyStatus();
  const scheduler = getSchedulerSnapshot();

  res.json({
    status: 'ok',
    geminiConfigured: gemini.configured,
    mode: gemini.configured ? 'gemini' : 'mock-demo',
    integrations: {
      gemini,
      elevenLabs,
      adaption,
      supabase,
      telephony,
      scheduler: {
        running: scheduler.running,
        acceleratedDemoMode: scheduler.acceleratedDemoMode,
        lastTickAt: scheduler.lastTickAt,
        trackedEvents: scheduler.events.length,
        notificationsLogged: scheduler.notifications.length,
      },
    },
    timestamp: new Date().toISOString(),
  });
});

// =========================================================================
// 2. PRESCRIPTION EXTRACTION (IMAGE & PDF) + PACKAGE OCR IDENTIFICATION
// =========================================================================
app.post('/api/prescriptions/extract', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      imageDataUrl?: unknown;
      demoSampleId?: unknown;
      useMockDemo?: unknown;
    };

    if (
      typeof body?.demoSampleId === 'string' &&
      DEMO_SAMPLE_EXTRACTIONS[body.demoSampleId] &&
      body.useMockDemo === true
    ) {
      res.json(DEMO_SAMPLE_EXTRACTIONS[body.demoSampleId]);
      return;
    }

    if (typeof body?.imageDataUrl !== 'string' || !body.imageDataUrl.trim()) {
      res.status(400).json({
        error: 'A valid prescription image or PDF data URL is required.',
        code: 'INVALID_PAYLOAD',
      });
      return;
    }

    const parsed = parseDataUrl(body.imageDataUrl.trim(), ALLOWED_RX_MIMES);
    if (!parsed) {
      res.status(400).json({
        error: 'Supported formats are JPEG, PNG, WebP images and PDF documents.',
        code: 'UNSUPPORTED_FORMAT',
      });
      return;
    }

    const rxBytes = Buffer.byteLength(parsed.base64Data, 'base64');
    if (rxBytes === 0 || rxBytes > 9 * 1024 * 1024) {
      res.status(413).json({
        error: 'Prescription file must be non-empty and under 9 MB.',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }

    const result = await extractPrescriptionWithGemini(parsed);
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Extraction failed.';
    if (msg === 'GEMINI_KEY_MISSING') {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Use Mock Demo Extraction or enter details manually.',
        code: 'GEMINI_KEY_MISSING',
      });
      return;
    }
    res.status(502).json({ error: msg, code: 'GEMINI_EXTRACTION_FAILED' });
  }
});

app.post('/api/medicines/identify', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      imageDataUrl?: unknown;
      barcodeText?: unknown;
      approvedMedicineNames?: unknown;
    };

    if (typeof body?.imageDataUrl !== 'string' || !body.imageDataUrl.trim()) {
      res.status(400).json({
        error: 'A package image is required for OCR candidate identification.',
        code: 'INVALID_IMAGE',
      });
      return;
    }

    const parsed = parseDataUrl(body.imageDataUrl.trim(), ALLOWED_IMAGE_MIMES);
    if (!parsed) {
      res.status(400).json({
        error: 'Supported package image formats are JPEG, PNG, and WebP.',
        code: 'UNSUPPORTED_IMAGE_FORMAT',
      });
      return;
    }

    const pkgBytes = Buffer.byteLength(parsed.base64Data, 'base64');
    if (pkgBytes === 0 || pkgBytes > 9 * 1024 * 1024) {
      res.status(413).json({
        error: 'Package image must be non-empty and under 9 MB.',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }

    const allowedNames = Array.isArray(body?.approvedMedicineNames)
      ? body.approvedMedicineNames.filter((n): n is string => typeof n === 'string')
      : [];

    const result = await identifyPackageWithGemini({
      ...parsed,
      barcodeText: typeof body.barcodeText === 'string' ? body.barcodeText : undefined,
      approvedMedicineNames: allowedNames,
    });

    res.json({
      source: 'gemini',
      ...result,
      requiresHumanVerification: true,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Package identification failed.';
    if (msg === 'GEMINI_KEY_MISSING') {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Use barcode or confirmed package references.',
        code: 'GEMINI_KEY_MISSING',
      });
      return;
    }
    res.status(502).json({ error: msg, code: 'GEMINI_IDENTIFY_FAILED' });
  }
});

// =========================================================================
// 3. CONTEXTUAL 10-TOOL MEDICATION ASSISTANCE AGENT
// =========================================================================
app.post('/api/agent/converse', async (req: Request, res: Response) => {
  try {
    const body = req.body as Partial<AgentContextPayload>;
    if (!body?.patient || typeof body.userUtterance !== 'string') {
      res.status(400).json({ error: 'Patient context and utterance are required.' });
      return;
    }

    const reply = await runMedicationAgentTurn({
      patient: body.patient,
      approvedMedications: Array.isArray(body.approvedMedications)
        ? body.approvedMedications
        : [],
      todayLogs: Array.isArray(body.todayLogs) ? body.todayLogs : [],
      todayEvents: Array.isArray(body.todayEvents) ? body.todayEvents : [],
      currentMedicationId: body.currentMedicationId,
      currentSlot: body.currentSlot,
      conversationHistory: Array.isArray(body.conversationHistory)
        ? body.conversationHistory
        : [],
      userUtterance: body.userUtterance,
    });

    res.json(reply);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Agent conversation failed.';
    res.status(502).json({ error: msg, code: 'AGENT_FAILED' });
  }
});

// =========================================================================
// 4. ELEVENLABS VOICE ROUTES (TTS WITH CACHE, STT, CONVAI SESSION)
// =========================================================================
app.post('/api/voice/tts', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      text?: unknown;
      language?: unknown;
      speed?: unknown;
      cacheKey?: unknown;
    };
    if (typeof body?.text !== 'string' || !body.text.trim()) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    const language = body.language === 'ta' ? 'ta' : 'en';
    const speed =
      body.speed === 'slow' || body.speed === 'crisp' ? body.speed : 'normal';

    const audio = await synthesizeWithElevenLabs({
      text: body.text.trim(),
      language,
      speed,
      cacheKey: typeof body.cacheKey === 'string' ? body.cacheKey : undefined,
    });

    res.setHeader('Content-Type', audio.contentType);
    res.setHeader('X-Audio-Cache', audio.cacheHit ? 'HIT' : 'MISS');
    res.send(audio.buffer);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'TTS failed';
    if (msg === 'ELEVENLABS_UNCONFIGURED') {
      res.status(503).json({
        error: 'ELEVENLABS_API_KEY is not configured; falling back to browser speech.',
        code: 'ELEVENLABS_UNCONFIGURED',
      });
      return;
    }
    res.status(502).json({ error: msg, code: 'ELEVENLABS_TTS_FAILED' });
  }
});

app.post('/api/voice/stt', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      audioDataUrl?: unknown;
      language?: unknown;
    };
    if (typeof body?.audioDataUrl !== 'string') {
      res.status(400).json({ error: 'audioDataUrl is required.' });
      return;
    }
    const match = body.audioDataUrl.match(
      /^data:([a-zA-Z0-9/+.-]+(?:;codecs=[a-zA-Z0-9,.-]+)?);base64,([A-Za-z0-9+/=]+)$/
    );
    if (!match) {
      res.status(400).json({ error: 'Invalid base64 audio data URL.' });
      return;
    }

    const result = await transcribeWithElevenLabs({
      mimeType: match[1].split(';')[0],
      audioBase64: match[2],
      language: body.language === 'ta' ? 'ta' : 'en',
    });
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'STT failed';
    if (msg === 'ELEVENLABS_UNCONFIGURED') {
      res.status(503).json({
        error: 'ELEVENLABS_API_KEY is not configured; use browser speech recognition fallback.',
        code: 'ELEVENLABS_UNCONFIGURED',
      });
      return;
    }
    res.status(502).json({ error: msg, code: 'ELEVENLABS_STT_FAILED' });
  }
});

app.get('/api/voice/agent-session', async (_req: Request, res: Response) => {
  try {
    const session = await getElevenLabsAgentSignedUrl();
    res.json(session);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Agent session unavailable';
    res.status(503).json({ error: msg, code: 'ELEVENLABS_AGENT_UNCONFIGURED' });
  }
});

// =========================================================================
// 5. ADAPTION POLICY MODEL & SYNTHETIC DATASET EXPORT
// =========================================================================
app.post('/api/adaption/policy', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      barrier?: AdaptiveBarrier;
      patient?: ServerPatientProfile;
      medication?: ServerMedication;
      utterance?: string;
    };
    if (!body?.barrier || !body?.patient) {
      res.status(400).json({ error: 'barrier and patient context are required.' });
      return;
    }
    const decision = await selectAssistancePolicy({
      barrier: body.barrier,
      patient: body.patient,
      medication: body.medication,
      utterance: body.utterance,
    });
    res.json(decision);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Policy evaluation failed.',
    });
  }
});

app.get('/api/adaption/dataset', (req: Request, res: Response) => {
  const format = String(req.query.format || 'json').toLowerCase();
  if (format === 'jsonl') {
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="dosebridge-adaption-policy-dataset.jsonl"'
    );
    res.send(serializeDatasetAsJsonl());
    return;
  }
  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="dosebridge-adaption-policy-dataset.csv"'
    );
    res.send(serializeDatasetAsCsv());
    return;
  }
  res.json({
    status: getAdaptionStatus(),
    examples: getReviewedSyntheticDataset(),
  });
});

// =========================================================================
// 6. SUPABASE AUTH (OTP + EXPLICIT CAREGIVER CONSENT) & CROSS-DEVICE SYNC
// =========================================================================
app.post('/api/auth/otp-request', async (req: Request, res: Response) => {
  try {
    const body = req.body as { email?: string };
    const result = await requestOtpLogin(String(body?.email ?? ''));
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'OTP request failed.',
    });
  }
});

app.post('/api/auth/otp-verify', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      email?: string;
      token?: string;
      requestedPatientId?: string;
    };
    const result = await verifyOtpAndCheckCaregiverConsent({
      email: String(body?.email ?? ''),
      token: String(body?.token ?? ''),
      requestedPatientId: body?.requestedPatientId,
    });
    res.json(result);
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'OTP verification failed.',
    });
  }
});

app.post('/api/auth/grant-consent', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      email?: string;
      patientId?: string;
      caregiverName?: string;
    };
    if (!body?.email || !body?.patientId) {
      res.status(400).json({ error: 'email and patientId are required.' });
      return;
    }
    await grantLocalDemoCaregiverConsent(
      body.email,
      body.patientId,
      body.caregiverName || 'Authorized Caregiver'
    );
    res.json({ granted: true });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to record caregiver consent.',
    });
  }
});

app.get('/api/sync/state', async (req: Request, res: Response) => {
  try {
    const key = String(req.query.workspaceKey || 'default-demo-workspace');
    const result = await loadWorkspaceFromSupabase(key);
    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Sync load failed.',
    });
  }
});

app.post('/api/sync/state', async (req: Request, res: Response) => {
  try {
    const body = req.body as { workspaceKey?: string; stateJson?: unknown };
    const key = String(body?.workspaceKey || 'default-demo-workspace');
    const result = await syncWorkspaceToSupabase(key, body?.stateJson);
    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Sync save failed.',
    });
  }
});

// =========================================================================
// 7. SERVER-SIDE PROACTIVE MEDICATION SCHEDULER ROUTES
// =========================================================================
app.get('/api/scheduler/status', (req: Request, res: Response) => {
  const patientId =
    typeof req.query.patientId === 'string' ? req.query.patientId : undefined;
  res.json(getSchedulerSnapshot(patientId));
});

app.post('/api/scheduler/sync', (req: Request, res: Response) => {
  const body = req.body as {
    acceleratedDemoMode?: boolean;
    patients?: ServerPatientProfile[];
    events?: ServerMedicationEvent[];
    patientId?: string;
  };
  syncSchedulerSnapshot({
    acceleratedDemoMode: Boolean(body?.acceleratedDemoMode),
    patients: Array.isArray(body?.patients) ? body.patients : [],
    events: Array.isArray(body?.events) ? body.events : [],
  });
  res.json(getSchedulerSnapshot(body?.patientId));
});

app.post('/api/scheduler/trigger-reminder', async (req: Request, res: Response) => {
  const body = req.body as { eventId?: string };
  if (!body?.eventId) {
    res.status(400).json({ error: 'eventId is required.' });
    return;
  }
  const result = await triggerReminderForEvent(body.eventId);
  res.json(result);
});

app.post('/api/scheduler/simulate-escalation', async (req: Request, res: Response) => {
  const body = req.body as { eventId?: string; reason?: string };
  if (!body?.eventId) {
    res.status(400).json({ error: 'eventId is required.' });
    return;
  }
  const result = await escalateEventToCaregiver(body.eventId, body.reason);
  res.json(result);
});

app.post('/api/scheduler/confirm', (req: Request, res: Response) => {
  const body = req.body as { eventId?: string };
  if (!body?.eventId) {
    res.status(400).json({ error: 'eventId is required.' });
    return;
  }
  const result = confirmEventOnServer(body.eventId);
  res.json(result);
});

// =========================================================================
// VITE MIDDLEWARE (DEV) / STATIC DIST (PROD)
// =========================================================================
async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  startBackgroundScheduler();

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`DoseBridge server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
