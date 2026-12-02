import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookmarkPlus,
  GitCompare,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ABSnapshot, CurrencyCode, FinanceState, FullAnalysis, RateMap } from '../../types/finance';
import { d1, f0, fM, pc } from '../../engine/currency';
import { computeIrrDecomposition, computeModelHealth, full } from '../../engine/finance';
import { SectionCard } from './SharedUI';

interface DynamicLabPanelProps {
  state: FinanceState;
  analysis: FullAnalysis;
  cur: CurrencyCode;
  rate: RateMap;
  onChangeValue: (k: string, v: number | string) => void;
  onBatchUpdate?: (patch: Partial<FinanceState>, label?: string) => void;
}

export const DynamicLabPanel: React.FC<DynamicLabPanelProps> = ({
  state: p,
  analysis: X,
  cur,
  rate,
  onChangeValue,
  onBatchUpdate,
}) => {
  const [snapA, setSnapA] = useState<ABSnapshot | null>(null);
  const [snapB, setSnapB] = useState<ABSnapshot | null>(null);
  const [abOpen, setAbOpen] = useState(false);

  // Mini-chart 1: VAN vs Taux d'actualisation (0% .. 40%)
  const vanCurveData = useMemo(
    () =>
      [0, 0.05, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4].map((r) => ({
        label: `${Math.round(r * 100)}%`,
        van: Math.round(X.npv(r)),
      })),
    [X]
  );

  // Mini-chart 2: TRI affiché vs TRI prudent vs Taux exigé
  const irrDecomp = useMemo(() => computeIrrDecomposition(p, X), [p, X]);
  const triBarData = useMemo(
    () => [
      {
        name: 'Affiché',
        pct: X.tri !== null ? +(Math.min(300, X.tri * 100)).toFixed(1) : 0,
      },
      {
        name: 'Prudent',
        pct:
          irrDecomp.triPrudent !== null
            ? +(Math.min(300, irrDecomp.triPrudent * 100)).toFixed(1)
            : 0,
      },
      {
        name: 'Exigé',
        pct: +(p.r * 100).toFixed(1),
      },
    ],
    [X.tri, irrDecomp.triPrudent, p.r]
  );

  // Mini-chart 3: Payback cumulé M1..M36 (sampled every 3m + M1)
  const paybackCurveData = useMemo(
    () =>
      X.rows
        .filter((r) => r[0] === 1 || r[0] % 3 === 0)
        .map((r) => ({
          m: `M${r[0]}`,
          cumul: Math.round(r[4]),
        })),
    [X.rows]
  );

  const metricsOf = (s: FinanceState) => {
    const a = full(s);
    const dec = computeIrrDecomposition(s, a);
    const h = computeModelHealth(s, a);
    return { a, dec, h };
  };

  const simA = useMemo(() => (snapA ? metricsOf(snapA.state) : null), [snapA]);
  const simB = useMemo(() => (snapB ? metricsOf(snapB.state) : null), [snapB]);

  const applyDualSeason = (
    k1: keyof FinanceState,
    v1: number,
    k2: keyof FinanceState,
    v2: number,
    label: string
  ) => {
    if (onBatchUpdate) {
      onBatchUpdate({ [k1]: v1, [k2]: v2 } as Partial<FinanceState>, label);
    } else {
      onChangeValue(String(k1), v1);
      onChangeValue(String(k2), v2);
    }
  };

  const spreadPrix = p.bsPrix - p.hsPrix;
  const spreadPad = p.bsPad - p.hsPad;

  const sliderRow = (
    label: string,
    valueLabel: string,
    min: number,
    max: number,
    step: number,
    value: number,
    onChange: (val: number) => void
  ) => (
    <label className="block rounded-xl border border-[var(--ln)] bg-[var(--sf2)] px-3 py-2.5">
      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
        <span className="font-semibold text-[var(--ink)]">{label}</span>
        <span className="font-num font-bold text-[var(--p)]">{valueLabel}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-[var(--p)] cursor-pointer h-1.5"
      />
    </label>
  );

  return (
    <SectionCard
      title="Pilotage dynamique — curseurs temps réel, mini-courbes & comparateur A/B"
      icon={<SlidersHorizontal className="w-4 h-4" />}
      rightSlot={
        <div className="no-print flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAbOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
              abOpen
                ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,transparent)] text-[var(--p)]'
                : 'border-[var(--ln)] bg-[var(--sf2)] text-[var(--ink)] hover:bg-[var(--hov)]'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>Comparateur A/B</span>
          </button>
        </div>
      }
    >
      {/* 5 real-time sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 mb-4">
        {sliderRow(
          'Rendement paddy → riz',
          pc(p.rend),
          0.55,
          0.8,
          0.005,
          p.rend,
          (v) => onChangeValue('rend', +v.toFixed(4))
        )}
        {sliderRow(
          'Prix de vente riz HS',
          `${f0(p.hsPrix, cur, rate)} /kg`,
          1500,
          3600,
          50,
          p.hsPrix,
          (v) =>
            applyDualSeason(
              'hsPrix',
              v,
              'bsPrix',
              Math.max(1000, v + spreadPrix),
              'Curseur prix de vente'
            )
        )}
        {sliderRow(
          'Prix du paddy HS',
          `${f0(p.hsPad, cur, rate)} /kg`,
          500,
          1600,
          25,
          p.hsPad,
          (v) =>
            applyDualSeason(
              'hsPad',
              v,
              'bsPad',
              Math.max(400, v + spreadPad),
              'Curseur prix paddy'
            )
        )}
        {sliderRow(
          'Rotations / mois (HS)',
          `${d1(p.hsRot)} rot`,
          0.5,
          6,
          0.5,
          p.hsRot,
          (v) => onChangeValue('hsRot', v)
        )}
        {sliderRow(
          p.bridgeLinked ? 'Volume A2 (pont)' : 'Croissance A2',
          p.bridgeLinked ? pc(p.g2Vol) : pc(p.g2),
          0,
          0.8,
          0.02,
          p.bridgeLinked ? p.g2Vol : p.g2,
          (v) => onChangeValue(p.bridgeLinked ? 'g2Vol' : 'g2', +v.toFixed(3))
        )}
      </div>

      {/* 3 reactive mini-charts: VAN, TRI, Payback */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="min-w-0 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs mb-2">
            <span className="font-semibold text-[var(--ink)]">VAN selon taux r</span>
            <span className="font-num font-bold text-[var(--g)]">
              {fM(X.van, cur, rate)}
            </span>
          </div>
          <div className="h-[120px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={vanCurveData} margin={{ top: 4, right: 6, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--ln)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--mut)' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 10, fill: 'var(--mut)' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(v / 1e6)}M`}
                />
                <ReferenceLine y={0} stroke="var(--mut)" strokeDasharray="3 3" />
                <Tooltip
                  formatter={(v) => [f0(Number(v ?? 0), cur, rate), 'VAN']}
                  contentStyle={{
                    backgroundColor: 'var(--sf)',
                    borderColor: 'var(--ln)',
                    fontSize: '11px',
                    borderRadius: '8px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="van"
                  stroke="var(--g)"
                  fill="var(--g)"
                  fillOpacity={0.14}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs mb-2">
            <span className="font-semibold text-[var(--ink)]">TRI affiché vs prudent</span>
            <span className="font-num font-bold text-[var(--p)]">
              {X.tri !== null ? pc(X.tri) : '—'} / {irrDecomp.triPrudent !== null ? pc(irrDecomp.triPrudent) : '—'}
            </span>
          </div>
          <div className="h-[120px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={triBarData} margin={{ top: 4, right: 6, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--ln)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--mut)' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 10, fill: 'var(--mut)' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  formatter={(v) => [`${Number(v ?? 0)} %`, 'TRI']}
                  contentStyle={{
                    backgroundColor: 'var(--sf)',
                    borderColor: 'var(--ln)',
                    fontSize: '11px',
                    borderRadius: '8px',
                  }}
                />
                <Bar dataKey="pct" fill="var(--p)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs mb-2">
            <span className="font-semibold text-[var(--ink)]">Payback cumulé (M1–M36)</span>
            <span className="font-num font-bold text-[var(--ink)]">
              {X.pb !== null ? `${d1(X.pb)} mois` : '> 36 mois'}
            </span>
          </div>
          <div className="h-[120px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={paybackCurveData} margin={{ top: 4, right: 6, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--ln)" vertical={false} />
                <XAxis dataKey="m" tick={{ fontSize: 10, fill: 'var(--mut)' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 10, fill: 'var(--mut)' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(v / 1e6)}M`}
                />
                <ReferenceLine y={0} stroke="var(--r)" strokeDasharray="3 3" />
                <Tooltip
                  formatter={(v) => [f0(Number(v ?? 0), cur, rate), 'Cumul']}
                  contentStyle={{
                    backgroundColor: 'var(--sf)',
                    borderColor: 'var(--ln)',
                    fontSize: '11px',
                    borderRadius: '8px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="cumul"
                  stroke="var(--b)"
                  fill="var(--b)"
                  fillOpacity={0.14}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Interactive A/B Scenario Comparator */}
      {abOpen && (
        <div className="mt-4 pt-4 border-t border-[var(--ln)]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="text-xs text-[var(--mut)]">
              Capturez deux jeux d’hypothèses pour comparer l’impact exact sur la rentabilité et la santé du modèle.
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSnapA({ name: 'Hypothèse A', savedAt: Date.now(), state: structuredClone(p) })
                }
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[var(--ln)] bg-[var(--sf2)] hover:border-[var(--p)] text-xs font-semibold cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5 text-[var(--p)]" />
                Capturer A
              </button>
              <button
                type="button"
                onClick={() =>
                  setSnapB({ name: 'Hypothèse B', savedAt: Date.now(), state: structuredClone(p) })
                }
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[var(--ln)] bg-[var(--sf2)] hover:border-[var(--p)] text-xs font-semibold cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5 text-[var(--b)]" />
                Capturer B
              </button>
              {snapA && snapB && (
                <button
                  type="button"
                  onClick={() => {
                    const tmp = snapA;
                    setSnapA({ ...snapB, name: 'Hypothèse A' });
                    setSnapB({ ...tmp, name: 'Hypothèse B' });
                  }}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[var(--ln)] bg-[var(--sf2)] text-xs font-semibold cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Permuter
                </button>
              )}
              {(snapA || snapB) && (
                <button
                  type="button"
                  onClick={() => {
                    setSnapA(null);
                    setSnapB(null);
                  }}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[var(--ln)] bg-[var(--sf2)] text-xs text-[var(--mut)] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Effacer
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="fin-table">
              <thead>
                <tr>
                  <th>Indicateur comparé</th>
                  <th>
                    A {snapA ? `(${new Date(snapA.savedAt).toLocaleTimeString('fr-FR')})` : '(non capturé)'}
                  </th>
                  <th>
                    B {snapB ? `(${new Date(snapB.savedAt).toLocaleTimeString('fr-FR')})` : '(état actuel)'}
                  </th>
                  <th>Écart (B − A)</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const refA = simA;
                  const refB = simB ?? { a: X, dec: irrDecomp, h: computeModelHealth(p, X) };
                  const rows: [string, number | null, number | null, 'cur' | 'pct' | 'mo' | 'pts'][] = [
                    ['Fonds à lever', refA ? refA.a.F : null, refB.a.F, 'cur'],
                    ['Résultat net A1', refA ? refA.a.g[0] : null, refB.a.g[0], 'cur'],
                    ['VAN', refA ? refA.a.van : null, refB.a.van, 'cur'],
                    ['TRI affiché', refA ? refA.a.tri : null, refB.a.tri, 'pct'],
                    ['TRI prudent', refA ? refA.dec.triPrudent : null, refB.dec.triPrudent, 'pct'],
                    ['Payback (mois)', refA ? refA.a.pb : null, refB.a.pb, 'mo'],
                    ['Score de santé (/100)', refA ? refA.h.score : null, refB.h.score, 'pts'],
                  ];
                  const fmtCell = (val: number | null, unit: 'cur' | 'pct' | 'mo' | 'pts') => {
                    if (val === null) return '—';
                    if (unit === 'cur') return f0(val, cur, rate);
                    if (unit === 'pct') return pc(val);
                    if (unit === 'mo') return `${d1(val)} mois`;
                    return `${Math.round(val)} / 100`;
                  };
                  const fmtDiff = (va: number | null, vb: number | null, unit: 'cur' | 'pct' | 'mo' | 'pts') => {
                    if (va === null || vb === null) return '—';
                    const diff = vb - va;
                    const sign = diff > 0 ? '+' : '';
                    if (unit === 'cur') return `${sign}${f0(diff, cur, rate)}`;
                    if (unit === 'pct') return `${sign}${(diff * 100).toFixed(1)} pts`;
                    if (unit === 'mo') return `${sign}${d1(diff)} mois`;
                    return `${sign}${Math.round(diff)} pts`;
                  };
                  return rows.map(([lb, va, vb, u]) => (
                    <tr key={lb}>
                      <td>{lb}</td>
                      <td className="font-num">{fmtCell(va, u)}</td>
                      <td className="font-num">{fmtCell(vb, u)}</td>
                      <td className="font-num font-semibold">{fmtDiff(va, vb, u)}</td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>

          {onBatchUpdate && (snapA || snapB) && (
            <div className="no-print flex flex-wrap gap-2 mt-2.5">
              {snapA && (
                <button
                  type="button"
                  onClick={() => onBatchUpdate(snapA.state, 'Chargement scénario A')}
                  className="h-7 px-3 rounded-md border border-[var(--ln)] bg-[var(--sf2)] hover:border-[var(--p)] text-xs font-semibold cursor-pointer"
                >
                  Restaurer A dans le modèle
                </button>
              )}
              {snapB && (
                <button
                  type="button"
                  onClick={() => onBatchUpdate(snapB.state, 'Chargement scénario B')}
                  className="h-7 px-3 rounded-md border border-[var(--ln)] bg-[var(--sf2)] hover:border-[var(--b)] text-xs font-semibold cursor-pointer"
                >
                  Restaurer B dans le modèle
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </SectionCard>
  );
};
