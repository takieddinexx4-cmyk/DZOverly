type SoundKind = 'like' | 'follow' | 'gift' | 'bigGift' | 'coin' | 'firework' | 'share' | 'rank';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.14
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.exponentialRampToValueAtTime(gainPeak, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playAlertSound(kind: SoundKind, enabled = true): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  switch (kind) {
    case 'like':
      playTone(ctx, 587.33, now, 0.12, 'triangle', 0.12);
      playTone(ctx, 880, now + 0.07, 0.18, 'sine', 0.13);
      break;
    case 'follow':
      playTone(ctx, 440, now, 0.14, 'triangle', 0.13);
      playTone(ctx, 554.37, now + 0.09, 0.14, 'triangle', 0.13);
      playTone(ctx, 659.25, now + 0.18, 0.28, 'sine', 0.15);
      break;
    case 'gift':
      playTone(ctx, 523.25, now, 0.12, 'sine', 0.14);
      playTone(ctx, 659.25, now + 0.08, 0.12, 'sine', 0.14);
      playTone(ctx, 783.99, now + 0.16, 0.14, 'triangle', 0.15);
      playTone(ctx, 1046.5, now + 0.25, 0.32, 'sine', 0.16);
      break;
    case 'bigGift':
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
        playTone(ctx, f, now + idx * 0.07, 0.35, idx % 2 === 0 ? 'sawtooth' : 'triangle', 0.1);
      });
      break;
    case 'coin':
      playTone(ctx, 987.77, now, 0.08, 'square', 0.07);
      playTone(ctx, 1318.5, now + 0.06, 0.22, 'sine', 0.12);
      break;
    case 'firework':
      playTone(ctx, 220, now, 0.15, 'sawtooth', 0.08);
      playTone(ctx, 660, now + 0.12, 0.24, 'triangle', 0.1);
      break;
    case 'share':
      playTone(ctx, 493.88, now, 0.12, 'sine', 0.12);
      playTone(ctx, 739.99, now + 0.09, 0.22, 'sine', 0.14);
      break;
    case 'rank':
      playTone(ctx, 659.25, now, 0.12, 'triangle', 0.12);
      playTone(ctx, 987.77, now + 0.1, 0.25, 'sine', 0.14);
      break;
  }
}
