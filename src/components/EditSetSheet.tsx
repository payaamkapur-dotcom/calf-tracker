import React, { useEffect, useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import {
  EquipmentType,
  Laterality,
  LegPosition,
  NextSessionCue,
  Tempo,
  WeightMode,
  WorkoutSet,
} from '../types/workout';
import {
  calculateEffectiveLoadKg,
  calculateTutSeconds,
  formatTempo,
  roundKg,
} from '../utils/prEngine';
import { NextSessionCuePicker } from './NextSessionCuePicker';

interface EditSetSheetProps {
  setItem: WorkoutSet | null;
  onClose: () => void;
  onSave: (updated: WorkoutSet) => void;
  onDelete: (id: string) => void;
}

export const EditSetSheet: React.FC<EditSetSheetProps> = ({
  setItem,
  onClose,
  onSave,
  onDelete,
}) => {
  const [exerciseName, setExerciseName] = useState('');
  const [legPosition, setLegPosition] = useState<LegPosition>('straight');
  const [equipment, setEquipment] = useState<EquipmentType>('machine');
  const [laterality, setLaterality] = useState<Laterality>('both');
  const [weightKg, setWeightKg] = useState<number>(0);
  const [weightMode, setWeightMode] = useState<WeightMode>('total');
  const [reps, setReps] = useState<number>(12);
  const [tempo, setTempo] = useState<Tempo>({
    eccentric: 3,
    bottomStretch: 2,
    concentric: 1,
    topHold: 0,
  });
  const [nextSessionCue, setNextSessionCue] = useState<NextSessionCue | undefined>(undefined);
  const [note, setNote] = useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (setItem) {
      setExerciseName(setItem.exerciseName);
      setLegPosition(setItem.legPosition);
      setEquipment(setItem.equipment);
      setLaterality(setItem.laterality);
      setWeightKg(setItem.weightKg);
      setWeightMode(setItem.weightMode);
      setReps(setItem.reps);
      setTempo({ ...setItem.tempo });
      setNextSessionCue(setItem.nextSessionCue);
      setNote(setItem.note ?? '');
      setConfirmDelete(false);
    }
  }, [setItem]);

  if (!setItem) return null;

  const tut = calculateTutSeconds(tempo, reps);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = exerciseName.trim() || setItem.exerciseName;
    const cleanMode: WeightMode = equipment === 'free_weights' ? weightMode : 'total';
    const cleanWeight = Math.max(0, roundKg(weightKg));
    const cleanReps = Math.max(1, Math.round(reps));

    onSave({
      ...setItem,
      exerciseName: cleanedName,
      legPosition,
      equipment,
      laterality,
      weightKg: cleanWeight,
      weightMode: cleanMode,
      effectiveLoadKg: calculateEffectiveLoadKg(cleanWeight, cleanMode, equipment, laterality),
      reps: cleanReps,
      tempo: { ...tempo },
      tutSeconds: calculateTutSeconds(tempo, cleanReps),
      nextSessionCue,
      note: note.trim() || undefined,
      isSample: false,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-fast"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Workout Set"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-[#15181E] border-t sm:border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8 sm:pb-6 space-y-5 animate-sheet-up"
      >
        <div className="w-10 h-1.5 rounded-full bg-white/15 mx-auto sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F5F7FA]">Edit Set</h2>
            <p className="text-xs text-[#949CA9]">
              {new Date(setItem.timestamp).toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="min-h-[48px] min-w-[48px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] flex items-center justify-center text-[#949CA9] hover:text-[#F5F7FA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Exercise Name */}
        <div className="space-y-1.5">
          <label htmlFor="edit-exercise-name" className="text-xs font-medium text-[#949CA9]">
            Exercise
          </label>
          <input
            id="edit-exercise-name"
            type="text"
            value={exerciseName}
            onChange={(e) => setExerciseName(e.target.value)}
            className="w-full min-h-[48px] px-4 rounded-2xl bg-[#0B0D10] border border-white/10 focus:border-[#C8FF2E] text-sm font-medium text-[#F5F7FA] focus:outline-none"
          />
        </div>

        {/* Position & Equipment */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B0D10] border border-white/[0.06]">
            {(['straight', 'bent'] as const).map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => setLegPosition(pos)}
                className={`min-h-[44px] rounded-lg text-xs font-semibold cursor-pointer ${
                  legPosition === pos
                    ? 'bg-[#C8FF2E] text-[#0B0D10]'
                    : 'text-[#949CA9] hover:text-[#F5F7FA]'
                }`}
              >
                {pos === 'straight' ? 'Straight-Leg' : 'Bent-Leg'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B0D10] border border-white/[0.06]">
            {(['free_weights', 'machine'] as const).map((eq) => (
              <button
                key={eq}
                type="button"
                onClick={() => setEquipment(eq)}
                className={`min-h-[44px] rounded-lg text-xs font-semibold cursor-pointer ${
                  equipment === eq
                    ? 'bg-[#1D222B] text-[#F5F7FA]'
                    : 'text-[#949CA9] hover:text-[#F5F7FA]'
                }`}
              >
                {eq === 'free_weights' ? 'Free Weights' : 'Machine'}
              </button>
            ))}
          </div>
        </div>

        {/* Laterality */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0B0D10] border border-white/[0.06]">
          {(
            [
              { key: 'both', label: 'Both Legs' },
              { key: 'left', label: 'Left Leg' },
              { key: 'right', label: 'Right Leg' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setLaterality(opt.key)}
              className={`min-h-[44px] rounded-lg text-xs font-semibold cursor-pointer ${
                laterality === opt.key
                  ? 'bg-[#1D222B] text-[#F5F7FA]'
                  : 'text-[#949CA9] hover:text-[#F5F7FA]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Weight & Reps */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#949CA9]">Weight (kg)</span>
              {equipment === 'free_weights' && (
                <button
                  type="button"
                  onClick={() => setWeightMode((m) => (m === 'per_hand' ? 'total' : 'per_hand'))}
                  className="text-[11px] font-semibold text-[#C8FF2E] cursor-pointer"
                >
                  {weightMode === 'per_hand' ? 'Per Hand' : 'Total'}
                </button>
              )}
            </div>
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => setWeightKg((w) => Math.max(0, roundKg(w - 2.5)))}
                className="min-h-[48px] min-w-[44px] rounded-xl bg-[#1D222B] flex items-center justify-center text-[#949CA9] cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="number"
                inputMode="decimal"
                step="0.25"
                min="0"
                value={weightKg}
                onChange={(e) => setWeightKg(Math.max(0, parseFloat(e.target.value) || 0))}
                className="w-16 text-center bg-transparent font-mono text-lg font-bold text-[#F5F7FA] tabular-nums focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setWeightKg((w) => Math.min(500, roundKg(w + 2.5)))}
                className="min-h-[48px] min-w-[44px] rounded-xl bg-[#1D222B] flex items-center justify-center text-[#C8FF2E] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-3 space-y-2">
            <span className="text-xs text-[#949CA9] block">Reps</span>
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => setReps((r) => Math.max(1, r - 1))}
                className="min-h-[48px] min-w-[44px] rounded-xl bg-[#1D222B] flex items-center justify-center text-[#949CA9] cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                value={reps}
                onChange={(e) => setReps(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-14 text-center bg-transparent font-mono text-lg font-bold text-[#F5F7FA] tabular-nums focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setReps((r) => Math.min(200, r + 1))}
                className="min-h-[48px] min-w-[44px] rounded-xl bg-[#1D222B] flex items-center justify-center text-[#C8FF2E] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Tempo Editor */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#949CA9]">
              Tempo: <span className="font-mono font-bold text-[#F5F7FA]">{formatTempo(tempo)}</span>
            </span>
            <span className="font-mono font-semibold text-[#C8FF2E] tabular-nums">{tut}s TUT</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { key: 'eccentric', label: 'Ecc' },
                { key: 'bottomStretch', label: 'Stretch' },
                { key: 'concentric', label: 'Conc' },
                { key: 'topHold', label: 'Hold' },
              ] as const
            ).map(({ key, label }) => (
              <div
                key={key}
                className="rounded-xl bg-[#0B0D10] border border-white/[0.06] p-2 text-center space-y-1.5"
              >
                <div className="text-[11px] text-[#949CA9]">{label}</div>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      setTempo((t) => ({ ...t, [key]: Math.max(0, t[key] - 1) }))
                    }
                    className="min-h-[36px] min-w-[28px] rounded-lg bg-[#1D222B] flex items-center justify-center text-[#949CA9] cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-mono text-sm font-bold text-[#F5F7FA] tabular-nums">
                    {tempo[key]}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setTempo((t) => ({ ...t, [key]: Math.min(9, t[key] + 1) }))
                    }
                    className="min-h-[36px] min-w-[28px] rounded-lg bg-[#1D222B] flex items-center justify-center text-[#C8FF2E] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Notes & Next Session Plan */}
        <div className="pt-1 border-t border-white/[0.06]">
          <NextSessionCuePicker
            cue={nextSessionCue}
            onChangeCue={setNextSessionCue}
            note={note}
            onChangeNote={setNote}
          />
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2.5 pt-2">
          {confirmDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete(setItem.id);
                onClose();
              }}
              className="min-h-[52px] px-4 rounded-2xl bg-rose-500/20 border border-rose-500/50 text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              <span>Confirm Delete</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete set"
              className="min-h-[52px] min-w-[52px] rounded-2xl bg-[#1D222B] hover:bg-rose-500/15 border border-white/[0.07] text-[#949CA9] hover:text-rose-400 flex items-center justify-center cursor-pointer transition-colors"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}

          <button
            type="submit"
            className="flex-1 min-h-[52px] rounded-2xl bg-[#C8FF2E] hover:bg-[#d5ff5c] active:scale-[0.98] text-[#0B0D10] font-display font-bold text-sm transition-all cursor-pointer"
          >
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
};
