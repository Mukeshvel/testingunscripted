import React, { useState } from 'react';
import {
  Check,
  Contrast,
  History,
  RotateCcw,
  Sliders,
  Trash2,
  Type,
  Volume2,
} from 'lucide-react';
import { SLOT_META } from '../data/demoData';
import type {
  AccessibilityPreferences,
  DoseBridgeState,
  PatientProfile,
  SpeechSpeed,
} from '../types/dosebridge';

interface SettingsHistoryScreenProps {
  state: DoseBridgeState;
  onUpdatePatient: (patient: PatientProfile) => void;
  onDeleteLog: (logId: string) => void;
  onResetDemoData: () => void;
  onLaunchOnboarding: () => void;
}

export const SettingsHistoryScreen: React.FC<SettingsHistoryScreenProps> = ({
  state,
  onUpdatePatient,
  onDeleteLog,
  onResetDemoData,
  onLaunchOnboarding,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'taken' | 'skipped'>('all');
  const [medFilter, setMedFilter] = useState<string>('all');
  const [confirmReset, setConfirmReset] = useState(false);

  const prefs = state.patient.preferences;

  const updatePref = <K extends keyof AccessibilityPreferences>(
    key: K,
    value: AccessibilityPreferences[K]
  ) => {
    onUpdatePatient({
      ...state.patient,
      preferences: {
        ...prefs,
        [key]: value,
      },
    });
  };

  const sortedLogs = [...state.logs]
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
    .filter((log) => {
      if (statusFilter !== 'all' && log.status !== statusFilter) return false;
      if (medFilter !== 'all' && log.medicationId !== medFilter) return false;
      return true;
    });

  const medOptions = Array.from(
    new Map(
      state.medications.map((m) => [m.id, `${m.name} (${m.strength})`])
    ).entries()
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)]">
          Medication History & Settings
        </h1>
        <p className="text-base text-[var(--ink-secondary)] mt-1">
          Review logged doses, adjust accessibility preferences, or reset local demonstration data.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Medication History Log */}
        <section className="lg:col-span-7 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <History className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold">Dose History Log</h2>
            </div>

            <div className="flex items-center gap-1.5 p-1 bg-[var(--surface-subtle)] border border-[var(--border-hairline)] rounded-xl self-start">
              {(['all', 'taken', 'skipped'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                    statusFilter === status
                      ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="history-med-filter"
              className="sr-only"
            >
              Filter history by medication
            </label>
            <select
              id="history-med-filter"
              value={medFilter}
              onChange={(e) => setMedFilter(e.target.value)}
              className="w-full sm:w-64 min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm font-medium"
            >
              <option value="all">All Medications</option>
              {medOptions.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {sortedLogs.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-center text-[var(--ink-muted)]">
              No dose logs match the selected filters.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {sortedLogs.map((log) => (
                <div
                  key={log.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--ink-primary)] flex flex-wrap items-center gap-2">
                      <span>
                        {log.medicationName} ({log.strength})
                      </span>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                          log.status === 'taken'
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {log.status === 'taken' ? 'Taken' : 'Skipped'}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--ink-muted)] tabular-nums mt-0.5">
                      {log.date} · {SLOT_META[log.slot].label} · Recorded{' '}
                      {new Date(log.recordedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · Logged by {log.recordedBy}
                    </div>
                    {log.note && (
                      <div className="text-xs text-[var(--ink-secondary)] mt-1">
                        Note: {log.note}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteLog(log.id)}
                    aria-label={`Delete log entry for ${log.medicationName} on ${log.date}`}
                    className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-red-50 text-[var(--ink-muted)] hover:text-red-700 flex items-center justify-center shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right: Settings & Data Controls */}
        <aside className="lg:col-span-5 space-y-5">
          <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Sliders className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold">
                Patient & Accessibility Settings
              </h2>
            </div>

            <div>
              <label
                htmlFor="settings-patient-name"
                className="block text-sm font-semibold text-[var(--ink-secondary)] mb-1.5"
              >
                Patient Name
              </label>
              <input
                id="settings-patient-name"
                type="text"
                value={state.patient.name}
                onChange={(e) =>
                  onUpdatePatient({
                    ...state.patient,
                    name: e.target.value,
                  })
                }
                className="w-full min-h-[48px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-base"
              />
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => updatePref('highContrast', !prefs.highContrast)}
                aria-pressed={prefs.highContrast}
                className={`w-full min-h-[54px] px-4 py-2.5 rounded-xl border flex items-center justify-between text-left ${
                  prefs.highContrast
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)]'
                }`}
              >
                <span className="font-semibold text-sm inline-flex items-center gap-2.5">
                  <Contrast className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  High Contrast Display
                </span>
                <span className="text-xs font-bold">
                  {prefs.highContrast ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => updatePref('largeText', !prefs.largeText)}
                aria-pressed={prefs.largeText}
                className={`w-full min-h-[54px] px-4 py-2.5 rounded-xl border flex items-center justify-between text-left ${
                  prefs.largeText
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)]'
                }`}
              >
                <span className="font-semibold text-sm inline-flex items-center gap-2.5">
                  <Type className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  Extra-Large Text
                </span>
                <span className="text-xs font-bold">
                  {prefs.largeText ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  updatePref('autoSpeakGuidance', !prefs.autoSpeakGuidance)
                }
                aria-pressed={prefs.autoSpeakGuidance}
                className={`w-full min-h-[54px] px-4 py-2.5 rounded-xl border flex items-center justify-between text-left ${
                  prefs.autoSpeakGuidance
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)]'
                }`}
              >
                <span className="font-semibold text-sm inline-flex items-center gap-2.5">
                  <Volume2 className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  Auto-Read Voice Guide
                </span>
                <span className="text-xs font-bold">
                  {prefs.autoSpeakGuidance ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>

            <div>
              <span className="block text-sm font-semibold text-[var(--ink-secondary)] mb-2">
                Voice Speed
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['slow', 'normal', 'crisp'] as SpeechSpeed[]).map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    onClick={() => updatePref('speechSpeed', speed)}
                    className={`min-h-[44px] rounded-xl text-xs font-bold capitalize border ${
                      prefs.speechSpeed === speed
                        ? 'bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]'
                        : 'bg-[var(--surface-canvas)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {speed}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onLaunchOnboarding}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] hover:bg-slate-200 font-semibold text-sm"
            >
              Open Full Onboarding Setup Wizard
            </button>
          </section>

          {/* Local Storage Data Management */}
          <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-3">
            <h2 className="font-display text-lg font-bold">Local Demonstration Data</h2>
            <p className="text-sm text-[var(--ink-muted)]">
              All medications, prescription previews, notes, and dose history are stored locally in your browser&apos;s localStorage.
            </p>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)] font-semibold text-sm inline-flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Reset to Default Demo Data</span>
              </button>
            ) : (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-3">
                <p className="text-sm font-semibold text-amber-950">
                  Restore sample medications and clear custom edits?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetDemoData();
                      setConfirmReset(false);
                    }}
                    className="flex-1 min-h-[44px] rounded-xl bg-amber-800 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Confirm Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[44px] px-4 rounded-xl bg-white border border-amber-300 text-sm font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};
