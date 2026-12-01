import { getSetting } from './settings.js';

const DEFAULT_VOICE_ID = 'pNInz6obpgDQGcFmaJgB';

export async function synthesizeSpeech({ text, voiceIdOverride } = {}) {
  const apiKey = getSetting('ELEVENLABS_API_KEY', '');
  const voiceId = voiceIdOverride || getSetting('ELEVENLABS_VOICE_ID', DEFAULT_VOICE_ID) || DEFAULT_VOICE_ID;
  const stability = Number(getSetting('ELEVENLABS_STABILITY', '0.45')) || 0.45;
  const similarity = Number(getSetting('ELEVENLABS_SIMILARITY', '0.80')) || 0.80;

  if (!text || !text.trim()) {
    return { fallback: true, reason: 'Empty text provided', voiceId };
  }

  if (!apiKey) {
    return {
      fallback: true,
      reason: 'ElevenLabs API key not configured yet. Using browser speech synthesis fallback.',
      voiceId,
    };
  }

  // Keep spoken payload clean of excessive markdown symbols
  const cleanText = text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[*_`#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2500);

  try {
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: cleanText,
        model_id: 'eleven_flash_v2_5',
        voice_settings: {
          stability,
          similarity_boost: similarity,
          style: 0.25,
          use_speaker_boost: true,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      let parsedMsg = errText.slice(0, 180);
      try {
        const errJson = JSON.parse(errText);
        parsedMsg = errJson?.detail?.message || errJson?.message || parsedMsg;
      } catch {
        // keep raw snippet
      }
      return {
        fallback: true,
        reason: `ElevenLabs error (${response.status}): ${parsedMsg}`,
        voiceId,
      };
    }

    const arrayBuffer = await response.arrayBuffer();
    return {
      fallback: false,
      voiceId,
      contentType: 'audio/mpeg',
      buffer: Buffer.from(arrayBuffer),
    };
  } catch (err) {
    return {
      fallback: true,
      reason: `ElevenLabs network failure: ${err.message}`,
      voiceId,
    };
  }
}

export function getVoiceStatus() {
  const apiKey = getSetting('ELEVENLABS_API_KEY', '');
  const voiceId = getSetting('ELEVENLABS_VOICE_ID', DEFAULT_VOICE_ID) || DEFAULT_VOICE_ID;
  return {
    provider: apiKey ? 'elevenlabs' : 'browser-fallback',
    elevenlabsConfigured: Boolean(apiKey),
    voiceId,
  };
}
