import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Bot,
  Camera,
  Check,
  Cloud,
  Database,
  Download,
  FilePlus2,
  FileText,
  History,
  KeyRound,
  MessageSquarePlus,
  Phone,
  Play,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Upload,
  UserPlus,
  Zap,
} from 'lucide-react';
import {
  ASSET_IMAGES,
  MEAL_META,
  PILL_COLOR_META,
  PILL_SHAPE_META,
  SLOT_META,
  TACTILE_SYMBOL_META,
} from '../data/demoData';
import {
  BARRIER_META,
  generateAdaptivePlan,
  METHOD_LABELS,
  type AdaptivePlanResponse,
} from '../services/adaptiveEngine';
import {
  extractPrescriptionFromServer,
  fetchAdaptionDataset,
  grantCaregiverConsent,
  inferPillAppearance,
  normalizeExtractedTiming,
  pullStateFromCloud,
  requestOtpCode,
  syncStateToCloud,
  verifyOtpCode,
  type AdaptionDatasetExample,
  type ServerHealthStatus,
  type ServerSchedulerSnapshot,
} from '../services/prescriptionService';
import { speakText } from '../services/speechService';
import { buildCareSummaryText } from '../services/storageService';
import type {
  AdaptiveBarrierType,
  CaregiverContact,
  CaregiverNote,
  DoseBridgeState,
  ExtractedPrescriptionItem,
  Medication,
  MedicationEvent,
  PatientProfile,
  PrescriptionDraft,
  ScheduledDoseItem,
  TactileSymbol,
  TimeSlot,
} from '../types/dosebridge';
import { PackagePhoto, PillGraphic } from './PillVisual';

interface FamilyCaregiverWorkspaceProps {
  state: DoseBridgeState;
  activePatient: PatientProfile;
  scheduledToday: ScheduledDoseItem[];
  patientEvents: MedicationEvent[];
  serverHealth: ServerHealthStatus;
  schedulerSnapshot: ServerSchedulerSnapshot | null;
  onSelectPatient: (patientId: string) => void;
  onOpenOnboarding: () => void;
  onSubmitPrescriptionDraft: (draft: PrescriptionDraft) => void;
  onToggleAcceleratedDemo: () => void;
  onTriggerNextReminder: () => void;
  onSimulateFollowUpEscalation: () => void;
  onMarkDoseByCaregiver: (dose: ScheduledDoseItem, status: 'taken' | 'skipped') => void;
  onUndoDose: (dose: ScheduledDoseItem) => void;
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
    type: 'supply_missing' | 'patient_confusion',
    summary: string
  ) => void;
  onAcknowledgeAlert: (alertId: string) => void;
  onAddContact: (contact: CaregiverContact) => void;
  onSetPrimaryContact: (contactId: string) => void;
  onDeleteContact: (contactId: string) => void;
  onAddNote: (note: CaregiverNote) => void;
  onRestoreCloudState: (cloudState: DoseBridgeState) => void;
  onResetDemo: () => void;
  onSwitchToPatientView: () => void;
}

type FamilyTab = 'submit_rx' | 'schedule_events' | 'adaptive_lab' | 'alerts_contacts';

const ALL_BARRIERS: AdaptiveBarrierType[] = [
  'cannot_identify_medicine',
  'misunderstands_quantity',
  'misunderstands_timing',
  'cannot_see_interface',
  'forgets_routine',
  'unsure_if_taken',
  'medicine_not_arrived',
  'requires_professional_help',
];

