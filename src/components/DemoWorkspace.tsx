import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Eye,
  Headphones,
  History,
  Languages,
  PackageSearch,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { MEAL_META, SLOT_META, TACTILE_SYMBOL_META } from '../data/demoData';
import {
  BARRIER_META,
  generateAdaptivePlan,
  METHOD_LABELS,
} from '../services/adaptiveEngine';
import type { ServerHealthStatus, ServerSchedulerSnapshot } from '../services/prescriptionService';
import { playAccessibleChime, speakText } from '../services/speechService';
import type {
  AdaptiveBarrierType,
  AssistanceMethodId,
  DoseBridgeState,
  Medication,
  PatientProfile,
  ScheduledDoseItem,
} from '../types/dosebridge';
import {
  MealIllustration,
  PackagePhoto,
  TactileSymbolBadge,
  TimeIllustration,
} from './PillVisual';

interface DemoWorkspaceProps {
  state: DoseBridgeState;
  activePatient: PatientProfile;
  scheduledToday: ScheduledDoseItem[];
  serverHealth: ServerHealthStatus;
  schedulerSnapshot: ServerSchedulerSnapshot | null;
  onSelectPatient: (patientId: string) => void;
  onToggleAcceleratedDemo: () => void;
  onTriggerNextReminder: () => void;
  onSimulateFollowUpEscalation: () => void;
  onRecordAdaptation: (params: {
    medication?: Medication;
    barrier: AdaptiveBarrierType;
    methodUsed: AssistanceMethodId;
    adaptationReason: string;
    teachBackPrompt: string;
    worked: boolean;
    escalated: boolean;
  }) => void;
  onUpdatePatientPreferences: (
    patientId: string,
    updates: Partial<PatientProfile['preferences']> & { mode?: PatientProfile['mode'] }
  ) => void;
  onEscalateToSupport: (
    type: 'unknown_package' | 'supply_missing' | 'patient_confusion',
    summary: string
  ) => void;
  onResetDemo: () => void;
  onSwitchToPatientView: () => void;
}

interface ScenarioRunSummary {
  scenarioId: string;
  title: string;
  patientName: string;
  barrier: AdaptiveBarrierType;
  previousMethod?: AssistanceMethodId;
  selectedMethod: AssistanceMethodId;
  comprehensionResult: string;
  memoryNote: string;
  isSimulatedNotice: boolean;
}

const PIPELINE_STEPS = [
  { num: '01', label: 'Rx Upload / Photo' },
  { num: '02', label: 'Gemini Structured Extract' },
  { num: '03', label: 'Human Support Gate' },
  { num: '04', label: 'Adaptive Delivery' },
  { num: '05', label: 'Teach-Back Memory' },
  { num: '06', label: 'Proactive Escalation' },
];

