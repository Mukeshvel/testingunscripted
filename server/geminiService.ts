import { GoogleGenAI, Type } from '@google/genai';
import type { Content, FunctionDeclaration } from '@google/genai';
import { selectAssistancePolicy } from './adaptionService.ts';
import {
  confirmEventOnServer,
  escalateEventToCaregiver,
} from './schedulerService.ts';
import { dispatchOutreach } from './telephonyService.ts';
import type {
  AdaptiveBarrier,
  AssistanceMethod,
  ServerDoseLog,
  ServerMedication,
  ServerMedicationEvent,
  ServerPatientProfile,
} from './types.ts';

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

async function withTimeoutAndRetry<T>(
  operation: () => Promise<T>,
  timeoutMs = 20000,
  retries = 1
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await Promise.race([
        operation(),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error(`Gemini request timed out after ${Math.round(timeoutMs / 1000)}s`)),
            timeoutMs
          )
        ),
      ]);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'GEMINI_KEY_MISSING' || attempt === retries) {
        throw err;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Gemini request failed.');
}

export function getGeminiStatus() {
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  return {
    configured,
    model: 'gemini-4-hydrogen',
    mode: configured ? 'gemini-live' : 'mock-demo',
  };
}

export interface ExtractedPrescriptionResultItem {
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

export async function extractPrescriptionWithGemini(params: {
  mimeType: string;
  base64Data: string;
}): Promise<{ source: 'gemini'; items: ExtractedPrescriptionResultItem[] }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_KEY_MISSING');
  }

  const response = await withTimeoutAndRetry(
    () =>
      ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.base64Data,
          },
        },
        {
          text: [
            'Extract structured medication entries from this fictional demonstration prescription (image or PDF).',
            'STRICT SAFETY RULES:',
            '1. NEVER invent, guess, or hallucinate missing information. Leave missing strings empty "" (or null for quantity, [] for timing) and list those field names in missingFields.',
            '2. If handwriting or print is blurry/ambiguous, add the field name to uncertainFields and explain in confidenceNote.',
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
                timing: { type: Type.ARRAY, items: { type: Type.STRING } },
                duration: { type: Type.STRING },
                route: { type: Type.STRING },
                specialInstructions: { type: Type.STRING },
                uncertainFields: { type: Type.ARRAY, items: { type: Type.STRING } },
                missingFields: { type: Type.ARRAY, items: { type: Type.STRING } },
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
  }),
    22000,
    1
  );

  const parsed = JSON.parse((response.text ?? '{"items":[]}').trim()) as {
    items?: ExtractedPrescriptionResultItem[];
  };
  return {
    source: 'gemini',
    items: Array.isArray(parsed.items) ? parsed.items : [],
  };
}

export async function identifyPackageWithGemini(params: {
  mimeType: string;
  base64Data: string;
  barcodeText?: string;
  approvedMedicineNames: string[];
}) {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_KEY_MISSING');
  }

  const barcodeContext = params.barcodeText?.trim()
    ? `Scanned barcode/QR string: ${params.barcodeText.trim()}.`
    : 'No barcode string detected.';

  const response = await withTimeoutAndRetry(
    () =>
      ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.base64Data,
          },
        },
        {
          text: [
            'Perform OCR and visual candidate identification on this medicine package photo.',
            barcodeContext,
            `Approved patient medicines: ${params.approvedMedicineNames.join(', ') || 'None provided'}.`,
            'CRITICAL SAFETY RULE: OCR and visual recognition are candidate identification only, NEVER definitive verification.',
            'If blurry, partial, or unmatched, set status="unknown" or "ambiguous" and requiresHumanAssistance=true.',
          ].join('\n'),
        },
      ],
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          ocrText: { type: Type.STRING },
          candidateName: { type: Type.STRING },
          detectedStrength: { type: Type.STRING },
          status: { type: Type.STRING },
          visualCues: { type: Type.STRING },
          requiresHumanAssistance: { type: Type.BOOLEAN },
          confidence: { type: Type.STRING },
        },
        required: [
          'ocrText',
          'candidateName',
          'detectedStrength',
          'status',
          'visualCues',
          'requiresHumanAssistance',
          'confidence',
        ],
      },
    },
  }),
    18000,
    1
  );

  return JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
}