export const FamilyCaregiverWorkspace: React.FC<FamilyCaregiverWorkspaceProps> = ({
  state,
  activePatient,
  scheduledToday,
  patientEvents,
  serverHealth,
  schedulerSnapshot,
  onSelectPatient,
  onOpenOnboarding,
  onSubmitPrescriptionDraft,
  onToggleAcceleratedDemo,
  onTriggerNextReminder,
  onSimulateFollowUpEscalation,
  onMarkDoseByCaregiver,
  onUndoDose,
  onRecordAdaptation,
  onEscalateToSupport,
  onAcknowledgeAlert,
  onAddContact,
  onSetPrimaryContact,
  onDeleteContact,
  onAddNote,
  onRestoreCloudState,
  onResetDemo,
  onSwitchToPatientView,
}) => {
  const [activeTab, setActiveTab] = useState<FamilyTab>('submit_rx');

  // Prescription Upload & Extraction State
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rxImageUrl, setRxImageUrl] = useState<string>(ASSET_IMAGES.sampleRx);
  const [rxFileName, setRxFileName] = useState<string>('apollo-outpatient-rx.jpg');
  const [extracting, setExtracting] = useState(false);
  const [extractionError, setExtractionError] = useState('');
  const [extractionSource, setExtractionSource] = useState<'gemini' | 'mock-demo' | 'manual'>('manual');
  const [draftItems, setDraftItems] = useState<ExtractedPrescriptionItem[]>([]);
  const [submitSuccessMsg, setSubmitSuccessMsg] = useState('');

  // Manual Item Form
  const [manualName, setManualName] = useState('');
  const [manualStrength, setManualStrength] = useState('');
  const [manualQty, setManualQty] = useState('1');
  const [manualDuration, setManualDuration] = useState('30 days');
  const [manualRoute, setManualRoute] = useState('Oral tablet');
  const [manualInstructions, setManualInstructions] = useState('');
  const [manualSlots, setManualSlots] = useState<TimeSlot[]>(['morning']);

  // Adaptive Lab & Adaption Dataset State
  const [simPlan, setSimPlan] = useState<AdaptivePlanResponse | null>(null);
  const [simMedId, setSimMedId] = useState<string>(scheduledToday[0]?.medication.id ?? '');
  const [datasetExamples, setDatasetExamples] = useState<AdaptionDatasetExample[]>([]);
  const [datasetLoading, setDatasetLoading] = useState(false);
  const [datasetError, setDatasetError] = useState('');

  // Alerts / Contacts / Notes / Caregiver OTP Auth & Supabase Sync State
  const [newContactName, setNewContactName] = useState('');
  const [newContactRole, setNewContactRole] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newNoteMsg, setNewNoteMsg] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [otpToken, setOtpToken] = useState('');
  const [otpStatusMsg, setOtpStatusMsg] = useState('');
  const [otpVerificationState, setOtpVerificationState] = useState<{
    otpVerifiedOnly: boolean;
    caregiverAuthorized: boolean;
    authorizationReason: string;
    email: string;
  } | null>(null);
  const [workspaceSyncKey, setWorkspaceSyncKey] = useState('default-demo-workspace');
  const [syncStatusMsg, setSyncStatusMsg] = useState('');

  const patientAlerts = state.alerts.filter((a) => a.patientId === activePatient.id);
  const unreadAlerts = patientAlerts.filter((a) => !a.acknowledged).length;

  const patientMeds = state.medications.filter(
    (m) => m.patientId === activePatient.id && m.approvalStatus === 'approved'
  );

  const handleLoadAdaptionDataset = async () => {
    setDatasetLoading(true);
    setDatasetError('');
    try {
      const res = await fetchAdaptionDataset();
      setDatasetExamples(res.examples);
    } catch (err) {
      setDatasetError(
        err instanceof Error ? err.message : 'Unable to load Adaption dataset.'
      );
    } finally {
      setDatasetLoading(false);
    }
  };

  const handlePrescriptionFile = (file: File) => {
    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf';
    if (!isImage && !isPdf) {
      setExtractionError('Please choose a JPEG, PNG, WebP image or a PDF document.');
      return;
    }
    setExtractionError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRxImageUrl(reader.result);
        setRxFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const toExtractedItems = (
    rawItems: Awaited<ReturnType<typeof extractPrescriptionFromServer>>['items']
  ): ExtractedPrescriptionItem[] =>
    rawItems.map((raw, idx) => {
      const appearance = inferPillAppearance(raw.medicineName, raw.route);
      const timing = normalizeExtractedTiming(raw.timing);
      return {
        id: `ext-${Date.now()}-${idx}`,
        medicineName: raw.medicineName || '',
        strength: raw.strength || '',
        quantity: raw.quantity,
        timing: timing.length > 0 ? timing : ['morning'],
        duration: raw.duration || '',
        route: raw.route || 'Oral tablet',
        specialInstructions: raw.specialInstructions || '',
        uncertainFields: raw.uncertainFields ?? [],
        missingFields: [
          ...(raw.missingFields ?? []),
          ...(timing.length === 0 ? ['timing'] : []),
          ...(raw.quantity === null ? ['quantity'] : []),
        ],
        confidenceNote: raw.confidenceNote || '',
        shape: appearance.shape,
        color: appearance.color,
        mealContext: appearance.mealContext,
        tactileSymbol: 'circle' as TactileSymbol,
        tactileNote: 'Assign tactile identifier during Support review',
      };
    });

  const handleRunGeminiExtract = async () => {
    if (!rxImageUrl) return;
    setExtracting(true);
    setExtractionError('');
    setSubmitSuccessMsg('');

    try {
      // If image is a static public URL (/src/assets/...), convert to base64 dataUrl first
      let payloadUrl = rxImageUrl;
      if (!rxImageUrl.startsWith('data:')) {
        const resp = await fetch(rxImageUrl);
        const blob = await resp.blob();
        payloadUrl = await new Promise<string>((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(typeof r.result === 'string' ? r.result : '');
          r.readAsDataURL(blob);
        });
      }

      const res = await extractPrescriptionFromServer({ imageDataUrl: payloadUrl });
      setExtractionSource(res.source);
      setDraftItems(toExtractedItems(res.items));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gemini extraction failed.';
      setExtractionError(msg);
    } finally {
      setExtracting(false);
    }
  };

  const handleRunMockExtract = async (sampleId: 'clinic-tamil-rx' | 'handwritten-unclear-rx') => {
    setExtracting(true);
    setExtractionError('');
    setSubmitSuccessMsg('');
    try {
      const res = await extractPrescriptionFromServer({
        demoSampleId: sampleId,
        useMockDemo: true,
      });
      setExtractionSource('mock-demo');
      setDraftItems(toExtractedItems(res.items));
    } catch (err) {
      setExtractionError(
        err instanceof Error ? err.message : 'Demo extraction failed.'
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleAddManualItem = () => {
    if (!manualName.trim()) return;
    const appearance = inferPillAppearance(manualName, manualRoute);
    const missing: string[] = [];
    if (!manualStrength.trim()) missing.push('strength');
    if (!manualDuration.trim()) missing.push('duration');

    setDraftItems((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        medicineName: manualName.trim(),
        strength: manualStrength.trim(),
        quantity: Number(manualQty) || 1,
        timing: manualSlots.length > 0 ? manualSlots : ['morning'],
        duration: manualDuration.trim(),
        route: manualRoute.trim() || 'Oral tablet',
        specialInstructions: manualInstructions.trim(),
        uncertainFields: [],
        missingFields: missing,
        confidenceNote: 'Entered manually by family/caregiver.',
        shape: appearance.shape,
        color: appearance.color,
        mealContext: appearance.mealContext,
        tactileSymbol: 'circle',
        tactileNote: 'Assign tactile symbol on delivery',
      },
    ]);
    setManualName('');
    setManualStrength('');
    setManualInstructions('');
  };

  const handleSubmitToSupport = () => {
    if (draftItems.length === 0) {
      setExtractionError('Extract or add at least one medication item before submitting.');
      return;
    }
    const primaryCaregiver =
      activePatient.contacts.find((c) => c.isPrimary)?.name ?? 'Family Member';
    const draft: PrescriptionDraft = {
      id: `draft-${Date.now()}`,
      patientId: activePatient.id,
      patientName: activePatient.name,
      submittedBy: `${primaryCaregiver} (Family)`,
      submittedAt: new Date().toISOString(),
      imageUrl: rxImageUrl,
      fileName: rxFileName,
      extractionSource,
      status: 'pending_review',
      items: draftItems,
    };

    onSubmitPrescriptionDraft(draft);
    setDraftItems([]);
    setSubmitSuccessMsg(
      `Submitted to Support Workspace for ${activePatient.name}. A reviewer must approve before publishing to the patient's voice plan.`
    );
  };

  const handleRunScenario = (barrier: AdaptiveBarrierType) => {
    const targetDose =
      scheduledToday.find((d) => d.medication.id === simMedId) ??
      scheduledToday[0] ??
      null;
    const todayLogs = state.logs.filter((l) => l.patientId === activePatient.id);
    const plan = generateAdaptivePlan({
      barrier,
      patient: activePatient,
      dose: targetDose,
      todayLogs,
    });
    setSimPlan(plan);
    if (barrier === 'medicine_not_arrived') {
      onEscalateToSupport(
        'supply_missing',
        `Simulated scenario: ${activePatient.name} reported medicine has not arrived.`
      );
    } else if (barrier === 'requires_professional_help') {
      onEscalateToSupport(
        'patient_confusion',
        `Simulated scenario: ${activePatient.name} requested professional assistance.`
      );
    }
    speakText(
      activePatient.language === 'ta' ? plan.spokenGuidanceTa : plan.spokenGuidanceEn,
      activePatient.preferences.speechSpeed,
      undefined,
      activePatient.language
    );
  };

  const handleDownloadCareSummary = () => {
    const text = buildCareSummaryText(
      activePatient,
      state.medications,
      state.logs,
      state.events
    );
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activePatient.name.toLowerCase().replace(/\s+/g, '-')}-care-summary.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Patient Profile Switcher & Independent Onboarding Header */}
      <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--accent-primary)]">
              Family & Caregiver Workspace
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)] mt-0.5">
              Managing Care for {activePatient.name}
            </h1>
            <p className="text-sm text-[var(--ink-secondary)] mt-1">
              {activePatient.profileTag} · {activePatient.scenarioSummary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)] text-sm font-semibold inline-flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Onboard New Patient</span>
            </button>

            <button
              type="button"
              onClick={onSwitchToPatientView}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Open Patient Voice View</span>
            </button>
          </div>
        </div>

        {/* 3 Interactive Demo Patient Profiles Switcher */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[var(--border-hairline)]">
          {state.patients.map((p) => {
            const selected = p.id === activePatient.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPatient(p.id)}
                className={`p-4 rounded-2xl border text-left transition-colors ${
                  selected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <div className="font-display font-bold text-base text-[var(--ink-primary)]">
                  {p.name}
                </div>
                <div className="text-xs font-semibold text-[var(--accent-primary)] mt-0.5">
                  {p.profileTag}
                </div>
                <p className="text-xs text-[var(--ink-muted)] mt-1.5 line-clamp-2">
                  {p.scenarioSummary}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Workspace Sub-Navigation */}
      <div className="flex items-center gap-1.5 p-1.5 bg-[var(--surface-subtle)] border border-[var(--border-hairline)] rounded-2xl overflow-x-auto">
        {(
          [
            { id: 'submit_rx', label: '1. Submit Prescription' },
            { id: 'schedule_events', label: '2. Schedule & Reminders' },
            { id: 'adaptive_lab', label: '3. Adaptive Engine & Scenarios' },
            {
              id: 'alerts_contacts',
              label: `4. Alerts (${unreadAlerts}) & Contacts`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === tab.id
                ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PRESCRIPTION SUBMISSION & EXTRACTION */}
      {activeTab === 'submit_rx' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Upload & Extraction Controls */}
          <section className="lg:col-span-5 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">
                Prescription Image & Extraction
              </h2>
              <span className="text-xs font-semibold text-[var(--ink-muted)]">
                {serverHealth.geminiConfigured ? 'Gemini Ready' : 'Mock-Demo Ready'}
              </span>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] overflow-hidden p-3">
              {rxImageUrl ? (
                rxImageUrl.startsWith('data:application/pdf') ? (
                  <div className="h-48 flex flex-col items-center justify-center gap-2 text-center p-4 bg-[var(--surface-card)] rounded-xl border border-[var(--border-hairline)]">
                    <FileText className="w-10 h-10 text-[var(--accent-primary)]" aria-hidden="true" />
                    <div className="text-sm font-bold text-[var(--ink-primary)] truncate max-w-full">
                      {rxFileName}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)]">
                      PDF Prescription loaded for Gemini server extraction
                    </div>
                  </div>
                ) : (
                  <img
                    src={rxImageUrl}
                    alt="Prescription preview"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-72 object-contain rounded-xl bg-white"
                  />
                )
              ) : (
                <div className="h-48 flex items-center justify-center text-sm text-[var(--ink-muted)]">
                  No prescription image or PDF selected
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handlePrescriptionFile(f);
              }}
            />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)] text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Upload Image / PDF</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRxImageUrl(ASSET_IMAGES.sampleRx);
                  setRxFileName('apollo-outpatient-rx.jpg');
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)] text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>Clinic Sample Rx</span>
              </button>
            </div>

            <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                disabled={extracting || !rxImageUrl}
                onClick={handleRunGeminiExtract}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>
                  {extracting ? 'Extracting with Gemini…' : 'Extract with Server Gemini API'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => handleRunMockExtract('clinic-tamil-rx')}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:border-[var(--accent-primary)] text-xs font-semibold text-[var(--ink-primary)]"
                >
                  Mock Extract: Clinic Rx
                </button>
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => handleRunMockExtract('handwritten-unclear-rx')}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-xs font-semibold text-[var(--status-warn-ink)]"
                >
                  Mock Extract: Unclear Rx
                </button>
              </div>
            </div>

            {extractionError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] text-xs text-[var(--status-warn-ink)] space-y-2"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{extractionError}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRunGeminiExtract}
                  disabled={extracting || !rxImageUrl}
                  className="px-3 py-1.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--ink-primary)]"
                >
                  Retry Extraction
                </button>
              </div>
            )}
          </section>

          {/* Right: Structured Draft Review & Manual Entry */}
          <section className="lg:col-span-7 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">
                Extracted &amp; Manual Medications ({draftItems.length})
              </h2>
              <span className="text-xs font-semibold text-[var(--ink-muted)]">
                Requires Support verification before patient plan
              </span>
            </div>

            {submitSuccessMsg && (
              <div
                role="status"
                className="p-4 rounded-2xl bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] text-[var(--status-ok-ink)] text-sm font-semibold flex items-center gap-2"
              >
                <Check className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{submitSuccessMsg}</span>
              </div>
            )}

            {draftItems.length > 0 && (
              <div className="space-y-3">
                {draftItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <PillGraphic shape={item.shape} color={item.color} size="sm" />
                        <div>
                          <div className="font-display font-bold">
                            {item.medicineName || 'Missing Name'}{' '}
                            {item.strength || '(Strength missing)'}
                          </div>
                          <div className="text-xs text-[var(--ink-muted)]">
                            Qty: {item.quantity ?? 'Missing'} · Slots:{' '}
                            {item.timing.join(', ')} · Duration:{' '}
                            {item.duration || 'Not specified'} · Route: {item.route}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftItems((prev) => prev.filter((x) => x.id !== item.id))
                        }
                        aria-label={`Remove ${item.medicineName}`}
                        className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-red-50 text-red-700 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {(item.uncertainFields.length > 0 || item.missingFields.length > 0) && (
                      <div className="p-2.5 rounded-xl bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] text-xs text-[var(--status-warn-ink)]">
                        {item.uncertainFields.length > 0 && (
                          <div>Uncertain: {item.uncertainFields.join(', ')}</div>
                        )}
                        {item.missingFields.length > 0 && (
                          <div>Missing (not invented): {item.missingFields.join(', ')}</div>
                        )}
                        {item.confidenceNote && <div className="mt-0.5">{item.confidenceNote}</div>}
                      </div>
                    )}
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleSubmitToSupport}
                  className="w-full min-h-[52px] px-5 py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-display font-bold inline-flex items-center justify-center gap-2"
                >
                  <Send className="w-5 h-5" aria-hidden="true" />
                  <span>Submit Draft to Support Verification Queue</span>
                </button>
              </div>
            )}

            {/* Manual Entry Sub-Form */}
            <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
              <div className="flex items-center gap-2 font-display font-bold text-base">
                <FilePlus2 className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Add Medication Manually</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Medicine name *"
                  className="sm:col-span-2 min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm"
                />
                <input
                  type="text"
                  value={manualStrength}
                  onChange={(e) => setManualStrength(e.target.value)}
                  placeholder="Strength (e.g. 5 mg)"
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm"
                />
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={manualQty}
                  onChange={(e) => setManualQty(e.target.value)}
                  placeholder="Qty"
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm tabular-nums"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={manualDuration}
                  onChange={(e) => setManualDuration(e.target.value)}
                  placeholder="Duration (e.g. 30 days)"
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm"
                />
                <input
                  type="text"
                  value={manualRoute}
                  onChange={(e) => setManualRoute(e.target.value)}
                  placeholder="Route (Oral / Drops)"
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm"
                />
                <input
                  type="text"
                  value={manualInstructions}
                  onChange={(e) => setManualInstructions(e.target.value)}
                  placeholder="Special instructions"
                  className="min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(['morning', 'midday', 'evening', 'bedtime'] as TimeSlot[]).map(
                    (slot) => {
                      const active = manualSlots.includes(slot);
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() =>
                            setManualSlots((prev) =>
                              active
                                ? prev.filter((s) => s !== slot)
                                : [...prev, slot]
                            )
                          }
                          className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border ${
                            active
                              ? 'bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]'
                              : 'bg-[var(--surface-canvas)] border-[var(--border-hairline)]'
                          }`}
                        >
                          {SLOT_META[slot].label}
                        </button>
                      );
                    }
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleAddManualItem}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:bg-slate-200 text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add Item to Draft</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: APPROVED SCHEDULE & PROACTIVE SCHEDULER */}
      {activeTab === 'schedule_events' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Approved Daily Schedule */}
          <section className="lg:col-span-7 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-bold">
                Approved Daily Medication Plan ({scheduledToday.length} Doses Today)
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                Confirmations reflect reported intake (not clinically verified ingestion); unconfirmed events remain pending follow-up rather than assumed missed.
              </p>
            </div>

            <div className="space-y-3">
              {scheduledToday.map((item) => (
                <div
                  key={item.key}
                  className="p-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 h-14 rounded-xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--surface-subtle)] shrink-0 flex items-center justify-center">
                      <PackagePhoto
                        src={item.medication.packageImageUrl}
                        alt={item.medication.name}
                        shape={item.medication.shape}
                        color={item.medication.color}
                        className="w-14 h-14 object-cover"
                        fallbackSize="md"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold truncate">
                        {item.medication.name} · {item.medication.strength}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                        {SLOT_META[item.slot].label} ({item.scheduledTime}) ·{' '}
                        {item.medication.quantity}{' '}
                        {item.medication.quantity === 1 ? 'dose' : 'doses'} ·{' '}
                        {MEAL_META[item.medication.mealContext].shortCue}
                      </div>
                      <div className="text-xs text-[var(--ink-secondary)] mt-0.5">
                        {TACTILE_SYMBOL_META[item.medication.tactileSymbol].label} ·{' '}
                        {PILL_COLOR_META[item.medication.color].label}{' '}
                        {PILL_SHAPE_META[item.medication.shape].label}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onMarkDoseByCaregiver(item, 'taken')}
                          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>Confirm</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onMarkDoseByCaregiver(item, 'skipped')}
                          className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-xs font-semibold"
                        >
                          Skip
                        </button>
                      </>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold px-3 py-1.5 rounded-xl ${
                            item.status === 'taken'
                              ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]'
                              : 'bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)]'
                          }`}
                        >
                          {item.status === 'taken' ? 'Reported Taken' : 'Skipped'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUndoDose(item)}
                          className="min-h-[40px] px-2.5 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold"
                        >
                          Undo
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Proactive Event Scheduler & Accelerated Demo Mode */}
          <aside className="lg:col-span-5 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BellRing className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold">
                  Proactive Event Scheduler
                </h2>
              </div>

              <button
                type="button"
                onClick={onToggleAcceleratedDemo}
                aria-pressed={state.acceleratedDemoMode}
                className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 ${
                  state.acceleratedDemoMode
                    ? 'bg-[var(--status-warn-bg)] border-[var(--status-warn-border)] text-[var(--status-warn-ink)]'
                    : 'bg-[var(--surface-canvas)] border-[var(--border-hairline)]'
                }`}
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {state.acceleratedDemoMode ? 'Accelerated: ON' : 'Accelerated: OFF'}
                </span>
              </button>
            </div>

            <p className="text-xs text-[var(--ink-muted)]">
              Accelerated Demo Mode runs follow-up intervals every{' '}
              {activePatient.preferences.followUpIntervalSeconds}s while the app is open, creating caregiver alerts and simulated telephony/SMS outreach logs when doses stay unconfirmed.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onTriggerNextReminder}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[var(--accent-primary)] text-white text-xs font-semibold"
              >
                Trigger Due Reminder Now
              </button>
              <button
                type="button"
                onClick={onSimulateFollowUpEscalation}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-700 text-white text-xs font-semibold"
              >
                Simulate Unconfirmed Escalation
              </button>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
              {patientEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-xs flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-[var(--ink-primary)]">
                      {ev.medicationName} ({SLOT_META[ev.slot].label})
                    </div>
                    <div className="text-[var(--ink-muted)] tabular-nums">
                      Follow-ups: {ev.followUpAttempts}/{ev.maxFollowUpAttempts} · Duplicate
                      guards: {ev.duplicateAttemptCount}
                    </div>
                  </div>
                  <span
                    className={`font-bold px-2.5 py-1 rounded-lg uppercase ${
                      ev.status === 'confirmed'
                        ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]'
                        : ev.status === 'escalated' || ev.status === 'unconfirmed'
                        ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]'
                        : ev.status === 'reminded' || ev.status === 'due'
                        ? 'bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink-primary)]'
                    }`}
                  >
                    {ev.status}
                  </span>
                </div>
              ))}
            </div>

            {/* Live Server-Side Scheduler & Delivery Status */}
            <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2 text-xs">
              <div className="flex items-center justify-between font-semibold">
                <span>Node.js Server Scheduler</span>
                <span className={schedulerSnapshot?.running ? 'text-[var(--status-ok-ink)]' : 'text-[var(--ink-muted)]'}>
                  {schedulerSnapshot?.running ? 'Active (Background)' : 'Connecting…'}
                </span>
              </div>
              {schedulerSnapshot?.lastTickAt && (
                <div className="text-[var(--ink-muted)] tabular-nums">
                  Last background check: {new Date(schedulerSnapshot.lastTickAt).toLocaleTimeString()}
                </div>
              )}
              {schedulerSnapshot && schedulerSnapshot.notifications.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pt-1">
                  {schedulerSnapshot.notifications.slice(0, 4).map((n) => (
                    <div
                      key={n.id}
                      className="p-2.5 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold uppercase">
                          {n.channel} · {n.recipient}
                        </div>
                        <div className="text-[var(--ink-muted)] truncate">{n.message}</div>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-md font-bold uppercase ${
                          n.status === 'delivered_real'
                            ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]'
                            : n.status === 'delivery_failed'
                            ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]'
                            : 'bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)]'
                        }`}
                      >
                        {n.status.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* TAB 3: ADAPTIVE MEDICATION ASSISTANCE ENGINE & FAILURE SCENARIOS */}
      {activeTab === 'adaptive_lab' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive 8-Barrier Simulator */}
          <section className="lg:col-span-7 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Bot className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold">
                  Adaptive Barrier & Teach-Back Simulator
                </h2>
              </div>

              <select
                value={simMedId}
                onChange={(e) => setSimMedId(e.target.value)}
                aria-label="Target medication for scenario"
                className="min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm font-medium"
              >
                {patientMeds.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.strength}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ALL_BARRIERS.map((barrier) => (
                <button
                  key={barrier}
                  type="button"
                  onClick={() => handleRunScenario(barrier)}
                  className="min-h-[52px] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)] text-left text-sm font-semibold transition-colors"
                >
                  {BARRIER_META[barrier].label}
                </button>
              ))}
            </div>

            {simPlan && (
              <div className="p-5 rounded-2xl border-2 border-[var(--accent-primary)] bg-[var(--accent-soft)] space-y-4">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[var(--accent-primary)] uppercase">
                    Selected Method: {METHOD_LABELS[simPlan.method]}
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)]">{simPlan.rationale}</p>
                </div>

                <div className="p-4 rounded-xl bg-[var(--surface-card)] border border-[var(--border-hairline)] space-y-2">
                  <div className="text-xs font-semibold text-[var(--ink-muted)]">
                    Alternative Spoken Explanation ({activePatient.language.toUpperCase()})
                  </div>
                  <p className="text-base font-medium text-[var(--ink-primary)]">
                    {activePatient.language === 'ta'
                      ? simPlan.spokenGuidanceTa
                      : simPlan.spokenGuidanceEn}
                  </p>
                  <div className="text-xs font-semibold text-[var(--accent-primary)] pt-1">
                    Teach-Back Check:{' '}
                    {activePatient.language === 'ta'
                      ? simPlan.teachBackPromptTa
                      : simPlan.teachBackPromptEn}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const med = patientMeds.find((m) => m.id === simMedId);
                      onRecordAdaptation({
                        medication: med,
                        barrier: simPlan.barrier,
                        methodUsed: simPlan.method,
                        adaptationReason: simPlan.rationale,
                        teachBackPrompt: simPlan.teachBackPromptEn,
                        worked: true,
                        escalated: false,
                      });
                      setSimPlan(null);
                    }}
                    className="flex-1 min-h-[48px] px-4 py-2 rounded-xl bg-emerald-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
                  >
                    <ThumbsUp className="w-4 h-4" aria-hidden="true" />
                    <span>Teach-Back Worked (Remember)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const med = patientMeds.find((m) => m.id === simMedId);
                      onRecordAdaptation({
                        medication: med,
                        barrier: simPlan.barrier,
                        methodUsed: simPlan.method,
                        adaptationReason: simPlan.rationale,
                        teachBackPrompt: simPlan.teachBackPromptEn,
                        worked: false,
                        escalated: true,
                      });
                      onEscalateToSupport(
                        'patient_confusion',
                        `Adaptive teach-back failed for ${activePatient.name} (${simPlan.barrier}). Switched to fallback / escalated.`
                      );
                      setSimPlan(null);
                    }}
                    className="flex-1 min-h-[48px] px-4 py-2 rounded-xl bg-red-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
                  >
                    <ThumbsDown className="w-4 h-4" aria-hidden="true" />
                    <span>Failed (Pivot & Escalate)</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Task-Level Accessibility Map & Assistance History */}
          <aside className="lg:col-span-5 space-y-5">
            <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-3">
              <h2 className="font-display text-lg font-bold">
                Task-Level Accessibility Memory
              </h2>
              {Object.keys(activePatient.taskAccessibilityMap).length === 0 ? (
                <p className="text-sm text-[var(--ink-muted)]">
                  No learned task adaptations recorded yet for {activePatient.name}. Run a scenario on the left to observe memory updates.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {Object.values(activePatient.taskAccessibilityMap).map((pref) => (
                    <div
                      key={pref.taskKey}
                      className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-xs space-y-1"
                    >
                      <div className="font-semibold text-[var(--ink-primary)]">
                        {pref.taskKey} → {METHOD_LABELS[pref.preferredMethod]}
                      </div>
                      <div className="text-[var(--ink-muted)] tabular-nums">
                        Worked: {pref.successCount} · Failed: {pref.failureCount}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold">
                  Assistance History ({activePatient.assistanceHistory.length})
                </h2>
              </div>

              <div className="space-y-2.5 max-h-72 overflow-y-auto">
                {activePatient.assistanceHistory.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)]">
                    No assistance events recorded yet.
                  </p>
                ) : (
                  activePatient.assistanceHistory.map((ah) => (
                    <div
                      key={ah.id}
                      className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span>{BARRIER_META[ah.barrier].shortLabel}</span>
                        <span
                          className={
                            ah.worked ? 'text-emerald-700' : 'text-red-700'
                          }
                        >
                          {ah.worked ? 'Worked' : 'Escalated'}
                        </span>
                      </div>
                      <div className="text-[var(--ink-secondary)]">
                        {METHOD_LABELS[ah.methodUsed]}
                      </div>
                      <div className="text-[var(--ink-muted)]">{ah.adaptationReason}</div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Adaption Policy Model & Reviewed Synthetic Training Dataset */}
            <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold">
                  Adaption Policy & Dataset
                </h2>
                <span className="text-xs font-semibold text-[var(--accent-primary)]">
                  {serverHealth.integrations?.adaption.endpointConfigured
                    ? 'Live Endpoint'
                    : 'Deterministic Fallback'}
                </span>
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                Reviewed synthetic dataset ({serverHealth.integrations?.adaption.datasetSize ?? 15} examples across 10 barrier/language categories in English, Tamil, and mixed Tamil-English) ready for Barrier-to-Assistance policy training & evaluation.
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleLoadAdaptionDataset}
                  disabled={datasetLoading}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)] text-xs font-semibold"
                >
                  {datasetLoading ? 'Loading…' : `Preview Examples (${datasetExamples.length || '15'})`}
                </button>
                <a
                  href="/api/adaption/dataset?format=jsonl"
                  download
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--accent-primary)] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>JSONL</span>
                </a>
                <a
                  href="/api/adaption/dataset?format=csv"
                  download
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>CSV</span>
                </a>
              </div>

              {datasetError && (
                <div className="p-2.5 rounded-xl bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] text-xs text-[var(--status-warn-ink)] flex items-center justify-between gap-2">
                  <span>{datasetError}</span>
                  <button
                    type="button"
                    onClick={handleLoadAdaptionDataset}
                    className="font-semibold underline shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              {datasetExamples.length > 0 && (
                <div className="space-y-2 max-h-56 overflow-y-auto pt-2 border-t border-[var(--border-hairline)]">
                  {datasetExamples.map((ex) => (
                    <div
                      key={ex.id}
                      className="p-2.5 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span>{ex.category.replace(/_/g, ' ')}</span>
                        <span className="uppercase text-[var(--accent-primary)]">{ex.language}</span>
                      </div>
                      <div className="text-[var(--ink-primary)]">&ldquo;{ex.utterance}&rdquo;</div>
                      <div className="text-[var(--ink-muted)]">
                        {ex.expectedBarrier} → {METHOD_LABELS[ex.expectedAssistanceMethod]}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      )}

      {/* TAB 4: ALERTS, CONTACTS, NOTES & DATA CONTROLS */}
      {activeTab === 'alerts_contacts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">
              Caregiver Alerts ({patientAlerts.length})
            </h2>
            {patientAlerts.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">No alerts for this patient.</p>
            ) : (
              <div className="space-y-3">
                {patientAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`p-4 rounded-2xl border space-y-2 ${
                      alert.acknowledged
                        ? 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] opacity-75'
                        : alert.severity === 'urgent'
                        ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]'
                        : 'border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{alert.title}</span>
                      <span className="tabular-nums">
                        {new Date(alert.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--ink-secondary)]">{alert.message}</p>
                    {!alert.acknowledged && (
                      <button
                        type="button"
                        onClick={() => onAcknowledgeAlert(alert.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--surface-card)] text-[var(--ink-primary)] border border-[var(--border-hairline)] text-xs font-semibold"
                      >
                        Acknowledge Alert
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
              <h3 className="font-display text-lg font-bold">Care Check-In Notes</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newNoteMsg}
                  onChange={(e) => setNewNoteMsg(e.target.value)}
                  placeholder="Write a note for family or support…"
                  className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newNoteMsg.trim()) return;
                    onAddNote({
                      id: `note-${Date.now()}`,
                      author:
                        activePatient.contacts.find((c) => c.isPrimary)?.name ??
                        'Caregiver',
                      message: newNoteMsg.trim(),
                      createdAt: new Date().toISOString(),
                    });
                    setNewNoteMsg('');
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                  <span>Post</span>
                </button>
              </div>
              <div className="space-y-2">
                {activePatient.notes.map((n) => (
                  <div
                    key={n.id}
                    className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm"
                  >
                    <div className="text-xs font-semibold text-[var(--ink-muted)]">
                      {n.author} · {new Date(n.createdAt).toLocaleDateString()}
                    </div>
                    <div className="mt-0.5">{n.message}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <aside className="lg:col-span-6 space-y-5">
            <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-xl font-bold">
                Caregiver & Support Contacts
              </h2>
              <div className="space-y-2.5">
                {activePatient.contacts.map((c) => (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-semibold flex items-center gap-1.5">
                        <span>{c.name}</span>
                        {c.isPrimary && (
                          <Star className="w-4 h-4 text-amber-600 fill-amber-500" />
                        )}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {c.relationship} · {c.phone}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}
                        aria-label={`Call ${c.name}`}
                        className="min-h-[42px] min-w-[42px] rounded-xl bg-[var(--accent-primary)] text-white flex items-center justify-center"
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                      {!c.isPrimary && (
                        <button
                          type="button"
                          onClick={() => onSetPrimaryContact(c.id)}
                          aria-label={`Set ${c.name} as primary`}
                          className="min-h-[42px] min-w-[42px] rounded-xl border border-[var(--border-hairline)] flex items-center justify-center"
                        >
                          <Star className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteContact(c.id)}
                        aria-label={`Delete ${c.name}`}
                        className="min-h-[42px] min-w-[42px] rounded-xl hover:bg-red-50 text-red-700 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <input
                  type="text"
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                  placeholder="Name"
                  className="min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm"
                />
                <input
                  type="text"
                  value={newContactRole}
                  onChange={(e) => setNewContactRole(e.target.value)}
                  placeholder="Role"
                  className="min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm"
                />
                <input
                  type="tel"
                  value={newContactPhone}
                  onChange={(e) => setNewContactPhone(e.target.value)}
                  placeholder="Phone"
                  className="min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!newContactName.trim() || !newContactPhone.trim()) return;
                  onAddContact({
                    id: `c-${Date.now()}`,
                    name: newContactName.trim(),
                    relationship: newContactRole.trim() || 'Caregiver',
                    phone: newContactPhone.trim(),
                    isPrimary: activePatient.contacts.length === 0,
                  });
                  setNewContactName('');
                  setNewContactRole('');
                  setNewContactPhone('');
                }}
                className="w-full min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-sm font-semibold"
              >
                Add Caregiver Contact
              </button>
            </section>

            {/* Caregiver OTP Auth & Explicit Patient Consent */}
            <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  <h2 className="font-display text-lg font-bold">
                    Caregiver OTP & Patient Consent
                  </h2>
                </div>
                <span className="text-xs font-semibold text-[var(--ink-muted)]">
                  {serverHealth.integrations?.supabase.configured ? 'Supabase Auth' : 'Local Demo Auth'}
                </span>
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                OTP login verifies your identity only. Access to {activePatient.name}&apos;s data strictly requires a separate patient consent record.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="email"
                  value={otpEmail}
                  onChange={(e) => setOtpEmail(e.target.value)}
                  placeholder="Caregiver email"
                  className="sm:col-span-2 min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await requestOtpCode(otpEmail);
                      setOtpStatusMsg(
                        res.demoOtpCode
                          ? `${res.message} (Demo OTP: ${res.demoOtpCode})`
                          : res.message
                      );
                    } catch (err) {
                      setOtpStatusMsg(err instanceof Error ? err.message : 'OTP request failed');
                    }
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-[var(--accent-primary)] text-white text-xs font-semibold"
                >
                  Send OTP
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={otpToken}
                  onChange={(e) => setOtpToken(e.target.value)}
                  placeholder="6-digit OTP code"
                  className="sm:col-span-2 min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm font-mono-tabular"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await verifyOtpCode({
                        email: otpEmail,
                        token: otpToken,
                        requestedPatientId: activePatient.id,
                      });
                      setOtpVerificationState(res);
                      setOtpStatusMsg(res.authorizationReason);
                    } catch (err) {
                      setOtpStatusMsg(err instanceof Error ? err.message : 'OTP verification failed');
                    }
                  }}
                  className="min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-xs font-semibold"
                >
                  Verify & Check Consent
                </button>
              </div>

              {otpStatusMsg && (
                <div className="p-3 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)] space-y-2">
                  <div>{otpStatusMsg}</div>
                  {otpVerificationState && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)] font-semibold">
                        OTP Verified: Yes
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md font-semibold ${
                          otpVerificationState.caregiverAuthorized
                            ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]'
                            : 'bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)]'
                        }`}
                      >
                        Patient Consent: {otpVerificationState.caregiverAuthorized ? 'Granted' : 'Not Granted'}
                      </span>
                      {!otpVerificationState.caregiverAuthorized && (
                        <button
                          type="button"
                          onClick={async () => {
                            await grantCaregiverConsent({
                              email: otpVerificationState.email,
                              patientId: activePatient.id,
                            });
                            setOtpVerificationState({
                              ...otpVerificationState,
                              caregiverAuthorized: true,
                              authorizationReason: `Explicit patient consent granted for ${otpVerificationState.email}.`,
                            });
                            setOtpStatusMsg(
                              `Explicit patient consent recorded for ${otpVerificationState.email}.`
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[var(--accent-primary)] text-white font-semibold"
                        >
                          Grant Patient Consent
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Persistence, Supabase Cloud Sync & Care Export */}
            <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  <h2 className="font-display text-lg font-bold">
                    Persistence &amp; Supabase Sync
                  </h2>
                </div>
                <span className="text-xs font-semibold text-[var(--ink-muted)]">
                  {serverHealth.integrations?.supabase.configured
                    ? 'Supabase Connected'
                    : 'LocalStorage Mode'}
                </span>
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                Records always persist locally in browser localStorage. When Supabase credentials are configured, push or pull snapshots across devices cleanly.
              </p>

              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={workspaceSyncKey}
                  onChange={(e) => setWorkspaceSyncKey(e.target.value)}
                  aria-label="Cloud workspace sync key"
                  className="flex-1 min-w-[160px] min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-xs font-mono-tabular"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await syncStateToCloud(workspaceSyncKey, state);
                      setSyncStatusMsg(
                        res.mode === 'supabase'
                          ? `Synced to Supabase (${new Date(res.updatedAt).toLocaleTimeString()})`
                          : 'Supabase not configured on server; local snapshot retained.'
                      );
                    } catch (err) {
                      setSyncStatusMsg(err instanceof Error ? err.message : 'Sync failed');
                    }
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-[var(--accent-primary)] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Push Sync</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await pullStateFromCloud(workspaceSyncKey);
                      if (res.found && res.stateJson) {
                        onRestoreCloudState(res.stateJson as DoseBridgeState);
                        setSyncStatusMsg('Pulled workspace snapshot from Supabase.');
                      } else {
                        setSyncStatusMsg(
                          res.mode === 'supabase'
                            ? 'No cloud snapshot found for that key yet.'
                            : 'Supabase not configured; keeping local storage.'
                        );
                      }
                    } catch (err) {
                      setSyncStatusMsg(err instanceof Error ? err.message : 'Pull failed');
                    }
                  }}
                  className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pull Cloud</span>
                </button>
              </div>
              {syncStatusMsg && (
                <div className="text-xs font-medium text-[var(--accent-primary)]">
                  {syncStatusMsg}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={handleDownloadCareSummary}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Export Care Summary</span>
                </button>
                <button
                  type="button"
                  onClick={onResetDemo}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)] text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Reset Demo Data</span>
                </button>
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
};
