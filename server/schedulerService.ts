import { dispatchOutreach, type NotificationDeliveryResult } from './telephonyService.ts';
import type { ServerMedicationEvent, ServerPatientProfile } from './types.ts';

interface SchedulerStore {
  acceleratedDemoMode: boolean;
  patients: Map<string, ServerPatientProfile>;
  events: Map<string, ServerMedicationEvent>;
  notifications: NotificationDeliveryResult[];
  dedupeKeys: Set<string>;
  lastTickAt: string;
  running: boolean;
}

const store: SchedulerStore = {
  acceleratedDemoMode: true,
  patients: new Map(),
  events: new Map(),
  notifications: [],
  dedupeKeys: new Set(),
  lastTickAt: new Date().toISOString(),
  running: false,
};

function recordNotification(notif: NotificationDeliveryResult) {
  store.notifications = [notif, ...store.notifications].slice(0, 80);
}

export function syncSchedulerSnapshot(params: {
  acceleratedDemoMode: boolean;
  patients: ServerPatientProfile[];
  events: ServerMedicationEvent[];
}) {
  store.acceleratedDemoMode = params.acceleratedDemoMode;
  for (const p of params.patients) {
    store.patients.set(p.id, p);
  }
  for (const ev of params.events) {
    const existing = store.events.get(ev.id);
    // Preserve server-side confirmed/escalated progression if newer
    if (existing && existing.status === 'confirmed' && ev.status !== 'upcoming') {
      continue;
    }
    store.events.set(ev.id, ev);
  }
}

export function getSchedulerSnapshot(patientId?: string) {
  const events = Array.from(store.events.values()).filter(
    (e) => !patientId || e.patientId === patientId
  );
  const notifications = store.notifications.filter(
    (n) => !patientId || n.patientId === patientId
  );
  return {
    running: store.running,
    acceleratedDemoMode: store.acceleratedDemoMode,
    lastTickAt: store.lastTickAt,
    events,
    notifications,
  };
}

export async function triggerReminderForEvent(eventId: string): Promise<{
  event?: ServerMedicationEvent;
  notification?: NotificationDeliveryResult;
  duplicatePrevented: boolean;
}> {
  const ev = store.events.get(eventId);
  if (!ev) return { duplicatePrevented: false };
  if (ev.status === 'confirmed') return { event: ev, duplicatePrevented: true };

  const dedupeKey = `initial:${ev.id}:${ev.followUpAttempts}`;
  if (store.dedupeKeys.has(dedupeKey)) {
    return { event: ev, duplicatePrevented: true };
  }
  store.dedupeKeys.add(dedupeKey);

  const patient = store.patients.get(ev.patientId);
  const updated: ServerMedicationEvent = {
    ...ev,
    status: 'reminded',
    followUpAttempts: ev.followUpAttempts + 1,
    lastReminderAt: new Date().toISOString(),
  };
  store.events.set(ev.id, updated);

  const primaryContact =
    patient?.contacts.find((c) => c.isPrimary) ?? patient?.contacts[0];
  const msg = `DoseBridge Reminder for ${patient?.name ?? 'Patient'}: Time for ${ev.medicationName} (${ev.strength}) - ${ev.slot}.`;

  const notif = await dispatchOutreach({
    patientId: ev.patientId,
    channel: 'sms',
    toPhone: primaryContact?.phone ?? '',
    recipientLabel: patient?.name ?? 'Patient',
    message: msg,
  });
  recordNotification(notif);

  return { event: updated, notification: notif, duplicatePrevented: false };
}

