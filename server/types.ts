export type AdaptiveBarrier =
  | 'cannot_identify_medicine'
  | 'misunderstands_quantity'
  | 'misunderstands_timing'
  | 'cannot_see_interface'
  | 'forgets_routine'
  | 'unsure_if_taken'
  | 'medicine_not_arrived'
  | 'requires_professional_help';

export type AssistanceMethod =
  | 'package_photo_tactile'
  | 'animated_pill_count'
  | 'sun_moon_meal_anchor'
  | 'audio_first_screenless'
  | 'proactive_chime_anchor'
  | 'dose_log_reassurance'
  | 'supply_alert_escalation'
  | 'human_support_handoff';

export interface ServerMedication {
  id: string;
  patientId: string;
  name: string;
  strength: string;
  quantity: number;
  duration: string;
  route: string;
  shape: string;
  color: string;
  slots: string[];
  mealContext: string;
  specialInstructions: string;
  spokenGuidanceEn: string;
  spokenGuidanceTa: string;
  packageImageUrl?: string;
  barcodeValue?: string;
  tactileSymbol: string;
  tactileNote: string;
  approvalStatus: 'approved' | 'pending_review';
  active: boolean;
}

export interface ServerDoseLog {
  id: string;
  patientId: string;
  medicationId: string;
  medicationName: string;
  strength: string;
  quantity: number;
  slot: string;
  date: string;
  status: 'taken' | 'skipped';
  recordedAt: string;
  recordedBy: string;
  note?: string;
}

export interface ServerPatientProfile {
  id: string;
  name: string;
  language: 'en' | 'ta';
  mode: string;
  preferences: {
    speechSpeed: 'slow' | 'normal' | 'crisp';
    audioFirstMode: boolean;
    followUpMaxAttempts: number;
    followUpIntervalSeconds: number;
  };
  contacts: Array<{
    id: string;
    name: string;
    relationship: string;
    phone: string;
    isPrimary: boolean;
    consentGranted?: boolean;
  }>;
  taskAccessibilityMap: Record<
    string,
    {
      taskKey: string;
      preferredMethod: AssistanceMethod;
      methodScores: Record<string, number>;
      successCount: number;
      failureCount: number;
      lastUpdated: string;
    }
  >;
}

export interface ServerMedicationEvent {
  id: string;
  patientId: string;
  medicationId: string;
  medicationName: string;
  strength: string;
  slot: string;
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
