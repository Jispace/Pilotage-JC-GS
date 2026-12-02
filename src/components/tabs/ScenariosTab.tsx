import React, { useMemo } from 'react';
import { AlertTriangle, ArrowLeftRight, BarChart3, Gauge, Layers, SlidersHorizontal } from 'lucide-react';
import type { FinanceState, ModelResult } from '../../types/finance';
import { d1, f0, fq, pc } from '../../engine/currency';
import { M, computeRotationTargetsTable } from '../../engine/finance';
import { NumericStepper } from '../ui/NumericStepper';
import { IntroBanner, NumVal, SectionCard, StatusPill } from '../ui/SharedUI';
import type { TabProps } from './DashboardTab';

export const ScenariosTab: React.FC<TabProps> = ({
  state: p,
  analysis: X,
  cur,
  rate,
  onChangeValue,
  onOpenHelp,
}) => {
  const sc: [string, ModelResult][] = [
    ['Pessimiste', M(p, { dR: p.pR, dP: p.pP, dA: p.pA, dRot: p.pRot })],
    ['Réaliste', M(p, {})],
    ['Optimiste', M(p, { dR: p.oR, dP: p.oP, dA: p.oA, dRot: p.oRot })],
  ];
  const re = sc[1][1];
  const rotTargets = useMemo(() => computeRotationTargetsTable(p), [p]);
  const avgRot =
    p.hsM + p.bsM > 0 ? (p.hsRot * p.hsM + p.bsRot * p.bsM) / (p.hsM + p.bsM) : p.hsRot;
  const nearRotWarning = rotTargets.find(
    (row) => row.rotNeeded !== null && (avgRot < row.rotNeeded || Math.abs(avgRot - row.rotNeeded) <= 0.3)
  );

  const ver = (m: ModelResult) =>
    m.hs.sn >= 0 && m.bs.sn >= 0
      ? 'Rentable sur les 2 saisons'
      : m.net >= 0
      ? 'Une saison déficitaire'
      : 'Déficitaire';

  const numInput = (k: string, scale = 1) => (
    <NumericStepper
      k={k}
      scale={scale}
      state={p}
      cur={cur}
      rate={rate}
      onChangeValue={(key, v) => onChangeValue(key, v)}
    />
  );

  const renderSeasonBlock = (title: string, s: 'hs' | 'bs') => (
    <div className="mt-4">
      <h4 className="m-0 mb-2 font-display text-xs font-semibold text-[var(--mut)]">{title}</h4>
      <div className="overflow-x-auto">
        <table className="fin-table">
          <thead>
            <tr>
              <th></th>
              {sc.map((x) => (
                <th key={x[0]}>{x[0]}</th>
              ))}
              <th>Remarque</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Rendement paddy → riz</td>
              {sc.map((x) => (
                <td key={x[0]}>{pc(x[1][s].rend)}</td>
              ))}
              <td className="nt">rendement du Dashboard + ajustement</td>
            </tr>
            <tr>
              <td>Prix de vente du riz</td>
              {sc.map((x) => (
                <td key={x[0]}>{f0(x[1][s].prix, cur, rate)}</td>
              ))}
              <td className="nt">Ar / kg</td>
            </tr>
            <tr>
              <td>Prix d’achat du paddy</td>
              {sc.map((x) => (
                <td key={x[0]}>{f0(x[1][s].pad, cur, rate)}</td>
              ))}
              <td className="nt">Ar / kg</td>
            </tr>
            <tr>
              <td>Rotations par mois</td>
              {sc.map((x) => (
                <td key={x[0]}>{d1(x[1][s].rot)}</td>
              ))}
              <td className="nt"></td>
            </tr>
            <tr>
              <td>Chiffre d’affaires par rotation</td>
              {sc.map((x) => (
                <td key={x[0]}>{f0(x[1][s].ca, cur, rate)}</td>
              ))}
              <td className="nt">paddy × (rendement × prix de vente + sous-produits)</td>
            </tr>
            <tr>
              <td>Coût total par rotation</td>
              {sc.map((x) => (
                <td key={x[0]}>{f0(x[1][s].rc, cur, rate)}</td>
              ))}
              <td className="nt">paddy × (prix paddy + autres coûts/kg) + coûts par rotation</td>
            </tr>
            <tr>
              <td>Bénéfice par rotation</td>
              {sc.map((x) => (
                <td key={x[0]}>
                  <NumVal v={x[1][s].ben} cur={cur} rate={rate} />
                </td>
              ))}
              <td className="nt">avant charges fixes</td>
            </tr>
            <tr>
              <td>Résultat net par mois</td>
              {sc.map((x) => (
                <td key={x[0]}>
                  <NumVal v={x[1][s].mn} cur={cur} rate={rate} />
                </td>
              ))}
              <td className="nt">bénéfice × rotations − charges fixes du mois</td>
            </tr>
            <tr className="row-total">
              <td>Résultat net — {s === 'hs' ? 'haute' : 'basse'} saison</td>
              {sc.map((x) => (
                <td key={x[0]}>
                  <NumVal v={x[1][s].sn} cur={cur} rate={rate} />
                </td>
              ))}
              <td className="nt">résultat du mois × nombre de mois</td>
            </tr>
            <tr>
              <td>Chiffre d’affaires — {s === 'hs' ? 'HS' : 'BS'}</td>
              {sc.map((x) => (
                <td key={x[0]}>{f0(x[1][s].CA, cur, rate)}</td>
              ))}
              <td className="nt"></td>
            </tr>
            <tr>
              <td>Coûts totaux — {s === 'hs' ? 'HS' : 'BS'}</td>
              {sc.map((x) => (
                <td key={x[0]}>{f0(x[1][s].V + re.F * x[1][s].m, cur, rate)}</td>
              ))}
              <td className="nt">coûts variables + charges fixes</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );

  // Pessimistic solver
  const pe = { dR: p.pR, dP: p.pP, dA: p.pA, dRot: p.pRot };
  const okP = (q: FinanceState) => {
    const m = M(q, pe);
    return m.hs.sn >= 0 && m.bs.sn >= 0;
  };
  const cu = sc[0][1];
  const isOk = okP(p);

  const lv: {
    n: string;
    c: number;
    mk: (v: number) => FinanceState;
    lim: number;
    rnd: (v: number) => number;
    f: (v: number) => string;
    pt?: boolean;
  }[] = [
    {
      n: 'Prix de vente du riz en BS (Ar/kg)',
      c: p.bsPrix,
      mk: (v) => ({ ...p, bsPrix: v }),
      lim: p.bsPrix * 2,
      rnd: Math.ceil,
      f: (v) => f0(v, cur, rate),
    },
    {
      n: 'Prix d’achat du paddy en BS (Ar/kg)',
      c: p.bsPad,
      mk: (v) => ({ ...p, bsPad: v }),
      lim: p.bsPad * 0.5,
      rnd: Math.floor,
      f: (v) => f0(v, cur, rate),
    },
    {
      n: 'Rendement paddy → riz',
      c: p.rend,
      mk: (v) => ({ ...p, rend: v }),
      lim: 1,
      rnd: (v) => Math.ceil(v * 1000) / 1000,
      f: pc,
      pt: true,
    },
    {
      n: 'Rotations par mois en BS',
      c: p.bsRot,
      mk: (v) => ({ ...p, bsRot: v }),
      lim: p.bsRot * 3,
      rnd: (v) => Math.ceil(v * 20) / 20,
      f: d1,
    },
  ];

  if (p.cf[8]?.[1] > 0) {
    lv.push({
      n: 'Entretien véhicule par mois (Ar)',
      c: p.cf[8][1],
      mk: (v) => ({ ...p, cf: p.cf.map((x, i) => (i === 8 ? [x[0], v] : x)) }),
      lim: 0,
      rnd: (v) => Math.floor(v / 1e3) * 1e3,
      f: (v) => f0(v, cur, rate),
    });
  }

  const solve = (l: (typeof lv)[number]) => {
    let a = l.c;
    let b = l.lim;
    if (!okP(l.mk(b))) return null;
    for (let i = 0; i < 60; i++) {
      const k = (a + b) / 2;
      if (okP(l.mk(k))) b = k;
      else a = k;
    }
    return l.rnd(b);
  };

  const mix = (t: number): FinanceState => ({
    ...p,
    bsPrix: p.bsPrix * (1 + t),
    bsPad: p.bsPad * (1 - t),
  });
  let tt: number | null = null;
  if (!isOk && okP(mix(0.3))) {
    let a = 0;
    let b = 0.3;
    for (let i = 0; i < 60; i++) {
      const k = (a + b) / 2;
      if (okP(mix(k))) b = k;
      else a = k;
    }
    tt = Math.ceil(b * 200) / 200;
  }

  const v1 = tt !== null ? Math.ceil(p.bsPrix * (1 + tt)) : 0;
  const v2 = tt !== null ? Math.floor(p.bsPad * (1 - tt)) : 0;
  const pm = tt !== null ? M({ ...p, bsPrix: v1, bsPad: v2 }, pe) : null;

  return (
    <div>
      <IntroBanner
        title="Scénarios : pessimiste, réaliste, optimiste"
        text="Le scénario Réaliste correspond à vos valeurs du Dashboard. Modifiez ci-dessous les ajustements des deux autres scénarios (valeurs indicatives)."
        onOpenHelp={onOpenHelp}
      />

      <SectionCard title="Ajustements par scénario" icon={<SlidersHorizontal className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th></th>
                <th>Pessimiste</th>
                <th>Réaliste</th>
                <th>Optimiste</th>
                <th>Remarque</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <span className="inline-flex items-center gap-1.5">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--p)]" />
                    Variation du rendement paddy → riz (points de %)
                  </span>
                </td>
                <td>{numInput('pR', 100)}</td>
                <td>0</td>
                <td>{numInput('oR', 100)}</td>
                <td className="nt">Ajouté au rendement du Dashboard</td>
              </tr>
              <tr>
                <td>
                  <span className="inline-flex items-center gap-1.5">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--p)]" />
                    Variation du prix de vente du riz (%)
                  </span>
                </td>
                <td>{numInput('pP', 100)}</td>
                <td>0</td>
                <td>{numInput('oP', 100)}</td>
                <td className="nt">Appliqué au prix de vente (HS et BS)</td>
              </tr>
              <tr>
                <td>
                  <span className="inline-flex items-center gap-1.5">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--p)]" />
                    Variation du prix d’achat du paddy (%)
                  </span>
                </td>
                <td>{numInput('pA', 100)}</td>
                <td>0</td>
                <td>{numInput('oA', 100)}</td>
                <td className="nt">Appliqué au prix d’achat (HS et BS)</td>
              </tr>
              <tr>
                <td>
                  <span className="inline-flex items-center gap-1.5">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--p)]" />
                    Variation du nombre de rotations par mois
                  </span>
                </td>
                <td>{numInput('pRot', 1)}</td>
                <td>0</td>
                <td>{numInput('oRot', 1)}</td>
                <td className="nt">Ajouté au nombre de rotations (HS et BS)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Pessimiste : comment l’équilibrer ?" icon={<Layers className="w-4 h-4" />}>
        {isOk ? (
          <p className="m-0 text-sm text-[var(--mut)] flex items-center gap-2 flex-wrap">
            <StatusPill tone="ok">Rentable sur les 2 saisons ✓</StatusPill>
            <span>Avec vos valeurs actuelles, le scénario pessimiste n’est pas déficitaire.</span>
          </p>
        ) : (
          <>
            <p className="text-xs text-[var(--mut)] mt-0 mb-3">
              Le scénario pessimiste est déficitaire :{' '}
              <b className="text-[var(--ink)]">
                <NumVal v={cu.net} cur={cur} rate={rate} />
              </b>{' '}
              par an (haute saison <NumVal v={cu.hs.sn} cur={cur} rate={rate} /> · basse saison{' '}
              <NumVal v={cu.bs.sn} cur={cur} rate={rate} />). Voici ce qu’il faut changer dans vos
              valeurs de base pour qu’il soit rentable sur les 2 saisons.
            </p>
            <div className="overflow-x-auto">
              <table className="fin-table">
                <thead>
                  <tr>
                    <th>Levier (un seul à la fois)</th>
                    <th>Actuel</th>
                    <th>Nécessaire</th>
                    <th>Écart</th>
                  </tr>
                </thead>
                <tbody>
                  {lv.map((l) => {
                    const v = solve(l);
                    return (
                      <tr key={l.n}>
                        <td>{l.n}</td>
                        <td>{l.f(l.c)}</td>
                        <td>{v === null ? 'Insuffisant seul' : <b>{l.f(v)}</b>}</td>
                        <td>
                          {v === null
                            ? '—'
                            : l.pt
                            ? (v > l.c ? '+' : '') + d1((v - l.c) * 100) + ' pt'
                            : (v > l.c ? '+' : '') + pc(v / l.c - 1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {tt !== null && pm ? (
              <div className="mt-3 space-y-2 text-xs text-[var(--mut)]">
                <p className="m-0 leading-relaxed">
                  <b className="text-[var(--ink)]">Solution combinée conseillée :</b> prix de vente
                  du riz en BS de {f0(p.bsPrix, cur, rate)} à{' '}
                  <b className="text-[var(--ink)]">{f0(v1, cur, rate)} Ar/kg</b> (+{pc(tt)}) et
                  prix d’achat du paddy en BS de {f0(p.bsPad, cur, rate)} à{' '}
                  <b className="text-[var(--ink)]">{f0(v2, cur, rate)} Ar/kg</b> (−{pc(tt)}).
                  Résultat pessimiste obtenu : <NumVal v={pm.net} cur={cur} rate={rate} /> par an
                  (HS <NumVal v={pm.hs.sn} cur={cur} rate={rate} /> · BS{' '}
                  <NumVal v={pm.bs.sn} cur={cur} rate={rate} />
                  ). Deux petits ajustements de même taille, plus faciles à négocier qu’un seul
                  gros.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeValue('bsPrix', v1);
                      onChangeValue('bsPad', v2);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[var(--g)] text-[var(--on)] font-semibold cursor-pointer hover:opacity-90"
                  >
                    Appliquer au Dashboard
                  </button>
                  <span>
                    Ces prix remplacent ceux du Dashboard (le scénario Réaliste change aussi).
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--mut)] mt-3 mb-0">
                Aucun ajustement des prix de la basse saison ne suffit seul : agissez aussi sur le
                rendement, les rotations ou les charges fixes.
              </p>
            )}
          </>
        )}
      </SectionCard>

      <SectionCard title="Résultats par scénario" icon={<BarChart3 className="w-4 h-4" />}>
        {renderSeasonBlock('HAUTE SAISON', 'hs')}
        {renderSeasonBlock('BASSE SAISON', 'bs')}

        <h4 className="mt-5 mb-2 font-display text-xs font-semibold text-[var(--mut)]">
          ANNÉE (HS + BS)
        </h4>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th></th>
                {sc.map((x) => (
                  <th key={x[0]}>{x[0]}</th>
                ))}
                <th>Remarque</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Chiffre d’affaires annuel</td>
                {sc.map((x) => (
                  <td key={x[0]}>{f0(x[1].CA, cur, rate)}</td>
                ))}
                <td className="nt"></td>
              </tr>
              <tr>
                <td>Coûts totaux annuels</td>
                {sc.map((x) => (
                  <td key={x[0]}>{f0(x[1].V + x[1].fx, cur, rate)}</td>
                ))}
                <td className="nt"></td>
              </tr>
              <tr className="row-total">
                <td>Résultat net annuel avant IR</td>
                {sc.map((x) => (
                  <td key={x[0]}>
                    <NumVal v={x[1].net} cur={cur} rate={rate} />
                  </td>
                ))}
                <td className="nt"></td>
              </tr>
              <tr>
                <td>Impôt (IR)</td>
                {sc.map((x) => (
                  <td key={x[0]}>{f0(x[1].irv, cur, rate)}</td>
                ))}
                <td className="nt"></td>
              </tr>
              <tr className="row-total">
                <td>Résultat net annuel après IR</td>
                {sc.map((x) => (
                  <td key={x[0]}>
                    <NumVal v={x[1].after} cur={cur} rate={rate} />
                  </td>
                ))}
                <td className="nt"></td>
              </tr>
              <tr>
                <td>Marge nette avant IR</td>
                {sc.map((x) => (
                  <td key={x[0]}>{x[1].CA ? pc(x[1].net / x[1].CA) : '—'}</td>
                ))}
                <td className="nt"></td>
              </tr>
              <tr>
                <td>Écart avec le scénario Réaliste</td>
                {sc.map((x) => (
                  <td key={x[0]}>
                    <NumVal v={x[1].net - re.net} cur={cur} rate={rate} />
                  </td>
                ))}
                <td className="nt"></td>
              </tr>
              <tr>
                <td>Verdict</td>
                {sc.map((x) => (
                  <td key={x[0]}>
                    <StatusPill
                      tone={
                        x[1].hs.sn >= 0 && x[1].bs.sn >= 0
                          ? 'ok'
                          : x[1].net >= 0
                          ? 'warn'
                          : 'bad'
                      }
                    >
                      {ver(x[1])}
                    </StatusPill>
                  </td>
                ))}
                <td className="nt"></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[var(--mut)] mt-3 mb-0">
          Contrôle : Réaliste = Dashboard →{' '}
          <b className={Math.abs(re.net - X.b.net) < 1 ? 'text-[var(--g)]' : 'text-[var(--r)]'}>
            {Math.abs(re.net - X.b.net) < 1 ? 'OK' : 'Écart'}
          </b>
        </p>
      </SectionCard>

      <SectionCard
        title="Rotations mensuelles nécessaires pour TRI cible (12 %, 25 %, 40 %)"
        icon={<Gauge className="w-4 h-4" />}
      >
        {nearRotWarning && nearRotWarning.rotNeeded !== null && (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-[color-mix(in_srgb,var(--a)_40%,transparent)] bg-[color-mix(in_srgb,var(--a)_10%,transparent)] px-3.5 py-2.5 text-xs text-[var(--ink)] flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-[var(--a)] shrink-0 mt-0.5" />
            <span>
              {avgRot < nearRotWarning.rotNeeded ? (
                <>
                  <b>Alerte seuil :</b> vos rotations moyennes actuelles ({d1(avgRot)} rot/mois)
                  sont sous le seuil requis ({d1(nearRotWarning.rotNeeded)} rot/mois) pour un TRI de{' '}
                  {pc(nearRotWarning.targetIrr)}.
                </>
              ) : (
                <>
                  <b>Proximité de seuil :</b> vos rotations moyennes ({d1(avgRot)} rot/mois) sont
                  proches du seuil de {d1(nearRotWarning.rotNeeded)} rot/mois (TRI{' '}
                  {pc(nearRotWarning.targetIrr)}).
                </>
              )}
            </span>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>TRI cible</th>
                <th>Rotations / mois requises</th>
                <th>Volume riz annuel</th>
                <th>Résultat net A1</th>
                <th>Écart vs HS / BS actuels</th>
              </tr>
            </thead>
            <tbody>
              {rotTargets.map((row) => (
                <tr key={row.targetIrr}>
                  <td className="font-semibold">{pc(row.targetIrr)}</td>
                  <td className="font-num font-bold">
                    {row.rotNeeded === null ? 'Hors plage' : `${d1(row.rotNeeded)} rot/mois`}
                  </td>
                  <td>{row.rotNeeded === null ? '—' : `${fq(row.annualRiceKg)} kg`}</td>
                  <td>
                    {row.rotNeeded === null ? (
                      '—'
                    ) : (
                      <NumVal v={row.annualNetAfterIr} cur={cur} rate={rate} />
                    )}
                  </td>
                  <td className="font-num text-xs">
                    {row.deltaVsHs === null || row.deltaVsBs === null
                      ? '—'
                      : `HS ${row.deltaVsHs >= 0 ? '+' : ''}${d1(row.deltaVsHs)} · BS ${row.deltaVsBs >= 0 ? '+' : ''}${d1(row.deltaVsBs)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};