export const DemoWorkspace: React.FC<DemoWorkspaceProps> = ({
  state,
  activePatient,
  scheduledToday,
  serverHealth,
  schedulerSnapshot,
  onSelectPatient,
  onToggleAcceleratedDemo,
  onTriggerNextReminder,
  onSimulateFollowUpEscalation,
  onRecordAdaptation,
  onUpdatePatientPreferences,
  onEscalateToSupport,
  onResetDemo,
  onSwitchToPatientView,
}) => {
  const [lastRun, setLastRun] = useState<ScenarioRunSummary | null>(null);
  const [selectedCompareMedName, setSelectedCompareMedName] = useState<string>('Lisinopril');

  const firstDose = scheduledToday[0] ?? null;

  // Unique medication names across approved medications for comparison showcase
  const approvedMeds = useMemo(
    () => state.medications.filter((m) => m.approvalStatus === 'approved' && m.active),
    [state.medications]
  );

  const referenceMed = useMemo(() => {
    return (
      approvedMeds.find((m) =>
        m.name.toLowerCase().includes(selectedCompareMedName.toLowerCase())
      ) ?? approvedMeds[0]
    );
  }, [approvedMeds, selectedCompareMedName]);

  const distinctMedNames = useMemo(() => {
    const names = Array.from(new Set(approvedMeds.map((m) => m.name)));
    return names.length > 0 ? names : ['Lisinopril'];
  }, [approvedMeds]);

  const runScenario = (id: string) => {
    if (id === 'tamil_non_reader') {
      const lakshmi = state.patients.find((p) => p.id === 'patient-lakshmi') ?? activePatient;
      onSelectPatient(lakshmi.id);
      onUpdatePatientPreferences(lakshmi.id, {
        audioFirstMode: false,
        highContrast: false,
        mode: 'visual_zero_text',
      });
      const lakshmiMed = state.medications.find(
        (m) => m.patientId === lakshmi.id && m.approvalStatus === 'approved'
      );
      const plan = generateAdaptivePlan({
        barrier: 'forgets_routine',
        patient: lakshmi,
        dose: lakshmiMed
          ? {
              key: `demo-${lakshmiMed.id}`,
              medication: lakshmiMed,
              slot: lakshmiMed.slots[0] ?? 'morning',
              scheduledTime: SLOT_META[lakshmiMed.slots[0] ?? 'morning'].defaultTime,
              status: 'pending',
            }
          : null,
        todayLogs: state.logs.filter((l) => l.patientId === lakshmi.id),
      });
      playAccessibleChime('reminder');
      speakText(plan.spokenGuidanceTa, lakshmi.preferences.speechSpeed, undefined, 'ta');
      setLastRun({
        scenarioId: id,
        title: 'Scenario 1: Tamil-Speaking Non-Reader',
        patientName: lakshmi.name,
        barrier: 'forgets_routine',
        selectedMethod: plan.method,
        comprehensionResult: 'Zero-text sun/meal illustrations paired with Tamil spoken guidance.',
        memoryNote: 'Routine chime anchor active with zero visible text in Patient view.',
        isSimulatedNotice: false,
      });
      return;
    }

    if (id === 'post_op_low_vision') {
      const arthur = state.patients.find((p) => p.id === 'patient-arthur') ?? activePatient;
      onSelectPatient(arthur.id);
      onUpdatePatientPreferences(arthur.id, {
        highContrast: true,
        audioFirstMode: false,
        mode: 'high_contrast_post_op',
      });
      const arthurMed = state.medications.find(
        (m) => m.patientId === arthur.id && m.approvalStatus === 'approved'
      );
      const plan = generateAdaptivePlan({
        barrier: 'misunderstands_timing',
        patient: arthur,
        dose: arthurMed
          ? {
              key: `demo-${arthurMed.id}`,
              medication: arthurMed,
              slot: arthurMed.slots[0] ?? 'morning',
              scheduledTime: SLOT_META[arthurMed.slots[0] ?? 'morning'].defaultTime,
              status: 'pending',
            }
          : null,
        todayLogs: state.logs.filter((l) => l.patientId === arthur.id),
      });
      playAccessibleChime('reminder');
      speakText(plan.spokenGuidanceEn, arthur.preferences.speechSpeed, undefined, 'en');
      setLastRun({
        scenarioId: id,
        title: 'Scenario 2: Temporary Post-Cataract Low Vision',
        patientName: arthur.name,
        barrier: 'misunderstands_timing',
        selectedMethod: plan.method,
        comprehensionResult: 'Switched to high-contrast 21:1 visual plan with large tactile anchors.',
        memoryNote: 'High-contrast accessibility profile applied cleanly without altering clinical text.',
        isSimulatedNotice: false,
      });
      return;
    }

    if (id === 'completely_blind') {
      const meera = state.patients.find((p) => p.id === 'patient-meera') ?? activePatient;
      onSelectPatient(meera.id);
      onUpdatePatientPreferences(meera.id, {
        audioFirstMode: true,
        highContrast: true,
        mode: 'audio_first_blind',
      });
      const plan = generateAdaptivePlan({
        barrier: 'cannot_see_interface',
        patient: meera,
        dose: null,
        todayLogs: state.logs.filter((l) => l.patientId === meera.id),
      });
      playAccessibleChime('confirm');
      speakText(plan.spokenGuidanceEn, meera.preferences.speechSpeed, undefined, 'en');
      setLastRun({
        scenarioId: id,
        title: 'Scenario 3: Completely Blind Audio-First Patient',
        patientName: meera.name,
        barrier: 'cannot_see_interface',
        selectedMethod: plan.method,
        comprehensionResult: '4-quadrant screenless touch layout + voice assistant guidance enabled.',
        memoryNote: 'Patient can operate core medication actions without looking at screen.',
        isSimulatedNotice: false,
      });
      return;
    }

    if (id === 'unknown_package') {
      const plan = generateAdaptivePlan({
        barrier: 'cannot_identify_medicine',
        patient: activePatient,
        dose: firstDose,
        todayLogs: state.logs.filter((l) => l.patientId === activePatient.id),
      });
      onRecordAdaptation({
        medication: firstDose?.medication,
        barrier: 'cannot_identify_medicine',
        methodUsed: plan.method,
        adaptationReason: plan.rationale,
        teachBackPrompt: plan.teachBackPromptEn,
        worked: true,
        escalated: false,
      });
      playAccessibleChime('reminder');
      speakText(
        activePatient.language === 'ta' ? plan.spokenGuidanceTa : plan.spokenGuidanceEn,
        activePatient.preferences.speechSpeed,
        undefined,
        activePatient.language
      );
      setLastRun({
        scenarioId: id,
        title: 'Scenario 4: Unidentifiable Newly Delivered Package',
        patientName: activePatient.name,
        barrier: 'cannot_identify_medicine',
        selectedMethod: plan.method,
        comprehensionResult: 'Guided via reference photo + tactile symbol; camera scan ready for OCR.',
        memoryNote: 'Package identification cue recorded in task accessibility memory.',
        isSimulatedNotice: false,
      });
      return;
    }

    if (id === 'repeated_misunderstanding') {
      // Live 2-step failure -> pivot -> memory update using real adaptive engine functions
      const barrier: AdaptiveBarrierType = 'misunderstands_quantity';
      const firstPlan = generateAdaptivePlan({
        barrier,
        patient: activePatient,
        dose: firstDose,
        todayLogs: state.logs.filter((l) => l.patientId === activePatient.id),
      });
      // Step 1: Record failed teach-back on initial method
      onRecordAdaptation({
        medication: firstDose?.medication,
        barrier,
        methodUsed: firstPlan.method,
        adaptationReason: `[Demo Step 1] Initial method failed teach-back comprehension check.`,
        teachBackPrompt: firstPlan.teachBackPromptEn,
        worked: false,
        escalated: false,
      });

      // Step 2: Simulate immediate pivot to alternative method (different from firstPlan.method)
      const pivotedMethod: AssistanceMethodId =
        firstPlan.method === 'package_photo_tactile'
          ? 'animated_pill_count'
          : 'package_photo_tactile';

      onRecordAdaptation({
        medication: firstDose?.medication,
        barrier,
        methodUsed: pivotedMethod,
        adaptationReason: `[Demo Step 2] Pivoted from ${METHOD_LABELS[firstPlan.method]} after comprehension failure -> succeeded on teach-back.`,
        teachBackPrompt: 'Point to the matching pills on screen/box before confirming.',
        worked: true,
        escalated: false,
      });

      playAccessibleChime('confirm');
      speakText(
        activePatient.language === 'ta'
          ? 'முந்தைய விளக்கம் புரியாததால், பெட்டி படம் மற்றும் தொடு அடையாள முறைக்கு மாற்றப்பட்டு நினைவில் வைக்கப்பட்டது.'
          : 'Previous explanation was unclear, so DoseBridge switched to package photo matching and saved what worked.',
        activePatient.preferences.speechSpeed,
        undefined,
        activePatient.language
      );

      setLastRun({
        scenarioId: id,
        title: 'Scenario 5: Repeated Misunderstanding -> Pivot -> Memory Update',
        patientName: activePatient.name,
        barrier,
        previousMethod: firstPlan.method,
        selectedMethod: pivotedMethod,
        comprehensionResult: `Teach-back #1 failed (${METHOD_LABELS[firstPlan.method]}), Teach-back #2 passed (${METHOD_LABELS[pivotedMethod]}).`,
        memoryNote: `Persistent taskAccessibilityMap updated to prefer ${METHOD_LABELS[pivotedMethod]} next time.`,
        isSimulatedNotice: true,
      });
      return;
    }

    if (id === 'unresponsive_escalation') {
      onTriggerNextReminder();
      onSimulateFollowUpEscalation();
      onEscalateToSupport(
        'patient_confusion',
        `[Demo Scenario 6] ${activePatient.name} unresponsive after follow-up prompts; escalated to caregiver and support.`
      );
      setLastRun({
        scenarioId: id,
        title: 'Scenario 6: Unresponsive to Reminders -> Escalation',
        patientName: activePatient.name,
        barrier: 'forgets_routine',
        selectedMethod: 'proactive_chime_anchor',
        comprehensionResult: 'Dose marked Unconfirmed -> Escalated after max follow-up attempts.',
        memoryNote: 'Generated Caregiver Alert, Support Ticket, and [Simulated] Voice/WhatsApp Outreach logs.',
        isSimulatedNotice: true,
      });
    }
  };

  const taskEntries = Object.values(activePatient.taskAccessibilityMap);
  const recentHistory = activePatient.assistanceHistory.slice(0, 8);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header & End-to-End Pipeline */}
      <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--accent-primary)]">
              Live Demonstration &amp; Adaptive Intelligence Studio
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)] mt-0.5">
              Adaptive Rehearsal, Recovery &amp; 6 Live Scenarios
            </h1>
            <p className="text-sm text-[var(--ink-secondary)] mt-1">
              Fictional demonstration records · External phone/SMS calls and clinical sign-offs are clearly labeled{' '}
              <span className="font-semibold text-[var(--ink-primary)]">[Simulated]</span> unless provider credentials are active.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleAcceleratedDemo}
              aria-pressed={state.acceleratedDemoMode}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                state.acceleratedDemoMode
                  ? 'bg-[var(--status-warn-bg)] border-[var(--status-warn-border)] text-[var(--status-warn-ink)]'
                  : 'bg-[var(--surface-canvas)] border-[var(--border-hairline)] text-[var(--ink-primary)]'
              }`}
            >
              <Zap className="w-4 h-4" aria-hidden="true" />
              <span>Accelerated Timing: {state.acceleratedDemoMode ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onResetDemo();
                setLastRun(null);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset Demo State</span>
            </button>

            <button
              type="button"
              onClick={onSwitchToPatientView}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Open Patient View</span>
            </button>
          </div>
        </div>

        {/* End-to-End Architecture Flow */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-3 border-t border-[var(--border-hairline)]">
          {PIPELINE_STEPS.map((st) => (
            <div
              key={st.num}
              className="p-3 rounded-2xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)]"
            >
              <div className="font-mono-tabular text-xs font-bold text-[var(--accent-primary)]">
                {st.num}
              </div>
              <div className="text-xs font-semibold text-[var(--ink-primary)] mt-0.5">
                {st.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6 Interactive Live Scenarios Runner */}
      <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold">
              Trigger Live Accessibility Scenarios
            </h2>
          </div>
          <div className="text-xs text-[var(--ink-muted)] tabular-nums">
            Active patient: <strong className="text-[var(--ink-primary)]">{activePatient.name}</strong> ·{' '}
            Gemini: {serverHealth.geminiConfigured ? 'Configured' : 'Deterministic Fallback'}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            {
              id: 'tamil_non_reader',
              icon: Languages,
              title: '1. Tamil Non-Reader',
              desc: 'Switches to Lakshmi · zero-text sun/meal icons + spoken Tamil audio.',
              tag: 'Real Patient Switch',
            },
            {
              id: 'post_op_low_vision',
              icon: Eye,
              title: '2. Post-Cataract Low Vision',
              desc: 'Switches to Arthur · activates High-Contrast visual cues & timing anchor.',
              tag: 'Real Accessibility Shift',
            },
            {
              id: 'completely_blind',
              icon: Headphones,
              title: '3. Completely Blind Audio-First',
              desc: 'Switches to Meera · activates 4-quadrant screenless touch layout.',
              tag: 'Screenless Audio-First',
            },
            {
              id: 'unknown_package',
              icon: PackageSearch,
              title: '4. Unidentifiable New Package',
              desc: 'Simulates newly delivered bottle · triggers photo + tactile matching cue.',
              tag: 'Package Recovery',
            },
            {
              id: 'repeated_misunderstanding',
              icon: RefreshCw,
              title: '5. Repeated Confusion -> Pivot',
              desc: 'Records teach-back failure, pivots assistance method, updates persistent memory.',
              tag: 'Failure -> Pivot [Simulated]',
            },
            {
              id: 'unresponsive_escalation',
              icon: BellRing,
              title: '6. Unresponsive -> Escalation',
              desc: 'Triggers reminder follow-up escalation to Caregiver Alert, Ticket & Outreach log.',
              tag: 'Outreach [Simulated]',
            },
          ].map((sc) => {
            const Icon = sc.icon;
            const selected = lastRun?.scenarioId === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => runScenario(sc.id)}
                className={`p-4 rounded-2xl border text-left transition-colors flex flex-col justify-between gap-3 ${
                  selected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:border-[var(--accent-primary)]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm text-[var(--ink-primary)] inline-flex items-center gap-2">
                      <Icon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                      <span>{sc.title}</span>
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                    {sc.desc}
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--accent-primary)] pt-1">
                  <span>{sc.tag}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Outcome Callout for the Executed Scenario */}
        {lastRun && (
          <div className="p-4 sm:p-5 rounded-2xl border-2 border-[var(--accent-primary)] bg-[var(--accent-soft)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display font-bold text-base text-[var(--ink-primary)]">
                {lastRun.title} · {lastRun.patientName}
              </div>
              {lastRun.isSimulatedNotice && (
                <span className="text-xs font-bold text-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] px-2.5 py-0.5 rounded-lg">
                  Simulated Scenario Step
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-hairline)]">
                <div className="text-[var(--ink-muted)] font-semibold">Detected Barrier</div>
                <div className="font-bold text-[var(--ink-primary)] mt-0.5">
                  {BARRIER_META[lastRun.barrier].shortLabel}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-hairline)]">
                <div className="text-[var(--ink-muted)] font-semibold">
                  {lastRun.previousMethod ? 'Pivoted Method' : 'Selected Method'}
                </div>
                <div className="font-bold text-[var(--accent-primary)] mt-0.5">
                  {lastRun.previousMethod
                    ? `${METHOD_LABELS[lastRun.previousMethod]} → ${METHOD_LABELS[lastRun.selectedMethod]}`
                    : METHOD_LABELS[lastRun.selectedMethod]}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-hairline)]">
                <div className="text-[var(--ink-muted)] font-semibold">Comprehension &amp; Recovery</div>
                <div className="text-[var(--ink-primary)] mt-0.5">{lastRun.comprehensionResult}</div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-hairline)]">
                <div className="text-[var(--ink-muted)] font-semibold">Persistent Memory Effect</div>
                <div className="text-[var(--ink-primary)] mt-0.5">{lastRun.memoryNote}</div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Centerpiece: Adaptive Medication Rehearsal & Recovery Engine Visualizer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold">
              Task-Level Accessibility Map ({activePatient.name})
            </h2>
            <span className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
              {taskEntries.length} stored task{taskEntries.length === 1 ? '' : 's'}
            </span>
          </div>
          <p className="text-xs text-[var(--ink-muted)]">
            Driven strictly by real stored `taskAccessibilityMap` records. When a patient fails teach-back, method scores drop and DoseBridge automatically selects the next highest-scoring strategy.
          </p>

          {taskEntries.length === 0 ? (
            <div className="p-5 rounded-2xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--ink-muted)]">
              No stored task adaptations yet for {activePatient.name}. Trigger Scenario 4 or 5 above to watch real scores update.
            </div>
          ) : (
            <div className="space-y-3">
              {taskEntries.map((pref) => {
                const scorePairs = Object.entries(pref.methodScores) as Array<
                  [AssistanceMethodId, number]
                >;
                return (
                  <div
                    key={pref.taskKey}
                    className="p-4 rounded-2xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-xs font-bold text-[var(--ink-primary)]">
                        {pref.taskKey}
                      </span>
                      <span className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
                        Worked {pref.successCount} · Failed {pref.failureCount}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[var(--accent-primary)]">
                      Preferred Method: {METHOD_LABELS[pref.preferredMethod]}
                    </div>
                    {scorePairs.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {scorePairs
                          .sort((a, b) => b[1] - a[1])
                          .map(([methodId, score]) => {
                            const widthPct = Math.min(100, Math.max(12, (score + 4) * 10));
                            return (
                              <div key={methodId} className="space-y-0.5">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-[var(--ink-secondary)]">
                                    {METHOD_LABELS[methodId]}
                                  </span>
                                  <span className="font-mono-tabular font-semibold">
                                    Score: {score > 0 ? `+${score}` : score}
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all ${
                                      score >= 0 ? 'bg-[var(--accent-primary)]' : 'bg-amber-600'
                                    }`}
                                    style={{ width: `${widthPct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold">
                Persistent Assistance Memory Timeline
              </h2>
            </div>
            <span className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
              {activePatient.assistanceHistory.length} event{activePatient.assistanceHistory.length === 1 ? '' : 's'}
            </span>
          </div>

          {recentHistory.length === 0 ? (
            <div className="p-5 rounded-2xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--ink-muted)]">
              No assistance transitions recorded yet for {activePatient.name}.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {recentHistory.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span className="text-[var(--ink-primary)]">
                      {BARRIER_META[item.barrier].shortLabel}
                      {item.medicationName ? ` · ${item.medicationName}` : ''}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        item.worked
                          ? 'text-[var(--status-ok-ink)]'
                          : 'text-[var(--status-danger-ink)]'
                      }`}
                    >
                      {item.worked ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{item.worked ? 'Teach-Back Passed' : 'Failed / Pivoted'}</span>
                    </span>
                  </div>
                  <div className="font-semibold text-[var(--accent-primary)]">
                    Method: {METHOD_LABELS[item.methodUsed]}
                  </div>
                  <div className="text-[var(--ink-secondary)]">{item.adaptationReason}</div>
                  <div className="text-[var(--ink-muted)] tabular-nums">
                    {new Date(item.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Live Scheduler Outreach Count */}
          <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)] tabular-nums">
            <span>
              Server Scheduler: {schedulerSnapshot?.running ? 'Running' : 'Standby'} · Events:{' '}
              {schedulerSnapshot?.events.length ?? 0}
            </span>
            <span>
              Outreach Logs: {state.outreachLogs.length} (
              {serverHealth.integrations?.telephony.twilioConfigured
                ? 'Twilio Live'
                : 'Simulated Demo'}
              )
            </span>
          </div>
        </section>
      </div>

      {/* Same Verified Prescription -> Different Accessible Experiences */}
      <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold">
              Same Verified Prescription, Different Patient Experiences
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              DoseBridge locks clinical facts from the approved record while rendering completely different accessible modalities per patient profile.
            </p>
          </div>
          <select
            aria-label="Select verified medication for cross-patient comparison"
            value={referenceMed?.name ?? selectedCompareMedName}
            onChange={(e) => setSelectedCompareMedName(e.target.value)}
            className="min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm font-semibold"
          >
            {distinctMedNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        {referenceMed && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Lakshmi Card */}
            <div className="p-4 rounded-2xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-display font-bold text-sm">Lakshmi · Tamil Non-Reader</div>
                <Volume2 className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-around gap-2">
                <TimeIllustration slot={referenceMed.slots[0] ?? 'morning'} size="sm" />
                <PackagePhoto
                  src={referenceMed.packageImageUrl}
                  alt={referenceMed.name}
                  shape={referenceMed.shape}
                  color={referenceMed.color}
                  className="w-14 h-14 object-cover rounded-xl"
                  fallbackSize="md"
                />
                <MealIllustration mealContext={referenceMed.mealContext} size="sm" />
              </div>
              <p className="text-xs text-[var(--ink-secondary)]">
                <strong>Patient View:</strong> Zero visible text or numbers. Speaks Tamil:{' '}
                &ldquo;{referenceMed.spokenGuidanceTa}&rdquo;
              </p>
            </div>

            {/* Arthur Card */}
            <div className="p-4 rounded-2xl bg-white text-black border-2 border-black space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-display font-bold text-sm">Arthur · Post-Op Low Vision</div>
                <Eye className="w-4 h-4 text-[#0047AB]" aria-hidden="true" />
              </div>
              <div className="p-3 rounded-xl bg-slate-100 border-2 border-black flex items-center justify-around gap-2">
                <TactileSymbolBadge symbol={referenceMed.tactileSymbol} size="sm" />
                <TimeIllustration slot={referenceMed.slots[0] ?? 'morning'} size="sm" />
                <MealIllustration mealContext={referenceMed.mealContext} size="sm" />
              </div>
              <p className="text-xs text-slate-900">
                <strong>Patient View:</strong> High-contrast black/white frames (21:1), enlarged touch zones, tactile sticker ({TACTILE_SYMBOL_META[referenceMed.tactileSymbol].label}), and slow English voice.
              </p>
            </div>

            {/* Meera Card */}
            <div className="p-4 rounded-2xl bg-slate-950 text-white border-2 border-slate-600 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-display font-bold text-sm">Meera · Completely Blind</div>
                <Headphones className="w-4 h-4 text-teal-300" aria-hidden="true" />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="p-2 rounded-lg bg-[#0047AB] text-center text-[11px] font-semibold">
                  Top-Left: Hear
                </div>
                <div className="p-2 rounded-lg bg-emerald-700 text-center text-[11px] font-semibold">
                  Top-Right: Confirm
                </div>
                <div className="p-2 rounded-lg bg-amber-700 text-center text-[11px] font-semibold">
                  Bot-Left: Check
                </div>
                <div className="p-2 rounded-lg bg-slate-800 text-center text-[11px] font-semibold">
                  Bot-Right: Call
                </div>
              </div>
              <p className="text-xs text-slate-300">
                <strong>Patient View:</strong> Full-screen 4-quadrant screenless touch layout + Audio-First narration ({MEAL_META[referenceMed.mealContext].shortCue}).
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
