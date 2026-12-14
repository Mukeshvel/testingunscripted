import type { MealContext, PillColor, PillShape, TimeSlot } from '../types/dosebridge';

export interface ServerHealthStatus {
  status: string;
  geminiConfigured: boolean;
  mode: 'gemini' | 'mock-demo';
}

export interface RawExtractedMedication {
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

export interface ExtractPrescriptionResponse {
  source: 'gemini' | 'mock-demo';
  items: RawExtractedMedication[];
}

export interface IdentifyPackageResponse {
  source: 'gemini';
  candidateName: string;
  detectedStrength: string;
  status: string;
  visualCues: string;
  requiresHumanAssistance: boolean;
  requiresHumanVerification: boolean;
  confidence: string;
}

export async function fetchServerHealth(): Promise<ServerHealthStatus> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error('Health check unavailable');
    return (await res.json()) as ServerHealthStatus;
  } catch {
    return {
      status: 'offline',
      geminiConfigured: false,
      mode: 'mock-demo',
    };
  }
}

export async function extractPrescriptionFromServer(params: {
  imageDataUrl?: string;
  demoSampleId?: string;
  useMockDemo?: boolean;
}): Promise<ExtractPrescriptionResponse> {
  const res = await fetch('/api/prescriptions/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const payload = (await res.json()) as ExtractPrescriptionResponse & {
    error?: string;
    code?: string;
  };

  if (!res.ok) {
    throw new Error(payload.error || 'Failed to extract prescription.');
  }
  return payload;
}

export async function identifyPackageWithServer(params: {
  imageDataUrl: string;
  barcodeText?: string;
  approvedMedicineNames: string[];
}): Promise<IdentifyPackageResponse> {
  const res = await fetch('/api/medicines/identify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const payload = (await res.json()) as IdentifyPackageResponse & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(payload.error || 'Package identification failed.');
  }
  return payload;
}

export function normalizeExtractedTiming(rawTiming: string[]): TimeSlot[] {
  const allowed = new Set<TimeSlot>(['morning', 'midday', 'evening', 'bedtime']);
  const result: TimeSlot[] = [];
  for (const t of rawTiming) {
    const norm = t.trim().toLowerCase() as TimeSlot;
    if (allowed.has(norm) && !result.includes(norm)) {
      result.push(norm);
    }
  }
  return result;
}

export function inferPillAppearance(name: string, route: string): {
  shape: PillShape;
  color: PillColor;
  mealContext: MealContext;
} {
  const lower = `${name} ${route}`.toLowerCase();
  if (lower.includes('drop') || lower.includes('ophthalmic') || lower.includes('eye')) {
    return { shape: 'dropper', color: 'mint', mealContext: 'any_time' };
  }
  if (lower.includes('atorvastatin')) {
    return { shape: 'oval', color: 'lavender', mealContext: 'any_time' };
  }
  if (lower.includes('metformin')) {
    return { shape: 'oval', color: 'white', mealContext: 'with_food' };
  }
  if (lower.includes('amlodipine')) {
    return { shape: 'round', color: 'amber', mealContext: 'before_meal' };
  }
  return { shape: 'round', color: 'blue', mealContext: 'with_water' };
}
