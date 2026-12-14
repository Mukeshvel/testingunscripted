import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  HelpCircle,
  Mic,
  Phone,
  RotateCcw,
  SkipForward,
  Square,
  Volume2,
} from 'lucide-react';
import { MEAL_META, PILL_COLOR_META, PILL_SHAPE_META, SLOT_META } from '../data/demoData';
import {
  composeDoseSpokenText,
  speakText,
  stopSpeaking,
  triggerHapticCue,
} from '../services/speechService';
import type {
  AccessibilityPreferences,
  CaregiverContact,
  ScheduledDoseItem,
} from '../types/dosebridge';
import {
  DoseQuantityVisual,
  MealContextVisual,
  TimeSlotVisual,
} from './PillVisual';

interface VoiceGuideScreenProps {
  patientName: string;
  preferences: AccessibilityPreferences;
  scheduledToday: ScheduledDoseItem[];
  nextDueDose: ScheduledDoseItem | null;
  primaryContact?: CaregiverContact;
  onMarkDose: (
    dose: ScheduledDoseItem,
    status: 'taken' | 'skipped',
    note?: string
  ) => void;
  onUndoDose: (dose: ScheduledDoseItem) => void;
  onOpenSchedule: () => void;
}

export const VoiceGuideScreen: React.FC<VoiceGuideScreenProps> = ({
  patientName,
  preferences,
  scheduledToday,
  nextDueDose,
  primaryContact,
  onMarkDose,
  onUndoDose,
  onOpenSchedule,
}) => {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [spokenBanner, setSpokenBanner] = useState<string>('');
  const [confirmSkip, setConfirmSkip] = useState(false);
  const [listeningMic, setListeningMic] = useState(false);

  const activeDose =
    (selectedKey
      ? scheduledToday.find((d) => d.key === selectedKey)
      : undefined) ??
    nextDueDose ??
    scheduledToday[0] ??
    null;

  const takenCount = scheduledToday.filter((d) => d.status === 'taken').length;
  const totalCount = scheduledToday.length;

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (preferences.autoSpeakGuidance && activeDose && activeDose.status === 'pending') {
      const sentence = composeDoseSpokenText(activeDose);
      setSpokenBanner(sentence);
      setIsSpeaking(true);
      speakText(sentence, preferences.speechSpeed, () => setIsSpeaking(false));
    }
  }, [activeDose?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const speakMessage = (message: string) => {
    setSpokenBanner(message);
    setIsSpeaking(true);
    triggerHapticCue(preferences.hapticCues, 20);
    speakText(message, preferences.speechSpeed, () => setIsSpeaking(false));
  };

  const handleStopAudio = () => {
    stopSpeaking();
    setIsSpeaking(false);
  };

  const handleReadActiveDose = () => {
    if (!activeDose) {
      speakMessage(
        `Hello ${patientName}. All of your scheduled medications for today are complete.`
      );
      return;
    }
    if (isSpeaking) {
      handleStopAudio();
      return;
    }
    speakMessage(composeDoseSpokenText(activeDose));
  };

  const handleConfirmTaken = () => {
    if (!activeDose) return;
    triggerHapticCue(preferences.hapticCues, [40, 30, 60]);
    onMarkDose(activeDose, 'taken');
    setConfirmSkip(false);
    setSelectedKey(null);
    speakMessage(
      `Confirmed. You took ${activeDose.medication.name}. Thank you, ${patientName}.`
    );
  };

  const handleConfirmSkip = () => {
    if (!activeDose) return;
    triggerHapticCue(preferences.hapticCues, 45);
    onMarkDose(activeDose, 'skipped', 'Skipped via Voice Guide');
    setConfirmSkip(false);
    setSelectedKey(null);
    speakMessage(
      `Okay, ${activeDose.medication.name} was marked as skipped for now.`
    );
  };

  const handleVoiceCommandSimulation = () => {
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
      handleReadActiveDose();
      return;
    }

    try {
      const rec = new Recognition();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setListeningMic(true);

      rec.onresult = (event) => {
        const transcript = (event.results[0]?.[0]?.transcript ?? '').toLowerCase();
        if (transcript.includes('took') || transcript.includes('done') || transcript.includes('yes')) {
          handleConfirmTaken();
        } else if (transcript.includes('skip') || transcript.includes('later')) {
          setConfirmSkip(true);
          speakMessage('Would you like to skip this dose? Tap Skip Dose to confirm.');
        } else if (transcript.includes('left') || transcript.includes('remaining')) {
          const left = totalCount - takenCount;
          speakMessage(`You have ${left} ${left === 1 ? 'dose' : 'doses'} remaining today.`);
        } else {
          handleReadActiveDose();
        }
      };
      rec.onerror = () => {
        setListeningMic(false);
        handleReadActiveDose();
      };
      rec.onend = () => setListeningMic(false);
      rec.start();
    } catch {
      setListeningMic(false);
      handleReadActiveDose();
    }
  };

  const allCompleted = totalCount > 0 && takenCount === totalCount;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Primary Visual-First Patient Column */}
        <section className="lg:col-span-7 space-y-5">
          {/* Audio Trigger Bar */}
          <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleReadActiveDose}
                className={`min-h-[60px] flex-1 sm:flex-initial px-6 py-3 rounded-2xl font-display font-bold text-lg inline-flex items-center justify-center gap-3 transition-colors ${
                  isSpeaking
                    ? 'bg-amber-700 text-white hover:bg-amber-800'
                    : 'bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)]'
                }`}
              >
                {isSpeaking ? (
                  <>
                    <Square className="w-6 h-6 fill-current shrink-0" aria-hidden="true" />
                    <span>Stop Audio</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-6 h-6 shrink-0" aria-hidden="true" />
                    <span>Hear Guidance</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleVoiceCommandSimulation}
                aria-label="Speak a voice command"
                className={`min-h-[60px] min-w-[60px] px-4 py-3 rounded-2xl border font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                  listeningMic
                    ? 'bg-red-700 text-white border-red-800'
                    : 'bg-[var(--surface-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)] hover:bg-slate-200'
                }`}
              >
                <Mic className="w-6 h-6 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {listeningMic ? 'Listening…' : 'Voice'}
                </span>
              </button>
            </div>

            <div className="text-left sm:text-right">
              <div className="text-xs font-semibold text-[var(--ink-muted)]">
                Today&apos;s Progress
              </div>
              <div className="font-display text-2xl font-bold tabular-nums text-[var(--ink-primary)]">
                {takenCount} of {totalCount} taken
              </div>
            </div>
          </div>

          {spokenBanner && (
            <div
              role="status"
              aria-live="polite"
              className="bg-[var(--accent-soft)] border border-[var(--accent-primary)]/30 rounded-2xl px-5 py-3.5 text-base font-medium text-[var(--ink-primary)]"
            >
              {spokenBanner}
            </div>
          )}

          {/* Main Text-Free Visual Pill Guidance Card */}
          {!activeDose ? (
            <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-8 text-center space-y-4">
              <CheckCircle2 className="w-16 h-16 text-emerald-700 mx-auto" aria-hidden="true" />
              <h1 className="font-display text-2xl font-bold">
                No Active Medications Scheduled
              </h1>
              <p className="text-[var(--ink-secondary)]">
                Add a medication from your prescription or daily schedule to begin guided reminders.
              </p>
              <button
                type="button"
                onClick={onOpenSchedule}
                className="min-h-[52px] px-6 py-3 rounded-2xl bg-[var(--accent-primary)] text-white font-semibold"
              >
                View Schedule
              </button>
            </div>
          ) : allCompleted && !selectedKey ? (
            <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-8 sm:p-10 text-center space-y-6">
              <div className="w-24 h-24 rounded-full bg-emerald-100 border-2 border-emerald-700 text-emerald-800 flex items-center justify-center mx-auto">
                <Check className="w-12 h-12 stroke-[3]" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h1 className="font-display text-3xl font-bold text-[var(--ink-primary)] text-balance">
                  All Done for Today, {patientName}
                </h1>
                <p className="text-lg text-[var(--ink-secondary)]">
                  All {totalCount} scheduled medications are marked complete.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    speakMessage(
                      `Great job ${patientName}. All ${totalCount} of your doses today are finished.`
                    )
                  }
                  className="min-h-[56px] px-6 py-3 rounded-2xl bg-[var(--accent-primary)] text-white font-bold inline-flex items-center justify-center gap-2"
                >
                  <Volume2 className="w-5 h-5" aria-hidden="true" />
                  <span>Hear Summary</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSchedule}
                  className="min-h-[56px] px-6 py-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] font-bold"
                >
                  Review Schedule
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-8 space-y-6">
              {/* Visual Context Row: Time of Day + Meal Cue */}
              <div className="flex items-center justify-between gap-4 pb-5 border-b border-[var(--border-hairline)]">
                <div className="flex items-center gap-4">
                  <TimeSlotVisual slot={activeDose.slot} size="lg" />
                  <div>
                    <div className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)]">
                      {SLOT_META[activeDose.slot].label}
                    </div>
                    <div className="font-mono-tabular text-base font-semibold text-[var(--ink-muted)]">
                      {activeDose.scheduledTime}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <MealContextVisual
                    mealContext={activeDose.medication.mealContext}
                    size="lg"
                  />
                  <span className="hidden sm:inline text-sm font-semibold text-[var(--ink-secondary)] max-w-[130px]">
                    {MEAL_META[activeDose.medication.mealContext].shortCue}
                  </span>
                </div>
              </div>

              {/* Oversized Visual Pill Tray (works without reading) */}
              <div className="bg-[var(--surface-subtle)] border border-[var(--border-hairline)] rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-5">
                <DoseQuantityVisual
                  shape={activeDose.medication.shape}
                  color={activeDose.medication.color}
                  quantity={activeDose.medication.quantity}
                  size="xl"
                />

                <div className="space-y-1">
                  <div className="font-display text-3xl sm:text-4xl font-bold text-[var(--ink-primary)]">
                    Take {activeDose.medication.quantity}{' '}
                    {activeDose.medication.quantity === 1 ? 'Pill' : 'Pills'}
                  </div>
                  <div className="text-lg font-semibold text-[var(--ink-secondary)]">
                    {activeDose.medication.name} · {activeDose.medication.strength}
                  </div>
                  <div className="text-sm text-[var(--ink-muted)]">
                    {PILL_COLOR_META[activeDose.medication.color].label} ·{' '}
                    {PILL_SHAPE_META[activeDose.medication.shape].label} ·{' '}
                    {MEAL_META[activeDose.medication.mealContext].shortCue}
                  </div>
                </div>
              </div>

              {/* Giant One-Tap Action Controls */}
              {activeDose.status === 'pending' ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={handleConfirmTaken}
                    className="w-full min-h-[72px] px-6 py-4 rounded-2xl bg-emerald-700 hover:bg-emerald-800 active:scale-[0.99] text-white font-display font-bold text-2xl inline-flex items-center justify-center gap-3 transition-all ease-settle duration-150 shadow-sm"
                  >
                    <Check className="w-8 h-8 stroke-[3]" aria-hidden="true" />
                    <span>I Took This</span>
                  </button>

                  {!confirmSkip ? (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmSkip(true);
                        speakMessage(
                          `Tap Skip Dose below if you need to skip ${activeDose.medication.name}.`
                        );
                      }}
                      className="w-full min-h-[56px] px-5 py-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--surface-subtle)] text-[var(--ink-secondary)] font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <SkipForward className="w-5 h-5" aria-hidden="true" />
                      <span>Need to Skip or Wait</span>
                    </button>
                  ) : (
                    <div className="p-4 rounded-2xl border border-amber-400 bg-amber-50 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                      <span className="font-semibold text-amber-950">
                        Mark {activeDose.medication.name} as skipped?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmSkip}
                          className="min-h-[48px] px-5 py-2 rounded-xl bg-amber-800 text-white font-bold"
                        >
                          Skip Dose
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmSkip(false)}
                          className="min-h-[48px] px-4 py-2 rounded-xl bg-white border border-amber-300 text-amber-950 font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle2
                      className={`w-7 h-7 ${
                        activeDose.status === 'taken'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-display font-bold text-lg">
                      {activeDose.status === 'taken'
                        ? 'Already Marked Taken'
                        : 'Marked as Skipped'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUndoDose(activeDose);
                      speakMessage(`${activeDose.medication.name} reset to due.`);
                    }}
                    className="min-h-[48px] px-4 py-2 rounded-xl bg-[var(--surface-card)] border border-[var(--border-hairline)] font-semibold inline-flex items-center gap-2 hover:bg-slate-100"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Undo Status</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Secondary Guided Controls & Dose Selector Column */}
        <aside className="lg:col-span-5 space-y-5">
          {/* Visual Dose Stepper for Today */}
          <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Today&apos;s Doses</h2>
              <button
                type="button"
                onClick={onOpenSchedule}
                className="min-h-[44px] px-3 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Full List
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {scheduledToday.map((item, idx) => {
                const isSelected = activeDose?.key === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setSelectedKey(item.key);
                      setConfirmSkip(false);
                      speakMessage(composeDoseSpokenText(item));
                    }}
                    className={`w-full min-h-[64px] px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center font-bold text-sm tabular-nums shrink-0">
                        {idx + 1}
                      </span>
                      <DoseQuantityVisual
                        shape={item.medication.shape}
                        color={item.medication.color}
                        quantity={1}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold truncate text-[var(--ink-primary)]">
                          {item.medication.name}
                        </div>
                        <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                          {SLOT_META[item.slot].label} · {item.scheduledTime}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-xs font-bold shrink-0 px-2.5 py-1 rounded-lg ${
                        item.status === 'taken'
                          ? 'bg-emerald-100 text-emerald-900'
                          : item.status === 'skipped'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-slate-200 text-slate-900'
                      }`}
                    >
                      {item.status === 'taken'
                        ? 'Taken'
                        : item.status === 'skipped'
                        ? 'Skipped'
                        : 'Due'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Spoken Help Buttons (zero typing required) */}
          <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold">Quick Audio Questions</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (!nextDueDose) {
                    speakMessage('You have no remaining doses left today.');
                  } else {
                    setSelectedKey(nextDueDose.key);
                    speakMessage(composeDoseSpokenText(nextDueDose));
                  }
                }}
                className="min-h-[52px] px-4 py-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)] font-semibold text-left inline-flex items-center gap-3"
              >
                <Volume2 className="w-5 h-5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                <span>What do I take right now?</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const left = scheduledToday.filter((d) => d.status === 'pending');
                  if (left.length === 0) {
                    speakMessage('All doses for today are completed.');
                  } else {
                    const names = left
                      .map((l) => `${l.medication.name} at ${SLOT_META[l.slot].label}`)
                      .join(', ');
                    speakMessage(
                      `You have ${left.length} remaining today: ${names}.`
                    );
                  }
                }}
                className="min-h-[52px] px-4 py-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)] font-semibold text-left inline-flex items-center gap-3"
              >
                <Volume2 className="w-5 h-5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                <span>What is left for today?</span>
              </button>

              {primaryContact && (
                <a
                  href={`tel:${primaryContact.phone.replace(/[^\d+]/g, '')}`}
                  onClick={() =>
                    speakMessage(
                      `Calling your primary caregiver, ${primaryContact.name}.`
                    )
                  }
                  className="min-h-[52px] px-4 py-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)] font-semibold text-left inline-flex items-center justify-between gap-3"
                >
                  <span className="inline-flex items-center gap-3">
                    <Phone className="w-5 h-5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                    <span>Call {primaryContact.name}</span>
                  </span>
                  <span className="text-xs font-mono-tabular text-[var(--ink-muted)]">
                    {primaryContact.phone}
                  </span>
                </a>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