export async function escalateEventToCaregiver(
  eventId: string,
  reason?: string
): Promise<{
  event?: ServerMedicationEvent;
  notifications: NotificationDeliveryResult[];
}> {
  const ev = store.events.get(eventId);
  if (!ev) return { notifications: [] };

  const patient = store.patients.get(ev.patientId);
  const updated: ServerMedicationEvent = {
    ...ev,
    status: 'escalated',
    followUpAttempts: Math.max(ev.followUpAttempts, ev.maxFollowUpAttempts),
    lastReminderAt: new Date().toISOString(),
  };
  store.events.set(ev.id, updated);

  const primary =
    patient?.contacts.find((c) => c.isPrimary) ?? patient?.contacts[0];

  const dedupeEsc = `escalated:${ev.id}`;
  const out: NotificationDeliveryResult[] = [];
  if (!store.dedupeKeys.has(dedupeEsc)) {
    store.dedupeKeys.add(dedupeEsc);
    const alertText =
      reason ||
      `DoseBridge Urgent Alert: ${patient?.name ?? 'Patient'} has not confirmed ${ev.medicationName} (${ev.strength}) for ${ev.slot} after ${updated.followUpAttempts} follow-ups.`;

    const callNotif = await dispatchOutreach({
      patientId: ev.patientId,
      channel: 'telephone',
      toPhone: primary?.phone ?? '',
      recipientLabel: primary?.name ?? 'Primary Caregiver',
      message: alertText,
    });
    const waNotif = await dispatchOutreach({
      patientId: ev.patientId,
      channel: 'whatsapp',
      toPhone: primary?.phone ?? '',
      recipientLabel: primary?.name ?? 'Primary Caregiver',
      message: alertText,
    });
    recordNotification(callNotif);
    recordNotification(waNotif);
    out.push(callNotif, waNotif);
  }

  return { event: updated, notifications: out };
}

export function confirmEventOnServer(eventId: string): {
  confirmed: boolean;
  duplicateBlocked: boolean;
  event?: ServerMedicationEvent;
} {
  const ev = store.events.get(eventId);
  if (!ev) {
    return { confirmed: false, duplicateBlocked: false };
  }
  if (ev.status === 'confirmed') {
    const blockedEv: ServerMedicationEvent = {
      ...ev,
      duplicateAttemptCount: ev.duplicateAttemptCount + 1,
    };
    store.events.set(ev.id, blockedEv);
    return { confirmed: false, duplicateBlocked: true, event: blockedEv };
  }

  const confirmedEv: ServerMedicationEvent = {
    ...ev,
    status: 'confirmed',
    confirmedAt: new Date().toISOString(),
  };
  store.events.set(ev.id, confirmedEv);
  return { confirmed: true, duplicateBlocked: false, event: confirmedEv };
}

async function runServerSchedulerTick() {
  store.lastTickAt = new Date().toISOString();
  const nowMs = Date.now();
  const nowDate = new Date();
  const hhmm = `${String(nowDate.getHours()).padStart(2, '0')}:${String(
    nowDate.getMinutes()
  ).padStart(2, '0')}`;

  for (const ev of store.events.values()) {
    const patient = store.patients.get(ev.patientId);
    const intervalSec = store.acceleratedDemoMode
      ? patient?.preferences.followUpIntervalSeconds ?? 8
      : 600;

    if (ev.status === 'upcoming' && !store.acceleratedDemoMode && ev.scheduledTime <= hhmm) {
      await triggerReminderForEvent(ev.id);
      continue;
    }

    if (ev.status === 'reminded' || ev.status === 'due') {
      const lastTs = ev.lastReminderAt ? new Date(ev.lastReminderAt).getTime() : 0;
      if (nowMs - lastTs < intervalSec * 1000) continue;

      const nextAttempt = ev.followUpAttempts + 1;
      if (nextAttempt >= ev.maxFollowUpAttempts) {
        await escalateEventToCaregiver(ev.id);
      } else {
        const dedupeFollowup = `followup:${ev.id}:${nextAttempt}`;
        if (!store.dedupeKeys.has(dedupeFollowup)) {
          store.dedupeKeys.add(dedupeFollowup);
          const updated: ServerMedicationEvent = {
            ...ev,
            status: 'reminded',
            followUpAttempts: nextAttempt,
            lastReminderAt: new Date(nowMs).toISOString(),
          };
          store.events.set(ev.id, updated);
        }
      }
    }
  }
}

let schedulerInterval: ReturnType<typeof setInterval> | null = null;

export function startBackgroundScheduler() {
  if (store.running) return;
  store.running = true;
  schedulerInterval = setInterval(() => {
    void runServerSchedulerTick();
  }, 4000);
}

export function stopBackgroundScheduler() {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
  }
  store.running = false;
}
