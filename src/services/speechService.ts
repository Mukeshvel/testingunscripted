import { MEAL_META, PILL_COLOR_META, PILL_SHAPE_META, SLOT_META } from '../data/demoData';
import type {
  ScheduledDoseItem,
  SpeechLanguage,
  SpeechProviderAdapter,
  SpeechSpeed,
} from '../types/dosebridge';

export interface VoiceCapabilityReport {
  speechSynthesisSupported: boolean;
  speechRecognitionSupported: boolean;
  tamilVoiceAvailable: boolean;
  englishVoiceAvailable: boolean;
  tamilVoiceName?: string;
  englishVoiceName?: string;
}

export function inspectVoiceCapabilities(): VoiceCapabilityReport {
  const synthSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const win = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : {};
  const recSupported = Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);

  if (!synthSupported) {
    return {
      speechSynthesisSupported: false,
      speechRecognitionSupported: recSupported,
      tamilVoiceAvailable: false,
      englishVoiceAvailable: false,
    };
  }

  const voices = window.speechSynthesis.getVoices();
  const taVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ta'));
  const enVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith('en') && v.localService) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en'));

  return {
    speechSynthesisSupported: true,
    speechRecognitionSupported: recSupported,
    tamilVoiceAvailable: Boolean(taVoice),
    englishVoiceAvailable: Boolean(enVoice),
    tamilVoiceName: taVoice?.name,
    englishVoiceName: enVoice?.name,
  };
}

export function playAccessibleChime(type: 'reminder' | 'confirm' | 'alert' = 'confirm'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };

    if (type === 'confirm') {
      playTone(523.25, now, 0.14);
      playTone(659.25, now + 0.12, 0.22);
    } else if (type === 'reminder') {
      playTone(587.33, now, 0.18);
      playTone(783.99, now + 0.2, 0.28);
    } else {
      playTone(440, now, 0.16);
      playTone(349.23, now + 0.18, 0.25);
    }
  } catch {
    // Web Audio API blocked or unavailable
  }
}

export const browserSpeechProvider: SpeechProviderAdapter = {
  id: 'browser_web_speech',
  displayName: 'Browser Native Web Speech',
  isAvailable(language: SpeechLanguage) {
    const cap = inspectVoiceCapabilities();
    if (!cap.speechSynthesisSupported) {
      return {
        supported: false,
        reason: 'Browser speech synthesis is unavailable on this device.',
      };
    }
    if (language === 'ta' && !cap.tamilVoiceAvailable) {
      return {
        supported: true,
        reason:
          'No native Tamil (ta-IN) voice installed on this browser; falling back to default device voice or ElevenLabs adapter.',
      };
    }
    return { supported: true };
  },
  speak(text: string, language: SpeechLanguage, speed: SpeechSpeed) {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve(false);
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        const rateMap: Record<SpeechSpeed, number> = {
          slow: 0.78,
          normal: 0.96,
          crisp: 1.12,
        };
        utterance.rate = rateMap[speed];
        utterance.lang = language === 'ta' ? 'ta-IN' : 'en-US';

        const voices = window.speechSynthesis.getVoices();
        const matched =
          language === 'ta'
            ? voices.find((v) => v.lang.toLowerCase().startsWith('ta'))
            : voices.find((v) => v.lang.toLowerCase().startsWith('en') && v.localService) ??
              voices.find((v) => v.lang.toLowerCase().startsWith('en'));

        if (matched) {
          utterance.voice = matched;
        }

        utterance.onend = () => resolve(true);
        utterance.onerror = () => resolve(false);
        window.speechSynthesis.speak(utterance);
      } catch {
        resolve(false);
      }
    });
  },
  stop() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  },
};

/**
 * Modular provider stub for future server-backed ElevenLabs Neural TTS integration.
 * Never fabricates external audio; falls back transparently to Browser Web Speech.
 */
export const elevenLabsStubProvider: SpeechProviderAdapter = {
  id: 'elevenlabs_stub',
  displayName: 'ElevenLabs Voice Adapter (Modular Stub)',
  isAvailable() {
    return {
      supported: false,
      reason:
        'ElevenLabs API credentials are not configured; using browser speech fallback with chime cues.',
    };
  },
  async speak(text, language, speed) {
    return browserSpeechProvider.speak(text, language, speed);
  },
  stop() {
    browserSpeechProvider.stop();
  },
};

export function stopSpeaking(): void {
  browserSpeechProvider.stop();
}

export function speakText(
  text: string,
  speed: SpeechSpeed = 'normal',
  onEnd?: () => void,
  language: SpeechLanguage = 'en',
  provider: 'browser_web_speech' | 'elevenlabs_stub' = 'browser_web_speech'
): { usedFallbackNotice?: string } {
  const adapter =
    provider === 'elevenlabs_stub' ? elevenLabsStubProvider : browserSpeechProvider;
  const check = adapter.isAvailable(language);
  adapter.speak(text, language, speed).finally(() => onEnd?.());
  return { usedFallbackNotice: check.reason };
}

export function triggerHapticCue(enabled: boolean, pattern: number | number[] = 35): void {
  if (!enabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore
    }
  }
}

export function composeDoseSpokenText(
  dose: ScheduledDoseItem,
  language: SpeechLanguage = 'en'
): string {
  const med = dose.medication;

  if (language === 'ta') {
    const periodTa = SLOT_META[dose.slot].spokenPeriodTa;
    const mealTa = MEAL_META[med.mealContext].spokenTa;
    if (med.spokenGuidanceTa?.trim()) {
      return `${periodTa}. ${med.spokenGuidanceTa} ${mealTa}`;
    }
    const colorTa = PILL_COLOR_META[med.color].taLabel;
    const shapeTa = PILL_SHAPE_META[med.shape].taLabel;
    return `${periodTa}. ${med.name} மருந்தில் ${med.quantity} ${colorTa} ${shapeTa} எடுக்கவும். ${mealTa}`;
  }

  const period = SLOT_META[dose.slot].spokenPeriodEn;
  const meal = MEAL_META[med.mealContext].spokenEn;
  if (med.spokenGuidanceEn?.trim()) {
    return `It is ${period} time. ${med.spokenGuidanceEn} ${meal}`;
  }
  const color = PILL_COLOR_META[med.color].label.toLowerCase();
  const shape = PILL_SHAPE_META[med.shape].label.toLowerCase();
  const qtyWord =
    med.quantity === 1 ? 'one' : med.quantity === 2 ? 'two' : String(med.quantity);

  return `It is ${period} time. Take ${qtyWord} ${color} ${shape} of ${med.name}, ${med.strength}. ${meal}`;
}
