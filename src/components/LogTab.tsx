import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Minus,
  Plus,
  Repeat,
  RotateCcw,
  Trophy,
  X,
} from 'lucide-react';
import {
  CustomExercise,
  DEFAULT_EXERCISES,
  EquipmentType,
  LegPosition,
  LoggerLateralityMode,
  NextSessionCue,
  PRType,
  TEMPO_PRESETS,
  Tempo,
  WeightMode,
  WorkoutSet,
} from '../types/workout';
import {
  calculateEffectiveLoadKg,
  calculateTutSeconds,
  formatSetWeightLabel,
  formatTempo,
  roundKg,
} from '../utils/prEngine';
import { createId } from '../utils/storage';
import { NextSessionCuePicker, getNextSessionCueMeta } from './NextSessionCuePicker';
import { TempoPacerSheet } from './TempoPacerSheet';
import { TempoPicker } from './TempoPicker';
import { WeightRuler } from './WeightRuler';

interface LogTabProps {
  sets: WorkoutSet[];
  prMap: Map<string, PRType[]>;
  customExercises: CustomExercise[];
  onLogSets: (newSets: WorkoutSet[], options?: { skipRestTimer?: boolean }) => void;
  onAddCustomExercise: (exercise: CustomExercise) => void;
  onEditSet: (set: WorkoutSet) => void;
  pacerAudioEnabled: boolean;
  onTogglePacerAudio: () => void;
}

type LogEntryMode = 'live' | 'post';

interface BatchSetEntry {
  weightKg: number;
  reps: number;
  leftWeightKg: number;
  rightWeightKg: number;
  leftReps: number;
  rightReps: number;
  customWeight?: boolean;
  customReps?: boolean;
}

function toLocalDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildDateWithTime(dateStr: string): Date {
  const todayStr = toLocalDateInputValue(new Date());
  if (dateStr === todayStr) {
    return new Date();
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d, 18, 0, 0, 0);
}

