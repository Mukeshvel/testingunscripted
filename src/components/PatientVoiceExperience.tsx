import React, { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Camera,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Contrast,
  Eye,
  Headphones,
  HelpCircle,
  Languages,
  Mic,
  PackageSearch,
  PackageX,
  PhoneCall,
  PhoneForwarded,
  RotateCw,
  ShieldAlert,
  Sparkles,
  Square,
  SunMoon,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  X,
} from 'lucide-react';
import {
  generateAdaptivePlan,
  type AdaptivePlanResponse,
} from '../services/adaptiveEngine';
import {
  converseWithMedicationAgent,
  type AgentTurnResponse,
} from '../services/prescriptionService';
import {
  composeDoseSpokenText,
  inspectVoiceCapabilities,
  playAccessibleChime,
  recordAndTranscribeWithServer,
  speakText,
  stopSpeaking,
  triggerHapticCue,
} from '../services/speechService';
import type {
  AdaptiveBarrierType,
  CaregiverContact,
  DoseLog,
  Medication,
  MedicationEvent,
  PatientProfile,
  ScheduledDoseItem,
} from '../types/dosebridge';
import { CameraPackageScannerModal } from './CameraPackageScannerModal';
import {
  AnimatedDoseGuide,
  MealIllustration,
  PackagePhoto,
  TactileSymbolBadge,
  TimeIllustration,
} from './PillVisual';

interface PatientVoiceExperienceProps {
  patient: PatientProfile;
  approvedMedications: Medication[];
  scheduledToday: ScheduledDoseItem[];
  nextDueDose: ScheduledDoseItem | null;
  todayLogs: DoseLog[];
  todayEvents: MedicationEvent[];
  activeReminderDoseKey: string | null;
  onConfirmDose: (dose: ScheduledDoseItem) => { duplicateBlocked: boolean };
  onToggleHighContrast: () => void;
  onToggleAudioFirst: (forceValue?: boolean) => void;
  onToggleLanguage: () => void;
  onRecordAdaptation: (params: {
    medication?: Medication;
    barrier: AdaptiveBarrierType;
    methodUsed: AdaptivePlanResponse['method'];
    adaptationReason: string;
    teachBackPrompt: string;
    worked: boolean;
    escalated: boolean;
  }) => void;
  onEscalateToSupport: (
    type: 'unknown_package' | 'supply_missing' | 'patient_confusion',
    summary: string
  ) => void;
  onAgentStateMutations?: (
    mutations: AgentTurnResponse['stateMutations'],
    activeDose: ScheduledDoseItem | null
  ) => void;
}