// =========================================================================
// 10-TOOL CONTEXTUAL MEDICATION ASSISTANCE AGENT
// =========================================================================

const AGENT_TOOLS: FunctionDeclaration[] = [
  {
    name: 'getMedicationSchedule',
    description: 'Fetch approved medications and daily schedule events for the current patient.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        slotFilter: {
          type: Type.STRING,
          description: 'Optional slot filter: morning, midday, evening, bedtime, or all.',
        },
      },
    },
  },
  {
    name: 'getApprovedInstructions',
    description: 'Get verified approved instructions, dose count, meal cue, and tactile cues for a specific approved medication.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        medicationId: { type: Type.STRING },
        medicationName: { type: Type.STRING },
      },
    },
  },
  {
    name: 'identifyRegisteredPackage',
    description: 'Look up registered physical medicine package references (photo, cap color, tactile sticker, barcode) from the verified database.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        cueOrName: { type: Type.STRING, description: 'Visual cue, color, tactile mark, or medicine name' },
      },
    },
  },
  {
    name: 'detectPatientBarrier',
    description: 'Classify the specific barrier preventing the patient from following their medication routine.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        barrier: {
          type: Type.STRING,
          description:
            'One of: cannot_identify_medicine, misunderstands_quantity, misunderstands_timing, cannot_see_interface, forgets_routine, unsure_if_taken, medicine_not_arrived, requires_professional_help',
        },
        utterance: { type: Type.STRING },
      },
      required: ['barrier'],
    },
  },
  {
    name: 'changeAssistanceMethod',
    description: 'Select an adaptive assistance method via the Barrier-to-Assistance Policy Model (Adaption endpoint or deterministic fallback) based on past success.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        barrier: { type: Type.STRING },
        medicationId: { type: Type.STRING },
      },
      required: ['barrier'],
    },
  },
  {
    name: 'conductTeachBack',
    description: 'Generate or evaluate a short voice/visual teach-back confirmation step for the patient.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        medicationId: { type: Type.STRING },
        barrier: { type: Type.STRING },
        patientUnderstood: {
          type: Type.BOOLEAN,
          description: 'Set if patient answered whether they understood the explanation.',
        },
      },
      required: ['barrier'],
    },
  },
  {
    name: 'getReportedIntakeHistory',
    description: 'Check today and recent intake history logs to verify whether a dose was already taken or skipped.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        medicationId: { type: Type.STRING },
      },
    },
  },
  {
    name: 'recordPatientConfirmation',
    description: 'Record that the patient confirmed taking a scheduled medication, enforcing duplicate confirmation protection.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        medicationId: { type: Type.STRING },
        slot: { type: Type.STRING },
      },
      required: ['medicationId', 'slot'],
    },
  },
  {
    name: 'requestHumanAssistance',
    description: 'Create an open support ticket in the Support Workspace when a patient is confused, package is unknown, or medical concern arises.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        reasonType: {
          type: Type.STRING,
          description: 'unknown_package, supply_missing, or patient_confusion',
        },
        summary: { type: Type.STRING },
      },
      required: ['reasonType', 'summary'],
    },
  },
  {
    name: 'escalateToCaregiver',
    description: 'Send an urgent caregiver alert and trigger configured outreach (real Twilio or simulated demo) to the authorized primary caregiver.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING },
        eventId: { type: Type.STRING },
      },
      required: ['summary'],
    },
  },
];

export interface AgentContextPayload {
  patient: ServerPatientProfile;
  approvedMedications: ServerMedication[];
  todayLogs: ServerDoseLog[];
  todayEvents: ServerMedicationEvent[];
  currentMedicationId?: string;
  currentSlot?: string;
  conversationHistory: Array<{ role: 'user' | 'assistant'; text: string }>;
  userUtterance: string;
}

