import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileText,
  PhoneCall,
  Radio,
  Server,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import {
  ASSET_IMAGES,
  MEAL_META,
  PILL_COLOR_META,
  PILL_SHAPE_META,
  SLOT_META,
  TACTILE_SYMBOL_META,
} from '../data/demoData';
import type {
  ServerHealthStatus,
  ServerSchedulerSnapshot,
} from '../services/prescriptionService';
import { inspectVoiceCapabilities } from '../services/speechService';
import type {
  DoseBridgeState,
  ExtractedPrescriptionItem,
  PrescriptionDraft,
  TactileSymbol,
  TimeSlot,
} from '../types/dosebridge';
import { PillGraphic } from './PillVisual';

interface SupportWorkspaceProps {
  state: DoseBridgeState;
  serverHealth: ServerHealthStatus;
  schedulerSnapshot: ServerSchedulerSnapshot | null;
  onUpdateDraftItem: (
    draftId: string,
    itemId: string,
    updates: Partial<ExtractedPrescriptionItem>
  ) => void;
  onApproveAndPublishDraft: (draftId: string, reviewerNote: string) => void;
  onFlagDraftClarification: (draftId: string, reviewerNote: string) => void;
  onResolveSupportRequest: (requestId: string, resolutionNote: string) => void;
}

const PACKAGE_GALLERY = [
  { label: 'Lisinopril Box', url: ASSET_IMAGES.lisinopril },
  { label: 'Metformin Bottle', url: ASSET_IMAGES.metformin },
  { label: 'Atorvastatin Carton', url: ASSET_IMAGES.atorvastatin },
  { label: 'Eye Dropper Bottle', url: ASSET_IMAGES.eyedrops },
];

