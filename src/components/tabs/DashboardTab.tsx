import React from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Landmark,
  Package,
  Receipt,
  Timer,
  TrendingUp,
  Wallet,
  Wheat,
} from 'lucide-react';
import type {
  CheckSeverity,
  CurrencyCode,
  FinanceState,
  FullAnalysis,
  RateMap,
} from '../../types/finance';
import { d1, f0, fM, fq, pc } from '../../engine/currency';
import { computeIrrDecomposition, sacN } from '../../engine/finance';
import { NumericStepper } from '../ui/NumericStepper';
import { DashboardCashflowChart } from '../ui/DashboardCashflowChart';
import { ModelHealthCard } from '../ui/ModelHealthCard';
import { DynamicLabPanel } from '../ui/DynamicLabPanel';
import { HelpDot, IntroBanner, LinkText, NumVal, SectionCard } from '../ui/SharedUI';

export interface TabProps {
  state: FinanceState;
  analysis: FullAnalysis;
  cur: CurrencyCode;
  rate: RateMap;
  onChangeValue: (k: string, val: number | string) => void;
  onOpenHelp: (idx: number) => void;
  onJumpToTarget?: (tab: number, tg: string[], sev?: CheckSeverity) => void;
  onBatchUpdate?: (patch: Partial<FinanceState>, label?: string) => void;
  onHealthInViewChange?: (inView: boolean) => void;
}

