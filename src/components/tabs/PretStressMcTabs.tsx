import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Gauge,
  Landmark,
  Loader2,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { d1, f0, fM, fq, pc } from '../../engine/currency';
import {
  type MonteCarloResult,
  computeLoan,
  computeRotationTargetsTable,
  full,
  mcRun,
} from '../../engine/finance';
import type { MonteCarloWorkerResponse } from '../../workers/monteCarlo.worker';
import { LineChartSvg, MonteCarloHistogram } from '../ui/Charts';
import { NumericStepper } from '../ui/NumericStepper';
import { IntroBanner, NumVal, SectionCard } from '../ui/SharedUI';
import type { TabProps } from './DashboardTab';

export const PretTab: React.FC<TabProps> = ({
  state: p,
  analysis: X,
  cur,
  rate,
  onChangeValue,
}) => {
  const L = computeLoan(p, X);
  const ds = (y: number) => (L.ys[y] > 0 ? d1(L.yf[y] / L.ys[y]) : '—');
  const pT = (v: number | null) => (v === null ? '—' : pc(v));
  const pM = (v: number | null) => (v === null ? '> 36' : d1(v));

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

  return (
    <div>
      <IntroBanner
        title="Prêt : combien emprunter, à quel coût, et que reste-t-il pour moi ?"
        text="Une part du fonds à lever est financée par un prêt (intérêts seuls pendant le différé, puis mensualités constantes). Les flux du Payback sont repris, la mensualité est déduite, et le cumul part des seuls fonds propres."
      />

      <SectionCard title="Paramètres du prêt" icon={<Landmark className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Part du fonds à lever financée par le prêt (%)</td>
                <td>{numInput('lnP', 100)}</td>
                <td className="nt">Valeur d’exemple : à remplacer par l’offre de la banque</td>
              </tr>
              <tr>
                <td>Taux d’intérêt annuel (%)</td>
                <td>{numInput('lnR', 100)}</td>
                <td></td>
              </tr>
              <tr>
                <td>Durée du prêt (mois)</td>
                <td>{numInput('lnN', 1)}</td>
                <td></td>
              </tr>
              <tr>
                <td>Différé : intérêts seuls (mois)</td>
                <td>{numInput('lnG', 1)}</td>
                <td></td>
              </tr>
              <tr>
                <td>Fonds à lever (investissement)</td>
                <td>{f0(L.F, cur, rate)}</td>
                <td></td>
              </tr>
              <tr className="row-hl">
                <td>Montant du prêt</td>
                <td>{f0(L.L, cur, rate)}</td>
                <td></td>
              </tr>
              <tr className="row-hl">
                <td>Fonds propres à apporter</td>
                <td>{f0(L.eq, cur, rate)}</td>
                <td></td>
              </tr>
              <tr>
                <td>Mensualité après différé</td>
                <td>{f0(L.A, cur, rate)}</td>
                <td></td>
              </tr>
              <tr>
                <td>Intérêts payés sur 36 mois</td>
                <td>{f0(L.ti, cur, rate)}</td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>
        {L.n > 36 && (
          <p className="text-xs text-[var(--mut)] mt-3 mb-0">
            Le prêt dure {L.n} mois : les 36 mois affichés ne couvrent pas tout le remboursement.
          </p>
        )}
      </SectionCard>

      <SectionCard title="Indicateurs — sans et avec prêt" icon={<BarChart3 className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Indicateur</th>
                <th>Sans prêt</th>
                <th>Avec prêt</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Argent à apporter par les associés</td>
                <td>{f0(L.F, cur, rate)}</td>
                <td>{f0(L.eq, cur, rate)}</td>
              </tr>
              <tr>
                <td>Payback (mois)</td>
                <td>{pM(X.pb)}</td>
                <td>{pM(L.pb)}</td>
              </tr>
              <tr>
                <td>VAN (taux {pc(p.r)})</td>
                <td>
                  <NumVal v={X.van} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={L.vanE} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>TRI (3 ans)</td>
                <td>{pT(X.tri)}</td>
                <td>{pT(L.triE)}</td>
              </tr>
              <tr>
                <td>Couverture de la dette — Année 1 (flux ÷ service)</td>
                <td>—</td>
                <td>{ds(0)}</td>
              </tr>
              <tr>
                <td>Couverture de la dette — Année 2</td>
                <td>—</td>
                <td>{ds(1)}</td>
              </tr>
              <tr>
                <td>Point bas du cumul (mois)</td>
                <td>
                  <NumVal v={Math.min(0, ...X.rows.map((x) => x[4]))} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={L.minc} cur={cur} rate={rate} />
                  {L.minm ? ` (M${L.minm})` : ''}
                </td>
              </tr>
              <tr>
                <td>Mois avec flux négatif après dette</td>
                <td>—</td>
                <td>{L.neg}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[var(--mut)] mt-3 mb-0 leading-relaxed">
          Couverture de la dette : au-dessus de 1,2 à 1,5, la banque est généralement à l’aise. En
          dessous de 1, les flux ne suffisent pas à payer la mensualité. Les intérêts ne sont pas
          déduits de l’IR ici : le calcul est prudent.
        </p>
      </SectionCard>

      <SectionCard
        title="Trésorerie cumulée — avec et sans prêt"
        icon={<TrendingUp className="w-4 h-4" />}
      >
        <LineChartSvg
          series={[
            { values: X.rows.map((x) => x[4]), color: 'var(--g)' },
            { values: L.rw.map((x) => x.c), color: 'var(--b)', dashed: true },
          ]}
          xs={L.rw.map((x) => x.m)}
          ariaLabel="Trésorerie cumulée avec et sans prêt"
          xLabels={[
            [1, 'M1'],
            [12, 'M12'],
            [24, 'M24'],
            [36, 'M36'],
          ]}
          markerX={L.pb}
          markerY={0}
        />
        <p className="text-xs text-[var(--mut)] mt-3 mb-0">
          <span className="font-bold text-[var(--g)]">━</span> Sans prêt ·{' '}
          <span className="font-bold text-[var(--b)]">╌</span> Avec prêt (cumul des fonds propres).
          Le point orange marque le payback avec prêt.
        </p>
      </SectionCard>

      <SectionCard title="Détail mois par mois" icon={<BarChart3 className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Mois</th>
                <th>Intérêts</th>
                <th>Capital remboursé</th>
                <th>Service de la dette</th>
                <th>Capital restant dû</th>
                <th>Flux net après dette</th>
                <th>Cumul fonds propres</th>
              </tr>
            </thead>
            <tbody>
              {L.rw.map((x) => (
                <tr key={x.m} className={x.c >= 0 ? 'row-hl' : ''}>
                  <td>{x.m}</td>
                  <td>{f0(x.it, cur, rate)}</td>
                  <td>{f0(x.pp, cur, rate)}</td>
                  <td>{f0(x.sv, cur, rate)}</td>
                  <td>{f0(x.bal, cur, rate)}</td>
                  <td>
                    <NumVal v={x.net} cur={cur} rate={rate} />
                  </td>
                  <td>
                    <NumVal v={x.c} cur={cur} rate={rate} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[var(--mut)] mt-3 mb-0">
          Lecture : la ligne passe au vert dès que les fonds propres sont récupérés.
        </p>
      </SectionCard>
    </div>
  );
};

export const StressTab: React.FC<TabProps> = ({ state: p, cur, rate, onChangeValue }) => {
  const hot = (q: typeof p) => ({
    ...q,
    hsCarb: q.hsCarb * (1 + p.sGas),
    bsCarb: q.bsCarb * (1 + p.sGas),
  });
  const rup = (q: typeof p) => ({
    ...q,
    hsRot: q.hsRot * (1 - p.sRup),
    bsRot: q.bsRot * (1 - p.sRup),
  });
  const cyc = (q: typeof p) => ({ ...q, hsRot: q.hsRot * (1 - p.sCyc) });
  const per = (q: typeof p) => ({ ...q, rend: Math.max(0, q.rend - p.sPer) });

  const sc = [
    ['Situation actuelle', full(p)],
    ['Rupture paddy', full(rup(p))],
    ['Choc gasoil', full(hot(p))],
    ['Pertes post-récolte', full(per(p))],
    ['Cyclone (HS)', full(cyc(p))],
    ['Tous les chocs', full(per(cyc(hot(rup(p)))))],
  ] as const;

  const B = sc[0][1];
  const ten = (Y: typeof B) => {
    const w = Math.min(Y.b.hs.mn, Y.b.bs.mn);
    return w >= 0 ? 'Sans limite' : d1(p.buf / -w) + ' mois';
  };
  const ver = (Y: typeof B) =>
    Y.b.after < 0 ? 'Déficitaire' : Y.b.hs.sn >= 0 && Y.b.bs.sn >= 0 ? 'Tient' : 'Une saison déficitaire';

  const numInput = (k: string) => (
    <NumericStepper
      k={k}
      scale={100}
      state={p}
      cur={cur}
      rate={rate}
      onChangeValue={(key, v) => onChangeValue(key, v)}
    />
  );

  return (
    <div>
      <SectionCard title="Stress test opérationnel" icon={<Zap className="w-4 h-4" />}>
        <p className="text-xs text-[var(--mut)] mt-0 mb-3">
          Chaque choc est appliqué seul, puis tous ensemble, sur vos valeurs actuelles. Modifiez les
          cases jaunes pour changer leur force. Le modèle garde un plancher de 0,5 rotation par
          mois.
        </p>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Rupture paddy : baisse des rotations (%)</td>
                <td>{numInput('sRup')}</td>
              </tr>
              <tr>
                <td>Choc gasoil : hausse du carburant (%)</td>
                <td>{numInput('sGas')}</td>
              </tr>
              <tr>
                <td>Pertes post-récolte : points de rendement perdus</td>
                <td>{numInput('sPer')}</td>
              </tr>
              <tr>
                <td>Cyclone : baisse des rotations en haute saison (%)</td>
                <td>{numInput('sCyc')}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Résultats par choc" icon={<BarChart3 className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th></th>
                {sc.map((x) => (
                  <th key={x[0]}>{x[0]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Résultat net annuel (après impôt)</td>
                {sc.map((x) => (
                  <td key={x[0]}>
                    <NumVal v={x[1].b.after} cur={cur} rate={rate} />
                  </td>
                ))}
              </tr>
              <tr>
                <td>Écart vs situation actuelle</td>
                {sc.map((x) => (
                  <td key={x[0]}>
                    <NumVal v={x[1].b.after - B.b.after} cur={cur} rate={rate} />
                  </td>
                ))}
              </tr>
              <tr>
                <td>Résultat haute saison</td>
                {sc.map((x) => (
                  <td key={x[0]}>
                    <NumVal v={x[1].b.hs.sn} cur={cur} rate={rate} />
                  </td>
                ))}
              </tr>
              <tr>
                <td>Résultat basse saison</td>
                {sc.map((x) => (
                  <td key={x[0]}>
                    <NumVal v={x[1].b.bs.sn} cur={cur} rate={rate} />
                  </td>
                ))}
              </tr>
              <tr>
                <td>VAN</td>
                {sc.map((x) => (
                  <td key={x[0]}>
                    <NumVal v={x[1].van} cur={cur} rate={rate} />
                  </td>
                ))}
              </tr>
              <tr>
                <td>Payback</td>
                {sc.map((x) => (
                  <td key={x[0]}>
                    {x[1].pb === null ? '> 36 mois' : d1(x[1].pb) + ' mois'}
                  </td>
                ))}
              </tr>
              <tr>
                <td>Tenue du tampon de trésorerie</td>
                {sc.map((x) => (
                  <td key={x[0]}>{ten(x[1])}</td>
                ))}
              </tr>
              <tr className="row-total">
                <td>Verdict</td>
                {sc.map((x) => (
                  <td key={x[0]}>{ver(x[1])}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[var(--mut)] mt-3 mb-0">
          Tenue du tampon : nombre de mois que votre tampon ({f0(p.buf, cur, rate)}) couvre si le
          pire mois de l’année reste négatif.
        </p>
      </SectionCard>
    </div>
  );
};

export const MonteCarloTab: React.FC<TabProps> = ({ state: p, cur, rate }) => {
  const [m, setM] = useState<MonteCarloResult | null>(null);
  const [computing, setComputing] = useState(true);
  const reqIdRef = useRef(0);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('../../workers/monteCarlo.worker.ts', import.meta.url), {
        type: 'module',
      });
      workerRef.current = worker;
      worker.onmessage = (e: MessageEvent<MonteCarloWorkerResponse>) => {
        if (e.data.id === reqIdRef.current) {
          setM(e.data.result);
          setComputing(false);
        }
      };
      worker.onerror = () => {
        setM(mcRun(p));
        setComputing(false);
      };
    } catch {
      workerRef.current = null;
    }
    return () => {
      worker?.terminate();
      workerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const id = ++reqIdRef.current;
    setComputing(true);
    if (workerRef.current) {
      workerRef.current.postMessage({ id, state: p });
    } else {
      const t = window.setTimeout(() => {
        if (id === reqIdRef.current) {
          setM(mcRun(p));
          setComputing(false);
        }
      }, 0);
      return () => window.clearTimeout(t);
    }
  }, [p]);

  const rotTargets = useMemo(() => computeRotationTargetsTable(p), [p]);
  const avgRot =
    p.hsM + p.bsM > 0 ? (p.hsRot * p.hsM + p.bsRot * p.bsM) / (p.hsM + p.bsM) : p.hsRot;
  const nearRotWarning = rotTargets.find(
    (row) => row.rotNeeded !== null && (avgRot < row.rotNeeded || Math.abs(avgRot - row.rotNeeded) <= 0.3)
  );

  const V = m?.V ?? [];
  const mn = V.length ? Math.min(...V) : 0;
  const mx = V.length ? Math.max(...V) : 0;

  return (
    <div>
      <SectionCard
        title="Simulation Monte Carlo — 1 000 tirages"
        icon={<ArrowLeftRight className="w-4 h-4" />}
        rightSlot={
          computing ? (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[color-mix(in_srgb,var(--p)_35%,transparent)] bg-[color-mix(in_srgb,var(--p)_10%,transparent)] text-xs font-semibold text-[var(--p)]"
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
              <span>Recalcul des 1 000 tirages…</span>
            </span>
          ) : (
            <span className="text-xs font-medium text-[var(--mut)]">Web Worker prêt</span>
          )
        }
      >
        <p className="text-xs text-[var(--mut)] mt-0 mb-3">
          Chaque tirage fait varier ensemble le rendement, les prix de vente, le prix du paddy et
          les rotations, entre vos bornes pessimiste et optimiste (onglet Scénarios). Calcul exécuté
          hors du thread UI principal (Web Worker) avec tirages reproductibles.
        </p>
        {computing && m && (
          <div className="mb-3 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] px-3 py-2 text-xs text-[var(--p)] flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none shrink-0" />
            <span>Actualisation asynchrone des simulations en cours sans bloquer l’interface…</span>
          </div>
        )}
        {m ? (
          <div className="overflow-x-auto">
            <table className="fin-table">
              <tbody>
                <tr className="row-total">
                  <td>Probabilité de VAN positive</td>
                  <td>{pc(m.pV)}</td>
                </tr>
                <tr>
                  <td>Probabilité de résultat annuel positif</td>
                  <td>{pc(m.pA)}</td>
                </tr>
                <tr>
                  <td>Probabilité de perte annuelle (résultat ≤ 0)</td>
                  <td className={m.pLoss > 0.05 ? 'text-[var(--r)] font-semibold' : ''}>
                    {pc(m.pLoss)}
                  </td>
                </tr>
                <tr>
                  <td>Probabilité que le TRI soit inférieur au taux exigé ({pc(p.r)})</td>
                  <td className={m.pTriBelow > 0.15 ? 'text-[var(--a)] font-semibold' : ''}>
                    {pc(m.pTriBelow)}
                  </td>
                </tr>
                <tr>
                  <td>VAN — cas défavorable (P10)</td>
                  <td>
                    <NumVal v={m.v[0] ?? 0} cur={cur} rate={rate} />
                  </td>
                </tr>
                <tr>
                  <td>VAN — médiane</td>
                  <td>
                    <NumVal v={m.v[1] ?? 0} cur={cur} rate={rate} />
                  </td>
                </tr>
                <tr>
                  <td>VAN — cas favorable (P90)</td>
                  <td>
                    <NumVal v={m.v[2] ?? 0} cur={cur} rate={rate} />
                  </td>
                </tr>
                <tr>
                  <td>TRI projet (100 %) — P10 · médiane · P90</td>
                  <td>{m.nt > 50 ? m.t.map((x) => (x === null ? '—' : pc(x))).join(' · ') : '—'}</td>
                </tr>
                <tr className="row-hl">
                  <td>TRI investisseur à 70 % — P10 · médiane · P90</td>
                  <td>
                    {m.ntInv > 50
                      ? m.tInv.map((x) => (x === null ? '—' : pc(x))).join(' · ')
                      : '—'}
                  </td>
                </tr>
                <tr>
                  <td>Probabilité TRI investisseur (70 %) &lt; {pc(p.r)}</td>
                  <td>{pc(m.pInvTriBelow)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-6 text-xs text-[var(--mut)]">
            Exécution des 1 000 tirages dans le Web Worker…
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Rotations mensuelles nécessaires pour un TRI de 12 %, 25 % et 40 %"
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
                  <b>Alerte seuil :</b> vos rotations moyennes ({d1(avgRot)} rot/mois) sont sous le
                  seuil requis ({d1(nearRotWarning.rotNeeded)} rot/mois) pour TRI{' '}
                  {pc(nearRotWarning.targetIrr)}.
                </>
              ) : (
                <>
                  <b>Alerte proximité :</b> vos rotations moyennes ({d1(avgRot)} rot/mois)
                  approchent le seuil de {d1(nearRotWarning.rotNeeded)} rot/mois (TRI{' '}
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
                <th>Écart vs HS / BS</th>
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

      <SectionCard title="Répartition de la VAN" icon={<BarChart3 className="w-4 h-4" />}>
        {V.length > 0 ? (
          <>
            <MonteCarloHistogram values={V} />
            <p className="text-xs text-[var(--mut)] mt-3 mb-0">
              De {fM(mn, cur, rate)} à {fM(mx, cur, rate)} (vert : VAN positive, rouge : négative).
            </p>
          </>
        ) : (
          <div className="py-6 text-xs text-[var(--mut)]">
            Préparation de l’histogramme…
          </div>
        )}
      </SectionCard>
    </div>
  );
};
