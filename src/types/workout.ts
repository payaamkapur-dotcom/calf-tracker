export type LegPosition = 'straight' | 'bent';
export type EquipmentType = 'free_weights' | 'machine';
export type Laterality = 'both' | 'left' | 'right';
export type LoggerLateralityMode = 'both' | 'unilateral';
export type WeightMode = 'per_hand' | 'total';
export type AppTab = 'log' | 'prs' | 'history';
export type NextSessionCue = 'increase' | 'stay' | 'decrease';

export interface Tempo {
  eccentric: number;
  bottomStretch: number;
  concentric: number;
  topHold: number;
}

export interface TempoPreset {
  id: string;
  label: string;
  shortLabel: string;
  tempo: Tempo;
}

export interface WorkoutSet {
  id: string;
  timestamp: string; // ISO date string
  legPosition: LegPosition;
  equipment: EquipmentType;
  exerciseName: string;
  laterality: Laterality;
  weightKg: number; // entered value (0 = bodyweight)
  weightMode: WeightMode; // relevant when equipment === 'free_weights'
  effectiveLoadKg: number; // total load carried for volume & PR comparison
  reps: number;
  tempo: Tempo;
  tutSeconds: number;
  note?: string;
  nextSessionCue?: NextSessionCue;
  batchId?: string;
  isSample?: boolean;
}

export interface CustomExercise {
  id: string;
  name: string;
  defaultEquipment: EquipmentType;
  defaultPosition: LegPosition;
}

export interface UserSettings {
  defaultRestSeconds: 60 | 90 | 120;
  restAudioEnabled: boolean;
  pacerAudioEnabled: boolean;
  hasClearedSamples: boolean;
}

export type PRType = 'heaviest' | 'volume' | 'tut';

export interface PRRecordSummary {
  set: WorkoutSet;
  metricValue: number;
  secondaryLabel: string;
}

export interface PRBucketRecords {
  heaviest: PRRecordSummary | null;
  bestVolume: PRRecordSummary | null;
  longestTut: PRRecordSummary | null;
  totalSets: number;
}

export interface UnilateralSymmetry {
  leftHeaviestKg: number | null;
  rightHeaviestKg: number | null;
  leftBestVolume: number | null;
  rightBestVolume: number | null;
  asymmetryPct: number | null; // positive = Right stronger, negative = Left stronger
  absAsymmetryPct: number | null;
  strongerSide: 'left' | 'right' | 'even' | null;
  hasEnoughData: boolean;
}

export interface PRNotification {
  id: string;
  prTypes: PRType[];
  exerciseName: string;
  bucketLabel: string;
  summaryText: string;
}

export interface ExercisePreset {
  name: string;
  equipment: EquipmentType;
  suggestedPosition: LegPosition;
}

export const DEFAULT_EXERCISES: ExercisePreset[] = [
  { name: 'Standing Machine', equipment: 'machine', suggestedPosition: 'straight' },
  { name: 'Seated Machine', equipment: 'machine', suggestedPosition: 'bent' },
  { name: 'Leg Press', equipment: 'machine', suggestedPosition: 'straight' },
  { name: 'Smith Machine', equipment: 'machine', suggestedPosition: 'straight' },
  { name: 'Dumbbell', equipment: 'free_weights', suggestedPosition: 'straight' },
  { name: 'Seated Dumbbell', equipment: 'free_weights', suggestedPosition: 'bent' },
  { name: 'Barbell Standing', equipment: 'free_weights', suggestedPosition: 'straight' },
  { name: 'Kettlebell Deficit', equipment: 'free_weights', suggestedPosition: 'straight' },
];

export const TEMPO_PRESETS: TempoPreset[] = [
  {
    id: 'strict',
    label: '3-2-1-0 Strict',
    shortLabel: '3-2-1-0',
    tempo: { eccentric: 3, bottomStretch: 2, concentric: 1, topHold: 0 },
  },
  {
    id: 'controlled',
    label: '2-1-1-1 Controlled',
    shortLabel: '2-1-1-1',
    tempo: { eccentric: 2, bottomStretch: 1, concentric: 1, topHold: 1 },
  },
  {
    id: 'eccentric',
    label: '3-0-1-0',
    shortLabel: '3-0-1-0',
    tempo: { eccentric: 3, bottomStretch: 0, concentric: 1, topHold: 0 },
  },
  {
    id: 'standard',
    label: '1-0-1-0',
    shortLabel: '1-0-1-0',
    tempo: { eccentric: 1, bottomStretch: 0, concentric: 1, topHold: 0 },
  },
];

export const DEFAULT_SETTINGS: UserSettings = {
  defaultRestSeconds: 90,
  restAudioEnabled: true,
  pacerAudioEnabled: true,
  hasClearedSamples: false,
};
