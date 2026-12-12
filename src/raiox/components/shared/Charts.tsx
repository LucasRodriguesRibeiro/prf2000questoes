import React from 'react';

export interface BarItem {
  id: string;
  label: string;
  value: number;
  sublabel?: string;
  pct?: number;
}

export const HorizontalBarChart: React.FC<{
  items: BarItem[];
  maxItems?: number;
  onSelect?: (id: string) => void;
  emptyText?: string;
}> = ({ items, maxItems = 12, onSelect, emptyText = 'Sem dados suficientes.' }) => {
  const visible = items.slice(0, maxItems);
  const maxVal = Math.max(1, ...visible.map((i) => i.value));

  if (visible.length === 0) {
    return <p className="text-xs text-neutral-500 py-6 text-center">{emptyText}</p>;
  }

  return (
    <div className="space-y-2.5">
      {visible.map((item) => {
        const widthPct = Math.max(2, Math.round((item.value / maxVal) * 100));
        return (
          <div
            key={item.id}
            onClick={() => onSelect?.(item.id)}
            className={`group ${onSelect ? 'cursor-pointer' : ''}`}
          >
            <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
              <span className="font-medium text-neutral-900 dark:text-neutral-100 truncate group-hover:underline">
                {item.label}
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-neutral-700 dark:text-neutral-300">
                {item.value}
                {item.pct !== undefined ? ` (${item.pct}%)` : ''}
                {item.sublabel ? ` • ${item.sublabel}` : ''}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-neutral-900 dark:bg-white transition-all duration-300"
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export interface TimelinePoint {
  label: string;
  value: number;
  secondaryLabel?: string;
}

export const ChronologicalLineChart: React.FC<{
  points: TimelinePoint[];
  unit?: string;
}> = ({ points, unit = 'q.' }) => {
  if (points.length === 0) {
    return <p className="text-xs text-neutral-500 py-6 text-center">Sem série histórica disponível.</p>;
  }

  const width = 520;
  const height = 180;
  const padX = 36;
  const padY = 24;
  const maxV = Math.max(1, ...points.map((p) => p.value));

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = height - padY - (p.value / maxV) * (height - padY * 2);
    return { x, y, ...p };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height + 16}`} className="w-full min-w-[300px] h-48">
        {/* Linhas guia horizontais */}
        {[0, 0.5, 1].map((ratio) => {
          const gy = height - padY - ratio * (height - padY * 2);
          return (
            <g key={ratio}>
              <line
                x1={padX}
                y1={gy}
                x2={width - padX}
                y2={gy}
                className="stroke-neutral-200 dark:stroke-neutral-800"
                strokeDasharray="3 3"
              />
              <text
                x={4}
                y={gy + 3}
                className="fill-neutral-400 text-[10px]"
              >
                {Math.round(maxV * ratio)}
              </text>
            </g>
          );
        })}

        {coords.length > 1 && (
          <polyline
            fill="none"
            points={polyline}
            className="stroke-neutral-900 dark:stroke-white"
            strokeWidth={2.2}
          />
        )}

        {coords.map((c, idx) => (
          <g key={idx}>
            <circle
              cx={c.x}
              cy={c.y}
              r={4.5}
              className="fill-neutral-900 dark:fill-white stroke-white dark:stroke-neutral-950"
              strokeWidth={1.5}
            />
            <text
              x={c.x}
              y={c.y - 9}
              textAnchor="middle"
              className="fill-neutral-900 dark:fill-white text-[10px] font-bold"
            >
              {c.value}
              {unit ? ` ${unit}` : ''}
            </text>
            <text
              x={c.x}
              y={height + 6}
              textAnchor="middle"
              className="fill-neutral-500 text-[10px]"
            >
              {c.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};
