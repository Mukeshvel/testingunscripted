import { useEffect, useMemo, useState } from 'react';
import { AccessibilityDrawer } from './components/AccessibilityDrawer';
import { AddMedicationScreen } from './components/AddMedicationScreen';
import { CaregiverScreen } from './components/CaregiverScreen';
import { HeaderNav } from './components/HeaderNav';
import { OnboardingScreen } from './components/OnboardingScreen';
import { ScheduleScreen } from './components/ScheduleScreen';
import { SettingsHistoryScreen } from './components/SettingsHistoryScreen';
import { VoiceGuideScreen } from './components/VoiceGuideScreen';
import { getLocalDateString } from './data/demoData';
import {
  getNextDueDose,
  getScheduledDosesForDate,
  loadState,
  resetToDemoState,
  saveState,
} from './services/storageService';
import type {
  AccessibilityPreferences,
  AppScreen,
  CaregiverContact,
  CaregiverNote,
  DoseBridgeState,
  DoseLog,
  Medication,
  PatientProfile,
  ScheduledDoseItem,
} from './types/dosebridge';

export default function App() {
  const [state, setState] = useState<DoseBridgeState>(() => loadState());
  const [activeScreen, setActiveScreen] = useState<AppScreen>(() => {
    const initial = loadState();
    if (!initial.patient.onboardingCompleted) return 'onboarding';
    return initial.patient.preferences.preferredStartScreen;
  });
  const [editingMed, setEditingMed] = useState<Medication | null>(null);
  const [a11yDrawerOpen, setA11yDrawerOpen] = useState(false);

  // Persist every state change to localStorage
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Apply root accessibility classes (High Contrast + Extra-Large Text)
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('a11y-high-contrast', state.patient.preferences.highContrast);
    root.classList.toggle('a11y-large-text', state.patient.preferences.largeText);
  }, [state.patient.preferences.highContrast, state.patient.preferences.largeText]);

  const todayStr = getLocalDateString(0);

  const scheduledToday = useMemo(
    () => getScheduledDosesForDate(state.medications, state.logs, todayStr),
    [state.medications, state.logs, todayStr]
  );

  const nextDueDose = useMemo(
    () => getNextDueDose(scheduledToday),
    [scheduledToday]
  );

  const primaryContact = useMemo(
    () => state.contacts.find((c) => c.isPrimary) ?? state.contacts[0],
    [state.contacts]
  );

  const handleUpdatePreferences = (next: Partial<AccessibilityPreferences>) => {
    setState((prev) => ({
      ...prev,
      patient: {
        ...prev.patient,
        preferences: {
          ...prev.patient.preferences,
          ...next,
        },
      },
    }));
  };

  const handleUpdatePatient = (patient: PatientProfile) => {
    setState((prev) => ({ ...prev, patient }));
  };

  const handleCompleteOnboarding = (updatedPatient: PatientProfile) => {
    setState((prev) => ({ ...prev, patient: updatedPatient }));
    setActiveScreen(updatedPatient.preferences.preferredStartScreen);
  };

  const handleMarkDose = (
    dose: ScheduledDoseItem,
    status: 'taken' | 'skipped',
    recordedBy: 'patient' | 'caregiver' = 'patient',
    note?: string
  ) => {
    const newLog: DoseLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      medicationId: dose.medication.id,
      medicationName: dose.medication.name,
      strength: dose.medication.strength,
      quantity: dose.medication.quantity,
      slot: dose.slot,
      date: todayStr,
      status,
      recordedAt: new Date().toISOString(),
      recordedBy,
      note,
    };

    setState((prev) => ({
      ...prev,
      logs: [
        ...prev.logs.filter(
          (l) =>
            !(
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
            l.date === todayStr &&
            l.medicationId === dose.medication.id &&
            l.slot === dose.slot
          )
      ),
    }));
  };

  const handleSaveMedication = (med: Medication, isEdit: boolean) => {
    setState((prev) => ({
      ...prev,
      medications: isEdit
        ? prev.medications.map((m) => (m.id === med.id ? med : m))
        : [...prev.medications, med],
    }));
    setEditingMed(null);
    setActiveScreen('schedule');
  };

  const handleDeleteMedication = (medId: string) => {
    setState((prev) => ({
      ...prev,
      medications: prev.medications.filter((m) => m.id !== medId),
    }));
  };

  const handleAddNote = (note: CaregiverNote) => {
    setState((prev) => ({
      ...prev,
      notes: [note, ...prev.notes],
    }));
  };

  const handleAddContact = (contact: CaregiverContact) => {
    setState((prev) => ({
      ...prev,
      contacts: [...prev.contacts, contact],
    }));
  };

  const handleSetPrimaryContact = (contactId: string) => {
    setState((prev) => ({
      ...prev,
      contacts: prev.contacts.map((c) => ({
        ...c,
        isPrimary: c.id === contactId,
      })),
    }));
  };

  const handleDeleteContact = (contactId: string) => {
    setState((prev) => {
      const remaining = prev.contacts.filter((c) => c.id !== contactId);
      if (remaining.length > 0 && !remaining.some((c) => c.isPrimary)) {
        remaining[0] = { ...remaining[0], isPrimary: true };
      }
      return {
        ...prev,
        contacts: remaining,
      };
    });
  };

  const handleDeleteLog = (logId: string) => {
    setState((prev) => ({
      ...prev,
      logs: prev.logs.filter((l) => l.id !== logId),
    }));
  };

  const handleResetDemoData = () => {
    const fresh = resetToDemoState();
    setState(fresh);
    setEditingMed(null);
  };

  const handleNavigate = (screen: AppScreen) => {
    if (screen !== 'add') {
      setEditingMed(null);
    }
    setActiveScreen(screen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)] pb-24 lg:pb-12">
      <HeaderNav
        activeScreen={activeScreen}
        onNavigate={handleNavigate}
        onOpenAccessibility={() => setA11yDrawerOpen(true)}
        highContrast={state.patient.preferences.highContrast}
      />

      <main>
        {activeScreen === 'onboarding' && (
          <OnboardingScreen
            patient={state.patient}
            onComplete={handleCompleteOnboarding}
            onCancel={
              state.patient.onboardingCompleted
                ? () => setActiveScreen(state.patient.preferences.preferredStartScreen)
                : undefined
            }
          />
        )}

        {activeScreen === 'voice' && (
          <VoiceGuideScreen
            patientName={state.patient.name}
            preferences={state.patient.preferences}
            scheduledToday={scheduledToday}
            nextDueDose={nextDueDose}
            primaryContact={primaryContact}
            onMarkDose={(dose, status, note) =>
              handleMarkDose(dose, status, 'patient', note)
            }
            onUndoDose={handleUndoDose}
            onOpenSchedule={() => handleNavigate('schedule')}
          />
        )}

        {activeScreen === 'schedule' && (
          <ScheduleScreen
            scheduledToday={scheduledToday}
            medications={state.medications}
            preferences={state.patient.preferences}
            onMarkDose={(dose, status) =>
              handleMarkDose(dose, status, 'patient')
            }
            onUndoDose={handleUndoDose}
            onAddNew={() => {
              setEditingMed(null);
              handleNavigate('add');
            }}
            onEditMedication={(med) => {
              setEditingMed(med);
              handleNavigate('add');
            }}
            onDeleteMedication={handleDeleteMedication}
          />
        )}

        {activeScreen === 'add' && (
          <AddMedicationScreen
            editingMedication={editingMed}
            preferences={state.patient.preferences}
            onSaveMedication={handleSaveMedication}
            onCancel={() => {
              setEditingMed(null);
              handleNavigate('schedule');
            }}
          />
        )}

        {activeScreen === 'caregiver' && (
          <CaregiverScreen
            state={state}
            scheduledToday={scheduledToday}
            onCaregiverMarkDose={(dose, status) =>
              handleMarkDose(dose, status, 'caregiver')
            }
            onAddNote={handleAddNote}
            onAddContact={handleAddContact}
            onSetPrimaryContact={handleSetPrimaryContact}
            onDeleteContact={handleDeleteContact}
            onOpenAddMedication={() => {
              setEditingMed(null);
              handleNavigate('add');
            }}
          />
        )}

        {activeScreen === 'history' && (
          <SettingsHistoryScreen
            state={state}
            onUpdatePatient={handleUpdatePatient}
            onDeleteLog={handleDeleteLog}
            onResetDemoData={handleResetDemoData}
            onLaunchOnboarding={() => handleNavigate('onboarding')}
          />
        )}
      </main>

      <AccessibilityDrawer
        open={a11yDrawerOpen}
        preferences={state.patient.preferences}
        onClose={() => setA11yDrawerOpen(false)}
        onUpdatePreferences={handleUpdatePreferences}
        onOpenOnboarding={() => handleNavigate('onboarding')}
      />
    </div>
  );
}
