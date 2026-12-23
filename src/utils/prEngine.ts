import {
  EquipmentType,
  Laterality,
  LegPosition,
  PRBucketRecords,
  PRNotification,
  PRType,
  Tempo,
  UnilateralSymmetry,
  WeightMode,
  WorkoutSet,
} from '../types/workout';

export function formatTempo(tempo: Tempo): string {
  return `${tempo.eccentric}-${tempo.bottomStretch}-${tempo.concentric}-${tempo.topHold}`;
}

export function calculateTutSeconds(tempo: Tempo, reps: number): number {
  const perRep = tempo.eccentric + tempo.bottomStretch + tempo.concentric + tempo.topHold;
  return Math.max(0, Math.round(perRep * reps));
}

/**
 * Computes effective total load in kg:
 * - Machine: always exact entered kg.
 * - Free Weights + Per Hand + Both Legs: 2 hands holding equal dumbbells => weightKg * 2.
 * - Free Weights + Per Hand + Unilateral (L/R): typically 1 dumbbell held in working-side hand => weightKg.
 * - Free Weights + Total: exact entered kg.
 */
export function calculateEffectiveLoadKg(
  weightKg: number,
  weightMode: WeightMode,
  equipment: EquipmentType,
  laterality: Laterality
): number {
  const cleanWeight = Math.max(0, Number(weightKg) || 0);
  if (equipment === 'free_weights' && weightMode === 'per_hand' && laterality === 'both') {
    return roundKg(cleanWeight * 2);
  }
  return roundKg(cleanWeight);
}

export function roundKg(val: number): number {
  return Math.round(val * 100) / 100;
}

export function formatKg(val: number): string {
  if (val === 0) return 'BW';
  const rounded = roundKg(val);
  return Number.isInteger(rounded) ? `${rounded} kg` : `${rounded} kg`;
}

export function formatSetWeightLabel(set: WorkoutSet): string {
  if (set.weightKg === 0) return 'BW (0 kg)';
  const base = `${roundKg(set.weightKg)} kg`;
  if (set.equipment === 'free_weights' && set.weightMode === 'per_hand') {
    return `${base}/hand`;
  }
  return base;
}

export function getSetVolume(set: WorkoutSet): number {
  return roundKg(set.effectiveLoadKg * set.reps);
}

export function isStrictTempo(tempo: Tempo): boolean {
  return tempo.eccentric >= 2 && tempo.bottomStretch >= 1;
}

export function getBucketKey(legPosition: LegPosition, laterality: Laterality): string {
  return `${legPosition}:${laterality}`;
}

export function getBucketDisplayLabel(legPosition: LegPosition, laterality: Laterality): string {
  const pos = legPosition === 'straight' ? 'Straight-Leg' : 'Bent-Leg';
  const lat = laterality === 'both' ? 'Both Legs' : laterality === 'left' ? 'Left Leg' : 'Right Leg';
  return `${pos} · ${lat}`;
}

/**
 * Evaluates all sets chronologically per isolated bucket (legPosition x laterality)
 * so Straight vs Bent and Both vs Left vs Right are NEVER mixed.
 * Returns a map from set.id -> array of PR types broken when that set was performed.
 */
export function evaluateHistoricalPRs(sets: WorkoutSet[]): Map<string, PRType[]> {
  const prMap = new Map<string, PRType[]>();
  const chronological = [...sets].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  interface BucketHighs {
    maxLoad: number;
    maxLoadReps: number;
    maxVolume: number;
    maxTut: number;
    count: number;
  }

  const highsByBucket = new Map<string, BucketHighs>();

  for (const set of chronological) {
    const key = getBucketKey(set.legPosition, set.laterality);
    const current = highsByBucket.get(key) ?? {
      maxLoad: -1,
      maxLoadReps: 0,
      maxVolume: -1,
      maxTut: -1,
      count: 0,
    };

    const broken: PRType[] = [];
    const vol = getSetVolume(set);
    const strict = isStrictTempo(set.tempo);

    // Only award PR badges once there's a baseline or on the very first weighted/strict set in a bucket
    const isFirst = current.count === 0;

    // 1. Heaviest Set (weighted > 0)
    if (set.effectiveLoadKg > 0) {
      if (
        set.effectiveLoadKg > current.maxLoad ||
        (set.effectiveLoadKg === current.maxLoad && set.reps > current.maxLoadReps)
      ) {
        if (!isFirst && current.maxLoad > 0) {
          broken.push('heaviest');
        }
        current.maxLoad = set.effectiveLoadKg;
        current.maxLoadReps = set.reps;
      }
    }

    // 2. Best Estimated Volume Set
    if (vol > 0 && vol > current.maxVolume) {
      if (!isFirst && current.maxVolume > 0) {
        broken.push('volume');
      }
      current.maxVolume = vol;
    }

    // 3. Longest Strict-Tempo / TUT Set
    if (set.tutSeconds > 0 && strict && set.tutSeconds > current.maxTut) {
      if (!isFirst && current.maxTut > 0) {
        broken.push('tut');
      }
      current.maxTut = set.tutSeconds;
    }

    current.count += 1;
    highsByBucket.set(key, current);

    if (broken.length > 0) {
      prMap.set(set.id, broken);
    }
  }

  return prMap;
}

