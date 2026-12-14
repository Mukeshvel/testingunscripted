import { MEAL_META, PILL_COLOR_META, SLOT_META, TACTILE_SYMBOL_META } from '../data/demoData';
import type {
  AdaptationModelAdapter,
  AdaptiveBarrierType,
  AssistanceHistoryRecord,
  AssistanceMethodId,
  DoseLog,
  Medication,
  PatientProfile,
  ScheduledDoseItem,
  TaskAccessibilityPreference,
} from '../types/dosebridge';

export const BARRIER_META: Record<
  AdaptiveBarrierType,
  {
    label: string;
    shortLabel: string;
    defaultMethod: AssistanceMethodId;
    fallbackMethod: AssistanceMethodId;
    category: 'identify' | 'quantity' | 'timing' | 'vision' | 'routine' | 'confirm' | 'supply' | 'clinical';
  }
> = {
  cannot_identify_medicine: {
    label: 'Patient cannot identify a medicine',
    shortLabel: 'Identify Box',
    defaultMethod: 'package_photo_tactile',
    fallbackMethod: 'human_support_handoff',
    category: 'identify',
  },
  misunderstands_quantity: {
    label: 'Patient misunderstands quantity',
    shortLabel: 'Count Pills',
    defaultMethod: 'animated_pill_count',
    fallbackMethod: 'package_photo_tactile',
    category: 'quantity',
  },
  misunderstands_timing: {
    label: 'Patient misunderstands timing',
    shortLabel: 'When to Take',
    defaultMethod: 'sun_moon_meal_anchor',
    fallbackMethod: 'proactive_chime_anchor',
    category: 'timing',
  },
  cannot_see_interface: {
    label: 'Patient cannot see the interface',
    shortLabel: 'Audio-First',
    defaultMethod: 'audio_first_screenless',
    fallbackMethod: 'human_support_handoff',
    category: 'vision',
  },
  forgets_routine: {
    label: 'Patient forgets the routine',
    shortLabel: 'Routine Cue',
    defaultMethod: 'proactive_chime_anchor',
    fallbackMethod: 'sun_moon_meal_anchor',
    category: 'routine',
  },
  unsure_if_taken: {
    label: 'Patient is unsure whether medication was taken',
    shortLabel: 'Already Taken?',
    defaultMethod: 'dose_log_reassurance',
    fallbackMethod: 'human_support_handoff',
    category: 'confirm',
  },
  medicine_not_arrived: {
    label: 'Patient reports medicine has not arrived',
    shortLabel: 'No Medicine',
    defaultMethod: 'supply_alert_escalation',
    fallbackMethod: 'human_support_handoff',
    category: 'supply',
  },
  requires_professional_help: {
    label: 'Patient requires professional assistance',
    shortLabel: 'Call Support',
    defaultMethod: 'human_support_handoff',
    fallbackMethod: 'human_support_handoff',
    category: 'clinical',
  },
};

export const METHOD_LABELS: Record<AssistanceMethodId, string> = {
  package_photo_tactile: 'Package Photo + Tactile Symbol Cue',
  animated_pill_count: 'Animated Pill-by-Pill Counting Guide',
  sun_moon_meal_anchor: 'Sun/Moon & Meal-Anchor Visuals',
  audio_first_screenless: 'Audio-First Screenless Quadrant Mode',
  proactive_chime_anchor: 'Proactive Chime + Daily Routine Anchor',
  dose_log_reassurance: 'Verified Dose Log Check & Duplicate Guard',
  supply_alert_escalation: 'Caregiver Supply Alert & Support Escalation',
  human_support_handoff: 'Direct Caregiver & Support Escalation',
};

export function getTaskKey(
  barrier: AdaptiveBarrierType,
  medication?: Medication
): string {
  const cat = BARRIER_META[barrier].category;
  return medication ? `${cat}:${medication.id}` : `${cat}:general`;
}

