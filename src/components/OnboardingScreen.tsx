import React, { useState } from 'react';
import {
  Check,
  Contrast,
  Eye,
  HeartHandshake,
  Smartphone,
  Type,
  Volume2,
} from 'lucide-react';
import type {
  AccessibilityPreferences,
  PatientProfile,
  SpeechSpeed,
} from '../types/dosebridge';
import { speakText } from '../services/speechService';
import { PillGraphic, TimeSlotVisual } from './PillVisual';

interface OnboardingScreenProps {
  patient: PatientProfile;
  onComplete: (updated: PatientProfile) => void;
  onCancel?: () => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  patient,
  onComplete,
  onCancel,
}) => {
  const [name, setName] = useState(patient.name);
  const [language, setLanguage] = useState(patient.preferredLanguage);
  const [prefs, setPrefs] = useState<AccessibilityPreferences>(patient.preferences);
  const [nameError, setNameError] = useState('');

  const updatePref = <K extends keyof AccessibilityPreferences>(
    key: K,
    value: AccessibilityPreferences[K]
  ) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
  };

  const handleSpeakTest = () => {
    const sample = `Hello ${name || 'there'}. Take one blue round tablet of Lisinopril in the morning with a full glass of water.`;
    speakText(sample, prefs.speechSpeed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Please enter the patient name to personalize guidance.');
      return;
    }
    setNameError('');
    onComplete({
      name: trimmed,
      preferredLanguage: language,
      onboardingCompleted: true,
      preferences: prefs,
    });
  };

  const speedOptions: { value: SpeechSpeed; label: string; desc: string }[] = [
    { value: 'slow', label: 'Slow & Steady', desc: '0.78x pace' },
    { value: 'normal', label: 'Natural', desc: '0.96x pace' },
    { value: 'crisp', label: 'Crisp', desc: '1.12x pace' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--accent-primary)]">
            Patient Onboarding & Accessibility Setup
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ink-primary)] text-balance mt-1">
            Tailor DoseBridge to how you see and listen
          </h1>
          <p className="text-base text-[var(--ink-secondary)] mt-2 max-w-2xl">
            Configure text size, high-contrast outlines, and spoken audio speed.
            Caregivers can adjust these preferences anytime.
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] self-start sm:self-auto"
          >
            Back to App
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Patient & Preference Controls */}
        <div className="lg:col-span-7 space-y-6">
          {/* Card 1: Patient Profile */}
          <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-3">
              <HeartHandshake className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold">1. Patient Details</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="onboarding-name"
                  className="block text-sm font-semibold text-[var(--ink-secondary)] mb-1.5"
                >
                  Patient Full Name
                </label>
                <input
                  id="onboarding-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError('');
                  }}
                  placeholder="e.g. Margaret Vance"
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] text-base focus:outline-2 focus:outline-[var(--accent-primary)]"
                />
                {nameError && (
                  <p className="text-sm font-medium text-red-700 mt-1.5" role="alert">
                    {nameError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="onboarding-lang"
                  className="block text-sm font-semibold text-[var(--ink-secondary)] mb-1.5"
                >
                  Spoken Language
                </label>
                <select
                  id="onboarding-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] text-base focus:outline-2 focus:outline-[var(--accent-primary)]"
                >
                  <option value="English (US)">English (US)</option>
                  <option value="English (UK)">English (UK)</option>
                  <option value="Spanish">Spanish</option>
                  <option value="French">French</option>
                </select>
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold text-[var(--ink-secondary)] mb-2">
                Primary Starting Experience
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => updatePref('preferredStartScreen', 'voice')}
                  className={`min-h-[60px] p-4 rounded-xl border text-left transition-colors ${
                    prefs.preferredStartScreen === 'voice'
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Voice-First Visual Guide</span>
                  </div>
                  <p className="text-sm text-[var(--ink-muted)] mt-1">
                    Large pill pictures & spoken steps
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => updatePref('preferredStartScreen', 'schedule')}
                  className={`min-h-[60px] p-4 rounded-xl border text-left transition-colors ${
                    prefs.preferredStartScreen === 'schedule'
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Full Daily Schedule</span>
                  </div>
                  <p className="text-sm text-[var(--ink-muted)] mt-1">
                    Time-of-day list for self or caregiver
                  </p>
                </button>
              </div>
            </div>
          </section>

          {/* Card 2: Vision & Touch Preferences */}
          <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <Eye className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold">2. Vision & Touch Support</h2>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => updatePref('highContrast', !prefs.highContrast)}
                aria-pressed={prefs.highContrast}
                className={`w-full min-h-[64px] px-4 py-3 rounded-xl border flex items-center justify-between gap-4 text-left transition-colors ${
                  prefs.highContrast
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Contrast className="w-5 h-5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                  <div>
                    <div className="font-semibold">High Contrast Mode</div>
                    <div className="text-sm text-[var(--ink-muted)]">
                      Maximum contrast dark ink, crisp outlines, bold focus rings
                    </div>
                  </div>
                </div>
                <span className="font-bold text-sm tabular-nums px-3 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-hairline)]">
                  {prefs.highContrast ? 'Enabled' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => updatePref('largeText', !prefs.largeText)}
                aria-pressed={prefs.largeText}
                className={`w-full min-h-[64px] px-4 py-3 rounded-xl border flex items-center justify-between gap-4 text-left transition-colors ${
                  prefs.largeText
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Type className="w-5 h-5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                  <div>
                    <div className="font-semibold">Extra-Large Typography</div>
                    <div className="text-sm text-[var(--ink-muted)]">
                      Enlarges labels, pill counts, and action buttons
                    </div>
                  </div>
                </div>
                <span className="font-bold text-sm tabular-nums px-3 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-hairline)]">
                  {prefs.largeText ? 'Enabled' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => updatePref('hapticCues', !prefs.hapticCues)}
                aria-pressed={prefs.hapticCues}
                className={`w-full min-h-[64px] px-4 py-3 rounded-xl border flex items-center justify-between gap-4 text-left transition-colors ${
                  prefs.hapticCues
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Smartphone className="w-5 h-5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                  <div>
                    <div className="font-semibold">Haptic Touch Confirmation</div>
                    <div className="text-sm text-[var(--ink-muted)]">
                      Gentle vibration when confirming a dose on mobile devices
                    </div>
                  </div>
                </div>
                <span className="font-bold text-sm tabular-nums px-3 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-hairline)]">
                  {prefs.hapticCues ? 'Enabled' : 'Off'}
                </span>
              </button>
            </div>
          </section>

          {/* Card 3: Audio Guidance */}
          <section className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <Volume2 className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold">3. Voice Reading Preferences</h2>
            </div>

            <button
              type="button"
              onClick={() =>
                updatePref('autoSpeakGuidance', !prefs.autoSpeakGuidance)
              }
              aria-pressed={prefs.autoSpeakGuidance}
              className={`w-full min-h-[60px] px-4 py-3 rounded-xl border flex items-center justify-between gap-4 text-left transition-colors ${
                prefs.autoSpeakGuidance
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              <div>
                <div className="font-semibold">Speak Next Dose Automatically</div>
                <div className="text-sm text-[var(--ink-muted)]">
                  Reads current medication aloud when opening Voice Guide
                </div>
              </div>
              <span className="font-bold text-sm px-3 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-hairline)]">
                {prefs.autoSpeakGuidance ? 'On' : 'Manual Only'}
              </span>
            </button>

            <div>
              <span className="block text-sm font-semibold text-[var(--ink-secondary)] mb-2">
                Reading Pace
              </span>
              <div className="grid grid-cols-3 gap-3">
                {speedOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updatePref('speechSpeed', opt.value)}
                    className={`min-h-[56px] p-3 rounded-xl border text-center transition-colors ${
                      prefs.speechSpeed === opt.value
                        ? 'bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]'
                        : 'bg-[var(--surface-canvas)] text-[var(--ink-primary)] border-[var(--border-hairline)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <div className="font-semibold text-sm">{opt.label}</div>
                    <div
                      className={`text-xs mt-0.5 tabular-nums ${
                        prefs.speechSpeed === opt.value
                          ? 'text-white/90'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSpeakTest}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-slate-200 transition-colors"
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              <span>Hear Sample Medication Instruction</span>
            </button>
          </section>
        </div>

        {/* Right column: Live Visual Preview */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
          <div
            className={`rounded-2xl p-6 border transition-colors ${
              prefs.highContrast
                ? 'bg-white text-black border-2 border-black'
                : 'bg-[var(--surface-card)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
            }`}
          >
            <div className="text-sm font-semibold text-[var(--ink-muted)] mb-4">
              Live Patient Card Preview
            </div>

            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
              <div className="flex items-center gap-3">
                <TimeSlotVisual slot="morning" size="lg" />
                <div>
                  <div
                    className={`font-display font-bold ${
                      prefs.largeText ? 'text-2xl' : 'text-xl'
                    }`}
                  >
                    Morning Dose
                  </div>
                  <div className="text-sm text-[var(--ink-muted)] tabular-nums">
                    08:00 · 1 tablet
                  </div>
                </div>
              </div>
            </div>

            <div className="py-6 flex flex-col items-center text-center gap-4">
              <div className="p-4 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)]">
                <PillGraphic shape="round" color="blue" size="xl" />
              </div>
              <div>
                <div
                  className={`font-display font-bold ${
                    prefs.largeText ? 'text-2xl' : 'text-xl'
                  }`}
                >
                  Lisinopril 10 mg
                </div>
                <p
                  className={`mt-1 text-[var(--ink-secondary)] ${
                    prefs.largeText ? 'text-lg' : 'text-base'
                  }`}
                >
                  One blue round tablet · Full glass of water
                </p>
              </div>
            </div>

            <div
              className={`w-full min-h-[56px] rounded-xl flex items-center justify-center gap-2 font-bold text-white ${
                prefs.highContrast ? 'bg-[#0047AB]' : 'bg-[var(--accent-primary)]'
              } ${prefs.largeText ? 'text-lg' : 'text-base'}`}
            >
              <Check className="w-5 h-5" aria-hidden="true" />
              <span>I Took This</span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[56px] px-6 py-3 rounded-2xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white font-display font-bold text-lg shadow-sm transition-colors flex items-center justify-center gap-2"
          >
            <Check className="w-5 h-5" aria-hidden="true" />
            <span>Save Preferences & Start</span>
          </button>
        </aside>
      </form>
    </div>
  );
};
