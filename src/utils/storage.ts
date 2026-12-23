import {
  CustomExercise,
  DEFAULT_SETTINGS,
  EquipmentType,
  Laterality,
  LegPosition,
  NextSessionCue,
  Tempo,
  UserSettings,
  WeightMode,
  WorkoutSet,
} from '../types/workout';
import { calculateEffectiveLoadKg, calculateTutSeconds } from './prEngine';

const SETS_KEY = 'soleus_workout_sets_v1';
const CUSTOM_EXERCISES_KEY = 'soleus_custom_exercises_v1';
const SETTINGS_KEY = 'soleus_user_settings_v1';

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `set_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function makeSampleSet(
  daysAgo: number,
  hourOffset: number,
  minuteOffset: number,
  legPosition: LegPosition,
  equipment: EquipmentType,
  exerciseName: string,
  laterality: Laterality,
  weightKg: number,
  weightMode: WeightMode,
  reps: number,
  tempo: Tempo,
  note?: string,
  nextSessionCue?: NextSessionCue
): WorkoutSet {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(9 + hourOffset, minuteOffset, 0, 0);

  return {
    id: `sample_${daysAgo}_${hourOffset}_${minuteOffset}_${laterality}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: date.toISOString(),
    legPosition,
    equipment,
    exerciseName,
    laterality,
    weightKg,
    weightMode,
    effectiveLoadKg: calculateEffectiveLoadKg(weightKg, weightMode, equipment, laterality),
    reps,
    tempo,
    tutSeconds: calculateTutSeconds(tempo, reps),
    note,
    nextSessionCue,
    isSample: true,
  };
}

/**
 * Generates ~18 days of realistic, progressive calf training sessions across
 * Straight-Leg & Bent-Leg, Free Weights & Machine, Both & Unilateral (L/R),
 * and strict tempos so PR Wall, Symmetry Bar, Balance Overview, and Trend Charts
 * look genuinely alive immediately on first launch.
 */
