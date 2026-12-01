'use client';

import { formatNumber } from '@/lib/format';

export interface ChartDatum {
  label: string;
  value: number;
}

const palette = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2'];

const padMax = (value: number): number => {
  if (value <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / magnitude) * magnitude;
};

export function BarChart({
  data,
  color = '#2563eb',
  suffix = '',
}: {
  data: ChartDatum[];
  color?: string;
  suffix?: string;
}) {
  if (data.length === 0) {
    return <div className="chart-empty">No data for this period.</div>;
  }

  const width = 640;
  const height = 250;
  const left = 42;
  const right = 14;
  const top = 20;
  const bottom = 34;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const scaleMax = padMax(Math.max(...data.map((item) => item.value)));
  const slot = plotWidth / data.length;
  const barWidth = Math.min(40, slot * 0.56);

  return (
    <div className="chart-block">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="Bar chart"
      >
        {[0, 1, 2, 3, 4].map((step) => {
          const y = top + plotHeight - (plotHeight * step) / 4;
          return (
            <g key={step}>
              <line
                x1={left}
                x2={width - right}
                y1={y}
                y2={y}
                className="chart-grid"
              />
              <text x={left - 8} y={y + 4} textAnchor="end" className="chart-axis">
                {formatNumber(Math.round((scaleMax * step) / 4))}
              </text>
            </g>
          );
        })}
        {data.map((item, index) => {
          const barHeight = (item.value / scaleMax) * plotHeight;
          const x = left + index * slot + (slot - barWidth) / 2;
          const y = top + plotHeight - barHeight;
          return (
            <g key={`${item.label}-${index}`}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(barHeight, 0)}
                rx={5}
                fill={color}
                opacity={0.9}
              />
              <text
                x={x + barWidth / 2}
                y={y - 7}
                textAnchor="middle"
                className="chart-value"
              >
                {item.value > 0 ? `${formatNumber(item.value)}${suffix}` : ''}
              </text>
              <text
                x={x + barWidth / 2}
                y={top + plotHeight + 19}
                textAnchor="middle"
                className="chart-label"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function LineChart({
  data,
  color = '#059669',
  suffix = '',
}: {
  data: ChartDatum[];
  color?: string;
  suffix?: string;
}) {
  if (data.length === 0) {
    return <div className="chart-empty">No data for this period.</div>;
  }

  const width = 640;
  const height = 250;
  const left = 42;
  const right = 18;
  const top = 20;
  const bottom = 34;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const scaleMax = padMax(Math.max(...data.map((item) => item.value)));
  const step = data.length > 1 ? plotWidth / (data.length - 1) : plotWidth;
  const points = data.map((item, index) => ({
    ...item,
    x: left + index * step,
    y: top + plotHeight - (item.value / scaleMax) * plotHeight,
  }));
  const line = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ');
  const area = `${line} L ${points[points.length - 1]?.x ?? left} ${
    top + plotHeight
  } L ${points[0]?.x ?? left} ${top + plotHeight} Z`;

  return (
    <div className="chart-block">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="Line chart"
      >
        {[0, 1, 2, 3, 4].map((gridStep) => {
          const y = top + plotHeight - (plotHeight * gridStep) / 4;
          return (
            <g key={gridStep}>
              <line
                x1={left}
                x2={width - right}
                y1={y}
                y2={y}
                className="chart-grid"
              />
              <text x={left - 8} y={y + 4} textAnchor="end" className="chart-axis">
                {formatNumber(Math.round((scaleMax * gridStep) / 4))}
              </text>
            </g>
          );
        })}
        <path d={area} fill={color} opacity={0.1} />
        <path
          d={line}
          fill="none"
          stroke={color}
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {points.map((point, index) => (
          <g key={`${point.label}-${index}`}>
            <circle cx={point.x} cy={point.y} r={4.5} fill="#fff" stroke={color} strokeWidth={2} />
            {point.value > 0 ? (
              <text
                x={point.x}
                y={point.y - 11}
                textAnchor="middle"
                className="chart-value"
              >
                {formatNumber(point.value)}
                {suffix}
              </text>
            ) : null}
            <text
              x={point.x}
              y={top + plotHeight + 19}
              textAnchor="middle"
              className="chart-label"
            >
              {point.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function DonutChart({
  data,
  centerLabel,
  centerValue,
}: {
  data: Array<{ label: string; value: number }>;
  centerLabel: string;
  centerValue: string;
}) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let accumulated = 0;

  return (
    <div className="donut-layout">
      <div className="donut-chart">
        <svg viewBox="0 0 160 160" role="img" aria-label="Donut chart">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="#edf0f4"
            strokeWidth="16"
          />
          {total > 0
            ? data.map((item, index) => {
                const portion = (item.value / total) * circumference;
                const dash = `${portion} ${circumference - portion}`;
                const offset = -accumulated;
                accumulated += portion;
                return (
                  <circle
                    key={item.label}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={palette[index % palette.length]}
                    strokeWidth="16"
                    strokeDasharray={dash}
                    strokeDashoffset={offset}
                    transform="rotate(-90 80 80)"
                    strokeLinecap="butt"
                  />
                );
              })
            : null}
          <text x="80" y="74" textAnchor="middle" className="donut-value">
            {centerValue}
          </text>
          <text x="80" y="94" textAnchor="middle" className="donut-label">
            {centerLabel}
          </text>
        </svg>
      </div>
      <ul className="chart-legend">
        {data.map((item, index) => (
          <li key={item.label}>
            <i style={{ background: palette[index % palette.length] }} />
            <span>{item.label}</span>
            <b>{formatNumber(item.value)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