export const PatientVoiceExperience: React.FC<PatientVoiceExperienceProps> = ({
  patient,
  approvedMedications,
  scheduledToday,
  nextDueDose,
  todayLogs,
  todayEvents,
  activeReminderDoseKey,
  onConfirmDose,
  onToggleHighContrast,
  onToggleAudioFirst,
  onToggleLanguage,
  onRecordAdaptation,
  onEscalateToSupport,
  onAgentStateMutations,
}) => {
  const [selectedDoseKey, setSelectedDoseKey] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [micListening, setMicListening] = useState(false);
  const [agentBusy, setAgentBusy] = useState(false);
  const [duplicateAlertActive, setDuplicateAlertActive] = useState(false);
  const [justConfirmed, setJustConfirmed] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [activePlan, setActivePlan] = useState<AdaptivePlanResponse | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [conversationHistory, setConversationHistory] = useState<
    Array<{ role: 'user' | 'assistant'; text: string }>
  >([]);
  const lastSpokenRef = useRef<{ en: string; ta: string; cacheKey?: string } | null>(null);

  const activeDose =
    (selectedDoseKey
      ? scheduledToday.find((d) => d.key === selectedDoseKey)
      : undefined) ??
    nextDueDose ??
    scheduledToday[0] ??
    null;

  const primaryContact: CaregiverContact | undefined =
    patient.contacts.find((c) => c.isPrimary) ?? patient.contacts[0];

  const lang = patient.language;
  const speed = patient.preferences.speechSpeed;
  const provider = patient.preferences.speechProvider;

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  // Keyboard navigation between scheduled doses (ArrowLeft / ArrowRight)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (scannerOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepDoseIndex(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepDoseIndex(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const announceAndSpeak = (
    enText: string,
    taText: string,
    cacheKey?: string
  ) => {
    lastSpokenRef.current = { en: enText, ta: taText, cacheKey };
    const text = lang === 'ta' ? taText : enText;
    setLiveAnnouncement(text);
    setAutoplayBlocked(false);
    setIsSpeaking(true);
    speakText(text, speed, () => setIsSpeaking(false), lang, provider, {
      cacheKey,
      onAutoplayBlocked: () => {
        setAutoplayBlocked(true);
        setIsSpeaking(false);
      },
    });
  };

  useEffect(() => {
    if (
      patient.preferences.autoSpeakGuidance &&
      activeDose &&
      activeDose.status === 'pending' &&
      !activePlan
    ) {
      const enSentence = composeDoseSpokenText(activeDose, 'en');
      const taSentence = composeDoseSpokenText(activeDose, 'ta');
      const cacheKey = `dose-${activeDose.medication.id}-${activeDose.slot}-${lang}-${speed}`;
      announceAndSpeak(enSentence, taSentence, cacheKey);
    }
  }, [activeDose?.key, patient.id, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePlayGuidance = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    setAutoplayBlocked(false);
    if (!activeDose) {
      announceAndSpeak(
        'All of your approved medications for today are complete.',
        'இன்றைய அனைத்து மருந்துகளும் எடுத்து முடிக்கப்பட்டுவிட்டன.',
        `all-done-${lang}-${speed}`
      );
      return;
    }
    const enSentence = composeDoseSpokenText(activeDose, 'en');
    const taSentence = composeDoseSpokenText(activeDose, 'ta');
    const cacheKey = `dose-${activeDose.medication.id}-${activeDose.slot}-${lang}-${speed}`;
    triggerHapticCue(patient.preferences.hapticCues, 20);
    announceAndSpeak(enSentence, taSentence, cacheKey);
  };

  const handleReplayLast = () => {
    if (lastSpokenRef.current) {
      announceAndSpeak(
        lastSpokenRef.current.en,
        lastSpokenRef.current.ta,
        lastSpokenRef.current.cacheKey
      );
      return;
    }
    handlePlayGuidance();
  };

  const stepDoseIndex = (delta: 1 | -1) => {
    if (scheduledToday.length === 0) return;
    const currentIdx = activeDose
      ? scheduledToday.findIndex((d) => d.key === activeDose.key)
      : 0;
    const nextIdx =
      (Math.max(0, currentIdx) + delta + scheduledToday.length) % scheduledToday.length;
    const target = scheduledToday[nextIdx];
    if (target) {
      setSelectedDoseKey(target.key);
      setActivePlan(null);
      announceAndSpeak(
        composeDoseSpokenText(target, 'en'),
        composeDoseSpokenText(target, 'ta'),
        `dose-${target.medication.id}-${target.slot}-${lang}-${speed}`
      );
    }
  };

  const handleTakeConfirmation = () => {
    if (!activeDose) {
      announceAndSpeak(
        'No scheduled medication remaining right now.',
        'இப்போது எடுக்க வேண்டிய மருந்து எதுவும் இல்லை.'
      );
      return;
    }

    const res = onConfirmDose(activeDose);
    if (res.duplicateBlocked) {
      setDuplicateAlertActive(true);
      playAccessibleChime('alert');
      triggerHapticCue(patient.preferences.hapticCues, [80, 50, 80]);
      announceAndSpeak(
        `Stop. You already confirmed ${activeDose.medication.name} today. Do not take another dose now.`,
        `நிறுத்துங்கள். இன்று ${activeDose.medication.name} மருந்தை நீங்கள் ஏற்கனவே எடுத்துவிட்டீர்கள். மீண்டும் எடுக்க வேண்டாம்.`
      );
      setTimeout(() => setDuplicateAlertActive(false), 5000);
      return;
    }

    setJustConfirmed(true);
    setActivePlan(null);
    setSelectedDoseKey(null);
    playAccessibleChime('confirm');
    triggerHapticCue(patient.preferences.hapticCues, [40, 30, 60]);
    announceAndSpeak(
      `Confirmed. You took ${activeDose.medication.name}. Well done.`,
      `உறுதி செய்யப்பட்டது. ${activeDose.medication.name} மருந்து எடுத்தது பதிவு செய்யப்பட்டது.`
    );
    setTimeout(() => setJustConfirmed(false), 3500);
  };

  const triggerBarrierAssistance = (barrier: AdaptiveBarrierType) => {
    const plan = generateAdaptivePlan({
      barrier,
      patient,
      dose: activeDose,
      todayLogs,
    });
    setActivePlan(plan);
    if (plan.shouldEnableAudioFirst && !patient.preferences.audioFirstMode) {
      onToggleAudioFirst(true);
    }
    if (barrier === 'medicine_not_arrived') {
      onEscalateToSupport(
        'supply_missing',
        `${patient.name} reported that ${activeDose?.medication.name ?? 'medication'} has not arrived.`
      );
    } else if (barrier === 'requires_professional_help') {
      onEscalateToSupport(
        'patient_confusion',
        `${patient.name} requested direct support assistance for ${activeDose?.medication.name ?? 'current routine'}.`
      );
    }
    playAccessibleChime('reminder');
    triggerHapticCue(patient.preferences.hapticCues, 40);
    announceAndSpeak(plan.spokenGuidanceEn, plan.spokenGuidanceTa);
  };

  const handleTeachBackOutcome = (worked: boolean) => {
    if (!activePlan) return;
    onRecordAdaptation({
      medication: activeDose?.medication,
      barrier: activePlan.barrier,
      methodUsed: activePlan.method,
      adaptationReason: activePlan.rationale,
      teachBackPrompt:
        lang === 'ta'
          ? activePlan.teachBackPromptTa
          : activePlan.teachBackPromptEn,
      worked,
      escalated: !worked || activePlan.requiresEscalation,
    });

    if (worked) {
      playAccessibleChime('confirm');
      announceAndSpeak(
        'Thank you. I will remember that this explanation helped you.',
        'நன்றி. இந்த விளக்கம் உங்களுக்கு உதவியது என்பதை நினைவில் வைத்துக் கொள்கிறேன்.'
      );
      setActivePlan(null);
    } else {
      playAccessibleChime('alert');
      onEscalateToSupport(
        'patient_confusion',
        `Teach-back failed for ${patient.name} (${activePlan.barrier}) using ${activePlan.method}. Escalated for human support.`
      );
      announceAndSpeak(
        'That is okay. I have notified your caregiver and support team to help you directly.',
        'பரவாயில்லை. உங்கள் குடும்பத்தினருக்கும் உதவி மையத்திற்கும் தகவல் அனுப்பப்பட்டுள்ளது.'
      );
      setActivePlan(null);
    }
  };

  const processPatientUtterance = async (utterance: string) => {
    const clean = utterance.trim();
    if (!clean) {
      handlePlayGuidance();
      return;
    }

    setAgentBusy(true);
    try {
      const response = await converseWithMedicationAgent({
        patient,
        approvedMedications,
        todayLogs,
        todayEvents,
        currentMedicationId: activeDose?.medication.id,
        currentSlot: activeDose?.slot,
        conversationHistory: conversationHistory.slice(-6),
        userUtterance: clean,
      });

      const assistantText = lang === 'ta' ? response.replyTa : response.replyEn;
      setConversationHistory((prev) =>
        [
          ...prev,
          { role: 'user' as const, text: clean },
          { role: 'assistant' as const, text: assistantText },
        ].slice(-8)
      );

      // Handle voice-guided navigation actions returned by the agent
      if (response.navigationAction === 'next_dose') {
        stepDoseIndex(1);
      } else if (response.navigationAction === 'previous_dose') {
        stepDoseIndex(-1);
      } else if (response.navigationAction === 'open_scanner') {
        setScannerOpen(true);
      } else if (
        response.navigationAction === 'enable_audio_first' ||
        response.audioFirstRecommended
      ) {
        if (!patient.preferences.audioFirstMode) {
          onToggleAudioFirst(true);
        }
      } else if (response.navigationAction === 'disable_audio_first') {
        if (patient.preferences.audioFirstMode) {
          onToggleAudioFirst(false);
        }
      }

      // Apply persistent state mutations (confirmation, teach-back outcome, caregiver/support alerts)
      if (response.stateMutations.confirmedDose) {
        if (response.stateMutations.confirmedDose.duplicateBlocked) {
          setDuplicateAlertActive(true);
          playAccessibleChime('alert');
          setTimeout(() => setDuplicateAlertActive(false), 5000);
        } else {
          setJustConfirmed(true);
          playAccessibleChime('confirm');
          setTimeout(() => setJustConfirmed(false), 3500);
        }
      }

      onAgentStateMutations?.(response.stateMutations, activeDose);

      // If the agent detected a barrier and suggested an adaptive method + teach-back, open visual recovery card
      if (response.detectedBarrier && response.selectedMethod) {
        const localVisual = generateAdaptivePlan({
          barrier: response.detectedBarrier,
          patient,
          dose: activeDose,
          todayLogs,
        });
        setActivePlan({
          ...localVisual,
          method: response.selectedMethod,
          spokenGuidanceEn: response.replyEn,
          spokenGuidanceTa: response.replyTa,
          teachBackPromptEn:
            response.teachBackPromptEn || localVisual.teachBackPromptEn,
          teachBackPromptTa:
            response.teachBackPromptTa || localVisual.teachBackPromptTa,
        });
      }

      announceAndSpeak(response.replyEn, response.replyTa);
    } catch {
      // Safe deterministic fallback if server is temporarily unreachable
      const lower = clean.toLowerCase();
      if (lower.includes('took') || lower.includes('done') || lower.includes('taken')) {
        handleTakeConfirmation();
      } else if (lower.includes('next')) {
        stepDoseIndex(1);
      } else if (lower.includes('prev') || lower.includes('back')) {
        stepDoseIndex(-1);
      } else if (lower.includes('scan') || lower.includes('camera')) {
        setScannerOpen(true);
      } else if (lower.includes('help') || lower.includes('nurse')) {
        triggerBarrierAssistance('requires_professional_help');
      } else {
        handlePlayGuidance();
      }
    } finally {
      setAgentBusy(false);
    }
  };

  const startBrowserSpeechRecognitionFallback = () => {
    const cap = inspectVoiceCapabilities();
    if (!cap.speechRecognitionSupported) {
      setMicListening(false);
      handlePlayGuidance();
      return;
    }

    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      setMicListening(false);
      handlePlayGuidance();
      return;
    }

    try {
      const rec = new Recognition();
      rec.lang = lang === 'ta' ? 'ta-IN' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setMicListening(true);

      rec.onresult = (event) => {
        const heard = event.results[0]?.[0]?.transcript ?? '';
        void processPatientUtterance(heard);
      };
      rec.onerror = () => {
        setMicListening(false);
        handlePlayGuidance();
      };
      rec.onend = () => setMicListening(false);
      rec.start();
    } catch {
      setMicListening(false);
      handlePlayGuidance();
    }
  };

  const handleVoiceMic = async () => {
    if (micListening || agentBusy) return;
    stopSpeaking();
    setIsSpeaking(false);
    triggerHapticCue(patient.preferences.hapticCues, 30);

    const cap = inspectVoiceCapabilities();
    // Prefer Browser SpeechRecognition when available (instant end-of-utterance detection),
    // and use server ElevenLabs STT MediaRecorder path when SpeechRecognition is absent or when user prefers ElevenLabs.
    if (cap.mediaRecorderSupported && (!cap.speechRecognitionSupported || provider === 'elevenlabs_stub')) {
      setMicListening(true);
      const sttRes = await recordAndTranscribeWithServer(lang, 4200);
      setMicListening(false);
      if (sttRes.transcript) {
        await processPatientUtterance(sttRes.transcript);
        return;
      }
      if (cap.speechRecognitionSupported) {
        startBrowserSpeechRecognitionFallback();
        return;
      }
      handlePlayGuidance();
      return;
    }

    startBrowserSpeechRecognitionFallback();
  };

  // AUDIO-FIRST SCREENLESS MODE (for completely blind patients — pure 4-quadrant high-contrast touch canvas, ZERO visible text)
  if (patient.preferences.audioFirstMode) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-slate-950 text-white p-4 sm:p-6 flex flex-col gap-4">
        <div className="sr-only" role="status" aria-live="assertive">
          {liveAnnouncement}
        </div>

        {/* Exit Audio-First Mode & voice icon bar (zero text) */}
        <div className="flex items-center justify-between max-w-4xl w-full mx-auto gap-2">
          <button
            type="button"
            onClick={() => onToggleLanguage()}
            aria-label={lang === 'ta' ? 'Switch spoken language to English' : 'Switch spoken language to Tamil'}
            className="min-h-[56px] min-w-[56px] rounded-2xl bg-slate-800 border-2 border-slate-500 flex items-center justify-center hover:bg-slate-700"
          >
            <Languages className="w-7 h-7" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleReplayLast}
            aria-label="Replay last spoken instruction"
            className="min-h-[56px] min-w-[56px] rounded-2xl bg-slate-800 border-2 border-slate-500 flex items-center justify-center hover:bg-slate-700"
          >
            <RotateCw className="w-7 h-7" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleVoiceMic}
            aria-label="Speak to medication assistance agent"
            className={`min-h-[56px] min-w-[72px] rounded-2xl border-2 flex items-center justify-center ${
              micListening || agentBusy
                ? 'bg-red-600 border-white animate-pulse'
                : 'bg-slate-800 border-slate-500 hover:bg-slate-700'
            }`}
          >
            <Mic className="w-7 h-7" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleAudioFirst(false);
              announceAndSpeak(
                'Returned to visual and audio guide.',
                'காட்சி மற்றும் குரல் வழி முறைக்கு மாற்றப்பட்டது.'
              );
            }}
            aria-label="Switch back to visual guidance mode"
            className="min-h-[56px] min-w-[56px] rounded-2xl bg-slate-800 border-2 border-slate-500 flex items-center justify-center hover:bg-slate-700"
          >
            <Eye className="w-7 h-7" aria-hidden="true" />
          </button>
        </div>

        {/* 4 Giant Tactile Quadrants (zero text) */}
        <div className="flex-1 max-w-4xl w-full mx-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={handlePlayGuidance}
            aria-label="Hear current medication instructions or stop speaking"
            className={`min-h-[160px] rounded-3xl bg-[#0047AB] border-4 border-white flex items-center justify-center active:scale-[0.98] transition-transform ${
              autoplayBlocked ? 'ring-4 ring-amber-400 animate-pulse' : ''
            }`}
          >
            {isSpeaking ? (
              <Square className="w-20 h-20 fill-current" aria-hidden="true" />
            ) : (
              <Volume2 className="w-24 h-24" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={handleTakeConfirmation}
            aria-label="Confirm I took this medication"
            className="min-h-[160px] rounded-3xl bg-emerald-700 border-4 border-white flex items-center justify-center active:scale-[0.98] transition-transform"
          >
            {duplicateAlertActive ? (
              <ShieldAlert className="w-24 h-24 text-amber-300" aria-hidden="true" />
            ) : (
              <Check className="w-24 h-24 stroke-[3]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => triggerBarrierAssistance('unsure_if_taken')}
            aria-label="Check if dose was already taken or report confusion"
            className="min-h-[160px] rounded-3xl bg-amber-700 border-4 border-white flex items-center justify-center active:scale-[0.98] transition-transform"
          >
            <HelpCircle className="w-24 h-24" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerBarrierAssistance('requires_professional_help');
            }}
            aria-label="Request caregiver or support help"
            className="min-h-[160px] rounded-3xl bg-slate-800 border-4 border-white flex items-center justify-center active:scale-[0.98] transition-transform"
          >
            <PhoneCall className="w-20 h-20" aria-hidden="true" />
          </button>
        </div>

        {/* If Teach-Back is active in blind mode, show two oversized Yes/No half-screen buttons */}
        {activePlan && (
          <div className="max-w-4xl w-full mx-auto grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => handleTeachBackOutcome(true)}
              aria-label="Yes, that explanation worked"
              className="min-h-[100px] rounded-3xl bg-emerald-600 border-4 border-white flex items-center justify-center"
            >
              <ThumbsUp className="w-12 h-12" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleTeachBackOutcome(false)}
              aria-label="No, I still need human help"
              className="min-h-[100px] rounded-3xl bg-red-700 border-4 border-white flex items-center justify-center"
            >
              <ThumbsDown className="w-12 h-12" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // STANDARD ZERO-TEXT VISUAL & VOICE PATIENT PLAN
  const allComplete =
    scheduledToday.length > 0 &&
    scheduledToday.every((s) => s.status === 'taken');

  const isReminderRinging = Boolean(
    activeDose && activeReminderDoseKey === activeDose.key
  );

  const assistantOrbState: 'idle' | 'listening' | 'processing' | 'speaking' | 'blocked' =
    micListening
      ? 'listening'
      : agentBusy
      ? 'processing'
      : isSpeaking
      ? 'speaking'
      : autoplayBlocked
      ? 'blocked'
      : 'idle';

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* Screen-reader live region (visually hidden) */}
      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      {/* Prominent Personal Voice Assistant Hub (Zero Visible Text) */}
      <div
        aria-label="Personal Voice Assistant Controls"
        className="bg-[var(--surface-card)] border-2 border-[var(--border-hairline)] rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Animated Voice Assistant Orb (Mic / Processing / Speaking) */}
          <button
            type="button"
            onClick={
              isSpeaking
                ? () => {
                    stopSpeaking();
                    setIsSpeaking(false);
                  }
                : handleVoiceMic
            }
            aria-label={
              assistantOrbState === 'listening'
                ? 'Listening to your voice'
                : assistantOrbState === 'processing'
                ? 'Understanding your medication request'
                : assistantOrbState === 'speaking'
                ? 'Assistant is speaking. Tap to interrupt.'
                : 'Tap to speak to your DoseBridge voice assistant'
            }
            className="relative w-[76px] h-[76px] rounded-full flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent-primary)]"
          >
            {/* Outer breathing / ripple aura */}
            <span
              aria-hidden="true"
              className={`absolute inset-0 rounded-full ${
                assistantOrbState === 'listening'
                  ? 'bg-red-500/35 animate-orb-ripple'
                  : assistantOrbState === 'speaking'
                  ? 'bg-emerald-500/35 animate-orb-ripple'
                  : assistantOrbState === 'processing'
                  ? 'bg-amber-500/35 animate-orb-breathe'
                  : assistantOrbState === 'blocked'
                  ? 'bg-amber-400/45 animate-pulse'
                  : 'bg-[var(--accent-primary)]/25 animate-orb-breathe'
              }`}
            />
            <span
              aria-hidden="true"
              className={`relative w-[64px] h-[64px] rounded-full border-2 flex items-center justify-center shadow-sm transition-colors ${
                assistantOrbState === 'listening'
                  ? 'bg-red-700 border-white text-white'
                  : assistantOrbState === 'speaking'
                  ? 'bg-emerald-700 border-white text-white'
                  : assistantOrbState === 'processing'
                  ? 'bg-amber-700 border-white text-white'
                  : 'bg-[var(--accent-primary)] border-white/80 text-white hover:bg-[var(--accent-primary-hover)]'
              }`}
            >
              {assistantOrbState === 'speaking' ? (
                <Square className="w-7 h-7 fill-current" aria-hidden="true" />
              ) : assistantOrbState === 'processing' ? (
                <Sparkles className="w-8 h-8 animate-spin" aria-hidden="true" />
              ) : (
                <Mic className="w-8 h-8" aria-hidden="true" />
              )}
            </span>
          </button>

          {/* Direct Play / Replay / Scan Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={handlePlayGuidance}
              aria-label={
                isSpeaking
                  ? 'Stop speaking'
                  : autoplayBlocked
                  ? 'Tap to enable and play medication voice guidance'
                  : 'Listen to current medication guidance'
              }
              className={`min-h-[58px] min-w-[72px] px-4 rounded-2xl flex items-center justify-center transition-colors ${
                isSpeaking
                  ? 'bg-amber-700 text-white'
                  : autoplayBlocked
                  ? 'bg-[var(--accent-primary)] text-white ring-4 ring-amber-400 animate-pulse'
                  : 'bg-[var(--surface-subtle)] border-2 border-[var(--border-hairline)] text-[var(--ink-primary)] hover:border-[var(--accent-primary)]'
              }`}
            >
              {isSpeaking ? (
                <Square className="w-7 h-7 fill-current" aria-hidden="true" />
              ) : (
                <Volume2 className="w-8 h-8 text-[var(--accent-primary)]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleReplayLast}
              aria-label="Replay last voice guidance"
              className="min-h-[58px] min-w-[58px] px-3 rounded-2xl border-2 border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-primary)] flex items-center justify-center hover:border-[var(--accent-primary)]"
            >
              <RotateCw className="w-7 h-7" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              aria-label="Open camera to scan medicine package"
              className="min-h-[58px] min-w-[58px] px-3 rounded-2xl border-2 border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-primary)] flex items-center justify-center hover:border-[var(--accent-primary)]"
            >
              <Camera className="w-7 h-7" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onToggleLanguage();
              announceAndSpeak(
                'Switched audio language to English.',
                'தமிழ் குரல் வழிகாட்டலுக்கு மாற்றப்பட்டது.'
              );
            }}
            aria-label={
              lang === 'ta'
                ? 'Current spoken language Tamil. Tap to switch to English.'
                : 'Current spoken language English. Tap to switch to Tamil.'
            }
            className={`min-h-[56px] min-w-[56px] rounded-2xl border-2 flex items-center justify-center transition-colors ${
              lang === 'ta'
                ? 'bg-[var(--status-warn-bg)] border-[var(--status-warn-border)] text-[var(--status-warn-ink)]'
                : 'bg-[var(--surface-subtle)] border-[var(--border-hairline)] text-[var(--ink-primary)]'
            }`}
          >
            <Languages className="w-7 h-7" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleAudioFirst(true);
              announceAndSpeak(
                'Audio-First blind touch mode activated.',
                'குரல் வழி திரை இல்லாத முறை இயக்கப்பட்டது.'
              );
            }}
            aria-label="Enable Audio-First screenless mode"
            className="min-h-[56px] min-w-[56px] rounded-2xl border-2 border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-primary)] flex items-center justify-center hover:border-[var(--accent-primary)]"
          >
            <Headphones className="w-7 h-7" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleHighContrast}
            aria-label="Toggle high contrast visual mode"
            aria-pressed={patient.preferences.highContrast}
            className={`min-h-[56px] min-w-[56px] rounded-2xl border-2 flex items-center justify-center ${
              patient.preferences.highContrast
                ? 'bg-[#0047AB] border-black text-white'
                : 'bg-[var(--surface-subtle)] border-[var(--border-hairline)] text-[var(--ink-primary)]'
            }`}
          >
            <Contrast className="w-7 h-7" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Zero-Text Visual Medication Plan Canvas */}
      {!activeDose ? (
        <div
          aria-label="No active medications in plan"
          className="bg-[var(--surface-card)] border-2 border-[var(--border-hairline)] rounded-3xl p-12 flex flex-col items-center justify-center gap-6"
        >
          <Sparkles className="w-20 h-20 text-[var(--accent-primary)]" aria-hidden="true" />
          <button
            type="button"
            onClick={handlePlayGuidance}
            aria-label="Hear status"
            className="min-h-[72px] min-w-[140px] rounded-3xl bg-[var(--accent-primary)] text-white flex items-center justify-center"
          >
            <Volume2 className="w-10 h-10" aria-hidden="true" />
          </button>
        </div>
      ) : allComplete && !selectedDoseKey ? (
        <div
          aria-label="All medications completed for today"
          className="bg-[var(--surface-card)] border-2 border-emerald-700 rounded-3xl p-10 sm:p-14 flex flex-col items-center justify-center gap-8"
        >
          <div className="w-32 h-32 rounded-full bg-emerald-100 border-4 border-emerald-700 text-emerald-800 flex items-center justify-center">
            <Check className="w-20 h-20 stroke-[3]" aria-hidden="true" />
          </div>

          {/* Visual orbs of completed doses */}
          <div className="flex items-center justify-center gap-3 flex-wrap">
            {scheduledToday.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setSelectedDoseKey(item.key);
                  announceAndSpeak(
                    composeDoseSpokenText(item, 'en'),
                    composeDoseSpokenText(item, 'ta'),
                    `dose-${item.medication.id}-${item.slot}-${lang}-${speed}`
                  );
                }}
                aria-label={`Inspect completed ${item.medication.name}`}
                className="w-16 h-16 rounded-2xl bg-emerald-50 border-2 border-emerald-600 flex items-center justify-center relative"
              >
                <TimeIllustration slot={item.slot} size="sm" />
                <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-emerald-700 text-white flex items-center justify-center">
                  <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <section
          aria-label={`Current medication visual plan for ${activeDose.medication.name}`}
          className={`bg-[var(--surface-card)] rounded-3xl p-5 sm:p-8 space-y-6 border-2 transition-colors ${
            isReminderRinging
              ? 'border-amber-600 ring-4 ring-amber-300/60'
              : 'border-[var(--border-hairline)]'
          }`}
        >
          {/* Row 1: Sun / Moon & Meal Visual Illustrations (zero text) */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <TimeIllustration slot={activeDose.slot} size="lg" />
              {isReminderRinging && (
                <div
                  className="w-14 h-14 rounded-2xl bg-amber-100 border-2 border-amber-700 text-amber-800 flex items-center justify-center animate-bounce"
                  aria-label="Medication reminder active"
                >
                  <BellRing className="w-8 h-8" aria-hidden="true" />
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <TactileSymbolBadge
                symbol={activeDose.medication.tactileSymbol}
                size="lg"
              />
              <MealIllustration
                mealContext={activeDose.medication.mealContext}
                size="lg"
              />
            </div>
          </div>

          {/* Row 2: Real Medicine Package Photo + Animated Pill Dosage Visual */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
            <div className="rounded-3xl bg-[var(--surface-subtle)] border-2 border-[var(--border-hairline)] overflow-hidden flex items-center justify-center min-h-[220px] p-3 relative">
              <PackagePhoto
                src={activeDose.medication.packageImageUrl}
                alt={activeDose.medication.name}
                shape={activeDose.medication.shape}
                color={activeDose.medication.color}
                className="w-full h-56 object-cover rounded-2xl"
                fallbackSize="xl"
              />
            </div>

            <div className="rounded-3xl bg-[var(--surface-subtle)] border-2 border-[var(--border-hairline)] p-6 flex flex-col items-center justify-center min-h-[220px]">
              <AnimatedDoseGuide
                shape={activeDose.medication.shape}
                color={activeDose.medication.color}
                quantity={activeDose.medication.quantity}
                highlightCounting={
                  activePlan?.visualFocus === 'animated_count'
                }
              />
            </div>
          </div>

          {/* Duplicate / Confirmation Visual Feedback (zero text) */}
          {duplicateAlertActive && (
            <div
              role="alert"
              aria-label="Duplicate confirmation prevented"
              className="p-5 rounded-3xl bg-[var(--status-warn-bg)] border-4 border-[var(--status-warn-border)] text-[var(--status-warn-ink)] flex items-center justify-center"
            >
              <ShieldAlert className="w-14 h-14" aria-hidden="true" />
            </div>
          )}

          {justConfirmed && (
            <div
              role="status"
              aria-label="Dose confirmed"
              className="p-5 rounded-3xl bg-[var(--status-ok-bg)] border-4 border-[var(--status-ok-border)] text-[var(--status-ok-ink)] flex items-center justify-center"
            >
              <CheckCheck className="w-14 h-14" aria-hidden="true" />
            </div>
          )}

          {/* Adaptive Teach-Back Visual Recovery Card (zero text) */}
          {activePlan && (
            <div
              aria-label="Adaptive assistance and teach-back check"
              className="p-5 rounded-3xl bg-[var(--accent-soft)] border-4 border-[var(--accent-primary)] space-y-5"
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() =>
                    announceAndSpeak(
                      activePlan.spokenGuidanceEn,
                      activePlan.spokenGuidanceTa
                    )
                  }
                  aria-label="Replay adaptive spoken explanation"
                  className="min-h-[56px] min-w-[80px] rounded-2xl bg-[var(--accent-primary)] text-white flex items-center justify-center"
                >
                  <Volume2 className="w-8 h-8" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setActivePlan(null)}
                  aria-label="Dismiss adaptive assistance"
                  className="min-h-[48px] min-w-[48px] rounded-2xl bg-[var(--surface-card)] border-2 border-[var(--border-hairline)] flex items-center justify-center"
                >
                  <X className="w-6 h-6" aria-hidden="true" />
                </button>
              </div>

              {/* Teach-Back Two-Icon Confirmation */}
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => handleTeachBackOutcome(true)}
                  aria-label="Yes, this explanation helped me understand"
                  className="min-h-[76px] rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center shadow-sm"
                >
                  <ThumbsUp className="w-10 h-10" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleTeachBackOutcome(false)}
                  aria-label="No, I still need another explanation or human help"
                  className="min-h-[76px] rounded-2xl bg-red-700 hover:bg-red-800 text-white flex items-center justify-center shadow-sm"
                >
                  <ThumbsDown className="w-10 h-10" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* Giant Primary Confirm Button (zero text) */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <button
              type="button"
              onClick={handleTakeConfirmation}
              aria-label={`Confirm I took ${activeDose.medication.name}`}
              className={`sm:col-span-9 min-h-[84px] rounded-3xl flex items-center justify-center transition-transform active:scale-[0.98] ${
                activeDose.status === 'taken'
                  ? 'bg-slate-700 text-white border-4 border-amber-400'
                  : 'bg-emerald-700 hover:bg-emerald-800 text-white'
              }`}
            >
              {activeDose.status === 'taken' ? (
                <ShieldAlert className="w-12 h-12 text-amber-300" aria-hidden="true" />
              ) : (
                <Check className="w-14 h-14 stroke-[3.5]" aria-hidden="true" />
              )}
            </button>

            {primaryContact ? (
              <a
                href={`tel:${primaryContact.phone.replace(/[^\d+]/g, '')}`}
                onClick={() =>
                  announceAndSpeak(
                    `Calling ${primaryContact.name}.`,
                    `${primaryContact.name} அவர்களை அழைக்கிறோம்.`
                  )
                }
                aria-label={`Call caregiver ${primaryContact.name}`}
                className="sm:col-span-3 min-h-[84px] rounded-3xl bg-[#0047AB] hover:bg-[#003580] text-white flex items-center justify-center"
              >
                <PhoneCall className="w-10 h-10" aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => triggerBarrierAssistance('requires_professional_help')}
                aria-label="Request human assistance"
                className="sm:col-span-3 min-h-[84px] rounded-3xl bg-[#0047AB] text-white flex items-center justify-center"
              >
                <PhoneForwarded className="w-10 h-10" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Zero-Text Adaptive Barrier Trigger Strip (Pure Visual Icons) */}
          <div
            aria-label="Ask for help with a specific barrier"
            className="pt-3 border-t-2 border-[var(--border-hairline)] grid grid-cols-4 sm:grid-cols-7 gap-2.5"
          >
            <button
              type="button"
              onClick={() => triggerBarrierAssistance('cannot_identify_medicine')}
              aria-label="Help: I cannot identify this medicine package"
              className="min-h-[60px] rounded-2xl bg-[var(--surface-subtle)] border-2 border-[var(--border-hairline)] hover:border-[var(--accent-primary)] flex items-center justify-center"
            >
              <PackageSearch className="w-7 h-7 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => triggerBarrierAssistance('misunderstands_quantity')}
              aria-label="Help: I am unsure how many pills to take"
              className="min-h-[60px] rounded-2xl bg-[var(--surface-subtle)] border-2 border-[var(--border-hairline)] hover:border-[var(--accent-primary)] flex items-center justify-center"
            >
              <HelpCircle className="w-7 h-7 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => triggerBarrierAssistance('misunderstands_timing')}
              aria-label="Help: I am unsure what time of day to take this"
              className="min-h-[60px] rounded-2xl bg-[var(--surface-subtle)] border-2 border-[var(--border-hairline)] hover:border-[var(--accent-primary)] flex items-center justify-center"
            >
              <SunMoon className="w-7 h-7 text-amber-700" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => triggerBarrierAssistance('cannot_see_interface')}
              aria-label="Help: I cannot see the screen clearly"
              className="min-h-[60px] rounded-2xl bg-[var(--surface-subtle)] border-2 border-[var(--border-hairline)] hover:border-[var(--accent-primary)] flex items-center justify-center"
            >
              <Headphones className="w-7 h-7 text-[var(--ink-primary)]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => triggerBarrierAssistance('unsure_if_taken')}
              aria-label="Help: Check if I already took this medication today"
              className="min-h-[60px] rounded-2xl bg-[var(--surface-subtle)] border-2 border-[var(--border-hairline)] hover:border-[var(--accent-primary)] flex items-center justify-center"
            >
              <CheckCheck className="w-7 h-7 text-emerald-700" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => triggerBarrierAssistance('medicine_not_arrived')}
              aria-label="Report: Medicine has not arrived or bottle is empty"
              className="min-h-[60px] rounded-2xl bg-[var(--surface-subtle)] border-2 border-[var(--border-hairline)] hover:border-amber-700 flex items-center justify-center"
            >
              <PackageX className="w-7 h-7 text-amber-800" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => triggerBarrierAssistance('requires_professional_help')}
              aria-label="Request professional or caregiver assistance"
              className="min-h-[60px] rounded-2xl bg-[var(--surface-subtle)] border-2 border-[var(--border-hairline)] hover:border-red-700 flex items-center justify-center"
            >
              <PhoneForwarded className="w-7 h-7 text-red-700" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* Visual Dose Progress Strip with Tactile Prev/Next Controls (zero text) */}
      {scheduledToday.length > 0 && (
        <div
          aria-label="Today's medication schedule orbs"
          className="flex items-center justify-center gap-3 flex-wrap pt-1"
        >
          {scheduledToday.length > 1 && (
            <button
              type="button"
              onClick={() => stepDoseIndex(-1)}
              aria-label="Previous scheduled dose"
              className="w-12 h-14 rounded-2xl border-2 border-[var(--border-hairline)] bg-[var(--surface-card)] flex items-center justify-center hover:border-[var(--accent-primary)]"
            >
              <ChevronLeft className="w-7 h-7" aria-hidden="true" />
            </button>
          )}

          {scheduledToday.map((item) => {
            const isCurrent = activeDose?.key === item.key;
            const isTaken = item.status === 'taken';
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setSelectedDoseKey(item.key);
                  setActivePlan(null);
                  announceAndSpeak(
                    composeDoseSpokenText(item, 'en'),
                    composeDoseSpokenText(item, 'ta'),
                    `dose-${item.medication.id}-${item.slot}-${lang}-${speed}`
                  );
                }}
                aria-label={`Select ${item.medication.name} for ${item.slot}`}
                className={`relative w-16 h-16 rounded-2xl border-2 flex items-center justify-center transition-transform ${
                  isCurrent
                    ? 'border-[var(--accent-primary)] ring-4 ring-[var(--accent-primary)]/30 scale-105 bg-[var(--surface-card)]'
                    : isTaken
                    ? 'border-emerald-600 bg-emerald-50'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-card)]'
                }`}
              >
                <TimeIllustration slot={item.slot} size="sm" />
                {isTaken && (
                  <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-emerald-700 text-white flex items-center justify-center">
                    <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                  </span>
                )}
              </button>
            );
          })}

          {scheduledToday.length > 1 && (
            <button
              type="button"
              onClick={() => stepDoseIndex(1)}
              aria-label="Next scheduled dose"
              className="w-12 h-14 rounded-2xl border-2 border-[var(--border-hairline)] bg-[var(--surface-card)] flex items-center justify-center hover:border-[var(--accent-primary)]"
            >
              <ChevronRight className="w-7 h-7" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <CameraPackageScannerModal
        open={scannerOpen}
        approvedMedications={approvedMedications}
        language={lang}
        speechSpeed={speed}
        zeroTextMode={true}
        onClose={() => setScannerOpen(false)}
        onEscalateUnknown={(reason) => {
          onEscalateToSupport('unknown_package', `${patient.name}: ${reason}`);
          announceAndSpeak(
            'Package not recognized. Sent a request to your caregiver and support team.',
            'மருந்துப் பெட்டி அடையாளம் தெரியவில்லை. உதவி மையத்திற்கு தகவல் அனுப்பப்பட்டுள்ளது.'
          );
        }}
        onMatchedMedication={(med) => {
          const matchingDose = scheduledToday.find((d) => d.medication.id === med.id);
          if (matchingDose) {
            setSelectedDoseKey(matchingDose.key);
            announceAndSpeak(
              composeDoseSpokenText(matchingDose, 'en'),
              composeDoseSpokenText(matchingDose, 'ta'),
              `dose-${matchingDose.medication.id}-${matchingDose.slot}-${lang}-${speed}`
            );
          } else {
            announceAndSpeak(
              `This package is ${med.name}, but it is not scheduled right now.`,
              `இது ${med.name} மருந்து. ஆனால் இப்போது எடுக்க வேண்டிய நேரமில்லை.`
            );
          }
        }}
      />
    </div>
  );
};