export type AgentNavigationAction =
  | 'none'
  | 'next_dose'
  | 'previous_dose'
  | 'open_scanner'
  | 'enable_audio_first'
  | 'disable_audio_first';

function detectNavigationAction(utterance: string): AgentNavigationAction {
  const q = utterance.toLowerCase();
  if (q.includes('next dose') || q.includes('next medicine') || q.includes('அடுத்த')) {
    return 'next_dose';
  }
  if (q.includes('previous') || q.includes('go back') || q.includes('முந்தைய')) {
    return 'previous_dose';
  }
  if (q.includes('scan') || q.includes('camera') || q.includes('கேமரா')) {
    return 'open_scanner';
  }
  if (q.includes('audio first') || q.includes('blind mode') || q.includes('screenless')) {
    return 'enable_audio_first';
  }
  if (q.includes('visual mode') || q.includes('show screen')) {
    return 'disable_audio_first';
  }
  return 'none';
}

export interface AgentTurnResponse {
  source: 'gemini-agent' | 'deterministic-fastpath' | 'deterministic-fallback';
  replyEn: string;
  replyTa: string;
  detectedBarrier?: AdaptiveBarrier;
  selectedMethod?: AssistanceMethod;
  policySource?: string;
  teachBackPromptEn?: string;
  teachBackPromptTa?: string;
  navigationAction: AgentNavigationAction;
  toolsExecuted: Array<{ name: string; resultSummary: string }>;
  stateMutations: {
    confirmedDose?: {
      medicationId: string;
      medicationName: string;
      slot: string;
      duplicateBlocked: boolean;
    };
    enableAudioFirst?: boolean;
    teachBackOutcome?: {
      barrier: AdaptiveBarrier;
      methodUsed: AssistanceMethod;
      worked: boolean;
      reason: string;
      teachBackPrompt: string;
    };
    supportRequest?: { type: 'unknown_package' | 'supply_missing' | 'patient_confusion'; summary: string };
    caregiverAlert?: {
      title: string;
      message: string;
      severity: 'info' | 'warning' | 'urgent';
    };
  };
}

function isSimpleDeterministicIntent(utterance: string, navAction: AgentNavigationAction): boolean {
  const q = utterance.trim().toLowerCase();
  if (!q) return true;
  if (navAction !== 'none' && q.split(/\s+/).length <= 7) return true;
  const wordCount = q.split(/\s+/).length;
  if (wordCount > 9) return false;
  return (
    /\b(i took|took it|took my|taken|done|completed)\b/.test(q) ||
    /எடுத்தேன்/.test(q) ||
    /\b(already took|did i take|unsure|forgot if)\b/.test(q) ||
    /ஏற்கனவே/.test(q) ||
    /\b(how many|count|how much)\b/.test(q) ||
    /எத்தனை/.test(q) ||
    /\b(not arrived|empty|missing)\b/.test(q) ||
    /\b(cannot see|blind|audio first|screenless)\b/.test(q) ||
    /தெரியல/.test(q)
  );
}

