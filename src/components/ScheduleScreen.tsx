import React, { useState } from 'react';
import {
  Check,
  Edit3,
  Plus,
  RotateCcw,
  SkipForward,
  Trash2,
  Volume2,
} from 'lucide-react';
import { MEAL_META, SLOT_META } from '../data/demoData';
import { composeDoseSpokenText, speakText, triggerHapticCue } from '../services/speechService';
import type {
  AccessibilityPreferences,
  Medication,
  ScheduledDoseItem,
  TimeSlot,
} from '../types/dosebridge';
import { PillGraphic, TimeSlotVisual } from './PillVisual';

interface ScheduleScreenProps {
  scheduledToday: ScheduledDoseItem[];
  medications: Medication[];
  preferences: AccessibilityPreferences;
  onMarkDose: (dose: ScheduledDoseItem, status: 'taken' | 'skipped') => void;
  onUndoDose: (dose: ScheduledDoseItem) => void;
  onAddNew: () => void;
  onEditMedication: (med: Medication) => void;
  onDeleteMedication: (medId: string) => void;
}

const SLOTS_ORDER: TimeSlot[] = ['morning', 'midday', 'evening', 'bedtime'];

export const ScheduleScreen: React.FC<ScheduleScreenProps> = ({
  scheduledToday,
  medications,
  preferences,
  onMarkDose,
  onUndoDose,
  onAddNew,
  onEditMedication,
  onDeleteMedication,
}) => {
  const [slotFilter, setSlotFilter] = useState<'all' | TimeSlot>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'taken'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const takenCount = scheduledToday.filter((d) => d.status === 'taken').length;
  const totalCount = scheduledToday.length;
  const pct = totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 0;

  const filteredDoses = scheduledToday.filter((item) => {
    if (slotFilter !== 'all' && item.slot !== slotFilter) return false;
    if (statusFilter === 'pending' && item.status !== 'pending') return false;
    if (statusFilter === 'taken' && item.status !== 'taken') return false;
    return true;
  });

  const visibleSlots = SLOTS_ORDER.filter((slot) =>
    filteredDoses.some((d) => d.slot === slot)
  );

  // SVG adherence ring math
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Top Summary & Action Header */}
      <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="7"
              />
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <span className="absolute font-display text-lg font-bold tabular-nums">
              {pct}%
            </span>
          </div>

          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)]">
              Daily Medication Plan
            </h1>
            <p className="text-base text-[var(--ink-secondary)] mt-1 tabular-nums">
              {takenCount} of {totalCount} doses completed today ·{' '}
              {medications.filter((m) => m.active).length} active medications
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onAddNew}
          className="min-h-[52px] px-5 py-3 rounded-2xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>Add Medication</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-[var(--surface-subtle)] border border-[var(--border-hairline)] rounded-2xl overflow-x-auto">
          {(['all', ...SLOTS_ORDER] as const).map((slot) => {
            const active = slotFilter === slot;
            return (
              <button
                key={slot}
                type="button"
                onClick={() => setSlotFilter(slot)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {slot === 'all' ? 'All Times' : SLOT_META[slot].label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-[var(--surface-subtle)] border border-[var(--border-hairline)] rounded-2xl self-start">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'pending', label: 'Due' },
              { id: 'taken', label: 'Taken' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                statusFilter === tab.id
                  ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Time Slots */}
      {visibleSlots.length === 0 ? (
        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-10 text-center space-y-3">
          <p className="font-display text-xl font-bold text-[var(--ink-primary)]">
            No doses match this filter
          </p>
          <p className="text-[var(--ink-muted)]">
            Switch filters or add a new medication to your plan.
          </p>
          <button
            type="button"
            onClick={() => {
              setSlotFilter('all');
              setStatusFilter('all');
            }}
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] font-semibold"
          >
            Show All Doses
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleSlots.map((slot) => {
            const items = filteredDoses.filter((d) => d.slot === slot);
            return (
              <section key={slot} className="space-y-3">
                <div className="flex items-center gap-3 px-1">
                  <TimeSlotVisual slot={slot} size="sm" />
                  <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
                    {SLOT_META[slot].label}
                  </h2>
                  <span className="font-mono-tabular text-sm text-[var(--ink-muted)]">
                    · {SLOT_META[slot].defaultTime}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {items.map((item) => {
                    const med = item.medication;
                    const isConfirmingDelete = confirmDeleteId === med.id;

                    return (
                      <article
                        key={item.key}
                        className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-2xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-4 min-w-0">
                            <div className="p-2.5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] shrink-0">
                              <PillGraphic
                                shape={med.shape}
                                color={med.color}
                                size="md"
                              />
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-display text-lg font-bold text-[var(--ink-primary)] truncate">
                                {med.name}
                              </h3>
                              <p className="text-sm font-medium text-[var(--ink-secondary)] tabular-nums">
                                {med.strength} · {med.quantity}{' '}
                                {med.quantity === 1 ? 'pill' : 'pills'} ·{' '}
                                {MEAL_META[med.mealContext].shortCue}
                              </p>
                              {med.purpose && (
                                <p className="text-sm text-[var(--ink-muted)] mt-1">
                                  {med.purpose}
                                </p>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              speakText(
                                composeDoseSpokenText(item),
                                preferences.speechSpeed
                              )
                            }
                            aria-label={`Read instructions for ${med.name}`}
                            className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)] flex items-center justify-center shrink-0"
                          >
                            <Volume2 className="w-5 h-5 text-[var(--accent-primary)]" />
                          </button>
                        </div>

                        {/* Status & Action Row */}
                        <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {item.status === 'pending' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerHapticCue(preferences.hapticCues, 35);
                                    onMarkDose(item, 'taken');
                                  }}
                                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                                >
                                  <Check className="w-4 h-4" aria-hidden="true" />
                                  <span>Mark Taken</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onMarkDose(item, 'skipped')}
                                  className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)] text-sm font-semibold text-[var(--ink-secondary)] inline-flex items-center gap-1.5"
                                >
                                  <SkipForward className="w-4 h-4" aria-hidden="true" />
                                  <span>Skip</span>
                                </button>
                              </>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span
                                  className={`text-sm font-bold inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl ${
                                    item.status === 'taken'
                                      ? 'bg-emerald-100 text-emerald-900'
                                      : 'bg-amber-100 text-amber-900'
                                  }`}
                                >
                                  <Check className="w-4 h-4" aria-hidden="true" />
                                  <span>
                                    {item.status === 'taken' ? 'Taken' : 'Skipped'}
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onUndoDose(item)}
                                  className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--surface-subtle)]"
                                >
                                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                                  <span>Undo</span>
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditMedication(med)}
                              aria-label={`Edit ${med.name}`}
                              className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] flex items-center justify-center"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteId(
                                  isConfirmingDelete ? null : med.id
                                )
                              }
                              aria-label={`Delete ${med.name}`}
                              className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-red-50 text-[var(--ink-muted)] hover:text-red-700 flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {isConfirmingDelete && (
                          <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-3">
                            <span className="text-sm font-semibold text-red-900">
                              Remove {med.name} from plan?
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteMedication(med.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-red-700 text-white text-sm font-bold"
                              >
                                Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-red-200 text-sm font-semibold"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
