import type {
  AdaptiveBarrierType,
  AssistanceMethodId,
  DoseLog,
  MealContext,
  Medication,
  MedicationEvent,
  PatientProfile,
  PillColor,
  PillShape,
  TimeSlot,
} from '../types/dosebridge';

export interface IntegrationDetail {
  configured: boolean;
  mode: string;
  details: string;
}

export interface ServerIntegrationsMatrix {
  gemini: IntegrationDetail;
  elevenLabs: IntegrationDetail & {
    englishVoiceConfigured: boolean;
    tamilVoiceConfigured: boolean;
    agentConfigured: boolean;
    cachedAudioEntries: number;
  };
  adaption: IntegrationDetail & {
    endpointConfigured: boolean;
    datasetSize: number;
  };
  supabase: IntegrationDetail & {
    serviceRoleConfigured: boolean;
  };
  telephony: {
    twilioConfigured: boolean;
    voiceAndSmsReady: boolean;
    whatsappReady: boolean;
    mode: string;
    details: string;
  };
  scheduler: {
    running: boolean;
    acceleratedDemoMode: boolean;
    lastTickAt: string | null;
    trackedEvents: number;
    notificationsLogged: number;
  };
}

export interface ServerHealthStatus {
  status: string;
  geminiConfigured: boolean;
  mode: 'gemini' | 'mock-demo';
  integrations?: ServerIntegrationsMatrix;
  timestamp?: string;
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
  ocrText?: string;
  status: string;
  visualCues: string;
  requiresHumanAssistance: boolean;
  requiresHumanVerification: boolean;
  confidence: string;
}

export interface AgentTurnResponse {
  source: 'gemini-agent' | 'deterministic-fastpath' | 'deterministic-fallback';
  replyEn: string;
  replyTa: string;
  toolsExecuted: Array<{
    name: string;
    args: Record<string, unknown>;
    resultSummary: string;
  }>;
  detectedBarrier?: AdaptiveBarrierType;
  selectedMethod?: AssistanceMethodId;
  teachBackPromptEn?: string;
  teachBackPromptTa?: string;
  navigationAction?:
    | 'none'
    | 'next_dose'
    | 'previous_dose'
    | 'open_scanner'
    | 'enable_audio_first'
    | 'disable_audio_first';
  audioFirstRecommended?: boolean;
  stateMutations: {
    confirmedDose?: {
      medicationId: string;
      medicationName: string;
      slot: TimeSlot;
      duplicateBlocked: boolean;
    };
    enableAudioFirst?: boolean;
    teachBackOutcome?: {
      barrier: AdaptiveBarrierType;
      methodUsed: AssistanceMethodId;
      worked: boolean;
      reason: string;
      teachBackPrompt: string;
    };
    supportRequest?: {
      type: 'unknown_package' | 'supply_missing' | 'patient_confusion';
      summary: string;
    };
    caregiverAlert?: {
      title: string;
      message: string;
      severity: 'info' | 'warning' | 'urgent';
    };
  };
}

export interface AdaptionDatasetExample {
  id: string;
  language: 'en' | 'ta' | 'mixed_ta_en';
  category: string;
  patientContext: {
    accessibilityMode: string;
    ageGroup: string;
    literacyBarrier: boolean;
  };
  utterance: string;
  expectedBarrier: AdaptiveBarrierType;
  expectedAssistanceMethod: AssistanceMethodId;
  expectedVisualFocus: string;
  teachBackPromptEn: string;
  teachBackPromptTa: string;
  reviewedBy: string;
}

export interface NotificationDeliveryRecord {
  id: string;
  patientId: string;
  eventId?: string;
  channel: 'voice' | 'sms' | 'whatsapp';
  recipient: string;
  message: string;
  status: 'delivered_real' | 'delivery_failed' | 'simulated_demo';
  provider: 'twilio' | 'local-demo';
  externalSid?: string;
  error?: string;
  createdAt: string;
}

