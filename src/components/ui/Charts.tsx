import React from 'react';
import type { MonthlyRow } from '../../types/finance';

export interface LineSeries {
  values: number[];
  color: string;
  dashed?: boolean;
}

export const LineChartSvg: React.FC<{
  series: LineSeries[];
  xs: number[];
  ariaLabel: string;
  markerX?: number | null;
  markerY?: number;
  xLabels?: [number, string][];
}> = ({ series, xs, ariaLabel, markerX, markerY = 0, xLabels = [] }) => {
  const W = 520;
  const H = 200;
  const P = 16;
  const all = series.flatMap((s) => s.values);
  const mn = Math.min(0, ...all);
  const mx = Math.max(0, ...all);
  const x0 = xs[0] ?? 0;
  const x1 = xs[xs.length - 1] ?? 1;
  const X = (a: number) => P + ((a - x0) / (x1 - x0 || 1)) * (W - 2 * P);
  const Y = (a: number) => H - 24 - ((a - mn) / (mx - mn || 1)) * (H - 38);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto block"
      role="img"
      aria-label={ariaLabel}
    >
      <line
        x1={P}
        x2={W - P}
        y1={Y(0)}
        y2={Y(0)}
        stroke="var(--ln-strong)"
        strokeWidth="1.25"
      />
      {series.map((s, idx) => (
        <polyline
          key={idx}
          fill="none"
          stroke={s.color}
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray={s.dashed ? '6 4' : undefined}
          points={s.values.map((a, i) => `${X(xs[i]).toFixed(1)},${Y(a).toFixed(1)}`).join(' ')}
        />
      ))}
      {markerX != null && isFinite(markerX) && (
        <>
          <line
            x1={X(markerX)}
            x2={X(markerX)}
            y1={8}
            y2={H - 24}
            stroke="var(--a)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <circle cx={X(markerX)} cy={Y(markerY)} r="5" fill="var(--a)" stroke="var(--sf)" strokeWidth="1.5" />
        </>
      )}
      {xLabels.map(([v, t], i) => (
        <text
          key={i}
          x={X(v)}
          y={H - 5}
          fontSize="11"
          fill="var(--mut)"
          textAnchor={i === 0 ? 'start' : i === xLabels.length - 1 ? 'end' : 'middle'}
          fontFamily="JetBrains Mono, monospace"
        >
          {t}
        </text>
      ))}
    </svg>
  );
};

export const DualCashflowChartSvg: React.FC<{
  hsCumul: number[];
  bsCumul: number[];
}> = ({ hsCumul, bsCumul }) => {
  const W = 520;
  const H = 200;
  const pl = 12;
  const pr = 12;
  const pt = 14;
  const pb = 24;
  const all = hsCumul.concat(bsCumul);
  const lo = Math.min(...all);
  const hi = Math.max(...all, 0);
  const xs = (i: number) => pl + (i * (W - pl - pr)) / 24;
  const ys = (v: number) => pt + ((hi - v) * (H - pt - pb)) / (hi - lo || 1);

  const line = (a: number[], col: string) => (
    <polyline
      fill="none"
      stroke={col}
      strokeWidth="2.5"
      strokeLinejoin="round"
      strokeLinecap="round"
      points={a.map((v, i) => `${xs(i).toFixed(1)},${ys(v).toFixed(1)}`).join(' ')}
    />
  );

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto block"
      role="img"
      aria-label="Trésorerie cumulée sur 24 mois, haute saison et basse saison"
    >
      <line
        x1={pl}
        x2={W - pr}
        y1={ys(0)}
        y2={ys(0)}
        stroke="var(--mut)"
        strokeWidth="1.2"
        strokeDasharray="4 4"
      />
      {line(hsCumul, 'var(--g)')}
      {line(bsCumul, 'var(--a)')}
      <text x={pl} y={H - 5} fontSize="11" fill="var(--mut)" fontFamily="JetBrains Mono, monospace">
        mois 0
      </text>
      <text
        x={W - pr}
        y={H - 5}
        fontSize="11"
        textAnchor="end"
        fill="var(--mut)"
        fontFamily="JetBrains Mono, monospace"
      >
        mois 24
      </text>
      <text
        x={W - pr}
        y={ys(0) - 5}
        fontSize="11"
        textAnchor="end"
        fill="var(--mut)"
        fontFamily="DM Sans, sans-serif"
      >
        fonds récupéré
      </text>
    </svg>
  );
};

export const SeasonalityBarChartSvg: React.FC<{
  rows: MonthlyRow[];
}> = ({ rows }) => {
  const rs = rows.slice(0, 12);
  const W = 520;
  const H = 200;
  const P = 14;
  const mx = Math.max(1, ...rs.map((x) => Math.abs(x[2])));
  const bw = (W - 2 * P) / 12;
  const y0 = H / 2 - 4;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto block"
      role="img"
      aria-label="Résultat mensuel par saison"
    >
      <line x1={P} x2={W - P} y1={y0} y2={y0} stroke="var(--ln-strong)" strokeWidth="1.2" />
      {rs.map((x, i) => {
        const h = (Math.abs(x[2]) / mx) * (y0 - 24);
        const ng = x[2] < 0;
        const c = ng ? 'var(--r)' : x[1] === 'HS' ? 'var(--g)' : 'var(--a)';
        return (
          <g key={x[0]}>
            <rect
              x={P + i * bw + 4}
              y={ng ? y0 : y0 - h}
              width={bw - 8}
              height={Math.max(2, h)}
              rx={4}
              fill={c}
            />
            <text
              x={P + i * bw + bw / 2}
              y={H - 5}
              fontSize="10"
              textAnchor="middle"
              fill="var(--mut)"
              fontFamily="JetBrains Mono, monospace"
            >
              {x[1]} {x[0]}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const MonteCarloHistogram: React.FC<{
  values: number[];
}> = ({ values }) => {
  const mn = Math.min(...values);
  const mx = Math.max(...values);
  const bn = Array(12).fill(0) as number[];
  values.forEach((x) => {
    bn[Math.min(11, Math.floor(((x - mn) / (mx - mn || 1)) * 12))]++;
  });
  const hm = Math.max(...bn, 1);

  return (
    <div className="flex gap-1.5 h-36 items-stretch pt-2">
      {bn.map((c, i) => {
        const mid = mn + ((mx - mn) * (i + 0.5)) / 12;
        return (
          <div key={i} className="flex-1 flex items-end">
            <div
              className="w-full rounded-t-md transition-all"
              style={{
                height: `${(c / hm) * 100}%`,
                background: mid >= 0 ? 'var(--g)' : 'var(--r)',
              }}
              title={`${c} tirages`}
            />
          </div>
        );
      })}
    </div>
  );
};
