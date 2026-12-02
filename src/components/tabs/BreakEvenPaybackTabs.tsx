import React from 'react';
import { BarChart3, Crosshair, Info, Timer, TrendingUp } from 'lucide-react';
import { d1, dMn, f0, fMu, fq, pc } from '../../engine/currency';
import { LineChartSvg } from '../ui/Charts';
import { NumericStepper } from '../ui/NumericStepper';
import { HelpDot, IntroBanner, NumVal, SectionCard } from '../ui/SharedUI';
import type { TabProps } from './DashboardTab';

export const BreakEvenTab: React.FC<TabProps> = ({
  state: p,
  analysis: X,
  cur,
  rate,
  onChangeValue,
  onOpenHelp,
}) => {
  const b = X.b;
  const mv = b.vol / 12;
  const vs = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2].map((a) => a * mv);
  const bv = X.beVol / 12;

  return (
    <div>
      <IntroBanner
        title="Break-even : à partir de quel volume je ne perds plus d’argent ?"
        text="Toutes les valeurs viennent du Dashboard (aucune saisie, sauf le volume moyen par client). Le seuil est le niveau de ventes où la marge brute couvre exactement les charges fixes."
        onOpenHelp={onOpenHelp}
      />

      <SectionCard title="Break-even analysis — année 1" icon={<Crosshair className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Calcul</th>
                <th>Valeur</th>
                <th>Détail</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Charges fixes mensuelles</td>
                <td>{f0(b.F, cur, rate)}</td>
                <td className="nt">Dashboard — total des charges fixes par mois</td>
              </tr>
              <tr>
                <td>Charges fixes annuelles</td>
                <td>{f0(b.fx, cur, rate)}</td>
                <td className="nt">Charges fixes HS + BS (Dashboard)</td>
              </tr>
              <tr>
                <td>Taux de marge brute</td>
                <td>{pc(X.gm)}</td>
                <td className="nt">Marge brute / CA annuel</td>
              </tr>
              <tr>
                <td>Break-even CA annuel</td>
                <td>{isFinite(X.beCA) ? f0(X.beCA, cur, rate) : '—'}</td>
                <td className="nt">Charges fixes annuelles / taux de marge brute</td>
              </tr>
              <tr>
                <td>Break-even CA mensuel</td>
                <td>{isFinite(X.beCA) ? f0(X.beCA / 12, cur, rate) : '—'}</td>
                <td className="nt">Break-even CA annuel / 12 : CA minimum pour couvrir les charges fixes</td>
              </tr>
              <tr>
                <td>Prix moyen pondéré</td>
                <td>{f0(X.pm, cur, rate)}</td>
                <td className="nt">CA annuel / volume annuel</td>
              </tr>
              <tr>
                <td>Break-even volume annuel</td>
                <td>{isFinite(X.beVol) ? fq(X.beVol) : '—'}</td>
                <td className="nt">Break-even CA annuel / prix moyen pondéré</td>
              </tr>
              <tr>
                <td>Break-even volume mensuel</td>
                <td>{isFinite(bv) ? fq(bv) : '—'}</td>
                <td className="nt">Break-even volume annuel / 12</td>
              </tr>
              <tr>
                <td>Break-even en % de l’objectif annuel</td>
                <td>{isFinite(X.beVol) ? pc(X.beVol / b.vol) : '—'}</td>
                <td className="nt">Break-even volume annuel / volume annuel prévu</td>
              </tr>
              <tr>
                <td>
                  Marge de sécurité
                  <HelpDot label="Marge de sécurité" onOpenHelp={onOpenHelp} />
                </td>
                <td>{isFinite(X.sec) ? pc(X.sec) : '—'}</td>
                <td className="nt">1 − break-even en % de l’objectif : baisse de volume supportable avant perte</td>
              </tr>
              <tr>
                <td>Volume moyen par client (kg / mois)</td>
                <td>
                  <NumericStepper
                    k="cli"
                    scale={1}
                    state={p}
                    cur={cur}
                    rate={rate}
                    onChangeValue={(key, v) => onChangeValue(key, v)}
                  />
                </td>
                <td className="nt">Hypothèse à renseigner (repris de votre document : 300 kg/mois)</td>
              </tr>
              <tr>
                <td>Clients actifs nécessaires</td>
                <td>{isFinite(bv) && p.cli > 0 ? Math.ceil(bv / p.cli) : '—'}</td>
                <td className="nt">Break-even volume mensuel / volume moyen par client</td>
              </tr>
              <tr>
                <td>Délai de récupération du capital</td>
                <td>{X.pb === null ? '> 36 mois' : d1(X.pb) + ' mois'}</td>
                <td className="nt">Feuille Payback Period (flux saisonniers)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Seuils de vigilance opérationnelle" icon={<BarChart3 className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Seuil</th>
                <th>Volume mensuel (kg)</th>
                <th>CA mensuel ({cur === 'AR' ? 'M Ar' : 'k ' + (cur === 'EUR' ? '€' : '$')})</th>
                <th>Situation</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Break-even</td>
                <td>{isFinite(bv) ? fq(bv) : '—'}</td>
                <td>{isFinite(bv) ? dMn(bv * X.pm, cur, rate) : '—'}</td>
                <td className="nt">Seuil minimum — charges fixes exactement couvertes</td>
              </tr>
              <tr>
                <td>80 % de l’objectif</td>
                <td>{fq(0.8 * mv)}</td>
                <td>{dMn(0.8 * mv * X.pm, cur, rate)}</td>
                <td className="nt">Au-dessus du seuil — bénéfice positif mais partiel</td>
              </tr>
              <tr>
                <td>Objectif de base</td>
                <td>{fq(mv)}</td>
                <td>{dMn(mv * X.pm, cur, rate)}</td>
                <td className="nt">
                  Plan nominal — résultat par mois : HS {fMu(b.hs.mn, cur, rate)} / BS{' '}
                  {fMu(b.bs.mn, cur, rate)}
                </td>
              </tr>
              <tr>
                <td>120 % de l’objectif</td>
                <td>{fq(1.2 * mv)}</td>
                <td>{dMn(1.2 * mv * X.pm, cur, rate)}</td>
                <td className="nt">Croissance forte — marge de sécurité renforcée</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[var(--mut)] mt-3 mb-0">
          Vérification : volume × prix = CA mensuel →{' '}
          {isFinite(bv) ? f0(bv * X.pm, cur, rate) : '—'} ={' '}
          {isFinite(X.beCA) ? f0(X.beCA / 12, cur, rate) : '—'}{' '}
          <b
            className={
              isFinite(bv) && Math.abs(bv * X.pm - X.beCA / 12) < 1
                ? 'text-[var(--g)]'
                : 'text-[var(--r)]'
            }
          >
            {isFinite(bv) && Math.abs(bv * X.pm - X.beCA / 12) < 1 ? 'OK' : 'Écart'}
          </b>
        </p>
      </SectionCard>

      <SectionCard title="Graphique du seuil" icon={<TrendingUp className="w-4 h-4" />}>
        <LineChartSvg
          series={[
            { values: vs.map((v) => v * X.pm), color: 'var(--g)' },
            { values: vs.map((v) => b.F + v * X.pm * (1 - X.gm)), color: 'var(--r)', dashed: true },
          ]}
          xs={vs}
          ariaLabel="Chiffre d’affaires et coûts selon le volume mensuel"
          markerX={isFinite(bv) ? bv : null}
          markerY={isFinite(bv) ? bv * X.pm : 0}
          xLabels={[
            [0, '0 kg'],
            [mv, 'Objectif'],
            [vs[7], fq(vs[7]) + ' kg'],
          ]}
        />
        <p className="text-xs text-[var(--mut)] mt-3 mb-0">
          Ligne verte : chiffre d’affaires. Ligne rouge pointillée : coûts. Le point orange est le
          seuil ({isFinite(bv) ? fq(bv) : '—'} kg par mois).
        </p>
      </SectionCard>

      <SectionCard title="Reconstruction pas à pas" icon={<Info className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Étape</th>
                <th>Calcul</th>
                <th>Résultat</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Étape 1 — Charges fixes annuelles</td>
                <td className="nt">Charges fixes mensuelles × mois de chaque saison</td>
                <td>{f0(b.fx, cur, rate)}</td>
              </tr>
              <tr>
                <td>Étape 2 — Taux de marge brute</td>
                <td className="nt">Marge brute / chiffre d’affaires</td>
                <td>{pc(X.gm)}</td>
              </tr>
              <tr>
                <td>Étape 3 — Break-even CA annuel</td>
                <td className="nt">Étape 1 / Étape 2</td>
                <td>{isFinite(X.beCA) ? f0(X.beCA, cur, rate) : '—'}</td>
              </tr>
              <tr>
                <td>Étape 4 — Break-even volume annuel</td>
                <td className="nt">(Étape 3 / CA total) × volume total</td>
                <td>{isFinite(X.beVol) ? fq(X.beVol) : '—'}</td>
              </tr>
              <tr>
                <td>Étape 5 — Break-even mensuel (volume)</td>
                <td className="nt">Étape 4 / 12</td>
                <td>{isFinite(bv) ? fq(bv) : '—'}</td>
              </tr>
              <tr>
                <td>Étape 6 — Break-even mensuel (CA)</td>
                <td className="nt">Étape 3 / 12</td>
                <td>{isFinite(X.beCA) ? f0(X.beCA / 12, cur, rate) : '—'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};

export const PaybackTab: React.FC<TabProps> = ({ analysis: X, cur, rate, onOpenHelp }) => {
  const b = X.b;
  const sv = (X.F / b.after) * 12;

  return (
    <div>
      <IntroBanner
        title="Payback : en combien de mois je récupère mon argent ?"
        text="Mois nécessaires pour que le cumul des flux nets après IR couvre le fonds investi. Les flux suivent la saisonnalité (haute saison, puis basse saison)."
        onOpenHelp={onOpenHelp}
      />

      <SectionCard title="Synthèse Payback" icon={<Timer className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Fonds investi</td>
                <td>{f0(X.F, cur, rate)}</td>
              </tr>
              <tr>
                <td>Flux net annuel après IR (Année 1)</td>
                <td>
                  <NumVal v={b.after} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr className="row-hl">
                <td>Payback (mois, flux saisonniers)</td>
                <td>{X.pb === null ? '> 36' : d1(X.pb)}</td>
              </tr>
              <tr>
                <td>Payback en années</td>
                <td>{X.pb === null ? '—' : d1(X.pb / 12)}</td>
              </tr>
              <tr>
                <td>Payback simple (fonds / flux annuel × 12)</td>
                <td>{b.after > 0 ? d1(sv) : '—'}</td>
                <td className="nt">Repère : suppose un flux régulier toute l’année</td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Trésorerie cumulée après fonds investi" icon={<TrendingUp className="w-4 h-4" />}>
        <LineChartSvg
          series={[{ values: X.rows.map((x) => x[4]), color: 'var(--g)' }]}
          xs={X.rows.map((x) => x[0])}
          ariaLabel="Trésorerie cumulée"
          xLabels={[
            [1, 'M1'],
            [12, 'M12'],
            [24, 'M24'],
            [36, 'M36'],
          ]}
          markerX={X.pb}
          markerY={0}
        />
        <p className="text-xs text-[var(--mut)] mt-3 mb-0">
          Le point orange marque le mois de récupération du capital.
        </p>
      </SectionCard>

      <SectionCard title="Détail mois par mois" icon={<BarChart3 className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Mois</th>
                <th>Période</th>
                <th>Résultat du mois (avant IR)</th>
                <th>Flux net du mois (après IR)</th>
                <th>Cumul après fonds investi</th>
                <th>Mois de récupération</th>
              </tr>
            </thead>
            <tbody>
              {X.rows.map((x) => (
                <tr key={x[0]} className={x[4] >= 0 ? 'row-hl' : ''}>
                  <td>{x[0]}</td>
                  <td>{x[1]}</td>
                  <td>
                    <NumVal v={x[2]} cur={cur} rate={rate} />
                  </td>
                  <td>
                    <NumVal v={x[3]} cur={cur} rate={rate} />
                  </td>
                  <td>
                    <NumVal v={x[4]} cur={cur} rate={rate} />
                  </td>
                  <td>{x[5] === null ? '' : d1(x[5])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[var(--mut)] mt-3 mb-0">
          Lecture : la ligne passe au vert dès que le capital est récupéré. Les années 2 et 3
          reprennent la feuille Projection (flux annuel / 12).
        </p>
      </SectionCard>
    </div>
  );
};