/**
 * Computes all-time hero records for a specific isolated bucket (legPosition x laterality).
 */
export function computeBucketRecords(
  sets: WorkoutSet[],
  legPosition: LegPosition,
  laterality: Laterality
): PRBucketRecords {
  const bucketSets = sets.filter(
    (s) => s.legPosition === legPosition && s.laterality === laterality
  );

  if (bucketSets.length === 0) {
    return {
      heaviest: null,
      bestVolume: null,
      longestTut: null,
      totalSets: 0,
    };
  }

  let heaviestSet: WorkoutSet | null = null;
  let bestVolumeSet: WorkoutSet | null = null;
  let longestStrictTutSet: WorkoutSet | null = null;
  let longestAnyTutSet: WorkoutSet | null = null;

  for (const s of bucketSets) {
    // Heaviest (prefer highest effective load, tie-break by reps, then newer)
    if (s.effectiveLoadKg > 0) {
      if (
        !heaviestSet ||
        s.effectiveLoadKg > heaviestSet.effectiveLoadKg ||
        (s.effectiveLoadKg === heaviestSet.effectiveLoadKg && s.reps > heaviestSet.reps)
      ) {
        heaviestSet = s;
      }
    }

    // Best Volume
    const vol = getSetVolume(s);
    if (vol > 0) {
      if (!bestVolumeSet || vol > getSetVolume(bestVolumeSet)) {
        bestVolumeSet = s;
      }
    }

    // Longest Strict-Tempo TUT (fallback to longest TUT if no strict sets exist)
    if (isStrictTempo(s.tempo)) {
      if (!longestStrictTutSet || s.tutSeconds > longestStrictTutSet.tutSeconds) {
        longestStrictTutSet = s;
      }
    }
    if (!longestAnyTutSet || s.tutSeconds > longestAnyTutSet.tutSeconds) {
      longestAnyTutSet = s;
    }
  }

  const tutWinner = longestStrictTutSet ?? longestAnyTutSet;

  return {
    heaviest: heaviestSet
      ? {
          set: heaviestSet,
          metricValue: heaviestSet.effectiveLoadKg,
          secondaryLabel: `${formatSetWeightLabel(heaviestSet)} × ${heaviestSet.reps} reps`,
        }
      : null,
    bestVolume: bestVolumeSet
      ? {
          set: bestVolumeSet,
          metricValue: getSetVolume(bestVolumeSet),
          secondaryLabel: `${formatSetWeightLabel(bestVolumeSet)} × ${bestVolumeSet.reps} reps`,
        }
      : null,
    longestTut: tutWinner
      ? {
          set: tutWinner,
          metricValue: tutWinner.tutSeconds,
          secondaryLabel: `${formatTempo(tutWinner.tempo)} · ${formatSetWeightLabel(tutWinner)} × ${tutWinner.reps}`,
        }
      : null,
    totalSets: bucketSets.length,
  };
}

/**
 * Compares Left vs Right unilateral PRs for a given leg position.
 */
