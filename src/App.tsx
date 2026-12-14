import { useEffect, useMemo, useState } from 'react';
import { ShieldCheck, Users, Volume2 } from 'lucide-react';
import { FamilyCaregiverWorkspace } from './components/FamilyCaregiverWorkspace';
import { OnboardingModal } from './components/OnboardingModal';
import { PatientVoiceExperience } from './components/PatientVoiceExperience';
import { SupportWorkspace } from './components/SupportWorkspace';
import {
  MEAL_META,
  PILL_COLOR_META,
  PILL_SHAPE_META,
  SLOT_META,
  getLocalDateString,
} from './data/demoData';
import { recordAdaptationOutcome } from './services/adaptiveEngine';
import {
  fetchServerHealth,
  type ServerHealthStatus,
} from './services/prescriptionService';
import { playAccessibleChime, speakText } from './services/speechService';
import {
  createSimulatedOutreach,
  getNextDueDose,
  getScheduledDosesForPatient,
  loadState,
  resetToDemoState,
  saveState,
  syncTodayEvents,
} from './services/storageService';
import type {
  AdaptiveBarrierType,
  AssistanceMethodId,
  CaregiverContact,
  CaregiverNote,
  DoseBridgeState,
  DoseLog,
  ExtractedPrescriptionItem,
  Medication,
  PatientProfile,
  PrescriptionDraft,
  ScheduledDoseItem,
  WorkspaceRole,
} from './types/dosebridge';