export async function runMedicationAgentTurn(
  ctx: AgentContextPayload
): Promise<AgentTurnResponse> {
  const navigationAction = detectNavigationAction(ctx.userUtterance);
  const toolsExecuted: Array<{ name: string; resultSummary: string }> = [];
  const stateMutations: AgentTurnResponse['stateMutations'] = {};
  let detectedBarrier: AdaptiveBarrier | undefined;
  let selectedMethod: AssistanceMethod | undefined;
  let policySource: string | undefined;
  let teachBackPromptEn: string | undefined;
  let teachBackPromptTa: string | undefined;

  const approvedOnly = ctx.approvedMedications.filter(
    (m) => m.approvalStatus === 'approved' && m.active
  );

  const executeTool = async (name: string, args: Record<string, unknown>) => {
    switch (name) {
      case 'getMedicationSchedule': {
        const slotFilter = typeof args.slotFilter === 'string' ? args.slotFilter : 'all';
        const items = ctx.todayEvents
          .filter((e) => slotFilter === 'all' || e.slot === slotFilter)
          .map((e) => ({
            eventId: e.id,
            medicationId: e.medicationId,
            medicationName: e.medicationName,
            strength: e.strength,
            slot: e.slot,
            scheduledTime: e.scheduledTime,
            status: e.status,
          }));
        toolsExecuted.push({
          name,
          resultSummary: `Returned ${items.length} scheduled event(s).`,
        });
        return { schedule: items };
      }

      case 'getApprovedInstructions': {
        const med =
          approvedOnly.find(
            (m) =>
              m.id === args.medicationId ||
              (typeof args.medicationName === 'string' &&
                m.name.toLowerCase().includes(args.medicationName.toLowerCase()))
          ) ??
          approvedOnly.find((m) => m.id === ctx.currentMedicationId) ??
          approvedOnly[0];
        if (!med) {
          toolsExecuted.push({ name, resultSummary: 'No approved medication matched.' });
          return { found: false };
        }
        toolsExecuted.push({
          name,
          resultSummary: `Verified instructions for ${med.name} ${med.strength}.`,
        });
        return {
          found: true,
          medication: {
            id: med.id,
            name: med.name,
            strength: med.strength,
            quantity: med.quantity,
            slots: med.slots,
            mealContext: med.mealContext,
            spokenGuidanceEn: med.spokenGuidanceEn,
            spokenGuidanceTa: med.spokenGuidanceTa,
            tactileNote: med.tactileNote,
          },
        };
      }

      case 'identifyRegisteredPackage': {
        const cue = typeof args.cueOrName === 'string' ? args.cueOrName.toLowerCase() : '';
        const matches = approvedOnly.filter(
          (m) =>
            !cue ||
            m.name.toLowerCase().includes(cue) ||
            m.tactileNote.toLowerCase().includes(cue) ||
            m.color.toLowerCase().includes(cue)
        );
        toolsExecuted.push({
          name,
          resultSummary: `Found ${matches.length} registered reference package(s).`,
        });
        return {
          references: matches.map((m) => ({
            id: m.id,
            name: m.name,
            strength: m.strength,
            tactileSymbol: m.tactileSymbol,
            tactileNote: m.tactileNote,
            hasPhoto: Boolean(m.packageImageUrl),
          })),
        };
      }

      case 'detectPatientBarrier': {
        const b = String(args.barrier || 'requires_professional_help') as AdaptiveBarrier;
        detectedBarrier = b;
        if (b === 'cannot_see_interface') {
          stateMutations.enableAudioFirst = true;
        }
        toolsExecuted.push({ name, resultSummary: `Detected barrier: ${b}` });
        return { detectedBarrier: b };
      }

      case 'changeAssistanceMethod': {
        const b = String(
          args.barrier || detectedBarrier || 'requires_professional_help'
        ) as AdaptiveBarrier;
        const med =
          approvedOnly.find((m) => m.id === args.medicationId) ??
          approvedOnly.find((m) => m.id === ctx.currentMedicationId);
        const policy = await selectAssistancePolicy({
          barrier: b,
          patient: ctx.patient,
          medication: med,
          utterance: ctx.userUtterance,
        });
        selectedMethod = policy.method;
        policySource = policy.policySource;
        if (policy.method === 'audio_first_screenless') {
          stateMutations.enableAudioFirst = true;
        }
        toolsExecuted.push({
          name,
          resultSummary: `${policy.method} (${policy.policySource})`,
        });
        return policy;
      }

      case 'conductTeachBack': {
        const b = String(
          args.barrier || detectedBarrier || 'misunderstands_timing'
        ) as AdaptiveBarrier;
        const med =
          approvedOnly.find((m) => m.id === args.medicationId) ??
          approvedOnly.find((m) => m.id === ctx.currentMedicationId);
        teachBackPromptEn = med
          ? `Can you confirm the exact dose and timing for ${med.name}?`
          : 'Can you confirm you understood the instruction?';
        teachBackPromptTa = med
          ? `${med.name} மருந்தின் அளவும் நேரமும் இப்போது தெளிவாக உள்ளதா?`
          : 'இந்த வழிமுறை இப்போது தெளிவாகப் புரிகிறதா?';

        if (typeof args.patientUnderstood === 'boolean' && selectedMethod) {
          stateMutations.teachBackOutcome = {
            barrier: b,
            methodUsed: selectedMethod,
            worked: args.patientUnderstood,
            reason: `Agent teach-back recorded (${args.patientUnderstood ? 'understood' : 'needs help'}).`,
            teachBackPrompt: teachBackPromptEn,
          };
        }
        toolsExecuted.push({ name, resultSummary: `Teach-back prepared for ${b}.` });
        return { teachBackPromptEn, teachBackPromptTa };
      }

      case 'getReportedIntakeHistory': {
        const medId = typeof args.medicationId === 'string' ? args.medicationId : undefined;
        const logs = ctx.todayLogs.filter((l) => !medId || l.medicationId === medId);
        toolsExecuted.push({
          name,
          resultSummary: `Checked ${logs.length} intake record(s) today.`,
        });
        return { logs };
      }

      case 'recordPatientConfirmation': {
        const medId =
          typeof args.medicationId === 'string'
            ? args.medicationId
            : ctx.currentMedicationId || approvedOnly[0]?.id || '';
        const medObj = approvedOnly.find((m) => m.id === medId);
        const slot =
          typeof args.slot === 'string' ? args.slot : ctx.currentSlot || 'morning';
        const alreadyTaken = ctx.todayLogs.some(
          (l) => l.medicationId === medId && l.slot === slot && l.status === 'taken'
        );
        const ev = ctx.todayEvents.find(
          (e) => e.medicationId === medId && e.slot === slot
        );
        if (ev) {
          confirmEventOnServer(ev.id);
        }
        stateMutations.confirmedDose = {
          medicationId: medId,
          medicationName: medObj?.name ?? 'Verified Medication',
          slot,
          duplicateBlocked: alreadyTaken,
        };
        toolsExecuted.push({
          name,
          resultSummary: alreadyTaken
            ? `Duplicate blocked for ${medId} (${slot}).`
            : `Confirmed intake for ${medId} (${slot}).`,
        });
        return {
          recorded: !alreadyTaken,
          duplicateBlocked: alreadyTaken,
        };
      }

      case 'requestHumanAssistance': {
        const reasonType =
          args.reasonType === 'unknown_package' || args.reasonType === 'supply_missing'
            ? args.reasonType
            : 'patient_confusion';
        const summary =
          typeof args.summary === 'string' && args.summary.trim()
            ? args.summary.trim()
            : `Patient ${ctx.patient.name} requested assistance.`;
        stateMutations.supportRequest = { type: reasonType, summary };
        toolsExecuted.push({ name, resultSummary: `Created support ticket (${reasonType}).` });
        return { queued: true, reasonType, summary };
      }

      case 'escalateToCaregiver': {
        const summary =
          typeof args.summary === 'string' && args.summary.trim()
            ? args.summary.trim()
            : `Caregiver escalation requested for ${ctx.patient.name}.`;
        const primary =
          ctx.patient.contacts.find((c) => c.isPrimary) ?? ctx.patient.contacts[0];
        if (typeof args.eventId === 'string') {
          await escalateEventToCaregiver(args.eventId, summary);
        } else if (primary) {
          await dispatchOutreach({
            patientId: ctx.patient.id,
            channel: 'sms',
            toPhone: primary.phone,
            recipientLabel: primary.name,
            message: summary,
          });
        }
        stateMutations.caregiverAlert = {
          title: `Caregiver Escalation: ${ctx.patient.name}`,
          message: summary,
          severity: 'urgent',
        };
        toolsExecuted.push({
          name,
          resultSummary: `Escalated to ${primary?.name ?? 'Caregiver'}.`,
        });
        return { escalated: true };
      }

      default:
        return { error: `Unknown tool: ${name}` };
    }
  };

  // Fast-path deterministic routing for crisp, single-intent voice commands
  // to avoid unnecessary LLM latency and token cost while using the exact verified tools.
  const ai = getGeminiClient();
  if (!ai || isSimpleDeterministicIntent(ctx.userUtterance, navigationAction)) {
    return runDeterministicAgentFallback(
      ctx,
      executeTool,
      {
        getState: () => ({
          detectedBarrier,
          selectedMethod,
          policySource,
          teachBackPromptEn,
          teachBackPromptTa,
          navigationAction,
          toolsExecuted,
          stateMutations,
        }),
      },
      ai ? 'deterministic-fastpath' : 'deterministic-fallback'
    );
  }

  const systemInstruction = [
    'You are the DoseBridge Contextual Medication Assistance Agent.',
    'STRICT CLINICAL SAFETY RULES:',
    '1. NEVER invent medications, dosages, or medical advice. Only use data returned by tools from the approved medication database.',
    '2. NEVER prescribe or alter a medication plan.',
    '3. Keep replies concise, warm, plain-language, and suitable to be spoken aloud.',
    `4. Patient profile: ${ctx.patient.name} | Preferred language: ${
      ctx.patient.language === 'ta' ? 'Tamil (ta)' : 'English (en)'
    } | Mode: ${ctx.patient.mode}.`,
    `5. Current active medication context: medicationId=${ctx.currentMedicationId ?? 'none'}, slot=${ctx.currentSlot ?? 'none'}.`,
    '6. Always inspect tools before answering questions about schedule, intake status, or instructions. When a patient expresses confusion, call detectPatientBarrier, changeAssistanceMethod, and conductTeachBack.',
    '7. Return final output as JSON matching the required schema with replyEn and replyTa.',
  ].join('\n');

  const historyContents: Content[] = ctx.conversationHistory.slice(-6).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.text }],
  }));

  const contents: Content[] = [
    ...historyContents,
    { role: 'user', parts: [{ text: ctx.userUtterance }] },
  ];

  // Multi-turn Gemini Function Calling loop (max 3 tool rounds, with timeout/fallback safety)
  try {
    for (let round = 0; round < 3; round++) {
      const response = await withTimeoutAndRetry(
        () =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents,
            config: {
              systemInstruction,
              tools: [{ functionDeclarations: AGENT_TOOLS }],
            },
          }),
        16000,
        1
      );

    const fnCalls = response.functionCalls;
    const modelContent = response.candidates?.[0]?.content;

    if (!fnCalls || fnCalls.length === 0) {
      const raw = (response.text ?? '').trim();
      let replyEn = raw;
      let replyTa = raw;
      try {
        const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        const parsed = JSON.parse(cleaned) as { replyEn?: string; replyTa?: string };
        if (parsed.replyEn) replyEn = parsed.replyEn;
        if (parsed.replyTa) replyTa = parsed.replyTa;
      } catch {
        // Use plain spoken reply if model responded directly in prose
      }
      return {
        source: 'gemini-agent',
        replyEn: replyEn || 'I checked your verified medication plan.',
        replyTa: replyTa || replyEn || 'உங்கள் மருந்துத் திட்டம் சரிபார்க்கப்பட்டது.',
        detectedBarrier,
        selectedMethod,
        policySource,
        teachBackPromptEn,
        teachBackPromptTa,
        navigationAction,
        toolsExecuted,
        stateMutations,
      };
    }

    if (modelContent) {
      contents.push(modelContent);
    }

    const responseParts = [];
    for (const call of fnCalls) {
      const toolOutput = await executeTool(
        call.name ?? '',
        (call.args ?? {}) as Record<string, unknown>
      );
      responseParts.push({
        functionResponse: {
          id: call.id,
          name: call.name ?? '',
          response: toolOutput,
        },
      });
    }

    contents.push({
      role: 'user',
      parts: responseParts,
    });
  }

  // Final synthesis turn if tool rounds completed
    const finalResp = await withTimeoutAndRetry(
      () =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                replyEn: { type: Type.STRING },
                replyTa: { type: Type.STRING },
              },
              required: ['replyEn', 'replyTa'],
            },
          },
        }),
      15000,
      0
    );

    const parsedFinal = JSON.parse((finalResp.text ?? '{}').trim()) as {
      replyEn?: string;
      replyTa?: string;
    };

    return {
      source: 'gemini-agent',
      replyEn: parsedFinal.replyEn || 'I have updated your assistance plan.',
      replyTa: parsedFinal.replyTa || 'உங்கள் உதவி வழிகாட்டல் புதுப்பிக்கப்பட்டது.',
      detectedBarrier,
      selectedMethod,
      policySource,
      teachBackPromptEn,
      teachBackPromptTa,
      navigationAction,
      toolsExecuted,
      stateMutations,
    };
  } catch {
    // Graceful recovery to deterministic tool chain if Gemini times out or errors
    return runDeterministicAgentFallback(
      ctx,
      executeTool,
      {
        getState: () => ({
          detectedBarrier,
          selectedMethod,
          policySource,
          teachBackPromptEn,
          teachBackPromptTa,
          navigationAction,
          toolsExecuted,
          stateMutations,
        }),
      },
      'deterministic-fallback'
    );
  }
}