export const deterministicAdaptationAdapter: AdaptationModelAdapter = {
  id: 'deterministic-rule-engine-v1',
  recommendMethod({ barrier, patient, medication }) {
    const taskKey = getTaskKey(barrier, medication);
    const savedPref = patient.taskAccessibilityMap[taskKey];
    const meta = BARRIER_META[barrier];

    // Check if patient has a previously successful preferred method for this task
    if (savedPref && savedPref.successCount > savedPref.failureCount) {
      return {
        method: savedPref.preferredMethod,
        rationale: `Prioritized ${METHOD_LABELS[savedPref.preferredMethod]} because it succeeded ${savedPref.successCount} time(s) previously for this patient.`,
      };
    }

    // If default method previously failed more than succeeded, pivot to fallback
    if (
      savedPref &&
      (savedPref.methodScores[meta.defaultMethod] ?? 0) < 0 &&
      meta.fallbackMethod !== meta.defaultMethod
    ) {
      return {
        method: meta.fallbackMethod,
        rationale: `Switched to ${METHOD_LABELS[meta.fallbackMethod]} because ${METHOD_LABELS[meta.defaultMethod]} was previously ineffective.`,
      };
    }

    // Profile-aware deterministic adaptation rules
    if (
      patient.mode === 'audio_first_blind' &&
      barrier !== 'medicine_not_arrived' &&
      barrier !== 'requires_professional_help' &&
      barrier !== 'unsure_if_taken'
    ) {
      if (barrier === 'cannot_see_interface') {
        return {
          method: 'audio_first_screenless',
          rationale:
            'Patient profile requires audio-first interaction; activating full-quadrant spoken touch mode.',
        };
      }
      if (barrier === 'cannot_identify_medicine') {
        return {
          method: 'package_photo_tactile',
          rationale:
            'Guided tactile marker + spoken package physical cues for non-visual identification.',
        };
      }
    }

    return {
      method: meta.defaultMethod,
      rationale: `Selected ${METHOD_LABELS[meta.defaultMethod]} for "${meta.label}".`,
    };
  },
};

export interface AdaptivePlanResponse {
  barrier: AdaptiveBarrierType;
  method: AssistanceMethodId;
  rationale: string;
  spokenGuidanceEn: string;
  spokenGuidanceTa: string;
  teachBackPromptEn: string;
  teachBackPromptTa: string;
  requiresEscalation: boolean;
  shouldEnableAudioFirst: boolean;
  visualFocus:
    | 'package_and_tactile'
    | 'animated_count'
    | 'sun_moon_meal'
    | 'audio_quadrant'
    | 'log_status'
    | 'escalation_notice';
}

