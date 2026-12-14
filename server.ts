import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64Data: string } | null {
  const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const base64Data = match[2];
  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) return null;
  return { mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType, base64Data };
}

interface ExtractedItem {
  medicineName: string;
  strength: string;
  quantity: number | null;
  timing: string[];
  duration: string;
  route: string;
  specialInstructions: string;
  uncertainFields: string[];
  missingFields: string[];
  confidenceNote: string;
}

const DEMO_SAMPLE_EXTRACTIONS: Record<string, { source: string; items: ExtractedItem[] }> = {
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
          'Handwritten strength appears as 20 mg but needs support review; duration was not written on the label.',
      },
    ],
  },
};

const app = express();
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  res.json({
    status: 'ok',
    geminiConfigured,
    mode: geminiConfigured ? 'gemini' : 'mock-demo',
    timestamp: new Date().toISOString(),
  });
});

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
        error: 'A valid prescription image data URL is required.',
        code: 'INVALID_IMAGE',
      });
      return;
    }

    const parsed = parseDataUrl(body.imageDataUrl.trim());
    if (!parsed) {
      res.status(400).json({
        error: 'Supported formats are JPEG, PNG, and WebP base64 images.',
        code: 'UNSUPPORTED_IMAGE_FORMAT',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Use Local Demo Mode extraction or enter prescription details manually.',
        code: 'GEMINI_KEY_MISSING',
      });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: parsed.mimeType,
              data: parsed.base64Data,
            },
          },
          {
            text: [
              'Extract structured medication entries from this fictional demonstration prescription image.',
              'CRITICAL SAFETY RULES:',
              '1. NEVER invent or guess missing information. If a field is not legible or not present, leave it empty string "" (or null for quantity, [] for timing) and list the field name in missingFields.',
              '2. If any field is partially illegible or ambiguous, include its field name in uncertainFields and explain briefly in confidenceNote.',
              '3. Normalize timing values only to: "morning", "midday", "evening", "bedtime" when clearly indicated.',
            ].join('\n'),
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  medicineName: { type: Type.STRING },
                  strength: { type: Type.STRING },
                  quantity: { type: Type.INTEGER, nullable: true },
                  timing: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  duration: { type: Type.STRING },
                  route: { type: Type.STRING },
                  specialInstructions: { type: Type.STRING },
                  uncertainFields: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  missingFields: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  confidenceNote: { type: Type.STRING },
                },
                required: [
                  'medicineName',
                  'strength',
                  'timing',
                  'duration',
                  'route',
                  'specialInstructions',
                  'uncertainFields',
                  'missingFields',
                  'confidenceNote',
                ],
              },
            },
          },
          required: ['items'],
        },
      },
    });

    const rawText = (response.text ?? '{"items":[]}').trim();
    const parsedJson = JSON.parse(rawText) as { items?: ExtractedItem[] };
    res.json({
      source: 'gemini',
      items: Array.isArray(parsedJson.items) ? parsedJson.items : [],
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to extract prescription.';
    res.status(502).json({
      error: message,
      code: 'GEMINI_EXTRACTION_FAILED',
    });
  }
});

app.post('/api/medicines/identify', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      imageDataUrl?: unknown;
      barcodeText?: unknown;
      approvedMedicineNames?: unknown;
    };

    const allowedNames = Array.isArray(body?.approvedMedicineNames)
      ? body.approvedMedicineNames.filter((n): n is string => typeof n === 'string')
      : [];

    if (typeof body?.imageDataUrl !== 'string' || !body.imageDataUrl.trim()) {
      res.status(400).json({
        error: 'A package image is required for visual candidate identification.',
        code: 'INVALID_IMAGE',
      });
      return;
    }

    const parsed = parseDataUrl(body.imageDataUrl.trim());
    if (!parsed) {
      res.status(400).json({
        error: 'Supported package photo formats are JPEG, PNG, and WebP.',
        code: 'UNSUPPORTED_IMAGE_FORMAT',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Use manual package confirmation or barcode matching.',
        code: 'GEMINI_KEY_MISSING',
      });
      return;
    }

    const barcodeContext =
      typeof body.barcodeText === 'string' && body.barcodeText.trim()
        ? `Scanned barcode/QR string: ${body.barcodeText.trim()}.`
        : 'No barcode string detected.';

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: parsed.mimeType,
              data: parsed.base64Data,
            },
          },
          {
            text: [
              'Identify candidate medicine packaging from this photo.',
              barcodeContext,
              `Approved patient medicines for reference: ${allowedNames.join(', ') || 'None provided'}.`,
              'CRITICAL SAFETY RULE: Treat visual recognition strictly as a candidate match, NEVER definitive clinical verification.',
              'If the label is blurry, partially hidden, or does not clearly match an approved medicine, set status to "ambiguous" or "unknown" and requiresHumanAssistance to true.',
            ].join('\n'),
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            candidateName: { type: Type.STRING },
            detectedStrength: { type: Type.STRING },
            status: { type: Type.STRING },
            visualCues: { type: Type.STRING },
            requiresHumanAssistance: { type: Type.BOOLEAN },
            confidence: { type: Type.STRING },
          },
          required: [
            'candidateName',
            'detectedStrength',
            'status',
            'visualCues',
            'requiresHumanAssistance',
            'confidence',
          ],
        },
      },
    });

    const raw = (response.text ?? '{}').trim();
    const result = JSON.parse(raw) as Record<string, unknown>;
    res.json({
      source: 'gemini',
      ...result,
      requiresHumanVerification: true,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Package candidate identification failed.';
    res.status(502).json({
      error: message,
      code: 'GEMINI_IDENTIFY_FAILED',
    });
  }
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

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
