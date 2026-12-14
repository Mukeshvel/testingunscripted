import React, { useState } from 'react';
import { Check, UserPlus, X } from 'lucide-react';
import type {
  PatientAccessibilityMode,
  PatientProfile,
  SpeechLanguage,
  SpeechSpeed,
} from '../types/dosebridge';

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
  onCreatePatient: (profile: PatientProfile) => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  onClose,
  onCreatePatient,
}) => {
  const [name, setName] = useState('');
  const [age, setAge] = useState('68');
  const [language, setLanguage] = useState<SpeechLanguage>('en');
  const [mode, setMode] = useState<PatientAccessibilityMode>('visual_zero_text');
  const [speed, setSpeed] = useState<SpeechSpeed>('normal');
  const [caregiverName, setCaregiverName] = useState('');
  const [caregiverPhone, setCaregiverPhone] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter the patient name.');
      return;
    }

    const id = `patient-${Date.now()}`;
    const newProfile: PatientProfile = {
      id,
      name: name.trim(),
      age: Number(age) || 65,
      profileTag:
        mode === 'audio_first_blind'
          ? 'Blind · Audio-First'
          : mode === 'high_contrast_post_op'
          ? 'Low Vision · High Contrast'
          : language === 'ta'
          ? 'Tamil · Non-Reader'
          : 'Zero-Text Visual Guide',
      scenarioSummary:
        'Independently onboarded family profile without pharmacy registration.',
      language,
      mode,
      onboardingCompleted: true,
      preferences: {
        highContrast: mode !== 'visual_zero_text',
        largeText: true,
        autoSpeakGuidance: true,
        speechSpeed: speed,
        hapticCues: true,
        audioFirstMode: mode === 'audio_first_blind',
        speechProvider: 'browser_web_speech',
        followUpMaxAttempts: 2,
        followUpIntervalSeconds: 8,
      },
      contacts: caregiverName.trim()
        ? [
            {
              id: `c-${Date.now()}`,
              name: caregiverName.trim(),
              relationship: 'Family Caregiver',
              phone: caregiverPhone.trim() || '+1 (555) 000-0000',
              isPrimary: true,
            },
          ]
        : [],
      notes: [],
      taskAccessibilityMap: {},
      assistanceHistory: [],
    };

    onCreatePatient(newProfile);
    setName('');
    setCaregiverName('');
    setCaregiverPhone('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboard-modal-title"
    >
      <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl max-w-xl w-full p-6 space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 id="onboard-modal-title" className="font-display text-xl font-bold">
              Independent Patient Onboarding
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close onboarding form"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-hairline)] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[var(--ink-secondary)]">
          No pharmacy registration is required. Patients or authorized family members can set up an accessible medication profile immediately.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-sm font-semibold text-[var(--status-danger-ink)]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold mb-1">Patient Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kamala Devi"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">Age</label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                min={1}
                max={120}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold mb-1">Spoken Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as SpeechLanguage)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)]"
              >
                <option value="en">English</option>
                <option value="ta">Tamil (தமிழ்)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">Voice Pace</label>
              <select
                value={speed}
                onChange={(e) => setSpeed(e.target.value as SpeechSpeed)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)]"
              >
                <option value="slow">Slow & Clear</option>
                <option value="normal">Normal</option>
                <option value="crisp">Crisp</option>
              </select>
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold mb-1.5">
              Accessibility Profile Mode
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'visual_zero_text',
                    title: 'Zero-Text Visual',
                    sub: 'Photos & voice',
                  },
                  {
                    id: 'high_contrast_post_op',
                    title: 'Post-Op High Contrast',
                    sub: 'Low-vision clarity',
                  },
                  {
                    id: 'audio_first_blind',
                    title: 'Audio-First Blind',
                    sub: '4-quadrant screenless',
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    mode === opt.id
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)]'
                  }`}
                >
                  <div className="font-semibold text-sm">{opt.title}</div>
                  <div className="text-xs text-[var(--ink-muted)] mt-0.5">{opt.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-hairline)]">
            <div>
              <label className="block text-sm font-semibold mb-1">
                Primary Caregiver Name
              </label>
              <input
                type="text"
                value={caregiverName}
                onChange={(e) => setCaregiverName(e.target.value)}
                placeholder="Optional"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">
                Caregiver Phone
              </label>
              <input
                type="tel"
                value={caregiverPhone}
                onChange={(e) => setCaregiverPhone(e.target.value)}
                placeholder="Optional"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] font-semibold text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--accent-primary)] text-white font-semibold text-sm inline-flex items-center gap-2"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Create Profile</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