export function generateAdaptivePlan(params: {
  barrier: AdaptiveBarrierType;
  patient: PatientProfile;
  dose: ScheduledDoseItem | null;
  todayLogs: DoseLog[];
  adapter?: AdaptationModelAdapter;
}): AdaptivePlanResponse {
  const { barrier, patient, dose, todayLogs } = params;
  const adapter = params.adapter ?? deterministicAdaptationAdapter;
  const med = dose?.medication;
  const rec = adapter.recommendMethod({ barrier, patient, medication: med });

  const colorLabel = med ? PILL_COLOR_META[med.color].label.toLowerCase() : 'prescribed';
  const colorTa = med ? PILL_COLOR_META[med.color].taLabel : 'குறிப்பிட்ட';
  const tactileDesc = med
    ? med.tactileNote || TACTILE_SYMBOL_META[med.tactileSymbol].label
    : 'raised tactile mark';
  const qty = med?.quantity ?? 1;
  const slotLabelEn = dose ? SLOT_META[dose.slot].spokenPeriodEn : 'scheduled time';
  const slotLabelTa = dose ? SLOT_META[dose.slot].spokenPeriodTa : 'குறிப்பிட்ட நேரம்';
  const mealEn = med ? MEAL_META[med.mealContext].spokenEn : '';
  const mealTa = med ? MEAL_META[med.mealContext].spokenTa : '';

  switch (barrier) {
    case 'cannot_identify_medicine':
      return {
        barrier,
        method: rec.method,
        rationale: rec.rationale,
        spokenGuidanceEn: med
          ? `Look at or feel the package shown now. It has ${tactileDesc}. Inside is the ${colorLabel} ${med.shape}. Do not take any other bottle unless it matches.`
          : 'Hold your medicine package in front of the camera or feel for the raised tactile sticker.',
        spokenGuidanceTa: med
          ? `திரையில் உள்ள மருந்து பெட்டியைப் பார்க்கவும் அல்லது தடவிப் பார்க்கவும். இதில் ${tactileDesc} உள்ளது. இது ${colorTa} நிற மருந்து.`
          : 'மருந்து பெட்டியை கேமரா முன் காட்டவும் அல்லது மேடு அடையாளத்தைத் தடவிப் பார்க்கவும்.',
        teachBackPromptEn: med
          ? `Does your medicine package match this photo and have ${tactileDesc}?`
          : 'Did you find the matching medicine package?',
        teachBackPromptTa: 'உங்கள் கையில் உள்ள மருந்து இந்தப் படத்துடன் ஒத்துப்போகிறதா?',
        requiresEscalation: rec.method === 'human_support_handoff',
        shouldEnableAudioFirst: patient.preferences.audioFirstMode,
        visualFocus:
          rec.method === 'human_support_handoff'
            ? 'escalation_notice'
            : 'package_and_tactile',
      };

    case 'misunderstands_quantity':
      return {
        barrier,
        method: rec.method,
        rationale: rec.rationale,
        spokenGuidanceEn: `Count slowly with me. Take exactly ${qty} ${
          qty === 1 ? 'pill' : 'pills'
        } only. ${Array.from({ length: qty }, (_, i) => i + 1).join('... ')}. Stop at ${qty}.`,
        spokenGuidanceTa: `என்னுடன் சேர்ந்து எண்ணுங்கள். சரியாக ${qty} மாத்திரை மட்டுமே எடுக்க வேண்டும். ${qty} என்ற எண்ணிக்கையில் நிறுத்தவும்.`,
        teachBackPromptEn: `Confirm you are holding only ${qty} ${
          qty === 1 ? 'dose' : 'doses'
        } in your hand.`,
        teachBackPromptTa: `உங்கள் கையில் சரியாக ${qty} மாத்திரை மட்டுமே உள்ளதா?`,
        requiresEscalation: false,
        shouldEnableAudioFirst: patient.preferences.audioFirstMode,
        visualFocus: 'animated_count',
      };

    case 'misunderstands_timing':
      return {
        barrier,
        method: rec.method,
        rationale: rec.rationale,
        spokenGuidanceEn: `This dose belongs to ${slotLabelEn}. ${mealEn} It is not for other times of day.`,
        spokenGuidanceTa: `இந்த மருந்து ${slotLabelTa} எடுக்க வேண்டியது. ${mealTa}`,
        teachBackPromptEn: `Confirm you understand this is for ${slotLabelEn}.`,
        teachBackPromptTa: `இது ${slotLabelTa} எடுக்க வேண்டிய மருந்து என்பது தெளிவாக உள்ளதா?`,
        requiresEscalation: false,
        shouldEnableAudioFirst: patient.preferences.audioFirstMode,
        visualFocus: 'sun_moon_meal',
      };

    case 'cannot_see_interface':
      return {
        barrier,
        method: 'audio_first_screenless',
        rationale: rec.rationale,
        spokenGuidanceEn:
          'Switching to Audio-First Screenless Mode. Top left repeats instructions. Top right confirms you took it. Bottom left asks for help. Bottom right calls your caregiver.',
        spokenGuidanceTa:
          'குரல் வழி முறைக்கு மாற்றப்பட்டது. மேல் இடது புறம் மீண்டும் கேட்கவும், மேல் வலது புறம் மருந்து எடுத்ததை உறுதி செய்யவும்.',
        teachBackPromptEn: 'Can you hear these four voice buttons clearly?',
        teachBackPromptTa: 'இந்த குரல் வழிமுறைகள் தெளிவாகக் கேட்கின்றனவா?',
        requiresEscalation: false,
        shouldEnableAudioFirst: true,
        visualFocus: 'audio_quadrant',
      };

    case 'forgets_routine':
      return {
        barrier,
        method: rec.method,
        rationale: rec.rationale,
        spokenGuidanceEn: `Link this medicine to your ${slotLabelEn} habit. Keep the bottle next to your water glass or meal plate, and listen for the gentle chime reminder.`,
        spokenGuidanceTa: `உங்கள் ${slotLabelTa} பழக்கத்துடன் இந்த மருந்தை இணைத்துக் கொள்ளுங்கள். தண்ணீர் டம்ளருக்கு அருகில் வைக்கவும்.`,
        teachBackPromptEn: 'Will you keep this dose tied to your daily meal or water routine?',
        teachBackPromptTa: 'தினசரி உணவு நேரத்துடன் இந்த மருந்தை நினைவில் வைத்துக் கொள்வீர்களா?',
        requiresEscalation: false,
        shouldEnableAudioFirst: patient.preferences.audioFirstMode,
        visualFocus: 'sun_moon_meal',
      };

    case 'unsure_if_taken': {
      const matchedLog = med
        ? todayLogs.find(
            (l) =>
              l.medicationId === med.id &&
              (!dose || l.slot === dose.slot) &&
              l.status === 'taken'
          )
        : todayLogs[todayLogs.length - 1];

      const takenTimeStr = matchedLog
        ? new Date(matchedLog.recordedAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })
        : '';

      return {
        barrier,
        method: rec.method,
        rationale: rec.rationale,
        spokenGuidanceEn: matchedLog
          ? `Do not take another pill right now. Our log confirms you already took ${matchedLog.medicationName} today at ${takenTimeStr}.`
          : `Our log shows you have not taken this ${slotLabelEn} dose yet today. It is safe to take your scheduled dose now.`,
        spokenGuidanceTa: matchedLog
          ? `இப்போது மீண்டும் மாத்திரை எடுக்க வேண்டாம். இன்று ${takenTimeStr} மணிக்கு நீங்கள் இந்த மருந்தை எடுத்துவிட்டீர்கள்.`
          : `இன்று ${slotLabelTa} இந்த மருந்தை இன்னும் எடுக்கவில்லை. இப்போது எடுத்துக் கொள்ளலாம்.`,
        teachBackPromptEn: matchedLog
          ? 'Confirm you will wait until the next scheduled time and skip a duplicate pill.'
          : 'Confirm you understand this dose has not been taken yet today.',
        teachBackPromptTa: matchedLog
          ? 'இப்போது கூடுதல் மாத்திரை எடுக்காமல் அடுத்த நேரத்திற்குக் காத்திருப்பீர்களா?'
          : 'இந்த மருந்தை இப்போது எடுக்கலாம் என்பது தெளிவானதா?',
        requiresEscalation: false,
        shouldEnableAudioFirst: patient.preferences.audioFirstMode,
        visualFocus: 'log_status',
      };
    }

    case 'medicine_not_arrived':
      return {
        barrier,
        method: 'supply_alert_escalation',
        rationale: rec.rationale,
        spokenGuidanceEn:
          'We have notified your caregiver and pharmacy support desk that this medicine has not arrived. Do not substitute another bottle.',
        spokenGuidanceTa:
          'இந்த மருந்து இன்னும் வரவில்லை என்ற தகவல் உங்கள் குடும்பத்தினர் மற்றும் உதவி மையத்திற்கு அனுப்பப்பட்டுள்ளது.',
        teachBackPromptEn: 'Confirm you want to notify your caregiver about the missing supply.',
        teachBackPromptTa: 'மருந்து இல்லாததை குடும்பத்தினருக்குத் தெரிவிக்க வேண்டுமா?',
        requiresEscalation: true,
        shouldEnableAudioFirst: patient.preferences.audioFirstMode,
        visualFocus: 'escalation_notice',
      };

    case 'requires_professional_help':
    default:
      return {
        barrier,
        method: 'human_support_handoff',
        rationale: rec.rationale,
        spokenGuidanceEn:
          'Sending an assistance request to your family caregiver and Support Workspace. Please wait before taking an uncertain medicine.',
        spokenGuidanceTa:
          'உதவி மையத்திற்கும் உங்கள் குடும்பத்தினருக்கும் உடனடி உதவி தகவல் அனுப்பப்படுகிறது.',
        teachBackPromptEn: 'Confirm sending this support request now.',
        teachBackPromptTa: 'உதவி மையத்திற்கு தகவல் அனுப்பலாமா?',
        requiresEscalation: true,
        shouldEnableAudioFirst: patient.preferences.audioFirstMode,
        visualFocus: 'escalation_notice',
      };
  }
}