export interface ServerSchedulerSnapshot {
  running: boolean;
  acceleratedDemoMode: boolean;
  lastTickAt: string | null;
  events: MedicationEvent[];
  notifications: NotificationDeliveryRecord[];
}

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 15000
): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s. Please try again.`);
    }
    throw err;
  } finally {
    window.clearTimeout(id);
  }
}

export async function fetchServerHealth(): Promise<ServerHealthStatus> {
  try {
    const res = await fetchWithTimeout('/api/health', {}, 6000);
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
  const res = await fetchWithTimeout(
    '/api/prescriptions/extract',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    },
    25000
  );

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
  const res = await fetchWithTimeout(
    '/api/medicines/identify',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    },
    20000
  );

  const payload = (await res.json()) as IdentifyPackageResponse & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(payload.error || 'Package identification failed.');
  }
  return payload;
}

export async function converseWithMedicationAgent(params: {
  patient: PatientProfile;
  approvedMedications: Medication[];
  todayLogs: DoseLog[];
  todayEvents: MedicationEvent[];
  currentMedicationId?: string;
  currentSlot?: TimeSlot;
  conversationHistory: Array<{ role: 'user' | 'assistant'; text: string }>;
  userUtterance: string;
}): Promise<AgentTurnResponse> {
  const res = await fetchWithTimeout(
    '/api/agent/converse',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    },
    18000
  );
  const payload = (await res.json()) as AgentTurnResponse & { error?: string };
  if (!res.ok) {
    throw new Error(payload.error || 'Medication assistance agent unavailable.');
  }
  return payload;
}

export async function fetchAdaptionDataset(): Promise<{
  status: IntegrationDetail & { endpointConfigured: boolean; datasetSize: number };
  examples: AdaptionDatasetExample[];
}> {
  const res = await fetchWithTimeout('/api/adaption/dataset?format=json', {}, 10000);
  if (!res.ok) {
    throw new Error('Failed to load Adaption synthetic dataset.');
  }
  return (await res.json()) as {
    status: IntegrationDetail & { endpointConfigured: boolean; datasetSize: number };
    examples: AdaptionDatasetExample[];
  };
}

export async function requestOtpCode(email: string): Promise<{
  mode: 'supabase' | 'local-demo';
  sent: boolean;
  message: string;
  demoOtpCode?: string;
}> {
  const res = await fetchWithTimeout(
    '/api/auth/otp-request',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    },
    10000
  );
  const payload = await res.json();
  if (!res.ok) throw new Error(payload.error || 'OTP request failed.');
  return payload;
}

export async function verifyOtpCode(params: {
  email: string;
  token: string;
  requestedPatientId: string;
}): Promise<{
  authenticated: boolean;
  mode: 'supabase' | 'local-demo';
  email: string;
  userId: string;
  otpVerifiedOnly: boolean;
  caregiverAuthorized: boolean;
  authorizedPatientIds: string[];
  authorizationReason: string;
}> {
  const res = await fetchWithTimeout(
    '/api/auth/otp-verify',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    },
    10000
  );
  const payload = await res.json();
  if (!res.ok) throw new Error(payload.error || 'OTP verification failed.');
  return payload;
}

export async function grantCaregiverConsent(params: {
  email: string;
  patientId: string;
  caregiverName?: string;
}): Promise<{ granted: boolean }> {
  const res = await fetchWithTimeout(
    '/api/auth/grant-consent',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    },
    10000
  );
  const payload = await res.json();
  if (!res.ok) throw new Error(payload.error || 'Failed to record caregiver consent.');
  return payload;
}

export async function syncStateToCloud(
  workspaceKey: string,
  stateJson: unknown
): Promise<{ synced: boolean; mode: 'supabase' | 'local-demo'; updatedAt: string }> {
  const res = await fetchWithTimeout(
    '/api/sync/state',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceKey, stateJson }),
    },
    12000
  );
  const payload = await res.json();
  if (!res.ok) throw new Error(payload.error || 'Cloud sync failed.');
  return payload;
}

export async function pullStateFromCloud(workspaceKey: string): Promise<{
  mode: 'supabase' | 'local-only';
  found: boolean;
  stateJson?: unknown;
  updatedAt?: string;
}> {
  const res = await fetchWithTimeout(
    `/api/sync/state?workspaceKey=${encodeURIComponent(workspaceKey)}`,
    {},
    12000
  );
  const payload = await res.json();
  if (!res.ok) throw new Error(payload.error || 'Cloud pull failed.');
  return payload;
}

export async function syncServerScheduler(params: {
  acceleratedDemoMode: boolean;
  patients: PatientProfile[];
  events: MedicationEvent[];
  patientId: string;
}): Promise<ServerSchedulerSnapshot> {
  const res = await fetch('/api/scheduler/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Scheduler sync failed.');
  return (await res.json()) as ServerSchedulerSnapshot;
}

export async function fetchServerScheduler(
  patientId?: string
): Promise<ServerSchedulerSnapshot> {
  const qs = patientId ? `?patientId=${encodeURIComponent(patientId)}` : '';
  const res = await fetch(`/api/scheduler/status${qs}`);
  if (!res.ok) throw new Error('Scheduler status unavailable.');
  return (await res.json()) as ServerSchedulerSnapshot;
}

export async function triggerServerReminder(eventId: string) {
  const res = await fetch('/api/scheduler/trigger-reminder', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventId }),
  });
  return res.json() as Promise<{
    event: MedicationEvent | null;
    notifications: NotificationDeliveryRecord[];
  }>;
}

export async function simulateServerEscalation(eventId: string, reason?: string) {
  const res = await fetch('/api/scheduler/simulate-escalation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventId, reason }),
  });
  return res.json() as Promise<{
    event: MedicationEvent | null;
    notifications: NotificationDeliveryRecord[];
  }>;
}

export async function confirmServerEvent(eventId: string) {
  const res = await fetch('/api/scheduler/confirm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventId }),
  });
  return res.json();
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
