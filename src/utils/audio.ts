let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioContext) {
    sharedAudioContext = new AudioCtx();
  }
  if (sharedAudioContext.state === 'suspended') {
    sharedAudioContext.resume().catch(() => {});
  }
  return sharedAudioContext;
}

export function unlockAudioContext(): void {
  getAudioContext();
}

/**
 * Plays a crisp, pleasant dual-tone athletic chime when the rest timer reaches 0:00.
 */
export function playRestCompleteChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [
    { freq: 880, start: 0, duration: 0.16, gain: 0.16 },
    { freq: 1174.66, start: 0.14, duration: 0.24, gain: 0.18 },
    { freq: 1318.51, start: 0.30, duration: 0.36, gain: 0.15 },
  ];

  notes.forEach(({ freq, start, duration, gain }) => {
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + start);

    gainNode.gain.setValueAtTime(0.0001, now + start);
    gainNode.gain.exponentialRampToValueAtTime(gain, now + start + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(now + start);
    osc.stop(now + start + duration + 0.02);
  });
}

export type TempoCuePhase = 'eccentric' | 'bottomStretch' | 'concentric' | 'topHold' | 'repDone' | 'tick';

/**
 * Plays subtle, distinct pitch cues for each 4-phase tempo transition.
 */
export function playTempoCue(phase: TempoCuePhase): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();

  let freq = 440;
  let duration = 0.09;
  let peakGain = 0.12;
  let type: OscillatorType = 'triangle';

  switch (phase) {
    case 'eccentric':
      freq = 392; // G4 — controlled descent
      duration = 0.11;
      break;
    case 'bottomStretch':
      freq = 329.63; // E4 — deep stretch pause
      duration = 0.12;
      break;
    case 'concentric':
      freq = 659.25; // E5 — explosive drive up
      duration = 0.11;
      peakGain = 0.15;
      break;
    case 'topHold':
      freq = 783.99; // G5 — peak contraction hold
      duration = 0.1;
      break;
    case 'repDone':
      freq = 987.77; // B5 — rep completed
      duration = 0.16;
      peakGain = 0.14;
      type = 'sine';
      break;
    case 'tick':
      freq = 520;
      duration = 0.04;
      peakGain = 0.04;
      type = 'sine';
      break;
  }

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.exponentialRampToValueAtTime(peakGain, now + 0.01);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}
