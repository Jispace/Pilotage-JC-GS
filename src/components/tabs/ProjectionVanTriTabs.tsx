import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Compass,
  Info,
  Link2,
  Percent,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { d1, f0, fM, fq, pc } from '../../engine/currency';
import {
  type ReverseLeverKey,
  computeIrrDecomposition,
  computeRotationTargetsTable,
  solveReverseTargetIrr,
} from '../../engine/finance';
import { NumericStepper } from '../ui/NumericStepper';
import { IntroBanner, NumVal, SectionCard, StatusPill } from '../ui/SharedUI';
import type { TabProps } from './DashboardTab';

export const ProjectionTab: React.FC<TabProps> = ({
  state: p,
  analysis: X,
  cur,
  rate,
  onChangeValue,
  onOpenHelp,
  onBatchUpdate,
}) => {
  const b = X.b;
  const a2 = b.after * (1 + p.g2a);
  const a3 = a2 * (1 + X.effG3);
  const [bridgeYear, setBridgeYear] = useState<2 | 3>(2);

  const numInput = (k: string, scale = 1, label?: string) => (
    <NumericStepper
      k={k}
      scale={scale}
      state={p}
      cur={cur}
      rate={rate}
      ariaLabel={label || k}
      onChangeValue={(key, v) => {
        if ((key === 'g2' || key === 'g3') && p.bridgeLinked && onBatchUpdate) {
          onBatchUpdate(
            { [key]: Number(v), bridgeLinked: false },
            `Saisie manuelle ${key} (pont délié)`
          );
          return;
        }
        onChangeValue(key, v);
      }}
    />
  );

  const volGrowth = Math.max(p.g2Vol ?? 0, p.g3Vol ?? 0);
  const hasCapacityRisk =
    volGrowth > 0.15 && (p.camN === 0 || p.buf < b.F * 2 || X.fdr < b.hs.rc);

  return (
    <div>
      <IntroBanner
        title="Projection des flux nets — années 1 à 3"
        text="La montée en charge de l’année 1 (ramp1) et les 5 leviers du pont de croissance (cases jaunes) alimentent directement les flux nets A1–A3, le Payback, la VAN et le TRI."
        onOpenHelp={onOpenHelp}
      />

      {hasCapacityRisk && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-[color-mix(in_srgb,var(--a)_40%,transparent)] bg-[color-mix(in_srgb,var(--a)_10%,transparent)] px-4 py-3 text-xs text-[var(--ink)] flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 text-[var(--a)] shrink-0 mt-0.5" />
          <div>
            <b className="block mb-0.5">Alerte capacité / fonds de roulement</b>
            Croissance en volume projetée jusqu’à <b>{pc(volGrowth)}</b> mais{' '}
            {[
              p.camN === 0 && 'aucun camion financé (camN = 0)',
              p.buf < b.F * 2 && `tampon de trésorerie < 2 mois de CF (${f0(p.buf, cur, rate)})`,
              X.fdr < b.hs.rc && 'fonds de roulement initial < 1 rotation HS',
            ]
              .filter(Boolean)
              .join(' · ')}
            .
          </div>
        </div>
      )}

      <SectionCard
        title="Montée en charge Année 1 & Flux nets (A1 — A3)"
        icon={<TrendingUp className="w-4 h-4" />}
        rightSlot={
          <div className="no-print flex items-center gap-2">
            <StatusPill tone={p.bridgeLinked ? 'ok' : 'warn'}>
              {p.bridgeLinked ? 'Pont lié à g2/g3' : 'Saisie manuelle g2/g3'}
            </StatusPill>
            {!p.bridgeLinked && onBatchUpdate && (
              <button
                type="button"
                onClick={() =>
                  onBatchUpdate({ bridgeLinked: true }, 'Liaison g2/g3 au pont activée')
                }
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[var(--ln)] bg-[var(--sf2)] hover:border-[var(--p)] text-xs font-semibold cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5 text-[var(--p)]" />
                Relier au pont
              </button>
            )}
          </div>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] px-3.5 py-2.5 mb-3 text-xs">
          <div className="min-w-0 w-full md:w-auto md:min-w-[220px] flex-1">
            <b className="text-[var(--ink)] block">
              Montée en charge Année 1 (% du régime de croisière)
            </b>
            <span className="text-[var(--mut)]">
              100 % par défaut · 70 % en hypothèse prudente (impacte A1, Payback, VAN et TRI).
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <input
              type="range"
              min={10}
              max={150}
              step={5}
              value={Math.round((p.ramp1 ?? 1) * 100)}
              onChange={(e) => onChangeValue('ramp1', Number(e.target.value) / 100)}
              aria-label="Curseur montée en charge Année 1"
              className="w-full sm:w-36 max-w-full accent-[var(--p)] cursor-pointer h-1.5"
            />
            {numInput('ramp1', 100, 'Montée en charge Année 1')}
            <span className="font-num text-[var(--mut)]">
              Croisière : {f0(b.after, cur, rate)}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Année</th>
                <th>Résultat net après IR</th>
                <th>Taux de croissance effectif</th>
                <th>Résultat avant IR (info)</th>
                <th>Méthode</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>A1</td>
                <td>
                  <NumVal v={X.g[0]} cur={cur} rate={rate} />
                </td>
                <td>{pc(p.ramp1 ?? 1)} du régime</td>
                <td>
                  <NumVal v={X.bridge.y1Actual.net} cur={cur} rate={rate} />
                </td>
                <td className="nt">CA × ramp1 − V × ramp1 − CF − IR</td>
              </tr>
              <tr>
                <td>A2</td>
                <td>
                  <NumVal v={X.g[1]} cur={cur} rate={rate} />
                </td>
                <td>
                  {p.bridgeLinked ? (
                    <span className="font-num font-semibold text-[var(--b)]">
                      {pc(X.effG2)} (pont)
                    </span>
                  ) : (
                    numInput('g2', 100, 'Croissance A2')
                  )}
                </td>
                <td>
                  <NumVal v={X.a2b} cur={cur} rate={rate} />
                </td>
                <td className="nt">
                  {p.bridgeLinked ? 'Calculé par le pont de croissance A2' : 'A1 × (1 + taux saisi)'}
                </td>
              </tr>
              <tr>
                <td>A3</td>
                <td>
                  <NumVal v={X.g[2]} cur={cur} rate={rate} />
                </td>
                <td>
                  {p.bridgeLinked ? (
                    <span className="font-num font-semibold text-[var(--b)]">
                      {pc(X.effG3)} (pont)
                    </span>
                  ) : (
                    numInput('g3', 100, 'Croissance A3')
                  )}
                </td>
                <td>
                  <NumVal v={X.a3b} cur={cur} rate={rate} />
                </td>
                <td className="nt">
                  {p.bridgeLinked ? 'Calculé par le pont de croissance A3' : 'A2 × (1 + taux saisi)'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        title="Pont interactif de croissance (5 facteurs reliés à g2 et g3)"
        icon={<Info className="w-4 h-4" />}
        rightSlot={
          <div className="no-print inline-flex flex-wrap max-w-full rounded-lg border border-[var(--ln)] bg-[var(--sf2)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setBridgeYear(2)}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                bridgeYear === 2
                  ? 'bg-[var(--p)] text-[var(--on)]'
                  : 'text-[var(--mut)] hover:text-[var(--ink)]'
              }`}
            >
              Pont Année 2 ({pc(X.bridge.effG2)})
            </button>
            <button
              type="button"
              onClick={() => setBridgeYear(3)}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                bridgeYear === 3
                  ? 'bg-[var(--p)] text-[var(--on)]'
                  : 'text-[var(--mut)] hover:text-[var(--ink)]'
              }`}
            >
              Pont Année 3 ({pc(X.bridge.effG3)})
            </button>
          </div>
        }
      >
        {/* Visual interactive 5-factor bridge flow */}
        {(() => {
          const isY2 = bridgeYear === 2;
          const prevCa = isY2 ? b.CA : X.bridge.y2.ca;
          const prevV = isY2 ? b.V : X.bridge.y2.v;
          const prevFx = isY2 ? b.fx : X.bridge.y2.fx;
          const prevNet = isY2 ? b.after : X.bridge.y2.after;
          const nextNet = isY2 ? X.bridge.y2.after : X.bridge.y3.after;
          const effG = isY2 ? X.bridge.effG2 : X.bridge.effG3;

          const kVol = isY2 ? 'g2Vol' : 'g3Vol';
          const kPx = isY2 ? 'g2Px' : 'g3Px';
          const kFx = isY2 ? 'g2Fx' : 'g3Fx';
          const kOpt = isY2 ? 'g2Opt' : 'g3Opt';
          const kEp = isY2 ? 'g2Ep' : 'g3Ep';

          const vVol = isY2 ? p.g2Vol : p.g3Vol;
          const vPx = isY2 ? p.g2Px : p.g3Px;
          const vFx = isY2 ? p.g2Fx : p.g3Fx;
          const vOpt = isY2 ? p.g2Opt : p.g3Opt;
          const vEp = isY2 ? p.g2Ep : p.g3Ep;

          // Marginal net impact estimates after IR
          const dVol = (prevCa - prevV) * vVol * (1 - p.ir);
          const dPx = prevCa * (1 + vVol) * vPx * (1 - p.ir);
          const dFx = -prevFx * vFx * (1 - p.ir);
          const dOpt = -prevV * (1 + vVol) * vOpt * (1 - p.ir);
          const dEp = prevCa * (1 + vVol) * (1 + vPx) * vEp * (1 - p.ir);

          const factors = [
            { key: kVol, label: '1. Volume', hint: '↑ CA & coûts var.', impact: dVol },
            { key: kPx, label: '2. Prix vente', hint: '↑ marge unitaire', impact: dPx },
            { key: kFx, label: '3. Charges fixes', hint: 'Indexation CF', impact: dFx },
            { key: kOpt, label: '4. Optimisation coûts', hint: '− = économies', impact: dOpt },
            { key: kEp, label: '5. Diversification épices', hint: 'CA additionnel', impact: dEp },
          ];

          return (
            <div className="mb-4 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2.5">
                <span className="font-semibold text-[var(--ink)]">
                  Chaîne visuelle A{bridgeYear - 1} → A{bridgeYear} (cases jaunes éditables)
                </span>
                <span className="font-num font-semibold text-[var(--p)]">
                  {fM(prevNet, cur, rate)} → {fM(nextNet, cur, rate)} ({effG >= 0 ? '+' : ''}
                  {pc(effG)})
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7 gap-2 items-stretch">
                <div className="min-w-0 rounded-lg border border-[var(--ln)] bg-[var(--sf)] p-2.5 flex flex-col justify-between">
                  <span className="text-[11px] font-semibold text-[var(--mut)]">
                    Base A{bridgeYear - 1}
                  </span>
                  <span className="font-num text-sm font-bold text-[var(--ink)] mt-1">
                    {fM(prevNet, cur, rate)}
                  </span>
                </div>
                {factors.map((fItem) => (
                  <div
                    key={fItem.key}
                    className="min-w-0 rounded-lg border border-[var(--inb)] bg-[var(--in)] p-2.5 flex flex-col justify-between gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-[var(--ink)]">
                        {fItem.label}
                      </span>
                      <ArrowRight className="w-3 h-3 text-[var(--mut)] shrink-0" />
                    </div>
                    <div>{numInput(fItem.key, 100, `${fItem.label} A${bridgeYear}`)}</div>
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span className="text-[var(--mut)] truncate">{fItem.hint}</span>
                      <span
                        className={`font-num font-semibold shrink-0 ${
                          fItem.impact >= 0 ? 'text-[var(--g)]' : 'text-[var(--r)]'
                        }`}
                      >
                        {fItem.impact >= 0 ? '+' : ''}
                        {fM(fItem.impact, cur, rate)}
                      </span>
                    </div>
                  </div>
                ))}
                <div className="min-w-0 rounded-lg border border-[color-mix(in_srgb,var(--p)_45%,transparent)] bg-[color-mix(in_srgb,var(--p)_10%,transparent)] p-2.5 flex flex-col justify-between">
                  <span className="text-[11px] font-semibold text-[var(--p)]">
                    Cible A{bridgeYear} ({pc(effG)})
                  </span>
                  <span className="font-num text-sm font-bold text-[var(--ink)] mt-1">
                    {fM(nextNet, cur, rate)}
                  </span>
                </div>
              </div>
            </div>
          );
        })()}

        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Facteur (cases jaunes)</th>
                <th>Année 1 (croisière)</th>
                <th>Année 2 (Δ %)</th>
                <th>Année 3 (Δ %)</th>
                <th>Impact sur bénéfice</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Volumes vendus</td>
                <td>{fq(b.vol)} kg</td>
                <td>{numInput('g2Vol', 100, 'Volume A2')}</td>
                <td>{numInput('g3Vol', 100, 'Volume A3')}</td>
                <td className="nt">↑ CA et coûts variables</td>
              </tr>
              <tr>
                <td>Prix de vente (moyen)</td>
                <td>{f0(X.pm, cur, rate)} /kg</td>
                <td>{numInput('g2Px', 100, 'Prix vente A2')}</td>
                <td>{numInput('g3Px', 100, 'Prix vente A3')}</td>
                <td className="nt">↑ CA direct (marge pure)</td>
              </tr>
              <tr>
                <td>Charges fixes</td>
                <td>{f0(b.fx, cur, rate)}</td>
                <td>{numInput('g2Fx', 100, 'Charges fixes A2')}</td>
                <td>{numInput('g3Fx', 100, 'Charges fixes A3')}</td>
                <td className="nt">↓ bénéfice (indexation structure)</td>
              </tr>
              <tr>
                <td>Optimisation des coûts variables</td>
                <td>{f0(b.V, cur, rate)}</td>
                <td>{numInput('g2Opt', 100, 'Optimisation A2')}</td>
                <td>{numInput('g3Opt', 100, 'Optimisation A3')}</td>
                <td className="nt">↑ marge (négatif = baisse des coûts)</td>
              </tr>
              <tr>
                <td>Diversification épices / annexes</td>
                <td>—</td>
                <td>{numInput('g2Ep', 100, 'Diversification A2')}</td>
                <td>{numInput('g3Ep', 100, 'Diversification A3')}</td>
                <td className="nt">↑ CA additionnel</td>
              </tr>
              <tr className="row-total">
                <td>Résultat net après IR (pont complet)</td>
                <td>
                  <NumVal v={X.bridge.y1Actual.after} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={X.bridge.y2.after} cur={cur} rate={rate} />{' '}
                  <span className="text-xs font-normal text-[var(--mut)]">
                    ({pc(X.bridge.effG2)})
                  </span>
                </td>
                <td>
                  <NumVal v={X.bridge.y3.after} cur={cur} rate={rate} />{' '}
                  <span className="text-xs font-normal text-[var(--mut)]">
                    ({pc(X.bridge.effG3)})
                  </span>
                </td>
                <td className="nt">
                  {p.bridgeLinked ? 'Actif dans VAN / TRI' : 'Mode informatif (g2/g3 manuels)'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[var(--mut)] mt-3 mb-0">
          Formule du pont : CA(t) = CA(t−1)×(1+Vol)×(1+Px)×(1+Épices) ; Coûts var(t) =
          V(t−1)×(1+Vol)×(1+Opt) ; Charges fixes(t) = CF(t−1)×(1+CF).
        </p>
      </SectionCard>

      <SectionCard title="Scénario ambitieux (comparaison)" icon={<BarChart3 className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Année</th>
                <th>Scénario réaliste</th>
                <th>Scénario ambitieux</th>
                <th>Croissance ambitieuse</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>A1</td>
                <td>
                  <NumVal v={X.g[0]} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={b.after} cur={cur} rate={rate} />
                </td>
                <td>—</td>
              </tr>
              <tr>
                <td>A2</td>
                <td>
                  <NumVal v={X.g[1]} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={a2} cur={cur} rate={rate} />
                </td>
                <td>{numInput('g2a', 100)}</td>
              </tr>
              <tr>
                <td>A3</td>
                <td>
                  <NumVal v={X.g[2]} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={a3} cur={cur} rate={rate} />
                </td>
                <td>{pc(X.effG3)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};

export const VanTab: React.FC<TabProps> = ({
  state: p,
  analysis: X,
  cur,
  rate,
  onChangeValue,
  onOpenHelp,
}) => {
  const F = X.F;
  const rs = [0.08, 0.1, 0.12, 0.2, 0.3, 0.5, 0.75, 1];
  const cf = [-F, ...X.g];
  const pv = cf.map((c, i) => c / (1 + p.r) ** i);
  const sum = pv.reduce((a, x) => a + x, 0);
  const rateRows = [...rs, ...(X.tri !== null ? [X.tri] : [])];

  return (
    <div>
      <IntroBanner
        title="VAN : ce que vaut aujourd’hui l’argent futur, moins ce que j’investis"
        text="Une VAN positive signifie que le projet crée de la valeur au taux d’actualisation choisi (case jaune)."
        onOpenHelp={onOpenHelp}
      />

      <SectionCard title="Formule et paramètres" icon={<Activity className="w-4 h-4" />}>
        <div className="font-num text-xs bg-[var(--hd)] px-3 py-2.5 rounded-lg mb-3 overflow-x-auto">
          VAN = −I₀ + CF₁/(1+r) + CF₂/(1+r)² + CF₃/(1+r)³ = −I₀ + Σ CFt/(1+r)ᵗ
        </div>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Symbole</th>
                <th>Signification</th>
                <th>Valeur</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>CF₀</td>
                <td className="nt">Capital investi (sortie)</td>
                <td>
                  <NumVal v={-F} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>CF₁</td>
                <td className="nt">Flux net Année 1 (après IR)</td>
                <td>
                  <NumVal v={X.g[0]} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>CF₂</td>
                <td className="nt">Flux net Année 2 (après IR)</td>
                <td>
                  <NumVal v={X.g[1]} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>CF₃</td>
                <td className="nt">Flux net Année 3 (après IR)</td>
                <td>
                  <NumVal v={X.g[2]} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>r</td>
                <td className="nt">Taux d’actualisation</td>
                <td>
                  <NumericStepper
                    k="r"
                    scale={100}
                    state={p}
                    cur={cur}
                    rate={rate}
                    onChangeValue={(key, v) => onChangeValue(key, v)}
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Tableau de calcul VAN" icon={<BarChart3 className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Année (t)</th>
                <th>Cash-flow (CF)</th>
                <th>D’où vient ce CF</th>
                <th>Facteur (1+r)^t</th>
                <th>Flux actualisé CF/(1+r)^t</th>
                <th>Perte de valeur due à l’attente</th>
              </tr>
            </thead>
            <tbody>
              {cf.map((c, i) => (
                <tr key={i}>
                  <td>{i}</td>
                  <td>
                    <NumVal v={c} cur={cur} rate={rate} />
                  </td>
                  <td className="nt">
                    {
                      [
                        'Budget initial (fonds à lever)',
                        'Résultat net Année 1',
                        'Résultat net Année 2',
                        'Résultat net Année 3',
                      ][i]
                    }
                  </td>
                  <td>{((1 + p.r) ** i).toLocaleString('fr-FR', { maximumFractionDigits: 4 })}</td>
                  <td>
                    <NumVal v={pv[i]} cur={cur} rate={rate} />
                  </td>
                  <td>{f0(i ? c - pv[i] : 0, cur, rate)}</td>
                </tr>
              ))}
              <tr className="row-total">
                <td>Cumul des flux positifs</td>
                <td></td>
                <td></td>
                <td></td>
                <td>
                  <NumVal v={sum + F} cur={cur} rate={rate} />
                </td>
                <td>
                  {f0(
                    X.g.reduce((a, c, i) => a + c - c / (1 + p.r) ** (i + 1), 0),
                    cur,
                    rate
                  )}
                </td>
              </tr>
              <tr className="row-hl">
                <td>VAN (taux retenu)</td>
                <td></td>
                <td></td>
                <td></td>
                <td>
                  <NumVal v={X.van} cur={cur} rate={rate} />
                </td>
                <td>{X.van > 0 ? 'Investir ✓' : 'Ne pas investir ✗'}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[var(--mut)] mt-3 mb-0">
          Contrôle (somme des flux actualisés) :{' '}
          <b className={Math.abs(sum - X.van) < 1 ? 'text-[var(--g)]' : 'text-[var(--r)]'}>
            {Math.abs(sum - X.van) < 1 ? 'OK' : 'Écart'}
          </b>
        </p>
      </SectionCard>

      <SectionCard
        title="VAN selon différents taux d’actualisation (robustesse)"
        icon={<TrendingUp className="w-4 h-4" />}
      >
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Taux exigé</th>
                <th>Flux actualisé A1</th>
                <th>Flux actualisé A2</th>
                <th>Flux actualisé A3</th>
                <th>Somme des flux</th>
                <th>VAN calculée</th>
                <th>Décision</th>
              </tr>
            </thead>
            <tbody>
              {rateRows.map((r2, i) => {
                const a = X.g.map((c, j) => c / (1 + r2) ** (j + 1));
                const s = a.reduce((x, y) => x + y, 0);
                const isTri = i === rs.length;
                return (
                  <tr key={i} className={isTri ? 'row-hl' : ''}>
                    <td>{pc(r2)}</td>
                    {a.map((v, idx) => (
                      <td key={idx}>{f0(v, cur, rate)}</td>
                    ))}
                    <td>{f0(s, cur, rate)}</td>
                    <td>
                      <NumVal v={s - F} cur={cur} rate={rate} />
                    </td>
                    <td>{isTri ? 'Seuil = TRI' : s - F > 0 ? 'Investir ✓' : 'Non'}</td>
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

export const TriTab: React.FC<TabProps> = ({
  state: p,
  analysis: X,
  cur,
  rate,
  onChangeValue,
  onOpenHelp,
  onBatchUpdate,
}) => {
  const F = X.F;
  const v1 = X.npv(p.i1);
  const v2 = X.npv(p.i2);
  const it = v1 - v2 !== 0 ? p.i1 + (v1 / (v1 - v2)) * (p.i2 - p.i1) : null;
  const enc = v1 > 0 && v2 < 0;

  const decomp = useMemo(() => computeIrrDecomposition(p, X), [p, X]);
  const [undoProposal, setUndoProposal] = useState<{
    g2: number;
    g3: number;
    bridgeLinked: boolean;
  } | null>(() => {
    try {
      const raw = sessionStorage.getItem('jcgs-prudent-undo');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  // Reverse solver state & preset table for 12%, 25%, 40%
  const [targetIrrPct, setTargetIrrPct] = useState(25);
  const [reverseLever, setReverseLever] = useState<ReverseLeverKey>('rot');
  const reverseSolved = useMemo(
    () => solveReverseTargetIrr(p, targetIrrPct / 100, reverseLever),
    [p, targetIrrPct, reverseLever]
  );
  const rotationTargetSummary = useMemo(() => computeRotationTargetsTable(p), [p]);

  const triSeverity =
    X.tri === null
      ? null
      : X.tri > 1.5
      ? { label: 'Critique (> 150 %)', tone: 'bad' as const }
      : X.tri > 0.75
      ? { label: 'Important (> 75 %)', tone: 'warn' as const }
      : X.tri > 0.4
      ? { label: 'À surveiller (> 40 %)', tone: 'warn' as const }
      : { label: 'Crédible (≤ 40 %)', tone: 'ok' as const };

  const applyPrudentProposal = () => {
    const snap = { g2: p.g2, g3: p.g3, bridgeLinked: p.bridgeLinked };
    setUndoProposal(snap);
    try {
      sessionStorage.setItem('jcgs-prudent-undo', JSON.stringify(snap));
    } catch {
      // ignore
    }
    if (onBatchUpdate) {
      onBatchUpdate(
        { g2: 0.2, g3: 0.25, bridgeLinked: false },
        'Proposition TRI prudent appliquée (g2=20 %, g3=25 %)'
      );
    } else {
      onChangeValue('g2', 0.2);
      onChangeValue('g3', 0.25);
    }
  };

  const cancelPrudentProposal = () => {
    if (!undoProposal) return;
    if (onBatchUpdate) {
      onBatchUpdate(undoProposal, 'Annulation proposition TRI prudent');
    } else {
      onChangeValue('g2', undoProposal.g2);
      onChangeValue('g3', undoProposal.g3);
    }
    setUndoProposal(null);
    try {
      sessionStorage.removeItem('jcgs-prudent-undo');
    } catch {
      // ignore
    }
  };

  const applyReverseLever = () => {
    if (reverseSolved.value === null) return;
    const val = reverseSolved.value;
    if (reverseLever === 'prix') {
      const nextHs = Math.round(p.hsPrix * (1 + val));
      const nextBs = Math.round(p.bsPrix * (1 + val));
      onBatchUpdate
        ? onBatchUpdate({ hsPrix: nextHs, bsPrix: nextBs }, `Solveur TRI ${targetIrrPct}% (prix)`)
        : (onChangeValue('hsPrix', nextHs), onChangeValue('bsPrix', nextBs));
    } else if (reverseLever === 'paddy') {
      const nextHs = Math.round(p.hsPad * (1 + val));
      const nextBs = Math.round(p.bsPad * (1 + val));
      onBatchUpdate
        ? onBatchUpdate({ hsPad: nextHs, bsPad: nextBs }, `Solveur TRI ${targetIrrPct}% (paddy)`)
        : (onChangeValue('hsPad', nextHs), onChangeValue('bsPad', nextBs));
    } else if (reverseLever === 'rot') {
      const r = Math.ceil(val * 20) / 20;
      onBatchUpdate
        ? onBatchUpdate({ hsRot: r, bsRot: r }, `Solveur TRI ${targetIrrPct}% (rotations)`)
        : (onChangeValue('hsRot', r), onChangeValue('bsRot', r));
    } else if (reverseLever === 'rend') {
      onChangeValue('rend', +val.toFixed(4));
    } else {
      const nextCf = p.cf.map((x) => [x[0], Math.round(x[1] * (1 + val))] as [string, number]);
      onBatchUpdate
        ? onBatchUpdate({ cf: nextCf }, `Solveur TRI ${targetIrrPct}% (charges fixes)`)
        : nextCf.forEach((row, i) => onChangeValue(`cf.${i}.1`, row[1]));
    }
  };

  return (
    <div>
      <IntroBanner
        title="TRI : le rendement annuel du projet"
        text="Le TRI affiché est confronté au TRI prudent (montée en charge A1 70 %, croissance plafonnée 20 % / 25 %, part investisseur) et décomposé facteur par facteur."
        onOpenHelp={onOpenHelp}
      />

      {/* Alertes spécifiques Payback < 12 mois ou TRI > 150 % sans camion */}
      {((X.pb !== null && X.pb < 12) || (p.camN === 0 && X.tri !== null && X.tri > 1.5)) && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-[color-mix(in_srgb,var(--r)_40%,transparent)] bg-[color-mix(in_srgb,var(--r)_10%,transparent)] px-4 py-3 text-xs text-[var(--ink)] flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 text-[var(--r)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            {p.camN === 0 && X.tri !== null && X.tri > 1.5 && (
              <div>
                <b>Alerte critique : TRI &gt; 150 % sans camion</b> ({pc(X.tri)}). L’absence de
                camion réduit le fonds investi ; vérifiez le transport externe et appliquez la
                proposition prudente.
              </div>
            )}
            {X.pb !== null && X.pb < 12 && (
              <div>
                <b>Alerte Payback &lt; 12 mois</b> ({d1(X.pb)} mois) : retour très rapide, vérifiez
                la montée en charge A1 ({pc(p.ramp1 ?? 1)}).
              </div>
            )}
          </div>
        </div>
      )}

      {/* Comparatif TRI affiché vs TRI prudent + Décomposition */}
      <SectionCard
        title="Crédibilité, TRI prudent & décomposition"
        icon={<Sparkles className="w-4 h-4" />}
        rightSlot={triSeverity && <StatusPill tone={triSeverity.tone}>{triSeverity.label}</StatusPill>}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          <div className="rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3.5">
            <div className="text-xs text-[var(--mut)]">TRI affiché (100 % projet)</div>
            <div className="font-num text-xl font-bold text-[var(--ink)] mt-1">
              {decomp.triDisplayed === null ? '—' : pc(decomp.triDisplayed)}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3.5">
            <div className="text-xs text-[var(--mut)]">
              TRI prudent (70 % A1 · 20 %/25 % · part {pc(p.inv)})
            </div>
            <div className="font-num text-xl font-bold text-[var(--g)] mt-1">
              {decomp.triPrudent === null ? '—' : pc(decomp.triPrudent)}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3.5">
            <div className="text-xs text-[var(--mut)]">Écart (Affiché − Prudent)</div>
            <div className="font-num text-xl font-bold text-[var(--a)] mt-1">
              {decomp.gapTotal === null ? '—' : `${(decomp.gapTotal * 100).toFixed(1)} pts`}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto mb-3">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Étape de décomposition</th>
                <th>TRI résultant</th>
                <th>Impact marginal</th>
                <th>Hypothèse appliquée</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>1. TRI affiché (base actuelle)</td>
                <td>{decomp.triDisplayed === null ? '—' : pc(decomp.triDisplayed)}</td>
                <td>—</td>
                <td className="nt">
                  ramp1={pc(p.ramp1 ?? 1)}, g2={pc(X.effG2)}, g3={pc(X.effG3)}, part=100 %
                </td>
              </tr>
              <tr>
                <td>2. Effet croissance plafonnée</td>
                <td>{decomp.triCappedGrowth === null ? '—' : pc(decomp.triCappedGrowth)}</td>
                <td className="font-num">
                  {decomp.deltaGrowth === null
                    ? '—'
                    : `${(decomp.deltaGrowth * 100).toFixed(1)} pts`}
                </td>
                <td className="nt">g2 ≤ 20 % ({pc(decomp.prudentG2)}), g3 ≤ 25 % ({pc(decomp.prudentG3)})</td>
              </tr>
              <tr>
                <td>3. Effet montée en charge A1</td>
                <td>{decomp.triRamp70 === null ? '—' : pc(decomp.triRamp70)}</td>
                <td className="font-num">
                  {decomp.deltaRamp === null ? '—' : `${(decomp.deltaRamp * 100).toFixed(1)} pts`}
                </td>
                <td className="nt">Montée en charge A1 plafonnée à {pc(decomp.prudentRamp)}</td>
              </tr>
              <tr className="row-hl">
                <td>4. Effet part investisseur → TRI prudent</td>
                <td>{decomp.triPrudent === null ? '—' : pc(decomp.triPrudent)}</td>
                <td className="font-num">
                  {decomp.deltaInvestor === null
                    ? '—'
                    : `${(decomp.deltaInvestor * 100).toFixed(1)} pts`}
                </td>
                <td className="nt">Flux pondérés par la part investisseur ({pc(p.inv)})</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={applyPrudentProposal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--p)] text-[var(--on)] text-xs font-semibold cursor-pointer hover:opacity-90"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Appliquer la proposition (g2 = 20 %, g3 = 25 %)</span>
          </button>
          {undoProposal && (
            <button
              type="button"
              onClick={cancelPrudentProposal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] text-xs font-semibold cursor-pointer hover:bg-[var(--hov)]"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[var(--r)]" />
              <span>Annuler</span>
            </button>
          )}
        </div>
      </SectionCard>

      {/* Solveur inverse pour atteindre un TRI cible + tableau récapitulatif 12 %, 25 %, 40 % */}
      <SectionCard
        title="Solveur inverse — atteindre un TRI cible (12 %, 25 %, 40 %)"
        icon={<Compass className="w-4 h-4" />}
        rightSlot={
          <div className="no-print flex flex-wrap items-center gap-1">
            {[12, 25, 40].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => {
                  setTargetIrrPct(pct);
                  setReverseLever('rot');
                }}
                className={`px-2 py-1 rounded-md text-xs font-num font-semibold border cursor-pointer transition-colors ${
                  targetIrrPct === pct && reverseLever === 'rot'
                    ? 'border-[var(--p)] bg-[var(--p)] text-[var(--on)]'
                    : 'border-[var(--ln)] bg-[var(--sf2)] text-[var(--ink)] hover:border-[var(--p)]'
                }`}
              >
                {pct} %
              </button>
            ))}
          </div>
        }
      >
        <div className="flex flex-wrap items-end gap-3 mb-4">
          <label className="text-xs w-full sm:w-auto">
            <span className="block font-semibold text-[var(--mut)] mb-1">TRI cible (%)</span>
            <input
              type="number"
              min={5}
              max={200}
              step={1}
              value={targetIrrPct}
              onChange={(e) => setTargetIrrPct(Math.max(1, Number(e.target.value) || 25))}
              className="fin-input w-full sm:w-24 max-w-full text-center"
            />
          </label>
          <label className="text-xs w-full sm:w-auto">
            <span className="block font-semibold text-[var(--mut)] mb-1">Levier à ajuster</span>
            <select
              value={reverseLever}
              onChange={(e) => setReverseLever(e.target.value as ReverseLeverKey)}
              className="fin-input w-full sm:w-auto sm:min-w-[210px] max-w-full text-left!"
            >
              <option value="rot">Rotations / mois (HS &amp; BS)</option>
              <option value="prix">Prix de vente riz (%)</option>
              <option value="paddy">Prix d’achat paddy (%)</option>
              <option value="rend">Rendement paddy → riz (%)</option>
              <option value="fx">Charges fixes mensuelles (%)</option>
            </select>
          </label>
          <div className="rounded-xl border border-[var(--ln)] bg-[var(--sf2)] px-3.5 py-2 text-xs min-w-0 w-full sm:w-auto sm:min-w-[220px] flex-1">
            <span className="text-[var(--mut)] block">Valeur requise pour TRI = {targetIrrPct} %</span>
            <b className="font-num text-sm text-[var(--p)]">
              {reverseSolved.value === null
                ? 'Hors plage réaliste sur ce levier seul'
                : reverseSolved.unit === 'rot'
                ? `${d1(reverseSolved.value)} rot/mois (actuel : ${d1(reverseSolved.current)})`
                : reverseLever === 'rend'
                ? `${pc(reverseSolved.value)} (actuel : ${pc(reverseSolved.current)})`
                : `${reverseSolved.value >= 0 ? '+' : ''}${pc(reverseSolved.value)} sur la base actuelle`}
            </b>
          </div>
          {reverseSolved.value !== null && (
            <button
              type="button"
              onClick={applyReverseLever}
              className="no-print h-9 px-3.5 rounded-lg border border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,transparent)] text-[var(--p)] text-xs font-semibold cursor-pointer hover:bg-[var(--p)] hover:text-[var(--on)] transition-colors"
            >
              Appliquer ce levier
            </button>
          )}
        </div>

        <h4 className="m-0 mb-2 font-display text-xs font-semibold text-[var(--mut)]">
          Récapitulatif automatique — rotations nécessaires selon l’objectif de TRI
        </h4>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Objectif de TRI</th>
                <th>Rotations requises / mois</th>
                <th>Volume riz annuel</th>
                <th>Résultat net A1</th>
                <th>Écart vs HS / BS actuels</th>
                <th className="no-print text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {rotationTargetSummary.map((row) => (
                <tr key={row.targetIrr}>
                  <td className="font-semibold">{pc(row.targetIrr)}</td>
                  <td className="font-num font-bold text-[var(--p)]">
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
                  <td className="no-print text-right">
                    {row.rotNeeded !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          const r = row.rotNeeded!;
                          onBatchUpdate
                            ? onBatchUpdate(
                                { hsRot: r, bsRot: r },
                                `Rotations fixées à ${d1(r)}/mois (objectif TRI ${pc(row.targetIrr)})`
                              )
                            : (onChangeValue('hsRot', r), onChangeValue('bsRot', r));
                        }}
                        className="px-2.5 py-1 rounded-md border border-[var(--ln)] bg-[var(--sf2)] hover:border-[var(--p)] hover:text-[var(--p)] text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Appliquer
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Calcul du TRI" icon={<Percent className="w-4 h-4" />}>
        <div className="font-num text-xs bg-[var(--hd)] px-3 py-2.5 rounded-lg mb-3 overflow-x-auto">
          0 = −I₀ + CF₁/(1+r) + CF₂/(1+r)² + CF₃/(1+r)³
        </div>
        <div className="overflow-x-auto mb-3">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Flux de trésorerie</th>
                <th>Montant</th>
                <th>Origine</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Année 0 — investissement</td>
                <td>
                  <NumVal v={-F} cur={cur} rate={rate} />
                </td>
                <td className="nt">Fonds à lever (Dashboard)</td>
              </tr>
              <tr>
                <td>Année 1</td>
                <td>
                  <NumVal v={X.g[0]} cur={cur} rate={rate} />
                </td>
                <td className="nt">Projection A1 (ramp1 = {pc(p.ramp1 ?? 1)})</td>
              </tr>
              <tr>
                <td>Année 2</td>
                <td>
                  <NumVal v={X.g[1]} cur={cur} rate={rate} />
                </td>
                <td className="nt">Projection A2</td>
              </tr>
              <tr>
                <td>Année 3</td>
                <td>
                  <NumVal v={X.g[2]} cur={cur} rate={rate} />
                </td>
                <td className="nt">Projection A3</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr className="row-hl">
                <td>TRI</td>
                <td>{X.tri === null ? '—' : pc(X.tri)}</td>
                <td></td>
              </tr>
              <tr>
                <td>VAN au taux TRI (doit être proche de 0)</td>
                <td>{X.tri === null ? '—' : f0(X.npv(X.tri), cur, rate)}</td>
                <td className="nt">{X.tri !== null && Math.abs(X.npv(X.tri)) < 1 ? 'OK' : ''}</td>
              </tr>
              <tr>
                <td>Taux d’actualisation retenu (feuille VAN)</td>
                <td>{pc(p.r)}</td>
                <td></td>
              </tr>
              <tr>
                <td>Décision</td>
                <td>
                  {X.tri !== null && X.tri > p.r
                    ? 'TRI > taux retenu : acceptable ✓'
                    : 'TRI ≤ taux retenu : à revoir ✗'}
                </td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        title="Méthode d’interpolation linéaire (pour comprendre)"
        icon={<Info className="w-4 h-4" />}
      >
        <div className="font-num text-xs bg-[var(--hd)] px-3 py-2.5 rounded-lg mb-2 overflow-x-auto">
          TRI ≈ i1 + VAN(i1) / (VAN(i1) − VAN(i2)) × (i2 − i1)
        </div>
        <p className="text-xs text-[var(--mut)] mt-0 mb-3">
          i1 et i2 doivent encadrer le TRI : VAN(i1) &gt; 0 et VAN(i2) &lt; 0.
        </p>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <tbody>
              <tr>
                <td>i1</td>
                <td>
                  <NumericStepper
                    k="i1"
                    scale={100}
                    state={p}
                    cur={cur}
                    rate={rate}
                    onChangeValue={(key, v) => onChangeValue(key, v)}
                  />
                </td>
                <td></td>
              </tr>
              <tr>
                <td>i2</td>
                <td>
                  <NumericStepper
                    k="i2"
                    scale={100}
                    state={p}
                    cur={cur}
                    rate={rate}
                    onChangeValue={(key, v) => onChangeValue(key, v)}
                  />
                </td>
                <td></td>
              </tr>
              <tr>
                <td>VAN(i1)</td>
                <td>
                  <NumVal v={v1} cur={cur} rate={rate} />
                </td>
                <td></td>
              </tr>
              <tr>
                <td>VAN(i2)</td>
                <td>
                  <NumVal v={v2} cur={cur} rate={rate} />
                </td>
                <td></td>
              </tr>
              <tr className="row-hl">
                <td>TRI ≈ (interpolation)</td>
                <td>{it === null ? '—' : pc(it)}</td>
                <td className="nt">
                  {enc ? 'i1 et i2 encadrent bien le TRI' : 'i1 et i2 n’encadrent pas le TRI'}
                </td>
              </tr>
              <tr>
                <td>Écart avec le TRI exact</td>
                <td>{it === null || X.tri === null ? '—' : pc(it - X.tri)}</td>
                <td className="nt">
                  L’interpolation est une approximation : plus i1 et i2 sont proches, plus elle est
                  précise.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};
