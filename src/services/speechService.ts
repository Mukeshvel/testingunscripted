import { MEAL_META, PILL_COLOR_META, PILL_SHAPE_META, SLOT_META } from '../data/demoData';
import type { ScheduledDoseItem, SpeechSpeed } from '../types/dosebridge';

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech cancel exceptions
  }
}

export function speakText(
  text: string,
  speed: SpeechSpeed = 'normal',
  onEnd?: () => void
): boolean {
  if (!isSpeechSynthesisSupported()) {
    onEnd?.();
    return false;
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
    utterance.pitch = 1;
    utterance.volume = 1;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.startsWith('en') && v.localService) ??
      voices.find((v) => v.lang.startsWith('en'));
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    if (onEnd) {
      utterance.onend = () => onEnd();
      utterance.onerror = () => onEnd();
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export function triggerHapticCue(enabled: boolean, pattern: number | number[] = 35): void {
  if (!enabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Vibration not allowed or unsupported
    }
  }
}

export function composeDoseSpokenText(dose: ScheduledDoseItem): string {
  const med = dose.medication;
  const period = SLOT_META[dose.slot].spokenPeriod;
  const color = PILL_COLOR_META[med.color].label.toLowerCase();
  const shape = PILL_SHAPE_META[med.shape].label.toLowerCase();
  const meal = MEAL_META[med.mealContext].spokenPhrase;
  const qtyWord = med.quantity === 1 ? 'one' : med.quantity === 2 ? 'two' : String(med.quantity);

  if (med.spokenGuidance.trim()) {
    return `It is ${period} time. ${med.spokenGuidance} ${meal}`;
  }

  return `It is ${period} time. Take ${qtyWord} ${color} ${shape} of ${med.name}, ${med.strength}. ${meal}`;
}
