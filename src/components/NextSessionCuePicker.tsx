import React from 'react';
import { ArrowDownRight, ArrowUpRight, Equal } from 'lucide-react';
import { NextSessionCue } from '../types/workout';

interface NextSessionCuePickerProps {
  cue: NextSessionCue | undefined;
  onChangeCue: (next: NextSessionCue | undefined) => void;
  note: string;
  onChangeNote: (next: string) => void;
  placeholder?: string;
}

export function getNextSessionCueMeta(cue: NextSessionCue): {
  label: string;
  shortLabel: string;
  colorClass: string;
  icon: typeof ArrowUpRight;
} {
  switch (cue) {
    case 'increase':
      return {
        label: 'Go Up (+2.5 kg)',
        shortLabel: 'Next: Go Up',
        colorClass: 'text-[#C8FF2E]',
        icon: ArrowUpRight,
      };
    case 'stay':
      return {
        label: 'Stick at Weight',
        shortLabel: 'Next: Stick',
        colorClass: 'text-[#F5F7FA]',
        icon: Equal,
      };
    case 'decrease':
      return {
        label: 'Drop Weight',
        shortLabel: 'Next: Drop',
        colorClass: 'text-amber-400',
        icon: ArrowDownRight,
      };
  }
}

export const NextSessionCuePicker: React.FC<NextSessionCuePickerProps> = ({
  cue,
  onChangeCue,
  note,
  onChangeNote,
  placeholder = 'e.g., 1st set felt strong at 10 reps, dropped to 8 on 3rd set — stick at this weight next session.',
}) => {
  const options: { value: NextSessionCue; label: string; icon: typeof ArrowUpRight }[] = [
    { value: 'increase', label: 'Go Up', icon: ArrowUpRight },
    { value: 'stay', label: 'Stick Here', icon: Equal },
    { value: 'decrease', label: 'Drop Weight', icon: ArrowDownRight },
  ];

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-[#949CA9]">Next Session Plan</span>
          {cue && (
            <button
              type="button"
              onClick={() => onChangeCue(undefined)}
              className="text-xs text-[#656D7B] hover:text-[#949CA9] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {options.map(({ value, label, icon: Icon }) => {
            const isSelected = cue === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => onChangeCue(isSelected ? undefined : value)}
                aria-pressed={isSelected}
                className={`min-h-[48px] px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer border whitespace-nowrap ${
                  isSelected
                    ? value === 'increase'
                      ? 'bg-[#C8FF2E] text-[#0B0D10] border-[#C8FF2E]'
                      : value === 'decrease'
                        ? 'bg-amber-400/20 text-amber-300 border-amber-400/60'
                        : 'bg-[#1D222B] text-[#F5F7FA] border-white/30'
                    : 'bg-[#0B0D10] text-[#949CA9] border-white/[0.07] hover:text-[#F5F7FA]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="session-notes-textarea" className="text-sm font-medium text-[#949CA9] block">
          Session Notes
        </label>
        <textarea
          id="session-notes-textarea"
          rows={2}
          maxLength={300}
          value={note}
          onChange={(e) => onChangeNote(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-2xl bg-[#0B0D10] border border-white/[0.08] focus:border-[#C8FF2E] px-3.5 py-3 text-sm text-[#F5F7FA] placeholder:text-[#656D7B] focus:outline-none resize-none leading-relaxed"
        />
      </div>
    </div>
  );
};
