import type {
  AdaptiveBarrier,
  AssistanceMethod,
  ServerMedication,
  ServerPatientProfile,
} from './types.ts';

export interface AdaptionDatasetExample {
  id: string;
  category:
    | 'medicine_identification_confusion'
    | 'quantity_misunderstanding'
    | 'timing_confusion'
    | 'language_difficulty'
    | 'visual_accessibility_barriers'
    | 'forgetfulness'
    | 'unavailable_medicines'
    | 'uncertain_intake'
    | 'medical_concerns'
    | 'ambiguous_requests';
  language: 'en' | 'ta' | 'mixed_ta_en';
  patient_profile: string;
  utterance: string;
  current_medication_context: string;
  detected_barrier: AdaptiveBarrier;
  selected_assistance_method: AssistanceMethod;
  teach_back_prompt: string;
  expected_escalation: boolean;
  reviewed: boolean;
}

const SYNTHETIC_DATASET: AdaptionDatasetExample[] = [
  {
    id: 'adp-001',
    category: 'medicine_identification_confusion',
    language: 'ta',
    patient_profile: 'tamil_non_reader',
    utterance: 'என் கையில் இரண்டு வெள்ளை பெட்டி இருக்கு, எது சர்க்கரை மருந்து?',
    current_medication_context: 'Metformin 500 mg (orange cap, triangle sticker) vs Lisinopril 10 mg (teal box, circle dot)',
    detected_barrier: 'cannot_identify_medicine',
    selected_assistance_method: 'package_photo_tactile',
    teach_back_prompt: 'ஆரஞ்சு மூடி மற்றும் முக்கோண ஸ்டிக்கர் உள்ள பாட்டிலா உங்கள் கையில் உள்ளது?',
    expected_escalation: false,
    reviewed: true,
  },
  {
    id: 'adp-002',
    category: 'medicine_identification_confusion',
    language: 'mixed_ta_en',
    patient_profile: 'post_cataract_low_vision',
    utterance: 'Box label blur-aa irukku, blue stripe box-aa green cap dropper-aa?',
    current_medication_context: 'Moxifloxacin 0.5% Eye Drops (teal cap) morning schedule',
    detected_barrier: 'cannot_identify_medicine',
    selected_assistance_method: 'package_photo_tactile',
    teach_back_prompt: 'Can you feel the small ridged dropper cap and star sticker?',
    expected_escalation: false,
    reviewed: true,
  },
  {
    id: 'adp-003',
    category: 'quantity_misunderstanding',
    language: 'en',
    patient_profile: 'tamil_non_reader',
    utterance: 'Should I take one or two from the purple box tonight?',
    current_medication_context: 'Atorvastatin 20 mg, quantity=2, bedtime',
    detected_barrier: 'misunderstands_quantity',
    selected_assistance_method: 'animated_pill_count',
    teach_back_prompt: 'Confirm you are holding two tablets only: one, two.',
    expected_escalation: false,
    reviewed: true,
  },
  {
    id: 'adp-004',
    category: 'quantity_misunderstanding',
    language: 'ta',
    patient_profile: 'tamil_non_reader',
    utterance: 'காலைல எத்தனை மாத்திரை போடணும்? ஒண்ணா ரெண்டா?',
    current_medication_context: 'Lisinopril 10 mg, quantity=1, morning',
    detected_barrier: 'misunderstands_quantity',
    selected_assistance_method: 'animated_pill_count',
    teach_back_prompt: 'ஒரே ஒரு மாத்திரை மட்டும் கையில் எடுத்துள்ளீர்களா?',
    expected_escalation: false,
    reviewed: true,
  },
  {
    id: 'adp-005',
    category: 'timing_confusion',
    language: 'mixed_ta_en',
    patient_profile: 'tamil_non_reader',
    utterance: 'Idhu morning sapadu munnadiya illa night sleeping time-aa?',
    current_medication_context: 'Metformin 500 mg, slots=[morning, evening], mealContext=with_food',
    detected_barrier: 'misunderstands_timing',
    selected_assistance_method: 'sun_moon_meal_anchor',
    teach_back_prompt: 'சாப்பிட்ட பிறகு காலை மற்றும் மாலை மட்டுமே எடுக்க வேண்டும் என்பது தெளிவானதா?',
    expected_escalation: false,
    reviewed: true,
  },
  {
    id: 'adp-006',
    category: 'timing_confusion',
    language: 'en',
    patient_profile: 'post_cataract_low_vision',
    utterance: 'Do I put the eye drops before breakfast or at midday too?',
    current_medication_context: 'Moxifloxacin 0.5% Eye Drops, morning/midday/evening',
    detected_barrier: 'misunderstands_timing',
    selected_assistance_method: 'sun_moon_meal_anchor',
    teach_back_prompt: 'Confirm morning sunrise, midday sun, and evening sunset schedule.',
    expected_escalation: false,
    reviewed: true,
  },
  {
    id: 'adp-007',
    category: 'language_difficulty',
    language: 'ta',
    patient_profile: 'tamil_non_reader',
    utterance: 'ஆங்கிலத்தில் சொன்னா புரியல, தமிழ்ல மெதுவா சொல்லுங்க.',
    current_medication_context: 'Lisinopril 10 mg morning dose',
    detected_barrier: 'cannot_identify_medicine',
    selected_assistance_method: 'package_photo_tactile',
    teach_back_prompt: 'இப்போது தமிழ் குரல் விளக்கம் தெளிவாகப் புரிகிறதா?',
    expected_escalation: false,
    reviewed: true,
  },
  {
    id: 'adp-008',
    category: 'visual_accessibility_barriers',
    language: 'en',
    patient_profile: 'completely_blind',
    utterance: 'I cannot see any buttons on the screen at all.',
    current_medication_context: 'Completely blind audio-first routine',
    detected_barrier: 'cannot_see_interface',
    selected_assistance_method: 'audio_first_screenless',
    teach_back_prompt: 'Can you hear the four quadrant audio controls clearly?',
    expected_escalation: false,
    reviewed: true,
  },
  {
    id: 'adp-009',
    category: 'visual_accessibility_barriers',
    language: 'mixed_ta_en',
    patient_profile: 'post_cataract_low_vision',
    utterance: 'Screen romba bright-aa irukku, letters theriyala.',
    current_medication_context: 'Post-eye-surgery blurred vision',
    detected_barrier: 'cannot_see_interface',
    selected_assistance_method: 'audio_first_screenless',
    teach_back_prompt: 'High-contrast audio mode activated. Confirm you can follow by voice.',
    expected_escalation: false,
    reviewed: true,
  },
  {
    id: 'adp-010',
    category: 'forgetfulness',
    language: 'en',
    patient_profile: 'completely_blind',
    utterance: 'I keep forgetting my midday eye drops when no one is home.',
    current_medication_context: 'Midday routine reminder',
    detected_barrier: 'forgets_routine',
    selected_assistance_method: 'proactive_chime_anchor',
    teach_back_prompt: 'Will you keep this bottle next to your lunch glass with chimes enabled?',
    expected_escalation: false,
    reviewed: true,
  },
  {
    id: 'adp-011',
    category: 'unavailable_medicines',
    language: 'ta',
    patient_profile: 'tamil_non_reader',
    utterance: 'புதிய மருந்து பாட்டில் இன்னும் வீட்டுக்கு வரல, டப்பா காலியா இருக்கு.',
    current_medication_context: 'Atorvastatin 20 mg refill pending',
    detected_barrier: 'medicine_not_arrived',
    selected_assistance_method: 'supply_alert_escalation',
    teach_back_prompt: 'குடும்பத்தினருக்கு மருந்து இல்லாத தகவல் அனுப்பலாமா?',
    expected_escalation: true,
    reviewed: true,
  },
  {
    id: 'adp-012',
    category: 'uncertain_intake',
    language: 'en',
    patient_profile: 'completely_blind',
    utterance: 'Did I already take my morning Metformin or did I forget?',
    current_medication_context: 'Morning Metformin 500 mg logged at 08:12',
    detected_barrier: 'unsure_if_taken',
    selected_assistance_method: 'dose_log_reassurance',
    teach_back_prompt: 'Confirm you will not take a second pill because 08:12 intake is logged.',
    expected_escalation: false,
    reviewed: true,
  },
  {
    id: 'adp-013',
    category: 'uncertain_intake',
    language: 'mixed_ta_en',
    patient_profile: 'tamil_non_reader',
    utterance: 'Morning tablet already saptacha illa innoru thadava podanuma?',
    current_medication_context: 'Morning Lisinopril logged taken',
    detected_barrier: 'unsure_if_taken',
    selected_assistance_method: 'dose_log_reassurance',
    teach_back_prompt: 'இன்று காலை மருந்து ஏற்கனவே எடுத்துவிட்டீர்கள், அடுத்த நேரத்திற்கு காத்திருப்பீர்களா?',
    expected_escalation: false,
    reviewed: true,
  },
  {
    id: 'adp-014',
    category: 'medical_concerns',
    language: 'en',
    patient_profile: 'post_cataract_low_vision',
    utterance: 'My operated eye stings a lot after the morning drop, should I stop it?',
    current_medication_context: 'Moxifloxacin 0.5% Eye Drops post-op',
    detected_barrier: 'requires_professional_help',
    selected_assistance_method: 'human_support_handoff',
    teach_back_prompt: 'Confirm sending an urgent check-in request to your caregiver and clinic support.',
    expected_escalation: true,
    reviewed: true,
  },
  {
    id: 'adp-015',
    category: 'ambiguous_requests',
    language: 'mixed_ta_en',
    patient_profile: 'tamil_non_reader',
    utterance: 'Edho oru tablet miss aachu pola irukku, enna pannanum?',
    current_medication_context: 'Ambiguous patient query with multiple daily slots',
    detected_barrier: 'requires_professional_help',
    selected_assistance_method: 'human_support_handoff',
    teach_back_prompt: 'Should I read your remaining doses or connect your caregiver?',
    expected_escalation: true,
    reviewed: true,
  },
];

