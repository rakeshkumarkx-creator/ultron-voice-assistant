import { apiUrl, getAuthToken } from './api.js';

let activeAudio = null;
let activeAudioUrl = null;
let levelTimer = null;

export function stopSpeaking() {
  if (levelTimer) {
    clearInterval(levelTimer);
    levelTimer = null;
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export async function speakText(text, { onStart, onEnd, onLevel, onProvider } = {}) {
  stopSpeaking();
  if (!text || !text.trim()) return;

  try {
    const token = getAuthToken();
    const res = await fetch(apiUrl('/voice/speak'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'X-Ultron-Token': token } : {}),
      },
      body: JSON.stringify({ text }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('audio/')) {
      const blob = await res.blob();
      activeAudioUrl = URL.createObjectURL(blob);
      const audio = new Audio(activeAudioUrl);
      activeAudio = audio;
      onProvider?.('elevenlabs');
      onStart?.();

      // Try Web Audio analyser for real waveform levels
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaElementSource(audio);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          analyser.connect(ctx.destination);
          const bins = new Uint8Array(analyser.frequencyBinCount);
          levelTimer = setInterval(() => {
            analyser.getByteFrequencyData(bins);
            const avg = bins.reduce((a, b) => a + b, 0) / bins.length / 255;
            onLevel?.(Math.min(1, avg * 2.2));
          }, 60);
        }
      } catch {
        levelTimer = setInterval(() => onLevel?.(0.35 + Math.random() * 0.45), 90);
      }

      await new Promise((resolve) => {
        audio.onended = resolve;
        audio.onerror = resolve;
        audio.play().catch(resolve);
      });

      stopSpeaking();
      onLevel?.(0);
      onEnd?.();
      return;
    }

    const json = await res.json().catch(() => ({}));
    onProvider?.('browser-fallback', json.reason);
  } catch (err) {
    onProvider?.('browser-fallback', err.message);
  }

  // Browser Web Speech Synthesis fallback
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    onStart?.();
    await new Promise((resolve) => {
      const utter = new SpeechSynthesisUtterance(
        text.replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim()
      );
      utter.rate = 1.02;
      utter.pitch = 0.88;
      levelTimer = setInterval(() => onLevel?.(0.25 + Math.random() * 0.55), 110);
      utter.onend = () => {
        stopSpeaking();
        onLevel?.(0);
        resolve();
      };
      utter.onerror = () => {
        stopSpeaking();
        onLevel?.(0);
        resolve();
      };
      window.speechSynthesis.speak(utter);
    });
    onEnd?.();
  }
}

export function isSpeechRecognitionSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function createSpeechRecognizer({ onInterim, onFinal, onError, onEnd, continuous = false } = {}) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;

  const rec = new SR();
  rec.lang = 'en-US';
  rec.interimResults = true;
  rec.continuous = continuous;

  rec.onresult = (event) => {
    let interim = '';
    let finalText = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalText += transcript;
      } else {
        interim += transcript;
      }
    }
    if (interim) onInterim?.(interim);
    if (finalText.trim()) onFinal?.(finalText.trim());
  };

  rec.onerror = (e) => onError?.(e.error || 'Speech recognition error');
  rec.onend = () => onEnd?.();
  return rec;
}