export default function App() {
  const [state, setState] = useState<DoseBridgeState>(() => loadState());
  const [workspace, setWorkspace] = useState<WorkspaceRole>('patient');
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [activeReminderDoseKey, setActiveReminderDoseKey] = useState<string | null>(null);
  const [serverHealth, setServerHealth] = useState<ServerHealthStatus>({
    status: 'checking',
    geminiConfigured: false,
    mode: 'mock-demo',
  });

  useEffect(() => {
    fetchServerHealth().then(setServerHealth);
  }, []);

  useEffect(() => {
    saveState(state);
  }, [state]);

  const activePatient: PatientProfile = useMemo(
    () =>
      state.patients.find((p) => p.id === state.activePatientId) ??
      state.patients[0],
    [state.patients, state.activePatientId]
  );

  // Sync root accessibility classes
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('a11y-high-contrast', activePatient.preferences.highContrast);
    root.classList.toggle('a11y-large-text', activePatient.preferences.largeText);
  }, [
    activePatient.preferences.highContrast,
    activePatient.preferences.largeText,
  ]);

  const todayStr = getLocalDateString(0);

  const approvedMedications = useMemo(
    () =>
      state.medications.filter(
        (m) => m.patientId === activePatient.id && m.approvalStatus === 'approved' && m.active
      ),
    [state.medications, activePatient.id]
  );

  const patientEvents = useMemo(
    () =>
      state.events.filter(
        (e) => e.patientId === activePatient.id && e.date === todayStr
      ),
    [state.events, activePatient.id, todayStr]
  );

  const scheduledToday = useMemo(
    () =>
      getScheduledDosesForPatient(
        state.medications,
        state.logs,
        state.events,
        activePatient.id,
        todayStr
      ),
    [state.medications, state.logs, state.events, activePatient.id, todayStr]
  );

  const nextDueDose = useMemo(
    () => getNextDueDose(scheduledToday),
    [scheduledToday]
  );

  const todayLogs = useMemo(
    () =>
      state.logs.filter(
        (l) => l.patientId === activePatient.id && l.date === todayStr
      ),
    [state.logs, activePatient.id, todayStr]
  );

  // Background Proactive Medication Event Scheduler (runs while app is open)
  useEffect(() => {
    const intervalMs = state.acceleratedDemoMode ? 2500 : 15000;
    const timer = window.setInterval(() => {
      setState((prev) => {
        const patient =
          prev.patients.find((p) => p.id === prev.activePatientId) ??
          prev.patients[0];
        const intervalSec = patient.preferences.followUpIntervalSeconds || 8;
        const now = Date.now();
        let changed = false;

        const nextEvents = prev.events.map((ev) => {
          if (ev.patientId !== patient.id || ev.date !== todayStr) return ev;
          if (ev.status !== 'reminded' && ev.status !== 'due') return ev;
          const lastTs = ev.lastReminderAt ? new Date(ev.lastReminderAt).getTime() : 0;
          if (now - lastTs < intervalSec * 1000) return ev;

          changed = true;
          const nextAttempts = ev.followUpAttempts + 1;
          if (nextAttempts >= ev.maxFollowUpAttempts) {
            return {
              ...ev,
              followUpAttempts: nextAttempts,
              status: 'escalated' as const,
              lastReminderAt: new Date(now).toISOString(),
            };
          }
          return {
            ...ev,
            followUpAttempts: nextAttempts,
            status: 'reminded' as const,
            lastReminderAt: new Date(now).toISOString(),
          };
        });

        if (!changed) return prev;

        // Check for newly escalated events
        const newlyEscalated = nextEvents.filter(
          (ev, idx) =>
            ev.status === 'escalated' && prev.events[idx]?.status !== 'escalated'
        );

        let nextAlerts = prev.alerts;
        let nextRequests = prev.supportRequests;
        let nextOutreach = prev.outreachLogs;

        for (const esc of newlyEscalated) {
          const primary =
            patient.contacts.find((c) => c.isPrimary) ?? patient.contacts[0];
          nextAlerts = [
            {
              id: `alert-${Date.now()}-${esc.id}`,
              patientId: patient.id,
              patientName: patient.name,
              severity: 'urgent',
              title: `Unconfirmed Dose Escalated: ${esc.medicationName}`,
              message: `${patient.name} did not confirm ${esc.medicationName} (${SLOT_META[esc.slot].label}) after ${esc.followUpAttempts} follow-up attempts.`,
              createdAt: new Date().toISOString(),
              acknowledged: false,
            },
            ...nextAlerts,
          ];
          nextRequests = [
            {
              id: `sr-${Date.now()}-${esc.id}`,
              patientId: patient.id,
              patientName: patient.name,
              type: 'unconfirmed_escalation',
              summary: `Unconfirmed ${esc.medicationName} (${esc.strength}) for ${SLOT_META[esc.slot].label} escalated after ${esc.followUpAttempts} follow-ups.`,
              status: 'open',
              createdAt: new Date().toISOString(),
            },
            ...nextRequests,
          ];
          if (primary) {
            nextOutreach = [
              createSimulatedOutreach(
                'telephone',
                patient.id,
                `${primary.name} (${primary.phone})`,
                `Simulated Caregiver Call: ${patient.name} has an unconfirmed ${esc.medicationName} dose.`
              ),
              createSimulatedOutreach(
                'sms',
                patient.id,
                primary.phone,
                `Simulated SMS Alert: DoseBridge escalated unconfirmed ${esc.medicationName} for ${patient.name}.`
              ),
              ...nextOutreach,
            ];
          }
        }

        return {
          ...prev,
          events: nextEvents,
          alerts: nextAlerts,
          supportRequests: nextRequests,
          outreachLogs: nextOutreach,
        };
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [state.acceleratedDemoMode, todayStr]);

  const updatePatient = (
    patientId: string,
    updater: (p: PatientProfile) => PatientProfile
  ) => {
    setState((prev) => ({
      ...prev,
      patients: prev.patients.map((p) => (p.id === patientId ? updater(p) : p)),
    }));
  };

  const handleConfirmDose = (
    dose: ScheduledDoseItem,
    recordedBy: 'patient' | 'caregiver' = 'patient'
  ): { duplicateBlocked: boolean } => {
    const alreadyTaken = state.logs.some(
      (l) =>
        l.patientId === activePatient.id &&
        l.date === todayStr &&
        l.medicationId === dose.medication.id &&
        l.slot === dose.slot &&
        l.status === 'taken'
    );

    if (alreadyTaken) {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((ev) =>
          ev.patientId === activePatient.id &&
          ev.date === todayStr &&
          ev.medicationId === dose.medication.id &&
          ev.slot === dose.slot
            ? { ...ev, duplicateAttemptCount: ev.duplicateAttemptCount + 1 }
            : ev
        ),
      }));
      return { duplicateBlocked: true };
    }

    const newLog: DoseLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      patientId: activePatient.id,
      medicationId: dose.medication.id,
      medicationName: dose.medication.name,
      strength: dose.medication.strength,
      quantity: dose.medication.quantity,
      slot: dose.slot,
      date: todayStr,
      status: 'taken',
      recordedAt: new Date().toISOString(),
      recordedBy,
    };

    setState((prev) => ({
      ...prev,
      logs: [
        ...prev.logs.filter(
          (l) =>
            !(
              l.patientId === activePatient.id &&
              l.date === todayStr &&
              l.medicationId === dose.medication.id &&
              l.slot === dose.slot
            )
        ),
        newLog,
      ],
      events: prev.events.map((ev) =>
        ev.patientId === activePatient.id &&
        ev.date === todayStr &&
        ev.medicationId === dose.medication.id &&
        ev.slot === dose.slot
          ? {
              ...ev,
              status: 'confirmed',
              confirmedAt: newLog.recordedAt,
            }
          : ev
      ),
    }));

    if (activeReminderDoseKey === dose.key) {
      setActiveReminderDoseKey(null);
    }

    return { duplicateBlocked: false };
  };

  const handleMarkSkipped = (
    dose: ScheduledDoseItem,
    recordedBy: 'patient' | 'caregiver'
  ) => {
    const newLog: DoseLog = {
      id: `log-${Date.now()}`,
      patientId: activePatient.id,
      medicationId: dose.medication.id,
      medicationName: dose.medication.name,
      strength: dose.medication.strength,
      quantity: dose.medication.quantity,
      slot: dose.slot,
      date: todayStr,
      status: 'skipped',
      recordedAt: new Date().toISOString(),
      recordedBy,
    };
    setState((prev) => ({
      ...prev,
      logs: [
        ...prev.logs.filter(
          (l) =>
            !(
              l.patientId === activePatient.id &&
              l.date === todayStr &&
              l.medicationId === dose.medication.id &&
              l.slot === dose.slot
            )
        ),
        newLog,
      ],
    }));
  };

  const handleUndoDose = (dose: ScheduledDoseItem) => {
    setState((prev) => ({
      ...prev,
      logs: prev.logs.filter(
        (l) =>
          !(
            l.patientId === activePatient.id &&
            l.date === todayStr &&
            l.medicationId === dose.medication.id &&
            l.slot === dose.slot
          )
      ),
      events: prev.events.map((ev) =>
        ev.patientId === activePatient.id &&
        ev.date === todayStr &&
        ev.medicationId === dose.medication.id &&
        ev.slot === dose.slot
          ? { ...ev, status: 'upcoming', confirmedAt: undefined }
          : ev
      ),
    }));
  };

  const handleTriggerNextReminder = () => {
    const target = nextDueDose ?? scheduledToday[0];
    if (!target) return;
    setActiveReminderDoseKey(target.key);
    playAccessibleChime('reminder');
    speakText(
      activePatient.language === 'ta'
        ? `நினைவூட்டல்: ${target.medication.name} மருந்து எடுக்கும் நேரம்.`
        : `Reminder: It is time for ${target.medication.name}.`,
      activePatient.preferences.speechSpeed,
      undefined,
      activePatient.language
    );

    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.patientId === activePatient.id &&
        ev.date === todayStr &&
        ev.medicationId === target.medication.id &&
        ev.slot === target.slot
          ? {
              ...ev,
              status: 'reminded',
              followUpAttempts: ev.followUpAttempts + 1,
              lastReminderAt: new Date().toISOString(),
            }
          : ev
      ),
    }));
  };

  const handleSimulateFollowUpEscalation = () => {
    const target = nextDueDose ?? scheduledToday[0];
    if (!target) return;
    const primary =
      activePatient.contacts.find((c) => c.isPrimary) ?? activePatient.contacts[0];

    setState((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.patientId === activePatient.id &&
        ev.date === todayStr &&
        ev.medicationId === target.medication.id &&
        ev.slot === target.slot
          ? {
              ...ev,
              status: 'escalated',
              followUpAttempts: activePatient.preferences.followUpMaxAttempts,
              lastReminderAt: new Date().toISOString(),
            }
          : ev
      ),
      alerts: [
        {
          id: `alert-sim-${Date.now()}`,
          patientId: activePatient.id,
          patientName: activePatient.name,
          severity: 'urgent',
          title: `Simulated Escalation: ${target.medication.name}`,
          message: `Unconfirmed ${SLOT_META[target.slot].label} dose escalated after ${activePatient.preferences.followUpMaxAttempts} follow-ups.`,
          createdAt: new Date().toISOString(),
          acknowledged: false,
        },
        ...prev.alerts,
      ],
      supportRequests: [
        {
          id: `sr-sim-${Date.now()}`,
          patientId: activePatient.id,
          patientName: activePatient.name,
          type: 'unconfirmed_escalation',
          summary: `Unconfirmed ${target.medication.name} (${target.medication.strength}) escalated in demo simulation.`,
          status: 'open',
          createdAt: new Date().toISOString(),
        },
        ...prev.supportRequests,
      ],
      outreachLogs: primary
        ? [
            createSimulatedOutreach(
              'whatsapp',
              activePatient.id,
              `${primary.name} (${primary.phone})`,
              `Simulated WhatsApp Alert: Please check in with ${activePatient.name} regarding ${target.medication.name}.`
            ),
            createSimulatedOutreach(
              'telephone',
              activePatient.id,
              `${primary.name} (${primary.phone})`,
              `Simulated Automated Voice Call: Unconfirmed dose alert for ${activePatient.name}.`
            ),
            ...prev.outreachLogs,
          ]
        : prev.outreachLogs,
    }));
  };

  const handleEscalateToSupport = (
    type: 'unknown_package' | 'supply_missing' | 'patient_confusion',
    summary: string
  ) => {
    const primary =
      activePatient.contacts.find((c) => c.isPrimary) ?? activePatient.contacts[0];
    setState((prev) => ({
      ...prev,
      alerts: [
        {
          id: `alert-${Date.now()}`,
          patientId: activePatient.id,
          patientName: activePatient.name,
          severity: 'urgent',
          title:
            type === 'supply_missing'
              ? 'Medication Supply Not Arrived'
              : type === 'unknown_package'
              ? 'Unknown Medicine Package Scanned'
              : 'Patient Requested Support',
          message: summary,
          createdAt: new Date().toISOString(),
          acknowledged: false,
        },
        ...prev.alerts,
      ],
      supportRequests: [
        {
          id: `sr-${Date.now()}`,
          patientId: activePatient.id,
          patientName: activePatient.name,
          type,
          summary,
          status: 'open',
          createdAt: new Date().toISOString(),
        },
        ...prev.supportRequests,
      ],
      outreachLogs: primary
        ? [
            createSimulatedOutreach(
              'sms',
              activePatient.id,
              `${primary.name} (${primary.phone})`,
              `Simulated SMS: ${summary}`
            ),
            ...prev.outreachLogs,
          ]
        : prev.outreachLogs,
    }));
  };

  const handleSubmitPrescriptionDraft = (draft: PrescriptionDraft) => {
    setState((prev) => ({
      ...prev,
      prescriptionDrafts: [draft, ...prev.prescriptionDrafts],
      supportRequests: [
        {
          id: `sr-rx-${Date.now()}`,
          patientId: draft.patientId,
          patientName: draft.patientName,
          type: 'prescription_review',
          summary: `Verify ${draft.items.length} extracted item(s) submitted by ${draft.submittedBy}.`,
          status: 'open',
          createdAt: new Date().toISOString(),
        },
        ...prev.supportRequests,
      ],
      alerts: [
        {
          id: `alert-rx-${Date.now()}`,
          patientId: draft.patientId,
          patientName: draft.patientName,
          severity: 'info',
          title: 'Prescription Submitted for Support Review',
          message: `Draft with ${draft.items.length} medication(s) queued in Support Workspace.`,
          createdAt: new Date().toISOString(),
          acknowledged: false,
        },
        ...prev.alerts,
      ],
    }));
  };

  const handleUpdateDraftItem = (
    draftId: string,
    itemId: string,
    updates: Partial<ExtractedPrescriptionItem>
  ) => {
    setState((prev) => ({
      ...prev,
      prescriptionDrafts: prev.prescriptionDrafts.map((d) =>
        d.id === draftId
          ? {
              ...d,
              items: d.items.map((it) =>
                it.id === itemId ? { ...it, ...updates } : it
              ),
            }
          : d
      ),
    }));
  };

  const handleApproveAndPublishDraft = (draftId: string, reviewerNote: string) => {
    setState((prev) => {
      const draft = prev.prescriptionDrafts.find((d) => d.id === draftId);
      if (!draft) return prev;

      const publishedMeds: Medication[] = draft.items.map((item) => {
        const qty = item.quantity ?? 1;
        const colorName = PILL_COLOR_META[item.color].label.toLowerCase();
        const shapeName = PILL_SHAPE_META[item.shape].label.toLowerCase();
        const mealEn = MEAL_META[item.mealContext].spokenEn;
        const mealTa = MEAL_META[item.mealContext].spokenTa;

        return {
          id: `med-pub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          patientId: draft.patientId,
          name: item.medicineName || 'Verified Medication',
          strength: item.strength || 'Verified dose',
          quantity: qty,
          duration: item.duration || 'As prescribed',
          route: item.route || 'Oral',
          shape: item.shape,
          color: item.color,
          slots: item.timing.length > 0 ? item.timing : ['morning'],
          mealContext: item.mealContext,
          specialInstructions: item.specialInstructions,
          spokenGuidanceEn: `Take ${qty} ${colorName} ${shapeName} of ${item.medicineName}. ${mealEn}`,
          spokenGuidanceTa: `${item.medicineName} மருந்தில் ${qty} ${PILL_SHAPE_META[item.shape].taLabel} எடுக்கவும். ${mealTa}`,
          packageImageUrl: item.packageImageUrl,
          tactileSymbol: item.tactileSymbol,
          tactileNote: item.tactileNote,
          approvalStatus: 'approved',
          approvedBy: 'Support Workspace (Simulated)',
          approvedAt: new Date().toISOString(),
          active: true,
          createdAt: new Date().toISOString(),
        };
      });

      const updated: DoseBridgeState = {
        ...prev,
        medications: [...prev.medications, ...publishedMeds],
        prescriptionDrafts: prev.prescriptionDrafts.map((d) =>
          d.id === draftId
            ? {
                ...d,
                status: 'approved',
                reviewerNote,
                reviewedAt: new Date().toISOString(),
              }
            : d
        ),
        supportRequests: prev.supportRequests.map((r) =>
          r.patientId === draft.patientId &&
          r.type === 'prescription_review' &&
          r.status === 'open'
            ? {
                ...r,
                status: 'resolved',
                resolvedAt: new Date().toISOString(),
                resolutionNote: reviewerNote,
              }
            : r
        ),
        alerts: [
          {
            id: `alert-pub-${Date.now()}`,
            patientId: draft.patientId,
            patientName: draft.patientName,
            severity: 'info',
            title: 'Medication Plan Approved & Published',
            message: `${publishedMeds.map((m) => m.name).join(', ')} added to ${draft.patientName}'s voice guide.`,
            createdAt: new Date().toISOString(),
            acknowledged: false,
          },
          ...prev.alerts,
        ],
      };

      return syncTodayEvents(updated);
    });
  };

  const handleFlagDraftClarification = (draftId: string, reviewerNote: string) => {
    setState((prev) => ({
      ...prev,
      prescriptionDrafts: prev.prescriptionDrafts.map((d) =>
        d.id === draftId
          ? {
              ...d,
              status: 'needs_clarification',
              reviewerNote,
              reviewedAt: new Date().toISOString(),
            }
          : d
      ),
    }));
  };

  const handleResolveSupportRequest = (requestId: string, resolutionNote: string) => {
    setState((prev) => ({
      ...prev,
      supportRequests: prev.supportRequests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'resolved',
              resolvedAt: new Date().toISOString(),
              resolutionNote,
            }
          : r
      ),
    }));
  };

  const openSupportCount = state.supportRequests.filter((r) => r.status === 'open').length;

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      {/* Three-Experience Workspace Switcher Header */}
      <header className="sticky top-0 z-40 bg-[var(--surface-card)]/95 backdrop-blur-md border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setWorkspace('patient')}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--ink-primary)] whitespace-nowrap shrink-0"
          >
            DoseBridge
          </button>

          <nav
            aria-label="Workspace Switcher"
            className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)]"
          >
            <button
              type="button"
              onClick={() => setWorkspace('patient')}
              aria-current={workspace === 'patient' ? 'page' : undefined}
              className={`min-h-[42px] px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                workspace === 'patient'
                  ? 'bg-[var(--accent-primary)] text-white shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Patient</span>
            </button>

            <button
              type="button"
              onClick={() => setWorkspace('family')}
              aria-current={workspace === 'family' ? 'page' : undefined}
              className={`min-h-[42px] px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                workspace === 'family'
                  ? 'bg-[var(--accent-primary)] text-white shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Family</span>
            </button>

            <button
              type="button"
              onClick={() => setWorkspace('support')}
              aria-current={workspace === 'support' ? 'page' : undefined}
              className={`min-h-[42px] px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                workspace === 'support'
                  ? 'bg-[var(--accent-primary)] text-white shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Support ({openSupportCount})</span>
            </button>
          </nav>

          {/* Compact Patient Profile Selector in Header */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <label htmlFor="header-patient-select" className="sr-only">
              Active Patient Profile
            </label>
            <select
              id="header-patient-select"
              value={activePatient.id}
              onChange={(e) => setState((prev) => ({ ...prev, activePatientId: e.target.value }))}
              className="min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-xs font-semibold max-w-[190px]"
            >
              {state.patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <main>
        {workspace === 'patient' && (
          <PatientVoiceExperience
            patient={activePatient}
            approvedMedications={approvedMedications}
            scheduledToday={scheduledToday}
            nextDueDose={nextDueDose}
            todayLogs={todayLogs}
            activeReminderDoseKey={activeReminderDoseKey}
            onConfirmDose={(dose) => handleConfirmDose(dose, 'patient')}
            onToggleHighContrast={() =>
              updatePatient(activePatient.id, (p) => ({
                ...p,
                preferences: {
                  ...p.preferences,
                  highContrast: !p.preferences.highContrast,
                },
              }))
            }
            onToggleAudioFirst={(forceValue) =>
              updatePatient(activePatient.id, (p) => ({
                ...p,
                preferences: {
                  ...p.preferences,
                  audioFirstMode:
                    typeof forceValue === 'boolean'
                      ? forceValue
                      : !p.preferences.audioFirstMode,
                },
              }))
            }
            onToggleLanguage={() =>
              updatePatient(activePatient.id, (p) => ({
                ...p,
                language: p.language === 'ta' ? 'en' : 'ta',
              }))
            }
            onRecordAdaptation={(params) =>
              updatePatient(activePatient.id, (p) =>
                recordAdaptationOutcome({
                  patient: p,
                  medication: params.medication,
                  barrier: params.barrier,
                  methodUsed: params.methodUsed as AssistanceMethodId,
                  adaptationReason: params.adaptationReason,
                  teachBackPrompt: params.teachBackPrompt,
                  worked: params.worked,
                  escalated: params.escalated,
                })
              )
            }
            onEscalateToSupport={handleEscalateToSupport}
          />
        )}

        {workspace === 'family' && (
          <FamilyCaregiverWorkspace
            state={state}
            activePatient={activePatient}
            scheduledToday={scheduledToday}
            patientEvents={patientEvents}
            serverHealth={serverHealth}
            onSelectPatient={(patientId) =>
              setState((prev) => ({ ...prev, activePatientId: patientId }))
            }
            onOpenOnboarding={() => setOnboardingOpen(true)}
            onSubmitPrescriptionDraft={handleSubmitPrescriptionDraft}
            onToggleAcceleratedDemo={() =>
              setState((prev) => ({
                ...prev,
                acceleratedDemoMode: !prev.acceleratedDemoMode,
              }))
            }
            onTriggerNextReminder={handleTriggerNextReminder}
            onSimulateFollowUpEscalation={handleSimulateFollowUpEscalation}
            onMarkDoseByCaregiver={(dose, status) => {
              if (status === 'taken') {
                handleConfirmDose(dose, 'caregiver');
              } else {
                handleMarkSkipped(dose, 'caregiver');
              }
            }}
            onUndoDose={handleUndoDose}
            onRecordAdaptation={(params) =>
              updatePatient(activePatient.id, (p) =>
                recordAdaptationOutcome({
                  patient: p,
                  medication: params.medication,
                  barrier: params.barrier,
                  methodUsed: params.methodUsed as AssistanceMethodId,
                  adaptationReason: params.adaptationReason,
                  teachBackPrompt: params.teachBackPrompt,
                  worked: params.worked,
                  escalated: params.escalated,
                })
              )
            }
            onEscalateToSupport={(type, summary) =>
              handleEscalateToSupport(type, summary)
            }
            onAcknowledgeAlert={(alertId) =>
              setState((prev) => ({
                ...prev,
                alerts: prev.alerts.map((a) =>
                  a.id === alertId ? { ...a, acknowledged: true } : a
                ),
              }))
            }
            onAddContact={(contact: CaregiverContact) =>
              updatePatient(activePatient.id, (p) => ({
                ...p,
                contacts: [...p.contacts, contact],
              }))
            }
            onSetPrimaryContact={(contactId) =>
              updatePatient(activePatient.id, (p) => ({
                ...p,
                contacts: p.contacts.map((c) => ({
                  ...c,
                  isPrimary: c.id === contactId,
                })),
              }))
            }
            onDeleteContact={(contactId) =>
              updatePatient(activePatient.id, (p) => ({
                ...p,
                contacts: p.contacts.filter((c) => c.id !== contactId),
              }))
            }
            onAddNote={(note: CaregiverNote) =>
              updatePatient(activePatient.id, (p) => ({
                ...p,
                notes: [note, ...p.notes],
              }))
            }
            onResetDemo={() => {
              const fresh = resetToDemoState();
              setState(fresh);
            }}
            onSwitchToPatientView={() => setWorkspace('patient')}
          />
        )}

        {workspace === 'support' && (
          <SupportWorkspace
            state={state}
            serverHealth={serverHealth}
            onUpdateDraftItem={handleUpdateDraftItem}
            onApproveAndPublishDraft={handleApproveAndPublishDraft}
            onFlagDraftClarification={handleFlagDraftClarification}
            onResolveSupportRequest={handleResolveSupportRequest}
          />
        )}
      </main>

      <OnboardingModal
        open={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
        onCreatePatient={(profile) => {
          setState((prev) => ({
            ...prev,
            activePatientId: profile.id,
            patients: [...prev.patients, profile],
          }));
        }}
      />
    </div>
  );
}
