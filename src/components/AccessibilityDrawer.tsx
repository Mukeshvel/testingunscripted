import React from 'react';
import { Contrast, SlidersHorizontal, Type, Volume2, X } from 'lucide-react';
import type { AccessibilityPreferences, SpeechSpeed } from '../types/dosebridge';
import { speakText } from '../services/speechService';

interface AccessibilityDrawerProps {
  open: boolean;
  preferences: AccessibilityPreferences;
  onClose: () => void;
  onUpdatePreferences: (next: Partial<AccessibilityPreferences>) => void;
  onOpenOnboarding: () => void;
}

export const AccessibilityDrawer: React.FC<AccessibilityDrawerProps> = ({
  open,
  preferences,
  onClose,
  onUpdatePreferences,
  onOpenOnboarding,
}) => {
  if (!open) return null;

  const speedOptions: { value: SpeechSpeed; label: string }[] = [
    { value: 'slow', label: 'Slow' },
    { value: 'normal', label: 'Normal' },
    { value: 'crisp', label: 'Crisp' },
  ];

  const handleTestVoice = () => {
    speakText(
      'DoseBridge voice guidance is active. Tap any medication card to hear your instructions clearly.',
      preferences.speechSpeed
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-drawer-title"
    >
      <div className="w-full sm:max-w-lg bg-[var(--surface-card)] text-[var(--ink-primary)] rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] shadow-xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SlidersHorizontal className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 id="a11y-drawer-title" className="text-xl font-bold font-display">
              Display & Audio Controls
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close display and audio controls"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center border border-[var(--border-hairline)] hover:bg-[var(--surface-subtle)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() =>
              onUpdatePreferences({ highContrast: !preferences.highContrast })
            }
            aria-pressed={preferences.highContrast}
            className={`w-full min-h-[60px] px-4 py-3 rounded-xl border flex items-center justify-between gap-4 text-left transition-colors ${
              preferences.highContrast
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <div className="flex items-center gap-3">
              <Contrast className="w-5 h-5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <div>
                <div className="font-semibold">High Contrast Mode</div>
                <div className="text-sm text-[var(--ink-muted)]">
                  Stronger outlines and dark ink on white
                </div>
              </div>
            </div>
            <span className="text-sm font-bold tabular-nums">
              {preferences.highContrast ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdatePreferences({ largeText: !preferences.largeText })
            }
            aria-pressed={preferences.largeText}
            className={`w-full min-h-[60px] px-4 py-3 rounded-xl border flex items-center justify-between gap-4 text-left transition-colors ${
              preferences.largeText
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <div className="flex items-center gap-3">
              <Type className="w-5 h-5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <div>
                <div className="font-semibold">Extra-Large Text</div>
                <div className="text-sm text-[var(--ink-muted)]">
                  Increases reading size across all screens
                </div>
              </div>
            </div>
            <span className="text-sm font-bold tabular-nums">
              {preferences.largeText ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdatePreferences({
                autoSpeakGuidance: !preferences.autoSpeakGuidance,
              })
            }
            aria-pressed={preferences.autoSpeakGuidance}
            className={`w-full min-h-[60px] px-4 py-3 rounded-xl border flex items-center justify-between gap-4 text-left transition-colors ${
              preferences.autoSpeakGuidance
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <div className="flex items-center gap-3">
              <Volume2 className="w-5 h-5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <div>
                <div className="font-semibold">Auto-Read Next Dose</div>
                <div className="text-sm text-[var(--ink-muted)]">
                  Speak instructions aloud when opening Voice Guide
                </div>
              </div>
            </div>
            <span className="text-sm font-bold tabular-nums">
              {preferences.autoSpeakGuidance ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-sm font-semibold text-[var(--ink-secondary)]">
            Voice Reading Speed
          </div>
          <div className="grid grid-cols-3 gap-2">
            {speedOptions.map((opt) => {
              const selected = preferences.speechSpeed === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdatePreferences({ speechSpeed: opt.value })}
                  className={`min-h-[48px] rounded-xl font-semibold text-sm border transition-colors ${
                    selected
                      ? 'bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]'
                      : 'bg-[var(--surface-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)] hover:bg-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleTestVoice}
            className="flex-1 min-h-[48px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[var(--surface-subtle)]"
          >
            <Volume2 className="w-4 h-4" aria-hidden="true" />
            <span>Test Voice Audio</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenOnboarding();
            }}
            className="flex-1 min-h-[48px] px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-white font-semibold text-sm hover:bg-[var(--accent-primary-hover)]"
          >
            Full Setup Wizard
          </button>
        </div>
      </div>
    </div>
  );
};
