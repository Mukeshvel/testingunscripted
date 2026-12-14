export type WorkspaceRole = 'patient' | 'family' | 'demo' | 'support';

export type ThemeMode = 'light' | 'dark' | 'high_contrast';

export type SpeechLanguage = 'en' | 'ta';

export type PatientAccessibilityMode =
  | 'visual_zero_text'
  | 'high_contrast_post_op'
  | 'audio_first_blind';

export type PillShape = 'round' | 'oval' | 'capsule' | 'diamond' | 'dropper';

export type PillColor =
  | 'white'
  | 'blue'
  | 'coral'
  | 'amber'
  | 'mint'
  | 'lavender';

export type TactileSymbol = 'circle' | 'triangle' | 'star' | 'diamond' | 'none';

export type TimeSlot = 'morning' | 'midday' | 'evening' | 'bedtime';

export type MealContext = 'with_food' | 'before_meal' | 'with_water' | 'any_time';

export type DoseStatus = 'pending' | 'taken' | 'skipped';

export type SpeechSpeed = 'slow' | 'normal' | 'crisp';

export type AdaptiveBarrierType =
  | 'cannot_identify_medicine'
  | 'misunderstands_quantity'
  | 'misunderstands_timing'
  | 'cannot_see_interface'
  | 'forgets_routine'
  | 'unsure_if_taken'
  | 'medicine_not_arrived'
  | 'requires_professional_help';

export type AssistanceMethodId =
  | 'package_photo_tactile'
  | 'animated_pill_count'
  | 'sun_moon_meal_anchor'
  | 'audio_first_screenless'
  | 'proactive_chime_anchor'
  | 'dose_log_reassurance'
  | 'supply_alert_escalation'
  | 'human_support_handoff';

export interface AccessibilityPreferences {
  highContrast: boolean;
  largeText: boolean;
  autoSpeakGuidance: boolean;
  speechSpeed: SpeechSpeed;
  hapticCues: boolean;
  audioFirstMode: boolean;
  speechProvider: 'browser_web_speech' | 'elevenlabs_stub';
  followUpMaxAttempts: number;
  followUpIntervalSeconds: number;
}

export interface TaskAccessibilityPreference {
  taskKey: string;
  preferredMethod: AssistanceMethodId;
  methodScores: Partial<Record<AssistanceMethodId, number>>;
  successCount: number;
  failureCount: number;
  lastUpdated: string;
}

export interface AssistanceHistoryRecord {
  id: string;
  patientId: string;
  medicationId?: string;
  medicationName?: string;
  barrier: AdaptiveBarrierType;
  methodUsed: AssistanceMethodId;
  adaptationReason: string;
  teachBackPrompt: string;
  teachBackPassed: boolean;
  worked: boolean;
  escalated: boolean;
  timestamp: string;
}

export interface CaregiverContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  isPrimary: boolean;
}

export interface CaregiverNote {
  id: string;
  author: string;
  message: string;
  createdAt: string;
}

export interface PatientProfile {
  id: string;
  name: string;
  age: number;
  profileTag: string;
  scenarioSummary: string;
  language: SpeechLanguage;
  mode: PatientAccessibilityMode;
  onboardingCompleted: boolean;
  preferences: AccessibilityPreferences;
  contacts: CaregiverContact[];
  notes: CaregiverNote[];
  taskAccessibilityMap: Record<string, TaskAccessibilityPreference>;
  assistanceHistory: AssistanceHistoryRecord[];
}

export interface Medication {
  id: string;
  patientId: string;
  name: string;
  strength: string;
  quantity: number;
  duration: string;
  route: string;
  shape: PillShape;
  color: PillColor;
  slots: TimeSlot[];
  mealContext: MealContext;
  specialInstructions: string;
  spokenGuidanceEn: string;
  spokenGuidanceTa: string;
  packageImageUrl?: string;
  barcodeValue?: string;
  tactileSymbol: TactileSymbol;
  tactileNote: string;
  approvalStatus: 'approved' | 'pending_review';
  approvedBy?: string;
  approvedAt?: string;
  active: boolean;
  createdAt: string;
}

