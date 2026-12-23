import React, { useMemo, useState } from 'react';
import { Award, Clock, Flame, Scale } from 'lucide-react';
import { EquipmentType, Laterality, LegPosition, WorkoutSet } from '../types/workout';
import {
  computeBalanceOverview,
  computeBucketRecords,
  computeUnilateralSymmetry,
  getSetVolume,
  roundKg,
} from '../utils/prEngine';
import { TrendChart, TrendMetric, TrendPoint } from './TrendChart';

interface PRsTabProps {
  sets: WorkoutSet[];
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const PRsTab: React.FC<PRsTabProps> = ({ sets }) => {
  // Isolated PR Wall Filters (never mix Straight vs Bent or Both vs Left vs Right)
  const [prPosition, setPrPosition] = useState<LegPosition>('straight');
  const [prLaterality, setPrLaterality] = useState<Laterality>('both');

  // Balance Overview Range
  const [balanceDays, setBalanceDays] = useState<7 | 30>(30);

  // Trend Chart Filters
  const [chartPosition, setChartPosition] = useState<LegPosition>('straight');
  const [chartEquipment, setChartEquipment] = useState<'all' | EquipmentType>('all');
  const [chartLaterality, setChartLaterality] = useState<Laterality>('both');
  const [chartMetric, setChartMetric] = useState<TrendMetric>('weight');

  const records = useMemo(
    () => computeBucketRecords(sets, prPosition, prLaterality),
    [sets, prPosition, prLaterality]
  );

  const symmetry = useMemo(
    () => computeUnilateralSymmetry(sets, prPosition),
    [sets, prPosition]
  );

  const balance = useMemo(
    () => computeBalanceOverview(sets, balanceDays),
    [sets, balanceDays]
  );

  // Build trend points grouped by calendar date (best set per day for the chosen metric)
  const trendPoints = useMemo<TrendPoint[]>(() => {
    const filtered = sets.filter((s) => {
      if (s.legPosition !== chartPosition) return false;
      if (s.laterality !== chartLaterality) return false;
      if (chartEquipment !== 'all' && s.equipment !== chartEquipment) return false;
      return true;
    });

    const byDay = new Map<string, { ts: number; bestVal: number; bestSet: WorkoutSet }>();

    for (const s of filtered) {
      const d = new Date(s.timestamp);
      const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const val =
        chartMetric === 'weight'
          ? s.effectiveLoadKg
          : chartMetric === 'volume'
            ? getSetVolume(s)
            : s.tutSeconds;

      const existing = byDay.get(dayKey);
      if (!existing || val > existing.bestVal) {
        byDay.set(dayKey, { ts: d.getTime(), bestVal: val, bestSet: s });
      }
    }

    return Array.from(byDay.entries())
      .sort((a, b) => a[1].ts - b[1].ts)
      .map(([dateKey, entry]) => ({
        dateKey,
        dateLabel: formatShortDate(entry.bestSet.timestamp),
        value: entry.bestVal,
        bestSet: entry.bestSet,
      }));
  }, [sets, chartPosition, chartEquipment, chartLaterality, chartMetric]);

  // SVG Ring math for Straight vs Bent split
  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const straightDash = (balance.straightPct / 100) * ringCircumference;

  // Left vs Right symmetry bar proportion
  const totalLrVol = (symmetry.leftBestVolume ?? 0) + (symmetry.rightBestVolume ?? 0);
  const leftBarPct =
    totalLrVol > 0 && symmetry.leftBestVolume !== null
      ? Math.round((symmetry.leftBestVolume / totalLrVol) * 100)
      : 50;
  const rightBarPct = 100 - leftBarPct;

  return (
    <div className="space-y-6">
      {/* Section 1: Hero Personal Records Wall */}
      <section className="rounded-3xl bg-[#15181E] border border-white/[0.07] p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F5F7FA]">
              Personal Records Wall
            </h2>
            <p className="text-xs text-[#949CA9]">
              Strict isolated buckets — Straight vs. Bent and Both vs. Left vs. Right are never mixed.
            </p>
          </div>
          <span className="font-mono text-xs text-[#949CA9] tabular-nums">
            {records.totalSets} {records.totalSets === 1 ? 'set' : 'sets'} in bucket
          </span>
        </div>

        {/* Strict Bucket Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#0B0D10] border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setPrPosition('straight')}
              className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                prPosition === 'straight'
                  ? 'bg-[#C8FF2E] text-[#0B0D10]'
                  : 'text-[#949CA9] hover:text-[#F5F7FA]'
              }`}
            >
              Straight-Leg
            </button>
            <button
              type="button"
              onClick={() => setPrPosition('bent')}
              className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                prPosition === 'bent'
                  ? 'bg-[#C8FF2E] text-[#0B0D10]'
                  : 'text-[#949CA9] hover:text-[#F5F7FA]'
              }`}
            >
              Bent-Leg
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#0B0D10] border border-white/[0.06]">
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
                onClick={() => setPrLaterality(opt.key)}
                className={`min-h-[48px] px-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  prLaterality === opt.key
                    ? 'bg-[#1D222B] text-[#F5F7FA] border border-white/15'
                    : 'text-[#949CA9] hover:text-[#F5F7FA] border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3 Hero PR Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Card 1: Heaviest Set */}
          <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between text-xs font-medium text-[#949CA9]">
              <span>Heaviest Set</span>
              <Award className="w-4 h-4 text-[#C8FF2E]" />
            </div>
            {records.heaviest ? (
              <div className="space-y-1">
                <div className="font-mono text-2xl sm:text-3xl font-bold text-[#F5F7FA] tabular-nums">
                  {roundKg(records.heaviest.metricValue)}{' '}
                  <span className="text-sm font-semibold text-[#949CA9]">kg</span>
                </div>
                <div className="font-mono text-xs text-[#C8FF2E] tabular-nums">
                  {records.heaviest.secondaryLabel}
                </div>
                <div className="text-xs text-[#656D7B] pt-1 truncate">
                  {records.heaviest.set.exerciseName} · {formatShortDate(records.heaviest.set.timestamp)}
                </div>
              </div>
            ) : (
              <div className="text-xs text-[#656D7B] py-3">No weighted sets logged yet</div>
            )}
          </div>

          {/* Card 2: Best Estimated Volume Set */}
          <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between text-xs font-medium text-[#949CA9]">
              <span>Best Volume Set</span>
              <Flame className="w-4 h-4 text-[#C8FF2E]" />
            </div>
            {records.bestVolume ? (
              <div className="space-y-1">
                <div className="font-mono text-2xl sm:text-3xl font-bold text-[#F5F7FA] tabular-nums">
                  {Math.round(records.bestVolume.metricValue).toLocaleString()}{' '}
                  <span className="text-sm font-semibold text-[#949CA9]">kg</span>
                </div>
                <div className="font-mono text-xs text-[#C8FF2E] tabular-nums">
                  {records.bestVolume.secondaryLabel}
                </div>
                <div className="text-xs text-[#656D7B] pt-1 truncate">
                  {records.bestVolume.set.exerciseName} · {formatShortDate(records.bestVolume.set.timestamp)}
                </div>
              </div>
            ) : (
              <div className="text-xs text-[#656D7B] py-3">No volume records yet</div>
            )}
          </div>

          {/* Card 3: Longest Strict-Tempo / TUT Set */}
          <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between text-xs font-medium text-[#949CA9]">
              <span>Longest Strict TUT</span>
              <Clock className="w-4 h-4 text-[#C8FF2E]" />
            </div>
            {records.longestTut ? (
              <div className="space-y-1">
                <div className="font-mono text-2xl sm:text-3xl font-bold text-[#F5F7FA] tabular-nums">
                  {records.longestTut.metricValue}
                  <span className="text-sm font-semibold text-[#949CA9]">s</span>
                </div>
                <div className="font-mono text-xs text-[#C8FF2E] tabular-nums">
                  {records.longestTut.secondaryLabel}
                </div>
                <div className="text-xs text-[#656D7B] pt-1 truncate">
                  {records.longestTut.set.exerciseName} · {formatShortDate(records.longestTut.set.timestamp)}
                </div>
              </div>
            ) : (
              <div className="text-xs text-[#656D7B] py-3">No strict-tempo sets logged yet</div>
            )}
          </div>
        </div>

        {/* Left vs. Right Unilateral PR Comparison Bar */}
        <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#C8FF2E]" />
              <span className="text-sm font-semibold text-[#F5F7FA]">
                Left vs. Right PR Symmetry ({prPosition === 'straight' ? 'Straight-Leg' : 'Bent-Leg'})
              </span>
            </div>

            {symmetry.hasEnoughData && symmetry.absAsymmetryPct !== null ? (
              <span
                className={`font-mono text-xs font-semibold tabular-nums ${
                  symmetry.absAsymmetryPct <= 5
                    ? 'text-[#C8FF2E]'
                    : symmetry.absAsymmetryPct <= 10
                      ? 'text-amber-400'
                      : 'text-rose-400'
                }`}
              >
                {symmetry.strongerSide === 'even'
                  ? 'Balanced · 0.0% diff'
                  : `${symmetry.absAsymmetryPct.toFixed(1)}% ${
                      symmetry.strongerSide === 'right' ? 'Right' : 'Left'
                    } stronger`}
              </span>
            ) : (
              <span className="text-xs text-[#656D7B]">Log both Left & Right sets to compare</span>
            )}
          </div>

          {symmetry.hasEnoughData ? (
            <div className="space-y-2.5">
              <div className="h-3 w-full rounded-full bg-white/[0.06] overflow-hidden flex gap-0.5">
                <div
                  className="h-full bg-[#C8FF2E] rounded-l-full transition-all duration-300"
                  style={{ width: `${leftBarPct}%` }}
                />
                <div
                  className="h-full bg-[#F5F7FA] rounded-r-full transition-all duration-300"
                  style={{ width: `${rightBarPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <div className="space-y-0.5">
                  <div className="text-[#C8FF2E] font-semibold">
                    Left PR · {symmetry.leftHeaviestKg ?? 0} kg max
                  </div>
                  <div className="text-[#949CA9]">
                    Best vol: {Math.round(symmetry.leftBestVolume ?? 0)} kg
                  </div>
                </div>

                <div className="text-right space-y-0.5">
                  <div className="text-[#F5F7FA] font-semibold">
                    Right PR · {symmetry.rightHeaviestKg ?? 0} kg max
                  </div>
                  <div className="text-[#949CA9]">
                    Best vol: {Math.round(symmetry.rightBestVolume ?? 0)} kg
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#949CA9]">
              Switch the Log tab to <span className="text-[#F5F7FA] font-medium">Unilateral (L / R)</span> to track single-leg asymmetry automatically.
            </p>
          )}
        </div>
      </section>

      {/* Section 2 & 3: Balance Overview + Interactive Trend Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Balance Overview (5 cols on desktop) */}
        <section className="lg:col-span-5 rounded-3xl bg-[#15181E] border border-white/[0.07] p-4 sm:p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F5F7FA]">
                Balance Overview
              </h2>
              <p className="text-xs text-[#949CA9]">
                Muscle & equipment split
              </p>
            </div>

            <div className="inline-flex items-center rounded-xl bg-[#0B0D10] p-1 border border-white/[0.06]">
              {([7, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setBalanceDays(days)}
                  className={`min-h-[40px] px-3 rounded-lg font-mono text-xs font-semibold transition-all cursor-pointer ${
                    balanceDays === days
                      ? 'bg-[#C8FF2E] text-[#0B0D10]'
                      : 'text-[#949CA9] hover:text-[#F5F7FA]'
                  }`}
                >
                  {days}D
                </button>
              ))}
            </div>
          </div>

          {/* Straight vs Bent Visual Ring */}
          <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.06] p-4 flex items-center gap-5">
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="#242A35"
                  strokeWidth="10"
                />
                {balance.totalSets > 0 && (
                  <circle
                    cx="50"
                    cy="50"
                    r={ringRadius}
                    fill="none"
                    stroke="#C8FF2E"
                    strokeWidth="10"
                    strokeDasharray={`${straightDash} ${ringCircumference}`}
                    strokeLinecap="round"
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-lg font-bold text-[#F5F7FA] tabular-nums leading-none">
                  {balance.totalSets}
                </span>
                <span className="text-[10px] text-[#949CA9] mt-0.5">sets</span>
              </div>
            </div>

            <div className="flex-1 space-y-2.5 min-w-0">
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#F5F7FA] font-semibold">Straight-Leg (Gastroc)</span>
                  <span className="font-mono font-bold text-[#C8FF2E] tabular-nums">
                    {balance.totalSets > 0 ? `${balance.straightPct}%` : '—'}
                  </span>
                </div>
                <div className="text-[11px] text-[#656D7B] font-mono tabular-nums">
                  {balance.straightSets} sets
                </div>
              </div>

              <div className="border-t border-white/[0.06]" />

              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#F5F7FA] font-semibold">Bent-Leg (Soleus)</span>
                  <span className="font-mono font-bold text-[#949CA9] tabular-nums">
                    {balance.totalSets > 0 ? `${balance.bentPct}%` : '—'}
                  </span>
                </div>
                <div className="text-[11px] text-[#656D7B] font-mono tabular-nums">
                  {balance.bentSets} sets
                </div>
              </div>
            </div>
          </div>

          {/* Free Weights vs Machine Split Bar */}
          <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.06] p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#F5F7FA]">Free Weights vs. Machine</span>
              <span className="text-[#656D7B] font-mono tabular-nums">Last {balanceDays} days</span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-[#242A35] overflow-hidden flex">
              {balance.totalSets > 0 && (
                <>
                  <div
                    className="h-full bg-[#C8FF2E] transition-all duration-300"
                    style={{ width: `${balance.freeWeightPct}%` }}
                  />
                  <div
                    className="h-full bg-[#64748B] transition-all duration-300"
                    style={{ width: `${balance.machinePct}%` }}
                  />
                </>
              )}
            </div>

            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-[#C8FF2E]">
                Free Weights · {balance.totalSets > 0 ? `${balance.freeWeightPct}%` : '0%'} ({balance.freeWeightSets})
              </span>
              <span className="text-[#949CA9]">
                Machine · {balance.totalSets > 0 ? `${balance.machinePct}%` : '0%'} ({balance.machineSets})
              </span>
            </div>
          </div>
        </section>

        {/* Interactive Trend Chart (7 cols on desktop) */}
        <section className="lg:col-span-7 rounded-3xl bg-[#15181E] border border-white/[0.07] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F5F7FA]">
                Progression Trend
              </h2>
              <p className="text-xs text-[#949CA9]">
                Tap or hover any session point to inspect load & tempo
              </p>
            </div>

            {/* Metric Selector */}
            <div className="inline-flex items-center rounded-xl bg-[#0B0D10] p-1 border border-white/[0.06] self-start sm:self-auto">
              {(
                [
                  { key: 'weight', label: 'Weight' },
                  { key: 'volume', label: 'Volume' },
                  { key: 'tut', label: 'TUT' },
                ] as const
              ).map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setChartMetric(m.key)}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    chartMetric === m.key
                      ? 'bg-[#C8FF2E] text-[#0B0D10]'
                      : 'text-[#949CA9] hover:text-[#F5F7FA]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Chart Filters: Position, Equipment, Laterality */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {/* Position */}
            <div className="inline-flex items-center rounded-xl bg-[#0B0D10] p-1 border border-white/[0.06] shrink-0">
              {(['straight', 'bent'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setChartPosition(pos)}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    chartPosition === pos
                      ? 'bg-[#1D222B] text-[#F5F7FA]'
                      : 'text-[#949CA9] hover:text-[#F5F7FA]'
                  }`}
                >
                  {pos === 'straight' ? 'Straight' : 'Bent'}
                </button>
              ))}
            </div>

            {/* Equipment */}
            <div className="inline-flex items-center rounded-xl bg-[#0B0D10] p-1 border border-white/[0.06] shrink-0">
              {(
                [
                  { key: 'all', label: 'All Equip' },
                  { key: 'machine', label: 'Machine' },
                  { key: 'free_weights', label: 'Free Wt' },
                ] as const
              ).map((eq) => (
                <button
                  key={eq.key}
                  type="button"
                  onClick={() => setChartEquipment(eq.key)}
                  className={`min-h-[40px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    chartEquipment === eq.key
                      ? 'bg-[#1D222B] text-[#F5F7FA]'
                      : 'text-[#949CA9] hover:text-[#F5F7FA]'
                  }`}
                >
                  {eq.label}
                </button>
              ))}
            </div>

            {/* Laterality */}
            <div className="inline-flex items-center rounded-xl bg-[#0B0D10] p-1 border border-white/[0.06] shrink-0">
              {(
                [
                  { key: 'both', label: 'Both' },
                  { key: 'left', label: 'Left' },
                  { key: 'right', label: 'Right' },
                ] as const
              ).map((lat) => (
                <button
                  key={lat.key}
                  type="button"
                  onClick={() => setChartLaterality(lat.key)}
                  className={`min-h-[40px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    chartLaterality === lat.key
                      ? 'bg-[#1D222B] text-[#F5F7FA]'
                      : 'text-[#949CA9] hover:text-[#F5F7FA]'
                  }`}
                >
                  {lat.label}
                </button>
              ))}
            </div>
          </div>

          <TrendChart points={trendPoints} metric={chartMetric} />
        </section>
      </div>
    </div>
  );
};