export const SupportWorkspace: React.FC<SupportWorkspaceProps> = ({
  state,
  serverHealth,
  schedulerSnapshot,
  onUpdateDraftItem,
  onApproveAndPublishDraft,
  onFlagDraftClarification,
  onResolveSupportRequest,
}) => {
  const [selectedDraftId, setSelectedDraftId] = useState<string>(
    state.prescriptionDrafts.find((d) => d.status === 'pending_review')?.id ??
      state.prescriptionDrafts[0]?.id ??
      ''
  );
  const [reviewerNote, setReviewerNote] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  const voiceCaps = inspectVoiceCapabilities();
  const pendingDrafts = state.prescriptionDrafts.filter(
    (d) => d.status === 'pending_review'
  );
  const activeDraft: PrescriptionDraft | undefined =
    state.prescriptionDrafts.find((d) => d.id === selectedDraftId) ??
    pendingDrafts[0] ??
    state.prescriptionDrafts[0];

  const openRequests = state.supportRequests.filter((r) => r.status === 'open');
  const resolvedRequests = state.supportRequests.filter((r) => r.status === 'resolved');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--accent-primary)]">
            Support & Clinical Verification Workspace (Simulated)
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)] mt-0.5">
            Verify Prescriptions & Resolve Escalations
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
          <span
            className={`px-3 py-1.5 rounded-xl border ${
              serverHealth.geminiConfigured
                ? 'bg-[var(--status-ok-bg)] border-[var(--status-ok-border)] text-[var(--status-ok-ink)]'
                : 'bg-[var(--status-warn-bg)] border-[var(--status-warn-border)] text-[var(--status-warn-ink)]'
            }`}
          >
            {serverHealth.geminiConfigured
              ? 'Server Gemini Vision: Configured'
              : 'Local Demo Mode (No GEMINI_API_KEY)'}
          </span>
          <span className="px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] tabular-nums">
            Pending Reviews: {pendingDrafts.length} · Open Tickets: {openRequests.length}
          </span>
        </div>
      </div>

      {/* Section 1: Prescription Draft Verification Queue */}
      <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileCheck2 className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold">
              Prescription Verification Queue
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {state.prescriptionDrafts.map((draft) => (
              <button
                key={draft.id}
                type="button"
                onClick={() => setSelectedDraftId(draft.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  activeDraft?.id === draft.id
                    ? 'bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]'
                    : 'bg-[var(--surface-canvas)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                }`}
              >
                {draft.patientName} · {draft.status.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {!activeDraft ? (
          <div className="p-8 rounded-2xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-center text-[var(--ink-muted)]">
            No prescription drafts submitted yet. Submit one from the Family & Caregiver workspace.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Original Prescription Document */}
            <div className="lg:col-span-5 space-y-3">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] overflow-hidden p-3">
                {activeDraft.imageUrl ? (
                  activeDraft.imageUrl.startsWith('data:application/pdf') ? (
                    <div className="h-52 flex flex-col items-center justify-center gap-2 text-center p-4 bg-[var(--surface-card)] rounded-xl border border-[var(--border-hairline)]">
                      <FileText className="w-10 h-10 text-[var(--accent-primary)]" aria-hidden="true" />
                      <div className="text-sm font-bold text-[var(--ink-primary)] truncate max-w-full">
                        {activeDraft.fileName || 'prescription.pdf'}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        PDF prescription uploaded for clinical support review
                      </div>
                    </div>
                  ) : (
                    <img
                      src={activeDraft.imageUrl}
                      alt={`Prescription submitted for ${activeDraft.patientName}`}
                      referrerPolicy="no-referrer"
                      className="w-full max-h-96 object-contain rounded-xl bg-white"
                    />
                  )
                ) : (
                  <div className="h-52 flex items-center justify-center text-sm text-[var(--ink-muted)]">
                    Manual submission (no image attached)
                  </div>
                )}
              </div>
              <div className="text-xs text-[var(--ink-muted)] space-y-1">
                <div>
                  Submitted by: <strong className="text-[var(--ink-primary)]">{activeDraft.submittedBy}</strong>
                </div>
                <div>
                  Extraction Source:{' '}
                  <span className="font-mono-tabular uppercase">{activeDraft.extractionSource}</span> · Status:{' '}
                  <span className="font-semibold">{activeDraft.status.replace('_', ' ')}</span>
                </div>
              </div>
            </div>

            {/* Right: Editable Extracted Fields & Publish Controls */}
            <div className="lg:col-span-7 space-y-4">
              {activeDraft.items.map((item) => {
                const hasWarnings =
                  item.uncertainFields.length > 0 || item.missingFields.length > 0;
                return (
                  <div
                    key={item.id}
                    className="p-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <PillGraphic shape={item.shape} color={item.color} size="md" />
                        <div>
                          <div className="font-display font-bold text-lg">
                            {item.medicineName || 'Unnamed Medicine'} {item.strength}
                          </div>
                          <div className="text-xs text-[var(--ink-muted)]">
                            {item.confidenceNote || 'Review every field carefully before approval.'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {hasWarnings && (
                      <div className="p-3 rounded-xl bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] text-xs text-[var(--status-warn-ink)] flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          {item.uncertainFields.length > 0 && (
                            <div>
                              <strong>Uncertain fields:</strong> {item.uncertainFields.join(', ')}
                            </div>
                          )}
                          {item.missingFields.length > 0 && (
                            <div>
                              <strong>Missing fields (never invented):</strong>{' '}
                              {item.missingFields.join(', ')}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Medicine Name
                        </label>
                        <input
                          type="text"
                          value={item.medicineName}
                          disabled={activeDraft.status === 'approved'}
                          onChange={(e) =>
                            onUpdateDraftItem(activeDraft.id, item.id, {
                              medicineName: e.target.value,
                            })
                          }
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Strength
                        </label>
                        <input
                          type="text"
                          value={item.strength}
                          disabled={activeDraft.status === 'approved'}
                          onChange={(e) =>
                            onUpdateDraftItem(activeDraft.id, item.id, {
                              strength: e.target.value,
                            })
                          }
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Quantity / Dose
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          disabled={activeDraft.status === 'approved'}
                          value={item.quantity ?? ''}
                          placeholder="Enter qty"
                          onChange={(e) =>
                            onUpdateDraftItem(activeDraft.id, item.id, {
                              quantity: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Duration</label>
                        <input
                          type="text"
                          value={item.duration}
                          disabled={activeDraft.status === 'approved'}
                          placeholder="e.g. 30 days"
                          onChange={(e) =>
                            onUpdateDraftItem(activeDraft.id, item.id, {
                              duration: e.target.value,
                            })
                          }
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Route</label>
                        <input
                          type="text"
                          value={item.route}
                          disabled={activeDraft.status === 'approved'}
                          placeholder="e.g. Oral tablet"
                          onChange={(e) =>
                            onUpdateDraftItem(activeDraft.id, item.id, {
                              route: e.target.value,
                            })
                          }
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Tactile Symbol
                        </label>
                        <select
                          value={item.tactileSymbol}
                          disabled={activeDraft.status === 'approved'}
                          onChange={(e) =>
                            onUpdateDraftItem(activeDraft.id, item.id, {
                              tactileSymbol: e.target.value as TactileSymbol,
                            })
                          }
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm"
                        >
                          {Object.entries(TACTILE_SYMBOL_META).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Timing slots + Package reference picker */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <span className="block text-xs font-semibold mb-1.5">
                          Schedule Slots
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {(['morning', 'midday', 'evening', 'bedtime'] as TimeSlot[]).map(
                            (slot) => {
                              const active = item.timing.includes(slot);
                              return (
                                <button
                                  key={slot}
                                  type="button"
                                  disabled={activeDraft.status === 'approved'}
                                  onClick={() => {
                                    const next = active
                                      ? item.timing.filter((t) => t !== slot)
                                      : [...item.timing, slot];
                                    onUpdateDraftItem(activeDraft.id, item.id, {
                                      timing: next,
                                    });
                                  }}
                                  className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold border ${
                                    active
                                      ? 'bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]'
                                      : 'bg-[var(--surface-card)] border-[var(--border-hairline)]'
                                  }`}
                                >
                                  {SLOT_META[slot].label}
                                </button>
                              );
                            }
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold mb-1.5">
                          Assign Package Reference Photo
                        </label>
                        <select
                          value={item.packageImageUrl ?? ''}
                          disabled={activeDraft.status === 'approved'}
                          onChange={(e) =>
                            onUpdateDraftItem(activeDraft.id, item.id, {
                              packageImageUrl: e.target.value || undefined,
                            })
                          }
                          className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-xs"
                        >
                          <option value="">Use Pill SVG Graphic</option>
                          {PACKAGE_GALLERY.map((pkg) => (
                            <option key={pkg.url} value={pkg.url}>
                              {pkg.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Special Instructions ({MEAL_META[item.mealContext].label} ·{' '}
                        {PILL_COLOR_META[item.color].label} {PILL_SHAPE_META[item.shape].label})
                      </label>
                      <input
                        type="text"
                        value={item.specialInstructions}
                        disabled={activeDraft.status === 'approved'}
                        onChange={(e) =>
                          onUpdateDraftItem(activeDraft.id, item.id, {
                            specialInstructions: e.target.value,
                          })
                        }
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm"
                      />
                    </div>
                  </div>
                );
              })}

              {activeDraft.status !== 'approved' ? (() => {
                const draftValidationIssues = activeDraft.items.flatMap((it, idx) => {
                  const issues: string[] = [];
                  if (!it.medicineName.trim()) issues.push(`Item #${idx + 1}: Medicine Name`);
                  if (!it.strength.trim()) issues.push(`Item #${idx + 1}: Strength`);
                  if (it.quantity === null || it.quantity < 1) issues.push(`Item #${idx + 1}: Quantity`);
                  if (it.timing.length === 0) issues.push(`Item #${idx + 1}: Schedule Slot`);
                  return issues;
                });
                const canPublish = activeDraft.items.length > 0 && draftValidationIssues.length === 0;

                return (
                  <div className="p-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] space-y-3">
                    {draftValidationIssues.length > 0 && (
                      <div
                        role="alert"
                        className="p-3 rounded-xl bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-xs text-[var(--status-danger-ink)] flex items-start gap-2"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <strong>Required clinical fields incomplete before publishing:</strong>{' '}
                          {draftValidationIssues.join(' · ')}
                        </div>
                      </div>
                    )}
                    <input
                      type="text"
                      value={reviewerNote}
                      onChange={(e) => setReviewerNote(e.target.value)}
                      placeholder="Reviewer verification note (e.g. Confirmed dosage and morning timing against Rx image)"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm"
                    />
                    <div className="flex flex-col sm:flex-row gap-3">
                      <button
                        type="button"
                        disabled={!canPublish}
                        onClick={() => {
                          if (!canPublish) return;
                          onApproveAndPublishDraft(
                            activeDraft.id,
                            reviewerNote || 'Verified via Support Workspace (Simulated)'
                          );
                          setReviewerNote('');
                        }}
                        className="flex-1 min-h-[48px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
                      >
                        <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                        <span>Approve &amp; Publish to Patient Plan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onFlagDraftClarification(
                            activeDraft.id,
                            reviewerNote || 'Clarification requested from caregiver.'
                          )
                        }
                        className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)] font-semibold text-sm"
                      >
                        Flag Unclear
                      </button>
                    </div>
                  </div>
                );
              })() : (
                <div className="p-4 rounded-2xl bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] text-[var(--status-ok-ink)] text-sm font-semibold flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>
                    Published to {activeDraft.patientName}&apos;s approved patient plan.
                    {activeDraft.reviewerNote ? ` Note: ${activeDraft.reviewerNote}` : ''}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Open Escalations & System Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <ClipboardCheck className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold">
              Assistance & Escalation Queue ({openRequests.length} Open)
            </h2>
          </div>

          {openRequests.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--ink-muted)]">
              All patient assistance requests have been resolved.
            </div>
          ) : (
            <div className="space-y-3">
              {openRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-2xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--status-warn-ink)] font-semibold">
                    <span>
                      {req.patientName} · {req.type.replace(/_/g, ' ')}
                    </span>
                    <span className="tabular-nums">
                      {new Date(req.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">
                    {req.summary}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={resolutionNotes[req.id] ?? ''}
                      onChange={(e) =>
                        setResolutionNotes((prev) => ({
                          ...prev,
                          [req.id]: e.target.value,
                        }))
                      }
                      placeholder="Resolution action taken…"
                      className="flex-1 min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm text-[var(--ink-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onResolveSupportRequest(
                          req.id,
                          resolutionNotes[req.id] || 'Resolved by Support Workspace'
                        )
                      }
                      className="min-h-[42px] px-4 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-semibold"
                    >
                      Mark Resolved
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {resolvedRequests.length > 0 && (
            <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
              <div className="text-xs font-semibold text-[var(--ink-muted)]">
                Recently Resolved ({resolvedRequests.length})
              </div>
              {resolvedRequests.slice(0, 4).map((req) => (
                <div
                  key={req.id}
                  className="text-xs text-[var(--ink-secondary)] flex items-center justify-between gap-2 py-1"
                >
                  <span className="truncate">
                    {req.patientName}: {req.resolutionNote || req.summary}
                  </span>
                  <span className="text-emerald-700 font-semibold shrink-0">Resolved</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* System Diagnostics, Integration Matrix & Notification Delivery History */}
        <aside className="lg:col-span-5 space-y-5">
          <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <Server className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold">
                Backend Integration Readiness
              </h2>
            </div>

            <div className="text-xs space-y-2">
              {[
                {
                  label: 'Gemini AI (Rx / OCR / Agent)',
                  ready: Boolean(serverHealth.integrations?.gemini.configured),
                  value: serverHealth.integrations?.gemini.configured
                    ? 'Configured'
                    : 'Deterministic Demo Fallback',
                },
                {
                  label: 'ElevenLabs Neural Voice (TTS/STT)',
                  ready: Boolean(serverHealth.integrations?.elevenLabs.configured),
                  value: serverHealth.integrations?.elevenLabs.configured
                    ? `Active (${serverHealth.integrations.elevenLabs.cachedAudioEntries} cached)`
                    : 'Unavailable (Browser Speech Fallback)',
                },
                {
                  label: 'Adaption Policy Endpoint',
                  ready: Boolean(serverHealth.integrations?.adaption.endpointConfigured),
                  value: serverHealth.integrations?.adaption.endpointConfigured
                    ? 'Connected'
                    : `Local Policy + ${serverHealth.integrations?.adaption.datasetSize ?? 15} Dataset Rows`,
                },
                {
                  label: 'Supabase DB & OTP Consent Auth',
                  ready: Boolean(serverHealth.integrations?.supabase.configured),
                  value: serverHealth.integrations?.supabase.configured
                    ? 'Connected'
                    : 'LocalStorage Demo Mode',
                },
                {
                  label: 'Twilio Voice / SMS / WhatsApp',
                  ready: Boolean(serverHealth.integrations?.telephony.twilioConfigured),
                  value: serverHealth.integrations?.telephony.twilioConfigured
                    ? 'Configured (Real Dispatch)'
                    : 'Simulated Demo Outreach Only',
                },
                {
                  label: 'Node.js Proactive Scheduler',
                  ready: Boolean(serverHealth.integrations?.scheduler.running),
                  value: serverHealth.integrations?.scheduler.running
                    ? `Running (${serverHealth.integrations.scheduler.trackedEvents} events)`
                    : 'Stopped',
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-2 py-1.5 border-b border-[var(--border-hairline)] last:border-b-0"
                >
                  <span className="text-[var(--ink-muted)]">{row.label}</span>
                  <span
                    className={`font-semibold text-right ${
                      row.ready ? 'text-emerald-700' : 'text-amber-800'
                    }`}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <Volume2 className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold">
                Browser Speech & Mic Check
              </h2>
            </div>

            <div className="text-xs space-y-2">
              <div className="flex justify-between py-1 border-b border-[var(--border-hairline)]">
                <span className="text-[var(--ink-muted)]">Web Speech Synthesis</span>
                <span className="font-semibold">
                  {voiceCaps.speechSynthesisSupported ? 'Supported' : 'Unavailable'}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border-hairline)]">
                <span className="text-[var(--ink-muted)]">Mic Audio Recorder (ElevenLabs STT)</span>
                <span className="font-semibold">
                  {voiceCaps.mediaRecorderSupported ? 'Supported' : 'Unavailable'}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border-hairline)]">
                <span className="text-[var(--ink-muted)]">Browser SpeechRecognition</span>
                <span className="font-semibold">
                  {voiceCaps.speechRecognitionSupported ? 'Supported' : 'Fallback to Tap'}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[var(--ink-muted)]">Native Tamil (ta-IN) Voice</span>
                <span className="font-semibold">
                  {voiceCaps.tamilVoiceAvailable
                    ? voiceCaps.tamilVoiceName
                    : 'Not installed (ElevenLabs / default fallback)'}
                </span>
              </div>
            </div>
          </section>

          <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <Radio className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold">
                Notification Delivery Log
              </h2>
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              Distinguishes real Twilio Voice/SMS/WhatsApp dispatches from explicit simulated demo events when provider credentials are unconfigured.
            </p>

            {(schedulerSnapshot?.notifications.length ?? 0) === 0 &&
            state.outreachLogs.length === 0 ? (
              <div className="p-4 rounded-2xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-xs text-[var(--ink-muted)]">
                No notification events logged yet. Trigger a due reminder or escalation to inspect delivery payloads.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto">
                {schedulerSnapshot?.notifications.slice(0, 6).map((n) => (
                  <div
                    key={n.id}
                    className="p-3 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-semibold gap-2">
                      <span className="inline-flex items-center gap-1.5 uppercase">
                        <PhoneCall className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                        {n.channel} → {n.recipient}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md font-bold uppercase ${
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
                    <p className="text-[var(--ink-secondary)]">{n.message}</p>
                    {n.error && <p className="text-red-700">{n.error}</p>}
                  </div>
                ))}
                {state.outreachLogs.slice(0, 4).map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span className="inline-flex items-center gap-1.5 uppercase">
                        <PhoneCall className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                        {log.channel} → {log.recipient}
                      </span>
                      <span className="text-amber-800">{log.statusLabel}</span>
                    </div>
                    <p className="text-[var(--ink-secondary)]">{log.previewMessage}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};
