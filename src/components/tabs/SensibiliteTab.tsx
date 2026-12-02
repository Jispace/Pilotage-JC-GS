import React from 'react';
import { Info, SlidersHorizontal, Table2 } from 'lucide-react';
import { d1, f0, fM, fq, pc } from '../../engine/currency';
import { M } from '../../engine/finance';
import { NumericStepper } from '../ui/NumericStepper';
import { IntroBanner, NumVal, SectionCard } from '../ui/SharedUI';
import type { TabProps } from './DashboardTab';

export const SensibiliteTab: React.FC<TabProps> = ({
  state: p,
  analysis: X,
  cur,
  rate,
  onChangeValue,
  onOpenHelp,
}) => {
  const b = X.b;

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

  // Step-by-step example 1
  const e1 = (['hs', 'bs'] as const).map((s) => {
    const q = b[s];
    const riz = p.paddyKg * p.tr;
    const ca = riz * q.prix + p.paddyKg * (1 - p.tr) * p.sous;
    const ben = ca - q.rc;
    const bm = ben * p.tro;
    const mn = bm - b.F;
    return { riz, ca, rc: q.rc, ben, bm, mn, m: q.m, sn: mn * q.m };
  });
  const y1 = e1[0].sn + e1[1].sn;
  const lu = M(p, { rend: p.tr, rot: p.tro }).net;

  // Step-by-step example 2
  const e2 = (['hs', 'bs'] as const).map((s) => {
    const q = b[s];
    const ca = q.ca * (1 + p.tdv);
    const sc = p.paddyKg * q.pad * p.tda;
    const rc = q.rc + sc;
    const ben = ca - rc;
    const mn = ben * q.rot - b.F;
    return { ca, sc, rc, ben, mn, sn: mn * q.m };
  });
  const y2 = e2[0].sn + e2[1].sn;
  const lu2 = M(p, { dP: p.tdv, dA: p.tda }).net;

  const renderHeatmap = (
    rows: number[],
    cols: number[],
    fn: (a: number, c: number) => number,
    renderRowLabel: (a: number, i: number) => React.ReactNode,
    colLabel: (c: number) => string,
    isCurrent: (a: number, c: number) => boolean,
    cornerLabel = ''
  ) => {
    const all = rows.flatMap((a) => cols.map((c) => fn(a, c)));
    const mx = Math.max(...all.map(Math.abs)) || 1;
    return (
      <div className="overflow-x-auto">
        <table className="fin-table hm-table">
          <thead>
            <tr>
              <th>{cornerLabel}</th>
              {cols.map((c, j) => (
                <th key={j} className="text-center!">
                  {colLabel(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((a, i) => (
              <tr key={i}>
                <th className="text-left! bg-[var(--hd)] font-semibold">{renderRowLabel(a, i)}</th>
                {cols.map((c, j) => {
                  const v = fn(a, c);
                  const pct = Math.min(52, (Math.abs(v) / mx) * 52);
                  return (
                    <td
                      key={j}
                      className={isCurrent(a, c) ? 'cur' : ''}
                      style={{
                        background: `color-mix(in srgb, var(${v < 0 ? '--r' : '--g'}) ${pct}%, transparent)`,
                      }}
                    >
                      {fM(v, cur, rate)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderVerif = (a: number, z: number) => {
    const match = Math.abs(a - z) < 1;
    return (
      <b className={match ? 'text-[var(--g)]' : 'text-[var(--r)]'}>
        {match ? 'Identique' : 'Écart'}
      </b>
    );
  };

  return (
    <div>
      <IntroBanner
        title="Sensibilité : que se passe-t-il si les hypothèses changent ?"
        text="Le résultat dépend d’hypothèses incertaines (rendement du paddy, prix, rotations). Chaque case est un résultat net ANNUEL avant IR, en Ariary, quand on change deux hypothèses à la fois ; le reste reste identique au Dashboard. Les en-têtes jaunes sont modifiables."
        onOpenHelp={onOpenHelp}
      />

      <SectionCard title="Comment lire cet onglet" icon={<Info className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td className="font-semibold min-w-[140px] sm:w-48">Ce que contient une case</td>
                <td className="text-left! font-sans! text-[var(--ink)]">
                  Le résultat net sur 12 mois (avant IR), après achat du paddy, décorticage, docker,
                  sacs, carburant, frais administratifs et charges fixes (salaires, loyer,
                  entretien véhicule…).
                </td>
              </tr>
              <tr>
                <td className="font-semibold">Les couleurs</td>
                <td className="text-left! font-sans! text-[var(--ink)]">
                  Vert = bénéfice (plus foncé = gain plus élevé). Rouge = perte. Presque transparent
                  = proche de zéro, c’est le seuil de rentabilité.
                </td>
              </tr>
              <tr>
                <td className="font-semibold">La case encadrée</td>
                <td className="text-left! font-sans! text-[var(--ink)]">
                  Dans le tableau 1, elle correspond à votre Dashboard (rendement et rotations de la
                  haute saison), si ces valeurs figurent dans les en-têtes.
                </td>
              </tr>
              <tr>
                <td className="font-semibold">Votre Dashboard (haute saison)</td>
                <td className="text-left! font-sans! text-[var(--ink)]">
                  Rendement : {pc(p.rend)} · Rotations / mois : {d1(p.hsRot)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        title="Tableau 1 — Rendement paddy → riz × rotations par mois"
        icon={<Table2 className="w-4 h-4" />}
      >
        <p className="text-xs text-[var(--mut)] mt-0 mb-3">
          Et si on obtient plus ou moins de riz pour 100 kg de paddy (70 % = 70 kg de riz), et plus
          ou moins de rotations par mois ?
        </p>
        {renderHeatmap(
          p.sr,
          p.so,
          (a, c) => M(p, { rend: a, rot: c }).net,
          (_, i) => numInput(`sr.${i}`, 100),
          (c) => d1(c) + ' rot.',
          (a, c) => Math.abs(a - p.rend) < 1e-6 && p.hsRot === c && p.bsRot === c,
          'Rendement ↓'
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-[var(--mut)] font-medium">Rotations :</span>
          {p.so.map((_, i) => (
            <React.Fragment key={i}>{numInput(`so.${i}`, 1)}</React.Fragment>
          ))}
        </div>
        <p className="text-xs text-[var(--mut)] mt-3 mb-0 leading-relaxed">
          <b className="text-[var(--ink)]">À retenir :</b> en descendant (meilleur rendement) ou en
          allant à droite (plus de rotations), le résultat augmente. Les charges fixes sont payées
          quoi qu’il arrive : une petite baisse de rendement ou de rotations réduit donc fortement le
          résultat final.
        </p>
      </SectionCard>

      <SectionCard
        title="Tableau 2 — Prix de vente × prix du paddy"
        icon={<Table2 className="w-4 h-4" />}
      >
        <p className="text-xs text-[var(--mut)] mt-0 mb-3">
          Et si le riz se vend plus cher ou moins cher (lignes), et si le paddy coûte plus cher ou
          moins cher à l’achat (colonnes) ? 0 % / 0 % = votre Dashboard (case encadrée).
        </p>
        {renderHeatmap(
          p.sv,
          p.sa,
          (a, c) => M(p, { dP: a, dA: c }).net,
          (_, i) => (
            <span className="inline-flex items-center gap-1.5">
              <span>Vente</span>
              {numInput(`sv.${i}`, 100)}
            </span>
          ),
          (c) => pc(c),
          (a, c) => a === 0 && c === 0
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-[var(--mut)] font-medium">
            Prix du paddy (colonnes) :
          </span>
          {p.sa.map((_, i) => (
            <React.Fragment key={i}>{numInput(`sa.${i}`, 100)}</React.Fragment>
          ))}
        </div>
        <p className="text-xs text-[var(--mut)] mt-3 mb-0 leading-relaxed">
          <b className="text-[var(--ink)]">À retenir :</b> le prix de vente varie sur tout le
          chiffre d’affaires ; le prix du paddy sur le seul coût d’achat du paddy. Rendement et
          rotations : ceux du Dashboard.
        </p>
      </SectionCard>

      <SectionCard
        title="Exemple pas à pas — d’où vient un chiffre du tableau 1 ?"
        icon={<SlidersHorizontal className="w-4 h-4" />}
      >
        <p className="text-xs text-[var(--mut)] mt-0 mb-3">
          Choisissez un rendement et un nombre de rotations : le calcul détaillé se refait et doit
          retrouver exactement le chiffre du tableau.
        </p>
        <div className="overflow-x-auto mb-3">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Rendement testé</td>
                <td>{numInput('tr', 100)}</td>
              </tr>
              <tr>
                <td>Rotations par mois testées</td>
                <td>{numInput('tro', 1)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Étape</th>
                <th>Haute saison</th>
                <th>Basse saison</th>
                <th>Année</th>
                <th>Explication</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Paddy acheté par rotation (kg)</td>
                <td>{fq(p.paddyKg)}</td>
                <td>{fq(p.paddyKg)}</td>
                <td></td>
                <td className="nt">Dashboard</td>
              </tr>
              <tr>
                <td>Riz obtenu (kg)</td>
                <td>{fq(e1[0].riz)}</td>
                <td>{fq(e1[1].riz)}</td>
                <td></td>
                <td className="nt">Paddy × rendement testé</td>
              </tr>
              <tr>
                <td>Chiffre d’affaires par rotation</td>
                <td>{f0(e1[0].ca, cur, rate)}</td>
                <td>{f0(e1[1].ca, cur, rate)}</td>
                <td></td>
                <td className="nt">Riz × prix de vente (+ sous-produits)</td>
              </tr>
              <tr>
                <td>Coût total par rotation</td>
                <td>{f0(e1[0].rc, cur, rate)}</td>
                <td>{f0(e1[1].rc, cur, rate)}</td>
                <td></td>
                <td className="nt">Paddy + décorticage + docker + sacs + carburant + frais</td>
              </tr>
              <tr>
                <td>Bénéfice par rotation</td>
                <td>
                  <NumVal v={e1[0].ben} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={e1[1].ben} cur={cur} rate={rate} />
                </td>
                <td></td>
                <td className="nt">Chiffre d’affaires − coût</td>
              </tr>
              <tr>
                <td>Bénéfice par mois avant charges fixes</td>
                <td>
                  <NumVal v={e1[0].bm} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={e1[1].bm} cur={cur} rate={rate} />
                </td>
                <td></td>
                <td className="nt">Bénéfice par rotation × rotations testées</td>
              </tr>
              <tr>
                <td>Charges fixes par mois</td>
                <td>{f0(b.F, cur, rate)}</td>
                <td>{f0(b.F, cur, rate)}</td>
                <td></td>
                <td className="nt">Salaires, loyer, entretien véhicule… (Dashboard)</td>
              </tr>
              <tr>
                <td>Résultat net par mois</td>
                <td>
                  <NumVal v={e1[0].mn} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={e1[1].mn} cur={cur} rate={rate} />
                </td>
                <td></td>
                <td className="nt">Bénéfice avant charges fixes − charges fixes</td>
              </tr>
              <tr>
                <td>Nombre de mois</td>
                <td>{e1[0].m}</td>
                <td>{e1[1].m}</td>
                <td></td>
                <td className="nt">Dashboard</td>
              </tr>
              <tr className="row-total">
                <td>Résultat net de la saison</td>
                <td>
                  <NumVal v={e1[0].sn} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={e1[1].sn} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={y1} cur={cur} rate={rate} />
                </td>
                <td className="nt">Résultat du mois × nombre de mois</td>
              </tr>
              <tr>
                <td>Valeur lue dans le tableau 1</td>
                <td></td>
                <td></td>
                <td>
                  <NumVal v={lu} cur={cur} rate={rate} />
                </td>
                <td className="nt"></td>
              </tr>
              <tr>
                <td>Vérification</td>
                <td></td>
                <td></td>
                <td>{renderVerif(y1, lu)}</td>
                <td className="nt"></td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        title="Exemple pas à pas — d’où vient un chiffre du tableau 2 ?"
        icon={<SlidersHorizontal className="w-4 h-4" />}
      >
        <div className="overflow-x-auto mb-3">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Variation du prix de vente testée</td>
                <td>{numInput('tdv', 100)}</td>
              </tr>
              <tr>
                <td>Variation du prix du paddy testée</td>
                <td>{numInput('tda', 100)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Étape</th>
                <th>Haute saison</th>
                <th>Basse saison</th>
                <th>Année</th>
                <th>Explication</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Chiffre d’affaires par rotation (Dashboard)</td>
                <td>{f0(b.hs.ca, cur, rate)}</td>
                <td>{f0(b.bs.ca, cur, rate)}</td>
                <td></td>
                <td className="nt">Dashboard</td>
              </tr>
              <tr>
                <td>Chiffre d’affaires après variation du prix de vente</td>
                <td>{f0(e2[0].ca, cur, rate)}</td>
                <td>{f0(e2[1].ca, cur, rate)}</td>
                <td></td>
                <td className="nt">Chiffre d’affaires × (1 + variation)</td>
              </tr>
              <tr>
                <td>Surcoût (ou économie) sur le paddy</td>
                <td>
                  <NumVal v={e2[0].sc} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={e2[1].sc} cur={cur} rate={rate} />
                </td>
                <td></td>
                <td className="nt">Paddy acheté × prix × variation du prix du paddy</td>
              </tr>
              <tr>
                <td>Coût total par rotation après variation</td>
                <td>{f0(e2[0].rc, cur, rate)}</td>
                <td>{f0(e2[1].rc, cur, rate)}</td>
                <td></td>
                <td className="nt">Coût du Dashboard + surcoût paddy</td>
              </tr>
              <tr>
                <td>Bénéfice par rotation</td>
                <td>
                  <NumVal v={e2[0].ben} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={e2[1].ben} cur={cur} rate={rate} />
                </td>
                <td></td>
                <td className="nt">Chiffre d’affaires − coût</td>
              </tr>
              <tr>
                <td>Résultat net par mois</td>
                <td>
                  <NumVal v={e2[0].mn} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={e2[1].mn} cur={cur} rate={rate} />
                </td>
                <td></td>
                <td className="nt">Bénéfice × rotations − charges fixes</td>
              </tr>
              <tr className="row-total">
                <td>Résultat net de la saison</td>
                <td>
                  <NumVal v={e2[0].sn} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={e2[1].sn} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={y2} cur={cur} rate={rate} />
                </td>
                <td className="nt">Résultat du mois × nombre de mois</td>
              </tr>
              <tr>
                <td>Valeur lue dans le tableau 2</td>
                <td></td>
                <td></td>
                <td>
                  <NumVal v={lu2} cur={cur} rate={rate} />
                </td>
                <td className="nt"></td>
              </tr>
              <tr>
                <td>Vérification</td>
                <td></td>
                <td></td>
                <td>{renderVerif(y2, lu2)}</td>
                <td className="nt"></td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};
