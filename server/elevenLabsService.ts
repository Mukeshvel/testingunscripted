import crypto from 'node:crypto';

export interface ElevenLabsStatus {
  configured: boolean;
  ttsReady: boolean;
  sttReady: boolean;
  agentReady: boolean;
  englishVoiceId: string;
  tamilVoiceId: string;
  cachedClipCount: number;
}

const audioCache = new Map<string, { buffer: Buffer; contentType: string; cachedAt: string }>();

export function getElevenLabsStatus(): ElevenLabsStatus {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  const voiceEn = process.env.ELEVENLABS_VOICE_ID_EN?.trim() || '21m00Tcm4TlvDq8ikWAM';
  const voiceTa = process.env.ELEVENLABS_VOICE_ID_TA?.trim() || voiceEn;
  const agentId = process.env.ELEVENLABS_AGENT_ID?.trim();

  return {
    configured: Boolean(apiKey),
    ttsReady: Boolean(apiKey),
    sttReady: Boolean(apiKey),
    agentReady: Boolean(apiKey && agentId),
    englishVoiceId: voiceEn,
    tamilVoiceId: voiceTa,
    cachedClipCount: audioCache.size,
  };
}

export async function synthesizeWithElevenLabs(params: {
  text: string;
  language: 'en' | 'ta';
  speed: 'slow' | 'normal' | 'crisp';
  cacheKey?: string;
}): Promise<{ buffer: Buffer; contentType: string; cacheHit: boolean }> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('ELEVENLABS_UNCONFIGURED');
  }

  const normalizedKey =
    params.cacheKey ||
    crypto
      .createHash('sha256')
      .update(`${params.language}:${params.speed}:${params.text}`)
      .digest('hex');

  const cached = audioCache.get(normalizedKey);
  if (cached) {
    return { buffer: cached.buffer, contentType: cached.contentType, cacheHit: true };
  }

  const voiceId =
    params.language === 'ta'
      ? process.env.ELEVENLABS_VOICE_ID_TA?.trim() ||
        process.env.ELEVENLABS_VOICE_ID_EN?.trim() ||
        '21m00Tcm4TlvDq8ikWAM'
      : process.env.ELEVENLABS_VOICE_ID_EN?.trim() || '21m00Tcm4TlvDq8ikWAM';

  const speedNum =
    params.speed === 'slow' ? 0.82 : params.speed === 'crisp' ? 1.12 : 0.96;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text: params.text,
          model_id: 'eleven_multilingual_v2',
          voice_settings: {
            stability: 0.65,
            similarity_boost: 0.78,
            speed: speedNum,
          },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`ElevenLabs TTS failed (${response.status}): ${errText || response.statusText}`);
    }

    const arrayBuf = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const contentType = response.headers.get('content-type') || 'audio/mpeg';

    if (audioCache.size < 80) {
      audioCache.set(normalizedKey, {
        buffer,
        contentType,
        cachedAt: new Date().toISOString(),
      });
    }

    return { buffer, contentType, cacheHit: false };
  } finally {
    clearTimeout(timeout);
  }
}

export async function transcribeWithElevenLabs(params: {
  audioBase64: string;
  mimeType: string;
  language: 'en' | 'ta';
}): Promise<{ text: string; languageCode: string }> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('ELEVENLABS_UNCONFIGURED');
  }

  const audioBuffer = Buffer.from(params.audioBase64, 'base64');
  const formData = new FormData();
  const ext = params.mimeType.includes('wav')
    ? 'wav'
    : params.mimeType.includes('mp4')
    ? 'm4a'
    : 'webm';
  formData.append(
    'file',
    new Blob([audioBuffer], { type: params.mimeType }),
    `patient-audio.${ext}`
  );
  formData.append('model_id', 'scribe_v1');
  formData.append('language_code', params.language === 'ta' ? 'tam' : 'eng');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'xi-api-key': apiKey,
      },
      body: formData,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`ElevenLabs STT failed (${response.status}): ${errText}`);
    }

    const json = (await response.json()) as { text?: string; language_code?: string };
    return {
      text: (json.text ?? '').trim(),
      languageCode: json.language_code ?? params.language,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function getElevenLabsAgentSignedUrl(): Promise<{
  signedUrl: string;
  agentId: string;
}> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  const agentId = process.env.ELEVENLABS_AGENT_ID?.trim();
  if (!apiKey || !agentId) {
    throw new Error('ELEVENLABS_AGENT_UNCONFIGURED');
  }

  const response = await fetch(
    `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`,
    {
      method: 'GET',
      headers: { 'xi-api-key': apiKey },
    }
  );

  if (!response.ok) {
    throw new Error(`ElevenLabs Agent session failed (${response.status})`);
  }

  const data = (await response.json()) as { signed_url?: string };
  if (!data.signed_url) {
    throw new Error('Missing signed_url from ElevenLabs ConvAI endpoint.');
  }

  return { signedUrl: data.signed_url, agentId };
}