export function computeUnilateralSymmetry(
  sets: WorkoutSet[],
  legPosition: LegPosition
): UnilateralSymmetry {
  const leftRecords = computeBucketRecords(sets, legPosition, 'left');
  const rightRecords = computeBucketRecords(sets, legPosition, 'right');

  const leftHeaviestKg = leftRecords.heaviest?.metricValue ?? null;
  const rightHeaviestKg = rightRecords.heaviest?.metricValue ?? null;
  const leftBestVolume = leftRecords.bestVolume?.metricValue ?? null;
  const rightBestVolume = rightRecords.bestVolume?.metricValue ?? null;

  if (leftBestVolume === null || rightBestVolume === null || (leftBestVolume === 0 && rightBestVolume === 0)) {
    return {
      leftHeaviestKg,
      rightHeaviestKg,
      leftBestVolume,
      rightBestVolume,
      asymmetryPct: null,
      absAsymmetryPct: null,
      strongerSide: null,
      hasEnoughData: false,
    };
  }

  const maxVol = Math.max(leftBestVolume, rightBestVolume);
  const diff = rightBestVolume - leftBestVolume;
  const asymmetryPct = maxVol > 0 ? Math.round((diff / maxVol) * 1000) / 10 : 0;
  const absAsymmetryPct = Math.abs(asymmetryPct);

  let strongerSide: 'left' | 'right' | 'even' = 'even';
  if (absAsymmetryPct >= 0.5) {
    strongerSide = diff > 0 ? 'right' : 'left';
  }

  return {
    leftHeaviestKg,
    rightHeaviestKg,
    leftBestVolume,
    rightBestVolume,
    asymmetryPct,
    absAsymmetryPct,
    strongerSide,
    hasEnoughData: true,
  };
}

export interface BalanceOverviewData {
  totalSets: number;
  straightSets: number;
  bentSets: number;
  straightPct: number;
  bentPct: number;
  freeWeightSets: number;
  machineSets: number;
  freeWeightPct: number;
  machinePct: number;
}

export function computeBalanceOverview(sets: WorkoutSet[], days: 7 | 30): BalanceOverviewData {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const filtered = sets.filter((s) => new Date(s.timestamp).getTime() >= cutoff);
  const totalSets = filtered.length;

  if (totalSets === 0) {
    return {
      totalSets: 0,
      straightSets: 0,
      bentSets: 0,
      straightPct: 50,
      bentPct: 50,
      freeWeightSets: 0,
      machineSets: 0,
      freeWeightPct: 50,
      machinePct: 50,
    };
  }

  const straightSets = filtered.filter((s) => s.legPosition === 'straight').length;
  const bentSets = totalSets - straightSets;
  const freeWeightSets = filtered.filter((s) => s.equipment === 'free_weights').length;
  const machineSets = totalSets - freeWeightSets;

  const straightPct = Math.round((straightSets / totalSets) * 100);
  const bentPct = 100 - straightPct;
  const freeWeightPct = Math.round((freeWeightSets / totalSets) * 100);
  const machinePct = 100 - freeWeightPct;

  return {
    totalSets,
    straightSets,
    bentSets,
    straightPct,
    bentPct,
    freeWeightSets,
    machineSets,
    freeWeightPct,
    machinePct,
  };
}

/**
 * Checks if newly logged set(s) beat all-time records in their respective isolated buckets.
 */
export function detectNewPRs(
  previousSets: WorkoutSet[],
  newlyAddedSets: WorkoutSet[]
): PRNotification | null {
  const brokenTypes = new Set<PRType>();
  let primarySet: WorkoutSet | null = null;

  for (const newSet of newlyAddedSets) {
    const prior = computeBucketRecords(previousSets, newSet.legPosition, newSet.laterality);
    if (prior.totalSets === 0) continue;

    let hit = false;

    if (
      newSet.effectiveLoadKg > 0 &&
      prior.heaviest &&
      (newSet.effectiveLoadKg > prior.heaviest.metricValue ||
        (newSet.effectiveLoadKg === prior.heaviest.metricValue &&
          newSet.reps > prior.heaviest.set.reps))
    ) {
      brokenTypes.add('heaviest');
      hit = true;
    }

    const newVol = getSetVolume(newSet);
    if (newVol > 0 && prior.bestVolume && newVol > prior.bestVolume.metricValue) {
      brokenTypes.add('volume');
      hit = true;
    }

    if (
      isStrictTempo(newSet.tempo) &&
      prior.longestTut &&
      newSet.tutSeconds > prior.longestTut.metricValue
    ) {
      brokenTypes.add('tut');
      hit = true;
    }

    if (hit && !primarySet) {
      primarySet = newSet;
    }
  }

  if (!primarySet || brokenTypes.size === 0) return null;

  const typesArray = Array.from(brokenTypes);
  const labelParts = typesArray.map((t) =>
    t === 'heaviest' ? 'Heaviest Set' : t === 'volume' ? 'Best Volume' : 'Longest Strict TUT'
  );

  return {
    id: primarySet.id,
    prTypes: typesArray,
    exerciseName: primarySet.exerciseName,
    bucketLabel: getBucketDisplayLabel(primarySet.legPosition, primarySet.laterality),
    summaryText: `${labelParts.join(' + ')} · ${formatSetWeightLabel(primarySet)} × ${primarySet.reps}`,
  };
}
