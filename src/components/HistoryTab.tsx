import React, { useMemo, useState } from 'react';
import { ChevronRight, Trophy } from 'lucide-react';
import { PRType, WorkoutSet } from '../types/workout';
import { formatSetWeightLabel, formatTempo, getSetVolume } from '../utils/prEngine';
import { getNextSessionCueMeta } from './NextSessionCuePicker';

interface HistoryTabProps {
  sets: WorkoutSet[];
  prMap: Map<string, PRType[]>;
  onEditSet: (set: WorkoutSet) => void;
}

type HistoryFilter = 'all' | 'straight' | 'bent' | 'prs';

interface DateGroup {
  dateKey: string;
  title: string;
  sets: WorkoutSet[];
  totalVolume: number;
  straightCount: number;
  bentCount: number;
}

function getDateHeading(date: Date): string {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatPRTag(types: PRType[]): string {
  if (types.includes('heaviest')) return 'Heaviest PR';
  if (types.includes('volume')) return 'Volume PR';
  return 'TUT PR';
}

export const HistoryTab: React.FC<HistoryTabProps> = ({
  sets,
  prMap,
  onEditSet,
}) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const filteredSets = useMemo(() => {
    return sets.filter((s) => {
      if (filter === 'straight') return s.legPosition === 'straight';
      if (filter === 'bent') return s.legPosition === 'bent';
      if (filter === 'prs') return (prMap.get(s.id)?.length ?? 0) > 0;
      return true;
    });
  }, [sets, filter, prMap]);

  const groups = useMemo<DateGroup[]>(() => {
    const map = new Map<string, WorkoutSet[]>();
    const sorted = [...filteredSets].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    for (const s of sorted) {
      const d = new Date(s.timestamp);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
    }

    return Array.from(map.entries()).map(([dateKey, daySets]) => {
      const date = new Date(daySets[0].timestamp);
      const totalVolume = Math.round(daySets.reduce((acc, s) => acc + getSetVolume(s), 0));
      const straightCount = daySets.filter((s) => s.legPosition === 'straight').length;
      const bentCount = daySets.length - straightCount;
      return {
        dateKey,
        title: getDateHeading(date),
        sets: daySets,
        totalVolume,
        straightCount,
        bentCount,
      };
    });
  }, [filteredSets]);

  return (
    <div className="space-y-5">
      {/* Header Row with Filter Chips */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#F5F7FA]">
            Workout History
          </h2>
          <p className="text-xs text-[#949CA9]">
            Tap any set card to edit load, reps, tempo, or delete
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'straight', label: 'Straight-Leg' },
              { key: 'bent', label: 'Bent-Leg' },
              { key: 'prs', label: 'PRs Only' },
            ] as const
          ).map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setFilter(chip.key)}
              className={`min-h-[48px] px-3.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                filter === chip.key
                  ? 'bg-[#C8FF2E] text-[#0B0D10] border-[#C8FF2E]'
                  : 'bg-[#15181E] text-[#949CA9] border-white/[0.07] hover:text-[#F5F7FA]'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chronological Session Cards */}
      {groups.length === 0 ? (
        <div className="rounded-3xl bg-[#15181E] border border-white/[0.07] py-14 px-6 text-center space-y-2">
          <p className="font-display text-base font-semibold text-[#F5F7FA]">
            {sets.length === 0 ? 'No sets logged yet' : 'No sets match this filter'}
          </p>
          <p className="text-xs text-[#949CA9] max-w-xs mx-auto">
            {sets.length === 0
              ? 'Head to the Log tab to record your first calf raise set.'
              : 'Try switching back to All to inspect your full workout log.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {groups.map((group) => (
            <section
              key={group.dateKey}
              className="rounded-3xl bg-[#15181E] border border-white/[0.07] p-4 sm:p-5 space-y-3"
            >
              {/* Date Session Header */}
              <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-white/[0.06]">
                <h3 className="font-display text-base font-bold text-[#F5F7FA]">
                  {group.title}
                </h3>
                <div className="text-xs text-[#949CA9] font-mono tabular-nums flex items-center gap-1.5">
                  <span>{group.sets.length} sets</span>
                  <span aria-hidden="true">·</span>
                  <span>{group.totalVolume.toLocaleString()} kg</span>
                </div>
              </div>

              {/* Clean Session Set Rows */}
              <div className="divide-y divide-white/[0.06]">
                {group.sets.map((set, idx) => {
                  const prs = prMap.get(set.id) ?? [];
                  const prevSet = idx > 0 ? group.sets[idx - 1] : null;
                  const isDuplicateBatchNote =
                    Boolean(prevSet) &&
                    Boolean(set.batchId) &&
                    prevSet?.batchId === set.batchId &&
                    prevSet?.note === set.note &&
                    prevSet?.nextSessionCue === set.nextSessionCue;

                  return (
                    <button
                      key={set.id}
                      type="button"
                      onClick={() => onEditSet(set)}
                      className="w-full min-h-[64px] py-3 first:pt-1 last:pb-1 -mx-2 px-2 rounded-xl hover:bg-white/[0.03] active:bg-white/[0.05] transition-colors flex flex-col gap-1.5 text-left cursor-pointer"
                    >
                      <div className="w-full flex items-center justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-[#F5F7FA] truncate">
                              {set.exerciseName}
                            </span>
                            {prs.length > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C8FF2E]/15 text-[#C8FF2E] text-[11px] font-bold shrink-0">
                                <Trophy className="w-3 h-3" />
                                <span>{formatPRTag(prs)}</span>
                              </span>
                            )}
                          </div>

                          {/* Unboxed clean inline metadata */}
                          <div className="text-xs text-[#949CA9] flex items-center gap-1.5 flex-wrap">
                            <span>{set.legPosition === 'straight' ? 'Straight-Leg' : 'Bent-Leg'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{set.equipment === 'machine' ? 'Machine' : 'Free Wt'}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {set.laterality === 'both'
                                ? 'Both'
                                : set.laterality === 'left'
                                  ? 'Left'
                                  : 'Right'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatTempo(set.tempo)} ({set.tutSeconds}s)
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <div className="font-mono text-sm font-bold text-[#F5F7FA] tabular-nums">
                              {formatSetWeightLabel(set)}
                            </div>
                            <div className="font-mono text-xs text-[#949CA9] tabular-nums">
                              × {set.reps} reps
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#656D7B]" />
                        </div>
                      </div>

                      {!isDuplicateBatchNote && (set.nextSessionCue || set.note) && (
                        <div className="text-xs leading-relaxed flex items-start gap-2 flex-wrap pt-0.5">
                          {set.nextSessionCue &&
                            (() => {
                              const meta = getNextSessionCueMeta(set.nextSessionCue);
                              const CueIcon = meta.icon;
                              return (
                                <span
                                  className={`inline-flex items-center gap-1 font-semibold shrink-0 ${meta.colorClass}`}
                                >
                                  <CueIcon className="w-3.5 h-3.5" />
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
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