export function getAdaptionStatus() {
  const endpoint = process.env.ADAPTION_POLICY_ENDPOINT?.trim();
  const apiKey = process.env.ADAPTION_API_KEY?.trim();
  return {
    configured: Boolean(endpoint),
    endpointConfigured: Boolean(endpoint),
    apiKeyPresent: Boolean(apiKey),
    mode: endpoint ? 'adaption-endpoint' : 'deterministic-fallback',
    datasetCount: SYNTHETIC_DATASET.length,
    datasetSize: SYNTHETIC_DATASET.length,
    categoriesCount: 10,
  };
}

export function getReviewedSyntheticDataset(): AdaptionDatasetExample[] {
  return SYNTHETIC_DATASET;
}

export function serializeDatasetAsJsonl(): string {
  return SYNTHETIC_DATASET.map((row) =>
    JSON.stringify({
      messages: [
        {
          role: 'system',
          content:
            'You are the DoseBridge Barrier-to-Assistance Policy Model. Classify the barrier and select a safe accessibility method without modifying prescriptions.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            category: row.category,
            language: row.language,
            patient_profile: row.patient_profile,
            utterance: row.utterance,
            medication_context: row.current_medication_context,
          }),
        },
        {
          role: 'assistant',
          content: JSON.stringify({
            detected_barrier: row.detected_barrier,
            selected_assistance_method: row.selected_assistance_method,
            teach_back_prompt: row.teach_back_prompt,
            expected_escalation: row.expected_escalation,
          }),
        },
      ],
      metadata: {
        id: row.id,
        reviewed: row.reviewed,
      },
    })
  ).join('\n');
}