export function generateSampleSets(): WorkoutSet[] {
  const strict: Tempo = { eccentric: 3, bottomStretch: 2, concentric: 1, topHold: 0 };
  const controlled: Tempo = { eccentric: 2, bottomStretch: 1, concentric: 1, topHold: 1 };
  const slowEcc: Tempo = { eccentric: 3, bottomStretch: 0, concentric: 1, topHold: 0 };

  const sets: WorkoutSet[] = [
    // 18 days ago — Straight Machine + Bent Seated
    makeSampleSet(18, 0, 10, 'straight', 'machine', 'Standing Machine', 'both', 55, 'total', 12, strict),
    makeSampleSet(18, 0, 14, 'straight', 'machine', 'Standing Machine', 'both', 60, 'total', 10, strict),
    makeSampleSet(18, 0, 22, 'bent', 'machine', 'Seated Machine', 'both', 35, 'total', 14, controlled),
    makeSampleSet(18, 0, 26, 'bent', 'machine', 'Seated Machine', 'both', 37.5, 'total', 12, strict),

    // 15 days ago — Unilateral Dumbbell Straight + Bent Seated DB
    makeSampleSet(15, 8, 5, 'straight', 'free_weights', 'Dumbbell', 'left', 15, 'per_hand', 11, strict),
    makeSampleSet(15, 8, 6, 'straight', 'free_weights', 'Dumbbell', 'right', 15, 'per_hand', 12, strict),
    makeSampleSet(15, 8, 11, 'straight', 'free_weights', 'Dumbbell', 'left', 17.5, 'per_hand', 9, strict),
    makeSampleSet(15, 8, 12, 'straight', 'free_weights', 'Dumbbell', 'right', 17.5, 'per_hand', 10, strict),
    makeSampleSet(15, 8, 20, 'bent', 'free_weights', 'Seated Dumbbell', 'both', 20, 'per_hand', 14, controlled),

    // 12 days ago — Heavy Leg Press + Seated Machine
    makeSampleSet(12, 1, 10, 'straight', 'machine', 'Leg Press', 'both', 90, 'total', 12, slowEcc),
    makeSampleSet(12, 1, 15, 'straight', 'machine', 'Leg Press', 'both', 95, 'total', 11, strict),
    makeSampleSet(12, 1, 22, 'bent', 'machine', 'Seated Machine', 'both', 40, 'total', 13, strict),
    makeSampleSet(12, 1, 26, 'bent', 'machine', 'Seated Machine', 'both', 42.5, 'total', 11, strict),

    // 9 days ago — Smith Machine + Unilateral Seated Machine
    makeSampleSet(9, 7, 12, 'straight', 'machine', 'Smith Machine', 'both', 70, 'total', 12, strict),
    makeSampleSet(9, 7, 17, 'straight', 'machine', 'Smith Machine', 'both', 75, 'total', 10, strict),
    makeSampleSet(9, 7, 25, 'bent', 'machine', 'Seated Machine', 'left', 20, 'total', 12, controlled),
    makeSampleSet(9, 7, 26, 'bent', 'machine', 'Seated Machine', 'right', 20, 'total', 13, controlled),

    // 6 days ago — Standing Machine PR Push + Unilateral Dumbbell
    makeSampleSet(6, 0, 15, 'straight', 'machine', 'Standing Machine', 'both', 65, 'total', 12, strict),
    makeSampleSet(
      6,
      0,
      20,
      'straight',
      'machine',
      'Standing Machine',
      'both',
      72.5,
      'total',
      10,
      strict,
      'Deep stretch held well on all 10 reps — ready for 75 kg next session.',
      'increase'
    ),
    makeSampleSet(6, 0, 27, 'straight', 'free_weights', 'Dumbbell', 'left', 17.5, 'per_hand', 11, strict),
    makeSampleSet(6, 0, 28, 'straight', 'free_weights', 'Dumbbell', 'right', 20, 'per_hand', 10, strict),
    makeSampleSet(6, 0, 35, 'bent', 'free_weights', 'Seated Dumbbell', 'both', 22.5, 'per_hand', 13, strict),

    // 3 days ago — Leg Press + Seated Machine Strict TUT
    makeSampleSet(3, 9, 10, 'straight', 'machine', 'Leg Press', 'both', 100, 'total', 12, strict),
    makeSampleSet(3, 9, 15, 'straight', 'machine', 'Leg Press', 'both', 105, 'total', 10, controlled),
    makeSampleSet(3, 9, 22, 'bent', 'machine', 'Seated Machine', 'both', 45, 'total', 12, strict),
    makeSampleSet(
      3,
      9,
      27,
      'bent',
      'machine',
      'Seated Machine',
      'both',
      45,
      'total',
      14,
      controlled,
      'Last 2 reps burned — stick at 45 kg until 3×14 feels crisp.',
      'stay'
    ),

    // 1 day ago — Fresh Unilateral + Seated Soleus Focus
    makeSampleSet(1, 2, 10, 'straight', 'free_weights', 'Dumbbell', 'left', 20, 'per_hand', 10, strict),
    makeSampleSet(1, 2, 11, 'straight', 'free_weights', 'Dumbbell', 'right', 20, 'per_hand', 11, strict),
    makeSampleSet(1, 2, 18, 'bent', 'machine', 'Seated Machine', 'left', 22.5, 'total', 12, strict),
    makeSampleSet(1, 2, 19, 'bent', 'machine', 'Seated Machine', 'right', 22.5, 'total', 13, strict),
  ];

  return sets.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      defaultRestSeconds:
        parsed.defaultRestSeconds === 60 ||
        parsed.defaultRestSeconds === 90 ||
        parsed.defaultRestSeconds === 120
          ? parsed.defaultRestSeconds
          : DEFAULT_SETTINGS.defaultRestSeconds,
      restAudioEnabled:
        typeof parsed.restAudioEnabled === 'boolean'
          ? parsed.restAudioEnabled
          : DEFAULT_SETTINGS.restAudioEnabled,
      pacerAudioEnabled:
        typeof parsed.pacerAudioEnabled === 'boolean'
          ? parsed.pacerAudioEnabled
          : DEFAULT_SETTINGS.pacerAudioEnabled,
      hasClearedSamples: Boolean(parsed.hasClearedSamples),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function loadWorkoutSets(settings: UserSettings): WorkoutSet[] {
  try {
    const raw = localStorage.getItem(SETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // fall through
  }

  if (!settings.hasClearedSamples) {
    const seeded = generateSampleSets();
    saveWorkoutSets(seeded);
    return seeded;
  }

  return [];
}

export function saveWorkoutSets(sets: WorkoutSet[]): void {
  try {
    localStorage.setItem(SETS_KEY, JSON.stringify(sets));
  } catch {
    // ignore quota errors
  }
}

export function loadCustomExercises(): CustomExercise[] {
  try {
    const raw = localStorage.getItem(CUSTOM_EXERCISES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomExercises(exercises: CustomExercise[]): void {
  try {
    localStorage.setItem(CUSTOM_EXERCISES_KEY, JSON.stringify(exercises));
  } catch {
    // ignore quota errors
  }
}

/**
 * Export full backup to formatted JSON string.
 */
export function exportBackupJSON(sets: WorkoutSet[], customExercises: CustomExercise[]): string {
  return JSON.stringify(
    {
      app: 'Soleus Calf Raises Tracker',
      version: 1,
      exportedAt: new Date().toISOString(),
      sets,
      customExercises,
    },
    null,
    2
  );
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Export sets as RFC-4180 CSV.
 */
export function exportSetsCSV(sets: WorkoutSet[]): string {
  const headers = [
    'id',
    'timestamp',
    'legPosition',
    'equipment',
    'exerciseName',
    'laterality',
    'weightKg',
    'weightMode',
    'effectiveLoadKg',
    'reps',
    'tempoEccentric',
    'tempoBottomStretch',
    'tempoConcentric',
    'tempoTopHold',
    'tutSeconds',
    'nextSessionCue',
    'note',
    'isSample',
  ];

  const rows = sets.map((s) =>
    [
      s.id,
      s.timestamp,
      s.legPosition,
      s.equipment,
      s.exerciseName,
      s.laterality,
      s.weightKg,
      s.weightMode,
      s.effectiveLoadKg,
      s.reps,
      s.tempo.eccentric,
      s.tempo.bottomStretch,
      s.tempo.concentric,
      s.tempo.topHold,
      s.tutSeconds,
      s.nextSessionCue ?? '',
      s.note ?? '',
      Boolean(s.isSample),
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function sanitizeImportedSet(raw: Record<string, unknown>): WorkoutSet | null {
  const legPosition: LegPosition = raw.legPosition === 'bent' ? 'bent' : 'straight';
  const equipment: EquipmentType = raw.equipment === 'free_weights' ? 'free_weights' : 'machine';
  const laterality: Laterality =
    raw.laterality === 'left' || raw.laterality === 'right' ? raw.laterality : 'both';
  const weightMode: WeightMode = raw.weightMode === 'per_hand' ? 'per_hand' : 'total';
  const exerciseName = String(raw.exerciseName ?? '').trim();
  const weightKg = Number(raw.weightKg);
  const reps = Math.round(Number(raw.reps));

  if (!exerciseName || Number.isNaN(weightKg) || weightKg < 0 || Number.isNaN(reps) || reps < 1) {
    return null;
  }

  let tempo: Tempo = { eccentric: 3, bottomStretch: 2, concentric: 1, topHold: 0 };
  if (raw.tempo && typeof raw.tempo === 'object') {
    const t = raw.tempo as Record<string, unknown>;
    tempo = {
      eccentric: Math.max(0, Math.round(Number(t.eccentric) || 0)),
      bottomStretch: Math.max(0, Math.round(Number(t.bottomStretch) || 0)),
      concentric: Math.max(0, Math.round(Number(t.concentric) || 0)),
      topHold: Math.max(0, Math.round(Number(t.topHold) || 0)),
    };
  } else if (raw.tempoEccentric !== undefined) {
    tempo = {
      eccentric: Math.max(0, Math.round(Number(raw.tempoEccentric) || 0)),
      bottomStretch: Math.max(0, Math.round(Number(raw.tempoBottomStretch) || 0)),
      concentric: Math.max(0, Math.round(Number(raw.tempoConcentric) || 0)),
      topHold: Math.max(0, Math.round(Number(raw.tempoTopHold) || 0)),
    };
  }

  const timestamp =
    typeof raw.timestamp === 'string' && !Number.isNaN(Date.parse(raw.timestamp))
      ? raw.timestamp
      : new Date().toISOString();

  const rawCue = String(raw.nextSessionCue ?? '').trim();
  const nextSessionCue: NextSessionCue | undefined =
    rawCue === 'increase' || rawCue === 'stay' || rawCue === 'decrease'
      ? rawCue
      : undefined;
  const cleanedNote = typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim() : undefined;

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : createId(),
    timestamp,
    legPosition,
    equipment,
    exerciseName,
    laterality,
    weightKg,
    weightMode,
    effectiveLoadKg: calculateEffectiveLoadKg(weightKg, weightMode, equipment, laterality),
    reps,
    tempo,
    tutSeconds: calculateTutSeconds(tempo, reps),
    note: cleanedNote,
    nextSessionCue,
    isSample: raw.isSample === true || raw.isSample === 'true',
  };
}

export interface ParsedImportResult {
  sets: WorkoutSet[];
  customExercises: CustomExercise[];
  format: 'json' | 'csv';
}

export function parseBackupFile(content: string, filename: string): ParsedImportResult {
  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error('The uploaded file is empty.');
  }

  const looksLikeJson = filename.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[');

  if (looksLikeJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Invalid JSON format. Please upload a valid Soleus JSON backup.');
    }

    const rawSets = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { sets?: unknown }).sets)
        ? (parsed as { sets: unknown[] }).sets
        : null;

    if (!rawSets) {
      throw new Error('Could not find a workout sets array in this JSON file.');
    }

    const validSets = rawSets
      .map((item) => (item && typeof item === 'object' ? sanitizeImportedSet(item as Record<string, unknown>) : null))
      .filter((s): s is WorkoutSet => s !== null);

    if (validSets.length === 0) {
      throw new Error('No valid calf raise sets were found in this JSON file.');
    }

    const rawCustom =
      parsed && typeof parsed === 'object' && Array.isArray((parsed as { customExercises?: unknown }).customExercises)
        ? (parsed as { customExercises: CustomExercise[] }).customExercises.filter(
            (e) => e && typeof e.name === 'string' && e.name.trim().length > 0
          )
        : [];

    return { sets: validSets, customExercises: rawCustom, format: 'json' };
  }

  // CSV parsing
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('CSV file must include a header row and at least one set.');
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  const sets: WorkoutSet[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const rowObj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      rowObj[h] = cols[idx] ?? '';
    });
    const clean = sanitizeImportedSet(rowObj);
    if (clean) sets.push(clean);
  }

  if (sets.length === 0) {
    throw new Error('No valid workout rows found in this CSV file.');
  }

  return { sets, customExercises: [], format: 'csv' };
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
