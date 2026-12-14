import { createDemoState, getLocalDateString, SLOT_META } from '../data/demoData';
import type {
  DoseBridgeState,
  DoseLog,
  ExternalNotifierAdapter,
  Medication,
  MedicationEvent,
  PatientProfile,
  ScheduledDoseItem,
  SimulatedOutreachLog,
  TimeSlot,
} from '../types/dosebridge';

const STORAGE_KEY = 'dosebridge.platform.state.v2';

export function loadState(): DoseBridgeState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const demo = createDemoState();
      const seeded = syncTodayEvents(demo);
      saveState(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<DoseBridgeState>;
    const fallback = createDemoState();

    const merged: DoseBridgeState = {
      version: parsed.version ?? fallback.version,
      activePatientId: parsed.activePatientId ?? fallback.activePatientId,
      acceleratedDemoMode:
        typeof parsed.acceleratedDemoMode === 'boolean'
          ? parsed.acceleratedDemoMode
          : fallback.acceleratedDemoMode,
      patients:
        Array.isArray(parsed.patients) && parsed.patients.length > 0
          ? parsed.patients
          : fallback.patients,
      medications: Array.isArray(parsed.medications)
        ? parsed.medications
        : fallback.medications,
      prescriptionDrafts: Array.isArray(parsed.prescriptionDrafts)
        ? parsed.prescriptionDrafts
        : fallback.prescriptionDrafts,
      logs: Array.isArray(parsed.logs) ? parsed.logs : fallback.logs,
      events: Array.isArray(parsed.events) ? parsed.events : fallback.events,
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts : fallback.alerts,
      supportRequests: Array.isArray(parsed.supportRequests)
        ? parsed.supportRequests
        : fallback.supportRequests,
      outreachLogs: Array.isArray(parsed.outreachLogs)
        ? parsed.outreachLogs
        : fallback.outreachLogs,
    };

    return syncTodayEvents(merged);
  } catch {
    return syncTodayEvents(createDemoState());
  }
}

export function saveState(state: DoseBridgeState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Handle storage quota safely if large user photos were uploaded
    try {
      const compact: DoseBridgeState = {
        ...state,
        prescriptionDrafts: state.prescriptionDrafts.map((d) => ({
          ...d,
          imageUrl:
            d.imageUrl && d.imageUrl.startsWith('data:') && d.imageUrl.length > 80000
              ? undefined
              : d.imageUrl,
        })),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore unrecoverable quota error
    }
  }
}

export function resetToDemoState(): DoseBridgeState {
  const demo = syncTodayEvents(createDemoState());
  saveState(demo);
  return demo;
}

export function syncTodayEvents(state: DoseBridgeState): DoseBridgeState {
  const today = getLocalDateString(0);
  const existingMap = new Map<string, MedicationEvent>();
  for (const ev of state.events) {
    if (ev.date === today) {
      existingMap.set(`${ev.patientId}:${ev.medicationId}:${ev.slot}`, ev);
    }
  }

  const nextEvents: MedicationEvent[] = state.events.filter((e) => e.date !== today);

  for (const med of state.medications) {
    if (!med.active || med.approvalStatus !== 'approved') continue;
    const patient = state.patients.find((p) => p.id === med.patientId);
    const maxAttempts = patient?.preferences.followUpMaxAttempts ?? 2;

    for (const slot of med.slots) {
      const key = `${med.patientId}:${med.id}:${slot}`;
      const existing = existingMap.get(key);
      const matchedLog = state.logs.find(
        (l) =>
          l.patientId === med.patientId &&
          l.date === today &&
          l.medicationId === med.id &&
          l.slot === slot
      );

      if (existing) {
        nextEvents.push({
          ...existing,
          status:
            matchedLog?.status === 'taken'
              ? 'confirmed'
              : existing.status === 'confirmed' && !matchedLog
              ? 'due'
              : existing.status,
          confirmedAt: matchedLog?.recordedAt ?? existing.confirmedAt,
          maxFollowUpAttempts: maxAttempts,
        });
      } else {
        nextEvents.push({
          id: `ev-${today}-${med.id}-${slot}`,
          patientId: med.patientId,
          medicationId: med.id,
          medicationName: med.name,
          strength: med.strength,
          slot,
          scheduledTime: SLOT_META[slot].defaultTime,
          date: today,
          status: matchedLog?.status === 'taken' ? 'confirmed' : 'upcoming',
          followUpAttempts: 0,
          maxFollowUpAttempts: maxAttempts,
          confirmedAt: matchedLog?.recordedAt,
          duplicateAttemptCount: 0,
        });
      }
    }
  }

  return {
    ...state,
    events: nextEvents,
  };
}