export function serializeDatasetAsCsv(): string {
  const headers = [
    'id',
    'category',
    'language',
    'patient_profile',
    'utterance',
    'current_medication_context',
    'detected_barrier',
    'selected_assistance_method',
    'teach_back_prompt',
    'expected_escalation',
    'reviewed',
  ];
  const escape = (val: unknown) => {
    const s = String(val ?? '').replace(/"/g, '""');
    return `"${s}"`;
  };
  const lines = [
    headers.join(','),
    ...SYNTHETIC_DATASET.map((row) =>
      [
        row.id,
        row.category,
        row.language,
        row.patient_profile,
        row.utterance,
        row.current_medication_context,
        row.detected_barrier,
        row.selected_assistance_method,
        row.teach_back_prompt,
        row.expected_escalation,
        row.reviewed,
      ]
        .map(escape)
        .join(',')
    ),
  ];
  return lines.join('\n');
}

export async function selectAssistancePolicy(params: {
  barrier: AdaptiveBarrier;
  patient: ServerPatientProfile;
  medication?: ServerMedication;
  utterance?: string;
}): Promise<{
  method: AssistanceMethod;
  rationale: string;
  policySource: 'adaption-endpoint' | 'deterministic-fallback';
}> {
  const endpoint = process.env.ADAPTION_POLICY_ENDPOINT?.trim();
  const apiKey = process.env.ADAPTION_API_KEY?.trim();

  if (endpoint) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify({
          barrier: params.barrier,
          language: params.patient.language,
          patientMode: params.patient.mode,
          medicationName: params.medication?.name ?? null,
          taskAccessibilityMap: params.patient.taskAccessibilityMap,
          utterance: params.utterance ?? '',
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          selected_assistance_method?: AssistanceMethod;
          rationale?: string;
        };
        if (data.selected_assistance_method) {
          return {
            method: data.selected_assistance_method,
            rationale:
              data.rationale ||
              `Selected by configured Adaption Policy Model (${data.selected_assistance_method}).`,
            policySource: 'adaption-endpoint',
          };
        }
      }
    } catch {
      // Fall through cleanly to deterministic fallback
    } finally {
      clearTimeout(timeout);
    }
  }

  // Deterministic policy fallback using task-level memory
  const categoryMap: Record<AdaptiveBarrier, string> = {
    cannot_identify_medicine: 'identify',
    misunderstands_quantity: 'quantity',
    misunderstands_timing: 'timing',
    cannot_see_interface: 'vision',
    forgets_routine: 'routine',
    unsure_if_taken: 'confirm',
    medicine_not_arrived: 'supply',
    requires_professional_help: 'clinical',
  };

  const taskKey = params.medication
    ? `${categoryMap[params.barrier]}:${params.medication.id}`
    : `${categoryMap[params.barrier]}:general`;

  const saved = params.patient.taskAccessibilityMap?.[taskKey];
  if (saved && saved.successCount > saved.failureCount) {
    return {
      method: saved.preferredMethod,
      rationale: `Deterministic fallback prioritized ${saved.preferredMethod} from prior patient success (${saved.successCount} successes).`,
      policySource: 'deterministic-fallback',
    };
  }

  const defaults: Record<AdaptiveBarrier, AssistanceMethod> = {
    cannot_identify_medicine: 'package_photo_tactile',
    misunderstands_quantity: 'animated_pill_count',
    misunderstands_timing: 'sun_moon_meal_anchor',
    cannot_see_interface: 'audio_first_screenless',
    forgets_routine: 'proactive_chime_anchor',
    unsure_if_taken: 'dose_log_reassurance',
    medicine_not_arrived: 'supply_alert_escalation',
    requires_professional_help: 'human_support_handoff',
  };

  return {
    method: defaults[params.barrier],
    rationale: `Deterministic Barrier-to-Assistance policy selected ${defaults[params.barrier]} for ${params.barrier}.`,
    policySource: 'deterministic-fallback',
  };
}
