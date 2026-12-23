import React, { useMemo, useState } from 'react';
import { formatSetWeightLabel, formatTempo } from '../utils/prEngine';
import { WorkoutSet } from '../types/workout';

export type TrendMetric = 'weight' | 'volume' | 'tut';

export interface TrendPoint {
  dateKey: string;
  dateLabel: string;
  value: number;
  bestSet: WorkoutSet;
}

interface TrendChartProps {
  points: TrendPoint[];
  metric: TrendMetric;
}

function formatMetricValue(value: number, metric: TrendMetric): string {
  if (metric === 'weight') return `${Math.round(value * 100) / 100} kg`;
  if (metric === 'volume') return `${Math.round(value).toLocaleString()} kg`;
  return `${Math.round(value)}s`;
}

/**
 * Generates a smooth monotone cubic path string so curves never overshoot below baseline.
 */
function buildSmoothPath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export const TrendChart: React.FC<TrendChartProps> = ({ points, metric }) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const activeIdx =
    selectedIndex !== null && selectedIndex < points.length
      ? selectedIndex
      : points.length > 0
        ? points.length - 1
        : null;

  const activePoint = activeIdx !== null ? points[activeIdx] : null;

  const chartGeom = useMemo(() => {
    const width = 560;
    const height = 210;
    const padLeft = 46;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    if (points.length === 0) {
      return { width, height, padLeft, padTop, plotW, plotH, coords: [], yTicks: [], linePath: '', areaPath: '' };
    }

    const values = points.map((p) => p.value);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const spread = rawMax - rawMin;
    const yMin = Math.max(0, Math.floor(rawMin - (spread === 0 ? Math.max(5, rawMax * 0.15) : spread * 0.2)));
    const yMax = Math.ceil(rawMax + (spread === 0 ? Math.max(5, rawMax * 0.15) : spread * 0.15));
    const safeRange = Math.max(1, yMax - yMin);

    const coords = points.map((p, idx) => {
      const x =
        points.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (points.length - 1)) * plotW;
      const y = padTop + plotH - ((p.value - yMin) / safeRange) * plotH;
      return { x, y };
    });

    const yTicks = [0, 0.5, 1].map((t) => {
      const val = Math.round(yMin + safeRange * t);
      const y = padTop + plotH - t * plotH;
      return { val, y };
    });

    const linePath = buildSmoothPath(coords);
    const baseY = padTop + plotH;
    const areaPath =
      coords.length >= 2
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
        : '';

    return { width, height, padLeft, padTop, plotW, plotH, coords, yTicks, linePath, areaPath };
  }, [points]);

  if (points.length === 0) {
    return (
      <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.06] py-12 px-4 text-center space-y-1.5">
        <p className="text-sm font-semibold text-[#F5F7FA]">No sessions match this filter yet</p>
        <p className="text-xs text-[#949CA9]">
          Log sets for this leg position, equipment, and laterality to chart progression.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Interactive Selected Point Inspection Strip */}
      {activePoint && (
        <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs text-[#949CA9] flex items-center gap-1.5">
              <span>{activePoint.dateLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#F5F7FA] font-medium truncate">
                {activePoint.bestSet.exerciseName}
              </span>
            </div>
            <div className="text-xs text-[#656D7B] font-mono tabular-nums">
              {formatSetWeightLabel(activePoint.bestSet)} × {activePoint.bestSet.reps} ·{' '}
              {formatTempo(activePoint.bestSet.tempo)} ({activePoint.bestSet.tutSeconds}s TUT)
            </div>
          </div>

          <div className="font-mono text-xl font-bold text-[#C8FF2E] tabular-nums shrink-0">
            {formatMetricValue(activePoint.value, metric)}
          </div>
        </div>
      )}

      {/* Smooth SVG Area/Line Chart */}
      <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.06] p-2.5 sm:p-3 overflow-hidden">
        <svg
          viewBox={`0 0 ${chartGeom.width} ${chartGeom.height}`}
          className="w-full h-auto select-none touch-pan-y"
          role="img"
          aria-label="Progression trend chart"
        >
          <defs>
            <linearGradient id="soleusLimeArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C8FF2E" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#C8FF2E" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines + Y Labels */}
          {chartGeom.yTicks.map((tick, i) => (
            <g key={i}>
              <line
                x1={chartGeom.padLeft}
                x2={chartGeom.padLeft + chartGeom.plotW}
                y1={tick.y}
                y2={tick.y}
                stroke="rgba(255,255,255,0.07)"
                strokeDasharray="3 4"
              />
              <text
                x={chartGeom.padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                fill="#656D7B"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {tick.val}
              </text>
            </g>
          ))}

          {/* Area Fill */}
          {chartGeom.areaPath && (
            <path d={chartGeom.areaPath} fill="url(#soleusLimeArea)" />
          )}

          {/* Smooth Lime Trend Line */}
          {chartGeom.linePath && (
            <path
              d={chartGeom.linePath}
              fill="none"
              stroke="#C8FF2E"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Active vertical guide line */}
          {activeIdx !== null && chartGeom.coords[activeIdx] && (
            <line
              x1={chartGeom.coords[activeIdx].x}
              x2={chartGeom.coords[activeIdx].x}
              y1={chartGeom.padTop}
              y2={chartGeom.padTop + chartGeom.plotH}
              stroke="rgba(200,255,46,0.35)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          {/* Data Points & Invisible Large Hit Zones */}
          {chartGeom.coords.map((pt, idx) => {
            const isActive = idx === activeIdx;
            const showDateLabel =
              points.length <= 5 ||
              idx === 0 ||
              idx === points.length - 1 ||
              idx === Math.floor(points.length / 2);

            return (
              <g
                key={points[idx].dateKey}
                className="cursor-pointer"
                onClick={() => setSelectedIndex(idx)}
                onMouseEnter={() => setSelectedIndex(idx)}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 6 : 4}
                  fill={isActive ? '#C8FF2E' : '#15181E'}
                  stroke="#C8FF2E"
                  strokeWidth={isActive ? 2.5 : 2}
                />
                {/* Large touch-friendly transparent hit target */}
                <rect
                  x={pt.x - 18}
                  y={chartGeom.padTop}
                  width={36}
                  height={chartGeom.plotH + 20}
                  fill="transparent"
                />
                {showDateLabel && (
                  <text
                    x={pt.x}
                    y={chartGeom.height - 8}
                    textAnchor={
                      idx === 0 && points.length > 1
                        ? 'start'
                        : idx === points.length - 1 && points.length > 1
                          ? 'end'
                          : 'middle'
                    }
                    fill={isActive ? '#F5F7FA' : '#656D7B'}
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {points[idx].dateLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