export const DashboardTab: React.FC<TabProps> = ({
  state,
  analysis: X,
  cur,
  rate,
  onChangeValue,
  onOpenHelp,
  onJumpToTarget,
  onBatchUpdate,
  onHealthInViewChange,
}) => {
  const b = X.b;
  const p = state;
  const sn = sacN(p);
  const irrDecomp = React.useMemo(() => computeIrrDecomposition(p, X), [p, X]);

  const numInput = (k: string, scale = 1, label?: string) => (
    <NumericStepper
      k={k}
      scale={scale}
      state={p}
      cur={cur}
      rate={rate}
      onChangeValue={(key, v) => onChangeValue(key, v)}
      ariaLabel={label || k}
    />
  );

  const renderSeasonCard = (s: 'hs' | 'bs') => {
    const q = b[s];
    const hs = s === 'hs';
    const sh = (k: string, txt: string) => (hs ? numInput(k, 1) : <LinkText>{txt}</LinkText>);

    return (
      <SectionCard
        key={s}
        title={hs ? 'Haute saison' : 'Basse saison'}
        icon={<Wheat className="w-4 h-4" />}
        onOpenHelp={onOpenHelp}
        className="mb-0"
      >
        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Nombre de mois</td>
                <td>{numInput(s + 'M', 1, 'Nombre de mois')}</td>
              </tr>
              <tr>
                <td>
                  Rotations par mois
                  {hs && <HelpDot label="Rotations" onOpenHelp={onOpenHelp} />}
                </td>
                <td>{numInput(s + 'Rot', 1, 'Rotations par mois')}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h4 className="mt-4 mb-1.5 font-display text-xs font-semibold text-[var(--mut)]">
          Coûts par kg de paddy
        </h4>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Paddy (Ar/kg)</td>
                <td>{numInput(s + 'Pad', 1)}</td>
              </tr>
              <tr>
                <td>Décorticage</td>
                <td>{sh('dec', f0(p.dec, cur, rate))}</td>
              </tr>
              <tr>
                <td>Docker (ins &amp; out)</td>
                <td>{sh('dock', f0(p.dock, cur, rate))}</td>
              </tr>
              <tr>
                <td>Autre coût / kg</td>
                <td>{sh('autreKg', f0(p.autreKg, cur, rate))}</td>
              </tr>
              <tr className="row-total">
                <td>Total / kg</td>
                <td>{f0(q.kgc, cur, rate)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h4 className="mt-4 mb-1.5 font-display text-xs font-semibold text-[var(--mut)]">
          Coûts par rotation
          {hs && <HelpDot label="Coûts par rotation" onOpenHelp={onOpenHelp} />}
        </h4>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Carburant</td>
                <td>{numInput(s + 'Carb', 1)}</td>
              </tr>
              <tr>
                <td>Frais administratifs</td>
                <td>{sh('adm', f0(p.adm, cur, rate))}</td>
              </tr>
              <tr>
                <td>Sacs (voir tableau SACS)</td>
                <td>
                  <LinkText>{f0(q.sac, cur, rate)}</LinkText>
                </td>
              </tr>
              <tr>
                <td>Autre frais / rotation</td>
                <td>{sh('autreRot', f0(p.autreRot, cur, rate))}</td>
              </tr>
              <tr className="row-total">
                <td>Total / rotation (hors paddy)</td>
                <td>{f0(q.fr, cur, rate)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h4 className="mt-4 mb-1.5 font-display text-xs font-semibold text-[var(--mut)]">Achat</h4>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th></th>
                <th>Quantité (kg)</th>
                <th>Coût / rotation</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Paddy acheté</td>
                <td>{hs ? numInput('paddyKg', 1) : <LinkText>{fq(p.paddyKg)}</LinkText>}</td>
                <td>{f0(q.pk, cur, rate)}</td>
              </tr>
              <tr>
                <td>
                  Rendement paddy → riz
                  {hs && <HelpDot label="Rendement paddy → riz" onOpenHelp={onOpenHelp} />}
                </td>
                <td>{hs ? numInput('rend', 100) : <LinkText>{pc(p.rend)}</LinkText>}</td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>

        <h4 className="mt-4 mb-1.5 font-display text-xs font-semibold text-[var(--mut)]">Vente</h4>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th></th>
                <th>Quantité</th>
                <th>Prix</th>
                <th>Montant</th>
                <th>Qté / mois</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Riz</td>
                <td>{fq(q.rice)}</td>
                <td>{numInput(s + 'Prix', 1)}</td>
                <td>{f0(q.rm, cur, rate)}</td>
                <td>{fq(q.rmo)}</td>
              </tr>
              <tr>
                <td>Sous-produits (son, brisures)</td>
                <td>{fq(q.sq)}</td>
                <td>{sh('sous', f0(p.sous, cur, rate))}</td>
                <td>{f0(q.sm, cur, rate)}</td>
                <td></td>
              </tr>
              <tr className="row-total">
                <td>
                  Chiffre d’affaires / rotation
                  {hs && <HelpDot label="Chiffre d’affaires / rotation" onOpenHelp={onOpenHelp} />}
                </td>
                <td></td>
                <td></td>
                <td>{f0(q.ca, cur, rate)}</td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>

        <h4 className="mt-4 mb-1.5 font-display text-xs font-semibold text-[var(--mut)]">
          Bénéfice
        </h4>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>Bénéfice par rotation</td>
                <td>
                  <NumVal v={q.ben} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>× rotations = avant charges fixes / mois</td>
                <td>
                  <NumVal v={q.bm} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>
                  − charges fixes / mois
                  {!hs && (
                    <span className="block text-[11.5px] text-[var(--mut)] font-normal">
                      liées à la haute saison
                    </span>
                  )}
                </td>
                <td>{f0(b.F, cur, rate)}</td>
              </tr>
              <tr className="row-total">
                <td>Résultat net / mois</td>
                <td>
                  <NumVal v={q.mn} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr className="row-hl">
                <td>× nombre de mois = résultat de la saison</td>
                <td>
                  <NumVal v={q.sn} cur={cur} rate={rate} />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>
    );
  };

  return (
    <div>
      {/* Score de santé du modèle /100 en tête du Dashboard */}
      <ModelHealthCard
        state={p}
        analysis={X}
        onJumpToTarget={onJumpToTarget}
        onInViewChange={onHealthInViewChange}
      />

      <IntroBanner
        title="Votre onglet Dashboard"
        text="Les cases jaunes sont à saisir. Toutes les autres valeurs se recalculent seules, ici et dans les autres onglets."
        onOpenHelp={onOpenHelp}
      />

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-2 mb-4 text-xs">
        <span className="i px-2.5 py-1 rounded-md border border-[var(--inb)] bg-[var(--in)] text-[var(--ink)] font-medium inline-flex items-center">
          Saisie
          <HelpDot label="Saisie" onOpenHelp={onOpenHelp} />
        </span>
        <span className="px-2.5 py-1 rounded-md border border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)] font-medium">
          Formule
        </span>
        <span className="px-2.5 py-1 rounded-md border border-[var(--ln)] bg-[var(--sf)] text-[var(--b)] font-medium">
          Lien (autre feuille / valeur partagée)
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 mb-5">
        <div className="k rounded-2xl border border-[var(--ln)] bg-[var(--sf)] p-3.5 sm:p-4 flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[color-mix(in_srgb,var(--g)_14%,transparent)] text-[var(--g)] grid place-items-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-[var(--mut)] font-medium flex items-center flex-wrap">
              <span className="break-words">Bénéfice net après IR</span>
              <HelpDot label="Bénéfice net après IR" onOpenHelp={onOpenHelp} />
            </div>
            <div
              className={`font-num text-lg sm:text-xl font-bold tracking-tight mt-0.5 break-words ${
                b.after < 0 ? 'text-[var(--r)]' : 'text-[var(--g)]'
              }`}
            >
              {fM(b.after, cur, rate)}
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-[var(--mut)] shrink-0" />
        </div>

        <div className="k rounded-2xl border border-[var(--ln)] bg-[var(--sf)] p-3.5 sm:p-4 flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[color-mix(in_srgb,var(--b)_14%,transparent)] text-[var(--b)] grid place-items-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-[var(--mut)] font-medium flex items-center">
              <span className="break-words">Chiffre d’affaires</span>
            </div>
            <div className="font-num text-lg sm:text-xl font-bold tracking-tight text-[var(--ink)] mt-0.5 break-words">
              {fM(b.CA, cur, rate)}
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-[var(--mut)] shrink-0" />
        </div>

        <div className="k rounded-2xl border border-[var(--ln)] bg-[var(--sf)] p-3.5 sm:p-4 flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[color-mix(in_srgb,var(--a)_14%,transparent)] text-[var(--a)] grid place-items-center shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-[var(--mut)] font-medium flex items-center flex-wrap">
              <span className="break-words">Fonds à lever</span>
              <HelpDot label="Fonds à lever" onOpenHelp={onOpenHelp} />
            </div>
            <div className="font-num text-lg sm:text-xl font-bold tracking-tight text-[var(--ink)] mt-0.5 break-words">
              {fM(X.F, cur, rate)}
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-[var(--mut)] shrink-0" />
        </div>

        <div className="k rounded-2xl border border-[var(--ln)] bg-[var(--sf)] p-3.5 sm:p-4 flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[color-mix(in_srgb,#8b5cf6_14%,transparent)] text-[#8b5cf6] grid place-items-center shrink-0">
            <Timer className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-[var(--mut)] font-medium flex items-center flex-wrap">
              <span className="break-words">Payback</span>
              <HelpDot label="Payback" onOpenHelp={onOpenHelp} />
            </div>
            <div className="font-num text-lg sm:text-xl font-bold tracking-tight text-[var(--ink)] mt-0.5 break-words">
              {X.pb === null ? '> 36 mois' : `${d1(X.pb)} mois`}
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-[var(--mut)] shrink-0" />
        </div>
      </div>

      {/* Projected Monthly Cashflow Interactive Line Chart (Recharts) */}
      <DashboardCashflowChart
        rows={X.rows}
        initialFunds={X.F}
        paybackMonths={X.pb}
        cur={cur}
        rate={rate}
      />

      {/* Pilotage dynamique : curseurs temps réel, mini-graphiques VAN/TRI/Payback & comparateur A/B */}
      <DynamicLabPanel
        state={p}
        analysis={X}
        cur={cur}
        rate={rate}
        onChangeValue={onChangeValue}
        onBatchUpdate={onBatchUpdate}
      />

      {/* Haute Saison & Basse Saison */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mb-4 items-stretch">
        {renderSeasonCard('hs')}
        {renderSeasonCard('bs')}
      </div>

      {/* Charges fixes & Sacs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4 items-start">
        <SectionCard
          title="Charges fixes / mois"
          icon={<Landmark className="w-4 h-4" />}
          onOpenHelp={onOpenHelp}
          className="mb-0"
        >
          <div className="overflow-x-auto">
            <table className="fin-table">
              <tbody>
                {p.cf.map((x, i) => (
                  <tr key={`${x[0]}-${i}`}>
                    <td>{x[0]}</td>
                    <td>{numInput(`cf.${i}.1`, 1, x[0])}</td>
                  </tr>
                ))}
                <tr className="row-total">
                  <td>Total</td>
                  <td>{f0(b.F, cur, rate)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-[var(--mut)] mt-3 mb-0 leading-relaxed">
            Pour ajouter une ligne : écrivez dans la ligne « Autre charge ». Ces charges sont les
            mêmes en haute et basse saison.
          </p>
        </SectionCard>

        <SectionCard
          title="Sacs"
          icon={<Package className="w-4 h-4" />}
          className="mb-0"
        >
          <div className="flex flex-wrap items-center gap-2 mb-3 text-sm text-[var(--ink)]">
            <span>Sac utilisé (contenance, kg) — liste :</span>
            <select
              data-k="sacSel"
              data-s="1"
              value={p.sacSel}
              onChange={(e) => onChangeValue('sacSel', Number(e.target.value))}
              className="fin-input max-w-[96px] text-center"
            >
              {p.sacR.map((x, i) => (
                <option key={i} value={x[0]}>
                  {x[0]}
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="fin-table">
              <thead>
                <tr>
                  <th>SACS (kg)</th>
                  <th>P.U. (Ar / sac)</th>
                  <th>Sacs / rotation (HS)</th>
                  <th>Montant (HS)</th>
                </tr>
              </thead>
              <tbody>
                {p.sacR.map((x, i) => (
                  <tr key={i}>
                    <td>{numInput(`sacR.${i}.0`, 1)}</td>
                    <td>{numInput(`sacR.${i}.1`, 1)}</td>
                    <td>{fq(x[0] > 0 ? Math.ceil(p.paddyKg / x[0]) : 0)}</td>
                    <td>{f0(x[0] > 0 ? Math.ceil(p.paddyKg / x[0]) * x[1] : 0, cur, rate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-[var(--mut)] mt-3 mb-0 leading-relaxed">
            Sacs comptés sur le paddy acheté ({fq(p.paddyKg)} kg). Sac retenu : {p.sacSel} kg, soit{' '}
            {fq(sn[0])} sacs et {f0(sn[1], cur, rate)} {cur === 'AR' ? 'Ar' : ''} par rotation.
          </p>
        </SectionCard>
      </div>

      {/* Quantités & Investissement */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4 items-start">
        <SectionCard
          title="Quantités de riz vendu"
          icon={<Wheat className="w-4 h-4" />}
          className="mb-0"
        >
          <div className="overflow-x-auto">
            <table className="fin-table">
              <thead>
                <tr>
                  <th></th>
                  <th>Haute saison</th>
                  <th>Basse saison</th>
                  <th>12 mois</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Riz vendu / mois (kg)</td>
                  <td>{fq(b.hs.rmo)}</td>
                  <td>{fq(b.bs.rmo)}</td>
                  <td></td>
                </tr>
                <tr>
                  <td>Riz vendu sur la saison (kg)</td>
                  <td>{fq(b.hs.rse)}</td>
                  <td>{fq(b.bs.rse)}</td>
                  <td>{fq(b.vol)}</td>
                </tr>
                <tr>
                  <td>Mois</td>
                  <td>{fq(p.hsM)}</td>
                  <td>{fq(p.bsM)}</td>
                  <td>{fq(p.hsM + p.bsM)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          title="Investissement"
          icon={<Landmark className="w-4 h-4" />}
          className="mb-0"
        >
          <div className="overflow-x-auto">
            <table className="fin-table">
              <tbody>
                <tr>
                  <td>Saison de démarrage du projet</td>
                  <td>
                    <select
                      data-k="start"
                      data-s="1"
                      value={p.start}
                      onChange={(e) => onChangeValue('start', e.target.value)}
                      className="fin-input max-w-[140px] text-left"
                    >
                      <option value="hs">Haute saison</option>
                      <option value="bs">Basse saison</option>
                    </select>
                  </td>
                </tr>
                <tr>
                  <td>Coût d’une rotation en HS (achat paddy + frais)</td>
                  <td>{f0(b.hs.rc, cur, rate)}</td>
                </tr>
                <tr>
                  <td>Coût d’une rotation en BS (achat paddy + frais)</td>
                  <td>{f0(b.bs.rc, cur, rate)}</td>
                </tr>
                <tr>
                  <td>Matériel</td>
                  <td>{numInput('mat', 1)}</td>
                </tr>
                <tr>
                  <td>Enregistrement</td>
                  <td>{numInput('enr', 1)}</td>
                </tr>
                <tr>
                  <td>Fonds de roulement</td>
                  <td>{f0(X.fdr, cur, rate)}</td>
                </tr>
                <tr>
                  <td>
                    Camion — prix unitaire (Ar)
                    <HelpDot label="Camion" onOpenHelp={onOpenHelp} />
                  </td>
                  <td>{numInput('camP', 1)}</td>
                </tr>
                <tr>
                  <td>Camion — nombre</td>
                  <td>{numInput('camN', 1)}</td>
                </tr>
                <tr>
                  <td>Investissement camion</td>
                  <td>{f0(X.cam, cur, rate)}</td>
                </tr>
                <tr>
                  <td>Cash buffer</td>
                  <td>{numInput('buf', 1)}</td>
                </tr>
                <tr className="row-total">
                  <td>Fonds à lever</td>
                  <td>{f0(X.F, cur, rate)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-[var(--mut)] mt-3 mb-0 leading-relaxed">
            {p.camN > 0
              ? `Camion inclus : ${fq(p.camN)} × ${f0(p.camP, cur, rate)} Ar, financé par le fonds.`
              : 'Camion non inclus (nombre = 0).'}{' '}
            Pour l’exclure, mettez le nombre à 0. Le fonds est arrondi au millier d’Ar le plus proche.
          </p>
        </SectionCard>
      </div>

      {/* Compte de résultat */}
      <SectionCard title="Compte de résultat" icon={<Receipt className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th></th>
                <th>Haute saison</th>
                <th>Basse saison</th>
                <th>Année 1</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Chiffre d’affaires</td>
                <td>{f0(b.hs.CA, cur, rate)}</td>
                <td>{f0(b.bs.CA, cur, rate)}</td>
                <td>{f0(b.CA, cur, rate)}</td>
              </tr>
              <tr>
                <td>Coûts d’achat et d’exploitation</td>
                <td>{f0(b.hs.V, cur, rate)}</td>
                <td>{f0(b.bs.V, cur, rate)}</td>
                <td>{f0(b.V, cur, rate)}</td>
              </tr>
              <tr className="row-total">
                <td>
                  Marge brute (avant charges fixes)
                  <HelpDot label="Marge brute" onOpenHelp={onOpenHelp} />
                </td>
                <td>{f0(b.hs.CA - b.hs.V, cur, rate)}</td>
                <td>{f0(b.bs.CA - b.bs.V, cur, rate)}</td>
                <td>{f0(b.mb, cur, rate)}</td>
              </tr>
              <tr>
                <td>Charges fixes</td>
                <td>{f0(b.F * p.hsM, cur, rate)}</td>
                <td>{f0(b.F * p.bsM, cur, rate)}</td>
                <td>{f0(b.fx, cur, rate)}</td>
              </tr>
              <tr className="row-total">
                <td>Bénéfice net avant IR</td>
                <td>
                  <NumVal v={b.hs.sn} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={b.bs.sn} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={b.net} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>Taux de marge brute</td>
                <td>{b.hs.CA ? pc((b.hs.CA - b.hs.V) / b.hs.CA) : '—'}</td>
                <td>{b.bs.CA ? pc((b.bs.CA - b.bs.V) / b.bs.CA) : '—'}</td>
                <td>{pc(X.gm)}</td>
              </tr>
              <tr>
                <td>
                  Taux d’IR
                  <HelpDot label="Taux d’IR" onOpenHelp={onOpenHelp} />
                </td>
                <td></td>
                <td></td>
                <td>{numInput('ir', 100)}</td>
              </tr>
              <tr>
                <td>Impôt (IR) sur le bénéfice</td>
                <td></td>
                <td></td>
                <td>{f0(b.irv, cur, rate)}</td>
              </tr>
              <tr className="row-hl">
                <td>Bénéfice net après IR</td>
                <td></td>
                <td></td>
                <td>
                  <NumVal v={b.after} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>
                  Marge nette après IR
                  <HelpDot label="Marge nette" onOpenHelp={onOpenHelp} />
                </td>
                <td></td>
                <td></td>
                <td>{b.CA ? pc(b.after / b.CA) : '—'}</td>
              </tr>
              <tr>
                <td>
                  Part Investisseur
                  <HelpDot label="Part Investisseur" onOpenHelp={onOpenHelp} />
                </td>
                <td></td>
                <td>{numInput('inv', 100)}</td>
                <td>{f0(Math.max(0, b.after) * p.inv, cur, rate)}</td>
              </tr>
              <tr>
                <td>Part Société</td>
                <td></td>
                <td>{numInput('soc', 100)}</td>
                <td>{f0(Math.max(0, b.after) * (1 - p.inv), cur, rate)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Indicateurs */}
      <SectionCard title="Indicateurs" icon={<TrendingUp className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>
                  ROI (bénéfice après IR / fonds)
                  <HelpDot label="ROI" onOpenHelp={onOpenHelp} />
                </td>
                <td>{pc(X.roi)}</td>
              </tr>
              <tr>
                <td>
                  VAN (taux d’actualisation de la feuille VAN : {pc(p.r)})
                  <HelpDot label="VAN" onOpenHelp={onOpenHelp} />
                </td>
                <td>
                  <NumVal v={X.van} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>
                  TRI affiché / TRI prudent
                  <HelpDot label="TRI" onOpenHelp={onOpenHelp} />
                </td>
                <td>
                  {X.tri === null ? '—' : pc(X.tri)}
                  <span className="text-xs text-[var(--mut)] ml-2">
                    (prudent : {irrDecomp.triPrudent === null ? '—' : pc(irrDecomp.triPrudent)})
                  </span>
                </td>
              </tr>
              <tr>
                <td>Montée en charge Année 1</td>
                <td>{pc(p.ramp1 ?? 1)}</td>
              </tr>
              <tr>
                <td>Payback (mois, flux saisonnier)</td>
                <td>{X.pb === null ? '> 36' : d1(X.pb)}</td>
              </tr>
              <tr>
                <td>
                  Break-even CA mensuel
                  <HelpDot label="Break-even CA mensuel" onOpenHelp={onOpenHelp} />
                </td>
                <td>{isFinite(X.beCA) ? f0(X.beCA / 12, cur, rate) : '—'}</td>
              </tr>
              <tr>
                <td>Break-even volume mensuel (kg)</td>
                <td>{isFinite(X.beVol) ? fq(X.beVol / 12) : '—'}</td>
              </tr>
              <tr>
                <td>
                  Marge de sécurité
                  <HelpDot label="Marge de sécurité" onOpenHelp={onOpenHelp} />
                </td>
                <td>{isFinite(X.sec) ? pc(X.sec) : '—'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};
