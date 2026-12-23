import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Minus, Play, Plus } from 'lucide-react';
import { TEMPO_PRESETS, Tempo } from '../types/workout';
import { calculateTutSeconds, formatTempo } from '../utils/prEngine';

interface TempoPickerProps {
  tempo: Tempo;
  onChange: (next: Tempo) => void;
  reps: number;
  secondaryReps?: number; // For Unilateral R side TUT preview
  onOpenPacer?: () => void;
}

const PHASE_META: { key: keyof Tempo; label: string; hint: string }[] = [
  { key: 'eccentric', label: 'Eccentric', hint: 'Lower' },
  { key: 'bottomStretch', label: 'Stretch', hint: 'Bottom pause' },
  { key: 'concentric', label: 'Concentric', hint: 'Drive up' },
  { key: 'topHold', label: 'Top Hold', hint: 'Peak squeeze' },
];

export const TempoPicker: React.FC<TempoPickerProps> = ({
  tempo,
  onChange,
  reps,
  secondaryReps,
  onOpenPacer,
}) => {
  const [expanded, setExpanded] = useState(false);

  const activeString = formatTempo(tempo);
  const tut = calculateTutSeconds(tempo, reps);
  const secondaryTut = secondaryReps !== undefined ? calculateTutSeconds(tempo, secondaryReps) : null;

  const adjustPhase = (key: keyof Tempo, delta: number) => {
    const nextVal = Math.max(0, Math.min(9, tempo[key] + delta));
    onChange({ ...tempo, [key]: nextVal });
  };

  return (
    <div className="space-y-3">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="min-h-[48px] flex items-center gap-2.5 text-left cursor-pointer group"
          aria-expanded={expanded}
        >
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-[#949CA9]">Tempo</span>
              <span className="font-mono text-sm font-bold text-[#F5F7FA] tabular-nums">
                {activeString}
              </span>
              <span className="text-[#656D7B]" aria-hidden="true">·</span>
              <span className="font-mono text-xs font-semibold text-[#C8FF2E] tabular-nums">
                {secondaryTut !== null && secondaryTut !== tut
                  ? `L ${tut}s / R ${secondaryTut}s TUT`
                  : `${tut}s TUT`}
              </span>
            </div>
            <span className="text-[11px] text-[#656D7B] group-hover:text-[#949CA9] transition-colors">
              Eccentric · Stretch · Concentric · Hold
            </span>
          </div>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-[#949CA9]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#949CA9]" />
          )}
        </button>

        {onOpenPacer && (
          <button
            type="button"
            onClick={onOpenPacer}
            className="min-h-[48px] px-3.5 rounded-xl bg-[#1D222B] hover:bg-[#242A35] active:scale-[0.97] border border-white/[0.08] text-xs font-semibold text-[#F5F7FA] flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-[#C8FF2E] fill-[#C8FF2E]" />
            <span>Tempo Pacer</span>
          </button>
        )}
      </div>

      {/* One-Tap Preset Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {TEMPO_PRESETS.map((preset) => {
          const isSelected = formatTempo(preset.tempo) === activeString;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange({ ...preset.tempo })}
              className={`min-h-[48px] px-3.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                isSelected
                  ? 'bg-[#C8FF2E] text-[#0B0D10] border-[#C8FF2E]'
                  : 'bg-[#0B0D10] text-[#949CA9] border-white/[0.07] hover:text-[#F5F7FA] hover:border-white/15'
              }`}
            >
              <span className="font-mono tabular-nums">{preset.label}</span>
            </button>
          );
        })}
      </div>

      {/* Expandable 4-Phase Steppers */}
      {expanded && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 animate-fade-fast">
          {PHASE_META.map(({ key, label, hint }) => (
            <div
              key={key}
              className="rounded-xl bg-[#0B0D10] border border-white/[0.07] p-2.5 flex flex-col items-center gap-1.5"
            >
              <div className="text-center">
                <div className="text-xs font-semibold text-[#F5F7FA]">{label}</div>
                <div className="text-[11px] text-[#656D7B]">{hint}</div>
              </div>
              <div className="flex items-center justify-between w-full gap-1">
                <button
                  type="button"
                  onClick={() => adjustPhase(key, -1)}
                  aria-label={`Decrease ${label} seconds`}
                  className="min-h-[44px] min-w-[44px] flex-1 rounded-lg bg-[#1D222B] hover:bg-[#242A35] active:scale-95 flex items-center justify-center text-[#949CA9] hover:text-[#F5F7FA] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-base font-bold text-[#F5F7FA] w-7 text-center tabular-nums">
                  {tempo[key]}s
                </span>
                <button
                  type="button"
                  onClick={() => adjustPhase(key, 1)}
                  aria-label={`Increase ${label} seconds`}
                  className="min-h-[44px] min-w-[44px] flex-1 rounded-lg bg-[#1D222B] hover:bg-[#242A35] active:scale-95 flex items-center justify-center text-[#C8FF2E] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
