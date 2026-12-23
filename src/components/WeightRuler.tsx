import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { EquipmentType, WeightMode } from '../types/workout';
import { roundKg } from '../utils/prEngine';

interface WeightRulerProps {
  valueKg: number;
  onChange: (nextKg: number) => void;
  equipment: EquipmentType;
  weightMode: WeightMode;
  onWeightModeChange: (mode: WeightMode) => void;
  showModeToggle?: boolean;
  label?: string;
}

const RULER_STEPS: number[] = Array.from({ length: 61 }, (_, i) => i * 2.5); // 0 to 150 kg in 2.5 kg steps

export const WeightRuler: React.FC<WeightRulerProps> = ({
  valueKg,
  onChange,
  equipment,
  weightMode,
  onWeightModeChange,
  showModeToggle = true,
  label = 'Weight',
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(String(valueKg));
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  useEffect(() => {
    if (!isEditing) {
      setDraftText(String(roundKg(valueKg)));
    }
  }, [valueKg, isEditing]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  // Keep the nearest 2.5kg ruler button centered when weight changes via steppers
  const nearestStep = useMemo(() => {
    const clamped = Math.max(0, Math.min(150, valueKg));
    return Math.round(clamped / 2.5) * 2.5;
  }, [valueKg]);

  useEffect(() => {
    const container = scrollerRef.current;
    const targetBtn = itemRefs.current.get(nearestStep);
    if (!container || !targetBtn) return;

    const containerCenter = container.clientWidth / 2;
    const btnCenter = targetBtn.offsetLeft + targetBtn.clientWidth / 2;
    container.scrollTo({
      left: Math.max(0, btnCenter - containerCenter),
      behavior: 'smooth',
    });
  }, [nearestStep]);

  const stepWeight = (delta: number) => {
    const next = Math.max(0, Math.min(300, roundKg(valueKg + delta)));
    onChange(next);
  };

  const commitDraft = () => {
    const parsed = parseFloat(draftText.replace(',', '.'));
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onChange(Math.min(500, roundKg(parsed)));
    } else {
      setDraftText(String(roundKg(valueKg)));
    }
    setIsEditing(false);
  };

  return (
    <div className="space-y-3">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-[#949CA9]">{label}</span>
          <span className="text-xs text-[#656D7B] font-mono tabular-nums">kg only</span>
        </div>

        {equipment === 'free_weights' && showModeToggle && (
          <div
            className="inline-flex items-center rounded-xl bg-[#0B0D10] p-1 border border-white/[0.07]"
            role="group"
            aria-label="Free weight mode"
          >
            <button
              type="button"
              onClick={() => onWeightModeChange('per_hand')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                weightMode === 'per_hand'
                  ? 'bg-[#C8FF2E] text-[#0B0D10]'
                  : 'text-[#949CA9] hover:text-[#F5F7FA]'
              }`}
            >
              Per Hand
            </button>
            <button
              type="button"
              onClick={() => onWeightModeChange('total')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                weightMode === 'total'
                  ? 'bg-[#C8FF2E] text-[#0B0D10]'
                  : 'text-[#949CA9] hover:text-[#F5F7FA]'
              }`}
            >
              Total
            </button>
          </div>
        )}
      </div>

      {/* Main Stepper + Tap-to-Edit Readout */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => stepWeight(-2.5)}
          aria-label="Decrease weight by 2.5 kg"
          className="min-h-[52px] min-w-[74px] px-3 rounded-2xl bg-[#1D222B] hover:bg-[#242A35] active:scale-[0.97] border border-white/[0.07] text-[#F5F7FA] font-mono font-semibold text-sm flex items-center justify-center gap-1 transition-all cursor-pointer select-none shrink-0"
        >
          <Minus className="w-4 h-4 text-[#949CA9]" />
          <span className="tabular-nums">2.5</span>
        </button>

        <div className="flex-1 flex flex-col items-center justify-center min-h-[56px]">
          {isEditing ? (
            <div className="flex items-baseline justify-center gap-1.5">
              <input
                ref={inputRef}
                type="number"
                inputMode="decimal"
                step="0.25"
                min="0"
                max="500"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                onBlur={commitDraft}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitDraft();
                  if (e.key === 'Escape') {
                    setDraftText(String(roundKg(valueKg)));
                    setIsEditing(false);
                  }
                }}
                aria-label="Enter exact weight in kilograms"
                className="w-28 text-center bg-[#0B0D10] border border-[#C8FF2E] rounded-xl py-1.5 px-2 font-mono text-3xl font-bold text-[#F5F7FA] tabular-nums focus:outline-none"
              />
              <span className="text-sm font-mono font-semibold text-[#949CA9]">kg</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              aria-label="Tap to enter exact weight in kg"
              className="group min-h-[52px] px-4 rounded-2xl hover:bg-white/[0.04] transition-colors flex flex-col items-center justify-center cursor-pointer"
            >
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F7FA] tabular-nums">
                  {valueKg === 0 ? 'BW' : roundKg(valueKg)}
                </span>
                <span className="font-mono text-sm font-semibold text-[#949CA9]">
                  {valueKg === 0 ? '0 kg' : 'kg'}
                </span>
              </div>
              <span className="text-[11px] text-[#656D7B] group-hover:text-[#949CA9] transition-colors">
                Tap number for exact kg
              </span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => stepWeight(2.5)}
          aria-label="Increase weight by 2.5 kg"
          className="min-h-[52px] min-w-[74px] px-3 rounded-2xl bg-[#1D222B] hover:bg-[#242A35] active:scale-[0.97] border border-white/[0.07] text-[#F5F7FA] font-mono font-semibold text-sm flex items-center justify-center gap-1 transition-all cursor-pointer select-none shrink-0"
        >
          <Plus className="w-4 h-4 text-[#C8FF2E]" />
          <span className="tabular-nums">2.5</span>
        </button>
      </div>

      {/* Horizontal 2.5 kg Quick Scroller Ruler */}
      <div className="relative">
        <div
          ref={scrollerRef}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 px-2 rounded-2xl bg-[#0B0D10] border border-white/[0.06]"
          role="listbox"
          aria-label="Quick select weight in 2.5 kg increments"
        >
          {RULER_STEPS.map((step) => {
            const isSelected = Math.abs(valueKg - step) < 0.01;
            const isMajor = step % 10 === 0;
            return (
              <button
                key={step}
                type="button"
                ref={(el) => {
                  if (el) itemRefs.current.set(step, el);
                }}
                onClick={() => onChange(step)}
                aria-selected={isSelected}
                className={`min-h-[48px] min-w-[56px] px-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition-all shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-[#C8FF2E] text-[#0B0D10] font-bold'
                    : 'text-[#949CA9] hover:text-[#F5F7FA] hover:bg-white/[0.05]'
                }`}
              >
                <span className="font-mono text-xs tabular-nums leading-none">
                  {step === 0 ? 'BW' : step}
                </span>
                <span
                  className={`w-0.5 rounded-full ${
                    isSelected
                      ? 'h-2.5 bg-[#0B0D10]'
                      : isMajor
                        ? 'h-2.5 bg-white/30'
                        : 'h-1.5 bg-white/15'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
