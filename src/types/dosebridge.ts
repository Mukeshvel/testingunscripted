export type AppScreen =
  | 'voice'
  | 'schedule'
  | 'add'
  | 'caregiver'
  | 'history'
  | 'onboarding';

export type PillShape = 'round' | 'oval' | 'capsule' | 'diamond';

export type PillColor =
  | 'white'
  | 'blue'
  | 'coral'
  | 'amber'
  | 'mint'
  | 'lavender';

export type TimeSlot = 'morning' | 'midday' | 'evening' | 'bedtime';

export type MealContext = 'with_food' | 'before_meal' | 'with_water' | 'any_time';

export type DoseStatus = 'pending' | 'taken' | 'skipped';

export type SpeechSpeed = 'slow' | 'normal' | 'crisp';

export interface AccessibilityPreferences {
  highContrast: boolean;
  largeText: boolean;
  autoSpeakGuidance: boolean;
  speechSpeed: SpeechSpeed;
  hapticCues: boolean;
  preferredStartScreen: 'voice' | 'schedule';
}

export interface PatientProfile {
  name: string;
  preferredLanguage: string;
  onboardingCompleted: boolean;
  preferences: AccessibilityPreferences;
}

export interface Medication {
  id: string;
  name: string;
  strength: string;
  quantity: number;
  shape: PillShape;
  color: PillColor;
  slots: TimeSlot[];
  mealContext: MealContext;
  purpose: string;
  spokenGuidance: string;
  prescriptionImage?: string;
  prescriptionFileName?: string;
  active: boolean;
  createdAt: string;
}

export interface DoseLog {
  id: string;
  medicationId: string;
  medicationName: string;
  strength: string;
  quantity: number;
  slot: TimeSlot;
  date: string; // YYYY-MM-DD
  status: Exclude<DoseStatus, 'pending'>;
  recordedAt: string; // ISO string
  recordedBy: 'patient' | 'caregiver';
  note?: string;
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

export interface DoseBridgeState {
  version: number;
  patient: PatientProfile;
  medications: Medication[];
  logs: DoseLog[];
  contacts: CaregiverContact[];
  notes: CaregiverNote[];
}

export interface ScheduledDoseItem {
  key: string;
  medication: Medication;
  slot: TimeSlot;
  scheduledTime: string;
  status: DoseStatus;
  log?: DoseLog;
}

/**
 * Extension point interfaces for future phases (AI extraction, cloud sync, telephony).
 * Not wired to external services in Phase 1.
 */
export interface PrescriptionExtractionAdapter {
  readonly mode: 'manual-only';
  extractFromImage(imageDataUrl: string): Promise<Partial<Medication> | null>;
}
