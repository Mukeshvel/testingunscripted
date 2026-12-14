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
  mediaRecorderSupported: boolean;
  tamilVoiceAvailable: boolean;
  englishVoiceAvailable: boolean;
  tamilVoiceName?: string;
  englishVoiceName?: string;
}

export function inspectVoiceCapabilities(): VoiceCapabilityReport {
  const synthSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const win = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : {};
  const recSupported = Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
  const mediaRecSupported =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator?.mediaDevices?.getUserMedia);

  if (!synthSupported) {
    return {
      speechSynthesisSupported: false,
      speechRecognitionSupported: recSupported,
      mediaRecorderSupported: mediaRecSupported,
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
    mediaRecorderSupported: mediaRecSupported,
    tamilVoiceAvailable: Boolean(taVoice),
    englishVoiceAvailable: Boolean(enVoice),
    tamilVoiceName: taVoice?.name,
    englishVoiceName: enVoice?.name,
  };
}

let activeAudioEl: HTMLAudioElement | null = null;
let activeAudioObjectUrl: string | null = null;
let activeSpeakRequestId = 0;

function cleanupActiveAudio(): void {
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.src = '';
    } catch {
      // Ignore
    }
    activeAudioEl = null;
  }
  if (activeAudioObjectUrl) {
    try {
      URL.revokeObjectURL(activeAudioObjectUrl);
    } catch {
      // Ignore
    }
    activeAudioObjectUrl = null;
  }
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
          'No native Tamil (ta-IN) voice installed on this browser; using default device voice or ElevenLabs when configured.',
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

export const elevenLabsStubProvider: SpeechProviderAdapter = {
  id: 'elevenlabs_stub',
  displayName: 'ElevenLabs Neural Voice (Server API + Cache)',
  isAvailable() {
    return {
      supported: true,
      reason: 'Uses server-side /api/voice/tts when configured, falling back to browser Web Speech otherwise.',
    };
  },
  async speak(text, language, speed) {
    const res = await speakWithServerOrFallback({ text, language, speed });
    return res.played;
  },
  stop() {
    stopSpeaking();
  },
};

export function stopSpeaking(): void {
  activeSpeakRequestId += 1;
  cleanupActiveAudio();
  browserSpeechProvider.stop();
}

export interface SpeakResult {
  played: boolean;
  providerUsed: 'elevenlabs' | 'browser_web_speech' | 'none';
  cacheHit: boolean;
  autoplayBlocked: boolean;
}

export async function speakWithServerOrFallback(params: {
  text: string;
  language: SpeechLanguage;
  speed: SpeechSpeed;
  cacheKey?: string;
  onAutoplayBlocked?: () => void;
}): Promise<SpeakResult> {
  const reqId = ++activeSpeakRequestId;
  cleanupActiveAudio();
  browserSpeechProvider.stop();

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 11000);
    const res = await fetch('/api/voice/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        text: params.text,
        language: params.language,
        speed: params.speed,
        cacheKey: params.cacheKey,
      }),
    }).finally(() => window.clearTimeout(timer));

    if (reqId !== activeSpeakRequestId) {
      return { played: false, providerUsed: 'none', cacheHit: false, autoplayBlocked: false };
    }

    if (res.ok) {
      const cacheHit = res.headers.get('X-Audio-Cache') === 'HIT';
      const blob = await res.blob();
      if (reqId !== activeSpeakRequestId) {
        return { played: false, providerUsed: 'none', cacheHit, autoplayBlocked: false };
      }
      const objectUrl = URL.createObjectURL(blob);
      activeAudioObjectUrl = objectUrl;
      const audio = new Audio(objectUrl);
      activeAudioEl = audio;

      return await new Promise<SpeakResult>((resolve) => {
        audio.onended = () => {
          cleanupActiveAudio();
          resolve({ played: true, providerUsed: 'elevenlabs', cacheHit, autoplayBlocked: false });
        };
        audio.onerror = () => {
          cleanupActiveAudio();
          browserSpeechProvider.speak(params.text, params.language, params.speed).then((ok) =>
            resolve({
              played: ok,
              providerUsed: ok ? 'browser_web_speech' : 'none',
              cacheHit: false,
              autoplayBlocked: false,
            })
          );
        };
        audio.play().catch(() => {
          cleanupActiveAudio();
          params.onAutoplayBlocked?.();
          resolve({
            played: false,
            providerUsed: 'elevenlabs',
            cacheHit,
            autoplayBlocked: true,
          });
        });
      });
    }
  } catch {
    // Network or server offline -> fall back cleanly to browser Web Speech
  }

  if (reqId !== activeSpeakRequestId) {
    return { played: false, providerUsed: 'none', cacheHit: false, autoplayBlocked: false };
  }

  const ok = await browserSpeechProvider.speak(params.text, params.language, params.speed);
  return {
    played: ok,
    providerUsed: ok ? 'browser_web_speech' : 'none',
    cacheHit: false,
    autoplayBlocked: false,
  };
}

