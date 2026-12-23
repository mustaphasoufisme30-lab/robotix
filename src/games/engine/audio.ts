/**
 * Moteur audio léger basé sur Web Audio API + synthèse vocale française optionnelle.
 * Aucun fichier audio externe lourd : fonctionne hors-ligne et sur mobile/tablette.
 */

let audioCtx: AudioContext | null = null;
let globalMuted = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setGameMuted(muted: boolean): void {
  globalMuted = muted;
  if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export function isGameMuted(): boolean {
  return globalMuted;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.14,
  delaySec = 0,
  freqEnd?: number
): void {
  if (globalMuted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playClick(): void {
  playTone(540, 0.06, 'triangle', 0.1, 0, 620);
}

export function playPop(pitchOffset = 0): void {
  const base = 460 + pitchOffset * 38;
  playTone(base, 0.11, 'sine', 0.14, 0, base * 1.45);
}

export function playSnap(): void {
  playTone(380, 0.07, 'triangle', 0.12, 0, 560);
  playTone(760, 0.09, 'sine', 0.1, 0.04, 880);
}

export function playCorrect(): void {
  playTone(523.25, 0.12, 'triangle', 0.14, 0);
  playTone(659.25, 0.12, 'triangle', 0.14, 0.07);
  playTone(783.99, 0.22, 'sine', 0.16, 0.14);
}

export function playGentleHint(): void {
  playTone(330, 0.13, 'sine', 0.1, 0, 290);
  playTone(392, 0.16, 'sine', 0.08, 0.11, 370);
}

export function playBounce(): void {
  playTone(260, 0.14, 'triangle', 0.12, 0, 170);
}

export function playKeyTick(streak = 0): void {
  const semitoneBoost = Math.min(streak, 8) * 28;
  playTone(620 + semitoneBoost, 0.045, 'sine', 0.08, 0, 740 + semitoneBoost);
}

export function playStarChime(starIndex: number): void {
  const notes = [587.33, 739.99, 880.0];
  const f = notes[Math.min(starIndex, notes.length - 1)];
  playTone(f, 0.26, 'triangle', 0.14, 0);
  playTone(f * 2, 0.22, 'sine', 0.08, 0.04);
}

export function playLevelWin(): void {
  const melody = [523.25, 659.25, 783.99, 1046.5];
  melody.forEach((f, idx) => {
    playTone(f, idx === melody.length - 1 ? 0.45 : 0.16, 'triangle', 0.15, idx * 0.09);
  });
}

export function playStickerUnlock(): void {
  const notes = [659.25, 880, 1174.66, 1318.51];
  notes.forEach((f, idx) => {
    playTone(f, 0.28, 'sine', 0.13, idx * 0.075);
  });
}

export function speakFrench(text: string): void {
  if (globalMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'fr-FR';
    utterance.rate = 0.96;
    utterance.pitch = 1.08;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore unsupported speech synthesis
  }
}

export function stopSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}