export interface ExtractedPrescriptionItem {
  id: string;
  medicineName: string;
  strength: string;
  quantity: number | null;
  timing: TimeSlot[];
  duration: string;
  route: string;
  specialInstructions: string;
  uncertainFields: string[];
  missingFields: string[];
  confidenceNote: string;
  shape: PillShape;
  color: PillColor;
  mealContext: MealContext;
  packageImageUrl?: string;
  tactileSymbol: TactileSymbol;
  tactileNote: string;
}

export interface PrescriptionDraft {
  id: string;
  patientId: string;
  patientName: string;
  submittedBy: string;
  submittedAt: string;
  imageUrl?: string;
  fileName?: string;
  extractionSource: 'gemini' | 'mock-demo' | 'manual';
  status: 'pending_review' | 'approved' | 'needs_clarification';
  reviewerNote?: string;
  reviewedAt?: string;
  items: ExtractedPrescriptionItem[];
}

export interface DoseLog {
  id: string;
  patientId: string;
  medicationId: string;
  medicationName: string;
  strength: string;
  quantity: number;
  slot: TimeSlot;
  date: string;
  status: Exclude<DoseStatus, 'pending'>;
  recordedAt: string;
  recordedBy: 'patient' | 'caregiver' | 'support';
  note?: string;
}

export interface MedicationEvent {
  id: string;
  patientId: string;
  medicationId: string;
  medicationName: string;
  strength: string;
  slot: TimeSlot;
  scheduledTime: string;
  date: string;
  status:
    | 'upcoming'
    | 'due'
    | 'reminded'
    | 'confirmed'
    | 'unconfirmed'
    | 'escalated';
  followUpAttempts: number;
  maxFollowUpAttempts: number;
  lastReminderAt?: string;
  confirmedAt?: string;
  duplicateAttemptCount: number;
}

export interface CaregiverAlert {
  id: string;
  patientId: string;
  patientName: string;
  severity: 'info' | 'warning' | 'urgent';
  title: string;
  message: string;
  createdAt: string;
  acknowledged: boolean;
}

export interface SupportRequest {
  id: string;
  patientId: string;
  patientName: string;
  type:
    | 'prescription_review'
    | 'unknown_package'
    | 'supply_missing'
    | 'unconfirmed_escalation'
    | 'patient_confusion';
  summary: string;
  status: 'open' | 'resolved';
  createdAt: string;
  resolvedAt?: string;
  resolutionNote?: string;
}

export interface SimulatedOutreachLog {
  id: string;
  patientId: string;
  channel: 'telephone' | 'sms' | 'whatsapp' | 'elevenlabs_agent';
  recipient: string;
  previewMessage: string;
  simulated: true;
  statusLabel: string;
  createdAt: string;
}

export interface DoseBridgeState {
  version: number;
  activePatientId: string;
  acceleratedDemoMode: boolean;
  patients: PatientProfile[];
  medications: Medication[];
  prescriptionDrafts: PrescriptionDraft[];
  logs: DoseLog[];
  events: MedicationEvent[];
  alerts: CaregiverAlert[];
  supportRequests: SupportRequest[];
  outreachLogs: SimulatedOutreachLog[];
}

export interface ScheduledDoseItem {
  key: string;
  medication: Medication;
  slot: TimeSlot;
  scheduledTime: string;
  status: DoseStatus;
  log?: DoseLog;
  event?: MedicationEvent;
}

/**
 * Modular extension point interfaces for external integrations.
 */
export interface SpeechProviderAdapter {
  readonly id: 'browser_web_speech' | 'elevenlabs_stub';
  readonly displayName: string;
  isAvailable(language: SpeechLanguage): { supported: boolean; reason?: string };
  speak(text: string, language: SpeechLanguage, speed: SpeechSpeed): Promise<boolean>;
  stop(): void;
}

export interface AdaptationModelAdapter {
  readonly id: string;
  recommendMethod(params: {
    barrier: AdaptiveBarrierType;
    patient: PatientProfile;
    medication?: Medication;
  }): { method: AssistanceMethodId; rationale: string };
}

export interface ExternalNotifierAdapter {
  readonly channel: 'telephone' | 'sms' | 'whatsapp';
  readonly configured: boolean;
  dispatchSimulated(recipient: string, message: string): SimulatedOutreachLog;
}
