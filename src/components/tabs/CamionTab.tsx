import React from 'react';
import { BarChart3, Landmark, SlidersHorizontal, Truck, Wallet } from 'lucide-react';
import { d1, f0, fq, pc } from '../../engine/currency';
import { NumericStepper } from '../ui/NumericStepper';
import { IntroBanner, NumVal, SectionCard, StatusPill } from '../ui/SharedUI';
import type { TabProps } from './DashboardTab';

export const CamionTab: React.FC<TabProps> = ({
  state: p,
  analysis: X,
  cur,
  rate,
  onChangeValue,
  onOpenHelp,
}) => {
  const n = p.camN;
  const pr = p.camP;
  const rateVal = p.r;
  const F0 = Math.round((X.fdr + p.buf) / 1e3) * 1e3;
  const F1 = X.F;

  const ev = (Fv: number) => {
    const v = X.npvF(Fv, rateVal);
    const t = X.irrF(Fv);
    return {
      F: Fv,
      van: v,
      tri: t,
      roi: Fv ? X.b.after / Fv : 0,
      pb: X.pbF(Fv),
      ok: v > 0 && t !== null && t > rateVal,
    };
  };

  const A = ev(F0);
  const B = ev(F1);
  const pmax = n > 0 ? A.van / n : null;
  const pbT = (v: number | null) => (v === null ? '> 36 mois' : d1(v) + ' mois');
  const tr = (v: number | null) => (v === null ? 'n/d' : pc(v));

  const numInput = (k: string) => (
    <NumericStepper
      k={k}
      scale={1}
      state={p}
      cur={cur}
      rate={rate}
      onChangeValue={(key, v) => onChangeValue(key, v)}
    />
  );

  return (
    <div>
      <IntroBanner
        title="Camion : le projet reste-t-il bénéfique avec l’achat d’un camion ?"
        text="Le camion est financé par le fonds à lever. Prix et nombre se modifient ici ou dans le Dashboard (cases jaunes). Hypothèse prudente : pas d’amortissement fiscal ni de valeur de revente du camion."
        onOpenHelp={onOpenHelp}
      />

      <SectionCard title="Paramètres" icon={<Truck className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Camion — prix unitaire (Ar)</td>
                <td>{numInput('camP')}</td>
              </tr>
              <tr>
                <td>Camion — nombre</td>
                <td>{numInput('camN')}</td>
              </tr>
              <tr className="row-total">
                <td>Investissement camion</td>
                <td>{f0(X.cam, cur, rate)}</td>
              </tr>
              <tr>
                <td>Taux d’actualisation</td>
                <td>{pc(rateVal)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[var(--mut)] mt-3 mb-0 leading-relaxed">
          {n > 0
            ? 'Camion inclus dans le calcul.'
            : 'Aucun camion inclus (nombre = 0) : la colonne « Avec camion » est identique à « Sans camion ».'}{' '}
          Les deux colonnes reprennent les mêmes flux d’exploitation (ceux du Dashboard) : ajustez
          entretien véhicule, carburant et transport selon le cas, comme l’indiquent les contrôles
          automatiques.
        </p>
      </SectionCard>

      <SectionCard title="Flux de trésorerie" icon={<Wallet className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th></th>
                <th>Sans camion</th>
                <th>Avec camion</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Année 0 — fonds à lever</td>
                <td>
                  <NumVal v={-F0} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={-F1} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>Année 1 — résultat net après IR</td>
                <td>
                  <NumVal v={X.g[0]} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={X.g[0]} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>Année 2 — résultat net après IR</td>
                <td>
                  <NumVal v={X.g[1]} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={X.g[1]} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>Année 3 — résultat net après IR</td>
                <td>
                  <NumVal v={X.g[2]} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={X.g[2]} cur={cur} rate={rate} />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Indicateurs" icon={<BarChart3 className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Indicateur</th>
                <th>Sans camion</th>
                <th>Avec camion</th>
                <th>Écart</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Fonds à lever</td>
                <td>{f0(F0, cur, rate)}</td>
                <td>{f0(F1, cur, rate)}</td>
                <td>
                  <NumVal v={F1 - F0} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>ROI (bénéfice A1 après IR / fonds)</td>
                <td>{pc(A.roi)}</td>
                <td>{pc(B.roi)}</td>
                <td>{pc(B.roi - A.roi)}</td>
              </tr>
              <tr>
                <td>VAN (Ar)</td>
                <td>
                  <NumVal v={A.van} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={B.van} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={B.van - A.van} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>TRI</td>
                <td>{tr(A.tri)}</td>
                <td>{tr(B.tri)}</td>
                <td>{A.tri !== null && B.tri !== null ? pc(B.tri - A.tri) : '—'}</td>
              </tr>
              <tr>
                <td>Payback (mois, flux saisonniers)</td>
                <td>{pbT(A.pb)}</td>
                <td>{pbT(B.pb)}</td>
                <td>
                  {A.pb !== null && B.pb !== null ? d1(B.pb - A.pb) + ' mois' : '—'}
                </td>
              </tr>
              <tr>
                <td>Verdict</td>
                <td>
                  <StatusPill tone={A.van > 0 ? 'ok' : 'bad'}>
                    {A.van > 0 ? 'Bénéfique ✓' : 'Refuser ✗'}
                  </StatusPill>
                </td>
                <td>
                  <StatusPill tone={B.ok ? 'ok' : 'bad'}>
                    {B.ok ? 'Toujours bénéfique ✓' : 'Plus rentable ✗'}
                  </StatusPill>
                </td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Seuil de rentabilité du camion" icon={<Landmark className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Prix unitaire maximum pour que la VAN reste positive</td>
                <td>{pmax === null ? '—' : pmax > 0 ? f0(pmax, cur, rate) : 'Aucun prix'}</td>
              </tr>
              <tr>
                <td>Marge par rapport au prix saisi</td>
                <td>
                  {pmax === null ? '—' : <NumVal v={pmax - pr} cur={cur} rate={rate} />}
                </td>
                {pmax !== null && (
                  <td className="nt">
                    Au-delà du prix maximum, la VAN (au taux retenu) devient négative.
                  </td>
                )}
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        title="Sensibilité au prix du camion"
        icon={<SlidersHorizontal className="w-4 h-4" />}
      >
        <p className="text-xs text-[var(--mut)] mb-3 mt-0">
          Les prix en jaune sont modifiables (nombre de camions : {fq(n)}). Fonds à lever = fonds de
          roulement + cash buffer + camion(s), arrondi au millier d’Ar.
        </p>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Prix unitaire du camion</th>
                <th>Fonds à lever</th>
                <th>VAN (Ar)</th>
                <th>TRI</th>
                <th>ROI (A1)</th>
                <th>Décision</th>
              </tr>
            </thead>
            <tbody>
              {p.cp.map((pv, i) => {
                const Fv = Math.round((X.fdr + p.buf + pv * n) / 1e3) * 1e3;
                const e = ev(Fv);
                return (
                  <tr key={i}>
                    <td>{numInput(`cp.${i}`)}</td>
                    <td>{f0(Fv, cur, rate)}</td>
                    <td>
                      <NumVal v={e.van} cur={cur} rate={rate} />
                    </td>
                    <td>{tr(e.tri)}</td>
                    <td>{pc(e.roi)}</td>
                    <td>
                      <StatusPill tone={e.ok ? 'ok' : 'bad'}>
                        {e.ok ? 'Investir ✓' : 'Refuser ✗'}
                      </StatusPill>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};
