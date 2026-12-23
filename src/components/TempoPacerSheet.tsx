import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { Tempo } from '../types/workout';
import { TempoCuePhase, playRestCompleteChime, playTempoCue, unlockAudioContext } from '../utils/audio';
import { calculateTutSeconds, formatTempo } from '../utils/prEngine';

interface TempoPacerSheetProps {
  isOpen: boolean;
  onClose: () => void;
  tempo: Tempo;
  targetReps: number;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onCompleteAndLog?: () => void;
}

interface ActivePhaseDef {
  key: TempoCuePhase;
  name: string;
  instruction: string;
  durationSec: number;
  barColor: string;
}

export const TempoPacerSheet: React.FC<TempoPacerSheetProps> = ({
  isOpen,
  onClose,
  tempo,
  targetReps,
  audioEnabled,
  onToggleAudio,
  onCompleteAndLog,
}) => {
  const phases = useMemo<ActivePhaseDef[]>(() => {
    const raw: ActivePhaseDef[] = [
      {
        key: 'eccentric',
        name: 'Lower',
        instruction: 'Controlled eccentric descent',
        durationSec: tempo.eccentric,
        barColor: '#60A5FA',
      },
      {
        key: 'bottomStretch',
        name: 'Stretch',
        instruction: 'Hold full Achilles stretch',
        durationSec: tempo.bottomStretch,
        barColor: '#C8FF2E',
      },
      {
        key: 'concentric',
        name: 'Drive Up',
        instruction: 'Explosive plantarflexion',
        durationSec: tempo.concentric,
        barColor: '#F5F7FA',
      },
      {
        key: 'topHold',
        name: 'Top Hold',
        instruction: 'Squeeze peak contraction',
        durationSec: tempo.topHold,
        barColor: '#FBBF24',
      },
    ];
    const active = raw.filter((p) => p.durationSec > 0);
    return active.length > 0
      ? active
      : [
          {
            key: 'concentric',
            name: 'Rep',
            instruction: 'Controlled tempo',
            durationSec: 1,
            barColor: '#C8FF2E',
          },
        ];
  }, [tempo]);

  const repDurationMs = useMemo(
    () => phases.reduce((sum, p) => sum + p.durationSec * 1000, 0),
    [phases]
  );

  const [status, setStatus] = useState<'idle' | 'leadin' | 'running' | 'paused' | 'done'>('idle');
  const [leadInMs, setLeadInMs] = useState(3000);
  const [elapsedMs, setElapsedMs] = useState(0);

  const lastFrameRef = useRef<number | null>(null);
  const lastCueKeyRef = useRef<string>('');
  const audioEnabledRef = useRef(audioEnabled);
  audioEnabledRef.current = audioEnabled;

  // Reset when closed or tempo changes
  useEffect(() => {
    if (!isOpen) {
      setStatus('idle');
      setElapsedMs(0);
      setLeadInMs(3000);
      lastFrameRef.current = null;
      lastCueKeyRef.current = '';
    }
  }, [isOpen, tempo, targetReps]);

  const totalSetDurationMs = repDurationMs * Math.max(1, targetReps);

  useEffect(() => {
    if (!isOpen || (status !== 'leadin' && status !== 'running')) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;

    const step = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const delta = Math.min(100, now - lastFrameRef.current);
      lastFrameRef.current = now;

      if (status === 'leadin') {
        setLeadInMs((prev) => {
          const next = prev - delta;
          const secLeft = Math.ceil(next / 1000);
          const cueKey = `lead:${secLeft}`;
          if (next > 0 && secLeft <= 3 && lastCueKeyRef.current !== cueKey) {
            lastCueKeyRef.current = cueKey;
            if (audioEnabledRef.current) playTempoCue('tick');
          }
          if (next <= 0) {
            setStatus('running');
            return 0;
          }
          return next;
        });
      } else if (status === 'running') {
        setElapsedMs((prev) => {
          const next = prev + delta;
          if (next >= totalSetDurationMs) {
            if (audioEnabledRef.current) playRestCompleteChime();
            setStatus('done');
            return totalSetDurationMs;
          }
          return next;
        });
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, status, totalSetDurationMs]);

  // Compute current rep & phase from elapsedMs
  const currentRepIndex = Math.min(
    Math.max(1, targetReps) - 1,
    Math.floor(elapsedMs / Math.max(1, repDurationMs))
  );
  const msIntoRep = elapsedMs - currentRepIndex * repDurationMs;

  let activePhase = phases[0];
  let phaseElapsedMs = 0;
  let accum = 0;
  for (const p of phases) {
    const dur = p.durationSec * 1000;
    if (msIntoRep < accum + dur) {
      activePhase = p;
      phaseElapsedMs = msIntoRep - accum;
      break;
    }
    accum += dur;
  }

  // Fire phase transition audio cues cleanly
  useEffect(() => {
    if (status !== 'running') return;
    const cueKey = `run:${currentRepIndex}:${activePhase.key}`;
    if (lastCueKeyRef.current !== cueKey) {
      lastCueKeyRef.current = cueKey;
      if (audioEnabledRef.current) {
        playTempoCue(activePhase.key);
      }
    }
  }, [status, currentRepIndex, activePhase.key]);

  if (!isOpen) return null;

  const phaseRemainingSec = Math.max(
    0,
    (activePhase.durationSec * 1000 - phaseElapsedMs) / 1000
  );
  const phaseProgressPct = Math.min(
    100,
    (phaseElapsedMs / Math.max(1, activePhase.durationSec * 1000)) * 100
  );
  const totalTut = calculateTutSeconds(tempo, targetReps);
  const elapsedSec = Math.min(totalTut, Math.floor(elapsedMs / 1000));

  const handleStartOrToggle = () => {
    unlockAudioContext();
    if (status === 'idle' || status === 'done') {
      setElapsedMs(0);
      setLeadInMs(3000);
      lastCueKeyRef.current = '';
      setStatus('leadin');
    } else if (status === 'paused') {
      setStatus('running');
    } else if (status === 'running' || status === 'leadin') {
      setStatus('paused');
    }
  };

  const handleReset = () => {
    setStatus('idle');
    setElapsedMs(0);
    setLeadInMs(3000);
    lastCueKeyRef.current = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-fast"
      role="dialog"
      aria-modal="true"
      aria-label="Live Tempo Pacer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md bg-[#15181E] border-t sm:border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8 sm:pb-6 space-y-5 animate-sheet-up">
        <div className="w-10 h-1.5 rounded-full bg-white/15 mx-auto sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F7FA]">
              Live Tempo Pacer
            </h2>
            <p className="text-xs text-[#949CA9] font-mono tabular-nums">
              {formatTempo(tempo)} · {targetReps} reps · {totalTut}s TUT
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                unlockAudioContext();
                onToggleAudio();
              }}
              aria-label={audioEnabled ? 'Mute pacer audio cues' : 'Enable pacer audio cues'}
              className="min-h-[48px] min-w-[48px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] flex items-center justify-center text-[#949CA9] hover:text-[#F5F7FA] cursor-pointer"
            >
              {audioEnabled ? <Volume2 className="w-5 h-5 text-[#C8FF2E]" /> : <VolumeX className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Tempo Pacer"
              className="min-h-[48px] min-w-[48px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] flex items-center justify-center text-[#949CA9] hover:text-[#F5F7FA] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Active Phase Visual Stage */}
        <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-5 text-center space-y-4">
          {status === 'leadin' ? (
            <>
              <div className="text-xs font-semibold text-[#C8FF2E]">Get Into Position</div>
              <div className="font-mono text-6xl font-bold text-[#F5F7FA] tabular-nums">
                {Math.max(1, Math.ceil(leadInMs / 1000))}
              </div>
              <p className="text-sm text-[#949CA9]">Starting Rep 1 in a moment...</p>
            </>
          ) : status === 'done' ? (
            <>
              <div className="text-xs font-semibold text-[#C8FF2E]">Set Complete</div>
              <div className="font-mono text-4xl font-bold text-[#F5F7FA] tabular-nums">
                {targetReps} / {targetReps} reps
              </div>
              <p className="text-sm text-[#949CA9] font-mono tabular-nums">
                {totalTut}s total Time Under Tension
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs text-[#949CA9] font-mono tabular-nums">
                <span>
                  Rep {Math.min(targetReps, currentRepIndex + 1)} / {targetReps}
                </span>
                <span>
                  {elapsedSec}s / {totalTut}s TUT
                </span>
              </div>

              <div className="py-1">
                <div
                  className="font-display text-2xl font-bold transition-colors"
                  style={{ color: status === 'idle' ? '#F5F7FA' : activePhase.barColor }}
                >
                  {status === 'idle' ? 'Ready to Pace' : activePhase.name}
                </div>
                <div className="font-mono text-5xl font-bold text-[#F5F7FA] tabular-nums mt-1">
                  {status === 'idle'
                    ? `${phases[0].durationSec}.0s`
                    : `${phaseRemainingSec.toFixed(1)}s`}
                </div>
                <div className="text-xs text-[#949CA9] mt-1">
                  {status === 'idle'
                    ? '3s countdown before Rep 1 begins'
                    : activePhase.instruction}
                </div>
              </div>

              {/* Phase Progress Bar */}
              <div className="h-2.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-75"
                  style={{
                    width: `${status === 'idle' ? 0 : phaseProgressPct}%`,
                    backgroundColor: activePhase.barColor,
                  }}
                />
              </div>

              {/* 4-Phase Sequence Strip */}
              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {[
                  { key: 'eccentric', label: 'Lower', sec: tempo.eccentric },
                  { key: 'bottomStretch', label: 'Stretch', sec: tempo.bottomStretch },
                  { key: 'concentric', label: 'Drive', sec: tempo.concentric },
                  { key: 'topHold', label: 'Hold', sec: tempo.topHold },
                ].map((item) => {
                  const isCurrent = status === 'running' && activePhase.key === item.key;
                  return (
                    <div
                      key={item.key}
                      className={`rounded-xl py-2 px-1 text-center border transition-colors ${
                        isCurrent
                          ? 'bg-[#C8FF2E]/15 border-[#C8FF2E] text-[#C8FF2E]'
                          : item.sec === 0
                            ? 'bg-transparent border-white/[0.04] text-[#656D7B] opacity-50'
                            : 'bg-[#15181E] border-white/[0.06] text-[#949CA9]'
                      }`}
                    >
                      <div className="text-[11px] font-medium">{item.label}</div>
                      <div className="font-mono text-xs font-bold tabular-nums">{item.sec}s</div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset pacer"
            className="min-h-[52px] min-w-[52px] rounded-2xl bg-[#1D222B] hover:bg-[#242A35] active:scale-[0.97] border border-white/[0.08] flex items-center justify-center text-[#949CA9] hover:text-[#F5F7FA] cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          {status === 'done' && onCompleteAndLog ? (
            <button
              type="button"
              onClick={() => {
                onCompleteAndLog();
                onClose();
              }}
              className="flex-1 min-h-[52px] rounded-2xl bg-[#C8FF2E] hover:bg-[#d5ff5c] active:scale-[0.98] text-[#0B0D10] font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Check className="w-5 h-5" />
              <span>Log Completed Set</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStartOrToggle}
              className="flex-1 min-h-[52px] rounded-2xl bg-[#C8FF2E] hover:bg-[#d5ff5c] active:scale-[0.98] text-[#0B0D10] font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {status === 'running' || status === 'leadin' ? (
                <>
                  <Pause className="w-4 h-4 fill-[#0B0D10]" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-[#0B0D10]" />
                  <span>{status === 'paused' ? 'Resume' : 'Start Pacer'}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