export function getScheduledDosesForPatient(
  medications: Medication[],
  logs: DoseLog[],
  events: MedicationEvent[],
  patientId: string,
  dateStr = getLocalDateString(0)
): ScheduledDoseItem[] {
  const items: ScheduledDoseItem[] = [];

  for (const med of medications) {
    if (med.patientId !== patientId || !med.active || med.approvalStatus !== 'approved') {
      continue;
    }

    for (const slot of med.slots) {
      const matchedLog = logs.find(
        (l) =>
          l.patientId === patientId &&
          l.date === dateStr &&
          l.medicationId === med.id &&
          l.slot === slot
      );
      const matchedEvent = events.find(
        (e) =>
          e.patientId === patientId &&
          e.date === dateStr &&
          e.medicationId === med.id &&
          e.slot === slot
      );

      items.push({
        key: `${dateStr}:${med.id}:${slot}`,
        medication: med,
        slot,
        scheduledTime: SLOT_META[slot].defaultTime,
        status: matchedLog ? matchedLog.status : 'pending',
        log: matchedLog,
        event: matchedEvent,
      });
    }
  }

  items.sort((a, b) => {
    const orderDiff = SLOT_META[a.slot].order - SLOT_META[b.slot].order;
    if (orderDiff !== 0) return orderDiff;
    return a.medication.name.localeCompare(b.medication.name);
  });

  return items;
}

export function getCurrentRecommendedSlot(): TimeSlot {
  const hour = new Date().getHours();
  if (hour < 11) return 'morning';
  if (hour < 16) return 'midday';
  if (hour < 20) return 'evening';
  return 'bedtime';
}

export function getNextDueDose(
  scheduled: ScheduledDoseItem[]
): ScheduledDoseItem | null {
  const pending = scheduled.filter((item) => item.status === 'pending');
  if (pending.length === 0) return null;

  const currentSlot = getCurrentRecommendedSlot();
  const currentOrder = SLOT_META[currentSlot].order;
  return pending.find((i) => SLOT_META[i.slot].order >= currentOrder) ?? pending[0];
}

export function buildCareSummaryText(
  patient: PatientProfile,
  medications: Medication[],
  logs: DoseLog[],
  events: MedicationEvent[]
): string {
  const today = getLocalDateString(0);
  const scheduled = getScheduledDosesForPatient(
    medications,
    logs,
    events,
    patient.id,
    today
  );
  const takenCount = scheduled.filter((s) => s.status === 'taken').length;

  return [
    `DOSEBRIDGE CARE SUMMARY (LOCAL DEMONSTRATION DATA)`,
    `Patient: ${patient.name} (${patient.profileTag})`,
    `Date: ${today}`,
    `Today's Progress: ${takenCount} / ${scheduled.length} doses confirmed`,
    ``,
    `APPROVED MEDICATIONS:`,
    ...medications
      .filter((m) => m.patientId === patient.id && m.approvalStatus === 'approved')
      .map(
        (m) =>
          `- ${m.name} ${m.strength} | Qty: ${m.quantity} | Slots: ${m.slots.join(', ')} | Tactile: ${m.tactileNote}`
      ),
    ``,
    `ADAPTIVE ACCESSIBILITY MEMORY:`,
    ...Object.values(patient.taskAccessibilityMap).map(
      (pref) =>
        `- ${pref.taskKey}: Preferred=${pref.preferredMethod} (Worked=${pref.successCount}, Failed=${pref.failureCount})`
    ),
  ].join('\n');
}

/**
 * Modular simulated external outreach adapters (Telephone, SMS, WhatsApp).
 * Explicitly records simulated: true and never claims a real external transmission occurred.
 */
export function createSimulatedOutreach(
  channel: ExternalNotifierAdapter['channel'] | 'elevenlabs_agent',
  patientId: string,
  recipient: string,
  previewMessage: string
): SimulatedOutreachLog {
  return {
    id: `outreach-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    patientId,
    channel,
    recipient,
    previewMessage,
    simulated: true,
    statusLabel: 'Simulated (External credentials not configured)',
    createdAt: new Date().toISOString(),
  };
}