async function runDeterministicAgentFallback(
  ctx: AgentContextPayload,
  executeTool: (name: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>,
  helpers: {
    getState: () => Omit<AgentTurnResponse, 'source' | 'replyEn' | 'replyTa'>;
  },
  sourceLabel: 'deterministic-fastpath' | 'deterministic-fallback' = 'deterministic-fallback'
): Promise<AgentTurnResponse> {
  const q = ctx.userUtterance.toLowerCase();
  const activeMed =
    ctx.approvedMedications.find((m) => m.id === ctx.currentMedicationId) ??
    ctx.approvedMedications[0];

  if (q.includes('took') || q.includes('taken') || q.includes('done') || q.includes('எடுத்தேன்')) {
    const res = await executeTool('recordPatientConfirmation', {
      medicationId: activeMed?.id ?? '',
      slot: ctx.currentSlot ?? 'morning',
    });
    const dup = Boolean(res.duplicateBlocked);
    const snap = helpers.getState();
    return {
      source: sourceLabel,
      replyEn: dup
        ? `Stop. You already confirmed ${activeMed?.name ?? 'this medicine'} earlier today. Do not take another dose.`
        : `Confirmed. Recorded that you took ${activeMed?.name ?? 'your medicine'}.`,
      replyTa: dup
        ? `நிறுத்துங்கள். இன்று ${activeMed?.name ?? 'இந்த மருந்தை'} நீங்கள் ஏற்கனவே எடுத்துவிட்டீர்கள்.`
        : `உறுதி செய்யப்பட்டது. ${activeMed?.name ?? 'மருந்து'} எடுத்தது பதிவு செய்யப்பட்டது.`,
      ...snap,
    };
  }

  if (q.includes('already') || q.includes('sure') || q.includes('forgot') || q.includes('ஏற்கனவே')) {
    await executeTool('getReportedIntakeHistory', { medicationId: activeMed?.id });
    await executeTool('detectPatientBarrier', {
      barrier: 'unsure_if_taken',
      utterance: ctx.userUtterance,
    });
    await executeTool('changeAssistanceMethod', {
      barrier: 'unsure_if_taken',
      medicationId: activeMed?.id,
    });
    await executeTool('conductTeachBack', {
      barrier: 'unsure_if_taken',
      medicationId: activeMed?.id,
    });
    const taken = ctx.todayLogs.some(
      (l) => l.medicationId === activeMed?.id && l.status === 'taken'
    );
    const snap = helpers.getState();
    return {
      source: sourceLabel,
      replyEn: taken
        ? `Do not take another pill. Your log shows ${activeMed?.name} was already taken today.`
        : `Your log shows ${activeMed?.name ?? 'this dose'} has not been taken yet today.`,
      replyTa: taken
        ? `இப்போது மீண்டும் எடுக்க வேண்டாம். இன்று ${activeMed?.name} ஏற்கனவே எடுக்கப்பட்டுள்ளது.`
        : `இன்று ${activeMed?.name ?? 'இந்த மருந்து'} இன்னும் எடுக்கப்படவில்லை.`,
      ...snap,
    };
  }

  if (q.includes('how many') || q.includes('count') || q.includes('எத்தனை')) {
    await executeTool('detectPatientBarrier', { barrier: 'misunderstands_quantity' });
    await executeTool('changeAssistanceMethod', {
      barrier: 'misunderstands_quantity',
      medicationId: activeMed?.id,
    });
    await executeTool('conductTeachBack', {
      barrier: 'misunderstands_quantity',
      medicationId: activeMed?.id,
    });
    const qty = activeMed?.quantity ?? 1;
    const snap = helpers.getState();
    return {
      source: sourceLabel,
      replyEn: `Take ${qty} ${qty === 1 ? 'dose' : 'doses'} of ${activeMed?.name ?? 'this medicine'}.`,
      replyTa: `${activeMed?.name ?? 'இந்த மருந்தில்'} ${qty} மட்டும் எடுக்கவும்.`,
      ...snap,
    };
  }

  if (q.includes('not arrived') || q.includes('empty') || q.includes('missing') || q.includes('இல்லை')) {
    await executeTool('detectPatientBarrier', { barrier: 'medicine_not_arrived' });
    await executeTool('requestHumanAssistance', {
      reasonType: 'supply_missing',
      summary: `${ctx.patient.name} reported ${activeMed?.name ?? 'medicine'} has not arrived.`,
    });
    await executeTool('escalateToCaregiver', {
      summary: `${ctx.patient.name} reported missing medicine supply.`,
    });
    const snap = helpers.getState();
    return {
      source: sourceLabel,
      replyEn: 'I have alerted your caregiver and support desk that your medicine has not arrived.',
      replyTa: 'மருந்து இன்னும் வரவில்லை என்ற தகவல் உங்கள் குடும்பத்தினருக்கும் உதவி மையத்திற்கும் அனுப்பப்பட்டது.',
      ...snap,
    };
  }

  if (q.includes('see') || q.includes('blind') || q.includes('screen') || q.includes('தெரியல')) {
    await executeTool('detectPatientBarrier', { barrier: 'cannot_see_interface' });
    await executeTool('changeAssistanceMethod', { barrier: 'cannot_see_interface' });
    const snap = helpers.getState();
    return {
      source: sourceLabel,
      replyEn: 'Switching to Audio-First screenless mode for easier voice control.',
      replyTa: 'குரல் வழி திரை இல்லாத முறைக்கு மாற்றப்பட்டது.',
      ...snap,
    };
  }

  await executeTool('getMedicationSchedule', { slotFilter: 'all' });
  await executeTool('getApprovedInstructions', { medicationId: activeMed?.id });
  const snap = helpers.getState();
  return {
    source: sourceLabel,
    replyEn: activeMed
      ? activeMed.spokenGuidanceEn
      : 'All approved medications for today are complete.',
    replyTa: activeMed
      ? activeMed.spokenGuidanceTa
      : 'இன்றைய அனைத்து மருந்துகளும் எடுத்து முடிக்கப்பட்டுவிட்டன.',
    ...snap,
  };
}
