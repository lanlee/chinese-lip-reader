// Live Mandarin Chinese Speech Synthesis & Bedside Clinical Audio Cues

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playUrgentChime() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const freqs = [784, 1046.5, 784];
  freqs.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.14);
    gain.gain.setValueAtTime(0.001, now + idx * 0.14);
    gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.14 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.14);
    osc.stop(now + idx * 0.14 + 0.13);
  });
}

export function playSoftChime() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(523.25, now);
  osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.09);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.15);
}

export function getChineseVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const all = window.speechSynthesis.getVoices() || [];
  const chinese = all.filter((v) => {
    const lang = (v.lang || '').toLowerCase();
    return lang.startsWith('zh') || lang.includes('cmn') || /chinese|mandarin|普通话|中文|国语/i.test(v.name);
  });

  // Sort zh-CN natural/Google/Microsoft/Apple voices first
  return chinese.sort((a, b) => {
    const score = (v) => {
      let s = 0;
      const lang = (v.lang || '').toLowerCase();
      if (lang === 'zh-cn' || lang === 'zh_cn') s += 20;
      else if (lang.startsWith('zh')) s += 10;
      if (/google|xiaoxiao|yunxi|tingting|meijia|huihui|natural|neural/i.test(v.name)) s += 8;
      if (v.localService) s += 2;
      return s;
    };
    return score(b) - score(a);
  });
}

export function speakChinese(
  text,
  { voiceURI = '', rate = 0.95, pitch = 1.0, volume = 1.0, urgent = false, onStart, onEnd } = {}
) {
  const clean = String(text || '').trim();
  if (!clean || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (onEnd) onEnd();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore cancel errors on some browsers
  }

  if (urgent) {
    playUrgentChime();
  }

  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = 'zh-CN';
  utterance.rate = Math.max(0.6, Math.min(1.5, Number(rate) || 0.95));
  utterance.pitch = Math.max(0.7, Math.min(1.3, Number(pitch) || 1.0));
  utterance.volume = Math.max(0.1, Math.min(1.0, Number(volume) || 1.0));

  const voices = getChineseVoices();
  const chosen =
    (voiceURI && voices.find((v) => v.voiceURI === voiceURI)) || voices[0] || null;
  if (chosen) {
    utterance.voice = chosen;
    utterance.lang = chosen.lang || 'zh-CN';
  }

  utterance.onstart = () => onStart && onStart();
  utterance.onend = () => onEnd && onEnd();
  utterance.onerror = () => onEnd && onEnd();

  const delay = urgent ? 380 : 0;
  setTimeout(() => {
    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      if (onEnd) onEnd();
    }
  }, delay);

  return true;
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
