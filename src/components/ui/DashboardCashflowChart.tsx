import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import type { CurrencyCode, MonthlyRow, RateMap } from '../../types/finance';
import { SYM, f0, fMx } from '../../engine/currency';
import { SectionCard } from './SharedUI';

interface DashboardCashflowChartProps {
  rows: MonthlyRow[];
  initialFunds: number;
  paybackMonths: number | null;
  cur: CurrencyCode;
  rate: RateMap;
}

interface ChartPoint {
  label: string;
  month: number;
  season: string;
  cumulative: number;
  flowAfterIr: number;
  resultBeforeIr: number;
}

export const DashboardCashflowChart: React.FC<DashboardCashflowChartProps> = ({
  rows,
  initialFunds,
  paybackMonths,
  cur,
  rate,
}) => {
  const [horizon, setHorizon] = useState<12 | 36>(36);

  const data: ChartPoint[] = useMemo(() => {
    const startPoint: ChartPoint = {
      label: 'M0',
      month: 0,
      season: 'Départ',
      cumulative: -initialFunds,
      flowAfterIr: 0,
      resultBeforeIr: 0,
    };
    const monthlyPoints: ChartPoint[] = rows.slice(0, horizon).map((r) => ({
      label: `M${r[0]}`,
      month: r[0],
      season: r[1] === 'HS' ? 'Haute saison' : 'Basse saison',
      cumulative: r[4],
      flowAfterIr: r[3],
      resultBeforeIr: r[2],
    }));
    return [startPoint, ...monthlyPoints];
  }, [rows, initialFunds, horizon]);

  const unitSuffix = cur === 'AR' ? ' Ar' : '';

  return (
    <SectionCard
      title="Évolution mensuelle de la trésorerie projetée"
      icon={<TrendingUp className="w-4 h-4" />}
      rightSlot={
        <div
          className="no-print inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--hd)] border border-[var(--ln)]"
          role="group"
          aria-label="Horizon du graphique"
        >
          {([12, 36] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setHorizon(m)}
              aria-pressed={horizon === m}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                horizon === m
                  ? 'bg-[var(--sf)] text-[var(--p)] shadow-xs'
                  : 'text-[var(--mut)] hover:text-[var(--ink)]'
              }`}
            >
              {m} mois
            </button>
          ))}
        </div>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs text-[var(--mut)]">
        <span>
          Trésorerie cumulée à partir du fonds investi ({f0(-initialFunds, cur, rate)}
          {unitSuffix}) et flux net mensuel après IR ({SYM[cur]}).
        </span>
        {paybackMonths !== null && (
          <span className="font-num font-semibold text-[var(--g)]">
            Point mort trésorerie : M{paybackMonths.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}
          </span>
        )}
      </div>

      <div className="w-full min-w-0 h-64 sm:h-80">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 4 }}>
            <CartesianGrid stroke="var(--ln)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: 'var(--mut)', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
              axisLine={{ stroke: 'var(--ln)' }}
              tickLine={false}
              interval={horizon === 36 ? 2 : 0}
            />
            <YAxis
              tickFormatter={(v: number) => fMx(v, cur, rate)}
              tick={{ fill: 'var(--mut)', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
              axisLine={false}
              tickLine={false}
              width={58}
            />
            <ReferenceLine y={0} stroke="var(--ln-strong)" strokeWidth={1.5} strokeDasharray="4 4" />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const pt = payload[0].payload as ChartPoint;
                return (
                  <div className="rounded-xl border border-[var(--ln)] bg-[var(--sf)] px-3.5 py-2.5 shadow-xl text-xs space-y-1">
                    <div className="flex items-center justify-between gap-4 border-b border-[var(--ln)] pb-1">
                      <span className="font-display font-bold text-[var(--ink)]">{pt.label}</span>
                      <span className="text-[var(--mut)] font-medium">{pt.season}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-[var(--mut)]">Trésorerie cumulée</span>
                      <span
                        className={`font-num font-bold ${
                          pt.cumulative >= 0 ? 'text-[var(--g)]' : 'text-[var(--r)]'
                        }`}
                      >
                        {f0(pt.cumulative, cur, rate)}
                        {unitSuffix}
                      </span>
                    </div>
                    {pt.month > 0 && (
                      <>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-[var(--mut)]">Flux net après IR</span>
                          <span className="font-num font-semibold text-[var(--b)]">
                            {f0(pt.flowAfterIr, cur, rate)}
                            {unitSuffix}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-[var(--mut)]">Résultat avant IR</span>
                          <span className="font-num text-[var(--ink)]">
                            {f0(pt.resultBeforeIr, cur, rate)}
                            {unitSuffix}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                );
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
              formatter={(value: string) => (
                <span className="text-[var(--ink)] font-medium">{value}</span>
              )}
            />
            <Line
              type="monotone"
              dataKey="cumulative"
              name="Trésorerie cumulée"
              stroke="var(--p)"
              strokeWidth={2.5}
              dot={horizon === 12 ? { r: 3, fill: 'var(--p)', strokeWidth: 0 } : false}
              activeDot={{ r: 5, fill: 'var(--p)', stroke: 'var(--sf)', strokeWidth: 2 }}
              animationDuration={350}
            />
            <Line
              type="monotone"
              dataKey="flowAfterIr"
              name="Flux net mensuel"
              stroke="var(--b)"
              strokeWidth={1.75}
              strokeDasharray="5 3"
              dot={false}
              activeDot={{ r: 4, fill: 'var(--b)', stroke: 'var(--sf)', strokeWidth: 2 }}
              animationDuration={350}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </SectionCard>
  );
};