export function recordAdaptationOutcome(params: {
  patient: PatientProfile;
  medication?: Medication;
  barrier: AdaptiveBarrierType;
  methodUsed: AssistanceMethodId;
  adaptationReason: string;
  teachBackPrompt: string;
  worked: boolean;
  escalated: boolean;
}): PatientProfile {
  const {
    patient,
    medication,
    barrier,
    methodUsed,
    adaptationReason,
    teachBackPrompt,
    worked,
    escalated,
  } = params;

  const taskKey = getTaskKey(barrier, medication);
  const existing = patient.taskAccessibilityMap[taskKey];
  const prevScores = existing?.methodScores ?? {};
  const delta = worked ? 1 : -1;
  const updatedScores: Partial<Record<AssistanceMethodId, number>> = {
    ...prevScores,
    [methodUsed]: (prevScores[methodUsed] ?? 0) + delta,
  };

  // Determine highest-scoring preferred method
  let bestMethod: AssistanceMethodId = existing?.preferredMethod ?? methodUsed;
  let bestScore = updatedScores[bestMethod] ?? -999;
  for (const [m, score] of Object.entries(updatedScores) as [AssistanceMethodId, number][]) {
    if (score >= bestScore) {
      bestScore = score;
      bestMethod = m;
    }
  }

  const updatedTaskPref: TaskAccessibilityPreference = {
    taskKey,
    preferredMethod: bestMethod,
    methodScores: updatedScores,
    successCount: (existing?.successCount ?? 0) + (worked ? 1 : 0),
    failureCount: (existing?.failureCount ?? 0) + (worked ? 0 : 1),
    lastUpdated: new Date().toISOString(),
  };

  const historyEntry: AssistanceHistoryRecord = {
    id: `ah-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    patientId: patient.id,
    medicationId: medication?.id,
    medicationName: medication?.name,
    barrier,
    methodUsed,
    adaptationReason,
    teachBackPrompt,
    teachBackPassed: worked,
    worked,
    escalated,
    timestamp: new Date().toISOString(),
  };

  return {
    ...patient,
    taskAccessibilityMap: {
      ...patient.taskAccessibilityMap,
      [taskKey]: updatedTaskPref,
    },
    assistanceHistory: [historyEntry, ...patient.assistanceHistory].slice(0, 50),
  };
}
