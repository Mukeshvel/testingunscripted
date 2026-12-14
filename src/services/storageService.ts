import { createDemoState, getLocalDateString, SLOT_META } from '../data/demoData';
import type {
  DoseBridgeState,
  DoseLog,
  Medication,
  ScheduledDoseItem,
  TimeSlot,
} from '../types/dosebridge';

const STORAGE_KEY = 'dosebridge.app.state.v1';

export function loadState(): DoseBridgeState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createDemoState();
      saveState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<DoseBridgeState>;
    const fallback = createDemoState();

    return {
      version: parsed.version ?? fallback.version,
      patient: {
        ...fallback.patient,
        ...(parsed.patient ?? {}),
        preferences: {
          ...fallback.patient.preferences,
          ...(parsed.patient?.preferences ?? {}),
        },
      },
      medications: Array.isArray(parsed.medications)
        ? parsed.medications
        : fallback.medications,
      logs: Array.isArray(parsed.logs) ? parsed.logs : fallback.logs,
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : fallback.contacts,
      notes: Array.isArray(parsed.notes) ? parsed.notes : fallback.notes,
    };
  } catch {
    const initial = createDemoState();
    return initial;
  }
}

export function saveState(state: DoseBridgeState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Handle storage quota gracefully if large prescription images are uploaded
    try {
      const trimmedState: DoseBridgeState = {
        ...state,
        medications: state.medications.map((m) => ({
          ...m,
          prescriptionImage: undefined,
        })),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmedState));
    } catch {
      // Ignore unrecoverable storage errors
    }
  }
}

export function resetToDemoState(): DoseBridgeState {
  const demo = createDemoState();
  saveState(demo);
  return demo;
}

export function getScheduledDosesForDate(
  medications: Medication[],
  logs: DoseLog[],
  dateStr = getLocalDateString(0)
): ScheduledDoseItem[] {
  const items: ScheduledDoseItem[] = [];

  for (const med of medications) {
    if (!med.active) continue;
    for (const slot of med.slots) {
      const matchedLog = logs.find(
        (l) => l.date === dateStr && l.medicationId === med.id && l.slot === slot
      );

      items.push({
        key: `${dateStr}:${med.id}:${slot}`,
        medication: med,
        slot,
        scheduledTime: SLOT_META[slot].defaultTime,
        status: matchedLog ? matchedLog.status : 'pending',
        log: matchedLog,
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

  const atOrAfterCurrent = pending.find(
    (item) => SLOT_META[item.slot].order >= currentOrder
  );
  return atOrAfterCurrent ?? pending[0];
}

export function buildCareSummaryText(state: DoseBridgeState): string {
  const today = getLocalDateString(0);
  const scheduled = getScheduledDosesForDate(state.medications, state.logs, today);
  const takenCount = scheduled.filter((s) => s.status === 'taken').length;

  const lines: string[] = [
    `DOSEBRIDGE CAREGIVER SUMMARY`,
    `Patient: ${state.patient.name}`,
    `Date: ${today}`,
    `Today's Progress: ${takenCount} of ${scheduled.length} scheduled doses taken`,
    ``,
    `ACTIVE MEDICATIONS (${state.medications.filter((m) => m.active).length}):`,
    ...state.medications
      .filter((m) => m.active)
      .map(
        (m) =>
          `- ${m.name} (${m.strength}) | Qty: ${m.quantity} ${m.color} ${m.shape} | Slots: ${m.slots.join(', ')}`
      ),
    ``,
    `TODAY'S SCHEDULE:`,
    ...scheduled.map(
      (s) =>
        `- [${s.status.toUpperCase()}] ${SLOT_META[s.slot].label} (${s.scheduledTime}): ${s.medication.name} ${s.medication.strength}`
    ),
  ];

  return lines.join('\n');
}
