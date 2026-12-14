import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  MessageSquarePlus,
  Phone,
  Plus,
  Star,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { getLocalDateString, SLOT_META } from '../data/demoData';
import { buildCareSummaryText } from '../services/storageService';
import type {
  CaregiverContact,
  CaregiverNote,
  DoseBridgeState,
  ScheduledDoseItem,
} from '../types/dosebridge';
import { PillGraphic } from './PillVisual';

interface CaregiverScreenProps {
  state: DoseBridgeState;
  scheduledToday: ScheduledDoseItem[];
  onCaregiverMarkDose: (dose: ScheduledDoseItem, status: 'taken' | 'skipped') => void;
  onAddNote: (note: CaregiverNote) => void;
  onAddContact: (contact: CaregiverContact) => void;
  onSetPrimaryContact: (contactId: string) => void;
  onDeleteContact: (contactId: string) => void;
  onOpenAddMedication: () => void;
}

export const CaregiverScreen: React.FC<CaregiverScreenProps> = ({
  state,
  scheduledToday,
  onCaregiverMarkDose,
  onAddNote,
  onAddContact,
  onSetPrimaryContact,
  onDeleteContact,
  onOpenAddMedication,
}) => {
  const [noteAuthor, setNoteAuthor] = useState(
    state.contacts.find((c) => c.isPrimary)?.name ?? 'Caregiver'
  );
  const [noteMessage, setNoteMessage] = useState('');
  const [showContactForm, setShowContactForm] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactRelation, setContactRelation] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactError, setContactError] = useState('');

  const takenToday = scheduledToday.filter((d) => d.status === 'taken').length;
  const skippedToday = scheduledToday.filter((d) => d.status === 'skipped').length;
  const activeMeds = state.medications.filter((m) => m.active).length;

  // Compute recent adherence percentage across all logged doses
  const totalLogged = state.logs.length;
  const takenLogged = state.logs.filter((l) => l.status === 'taken').length;
  const recentAdherencePct =
    totalLogged > 0 ? Math.round((takenLogged / totalLogged) * 100) : 100;

  const handleDownloadSummary = () => {
    const content = buildCareSummaryText(state);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dosebridge-summary-${getLocalDateString(0)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteMessage.trim()) return;
    onAddNote({
      id: `note-${Date.now()}`,
      author: noteAuthor.trim() || 'Family Caregiver',
      message: noteMessage.trim(),
      createdAt: new Date().toISOString(),
    });
    setNoteMessage('');
  };

  const handleAddContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactPhone.trim()) {
      setContactError('Please enter both a contact name and phone number.');
      return;
    }
    setContactError('');
    onAddContact({
      id: `contact-${Date.now()}`,
      name: contactName.trim(),
      relationship: contactRelation.trim() || 'Family / Support',
      phone: contactPhone.trim(),
      isPrimary: state.contacts.length === 0,
    });
    setContactName('');
    setContactRelation('');
    setContactPhone('');
    setShowContactForm(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--accent-primary)]">
            Family & Caregiver Overview
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)] mt-0.5">
            Care Coordination for {state.patient.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadSummary}
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--surface-subtle)] font-semibold text-sm inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export Summary</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddMedication}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white font-semibold text-sm inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Medication</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-2xl p-5">
          <div className="text-sm text-[var(--ink-muted)] font-medium">
            Today&apos;s Progress
          </div>
          <div className="font-display text-3xl font-bold tabular-nums mt-1 text-[var(--ink-primary)]">
            {takenToday} / {scheduledToday.length}
          </div>
          <div className="text-xs text-[var(--ink-muted)] mt-1">
            Scheduled doses taken
          </div>
        </div>

        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-2xl p-5">
          <div className="text-sm text-[var(--ink-muted)] font-medium">
            Logged Adherence
          </div>
          <div className="font-display text-3xl font-bold tabular-nums mt-1 text-[var(--ink-primary)]">
            {recentAdherencePct}%
          </div>
          <div className="text-xs text-[var(--ink-muted)] mt-1 tabular-nums">
            Across {totalLogged} recent records
          </div>
        </div>

        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-2xl p-5">
          <div className="text-sm text-[var(--ink-muted)] font-medium">
            Active Prescriptions
          </div>
          <div className="font-display text-3xl font-bold tabular-nums mt-1 text-[var(--ink-primary)]">
            {activeMeds}
          </div>
          <div className="text-xs text-[var(--ink-muted)] mt-1">
            In daily plan
          </div>
        </div>

        <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-2xl p-5">
          <div className="text-sm text-[var(--ink-muted)] font-medium">
            Skipped Today
          </div>
          <div className="font-display text-3xl font-bold tabular-nums mt-1 text-[var(--ink-primary)]">
            {skippedToday}
          </div>
          <div className="text-xs text-[var(--ink-muted)] mt-1">
            {skippedToday > 0 ? 'Follow-up recommended' : 'No missed doses today'}
          </div>
        </div>
      </div>

      {skippedToday > 0 && (
        <div
          role="status"
          className="p-4 rounded-2xl border border-amber-300 bg-amber-50 flex items-center gap-3 text-amber-950"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-800" aria-hidden="true" />
          <span className="font-semibold text-sm sm:text-base">
            {skippedToday} {skippedToday === 1 ? 'dose was' : 'doses were'} marked skipped today. Review the timeline below or check in with {state.patient.name}.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Today's Patient Dose Timeline */}
        <section className="lg:col-span-7 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-xl font-bold">
            Today&apos;s Medication Check-Off
          </h2>

          <div className="divide-y divide-[var(--border-hairline)]">
            {scheduledToday.map((item) => (
              <div
                key={item.key}
                className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="p-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] shrink-0">
                    <PillGraphic
                      shape={item.medication.shape}
                      color={item.medication.color}
                      size="sm"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--ink-primary)] truncate">
                      {item.medication.name} · {item.medication.strength}
                    </div>
                    <div className="text-sm text-[var(--ink-muted)] tabular-nums">
                      {SLOT_META[item.slot].label} ({item.scheduledTime}) ·{' '}
                      {item.medication.quantity}{' '}
                      {item.medication.quantity === 1 ? 'pill' : 'pills'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onCaregiverMarkDose(item, 'taken')}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Log Taken</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onCaregiverMarkDose(item, 'skipped')}
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-xs font-semibold"
                      >
                        Log Skipped
                      </button>
                    </>
                  ) : (
                    <span
                      className={`text-xs font-bold px-3 py-1.5 rounded-xl ${
                        item.status === 'taken'
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {item.status === 'taken' ? 'Taken' : 'Skipped'} ·{' '}
                      {item.log?.recordedBy === 'caregiver'
                        ? 'by Caregiver'
                        : 'by Patient'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Contacts & Check-In Notes */}
        <aside className="lg:col-span-5 space-y-6">
          {/* Contacts Directory */}
          <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">
                Caregiver & Pharmacy Contacts
              </h2>
              <button
                type="button"
                onClick={() => setShowContactForm((prev) => !prev)}
                className="min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>{showContactForm ? 'Close' : 'Add'}</span>
              </button>
            </div>

            {showContactForm && (
              <form
                onSubmit={handleAddContactSubmit}
                className="p-4 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] space-y-3"
              >
                {contactError && (
                  <p className="text-xs font-semibold text-red-700" role="alert">
                    {contactError}
                  </p>
                )}
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Contact Name"
                  aria-label="Contact Name"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm"
                />
                <input
                  type="text"
                  value={contactRelation}
                  onChange={(e) => setContactRelation(e.target.value)}
                  placeholder="Role (e.g. Daughter, Pharmacist)"
                  aria-label="Relationship or Role"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm"
                />
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Phone Number"
                  aria-label="Phone Number"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm"
                />
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[var(--accent-primary)] text-white text-sm font-semibold"
                >
                  Save Contact
                </button>
              </form>
            )}

            <div className="space-y-3">
              {state.contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="p-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--ink-primary)] truncate flex items-center gap-1.5">
                      <span>{contact.name}</span>
                      {contact.isPrimary && (
                        <Star
                          className="w-4 h-4 text-amber-600 fill-amber-500 shrink-0"
                          aria-label="Primary caregiver"
                        />
                      )}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)]">
                      {contact.relationship} · {contact.phone}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}
                      aria-label={`Call ${contact.name}`}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-[var(--accent-primary)] text-white flex items-center justify-center hover:bg-[var(--accent-primary-hover)]"
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                    {!contact.isPrimary && (
                      <button
                        type="button"
                        onClick={() => onSetPrimaryContact(contact.id)}
                        aria-label={`Set ${contact.name} as primary caregiver`}
                        title="Set as primary"
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] flex items-center justify-center hover:bg-[var(--surface-subtle)]"
                      >
                        <Star className="w-4 h-4 text-[var(--ink-muted)]" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteContact(contact.id)}
                      aria-label={`Remove ${contact.name}`}
                      className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-red-50 text-[var(--ink-muted)] hover:text-red-700 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Caregiver Notes */}
          <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Care Check-In Notes</h2>
            <form onSubmit={handleNoteSubmit} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={noteAuthor}
                  onChange={(e) => setNoteAuthor(e.target.value)}
                  placeholder="Your name"
                  aria-label="Caregiver author name"
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm"
                />
                <input
                  type="text"
                  value={noteMessage}
                  onChange={(e) => setNoteMessage(e.target.value)}
                  placeholder="Add a care note or tray update…"
                  aria-label="Care note message"
                  className="sm:col-span-2 min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] hover:bg-slate-200 font-semibold text-sm inline-flex items-center justify-center gap-2"
              >
                <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                <span>Post Note</span>
              </button>
            </form>

            <div className="space-y-2.5">
              {state.notes.map((note) => (
                <div
                  key={note.id}
                  className="p-3.5 rounded-2xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] space-y-1"
                >
                  <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                    <span className="font-semibold text-[var(--ink-secondary)]">
                      {note.author}
                    </span>
                    <span className="tabular-nums">
                      {new Date(note.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--ink-primary)]">{note.message}</p>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};