export function speakText(
  text: string,
  speed: SpeechSpeed = 'normal',
  onEnd?: () => void,
  language: SpeechLanguage = 'en',
  _provider: 'browser_web_speech' | 'elevenlabs_stub' = 'elevenlabs_stub',
  options?: {
    cacheKey?: string;
    onAutoplayBlocked?: () => void;
    onResolved?: (res: SpeakResult) => void;
  }
): { usedFallbackNotice?: string } {
  const check = browserSpeechProvider.isAvailable(language);
  speakWithServerOrFallback({
    text,
    language,
    speed,
    cacheKey: options?.cacheKey,
    onAutoplayBlocked: options?.onAutoplayBlocked,
  })
    .then((res) => {
      options?.onResolved?.(res);
    })
    .finally(() => onEnd?.());
  return { usedFallbackNotice: check.reason };
}

export interface SttAttemptResult {
  transcript: string;
  provider: 'elevenlabs' | 'browser_speech_recognition' | 'none';
  error?: string;
}

/**
 * Records a short voice clip via MediaRecorder and sends to /api/voice/stt (ElevenLabs Scribe).
 * Returns null transcript with `ELEVENLABS_UNCONFIGURED` if ElevenLabs key is absent so UI can
 * cleanly use Browser SpeechRecognition fallback.
 */
export async function recordAndTranscribeWithServer(
  language: SpeechLanguage,
  maxDurationMs = 4800
): Promise<SttAttemptResult> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices?.getUserMedia ||
    typeof MediaRecorder === 'undefined'
  ) {
    return {
      transcript: '',
      provider: 'none',
      error: 'Microphone recording is not supported in this browser.',
    };
  }

  let stream: MediaStream | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm')
      ? 'audio/webm'
      : '';

    const recorder = preferredMime
      ? new MediaRecorder(stream, { mimeType: preferredMime })
      : new MediaRecorder(stream);

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const recordedBlob = await new Promise<Blob>((resolve, reject) => {
      recorder.onerror = () => reject(new Error('Audio recording failed.'));
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
      };
      recorder.start();
      window.setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, maxDurationMs);
    });

    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.readAsDataURL(recordedBlob);
    });

    if (!dataUrl) {
      return { transcript: '', provider: 'none', error: 'Empty audio capture.' };
    }

    const res = await fetch('/api/voice/stt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audioDataUrl: dataUrl, language }),
    });

    const payload = (await res.json()) as {
      transcript?: string;
      error?: string;
      code?: string;
    };

    if (!res.ok) {
      return {
        transcript: '',
        provider: 'none',
        error: payload.code || payload.error || 'Server STT unavailable',
      };
    }

    return {
      transcript: (payload.transcript || '').trim(),
      provider: 'elevenlabs',
    };
  } catch (err) {
    return {
      transcript: '',
      provider: 'none',
      error: err instanceof Error ? err.message : 'Microphone access denied.',
    };
  } finally {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
  }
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
