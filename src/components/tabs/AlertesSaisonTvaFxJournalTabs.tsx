import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarRange,
  CheckCircle2,
  Download,
  FlaskConical,
  Receipt,
  Trash2,
} from 'lucide-react';
import type { JournalEntry } from '../../types/finance';
import { d1, f0, fq, pc } from '../../engine/currency';
import { full, fxOf, fv, lbl, sacN } from '../../engine/finance';
import { type SelfTestSummary, runFinancialSelfTests } from '../../engine/selfTests';
import { SeasonalityBarChartSvg } from '../ui/Charts';
import { NumericStepper } from '../ui/NumericStepper';
import { NumVal, SectionCard } from '../ui/SharedUI';
import type { TabProps } from './DashboardTab';

export const AlertesTab: React.FC<TabProps> = ({ state: p, analysis: X, cur, rate }) => {
  const b = X.b;
  const fx = fxOf(p);
  const mo = fx ? p.buf / fx : 1e9;
  const w = Math.min(b.hs.mn, b.bs.mn);
  const rs = X.rows.slice(0, 12);
  const neg = rs.filter((x) => x[3] < 0).length;
  const rcM = Math.max(b.hs.rc, b.bs.rc);
  const cov = rcM ? p.buf / rcM : 1e9;
  const need = Math.max(b.hs.rc * b.hs.rot, b.bs.rc * b.bs.rot);
  const cv2 = need ? p.buf / need : 1e9;
  const ST = ['✅ OK', '⚠️ À surveiller', '🔴 Critique'];

  const L: [string, React.ReactNode, number][] = [
    ['Tampon / charges fixes', d1(mo) + ' mois', mo < 1 ? 2 : mo < 3 ? 1 : 0],
    ['Pire mois de l’année', <NumVal key="w" v={w} cur={cur} rate={rate} />, w < 0 ? 2 : 0],
    ['Mois négatifs (12 premiers)', neg + ' / 12', neg ? 1 : 0],
    ['BFR : coût d’une rotation', f0(rcM, cur, rate), 0],
    ['Rotations financées par le tampon', d1(cov), cov < 1 ? 2 : cov < 2 ? 1 : 0],
    ['BFR mensuel (cash engagé)', f0(need, cur, rate), 0],
    ['Mois de BFR couverts par le tampon', d1(cv2), cv2 < 1 ? 2 : cv2 < 2 ? 1 : 0],
    ['Stock paddy par rotation', f0(p.paddyKg, cur, rate) + ' kg', 0],
    ['Riz produit par rotation', f0(b.hs.rice, cur, rate) + ' kg', 0],
  ];

  const c2 = L.filter((x) => x[2] === 2).length;
  const c1 = L.filter((x) => x[2] === 1).length;

  return (
    <SectionCard title="Alertes trésorerie et BFR / stock" icon={<AlertTriangle className="w-4 h-4" />}>
      <p className="text-xs text-[var(--mut)] mt-0 mb-3">
        {c2 ? (
          <b className="text-[var(--r)]">{c2} alerte(s) critique(s)</b>
        ) : (
          'Aucune alerte critique'
        )}
        {c1 ? `, ${c1} point(s) à surveiller` : ''}. Tampon actuel : {f0(p.buf, cur, rate)}.
        Modifiez-le dans Démarrage.
      </p>
      <div className="overflow-x-auto">
        <table className="fin-table">
          <thead>
            <tr>
              <th>Indicateur</th>
              <th>Valeur</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {L.map((x) => (
              <tr key={x[0]}>
                <td>{x[0]}</td>
                <td>{x[1]}</td>
                <td>{ST[x[2]]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-[var(--mut)] mt-3 mb-0">
        BFR = argent à avancer avant d’encaisser la vente d’une rotation (paddy, carburant, sacs,
        frais).
      </p>
    </SectionCard>
  );
};

export const SaisonnaliteTab: React.FC<TabProps> = ({ analysis: X, cur, rate }) => {
  const b = X.b;
  const g = (s: 'hs' | 'bs') => {
    const q = b[s];
    const ca = q.ca * q.rot;
    return [ca, q.ca ? q.ben / q.ca : 0, q.bm, b.F, ca ? q.mn / ca : 0, q.ben > 0 ? b.F / q.ben : null, q.rot] as const;
  };
  const h = g('hs');
  const l = g('bs');

  return (
    <div>
      <SectionCard
        title="Saisonnalité — résultat mensuel (12 premiers mois)"
        icon={<CalendarRange className="w-4 h-4" />}
      >
        <SeasonalityBarChartSvg rows={X.rows} />
        <p className="text-xs text-[var(--mut)] mt-3 mb-0">
          Vert : haute saison, ambre : basse saison, rouge : mois déficitaire. Résultat avant impôt.
        </p>
      </SectionCard>

      <SectionCard title="Effet sur les marges" icon={<BarChart3 className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th></th>
                <th>Haute saison</th>
                <th>Basse saison</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Chiffre d’affaires / mois</td>
                <td>{f0(h[0], cur, rate)}</td>
                <td>{f0(l[0], cur, rate)}</td>
              </tr>
              <tr>
                <td>Marge brute (par rotation)</td>
                <td>{pc(h[1])}</td>
                <td>{pc(l[1])}</td>
              </tr>
              <tr>
                <td>Résultat avant charges fixes / mois</td>
                <td>
                  <NumVal v={h[2]} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={l[2]} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>Charges fixes / mois</td>
                <td>{f0(h[3], cur, rate)}</td>
                <td>{f0(l[3], cur, rate)}</td>
              </tr>
              <tr>
                <td>Marge nette</td>
                <td>{pc(h[4])}</td>
                <td>{pc(l[4])}</td>
              </tr>
              <tr>
                <td>Rotations mini pour l’équilibre</td>
                <td>{h[5] === null ? '—' : d1(h[5])}</td>
                <td>{l[5] === null ? '—' : d1(l[5])}</td>
              </tr>
              <tr>
                <td>Rotations prévues</td>
                <td>{d1(h[6])}</td>
                <td>{d1(l[6])}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};

export const TvaTaxesTab: React.FC<TabProps> = ({
  state: p,
  analysis: X,
  cur,
  rate,
  onChangeValue,
}) => {
  const b = X.b;
  const sac = sacN(p)[1];
  const tx = p.tvaTx;
  const Z = (['hs', 'bs'] as const).map((k) => {
    const q = b[k];
    const n = q.rot * q.m;
    return { n, carb: q.carb * n, sd: (sac + p.dec * p.paddyKg) * n };
  });
  const ca = b.CA;
  const col = ca * p.tvaCa * tx;
  const ded = tx * Z.reduce((a, z) => a + z.carb * p.tvaCarb + z.sd * p.tvaSd, 0);
  const net = col - ded;
  const nr = Z[0].n + Z[1].n;
  const ris = p.tcR * p.paddyKg * nr;
  const lp = p.tcL * nr;
  const pat = p.tcP * 12;
  const tot = ris + lp + pat;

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
      <SectionCard title="TVA" icon={<Receipt className="w-4 h-4" />}>
        <p className="text-xs text-[var(--mut)] mt-0 mb-3">
          Hypothèses indicatives à confirmer avec votre comptable : par défaut le riz est vendu
          sans TVA et la TVA payée sur les achats reste un coût. Mettez une part de CA taxable
          pour simuler l’assujettissement.
        </p>
        <div className="overflow-x-auto mb-3">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Taux de TVA (%)</td>
                <td>{numInput('tvaTx', 100)}</td>
              </tr>
              <tr>
                <td>Part du CA soumise à la TVA (%)</td>
                <td>{numInput('tvaCa', 100)}</td>
              </tr>
              <tr>
                <td>Carburant : part de TVA déductible (%)</td>
                <td>{numInput('tvaCarb', 100)}</td>
              </tr>
              <tr>
                <td>Sacs et décorticage : part de TVA applicable (%)</td>
                <td>{numInput('tvaSd', 100)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Chiffre d’affaires annuel</td>
                <td>{f0(ca, cur, rate)}</td>
                <td></td>
              </tr>
              <tr>
                <td>TVA collectée</td>
                <td>{f0(col, cur, rate)}</td>
                <td></td>
              </tr>
              <tr>
                <td>TVA sur achats (carburant, sacs, décorticage)</td>
                <td>{f0(ded, cur, rate)}</td>
                <td></td>
              </tr>
              <tr className="row-total">
                <td>TVA nette à payer</td>
                <td>
                  <NumVal v={net} cur={cur} rate={rate} />
                </td>
                <td className="nt">négatif = crédit de TVA ou coût non récupéré</td>
              </tr>
              <tr>
                <td>Seuil de 400 M Ar (repris du projet)</td>
                <td>{ca > 4e8 ? '🔴 dépassé' : '✅ sous le seuil'}</td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Taxes communales" icon={<Receipt className="w-4 h-4" />}>
        <p className="text-xs text-[var(--mut)] mt-0 mb-3">
          Valeurs de départ : commune rizicole type Alaotra. Remplacez-les par celles de votre
          commune.
        </p>
        <div className="overflow-x-auto mb-3">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Ristourne communale (Ar/kg de paddy)</td>
                <td>{numInput('tcR', 1)}</td>
              </tr>
              <tr>
                <td>Laissez-passer (Ar/rotation)</td>
                <td>{numInput('tcL', 1)}</td>
              </tr>
              <tr>
                <td>IFPB et patente (Ar/mois)</td>
                <td>{numInput('tcP', 1)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Ristourne sur le paddy</td>
                <td>{f0(ris, cur, rate)}</td>
                <td></td>
              </tr>
              <tr>
                <td>Laissez-passer</td>
                <td>{f0(lp, cur, rate)}</td>
                <td></td>
              </tr>
              <tr>
                <td>IFPB et patente</td>
                <td>{f0(pat, cur, rate)}</td>
                <td></td>
              </tr>
              <tr className="row-total">
                <td>Total annuel</td>
                <td>{f0(tot, cur, rate)}</td>
                <td></td>
              </tr>
              <tr>
                <td>Poids sur le chiffre d’affaires</td>
                <td>{ca ? pc(tot / ca) : '—'}</td>
                <td></td>
              </tr>
              <tr>
                <td>Résultat avant impôt après taxes</td>
                <td>
                  <NumVal v={b.net - tot} cur={cur} rate={rate} />
                </td>
                <td className="nt">si ces taxes ne sont pas déjà dans vos charges</td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};

export const RisqueChangeTab: React.FC<TabProps> = ({
  state: p,
  analysis: X,
  cur,
  rate,
  onChangeValue,
}) => {
  const sac = sacN(p)[1];
  const n = X.b.hs.rot * X.b.hs.m + X.b.bs.rot * X.b.bs.m;
  const sA = sac * n;
  const V = [...new Set([-0.1, 0.1, 0.2, p.fxV])].sort((a, c) => a - c);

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
    <SectionCard title="Risque de change EUR / USD" icon={<BarChart3 className="w-4 h-4" />}>
      <p className="text-xs text-[var(--mut)] mt-0 mb-3">
        Part de vos achats payée en devises. Si l’ariary se déprécie, le matériel (€) et les sacs
        ($) coûtent plus cher. Cours de la barre : 1 € = {fq(rate.EUR)} Ar, 1 $ = {fq(rate.USD)}{' '}
        Ar.
      </p>

      <div className="overflow-x-auto mb-3">
        <table className="fin-table">
          <tbody>
            <tr>
              <td>Matériel importé en € (%)</td>
              <td>{numInput('fxM')}</td>
            </tr>
            <tr>
              <td>Sacs importés en $ (%)</td>
              <td>{numInput('fxS')}</td>
            </tr>
            <tr>
              <td>Dépréciation de l’ariary testée (%)</td>
              <td>{numInput('fxV')}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto mb-3">
        <table className="fin-table">
          <tbody>
            <tr>
              <td>Exposition matériel</td>
              <td>{fq((p.mat * p.fxM) / rate.EUR)} €</td>
            </tr>
            <tr>
              <td>Exposition sacs par an</td>
              <td>{fq((sA * p.fxS) / rate.USD)} $</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto">
        <table className="fin-table">
          <thead>
            <tr>
              <th>Ariary</th>
              <th>Surcoût matériel</th>
              <th>Surcoût sacs / an</th>
              <th>Fonds à lever</th>
              <th>Résultat annuel</th>
              <th>VAN</th>
            </tr>
          </thead>
          <tbody>
            {V.map((v) => {
              const Y = full({
                ...p,
                mat: p.mat * (1 + p.fxM * v),
                sacR: p.sacR.map((x) => (x[0] === p.sacSel ? [x[0], x[1] * (1 + p.fxS * v)] : x)),
              });
              return (
                <tr key={v}>
                  <td>{(v > 0 ? '+' : '') + pc(v)}</td>
                  <td>{f0(p.mat * p.fxM * v, cur, rate)}</td>
                  <td>{f0(sA * p.fxS * v, cur, rate)}</td>
                  <td>
                    <NumVal v={Y.F - X.F} cur={cur} rate={rate} />
                  </td>
                  <td>
                    <NumVal v={Y.b.after - X.b.after} cur={cur} rate={rate} />
                  </td>
                  <td>
                    <NumVal v={Y.van - X.van} cur={cur} rate={rate} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-[var(--mut)] mt-3 mb-0">
        Écarts par rapport à la situation actuelle, calculés avec le modèle complet.
      </p>
    </SectionCard>
  );
};

interface JournalTabProps extends TabProps {
  log: JournalEntry[];
  onExportCsv: () => void;
  onClearLog: () => void;
}

export const JournalTab: React.FC<JournalTabProps> = ({
  state,
  log,
  onExportCsv,
  onClearLog,
}) => {
  const [testSummary, setTestSummary] = useState<SelfTestSummary | null>(null);
  const L = [...log].reverse();
  const dt = (t: number) =>
    new Date(t).toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <div>
      <SectionCard title="Journal des modifications" icon={<BookOpen className="w-4 h-4" />}>
        <p className="text-xs text-[var(--mut)] mt-0 mb-3">
          Chaque changement de valeur est enregistré dans ce navigateur (300 dernières lignes). Les
          modifications répétées d’une même case en moins de 8 secondes sont regroupées.
        </p>

        {L.length ? (
          <div className="overflow-x-auto">
            <table className="fin-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Élément</th>
                  <th>Avant</th>
                  <th>Après</th>
                </tr>
              </thead>
              <tbody>
                {L.map((x, idx) =>
                  x.n ? (
                    <tr key={idx}>
                      <td>{dt(x.t)}</td>
                      <td>
                        <b>{x.n}</b>
                      </td>
                      <td>—</td>
                      <td>{x.c} valeur(s)</td>
                    </tr>
                  ) : (
                    <tr key={idx}>
                      <td>{dt(x.t)}</td>
                      <td>{lbl(x.k || '', state)}</td>
                      <td>{fv(x.k || '', x.a)}</td>
                      <td>{fv(x.k || '', x.b)}</td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-[var(--mut)] my-4">
            Aucune modification enregistrée pour l’instant.
          </p>
        )}

        <div className="no-print flex flex-wrap gap-2.5 mt-4">
          <button
            type="button"
            onClick={onExportCsv}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold text-[var(--on)] inline-flex items-center gap-1.5 cursor-pointer"
            style={{ background: 'linear-gradient(135deg, var(--pb), var(--tb))' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exporter (CSV)</span>
          </button>
          <button
            type="button"
            onClick={onClearLog}
            className="px-3.5 py-2 rounded-lg border border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--hd)] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-[var(--r)]" />
            <span>Vider le journal</span>
          </button>
          <button
            type="button"
            onClick={() => setTestSummary(runFinancialSelfTests(true))}
            className="px-3.5 py-2 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] text-[var(--ink)] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--p)] cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5 text-[var(--p)]" />
            <span>Exécuter les tests modèle (console)</span>
          </button>
        </div>
      </SectionCard>

      {testSummary && (
        <SectionCard
          title={`Tests automatiques du moteur financier — ${testSummary.passed}/${testSummary.total} réussis`}
          icon={<CheckCircle2 className="w-4 h-4" />}
        >
          <div className="overflow-x-auto">
            <table className="fin-table">
              <thead>
                <tr>
                  <th>Test unitaire</th>
                  <th>Statut</th>
                  <th>Attendu</th>
                  <th>Observé</th>
                </tr>
              </thead>
              <tbody>
                {testSummary.results.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>
                      <span
                        className={`font-num text-xs font-bold ${
                          r.pass ? 'text-[var(--g)]' : 'text-[var(--r)]'
                        }`}
                      >
                        {r.pass ? 'PASS' : 'FAIL'}
                      </span>
                    </td>
                    <td className="font-num text-xs">{r.expected}</td>
                    <td className="font-num text-xs">{r.actual}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}
    </div>
  );
};
