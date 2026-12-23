import React, { useEffect, useRef, useState } from 'react';
import { Check, Pause, Play, RotateCcw, Timer, Volume2, VolumeX, X } from 'lucide-react';
import { playRestCompleteChime, unlockAudioContext } from '../utils/audio';

interface RestTimerPillProps {
  defaultSeconds: 60 | 90 | 120;
  audioEnabled: boolean;
  onChangeDefaultSeconds: (sec: 60 | 90 | 120) => void;
  onToggleAudio: () => void;
  triggerCount: number; // Increments every time a set is logged to auto-start timer
}

function formatClock(totalSec: number): string {
  const safe = Math.max(0, Math.ceil(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const RestTimerPill: React.FC<RestTimerPillProps> = ({
  defaultSeconds,
  audioEnabled,
  onChangeDefaultSeconds,
  onToggleAudio,
  triggerCount,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [totalDuration, setTotalDuration] = useState<number>(defaultSeconds);
  const [remainingSec, setRemainingSec] = useState<number>(defaultSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);

  const endTimestampRef = useRef<number | null>(null);
  const audioEnabledRef = useRef(audioEnabled);
  audioEnabledRef.current = audioEnabled;
  const lastTriggerRef = useRef(triggerCount);

  // Sync preset when idle
  useEffect(() => {
    if (!isRunning && !isCompleted) {
      setTotalDuration(defaultSeconds);
      setRemainingSec(defaultSeconds);
    }
  }, [defaultSeconds, isRunning, isCompleted]);

  // Auto-start timer whenever a set is logged
  useEffect(() => {
    if (triggerCount > lastTriggerRef.current) {
      lastTriggerRef.current = triggerCount;
      setTotalDuration(defaultSeconds);
      setRemainingSec(defaultSeconds);
      setIsCompleted(false);
      endTimestampRef.current = Date.now() + defaultSeconds * 1000;
      setIsRunning(true);
    }
  }, [triggerCount, defaultSeconds]);

  // Drift-resistant countdown tick
  useEffect(() => {
    if (!isRunning) return;

    const tick = () => {
      if (endTimestampRef.current === null) return;
      const msLeft = endTimestampRef.current - Date.now();
      if (msLeft <= 0) {
        setRemainingSec(0);
        setIsRunning(false);
        setIsCompleted(true);
        endTimestampRef.current = null;
        if (audioEnabledRef.current) {
          playRestCompleteChime();
        }
      } else {
        setRemainingSec(msLeft / 1000);
      }
    };

    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [isRunning]);

  // Auto-clear completion glow after 8 seconds
  useEffect(() => {
    if (!isCompleted) return;
    const id = window.setTimeout(() => {
      setIsCompleted(false);
      setTotalDuration(defaultSeconds);
      setRemainingSec(defaultSeconds);
    }, 8000);
    return () => window.clearTimeout(id);
  }, [isCompleted, defaultSeconds]);

  const startWithDuration = (sec: number) => {
    unlockAudioContext();
    setTotalDuration(sec);
    setRemainingSec(sec);
    setIsCompleted(false);
    endTimestampRef.current = Date.now() + sec * 1000;
    setIsRunning(true);
  };

  const togglePlayPause = () => {
    unlockAudioContext();
    if (isCompleted) {
      startWithDuration(defaultSeconds);
      return;
    }
    if (isRunning) {
      setIsRunning(false);
      endTimestampRef.current = null;
    } else {
      const startFrom = remainingSec > 0 ? remainingSec : defaultSeconds;
      if (remainingSec <= 0) setTotalDuration(defaultSeconds);
      endTimestampRef.current = Date.now() + startFrom * 1000;
      setIsRunning(true);
    }
  };

  const adjustTime = (deltaSec: number) => {
    unlockAudioContext();
    setIsCompleted(false);
    const nextRem = Math.max(5, Math.min(600, Math.round(remainingSec) + deltaSec));
    const nextTotal = Math.max(totalDuration, nextRem);
    setTotalDuration(nextTotal);
    setRemainingSec(nextRem);
    if (isRunning) {
      endTimestampRef.current = Date.now() + nextRem * 1000;
    }
  };

  const resetTimer = () => {
    setIsRunning(false);
    setIsCompleted(false);
    endTimestampRef.current = null;
    setTotalDuration(defaultSeconds);
    setRemainingSec(defaultSeconds);
  };

  const progressPct =
    totalDuration > 0 ? Math.max(0, Math.min(1, remainingSec / totalDuration)) : 0;
  const ringR = 12;
  const ringC = 2 * Math.PI * ringR;

  return (
    <div className="fixed bottom-[76px] lg:bottom-6 right-4 lg:right-6 z-40 flex flex-col items-end gap-2.5">
      {/* Expanded Controls Popover */}
      {expanded && (
        <div className="w-[290px] rounded-3xl bg-[#15181E]/95 backdrop-blur-md border border-white/10 p-4 shadow-2xl shadow-black/60 space-y-3.5 animate-sheet-up">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm font-semibold text-[#F5F7FA]">
              Rest Timer
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  unlockAudioContext();
                  onToggleAudio();
                }}
                aria-label={audioEnabled ? 'Mute rest chime' : 'Enable rest chime'}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] flex items-center justify-center text-[#949CA9] cursor-pointer"
              >
                {audioEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#C8FF2E]" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Collapse rest timer"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] flex items-center justify-center text-[#949CA9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Preset Pills */}
          <div className="grid grid-cols-3 gap-1.5">
            {([60, 90, 120] as const).map((sec) => {
              const isSelected = defaultSeconds === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    onChangeDefaultSeconds(sec);
                    startWithDuration(sec);
                  }}
                  className={`min-h-[48px] rounded-xl font-mono text-xs font-bold transition-all cursor-pointer border ${
                    isSelected
                      ? 'bg-[#C8FF2E] text-[#0B0D10] border-[#C8FF2E]'
                      : 'bg-[#0B0D10] text-[#949CA9] border-white/[0.07] hover:text-[#F5F7FA]'
                  }`}
                >
                  {sec}s
                </button>
              );
            })}
          </div>

          {/* Live Readout + Adjusters */}
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-2">
            <button
              type="button"
              onClick={() => adjustTime(-15)}
              className="min-h-[48px] min-w-[54px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] font-mono text-xs font-semibold text-[#949CA9] hover:text-[#F5F7FA] cursor-pointer"
            >
              -15s
            </button>

            <span
              className={`font-mono text-2xl font-bold tabular-nums ${
                isCompleted ? 'text-[#C8FF2E]' : 'text-[#F5F7FA]'
              }`}
            >
              {isCompleted ? '0:00' : formatClock(remainingSec)}
            </span>

            <button
              type="button"
              onClick={() => adjustTime(15)}
              className="min-h-[48px] min-w-[54px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] font-mono text-xs font-semibold text-[#C8FF2E] cursor-pointer"
            >
              +15s
            </button>
          </div>

          {/* Play / Pause & Reset */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetTimer}
              aria-label="Reset timer"
              className="min-h-[48px] min-w-[48px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] flex items-center justify-center text-[#949CA9] hover:text-[#F5F7FA] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={togglePlayPause}
              className="flex-1 min-h-[48px] rounded-xl bg-[#C8FF2E] hover:bg-[#d5ff5c] text-[#0B0D10] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isRunning ? (
                <>
                  <Pause className="w-4 h-4 fill-[#0B0D10]" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-[#0B0D10]" />
                  <span>{isCompleted ? `Restart ${defaultSeconds}s` : 'Start Rest'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Compact Floating Pill Trigger */}
      <button
        type="button"
        onClick={() => {
          unlockAudioContext();
          setExpanded((prev) => !prev);
        }}
        aria-label="Toggle Rest Timer"
        className={`min-h-[48px] pl-3 pr-4 rounded-full shadow-lg shadow-black/50 backdrop-blur-md border flex items-center gap-2.5 transition-all active:scale-[0.97] cursor-pointer ${
          isCompleted
            ? 'bg-[#C8FF2E] text-[#0B0D10] border-[#C8FF2E]'
            : isRunning
              ? 'bg-[#15181E]/95 text-[#F5F7FA] border-[#C8FF2E]/60'
              : 'bg-[#15181E]/95 text-[#F5F7FA] border-white/12 hover:border-white/25'
        }`}
      >
        {isCompleted ? (
          <Check className="w-4 h-4 stroke-[2.75]" />
        ) : isRunning ? (
          <svg viewBox="0 0 30 30" className="w-6 h-6 -rotate-90 shrink-0">
            <circle
              cx="15"
              cy="15"
              r={ringR}
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="3"
            />
            <circle
              cx="15"
              cy="15"
              r={ringR}
              fill="none"
              stroke="#C8FF2E"
              strokeWidth="3"
              strokeDasharray={`${progressPct * ringC} ${ringC}`}
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <Timer className="w-4 h-4 text-[#C8FF2E]" />
        )}

        <span className="font-mono text-sm font-bold tabular-nums whitespace-nowrap">
          {isCompleted
            ? 'Rest Done'
            : isRunning
              ? formatClock(remainingSec)
              : `Rest ${defaultSeconds}s`}
        </span>
      </button>
    </div>
  );
};