export const LogTab: React.FC<LogTabProps> = ({
  sets,
  prMap,
  customExercises,
  onLogSets,
  onAddCustomExercise,
  onEditSet,
  pacerAudioEnabled,
  onTogglePacerAudio,
}) => {
  const [entryMode, setEntryMode] = useState<LogEntryMode>('live');

  const [legPosition, setLegPosition] = useState<LegPosition>('straight');
  const [equipment, setEquipment] = useState<EquipmentType>('machine');
  const [exerciseName, setExerciseName] = useState<string>('Standing Machine');
  const [lateralityMode, setLateralityMode] = useState<LoggerLateralityMode>('both');

  // Bilateral base inputs
  const [weightKg, setWeightKg] = useState<number>(65);
  const [weightMode, setWeightMode] = useState<WeightMode>('per_hand');
  const [reps, setReps] = useState<number>(12);
  const [isEditingReps, setIsEditingReps] = useState(false);
  const [repsDraft, setRepsDraft] = useState('12');

  // Unilateral L / R base inputs
  const [leftWeightKg, setLeftWeightKg] = useState<number>(20);
  const [rightWeightKg, setRightWeightKg] = useState<number>(20);
  const [leftReps, setLeftReps] = useState<number>(12);
  const [rightReps, setRightReps] = useState<number>(12);
  const [editingUniField, setEditingUniField] = useState<'lw' | 'rw' | 'lr' | 'rr' | null>(null);
  const [uniDraft, setUniDraft] = useState('');

  // Post-Workout multi-set state
  const [postDate, setPostDate] = useState<string>(() => toLocalDateInputValue(new Date()));
  const [batchEntries, setBatchEntries] = useState<BatchSetEntry[]>(() =>
    Array.from({ length: 3 }, () => ({
      weightKg: 65,
      reps: 12,
      leftWeightKg: 20,
      rightWeightKg: 20,
      leftReps: 12,
      rightReps: 12,
    }))
  );
  const [editingBatchWeightIdx, setEditingBatchWeightIdx] = useState<number | null>(null);
  const [batchWeightDraft, setBatchWeightDraft] = useState('');

  // Notes & Next-Session Progression Cue
  const [nextSessionCue, setNextSessionCue] = useState<NextSessionCue | undefined>(undefined);
  const [sessionNote, setSessionNote] = useState<string>('');
  const [showLiveNotes, setShowLiveNotes] = useState<boolean>(false);

  // Tempo
  const [tempo, setTempo] = useState<Tempo>({ ...TEMPO_PRESETS[0].tempo });

  // Modals & tactile feedback
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [customInputName, setCustomInputName] = useState('');
  const [isPacerOpen, setIsPacerOpen] = useState(false);
  const [loggedFlashText, setLoggedFlashText] = useState<string | null>(null);
  const [mirroredFlash, setMirroredFlash] = useState(false);

  const repsInputRef = useRef<HTMLInputElement | null>(null);

  // Sync base weight/reps changes into uncustomized batch rows
  const updateBaseWeight = (nextKg: number) => {
    setWeightKg(nextKg);
    setBatchEntries((prev) =>
      prev.map((row) => (row.customWeight ? row : { ...row, weightKg: nextKg }))
    );
  };

  const updateBaseReps = (nextReps: number) => {
    const clean = Math.max(1, Math.min(200, nextReps));
    setReps(clean);
    setBatchEntries((prev) =>
      prev.map((row) => (row.customReps ? row : { ...row, reps: clean }))
    );
  };

  const updateBaseUni = (patch: Partial<Pick<BatchSetEntry, 'leftWeightKg' | 'rightWeightKg' | 'leftReps' | 'rightReps'>>) => {
    if (patch.leftWeightKg !== undefined) setLeftWeightKg(patch.leftWeightKg);
    if (patch.rightWeightKg !== undefined) setRightWeightKg(patch.rightWeightKg);
    if (patch.leftReps !== undefined) setLeftReps(patch.leftReps);
    if (patch.rightReps !== undefined) setRightReps(patch.rightReps);

    setBatchEntries((prev) =>
      prev.map((row) => ({
        ...row,
        leftWeightKg:
          patch.leftWeightKg !== undefined && !row.customWeight
            ? patch.leftWeightKg
            : row.leftWeightKg,
        rightWeightKg:
          patch.rightWeightKg !== undefined && !row.customWeight
            ? patch.rightWeightKg
            : row.rightWeightKg,
        leftReps:
          patch.leftReps !== undefined && !row.customReps ? patch.leftReps : row.leftReps,
        rightReps:
          patch.rightReps !== undefined && !row.customReps ? patch.rightReps : row.rightReps,
      }))
    );
  };

  const setBatchCount = (nextCount: number) => {
    const clamped = Math.max(1, Math.min(10, nextCount));
    setBatchEntries((prev) => {
      if (clamped === prev.length) return prev;
      if (clamped < prev.length) return prev.slice(0, clamped);
      const last = prev[prev.length - 1] ?? {
        weightKg,
        reps,
        leftWeightKg,
        rightWeightKg,
        leftReps,
        rightReps,
      };
      const additions = Array.from({ length: clamped - prev.length }, () => ({
        weightKg: last.weightKg,
        reps: last.reps,
        leftWeightKg: last.leftWeightKg,
        rightWeightKg: last.rightWeightKg,
        leftReps: last.leftReps,
        rightReps: last.rightReps,
      }));
      return [...prev, ...additions];
    });
  };

  const updateBatchRow = (index: number, patch: Partial<BatchSetEntry>) => {
    setBatchEntries((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  };

  const resetAllBatchRowsToBase = () => {
    setBatchEntries((prev) =>
      prev.map(() => ({
        weightKg,
        reps,
        leftWeightKg,
        rightWeightKg,
        leftReps,
        rightReps,
        customWeight: false,
        customReps: false,
      }))
    );
  };

  const hasCustomizedBatchRows = useMemo(
    () =>
      batchEntries.some(
        (r) =>
          r.customReps ||
          r.customWeight ||
          r.reps !== reps ||
          r.weightKg !== weightKg ||
          r.leftReps !== leftReps ||
          r.rightReps !== rightReps
      ),
    [batchEntries, reps, weightKg, leftReps, rightReps]
  );

  // Look up the most recent note or next-session progression cue for the active exercise + leg position
  const lastExerciseReminder = useMemo(() => {
    return (
      sets.find(
        (s) =>
          s.exerciseName.toLowerCase() === exerciseName.toLowerCase() &&
          s.legPosition === legPosition &&
          (Boolean(s.nextSessionCue) || Boolean(s.note))
      ) ?? null
    );
  }, [sets, exerciseName, legPosition]);

  // Merge built-in + custom exercises, putting active equipment first
  const exerciseChips = useMemo(() => {
    const builtIn = DEFAULT_EXERCISES.map((e) => ({
      name: e.name,
      equipment: e.equipment,
      suggestedPosition: e.suggestedPosition,
    }));
    const custom = customExercises.map((c) => ({
      name: c.name,
      equipment: c.defaultEquipment,
      suggestedPosition: c.defaultPosition,
    }));
    const all = [...builtIn, ...custom];
    const matching = all.filter((e) => e.equipment === equipment);
    const others = all.filter((e) => e.equipment !== equipment);
    return [...matching, ...others];
  }, [customExercises, equipment]);

  const handleLegPositionChange = (nextPos: LegPosition) => {
    setLegPosition(nextPos);
    if (equipment === 'machine') {
      if (nextPos === 'bent' && exerciseName === 'Standing Machine') {
        setExerciseName('Seated Machine');
      } else if (nextPos === 'straight' && exerciseName === 'Seated Machine') {
        setExerciseName('Standing Machine');
      }
    } else if (equipment === 'free_weights') {
      if (nextPos === 'bent' && exerciseName === 'Dumbbell') {
        setExerciseName('Seated Dumbbell');
      } else if (nextPos === 'straight' && exerciseName === 'Seated Dumbbell') {
        setExerciseName('Dumbbell');
      }
    }
  };

  const handleEquipmentChange = (nextEq: EquipmentType) => {
    setEquipment(nextEq);
    const currentInNext = exerciseChips.find(
      (e) => e.name === exerciseName && e.equipment === nextEq
    );
    if (!currentInNext) {
      if (nextEq === 'machine') {
        setExerciseName(legPosition === 'bent' ? 'Seated Machine' : 'Standing Machine');
      } else {
        setExerciseName(legPosition === 'bent' ? 'Seated Dumbbell' : 'Dumbbell');
      }
    }
  };

  const handleSelectChip = (chip: {
    name: string;
    equipment: EquipmentType;
    suggestedPosition: LegPosition;
  }) => {
    setExerciseName(chip.name);
    if (chip.equipment !== equipment) {
      setEquipment(chip.equipment);
    }
  };

  const handleCreateCustomExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customInputName.trim();
    if (!cleaned) return;
    const newCustom: CustomExercise = {
      id: createId(),
      name: cleaned,
      defaultEquipment: equipment,
      defaultPosition: legPosition,
    };
    onAddCustomExercise(newCustom);
    setExerciseName(cleaned);
    setCustomInputName('');
    setIsCustomModalOpen(false);
  };

  const commitRepsDraft = () => {
    const parsed = Math.round(Number(repsDraft));
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 200) {
      updateBaseReps(parsed);
    } else {
      setRepsDraft(String(reps));
    }
    setIsEditingReps(false);
  };

  const startUniEdit = (field: 'lw' | 'rw' | 'lr' | 'rr', currentVal: number) => {
    setEditingUniField(field);
    setUniDraft(String(currentVal));
  };

  const commitUniEdit = () => {
    if (!editingUniField) return;
    const parsed = parseFloat(uniDraft.replace(',', '.'));
    if (!Number.isNaN(parsed)) {
      if (editingUniField === 'lw')
        updateBaseUni({ leftWeightKg: Math.max(0, Math.min(300, roundKg(parsed))) });
      if (editingUniField === 'rw')
        updateBaseUni({ rightWeightKg: Math.max(0, Math.min(300, roundKg(parsed))) });
      if (editingUniField === 'lr')
        updateBaseUni({ leftReps: Math.max(1, Math.min(200, Math.round(parsed))) });
      if (editingUniField === 'rr')
        updateBaseUni({ rightReps: Math.max(1, Math.min(200, Math.round(parsed))) });
    }
    setEditingUniField(null);
  };

  const handleMirrorLeftToRight = () => {
    updateBaseUni({ rightWeightKg: leftWeightKg, rightReps: leftReps });
    setBatchEntries((prev) =>
      prev.map((row) => ({
        ...row,
        rightWeightKg: row.leftWeightKg,
        rightReps: row.leftReps,
      }))
    );
    setMirroredFlash(true);
    setTimeout(() => setMirroredFlash(false), 750);
  };

  const triggerLoggedFeedback = (label: string) => {
    setLoggedFlashText(label);
    setTimeout(() => setLoggedFlashText(null), 1200);
  };

  const handleLogCurrentSet = () => {
    const activeWeightMode: WeightMode = equipment === 'free_weights' ? weightMode : 'total';
    const cleanedNote = sessionNote.trim() || undefined;

    if (entryMode === 'post') {
      // Batch post-workout entry (skips auto-starting Rest Timer)
      const baseDate = buildDateWithTime(postDate);
      const batchId = createId();
      const created: WorkoutSet[] = [];
      const totalSetsCount = batchEntries.length;

      batchEntries.forEach((entry, idx) => {
        // Space sets 2 minutes apart ending at baseDate so chronological order Set 1 -> N is natural
        const setTimeMs = baseDate.getTime() - (totalSetsCount - 1 - idx) * 120_000;
        if (lateralityMode === 'both') {
          const cleanReps = Math.max(1, entry.reps);
          const cleanWt = Math.max(0, roundKg(entry.weightKg));
          created.push({
            id: createId(),
            timestamp: new Date(setTimeMs).toISOString(),
            legPosition,
            equipment,
            exerciseName,
            laterality: 'both',
            weightKg: cleanWt,
            weightMode: activeWeightMode,
            effectiveLoadKg: calculateEffectiveLoadKg(cleanWt, activeWeightMode, equipment, 'both'),
            reps: cleanReps,
            tempo: { ...tempo },
            tutSeconds: calculateTutSeconds(tempo, cleanReps),
            note: cleanedNote,
            nextSessionCue,
            batchId,
            isSample: false,
          });
        } else {
          const lReps = Math.max(1, entry.leftReps);
          const rReps = Math.max(1, entry.rightReps);
          const lWt = Math.max(0, roundKg(entry.leftWeightKg));
          const rWt = Math.max(0, roundKg(entry.rightWeightKg));
          created.push({
            id: createId(),
            timestamp: new Date(setTimeMs).toISOString(),
            legPosition,
            equipment,
            exerciseName,
            laterality: 'left',
            weightKg: lWt,
            weightMode: activeWeightMode,
            effectiveLoadKg: calculateEffectiveLoadKg(lWt, activeWeightMode, equipment, 'left'),
            reps: lReps,
            tempo: { ...tempo },
            tutSeconds: calculateTutSeconds(tempo, lReps),
            note: cleanedNote,
            nextSessionCue,
            batchId,
            isSample: false,
          });
          created.push({
            id: createId(),
            timestamp: new Date(setTimeMs + 1000).toISOString(),
            legPosition,
            equipment,
            exerciseName,
            laterality: 'right',
            weightKg: rWt,
            weightMode: activeWeightMode,
            effectiveLoadKg: calculateEffectiveLoadKg(rWt, activeWeightMode, equipment, 'right'),
            reps: rReps,
            tempo: { ...tempo },
            tutSeconds: calculateTutSeconds(tempo, rReps),
            note: cleanedNote,
            nextSessionCue,
            batchId,
            isSample: false,
          });
        }
      });

      onLogSets(created, { skipRestTimer: true });
      setSessionNote('');
      setNextSessionCue(undefined);
      triggerLoggedFeedback(
        lateralityMode === 'unilateral'
          ? `${totalSetsCount} Sets Logged (L & R)`
          : `${totalSetsCount} ${totalSetsCount === 1 ? 'Set' : 'Sets'} Logged`
      );
      return;
    }

    // Live single-set entry (auto-starts Rest Timer)
    const nowIso = new Date().toISOString();
    if (lateralityMode === 'both') {
      const setItem: WorkoutSet = {
        id: createId(),
        timestamp: nowIso,
        legPosition,
        equipment,
        exerciseName,
        laterality: 'both',
        weightKg: roundKg(weightKg),
        weightMode: activeWeightMode,
        effectiveLoadKg: calculateEffectiveLoadKg(weightKg, activeWeightMode, equipment, 'both'),
        reps: Math.max(1, reps),
        tempo: { ...tempo },
        tutSeconds: calculateTutSeconds(tempo, Math.max(1, reps)),
        note: cleanedNote,
        nextSessionCue,
        isSample: false,
      };
      onLogSets([setItem]);
      triggerLoggedFeedback('Set Logged');
    } else {
      const leftSet: WorkoutSet = {
        id: createId(),
        timestamp: nowIso,
        legPosition,
        equipment,
        exerciseName,
        laterality: 'left',
        weightKg: roundKg(leftWeightKg),
        weightMode: activeWeightMode,
        effectiveLoadKg: calculateEffectiveLoadKg(leftWeightKg, activeWeightMode, equipment, 'left'),
        reps: Math.max(1, leftReps),
        tempo: { ...tempo },
        tutSeconds: calculateTutSeconds(tempo, Math.max(1, leftReps)),
        note: cleanedNote,
        nextSessionCue,
        isSample: false,
      };
      const rightTs = new Date(Date.now() + 1000).toISOString();
      const rightSet: WorkoutSet = {
        id: createId(),
        timestamp: rightTs,
        legPosition,
        equipment,
        exerciseName,
        laterality: 'right',
        weightKg: roundKg(rightWeightKg),
        weightMode: activeWeightMode,
        effectiveLoadKg: calculateEffectiveLoadKg(rightWeightKg, activeWeightMode, equipment, 'right'),
        reps: Math.max(1, rightReps),
        tempo: { ...tempo },
        tutSeconds: calculateTutSeconds(tempo, Math.max(1, rightReps)),
        note: cleanedNote,
        nextSessionCue,
        isSample: false,
      };
      onLogSets([leftSet, rightSet]);
      triggerLoggedFeedback('Left & Right Logged');
    }

    if (cleanedNote || nextSessionCue) {
      setSessionNote('');
      setNextSessionCue(undefined);
    }
  };

  // Most recent logged set for quick Repeat Last Set
  const latestSet = sets[0] ?? null;

  const handleRepeatLastSet = () => {
    if (!latestSet) return;

    setLegPosition(latestSet.legPosition);
    setEquipment(latestSet.equipment);
    setExerciseName(latestSet.exerciseName);
    setWeightMode(latestSet.weightMode);
    setTempo({ ...latestSet.tempo });

    if (latestSet.laterality === 'both') {
      setLateralityMode('both');
      updateBaseWeight(latestSet.weightKg);
      updateBaseReps(latestSet.reps);

      const repeated: WorkoutSet = {
        ...latestSet,
        id: createId(),
        timestamp: new Date().toISOString(),
        note: undefined,
        nextSessionCue: undefined,
        batchId: undefined,
        isSample: false,
      };
      onLogSets([repeated]);
    } else {
      const secondLatest = sets[1];
      const isPair =
        secondLatest &&
        secondLatest.laterality !== 'both' &&
        secondLatest.laterality !== latestSet.laterality &&
        secondLatest.exerciseName === latestSet.exerciseName &&
        Math.abs(
          new Date(latestSet.timestamp).getTime() - new Date(secondLatest.timestamp).getTime()
        ) < 120_000;

      setLateralityMode('unilateral');
      if (isPair) {
        const leftOrig = latestSet.laterality === 'left' ? latestSet : secondLatest;
        const rightOrig = latestSet.laterality === 'right' ? latestSet : secondLatest;
        updateBaseUni({
          leftWeightKg: leftOrig.weightKg,
          leftReps: leftOrig.reps,
          rightWeightKg: rightOrig.weightKg,
          rightReps: rightOrig.reps,
        });

        const now = Date.now();
        onLogSets([
          {
            ...leftOrig,
            id: createId(),
            timestamp: new Date(now).toISOString(),
            note: undefined,
            nextSessionCue: undefined,
            batchId: undefined,
            isSample: false,
          },
          {
            ...rightOrig,
            id: createId(),
            timestamp: new Date(now + 1000).toISOString(),
            note: undefined,
            nextSessionCue: undefined,
            batchId: undefined,
            isSample: false,
          },
        ]);
      } else {
        updateBaseUni({
          leftWeightKg: latestSet.weightKg,
          rightWeightKg: latestSet.weightKg,
          leftReps: latestSet.reps,
          rightReps: latestSet.reps,
        });
        onLogSets([
          {
            ...latestSet,
            id: createId(),
            timestamp: new Date().toISOString(),
            note: undefined,
            nextSessionCue: undefined,
            batchId: undefined,
            isSample: false,
          },
        ]);
      }
    }

    triggerLoggedFeedback('Repeated Set Logged');
  };

  // Sets logged today for immediate session context
  const todaySets = useMemo(() => {
    const todayStr = new Date().toDateString();
    return sets.filter((s) => new Date(s.timestamp).toDateString() === todayStr);
  }, [sets]);

  const todayVolume = useMemo(
    () => Math.round(todaySets.reduce((sum, s) => sum + s.effectiveLoadKg * s.reps, 0)),
    [todaySets]
  );

  // Post-workout live batch summary
  const batchSummary = useMemo(() => {
    const activeWeightMode: WeightMode = equipment === 'free_weights' ? weightMode : 'total';
    if (lateralityMode === 'both') {
      const totalVol = batchEntries.reduce(
        (sum, e) =>
          sum +
          calculateEffectiveLoadKg(e.weightKg, activeWeightMode, equipment, 'both') * e.reps,
        0
      );
      const repChain = batchEntries.map((e) => e.reps).join(' / ');
      return { totalVol: Math.round(totalVol), repChain };
    }
    const totalVol = batchEntries.reduce(
      (sum, e) =>
        sum +
        calculateEffectiveLoadKg(e.leftWeightKg, activeWeightMode, equipment, 'left') * e.leftReps +
        calculateEffectiveLoadKg(e.rightWeightKg, activeWeightMode, equipment, 'right') *
          e.rightReps,
      0
    );
    const repChain = batchEntries.map((e) => `${e.leftReps}L/${e.rightReps}R`).join(' · ');
    return { totalVol: Math.round(totalVol), repChain };
  }, [batchEntries, equipment, weightMode, lateralityMode]);

  const todayDateStr = toLocalDateInputValue(new Date());
  const yesterdayDateStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toLocalDateInputValue(d);
  }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left / Primary Column: Active Set Logger */}
      <div className="lg:col-span-7 space-y-4">
        {/* Logging Mode Toggle: Live Set vs. Post-Workout Batch */}
        <div
          className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#15181E] border border-white/[0.07]"
          role="tablist"
          aria-label="Logging mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={entryMode === 'live'}
            onClick={() => setEntryMode('live')}
            className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
              entryMode === 'live'
                ? 'bg-[#C8FF2E] text-[#0B0D10]'
                : 'text-[#949CA9] hover:text-[#F5F7FA]'
            }`}
          >
            Live Set
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={entryMode === 'post'}
            onClick={() => setEntryMode('post')}
            className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
              entryMode === 'post'
                ? 'bg-[#C8FF2E] text-[#0B0D10]'
                : 'text-[#949CA9] hover:text-[#F5F7FA]'
            }`}
          >
            Post-Workout (Batch)
          </button>
        </div>

        {/* Post-Workout Date Picker Strip */}
        {entryMode === 'post' && (
          <section className="rounded-2xl bg-[#15181E] border border-white/[0.07] px-4 py-3 flex items-center justify-between gap-2 flex-wrap animate-fade-fast">
            <div className="flex items-center gap-2 text-xs font-medium text-[#949CA9]">
              <Calendar className="w-4 h-4 text-[#C8FF2E]" />
              <span>Session Date</span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setPostDate(todayDateStr)}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  postDate === todayDateStr
                    ? 'bg-[#C8FF2E] text-[#0B0D10]'
                    : 'bg-[#0B0D10] text-[#949CA9] hover:text-[#F5F7FA]'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setPostDate(yesterdayDateStr)}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  postDate === yesterdayDateStr
                    ? 'bg-[#C8FF2E] text-[#0B0D10]'
                    : 'bg-[#0B0D10] text-[#949CA9] hover:text-[#F5F7FA]'
                }`}
              >
                Yesterday
              </button>
              <input
                type="date"
                max={todayDateStr}
                value={postDate}
                onChange={(e) => e.target.value && setPostDate(e.target.value)}
                aria-label="Pick workout date"
                className="min-h-[40px] px-2.5 rounded-xl bg-[#0B0D10] border border-white/[0.08] font-mono text-xs text-[#F5F7FA] focus:border-[#C8FF2E] focus:outline-none [color-scheme:dark]"
              />
            </div>
          </section>
        )}

        {/* Mechanics & Exercise Selection Card */}
        <section className="rounded-3xl bg-[#15181E] border border-white/[0.07] p-4 sm:p-5 space-y-4">
          {/* 1. Leg Position Segmented Pills */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#0B0D10] border border-white/[0.06]">
            <button
              type="button"
              onClick={() => handleLegPositionChange('straight')}
              className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                legPosition === 'straight'
                  ? 'bg-[#C8FF2E] text-[#0B0D10]'
                  : 'text-[#949CA9] hover:text-[#F5F7FA]'
              }`}
            >
              Straight-Leg (Gastroc)
            </button>
            <button
              type="button"
              onClick={() => handleLegPositionChange('bent')}
              className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                legPosition === 'bent'
                  ? 'bg-[#C8FF2E] text-[#0B0D10]'
                  : 'text-[#949CA9] hover:text-[#F5F7FA]'
              }`}
            >
              Bent-Leg (Soleus)
            </button>
          </div>

          {/* 2. Equipment Segmented Pills */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#0B0D10] border border-white/[0.06]">
            <button
              type="button"
              onClick={() => handleEquipmentChange('free_weights')}
              className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                equipment === 'free_weights'
                  ? 'bg-[#1D222B] text-[#F5F7FA] border border-white/15'
                  : 'text-[#949CA9] hover:text-[#F5F7FA] border border-transparent'
              }`}
            >
              Free Weights
            </button>
            <button
              type="button"
              onClick={() => handleEquipmentChange('machine')}
              className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                equipment === 'machine'
                  ? 'bg-[#1D222B] text-[#F5F7FA] border border-white/15'
                  : 'text-[#949CA9] hover:text-[#F5F7FA] border border-transparent'
              }`}
            >
              Machine
            </button>
          </div>

          {/* Quick Exercise Chips + Custom */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {exerciseChips.map((chip) => {
              const isSelected = exerciseName === chip.name;
              return (
                <button
                  key={`${chip.equipment}-${chip.name}`}
                  type="button"
                  onClick={() => handleSelectChip(chip)}
                  className={`min-h-[48px] px-3.5 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                    isSelected
                      ? 'bg-[#C8FF2E]/15 text-[#C8FF2E] border-[#C8FF2E]/70 font-semibold'
                      : 'bg-[#0B0D10] text-[#949CA9] border-white/[0.07] hover:text-[#F5F7FA]'
                  }`}
                >
                  {chip.name}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setIsCustomModalOpen(true)}
              className="min-h-[48px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold bg-[#1D222B] hover:bg-[#242A35] text-[#F5F7FA] border border-dashed border-white/20 transition-all whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-4 h-4 text-[#C8FF2E]" />
              <span>Custom</span>
            </button>
          </div>

          {/* Last-Time Progression Cue Reminder (if previous session left a cue or note) */}
          {lastExerciseReminder && (
            <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.08] px-3.5 py-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                <span className="text-[#949CA9]">
                  Last note ·{' '}
                  <span className="font-mono text-[#F5F7FA] tabular-nums">
                    {formatSetWeightLabel(lastExerciseReminder)} × {lastExerciseReminder.reps}
                  </span>
                </span>
                {lastExerciseReminder.nextSessionCue &&
                  (() => {
                    const meta = getNextSessionCueMeta(lastExerciseReminder.nextSessionCue);
                    const CueIcon = meta.icon;
                    return (
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${meta.colorClass}`}
                      >
                        <CueIcon className="w-3.5 h-3.5" />
                        <span>{meta.shortLabel}</span>
                      </span>
                    );
                  })()}
              </div>
              {lastExerciseReminder.note && (
                <p className="text-xs text-[#949CA9] leading-relaxed">
                  &ldquo;{lastExerciseReminder.note}&rdquo;
                </p>
              )}
            </div>
          )}

          {/* 3. Laterality Selector */}
          <div className="pt-1 border-t border-white/[0.06] flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-[#949CA9] shrink-0">Laterality</span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B0D10] border border-white/[0.06] flex-1 max-w-[260px]">
              <button
                type="button"
                onClick={() => setLateralityMode('both')}
                className={`min-h-[44px] px-2.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  lateralityMode === 'both'
                    ? 'bg-[#1D222B] text-[#F5F7FA] border border-white/15'
                    : 'text-[#949CA9] hover:text-[#F5F7FA] border border-transparent'
                }`}
              >
                Both Legs
              </button>
              <button
                type="button"
                onClick={() => setLateralityMode('unilateral')}
                className={`min-h-[44px] px-2.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  lateralityMode === 'unilateral'
                    ? 'bg-[#1D222B] text-[#F5F7FA] border border-white/15'
                    : 'text-[#949CA9] hover:text-[#F5F7FA] border border-transparent'
                }`}
              >
                Unilateral (L / R)
              </button>
            </div>
          </div>
        </section>

        {/* Load, Sets/Reps & Tempo Card */}
        <section className="rounded-3xl bg-[#15181E] border border-white/[0.07] p-4 sm:p-5 space-y-5">
          {lateralityMode === 'both' ? (
            <>
              {/* Bilateral Weight Input */}
              <WeightRuler
                valueKg={weightKg}
                onChange={updateBaseWeight}
                equipment={equipment}
                weightMode={weightMode}
                onWeightModeChange={setWeightMode}
                label={entryMode === 'post' ? 'Working Weight' : 'Weight'}
              />

              <div className="border-t border-white/[0.06]" />

              {/* Post-Workout: Number of Sets Selector */}
              {entryMode === 'post' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#949CA9]">Sets Completed</span>
                    <div className="flex items-center gap-1.5">
                      {[2, 3, 4, 5].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setBatchCount(preset)}
                          className={`min-h-[40px] min-w-[40px] rounded-xl font-mono text-xs font-bold transition-all cursor-pointer border ${
                            batchEntries.length === preset
                              ? 'bg-[#C8FF2E] text-[#0B0D10] border-[#C8FF2E]'
                              : 'bg-[#0B0D10] text-[#949CA9] border-white/[0.07] hover:text-[#F5F7FA]'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setBatchCount(batchEntries.length + 1)}
                        aria-label="Add another set"
                        className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] text-[#C8FF2E] flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Bilateral Reps Stepper */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#949CA9]">
                    {entryMode === 'post' ? 'Base Reps per Set' : 'Reps'}
                  </span>
                  <span className="text-xs text-[#656D7B] font-mono tabular-nums">
                    {entryMode === 'post' ? (
                      <>
                        Batch Volume:{' '}
                        <span className="text-[#F5F7FA]">
                          {batchSummary.totalVol.toLocaleString()} kg
                        </span>
                      </>
                    ) : (
                      <>
                        Est. Set Volume:{' '}
                        <span className="text-[#F5F7FA]">
                          {Math.round(
                            calculateEffectiveLoadKg(
                              weightKg,
                              equipment === 'free_weights' ? weightMode : 'total',
                              equipment,
                              'both'
                            ) * reps
                          )}{' '}
                          kg
                        </span>
                      </>
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => updateBaseReps(reps - 1)}
                    aria-label="Decrease reps by 1"
                    className="min-h-[52px] min-w-[74px] px-3 rounded-2xl bg-[#1D222B] hover:bg-[#242A35] active:scale-[0.97] border border-white/[0.07] text-[#F5F7FA] font-mono font-semibold text-sm flex items-center justify-center gap-1 transition-all cursor-pointer select-none shrink-0"
                  >
                    <Minus className="w-4 h-4 text-[#949CA9]" />
                    <span>1</span>
                  </button>

                  <div className="flex-1 flex items-center justify-center">
                    {isEditingReps ? (
                      <input
                        ref={repsInputRef}
                        autoFocus
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="200"
                        value={repsDraft}
                        onChange={(e) => setRepsDraft(e.target.value)}
                        onBlur={commitRepsDraft}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRepsDraft();
                          if (e.key === 'Escape') {
                            setRepsDraft(String(reps));
                            setIsEditingReps(false);
                          }
                        }}
                        aria-label="Enter exact rep count"
                        className="w-24 text-center bg-[#0B0D10] border border-[#C8FF2E] rounded-xl py-1.5 font-mono text-3xl font-bold text-[#F5F7FA] tabular-nums focus:outline-none"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setRepsDraft(String(reps));
                          setIsEditingReps(true);
                        }}
                        className="min-h-[52px] px-6 rounded-2xl hover:bg-white/[0.04] transition-colors flex items-baseline gap-1.5 cursor-pointer"
                      >
                        <span className="font-mono text-3xl sm:text-4xl font-bold text-[#F5F7FA] tabular-nums">
                          {reps}
                        </span>
                        <span className="text-sm text-[#949CA9] font-medium">reps</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => updateBaseReps(reps + 1)}
                    aria-label="Increase reps by 1"
                    className="min-h-[52px] min-w-[74px] px-3 rounded-2xl bg-[#1D222B] hover:bg-[#242A35] active:scale-[0.97] border border-white/[0.07] text-[#F5F7FA] font-mono font-semibold text-sm flex items-center justify-center gap-1 transition-all cursor-pointer select-none shrink-0"
                  >
                    <Plus className="w-4 h-4 text-[#C8FF2E]" />
                    <span>1</span>
                  </button>
                </div>
              </div>

              {/* Post-Workout Per-Set Rep Drop-Off / Custom Breakdown */}
              {entryMode === 'post' && (
                <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-3.5 space-y-2.5 animate-fade-fast">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#F5F7FA]">
                        Per-Set Breakdown
                      </div>
                      <div className="text-[11px] text-[#656D7B]">
                        Adjust any set if reps dropped off (e.g. 10 → 9 → 8) or weight changed
                      </div>
                    </div>
                    {hasCustomizedBatchRows && (
                      <button
                        type="button"
                        onClick={resetAllBatchRowsToBase}
                        className="min-h-[36px] px-2.5 rounded-lg bg-[#1D222B] text-[11px] font-semibold text-[#C8FF2E] flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Sync All</span>
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-white/[0.06]">
                    {batchEntries.map((entry, idx) => (
                      <div
                        key={idx}
                        className="py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono text-xs font-semibold text-[#949CA9] w-11 shrink-0">
                            Set {idx + 1}
                          </span>

                          {editingBatchWeightIdx === idx ? (
                            <input
                              autoFocus
                              type="number"
                              inputMode="decimal"
                              step="0.25"
                              value={batchWeightDraft}
                              onChange={(e) => setBatchWeightDraft(e.target.value)}
                              onBlur={() => {
                                const parsed = parseFloat(batchWeightDraft.replace(',', '.'));
                                if (!Number.isNaN(parsed) && parsed >= 0) {
                                  updateBatchRow(idx, {
                                    weightKg: Math.min(500, roundKg(parsed)),
                                    customWeight: true,
                                  });
                                }
                                setEditingBatchWeightIdx(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  (e.target as HTMLInputElement).blur();
                                }
                              }}
                              className="w-20 min-h-[40px] text-center rounded-xl bg-[#15181E] border border-[#C8FF2E] font-mono text-xs font-bold text-[#F5F7FA] tabular-nums focus:outline-none"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBatchWeightIdx(idx);
                                setBatchWeightDraft(String(roundKg(entry.weightKg)));
                              }}
                              className="min-h-[40px] px-2.5 rounded-xl bg-[#15181E] hover:bg-[#1D222B] border border-white/[0.06] font-mono text-xs font-semibold text-[#F5F7FA] tabular-nums cursor-pointer"
                              title="Tap to adjust kg for this set"
                            >
                              {entry.weightKg === 0 ? 'BW' : `${roundKg(entry.weightKg)} kg`}
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateBatchRow(idx, {
                                reps: Math.max(1, entry.reps - 1),
                                customReps: true,
                              })
                            }
                            aria-label={`Decrease Set ${idx + 1} reps`}
                            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] active:scale-95 flex items-center justify-center text-[#949CA9] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>

                          <span
                            className={`font-mono text-sm font-bold w-12 text-center tabular-nums ${
                              entry.reps < reps ? 'text-amber-300' : 'text-[#F5F7FA]'
                            }`}
                          >
                            {entry.reps} <span className="text-[11px] font-normal text-[#656D7B]">r</span>
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              updateBatchRow(idx, {
                                reps: Math.min(200, entry.reps + 1),
                                customReps: true,
                              })
                            }
                            aria-label={`Increase Set ${idx + 1} reps`}
                            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] active:scale-95 flex items-center justify-center text-[#C8FF2E] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Unilateral Side-by-Side Left & Right Card */
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[#949CA9]">Unilateral L / R</span>
                  {equipment === 'free_weights' && (
                    <div className="inline-flex items-center rounded-lg bg-[#0B0D10] p-0.5 border border-white/[0.07]">
                      <button
                        type="button"
                        onClick={() => setWeightMode('per_hand')}
                        className={`min-h-[32px] px-2.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                          weightMode === 'per_hand'
                            ? 'bg-[#C8FF2E] text-[#0B0D10]'
                            : 'text-[#949CA9]'
                        }`}
                      >
                        Per Hand
                      </button>
                      <button
                        type="button"
                        onClick={() => setWeightMode('total')}
                        className={`min-h-[32px] px-2.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                          weightMode === 'total'
                            ? 'bg-[#C8FF2E] text-[#0B0D10]'
                            : 'text-[#949CA9]'
                        }`}
                      >
                        Total
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleMirrorLeftToRight}
                  className={`min-h-[48px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border whitespace-nowrap ${
                    mirroredFlash
                      ? 'bg-[#C8FF2E] text-[#0B0D10] border-[#C8FF2E]'
                      : 'bg-[#1D222B] hover:bg-[#242A35] text-[#F5F7FA] border-white/[0.08]'
                  }`}
                >
                  {mirroredFlash ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Mirrored</span>
                    </>
                  ) : (
                    <>
                      <span>Mirror L</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#C8FF2E]" />
                      <span>R</span>
                    </>
                  )}
                </button>
              </div>

              {/* Post-Workout Set Count for Unilateral */}
              {entryMode === 'post' && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[#949CA9]">Sets per Leg</span>
                  <div className="flex items-center gap-1.5">
                    {[2, 3, 4, 5].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setBatchCount(preset)}
                        className={`min-h-[40px] min-w-[40px] rounded-xl font-mono text-xs font-bold transition-all cursor-pointer border ${
                          batchEntries.length === preset
                            ? 'bg-[#C8FF2E] text-[#0B0D10] border-[#C8FF2E]'
                            : 'bg-[#0B0D10] text-[#949CA9] border-white/[0.07] hover:text-[#F5F7FA]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Side-by-side L / R Inputs */}
              <div className="grid grid-cols-2 gap-3">
                {/* Left Column */}
                <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-semibold text-[#F5F7FA]">
                      Left Leg
                    </span>
                    <span className="font-mono text-[11px] text-[#949CA9] tabular-nums">
                      {Math.round(leftWeightKg * leftReps)} kg
                    </span>
                  </div>

                  {/* Left Weight */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] text-[#656D7B]">Weight (kg)</span>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateBaseUni({ leftWeightKg: Math.max(0, roundKg(leftWeightKg - 2.5)) })
                        }
                        aria-label="Decrease left leg weight by 2.5 kg"
                        className="min-h-[48px] min-w-[44px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] active:scale-95 flex items-center justify-center text-[#949CA9] cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      {editingUniField === 'lw' ? (
                        <input
                          autoFocus
                          type="number"
                          inputMode="decimal"
                          step="0.25"
                          value={uniDraft}
                          onChange={(e) => setUniDraft(e.target.value)}
                          onBlur={commitUniEdit}
                          onKeyDown={(e) => e.key === 'Enter' && commitUniEdit()}
                          className="w-16 text-center bg-[#15181E] border border-[#C8FF2E] rounded-lg py-1 font-mono text-base font-bold text-[#F5F7FA] tabular-nums focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => startUniEdit('lw', leftWeightKg)}
                          className="min-h-[48px] flex-1 font-mono text-lg font-bold text-[#F5F7FA] tabular-nums cursor-pointer"
                        >
                          {leftWeightKg === 0 ? 'BW' : roundKg(leftWeightKg)}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          updateBaseUni({ leftWeightKg: Math.min(300, roundKg(leftWeightKg + 2.5)) })
                        }
                        aria-label="Increase left leg weight by 2.5 kg"
                        className="min-h-[48px] min-w-[44px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] active:scale-95 flex items-center justify-center text-[#C8FF2E] cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Left Reps */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] text-[#656D7B]">Reps</span>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => updateBaseUni({ leftReps: Math.max(1, leftReps - 1) })}
                        aria-label="Decrease left leg reps by 1"
                        className="min-h-[48px] min-w-[44px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] active:scale-95 flex items-center justify-center text-[#949CA9] cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      {editingUniField === 'lr' ? (
                        <input
                          autoFocus
                          type="number"
                          inputMode="numeric"
                          value={uniDraft}
                          onChange={(e) => setUniDraft(e.target.value)}
                          onBlur={commitUniEdit}
                          onKeyDown={(e) => e.key === 'Enter' && commitUniEdit()}
                          className="w-14 text-center bg-[#15181E] border border-[#C8FF2E] rounded-lg py-1 font-mono text-base font-bold text-[#F5F7FA] tabular-nums focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => startUniEdit('lr', leftReps)}
                          className="min-h-[48px] flex-1 font-mono text-lg font-bold text-[#F5F7FA] tabular-nums cursor-pointer"
                        >
                          {leftReps}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => updateBaseUni({ leftReps: Math.min(200, leftReps + 1) })}
                        aria-label="Increase left leg reps by 1"
                        className="min-h-[48px] min-w-[44px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] active:scale-95 flex items-center justify-center text-[#C8FF2E] cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Column */}
                <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-semibold text-[#F5F7FA]">
                      Right Leg
                    </span>
                    <span className="font-mono text-[11px] text-[#949CA9] tabular-nums">
                      {Math.round(rightWeightKg * rightReps)} kg
                    </span>
                  </div>

                  {/* Right Weight */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] text-[#656D7B]">Weight (kg)</span>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateBaseUni({
                            rightWeightKg: Math.max(0, roundKg(rightWeightKg - 2.5)),
                          })
                        }
                        aria-label="Decrease right leg weight by 2.5 kg"
                        className="min-h-[48px] min-w-[44px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] active:scale-95 flex items-center justify-center text-[#949CA9] cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      {editingUniField === 'rw' ? (
                        <input
                          autoFocus
                          type="number"
                          inputMode="decimal"
                          step="0.25"
                          value={uniDraft}
                          onChange={(e) => setUniDraft(e.target.value)}
                          onBlur={commitUniEdit}
                          onKeyDown={(e) => e.key === 'Enter' && commitUniEdit()}
                          className="w-16 text-center bg-[#15181E] border border-[#C8FF2E] rounded-lg py-1 font-mono text-base font-bold text-[#F5F7FA] tabular-nums focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => startUniEdit('rw', rightWeightKg)}
                          className="min-h-[48px] flex-1 font-mono text-lg font-bold text-[#F5F7FA] tabular-nums cursor-pointer"
                        >
                          {rightWeightKg === 0 ? 'BW' : roundKg(rightWeightKg)}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          updateBaseUni({
                            rightWeightKg: Math.min(300, roundKg(rightWeightKg + 2.5)),
                          })
                        }
                        aria-label="Increase right leg weight by 2.5 kg"
                        className="min-h-[48px] min-w-[44px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] active:scale-95 flex items-center justify-center text-[#C8FF2E] cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Right Reps */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] text-[#656D7B]">Reps</span>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => updateBaseUni({ rightReps: Math.max(1, rightReps - 1) })}
                        aria-label="Decrease right leg reps by 1"
                        className="min-h-[48px] min-w-[44px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] active:scale-95 flex items-center justify-center text-[#949CA9] cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      {editingUniField === 'rr' ? (
                        <input
                          autoFocus
                          type="number"
                          inputMode="numeric"
                          value={uniDraft}
                          onChange={(e) => setUniDraft(e.target.value)}
                          onBlur={commitUniEdit}
                          onKeyDown={(e) => e.key === 'Enter' && commitUniEdit()}
                          className="w-14 text-center bg-[#15181E] border border-[#C8FF2E] rounded-lg py-1 font-mono text-base font-bold text-[#F5F7FA] tabular-nums focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => startUniEdit('rr', rightReps)}
                          className="min-h-[48px] flex-1 font-mono text-lg font-bold text-[#F5F7FA] tabular-nums cursor-pointer"
                        >
                          {rightReps}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => updateBaseUni({ rightReps: Math.min(200, rightReps + 1) })}
                        aria-label="Increase right leg reps by 1"
                        className="min-h-[48px] min-w-[44px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] active:scale-95 flex items-center justify-center text-[#C8FF2E] cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Unilateral Post-Workout Per-Set Drop-Off Rows */}
              {entryMode === 'post' && (
                <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F5F7FA]">
                      Per-Set L / R Reps
                    </span>
                    {hasCustomizedBatchRows && (
                      <button
                        type="button"
                        onClick={resetAllBatchRowsToBase}
                        className="text-[11px] font-semibold text-[#C8FF2E] cursor-pointer"
                      >
                        Sync All
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {batchEntries.map((entry, idx) => (
                      <div
                        key={idx}
                        className="py-2 first:pt-1 last:pb-0 flex items-center justify-between gap-2 flex-wrap"
                      >
                        <span className="font-mono text-xs font-semibold text-[#949CA9] w-11">
                          Set {idx + 1}
                        </span>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] text-[#656D7B] mr-0.5">L</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateBatchRow(idx, {
                                  leftReps: Math.max(1, entry.leftReps - 1),
                                  customReps: true,
                                })
                              }
                              className="min-h-[40px] min-w-[36px] rounded-lg bg-[#1D222B] flex items-center justify-center text-[#949CA9] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-mono text-xs font-bold text-[#F5F7FA] w-6 text-center tabular-nums">
                              {entry.leftReps}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateBatchRow(idx, {
                                  leftReps: Math.min(200, entry.leftReps + 1),
                                  customReps: true,
                                })
                              }
                              className="min-h-[40px] min-w-[36px] rounded-lg bg-[#1D222B] flex items-center justify-center text-[#C8FF2E] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <span className="text-[11px] text-[#656D7B] mr-0.5">R</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateBatchRow(idx, {
                                  rightReps: Math.max(1, entry.rightReps - 1),
                                  customReps: true,
                                })
                              }
                              className="min-h-[40px] min-w-[36px] rounded-lg bg-[#1D222B] flex items-center justify-center text-[#949CA9] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-mono text-xs font-bold text-[#F5F7FA] w-6 text-center tabular-nums">
                              {entry.rightReps}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateBatchRow(idx, {
                                  rightReps: Math.min(200, entry.rightReps + 1),
                                  customReps: true,
                                })
                              }
                              className="min-h-[40px] min-w-[36px] rounded-lg bg-[#1D222B] flex items-center justify-center text-[#C8FF2E] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="border-t border-white/[0.06]" />

          {/* 4-Phase Tempo Selector */}
          <TempoPicker
            tempo={tempo}
            onChange={setTempo}
            reps={lateralityMode === 'both' ? reps : leftReps}
            secondaryReps={lateralityMode === 'unilateral' ? rightReps : undefined}
            onOpenPacer={entryMode === 'live' ? () => setIsPacerOpen(true) : undefined}
          />

          {/* Notes & Next-Session Progression Cue */}
          <div className="border-t border-white/[0.06] pt-4">
            {entryMode === 'post' ? (
              <NextSessionCuePicker
                cue={nextSessionCue}
                onChangeCue={setNextSessionCue}
                note={sessionNote}
                onChangeNote={setSessionNote}
              />
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setShowLiveNotes((prev) => !prev)}
                  className="w-full min-h-[44px] flex items-center justify-between text-left text-xs font-semibold text-[#949CA9] hover:text-[#F5F7FA] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#C8FF2E]" />
                    <span>
                      {nextSessionCue || sessionNote.trim()
                        ? 'Next-Session Plan & Note Added'
                        : 'Add Next-Session Plan or Note (Optional)'}
                    </span>
                  </span>
                  {showLiveNotes ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {showLiveNotes && (
                  <div className="pt-1 animate-fade-fast">
                    <NextSessionCuePicker
                      cue={nextSessionCue}
                      onChangeCue={setNextSessionCue}
                      note={sessionNote}
                      onChangeNote={setSessionNote}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Primary CTA + Repeat Last Set */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleLogCurrentSet}
            className="w-full min-h-[56px] rounded-2xl bg-[#C8FF2E] hover:bg-[#d5ff5c] active:scale-[0.98] text-[#0B0D10] font-display font-bold text-base tracking-tight flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            {loggedFlashText ? (
              <>
                <Check className="w-5 h-5 stroke-[2.5]" />
                <span>{loggedFlashText}</span>
              </>
            ) : entryMode === 'post' ? (
              <span>
                {lateralityMode === 'unilateral'
                  ? `Log ${batchEntries.length} Sets (L & R)`
                  : `Log ${batchEntries.length} ${batchEntries.length === 1 ? 'Set' : 'Sets'} · ${batchSummary.repChain}`}
              </span>
            ) : (
              <span>
                {lateralityMode === 'unilateral' ? 'Log Left & Right Sets' : 'Log Set'}
              </span>
            )}
          </button>

          {entryMode === 'live' && latestSet && (
            <button
              type="button"
              onClick={handleRepeatLastSet}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-[#15181E] hover:bg-[#1D222B] active:scale-[0.98] border border-white/[0.08] text-sm font-medium text-[#F5F7FA] flex items-center justify-between gap-3 transition-all cursor-pointer"
            >
              <span className="flex items-center gap-2 shrink-0 font-semibold">
                <Repeat className="w-4 h-4 text-[#C8FF2E]" />
                <span>Repeat Last Set</span>
              </span>
              <span className="text-xs text-[#949CA9] font-mono tabular-nums truncate">
                {latestSet.exerciseName} · {formatSetWeightLabel(latestSet)} × {latestSet.reps}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Right Column on Desktop / Below on Mobile: Today's Active Session */}
      <aside className="lg:col-span-5 space-y-3">
        <div className="rounded-3xl bg-[#15181E] border border-white/[0.07] p-4 sm:p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#F5F7FA]">
              Today&apos;s Session
            </h2>
            <div className="text-xs text-[#949CA9] font-mono tabular-nums">
              {todaySets.length} {todaySets.length === 1 ? 'set' : 'sets'}
              {todayVolume > 0 && ` · ${todayVolume.toLocaleString()} kg`}
            </div>
          </div>

          {todaySets.length === 0 ? (
            <div className="py-8 text-center space-y-1.5">
              <p className="text-sm font-medium text-[#F5F7FA]">Ready for set one</p>
              <p className="text-xs text-[#949CA9] max-w-xs mx-auto">
                Log live set-by-set with an auto rest timer, or switch to Post-Workout to log completed sets with rep drop-offs and notes.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {todaySets.map((set, index) => {
                const prs = prMap.get(set.id) ?? [];
                const setNumber = todaySets.length - index;
                const prevSet = index > 0 ? todaySets[index - 1] : null;
                const isSameBatchNote =
                  prevSet &&
                  set.batchId &&
                  prevSet.batchId === set.batchId &&
                  prevSet.note === set.note;

                return (
                  <button
                    key={set.id}
                    type="button"
                    onClick={() => onEditSet(set)}
                    className="w-full py-3.5 first:pt-1 last:pb-1 flex flex-col gap-1.5 text-left hover:bg-white/[0.02] -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                  >
                    <div className="w-full flex items-center justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-[#656D7B] tabular-nums">
                            #{setNumber}
                          </span>
                          <span className="text-sm font-semibold text-[#F5F7FA] truncate">
                            {set.exerciseName}
                          </span>
                          {prs.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C8FF2E] shrink-0">
                              <Trophy className="w-3 h-3" />
                              <span>PR</span>
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#949CA9] flex items-center gap-1.5 flex-wrap">
                          <span>{set.legPosition === 'straight' ? 'Straight' : 'Bent'}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {set.laterality === 'both'
                              ? 'Both'
                              : set.laterality === 'left'
                                ? 'Left'
                                : 'Right'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatTempo(set.tempo)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{set.tutSeconds}s</span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono text-sm font-bold text-[#F5F7FA] tabular-nums">
                          {formatSetWeightLabel(set)}
                        </div>
                        <div className="font-mono text-xs text-[#949CA9] tabular-nums">
                          × {set.reps} reps
                        </div>
                      </div>
                    </div>

                    {!isSameBatchNote && (set.nextSessionCue || set.note) && (
                      <div className="pl-6 text-xs space-y-0.5">
                        {set.nextSessionCue &&
                          (() => {
                            const meta = getNextSessionCueMeta(set.nextSessionCue);
                            const CueIcon = meta.icon;
                            return (
                              <span
                                className={`inline-flex items-center gap-1 font-semibold mr-2 ${meta.colorClass}`}
                              >
                                <CueIcon className="w-3 h-3" />
                                <span>{meta.shortLabel}</span>
                              </span>
                            );
                          })()}
                        {set.note && <span className="text-[#949CA9]">{set.note}</span>}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Add Custom Exercise Bottom Sheet */}
      {isCustomModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-fast"
          role="dialog"
          aria-modal="true"
          aria-label="Add Custom Exercise"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCustomModalOpen(false);
          }}
        >
          <form
            onSubmit={handleCreateCustomExercise}
            className="w-full sm:max-w-md bg-[#15181E] border-t sm:border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8 sm:pb-6 space-y-4 animate-sheet-up"
          >
            <div className="w-10 h-1.5 rounded-full bg-white/15 mx-auto sm:hidden" />
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#F5F7FA]">
                Add Custom Exercise
              </h2>
              <button
                type="button"
                onClick={() => setIsCustomModalOpen(false)}
                aria-label="Close"
                className="min-h-[48px] min-w-[48px] rounded-xl bg-[#1D222B] flex items-center justify-center text-[#949CA9] hover:text-[#F5F7FA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label htmlFor="custom-exercise-input" className="text-xs font-medium text-[#949CA9]">
                Exercise Name ({equipment === 'machine' ? 'Machine' : 'Free Weights'} ·{' '}
                {legPosition === 'straight' ? 'Straight-Leg' : 'Bent-Leg'})
              </label>
              <input
                id="custom-exercise-input"
                autoFocus
                type="text"
                maxLength={40}
                placeholder="e.g., Donkey Calf Machine, Hack Squat"
                value={customInputName}
                onChange={(e) => setCustomInputName(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-[#0B0D10] border border-white/10 focus:border-[#C8FF2E] text-sm text-[#F5F7FA] placeholder:text-[#656D7B] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsCustomModalOpen(false)}
                className="flex-1 min-h-[48px] rounded-2xl bg-[#1D222B] text-sm font-semibold text-[#949CA9] hover:text-[#F5F7FA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!customInputName.trim()}
                className="flex-1 min-h-[48px] rounded-2xl bg-[#C8FF2E] disabled:opacity-40 text-sm font-bold text-[#0B0D10] cursor-pointer"
              >
                Save Exercise
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Live Tempo Pacer Sheet */}
      <TempoPacerSheet
        isOpen={isPacerOpen}
        onClose={() => setIsPacerOpen(false)}
        tempo={tempo}
        targetReps={lateralityMode === 'both' ? reps : leftReps}
        audioEnabled={pacerAudioEnabled}
        onToggleAudio={onTogglePacerAudio}
        onCompleteAndLog={handleLogCurrentSet}
      />
    </div>
  );
};
