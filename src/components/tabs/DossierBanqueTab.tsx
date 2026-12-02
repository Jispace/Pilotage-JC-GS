import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Landmark,
  Printer,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type {
  BankDossierState,
  BankGuaranteeEntry,
  BankRiskEntry,
  SupportingDocEntry,
  SupportingDocStatus,
} from '../../types/finance';
import { d1, f0, fMu, fq, pc } from '../../engine/currency';
import {
  buildBankDossierSections,
  computeBankDossier,
  createDefaultBankState,
} from '../../engine/bankDossier';
import { mcRun } from '../../engine/finance';
import { IntroBanner, NumVal, SectionCard, StatusPill } from '../ui/SharedUI';
import type { TabProps } from './DashboardTab';

type DossierSubTab = 'synthese' | 'apercu' | 'etats' | 'risques' | 'controles';

interface DossierBanqueTabProps extends TabProps {
  onOpenBankExport?: () => void;
}

const DOC_STATUS_OPTIONS: SupportingDocStatus[] = ['À fournir', 'En cours', 'Prêt', 'Déposé'];
const RISK_SEVERITY_OPTIONS: BankRiskEntry['severity'][] = ['Élevé', 'Moyen', 'Modéré'];

const LEGAL_FIELD_SPECS = [
  { key: 'companyName', label: 'Nom de la société', req: true, placeholder: 'JC-GS SARL' },
  { key: 'legalForm', label: 'Forme juridique', req: true, placeholder: 'SARL' },
  { key: 'nif', label: 'NIF', req: true, placeholder: 'Ex. 4001234567' },
  { key: 'stat', label: 'STAT', req: true, placeholder: 'Ex. 46201 11 2024 0 10001' },
  { key: 'rcs', label: 'RCS', req: true, placeholder: 'Ex. 2024 B 00123 Antananarivo' },
  { key: 'address', label: 'Adresse du siège social', req: true, placeholder: 'Lot, quartier, ville' },
  { key: 'managerName', label: 'Gérant', req: true, placeholder: 'Nom et prénoms du gérant' },
  { key: 'phone', label: 'Téléphone', req: true, placeholder: '+261 34 00 000 00' },
  { key: 'email', label: 'Email', req: true, placeholder: 'contact@entreprise.mg' },
] as const;

function renderMarkedText(text: string): React.ReactNode {
  const parts = String(text).split(/(\[À RENSEIGNER\s*:[^\]]+\])/g);
  return parts.map((part, i) =>
    /^\[À RENSEIGNER\s*:/.test(part) ? (
      <mark
        key={i}
        className="dossier-missing px-1.5 py-0.5 rounded border border-amber-500 bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200 font-semibold"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

export const DossierBanqueTab: React.FC<DossierBanqueTabProps> = ({
  state: p,
  analysis: X,
  cur,
  rate,
  onOpenHelp,
  onJumpToTarget,
  onBatchUpdate,
  onOpenBankExport,
}) => {
  const [subTab, setSubTab] = useState<DossierSubTab>('synthese');
  const [cfYearFilter, setCfYearFilter] = useState<0 | 1 | 2 | 3>(1);

  const bank: BankDossierState = useMemo(
    () => p.bank ?? createDefaultBankState(),
    [p.bank]
  );

  const mc = useMemo(() => mcRun(p), [p]);
  const dossier = useMemo(
    () => computeBankDossier(p, X, cur, rate),
    [p, X, cur, rate]
  );
  const sections = useMemo(
    () => buildBankDossierSections(p, X, cur, rate, mc),
    [p, X, cur, rate, mc]
  );

  const updateBank = (patch: Partial<BankDossierState>, label = 'Mise à jour Dossier banque') => {
    const nextBank: BankDossierState = { ...bank, ...patch };
    onBatchUpdate?.({ bank: nextBank }, label);
  };

  const updateRisk = (idx: number, patch: Partial<BankRiskEntry>) => {
    const nextRisks = bank.risks.map((r, i) => (i === idx ? { ...r, ...patch } : r));
    updateBank({ risks: nextRisks }, 'Mise à jour matrice des risques');
  };

  const updateGuarantee = (idx: number, patch: Partial<BankGuaranteeEntry>) => {
    const nextGuarantees = bank.guarantees.map((g, i) => (i === idx ? { ...g, ...patch } : g));
    updateBank({ guarantees: nextGuarantees }, 'Mise à jour garanties bancaires');
  };

  const updateDoc = (idx: number, patch: Partial<SupportingDocEntry>) => {
    const nextDocs = bank.docs.map((d, i) => (i === idx ? { ...d, ...patch } : d));
    updateBank({ docs: nextDocs }, 'Mise à jour pièces justificatives');
  };

  const isEmptyStr = (v: string | undefined | null) => !v || !v.trim();
  const docsCheckedCount = bank.docs.length - dossier.missingDocs.length;
  const totalGuaranteesValue = bank.guarantees.reduce((s, g) => s + (g.estimatedValue || 0), 0);
  const activeGuarantees = bank.guarantees.filter(
    (g) => !isEmptyStr(g.description) || (g.estimatedValue || 0) > 0
  );
  const fp = dossier.financingPlan;
  const isPlanAndBalanceOk = fp.isBalanced && dossier.balanceSheet.allBalanced;
  const allBalanceSnapshots = [dossier.balanceSheet.opening, ...dossier.balanceSheet.years];
  const unbalancedSnapshots = allBalanceSnapshots.filter((s) => !s.isBalanced);

  const rebalanceFinancingPlan = () => {
    const neededEquity = fp.emplois.total - fp.ressources.pret - fp.ressources.autres;
    if (bank.otherResources > 0 && neededEquity >= 0) {
      updateBank(
        { manualEquity: Math.round(neededEquity) },
        'Rééquilibrage automatique Plan de financement & Bilans'
      );
      return;
    }
    updateBank(
      { manualEquity: null, otherResources: 0 },
      'Rééquilibrage automatique Plan de financement & Bilans'
    );
  };

  const missingLegalFields = useMemo(
    () => dossier.missingMandatoryFields.filter((f) => f.group === 'identite'),
    [dossier.missingMandatoryFields]
  );
  const legalCompletedCount = 10 - missingLegalFields.length;

  const minDscr = dossier.cashflow36.coverage.reduce<number | null>(
    (acc, c) => (c.dscr === null ? acc : acc === null ? c.dscr : Math.min(acc, c.dscr)),
    null
  );

  const filteredCfRows = useMemo(
    () =>
      cfYearFilter === 0
        ? dossier.cashflow36.rows
        : dossier.cashflow36.rows.filter((r) => r.year === cfYearFilter),
    [dossier.cashflow36.rows, cfYearFilter]
  );

  const renderBalanceSheetSection = (sectionId?: string) => (
    <div id={sectionId}>
      <SectionCard
        title="Bilan d’ouverture (M0) et Bilan prévisionnel à 3 ans (Contrôle Actif = Passif)"
        icon={<Wallet className="w-4 h-4" />}
        rightSlot={
          <StatusPill tone={dossier.balanceSheet.allBalanced ? 'ok' : 'bad'}>
            {dossier.balanceSheet.allBalanced
              ? 'Actif = Passif sur M0–A3 ✓'
              : `Erreur : Actif ≠ Passif (${unbalancedSnapshots.length} période(s)) ✗`}
          </StatusPill>
        }
      >
        {!dossier.balanceSheet.allBalanced ? (
          <div
            role="alert"
            className="mb-3.5 rounded-xl border-2 border-[var(--r)] bg-[color-mix(in_srgb,var(--r)_12%,transparent)] px-3.5 py-3 text-xs text-[var(--ink)] flex flex-wrap items-center justify-between gap-3"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="font-bold text-[var(--r)] flex items-center gap-1.5">
                <Ban className="w-4 h-4 shrink-0" />
                <span>
                  Erreur comptable détectée : déséquilibre du bilan (Total Actif ≠ Total Passif)
                </span>
              </div>
              <ul className="m-0 pl-4 space-y-0.5 text-[var(--ink)]">
                {unbalancedSnapshots.map((s) => (
                  <li key={s.year} className="font-num">
                    <b>{s.label}</b> : Actif = {f0(s.totalActif, cur, rate)} vs Passif ={' '}
                    {f0(s.totalPassif, cur, rate)} (écart{' '}
                    <span className="text-[var(--r)] font-bold">
                      {s.diff > 0 ? '+' : ''}
                      {f0(s.diff, cur, rate)}
                    </span>
                    )
                  </li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={rebalanceFinancingPlan}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--r)] text-white font-semibold cursor-pointer hover:opacity-95 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Rétablir l’équilibre Actif = Passif
            </button>
          </div>
        ) : (
          <div className="mb-3.5 rounded-xl border border-[color-mix(in_srgb,var(--g)_35%,transparent)] bg-[color-mix(in_srgb,var(--g)_8%,transparent)] px-3.5 py-2.5 text-xs text-[var(--ink)] flex flex-wrap items-center justify-between gap-2">
            <span>
              <b className="text-[var(--g)]">Contrôle automatique Actif = Passif validé :</b> les
              totaux Actif et Passif sont strictement équilibrés à l’ouverture (M0) et sur les 3
              exercices prévisionnels (Année 1 à Année 3).
            </span>
          </div>
        )}

        {/* Contrôle par période (M0, A1, A2, A3) */}
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-2.5 mb-3.5">
          {allBalanceSnapshots.map((s) => (
            <div
              key={s.year}
              className={`min-w-0 rounded-xl border px-3 py-2 text-xs ${
                s.isBalanced
                  ? 'border-[var(--ln)] bg-[var(--sf2)]'
                  : 'border-[var(--r)] bg-[color-mix(in_srgb,var(--r)_9%,transparent)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <span className="font-semibold text-[var(--ink)]">{s.label}</span>
                <span
                  className={`font-num font-bold text-[11px] ${
                    s.isBalanced ? 'text-[var(--g)]' : 'text-[var(--r)]'
                  }`}
                >
                  {s.isBalanced ? 'Actif = Passif ✓' : 'Actif ≠ Passif ✗'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--mut)] font-num">
                <span>Actif : {fMu(s.totalActif, cur, rate)}</span>
                <span>Passif : {fMu(s.totalPassif, cur, rate)}</span>
              </div>
              {!s.isBalanced && (
                <div className="mt-1 text-[11px] font-num font-bold text-[var(--r)]">
                  Écart : {s.diff > 0 ? '+' : ''}
                  {f0(s.diff, cur, rate)}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Postes du Bilan</th>
                <th>Ouverture (M0)</th>
                <th>Fin Année 1</th>
                <th>Fin Année 2</th>
                <th>Fin Année 3</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-[var(--hd)]">
                <td colSpan={5} className="font-bold text-xs uppercase tracking-wider text-[var(--p)]">
                  ACTIF
                </td>
              </tr>
              <tr>
                <td>Immobilisations brutes (matériel + enreg. + camion)</td>
                {allBalanceSnapshots.map((s) => (
                  <td key={s.year}>{fMu(s.immobilisationsBrutes, cur, rate)}</td>
                ))}
              </tr>
              <tr>
                <td>Amortissements cumulés</td>
                {allBalanceSnapshots.map((s) => (
                  <td key={s.year}>-{fMu(s.amortissementsCumules, cur, rate)}</td>
                ))}
              </tr>
              <tr>
                <td>Immobilisations nettes</td>
                {allBalanceSnapshots.map((s) => (
                  <td key={s.year}>{fMu(s.immobilisationsNettes, cur, rate)}</td>
                ))}
              </tr>
              <tr>
                <td>Besoin en fonds de roulement (BFR)</td>
                {allBalanceSnapshots.map((s) => (
                  <td key={s.year}>{fMu(s.bfr, cur, rate)}</td>
                ))}
              </tr>
              <tr>
                <td>Trésorerie active (synchronisée Tréso 36M)</td>
                {allBalanceSnapshots.map((s) => (
                  <td key={s.year}>{fMu(s.tresorerie, cur, rate)}</td>
                ))}
              </tr>
              <tr className="row-total">
                <td>TOTAL ACTIF</td>
                {allBalanceSnapshots.map((s) => (
                  <td key={s.year}>{fMu(s.totalActif, cur, rate)}</td>
                ))}
              </tr>
              <tr className="bg-[var(--hd)]">
                <td colSpan={5} className="font-bold text-xs uppercase tracking-wider text-[var(--p)]">
                  PASSIF
                </td>
              </tr>
              <tr>
                <td>Capital social</td>
                {allBalanceSnapshots.map((s) => (
                  <td key={s.year}>{fMu(s.capitalSocial, cur, rate)}</td>
                ))}
              </tr>
              <tr>
                <td>Apports complémentaires &amp; autres ressources</td>
                {allBalanceSnapshots.map((s) => (
                  <td key={s.year}>
                    {fMu(s.apportComplementaire + s.autresRessources, cur, rate)}
                  </td>
                ))}
              </tr>
              <tr>
                <td>Résultats cumulés (non distribués)</td>
                {allBalanceSnapshots.map((s) => (
                  <td key={s.year}>{fMu(s.resultatCumule, cur, rate)}</td>
                ))}
              </tr>
              <tr className="row-hl">
                <td>Capitaux propres totaux</td>
                {allBalanceSnapshots.map((s) => (
                  <td key={s.year}>{fMu(s.capitauxPropres, cur, rate)}</td>
                ))}
              </tr>
              <tr>
                <td>Dettes financières (capital restant dû)</td>
                {allBalanceSnapshots.map((s) => (
                  <td key={s.year}>{fMu(s.detteFinanciere, cur, rate)}</td>
                ))}
              </tr>
              <tr className="row-total">
                <td>TOTAL PASSIF</td>
                {allBalanceSnapshots.map((s) => (
                  <td key={s.year}>{fMu(s.totalPassif, cur, rate)}</td>
                ))}
              </tr>
              <tr>
                <td>Contrôle automatique (Actif − Passif)</td>
                {allBalanceSnapshots.map((s) => (
                  <td
                    key={s.year}
                    className={
                      s.isBalanced
                        ? 'text-[var(--g)] font-bold'
                        : 'bg-[color-mix(in_srgb,var(--r)_14%,transparent)] text-[var(--r)] font-bold'
                    }
                  >
                    {s.isBalanced ? '0 ✓' : `${s.diff > 0 ? '+' : ''}${f0(s.diff, cur, rate)} ✗`}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );

  const subTabs: {
    id: DossierSubTab;
    label: string;
    badge?: string | number;
    tone?: 'ok' | 'warn' | 'bad';
  }[] = [
    {
      id: 'synthese',
      label: 'Légal, Plan de financement, Bilans & Garanties',
      badge: dossier.hasBlockingError
        ? 'BLOQUÉ'
        : missingLegalFields.length > 0
        ? `${missingLegalFields.length} vide(s)`
        : 'OK',
      tone: dossier.hasBlockingError
        ? 'bad'
        : missingLegalFields.length > 0
        ? 'warn'
        : 'ok',
    },
    { id: 'apercu', label: 'Aperçu dossier (14 chapitres)' },
    {
      id: 'etats',
      label: 'Présentations, CR 3 ans, Tréso 36M & Bilans',
      badge: dossier.balanceSheet.allBalanced ? 'Actif=Passif' : 'Déséquilibre',
      tone: dossier.balanceSheet.allBalanced ? 'ok' : 'bad',
    },
    {
      id: 'risques',
      label: 'Risques (7) & Pièces (11)',
      badge: `${docsCheckedCount}/${bank.docs.length}`,
      tone: dossier.missingDocs.length > 0 ? 'warn' : 'ok',
    },
    {
      id: 'controles',
      label: 'Contrôles & Export',
      badge: dossier.criticalChecks.length > 0 ? dossier.criticalChecks.length : 'Prêt',
      tone: dossier.hasBlockingError ? 'bad' : dossier.isDraft ? 'warn' : 'ok',
    },
  ];

  return (
    <div>
      <IntroBanner
        title="Dossier de crédit bancaire"
        text="Dossier complet, réconcilié en temps réel avec les hypothèses du modèle (Projection, Prêt, Monte Carlo, Santé). Les informations légales, le plan de financement et les garanties proposées alimentent directement la synthèse financière et les exports."
        onOpenHelp={onOpenHelp}
      />

      {/* Bloc de synthèse financière du dossier (toujours visible) */}
      <div className="rounded-2xl border border-[var(--ln)] bg-[var(--sf)] p-4 mb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="font-display font-bold text-base text-[var(--ink)]">
                Synthèse financière — {bank.companyName?.trim() || '[Société à renseigner]'}
                {bank.legalForm?.trim() ? ` (${bank.legalForm.trim()})` : ''}
              </span>
              {dossier.hasBlockingError ? (
                <StatusPill tone="bad">
                  <Ban className="w-3.5 h-3.5" />
                  EXPORT BLOQUÉ — Déséquilibre comptable
                </StatusPill>
              ) : dossier.isDraft ? (
                <StatusPill tone="warn">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  BROUILLON — hypothèses non validées
                </StatusPill>
              ) : (
                <StatusPill tone="ok">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  DOSSIER PRÊT POUR COMITÉ
                </StatusPill>
              )}
              <span className="text-xs font-num text-[var(--mut)]">
                {bank.docVersion} · {bank.docDate}
              </span>
            </div>
            <p className="text-xs text-[var(--mut)] m-0">
              {bank.docObject?.trim() || '[Objet de la demande à renseigner]'}
              {bank.managerName?.trim() ? ` · Gérant : ${bank.managerName.trim()}` : ''}
              {bank.shareCapital > 0 ? ` · Capital : ${f0(bank.shareCapital, cur, rate)}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={dossier.hasBlockingError}
              onClick={() => onOpenBankExport?.()}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                dossier.hasBlockingError
                  ? 'bg-[var(--hd)] text-[var(--mut)] border border-[var(--ln)] cursor-not-allowed opacity-70'
                  : 'bg-[var(--p)] text-[var(--on)] hover:opacity-95'
              }`}
              title={
                dossier.hasBlockingError
                  ? 'Corrigez les déséquilibres Emplois/Ressources ou Actif/Passif avant d’exporter'
                  : 'Ouvrir l’export PDF / Word / Impression configuré Dossier banque'
              }
            >
              <FileText className="w-3.5 h-3.5" />
              Exporter Dossier banque (PDF / Word / Imprimer)
            </button>
          </div>
        </div>

        {/* Key Credit KPIs */}
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-4 pt-3.5 border-t border-[var(--ln)]">
          <div className="min-w-0 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] px-3 py-2">
            <div className="text-[11px] text-[var(--mut)]">Prêt demandé</div>
            <div className="font-num font-bold text-sm text-[var(--ink)] break-words">
              {fMu(fp.loanAmount, cur, rate)}
            </div>
            <div className="text-[11px] font-num text-[var(--mut)] break-words">
              {f0(fp.loanAmount, cur, rate)}
            </div>
          </div>
          <div className="min-w-0 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] px-3 py-2">
            <div className="text-[11px] text-[var(--mut)]">Apport associés</div>
            <div className="font-num font-bold text-sm text-[var(--ink)] break-words">
              {pc(fp.equityPct)}
            </div>
            <div className="text-[11px] font-num text-[var(--mut)] break-words">
              {fMu(fp.ressources.apport, cur, rate)}
            </div>
          </div>
          <div className="min-w-0 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] px-3 py-2">
            <div className="text-[11px] text-[var(--mut)]">DSCR minimum</div>
            <div
              className={`font-num font-bold text-sm break-words ${
                minDscr === null
                  ? 'text-[var(--mut)]'
                  : minDscr >= bank.dscrThreshold
                  ? 'text-[var(--g)]'
                  : minDscr >= 1
                  ? 'text-[var(--a)]'
                  : 'text-[var(--r)]'
              }`}
            >
              {minDscr === null ? 'Sans dette' : `${minDscr.toFixed(2)}x`}
            </div>
            <div className="text-[11px] text-[var(--mut)]">
              Seuil ≥ {bank.dscrThreshold.toFixed(2)}x
            </div>
          </div>
          <div className="min-w-0 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] px-3 py-2">
            <div className="text-[11px] text-[var(--mut)]">Tréso min (36M)</div>
            <div
              className={`font-num font-bold text-sm break-words ${
                dossier.cashflow36.minCash < 0 ? 'text-[var(--r)]' : 'text-[var(--g)]'
              }`}
            >
              {fMu(dossier.cashflow36.minCash, cur, rate)}
            </div>
            <div className="text-[11px] font-num text-[var(--mut)]">
              Point bas : M{dossier.cashflow36.minCashMonth}
            </div>
          </div>
          <div className="min-w-0 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] px-3 py-2">
            <div className="text-[11px] text-[var(--mut)]">TRI affiché / prudent</div>
            <div className="font-num font-bold text-sm text-[var(--ink)] break-words">
              {dossier.triDisplayed === null ? '—' : pc(dossier.triDisplayed)} /{' '}
              <span className="text-[var(--p)]">
                {dossier.triPrudent === null ? '—' : pc(dossier.triPrudent)}
              </span>
            </div>
            <div className="text-[11px] font-num text-[var(--mut)]">
              Écart : {dossier.triGapPts === null ? '—' : `${dossier.triGapPts.toFixed(1)} pts`}
            </div>
          </div>
          <div className="min-w-0 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] px-3 py-2">
            <div className="text-[11px] text-[var(--mut)]">Pièces justificatives</div>
            <div
              className={`font-num font-bold text-sm ${
                dossier.missingDocs.length === 0 ? 'text-[var(--g)]' : 'text-[var(--a)]'
              }`}
            >
              {docsCheckedCount} / {bank.docs.length} cochées
            </div>
            <div className="text-[11px] text-[var(--mut)]">
              Légal : {legalCompletedCount}/10 validés
            </div>
          </div>
        </div>

        {/* Garanties proposées & Contrôle d'équilibre dans la synthèse financière */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mt-3 pt-3 border-t border-[var(--ln)] text-xs">
          <div className="min-w-0 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <span className="font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 min-w-0">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--p)] shrink-0" />
                <span>Garanties proposées (Nantissement, Caution, Hypothèque)</span>
              </span>
              <span className="font-num font-bold text-[var(--p)]">
                {fMu(totalGuaranteesValue, cur, rate)} (
                {fp.loanAmount > 0 ? pc(totalGuaranteesValue / fp.loanAmount) : '—'} du prêt)
              </span>
            </div>
            {activeGuarantees.length > 0 ? (
              <ul className="m-0 pl-4 space-y-0.5 text-[var(--mut)]">
                {activeGuarantees.map((g) => (
                  <li key={g.key}>
                    <b className="text-[var(--ink)]">{g.label}</b>
                    {g.estimatedValue > 0 ? ` (${fMu(g.estimatedValue, cur, rate)})` : ''}
                    {g.description?.trim() ? ` — ${g.description.trim()}` : ''}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-[var(--a)] font-medium">
                Aucune garantie renseignée : complétez le nantissement, la caution ou l’hypothèque ci-dessous.
              </p>
            )}
          </div>

          <div className="min-w-0 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3 flex flex-col justify-between gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 min-w-0">
                <Scale className="w-3.5 h-3.5 text-[var(--p)] shrink-0" />
                <span>Équilibre Plan de financement &amp; Actif = Passif</span>
              </span>
              <StatusPill tone={isPlanAndBalanceOk ? 'ok' : 'bad'}>
                {isPlanAndBalanceOk ? 'Emplois=Ressources · Actif=Passif ✓' : 'Déséquilibre ✗'}
              </StatusPill>
            </div>
            <div className="text-[var(--mut)] flex flex-wrap gap-x-4 gap-y-1 font-num">
              <span>Total Emplois : {fMu(fp.emplois.total, cur, rate)}</span>
              <span>Total Ressources : {fMu(fp.ressources.total, cur, rate)}</span>
              <span>Écart : {f0(fp.diff, cur, rate)}</span>
            </div>
            <div className="text-[var(--mut)]">
              Validation légale export :{' '}
              <b className={missingLegalFields.length === 0 ? 'text-[var(--g)]' : 'text-[var(--a)]'}>
                {missingLegalFields.length === 0
                  ? 'Toutes les mentions légales sont renseignées ✓'
                  : `${missingLegalFields.length} champ(s) légal(aux) manquant(s) (${missingLegalFields
                      .slice(0, 3)
                      .map((m) => m.label)
                      .join(', ')}${missingLegalFields.length > 3 ? '…' : ''})`}
              </b>
            </div>
          </div>
        </div>
      </div>

      {/* Blocking or Draft Alert Banner */}
      {dossier.hasBlockingError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-[var(--r)] bg-[color-mix(in_srgb,var(--r)_10%,transparent)] px-4 py-3 text-xs text-[var(--ink)] flex items-start gap-3"
        >
          <Ban className="w-4 h-4 text-[var(--r)] shrink-0 mt-0.5" />
          <div>
            <b className="text-[var(--r)] block mb-0.5">
              Exportation bloquée : erreur d’équilibre comptable détectée (Plan de financement / Actif ≠ Passif)
            </b>
            <ul className="list-disc pl-4 m-0 space-y-0.5">
              {dossier.blockingReasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {!dossier.hasBlockingError && dossier.isDraft && (
        <div className="mb-4 rounded-xl border border-[var(--a)] bg-[color-mix(in_srgb,var(--a)_10%,transparent)] px-4 py-3 text-xs text-[var(--ink)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-[var(--a)] shrink-0 mt-0.5" />
            <div>
              <b className="text-[var(--a)]">Mention automatique « BROUILLON — hypothèses non validées »</b>
              <span className="block text-[var(--mut)] mt-0.5">
                {dossier.criticalChecks.length} point(s) critique(s) restent ouverts (champs légaux/textes obligatoires, pièces ou contrôles modèle). Le filigrane Brouillon sera apposé à l’export tant qu’ils ne sont pas validés.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('controles')}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--a)] bg-[var(--sf)] text-xs font-semibold text-[var(--ink)] cursor-pointer hover:bg-[var(--hd)]"
          >
            Voir les {dossier.criticalChecks.length} points
          </button>
        </div>
      )}

      {/* Sub-tab Switcher */}
      <div className="flex flex-wrap gap-1.5 mb-4 border-b border-[var(--ln)] pb-3">
        {subTabs.map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-left whitespace-normal sm:whitespace-nowrap max-w-full transition-colors cursor-pointer border ${
                active
                  ? 'bg-[var(--p)] text-[var(--on)] border-[var(--p)]'
                  : 'bg-[var(--sf)] text-[var(--mut)] border-[var(--ln)] hover:text-[var(--ink)] hover:bg-[var(--hd)]'
              }`}
            >
              <span>{t.label}</span>
              {t.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10.5px] font-num ${
                    active
                      ? 'bg-white/20 text-white'
                      : t.tone === 'bad'
                      ? 'bg-[color-mix(in_srgb,var(--r)_16%,transparent)] text-[var(--r)]'
                      : t.tone === 'warn'
                      ? 'bg-[color-mix(in_srgb,var(--a)_16%,transparent)] text-[var(--a)]'
                      : 'bg-[color-mix(in_srgb,var(--g)_15%,transparent)] text-[var(--g)]'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1 (DÉFAUT) : INFORMATIONS LÉGALES, PLAN DE FINANCEMENT & GARANTIES PROPOSÉES */}
      {subTab === 'synthese' && (
        <div className="space-y-4">
          {/* 1. Formulaire des informations légales de la société */}
          <SectionCard
            title="Informations légales de la société (enregistrées dans le modèle & validées pour l’export)"
            icon={<Building2 className="w-4 h-4" />}
            rightSlot={
              <StatusPill tone={missingLegalFields.length === 0 ? 'ok' : 'warn'}>
                {missingLegalFields.length === 0
                  ? 'Validation export : 10/10 champs légaux OK ✓'
                  : `${missingLegalFields.length} champ(s) à renseigner pour l’export`}
              </StatusPill>
            }
          >
            {missingLegalFields.length > 0 && (
              <div className="mb-3.5 rounded-xl border border-[var(--a)] bg-[color-mix(in_srgb,var(--a)_10%,transparent)] px-3.5 py-2.5 text-xs">
                <b className="text-[var(--a)]">Validation export :</b> champs obligatoires encore vides ({' '}
                {missingLegalFields.map((f) => f.label).join(', ')}). Ils apparaîtront en surbrillance{' '}
                <code>[À RENSEIGNER]</code> dans l’aperçu et les exports tant qu’ils restent vides.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {LEGAL_FIELD_SPECS.map((fld) => {
                const val = String(bank[fld.key] ?? '');
                const empty = fld.req && isEmptyStr(val);
                return (
                  <label key={fld.key} className="block text-xs">
                    <span className="flex items-center justify-between mb-1 font-medium text-[var(--ink)]">
                      <span>
                        {fld.label} {fld.req && <span className="text-[var(--r)]">*</span>}
                      </span>
                      {empty && (
                        <span className="text-[10.5px] font-semibold text-[var(--a)]">
                          À renseigner
                        </span>
                      )}
                    </span>
                    <input
                      type="text"
                      value={val}
                      placeholder={fld.placeholder}
                      onChange={(e) => updateBank({ [fld.key]: e.target.value })}
                      className={`w-full px-3 py-2 rounded-lg border text-sm text-[var(--ink)] transition-colors ${
                        empty
                          ? 'border-[var(--a)] bg-[var(--in)]'
                          : 'border-[var(--ln)] bg-[var(--sf2)]'
                      }`}
                    />
                  </label>
                );
              })}

              <label className="block text-xs">
                <span className="flex items-center justify-between mb-1 font-medium text-[var(--ink)]">
                  <span>Capital social (Ar) *</span>
                  {bank.shareCapital <= 0 && (
                    <span className="text-[10.5px] font-semibold text-[var(--a)]">À renseigner</span>
                  )}
                </span>
                <input
                  type="number"
                  min={0}
                  step={500000}
                  value={bank.shareCapital}
                  onChange={(e) =>
                    updateBank({ shareCapital: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className={`w-full px-3 py-2 rounded-lg border text-sm font-num text-[var(--ink)] ${
                    bank.shareCapital <= 0
                      ? 'border-[var(--a)] bg-[var(--in)]'
                      : 'border-[var(--ln)] bg-[var(--sf2)]'
                  }`}
                />
              </label>

              <label className="block text-xs">
                <span className="block mb-1 font-medium text-[var(--ink)]">Titre du dossier</span>
                <input
                  type="text"
                  value={bank.docTitle}
                  onChange={(e) => updateBank({ docTitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] text-sm text-[var(--ink)]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="block text-xs">
                  <span className="block mb-1 font-medium text-[var(--ink)]">Date</span>
                  <input
                    type="date"
                    value={bank.docDate}
                    onChange={(e) => updateBank({ docDate: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] text-xs font-num text-[var(--ink)]"
                  />
                </label>
                <label className="block text-xs">
                  <span className="block mb-1 font-medium text-[var(--ink)]">Version</span>
                  <input
                    type="text"
                    value={bank.docVersion}
                    onChange={(e) => updateBank({ docVersion: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] text-xs font-num text-[var(--ink)]"
                  />
                </label>
              </div>

              <label className="block text-xs sm:col-span-2">
                <span className="block mb-1 font-medium text-[var(--ink)]">
                  Objet de la demande de crédit
                </span>
                <input
                  type="text"
                  value={bank.docObject}
                  onChange={(e) => updateBank({ docObject: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] text-sm text-[var(--ink)]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="block text-xs">
                  <span className="block mb-1 font-medium text-[var(--ink)]">
                    Montant forcé (vide = Prêt)
                  </span>
                  <input
                    type="number"
                    min={0}
                    placeholder={`${fq(fp.loanAmount)}`}
                    value={bank.requestedAmountOverride ?? ''}
                    onChange={(e) =>
                      updateBank({
                        requestedAmountOverride:
                          e.target.value === '' ? null : Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] text-xs font-num text-[var(--ink)]"
                  />
                </label>
                <label className="block text-xs">
                  <span className="block mb-1 font-medium text-[var(--ink)]">Lieu de signature</span>
                  <input
                    type="text"
                    value={bank.signCity}
                    onChange={(e) => updateBank({ signCity: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] text-xs text-[var(--ink)]"
                  />
                </label>
              </div>
            </div>
          </SectionCard>

          {/* 2. Chapitre Plan de financement (Emplois / Ressources + Contrôle Emplois = Ressources) */}
          <SectionCard
            title="Plan de financement — Emplois & Ressources (Contrôle automatique d’équilibre)"
            icon={<Scale className="w-4 h-4" />}
            rightSlot={
              <StatusPill tone={fp.isBalanced ? 'ok' : 'warn'}>
                {fp.isBalanced
                  ? 'Équilibré : Emplois = Ressources ✓'
                  : `Avertissement : Emplois ≠ Ressources (${fp.diff > 0 ? '+' : ''}${f0(
                      fp.diff,
                      cur,
                      rate
                    )})`}
              </StatusPill>
            }
          >
            {/* Avertissement automatique si Emplois ≠ Ressources */}
            {!fp.isBalanced ? (
              <div
                role="alert"
                className="mb-3.5 rounded-xl border-2 border-[var(--a)] bg-[color-mix(in_srgb,var(--a)_12%,transparent)] px-3.5 py-3 text-xs text-[var(--ink)] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-bold text-[var(--a)] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      Avertissement : le Plan de financement n’est pas équilibré (Emplois ≠
                      Ressources)
                    </span>
                  </div>
                  <div>
                    {fp.diff > 0
                      ? `Insuffisance de financement de ${f0(
                          fp.diff,
                          cur,
                          rate
                        )} : augmentez l’apport des associés, le prêt ou les autres ressources.`
                      : `Excédent de ressources de ${f0(
                          Math.abs(fp.diff),
                          cur,
                          rate
                        )} : réduisez l’apport forcé ou les autres ressources pour égaler les emplois.`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={rebalanceFinancingPlan}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--a)] text-white font-semibold cursor-pointer hover:opacity-95 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Rééquilibrer Emplois = Ressources
                </button>
              </div>
            ) : (
              <div className="mb-3.5 rounded-xl border border-[color-mix(in_srgb,var(--g)_35%,transparent)] bg-[color-mix(in_srgb,var(--g)_8%,transparent)] px-3.5 py-2.5 text-xs text-[var(--ink)] flex flex-wrap items-center justify-between gap-2">
                <span>
                  <b className="text-[var(--g)]">Contrôle automatique validé :</b> Total Emplois (
                  <span className="font-num">{f0(fp.emplois.total, cur, rate)}</span>) = Total
                  Ressources (<span className="font-num">{f0(fp.ressources.total, cur, rate)}</span>
                  ).
                </span>
                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById('dossier-bilan-section')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="text-[var(--p)] underline font-semibold cursor-pointer"
                >
                  Voir les bilans M0–A3
                </button>
              </div>
            )}

            {/* Synthèse automatique des totaux Emplois vs Ressources */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-3">
              <div className="min-w-0 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] px-3 py-2 text-xs">
                <div className="text-[11px] text-[var(--mut)]">Total Emplois (Besoins)</div>
                <div className="font-num font-bold text-sm text-[var(--ink)]">
                  {f0(fp.emplois.total, cur, rate)}
                </div>
              </div>
              <div className="min-w-0 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] px-3 py-2 text-xs">
                <div className="text-[11px] text-[var(--mut)]">Total Ressources (Financements)</div>
                <div className="font-num font-bold text-sm text-[var(--ink)]">
                  {f0(fp.ressources.total, cur, rate)}
                </div>
              </div>
              <div
                className={`min-w-0 rounded-xl border px-3 py-2 text-xs ${
                  fp.isBalanced
                    ? 'border-[color-mix(in_srgb,var(--g)_35%,transparent)] bg-[color-mix(in_srgb,var(--g)_8%,transparent)]'
                    : 'border-[var(--a)] bg-[color-mix(in_srgb,var(--a)_10%,transparent)]'
                }`}
              >
                <div className="text-[11px] text-[var(--mut)]">
                  Vérification Emplois − Ressources
                </div>
                <div
                  className={`font-num font-bold text-sm ${
                    fp.isBalanced ? 'text-[var(--g)]' : 'text-[var(--a)]'
                  }`}
                >
                  {fp.isBalanced
                    ? '0 (Équilibré ✓)'
                    : `${fp.diff > 0 ? '+' : ''}${f0(fp.diff, cur, rate)} (Déséquilibre ⚠)`}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 mb-3 p-3 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] text-xs">
              <label className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
                <span className="text-[var(--mut)]">Autres ressources (Ar) :</span>
                <input
                  type="number"
                  min={0}
                  step={500000}
                  value={bank.otherResources}
                  onChange={(e) =>
                    updateBank({ otherResources: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="fin-input"
                />
              </label>
              <label className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
                <span className="text-[var(--mut)]">Forcer apport associés (vide = auto) :</span>
                <input
                  type="number"
                  min={0}
                  step={500000}
                  placeholder={fq(
                    Math.max(0, fp.emplois.total - fp.ressources.pret - fp.ressources.autres)
                  )}
                  value={bank.manualEquity ?? ''}
                  onChange={(e) =>
                    updateBank({
                      manualEquity:
                        e.target.value === '' ? null : Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="fin-input"
                />
              </label>
              {bank.manualEquity !== null && (
                <button
                  type="button"
                  onClick={() => updateBank({ manualEquity: null })}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--ln)] bg-[var(--sf)] font-semibold hover:bg-[var(--hd)] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Rééquilibrer auto
                </button>
              )}
              <span className="text-[var(--mut)] w-full xl:w-auto xl:ml-auto break-words">
                Données prêt liées à{' '}
                <button
                  type="button"
                  onClick={() => onJumpToTarget?.(10, ['@@Paramètres du prêt'], 3)}
                  className="text-[var(--p)] underline cursor-pointer font-semibold"
                >
                  l’onglet Prêt
                </button>{' '}
                : {fMu(fp.loanAmount, cur, rate)} · {fp.loanMonths} mois · {pc(fp.loanRate)} ·
                différé {fp.loanGraceMonths} mois · mensualité {f0(fp.monthlyPayment, cur, rate)}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="overflow-x-auto">
                <table className="fin-table">
                  <thead>
                    <tr>
                      <th>Emplois (Besoins)</th>
                      <th>Montant</th>
                      <th>%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ['Matériel d’exploitation', fp.emplois.materiel],
                      ['Enregistrement & frais de constitution', fp.emplois.enregistrement],
                      ['Camion (si inclus au modèle)', fp.emplois.camion],
                      ['Fonds de roulement (1re rotation)', fp.emplois.fondsRoulement],
                      ['Réserve de trésorerie', fp.emplois.reserveTresorerie],
                    ].map(([lbl, val]) => (
                      <tr key={String(lbl)}>
                        <td>{lbl}</td>
                        <td>
                          <NumVal v={Number(val)} cur={cur} rate={rate} />
                        </td>
                        <td>{fp.emplois.total > 0 ? pc(Number(val) / fp.emplois.total) : '—'}</td>
                      </tr>
                    ))}
                    <tr className="row-total">
                      <td>TOTAL EMPLOIS</td>
                      <td>
                        <NumVal v={fp.emplois.total} cur={cur} rate={rate} />
                      </td>
                      <td>100,0 %</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="overflow-x-auto">
                <table className="fin-table">
                  <thead>
                    <tr>
                      <th>Ressources (Financements)</th>
                      <th>Montant</th>
                      <th>%</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Apport des associés</td>
                      <td>
                        <NumVal v={fp.ressources.apport} cur={cur} rate={rate} />
                      </td>
                      <td>
                        {fp.ressources.total > 0
                          ? pc(fp.ressources.apport / fp.ressources.total)
                          : '—'}
                      </td>
                    </tr>
                    <tr>
                      <td>Prêt bancaire demandé (onglet Prêt)</td>
                      <td>
                        <NumVal v={fp.ressources.pret} cur={cur} rate={rate} />
                      </td>
                      <td>
                        {fp.ressources.total > 0
                          ? pc(fp.ressources.pret / fp.ressources.total)
                          : '—'}
                      </td>
                    </tr>
                    <tr>
                      <td>Autres ressources</td>
                      <td>
                        <NumVal v={fp.ressources.autres} cur={cur} rate={rate} />
                      </td>
                      <td>
                        {fp.ressources.total > 0
                          ? pc(fp.ressources.autres / fp.ressources.total)
                          : '—'}
                      </td>
                    </tr>
                    <tr className="row-total">
                      <td>TOTAL RESSOURCES</td>
                      <td>
                        <NumVal v={fp.ressources.total} cur={cur} rate={rate} />
                      </td>
                      <td>100,0 %</td>
                    </tr>
                    <tr className={fp.isBalanced ? 'row-hl' : undefined}>
                      <td>Contrôle Emplois − Ressources</td>
                      <td className={!fp.isBalanced ? 'text-[var(--a)] font-bold' : undefined}>
                        <NumVal v={fp.diff} cur={cur} rate={rate} />
                      </td>
                      <td className={!fp.isBalanced ? 'text-[var(--a)] font-bold' : undefined}>
                        {fp.isBalanced ? 'ÉQUILIBRÉ ✓' : 'AVERTISSEMENT ⚠'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </SectionCard>

          {/* 3. Bilan d'ouverture (M0) et Bilan prévisionnel à 3 ans (Actif = Passif) */}
          {renderBalanceSheetSection('dossier-bilan-section')}

          {/* 4. Section dédiée aux garanties proposées (Nantissement, Caution, Hypothèque) */}
          <SectionCard
            title="Garanties proposées à la banque (Nantissement, Caution, Hypothèque)"
            icon={<ShieldCheck className="w-4 h-4" />}
            rightSlot={
              <span className="text-xs font-num font-semibold text-[var(--p)]">
                Total sûretés : {fMu(totalGuaranteesValue, cur, rate)} (
                {fp.loanAmount > 0 ? pc(totalGuaranteesValue / fp.loanAmount) : '—'} du prêt)
              </span>
            }
          >
            <p className="text-xs text-[var(--mut)] mt-0 mb-3">
              Renseignez la portée juridique, les biens affectés et la valeur estimée de chaque garantie. Ces éléments sont automatiquement repris dans le bloc de synthèse financière ci-dessus et dans le Résumé exécutif exporté.
            </p>
            <div className="space-y-3">
              {bank.guarantees.map((g, idx) => (
                <div
                  key={g.key}
                  className="rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start"
                >
                  <div className="lg:col-span-3">
                    <div className="font-semibold text-xs text-[var(--ink)]">{g.label}</div>
                    <div className="text-[11px] text-[var(--mut)] mt-0.5">
                      {g.key === 'mat' || g.key === 'cam'
                        ? 'Nantissement mobilier'
                        : g.key === 'caution'
                        ? 'Caution solidaire'
                        : g.key === 'hypotheque'
                        ? 'Sûreté immobilière'
                        : 'Sûreté complémentaire'}
                    </div>
                  </div>
                  <div className="lg:col-span-6">
                    <label className="block text-[11px] font-medium text-[var(--mut)] mb-1">
                      Description, portée et modalités (champ textuel éditable)
                    </label>
                    <textarea
                      rows={2}
                      value={g.description}
                      placeholder={`Préciser les modalités pour : ${g.label}...`}
                      onChange={(e) => updateGuarantee(idx, { description: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ln)] bg-[var(--sf)] text-xs leading-relaxed text-[var(--ink)]"
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <label className="block text-[11px] font-medium text-[var(--mut)] mb-1">
                      Valeur estimée (Ar)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500000}
                      value={g.estimatedValue}
                      onChange={(e) =>
                        updateGuarantee(idx, {
                          estimatedValue: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="fin-input max-w-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      {/* SUB-TAB 2: APERÇU COMPLET */}
      {subTab === 'apercu' && (
        <div className="space-y-4">
          {dossier.missingMandatoryFields.length > 0 && (
            <div className="rounded-xl border border-amber-500/60 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
              <span>
                <b className="text-amber-800 dark:text-amber-300">
                  {dossier.missingMandatoryFields.length} champ(s) obligatoire(s) vide(s)
                </b>{' '}
                surlignés dans l’aperçu ci-dessous (
                {dossier.missingMandatoryFields
                  .slice(0, 4)
                  .map((f) => f.label)
                  .join(', ')}
                {dossier.missingMandatoryFields.length > 4 ? '…' : ''}).
              </span>
              <button
                type="button"
                onClick={() => setSubTab('synthese')}
                className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-semibold cursor-pointer"
              >
                Compléter les informations légales
              </button>
            </div>
          )}

          {sections.map((sec, idx) => (
            <SectionCard
              key={idx}
              title={sec.t}
              icon={<FileCheck2 className="w-4 h-4" />}
              rightSlot={
                sec.chapter ? (
                  <span className="text-[11px] font-num text-[var(--mut)] px-2 py-0.5 rounded border border-[var(--ln)] bg-[var(--sf2)]">
                    {sec.chapter}
                  </span>
                ) : undefined
              }
            >
              {sec.isCover && sec.coverMeta && (
                <div className="mb-4 rounded-xl border-2 border-[var(--p)] bg-[var(--sf2)] p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--p)]">
                      {renderMarkedText(sec.coverMeta.companyName)} ·{' '}
                      {renderMarkedText(sec.coverMeta.legalForm)}
                    </span>
                    <span className="text-xs font-num text-[var(--mut)]">
                      {sec.coverMeta.date} · {sec.coverMeta.version}
                    </span>
                  </div>
                  <h2 className="m-0 font-display text-xl font-bold text-[var(--ink)]">
                    {renderMarkedText(sec.coverMeta.title)}
                  </h2>
                  <p className="m-0 text-sm text-[var(--ink)]">
                    <b>Objet :</b> {renderMarkedText(sec.coverMeta.objectText)}
                  </p>
                  <p className="m-0 text-sm font-num font-bold text-[var(--p)]">
                    Montant demandé : {sec.coverMeta.requestedAmountText}
                  </p>
                  <p className="m-0 text-xs text-[var(--mut)]">
                    {renderMarkedText(sec.coverMeta.identifiers)}
                  </p>
                  <p className="m-0 text-xs text-[var(--mut)]">
                    {renderMarkedText(sec.coverMeta.contact)}
                  </p>
                </div>
              )}

              {sec.paragraphs && sec.paragraphs.length > 0 && (
                <div className="space-y-2 mb-3.5 text-sm leading-relaxed text-[var(--ink)]">
                  {sec.paragraphs.map((para, pIdx) => (
                    <p key={pIdx} className="m-0">
                      {renderMarkedText(para)}
                    </p>
                  ))}
                </div>
              )}

              {sec.tb.map((tbl, tIdx) => (
                <div key={tIdx} className="overflow-x-auto mb-3 last:mb-0">
                  <table className="fin-table">
                    <thead>
                      <tr>
                        {tbl.h.map((hCell, hIdx) => (
                          <th key={hIdx}>{hCell}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tbl.rows.map((row, rIdx) => {
                        const first = String(row[0] || '');
                        const isTotal =
                          /^(TOTAL|Total|Total actif|Total passif|RÉSULTAT NET|Résultat net|ÉCART|Écart|Capacité d’autofinancement)/i.test(
                            first
                          );
                        return (
                          <tr key={rIdx} className={isTotal ? 'row-total' : undefined}>
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                style={cIdx === 0 ? undefined : { textAlign: 'right' }}
                              >
                                {renderMarkedText(String(cell))}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}

              {sec.nt.length > 0 && (
                <div className="mt-3 space-y-1">
                  {sec.nt.map((n, nIdx) => (
                    <p key={nIdx} className="m-0 text-xs text-[var(--mut)]">
                      {renderMarkedText(n)}
                    </p>
                  ))}
                </div>
              )}

              {sec.isSignature && sec.signatureMeta && (
                <div className="mt-4 pt-4 border-t border-[var(--ln)] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3.5 min-h-[96px]">
                    <div className="font-semibold text-[var(--ink)] mb-1">
                      Fait à {sec.signatureMeta.city}, le {sec.signatureMeta.date}
                    </div>
                    <div className="text-[var(--mut)]">
                      Pour {renderMarkedText(sec.signatureMeta.companyName)} — Le Gérant :{' '}
                      {renderMarkedText(sec.signatureMeta.managerName)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-dashed border-[var(--ln-strong)] bg-[var(--sf2)] p-3.5 min-h-[96px] flex flex-col justify-between">
                    <span className="font-semibold text-[var(--ink)]">
                      Signature &amp; Cachet de la société
                    </span>
                    <span className="text-[11px] text-[var(--mut)]">
                      Bon pour accord et dépôt de demande de financement
                    </span>
                  </div>
                </div>
              )}
            </SectionCard>
          ))}
        </div>
      )}

      {/* SUB-TAB 3: PRÉSENTATIONS & ÉTATS FINANCIERS 3 ANS */}
      {subTab === 'etats' && (
        <div className="space-y-4">
          <SectionCard
            title="Présentations qualitatives (société, promoteurs, activité et marché)"
            icon={<FileText className="w-4 h-4" />}
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {(
                [
                  {
                    key: 'companyPresentation',
                    label: 'Présentation de la société',
                    hint: 'Historique, gouvernance, répartition du capital, ancrage territorial.',
                  },
                  {
                    key: 'promotersPresentation',
                    label: 'Présentation des promoteurs & équipe dirigeante',
                    hint: 'Parcours du gérant et des associés, expérience négoce/logistique, rôles opérationnels.',
                  },
                  {
                    key: 'activityDescription',
                    label: 'Description de l’activité et du modèle opérationnel',
                    hint: 'Collecte paddy, décorticage, conditionnement, flotte camion, saisonnalité HS/BS.',
                  },
                  {
                    key: 'marketDescription',
                    label: 'Analyse du marché, débouchés et positionnement',
                    hint: 'Demande locale, portefeuille grossistes/détaillants, avantage prix/qualité.',
                  },
                ] as const
              ).map((txt) => {
                const val = String(bank[txt.key] ?? '');
                const empty = isEmptyStr(val);
                return (
                  <label key={txt.key} className="block text-xs">
                    <span className="flex items-center justify-between mb-1 font-medium text-[var(--ink)]">
                      <span>
                        {txt.label} <span className="text-[var(--r)]">*</span>
                      </span>
                      {empty && (
                        <span className="text-[10.5px] font-semibold text-[var(--a)]">
                          Champ obligatoire vide
                        </span>
                      )}
                    </span>
                    <textarea
                      rows={4}
                      value={val}
                      placeholder={txt.hint}
                      onChange={(e) => updateBank({ [txt.key]: e.target.value })}
                      className={`w-full px-3 py-2 rounded-lg border text-sm leading-relaxed text-[var(--ink)] ${
                        empty
                          ? 'border-[var(--a)] bg-[var(--in)]'
                          : 'border-[var(--ln)] bg-[var(--sf2)]'
                      }`}
                    />
                  </label>
                );
              })}
            </div>
          </SectionCard>

          {/* Compte de résultat prévisionnel sur 3 ans */}
          <SectionCard
            title="Compte de résultat prévisionnel sur 3 ans (lié à Projection)"
            icon={<TrendingUp className="w-4 h-4" />}
          >
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 mb-3 p-3 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] text-xs">
              <label className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
                <span className="text-[var(--mut)]">Amort. matériel (ans) :</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={bank.depMatYears}
                  onChange={(e) =>
                    updateBank({
                      depMatYears: Math.min(20, Math.max(1, Number(e.target.value) || 1)),
                    })
                  }
                  className="fin-input"
                />
              </label>
              <label className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
                <span className="text-[var(--mut)]">Amort. camion (ans) :</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={bank.depCamYears}
                  onChange={(e) =>
                    updateBank({
                      depCamYears: Math.min(20, Math.max(1, Number(e.target.value) || 1)),
                    })
                  }
                  className="fin-input"
                />
              </label>
              <span className="text-[var(--mut)] w-full xl:w-auto xl:ml-auto break-words">
                Hypothèses Projection : montée A1 {pc(p.ramp1)} · g2 {pc(X.effG2)} · g3{' '}
                {pc(X.effG3)} ({p.bridgeLinked ? 'Pont 5 facteurs actif' : 'Saisie manuelle'})
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="fin-table">
                <thead>
                  <tr>
                    <th>Poste</th>
                    <th>Année 1</th>
                    <th>Année 2</th>
                    <th>Année 3</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Chiffre d’affaires</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>{fMu(y.ca, cur, rate)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Achats de paddy</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>-{fMu(y.achatsPaddy, cur, rate)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Autres coûts variables (transport, sacs, frais, décort.)</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>-{fMu(y.coutsVariables - y.achatsPaddy, cur, rate)}</td>
                    ))}
                  </tr>
                  <tr className="row-total">
                    <td>Marge brute (% CA)</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>
                        {fMu(y.margeBrute, cur, rate)} ({pc(y.margeBrutePct)})
                      </td>
                    ))}
                  </tr>
                  {dossier.incomeStatement[0].fixedLines.map((line, lIdx) => (
                    <tr key={lIdx}>
                      <td className="nt">Charge fixe : {line.label}</td>
                      {dossier.incomeStatement.map((y) => (
                        <td key={y.year}>-{fMu(y.fixedLines[lIdx]?.amount || 0, cur, rate)}</td>
                      ))}
                    </tr>
                  ))}
                  <tr className="row-total">
                    <td>Total charges fixes (% CA)</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>
                        -{fMu(y.totalChargesFixes, cur, rate)} ({pc(y.chargesFixesPct)})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td>Valeur ajoutée (VA)</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>{fMu(y.valeurAjoutee, cur, rate)}</td>
                    ))}
                  </tr>
                  <tr className="row-hl">
                    <td>Excédent brut d’exploitation (EBE)</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>{fMu(y.ebe, cur, rate)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Dotations aux amortissements (matériel + camion)</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>-{fMu(y.totalAmort, cur, rate)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Résultat d’exploitation (EBIT)</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>{fMu(y.ebit, cur, rate)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Charges financières (intérêts du prêt)</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>-{fMu(y.chargesFinancieres, cur, rate)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Résultat avant impôt (EBT)</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>{fMu(y.resultatAvantImpot, cur, rate)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Impôt sur les sociétés ({pc(p.ir)})</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>-{fMu(y.impot, cur, rate)}</td>
                    ))}
                  </tr>
                  <tr className="row-total">
                    <td>RÉSULTAT NET (% CA)</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>
                        {fMu(y.resultatNet, cur, rate)} ({pc(y.margeNettePct)})
                      </td>
                    ))}
                  </tr>
                  <tr className="row-hl">
                    <td>Capacité d’autofinancement (CAF)</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>{fMu(y.caf, cur, rate)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Point mort opérationnel (CA seuil)</td>
                    {dossier.incomeStatement.map((y) => (
                      <td key={y.year}>{fMu(y.pointMortOperationnelCa, cur, rate)}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </SectionCard>

          {/* Plan de trésorerie 36 mois & Couverture de la dette */}
          <SectionCard
            title="Plan de trésorerie sur 36 mois, Amortissement & Couverture de la dette (DSCR)"
            icon={<Landmark className="w-4 h-4" />}
          >
            <div className="flex flex-wrap items-center gap-3 mb-3 p-3 rounded-xl border border-[var(--ln)] bg-[var(--sf2)] text-xs">
              <label className="flex items-center gap-2">
                <span className="text-[var(--mut)]">Seuil DSCR bancaire exigé :</span>
                <input
                  type="number"
                  min={1}
                  max={3}
                  step={0.05}
                  value={bank.dscrThreshold}
                  onChange={(e) =>
                    updateBank({
                      dscrThreshold: Math.min(3, Math.max(1, Number(e.target.value) || 1.2)),
                    })
                  }
                  className="fin-input"
                />
              </label>
              <span className="text-[var(--ink)] font-medium">
                {dossier.cashflow36.conclusion}
              </span>
            </div>

            <div className="overflow-x-auto mb-4">
              <table className="fin-table">
                <thead>
                  <tr>
                    <th>Couverture de la dette (DSCR)</th>
                    <th>Flux dispo (CAF avant intérêts − ΔBFR)</th>
                    <th>Service annuel de la dette</th>
                    <th>Ratio DSCR</th>
                    <th>Statut (seuil {bank.dscrThreshold.toFixed(2)}x)</th>
                  </tr>
                </thead>
                <tbody>
                  {dossier.cashflow36.coverage.map((c) => (
                    <tr key={c.year}>
                      <td>Année {c.year}</td>
                      <td>{fMu(c.fluxDisponible, cur, rate)}</td>
                      <td>{fMu(c.serviceDette, cur, rate)}</td>
                      <td className="font-bold">
                        {c.dscr === null ? '—' : `${c.dscr.toFixed(2)}x`}
                      </td>
                      <td>
                        <StatusPill tone={c.status === 'na' ? 'ok' : c.status}>
                          {c.label}
                        </StatusPill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-[var(--ink)]">
                Détail mensuel Trésorerie &amp; Amortissement du prêt (M1–M36) · Point bas :{' '}
                <span
                  className={
                    dossier.cashflow36.minCash < 0 ? 'text-[var(--r)]' : 'text-[var(--g)]'
                  }
                >
                  {fMu(dossier.cashflow36.minCash, cur, rate)} (M{dossier.cashflow36.minCashMonth})
                </span>
              </span>
              <div className="flex flex-wrap items-center gap-1 text-xs">
                {([1, 2, 3, 0] as const).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setCfYearFilter(yr)}
                    className={`px-2.5 py-1 rounded-md border font-semibold cursor-pointer ${
                      cfYearFilter === yr
                        ? 'bg-[var(--p)] text-[var(--on)] border-[var(--p)]'
                        : 'bg-[var(--sf2)] text-[var(--mut)] border-[var(--ln)]'
                    }`}
                  >
                    {yr === 0 ? 'Tous (36M)' : `Année ${yr}`}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto max-h-[380px]">
              <table className="fin-table">
                <thead>
                  <tr>
                    <th>Mois</th>
                    <th>Période</th>
                    <th>Encaissements</th>
                    <th>Décaissements expl.</th>
                    <th>Intérêts</th>
                    <th>Capital remb.</th>
                    <th>Service dette</th>
                    <th>Solde mensuel</th>
                    <th>Cumul trésorerie</th>
                    <th>Capital restant dû</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCfRows.map((r) => (
                    <tr
                      key={r.month}
                      className={
                        r.month === dossier.cashflow36.minCashMonth ? 'row-hl' : undefined
                      }
                    >
                      <td>M{r.month}</td>
                      <td>{r.period}</td>
                      <td>{f0(r.encaissements, cur, rate)}</td>
                      <td>{f0(r.decaissementsExpl, cur, rate)}</td>
                      <td>{f0(r.interets, cur, rate)}</td>
                      <td>{f0(r.capitalRembourse, cur, rate)}</td>
                      <td>{f0(r.serviceDette, cur, rate)}</td>
                      <td className={r.soldeMensuel < 0 ? 'text-[var(--r)]' : undefined}>
                        {f0(r.soldeMensuel, cur, rate)}
                      </td>
                      <td
                        className={`font-bold ${
                          r.cumulTresorerie < 0 ? 'text-[var(--r)]' : undefined
                        }`}
                      >
                        {f0(r.cumulTresorerie, cur, rate)}
                      </td>
                      <td>{f0(r.capitalRestantDu, cur, rate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          {/* Bilan d'ouverture et Bilan prévisionnel 3 ans */}
          {renderBalanceSheetSection()}
        </div>
      )}

      {/* SUB-TAB 4: RISQUES & PIÈCES */}
      {subTab === 'risques' && (
        <div className="space-y-4">
          <SectionCard
            title="Matrice des 7 risques & mesures d’atténuation"
            icon={<ShieldAlert className="w-4 h-4" />}
          >
            <div className="overflow-x-auto">
              <table className="fin-table">
                <thead>
                  <tr>
                    <th>Risque</th>
                    <th>Gravité</th>
                    <th>Mesure d’atténuation prévue</th>
                  </tr>
                </thead>
                <tbody>
                  {bank.risks.map((r, idx) => (
                    <tr key={r.key}>
                      <td className="font-semibold">{r.label}</td>
                      <td>
                        <select
                          value={r.severity}
                          onChange={(e) =>
                            updateRisk(idx, {
                              severity: e.target.value as BankRiskEntry['severity'],
                            })
                          }
                          className="px-2 py-1 rounded-md border border-[var(--ln)] bg-[var(--sf2)] text-xs text-[var(--ink)]"
                        >
                          {RISK_SEVERITY_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td style={{ textAlign: 'left', minWidth: '300px' }}>
                        <textarea
                          rows={2}
                          value={r.mitigation}
                          placeholder={`Renseigner l’atténuation pour ${r.label}`}
                          onChange={(e) => updateRisk(idx, { mitigation: e.target.value })}
                          className={`w-full px-2.5 py-1.5 rounded-lg border text-xs leading-relaxed text-[var(--ink)] ${
                            isEmptyStr(r.mitigation)
                              ? 'border-[var(--a)] bg-[var(--in)]'
                              : 'border-[var(--ln)] bg-[var(--sf2)]'
                          }`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard
            title={`Annexe : Pièces justificatives à joindre (${docsCheckedCount}/${bank.docs.length})`}
            icon={<ClipboardCheck className="w-4 h-4" />}
            rightSlot={
              <StatusPill tone={dossier.missingDocs.length === 0 ? 'ok' : 'warn'}>
                {dossier.missingDocs.length === 0
                  ? 'Dossier complet (11/11)'
                  : `${dossier.missingDocs.length} pièce(s) manquante(s)`}
              </StatusPill>
            }
          >
            {dossier.missingDocs.length > 0 && (
              <div className="mb-3 rounded-xl border border-[var(--a)] bg-[color-mix(in_srgb,var(--a)_10%,transparent)] px-3.5 py-2.5 text-xs">
                <b className="text-[var(--a)]">Alerte pièces manquantes :</b>{' '}
                {dossier.missingDocs.map((d) => d.label).join(' · ')}. Ces éléments remontent aussi dans Santé du modèle et Contrôles.
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="fin-table">
                <thead>
                  <tr>
                    <th>Fournie</th>
                    <th>Pièce justificative</th>
                    <th>Statut</th>
                    <th>Commentaire / Date de dépôt</th>
                  </tr>
                </thead>
                <tbody>
                  {bank.docs.map((doc, idx) => (
                    <tr key={doc.id}>
                      <td style={{ textAlign: 'center', width: '70px' }}>
                        <input
                          type="checkbox"
                          checked={doc.checked}
                          aria-label={doc.label}
                          onChange={(e) =>
                            updateDoc(idx, {
                              checked: e.target.checked,
                              status:
                                e.target.checked && doc.status === 'À fournir'
                                  ? 'Prêt'
                                  : doc.status,
                            })
                          }
                          className="w-4 h-4 accent-[var(--p)] cursor-pointer"
                        />
                      </td>
                      <td className={doc.checked ? 'font-medium' : 'font-semibold text-[var(--a)]'}>
                        {doc.label}
                      </td>
                      <td>
                        <select
                          value={doc.status}
                          onChange={(e) =>
                            updateDoc(idx, {
                              status: e.target.value as SupportingDocStatus,
                              checked:
                                e.target.value === 'Prêt' || e.target.value === 'Déposé'
                                  ? true
                                  : doc.checked,
                            })
                          }
                          className="px-2 py-1 rounded-md border border-[var(--ln)] bg-[var(--sf2)] text-xs text-[var(--ink)]"
                        >
                          {DOC_STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td style={{ textAlign: 'left', minWidth: '220px' }}>
                        <input
                          type="text"
                          value={doc.comment}
                          placeholder="Date de dépôt, référence notaire/banque..."
                          onChange={(e) => updateDoc(idx, { comment: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] text-xs text-[var(--ink)]"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      )}

      {/* SUB-TAB 5: CONTRÔLES & EXPORT */}
      {subTab === 'controles' && (
        <div className="space-y-4">
          <SectionCard
            title="Synthèse TRI affiché vs TRI prudent & Contrôles de cohérence"
            icon={<CheckCircle2 className="w-4 h-4" />}
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <div className="rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3.5">
                <div className="text-xs text-[var(--mut)]">TRI affiché (paramètres actuels)</div>
                <div className="font-num font-bold text-xl text-[var(--ink)] mt-0.5">
                  {dossier.triDisplayed === null ? '—' : pc(dossier.triDisplayed)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3.5">
                <div className="text-xs text-[var(--mut)]">
                  TRI prudent (70 % A1, max 20 %/25 %, part {pc(p.inv)})
                </div>
                <div className="font-num font-bold text-xl text-[var(--p)] mt-0.5">
                  {dossier.triPrudent === null ? '—' : pc(dossier.triPrudent)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--ln)] bg-[var(--sf2)] p-3.5">
                <div className="text-xs text-[var(--mut)]">Écart TRI affiché − TRI prudent</div>
                <div className="font-num font-bold text-xl text-[var(--ink)] mt-0.5">
                  {dossier.triGapPts === null ? '—' : `${d1(dossier.triGapPts)} pts`}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="fin-table">
                <thead>
                  <tr>
                    <th>Catégorie</th>
                    <th>Contrôle</th>
                    <th>Statut</th>
                    <th>Diagnostic &amp; Action corrective</th>
                  </tr>
                </thead>
                <tbody>
                  {dossier.checks.map((c) => (
                    <tr key={c.id}>
                      <td>{c.category}</td>
                      <td className="font-semibold">{c.label}</td>
                      <td>
                        <StatusPill
                          tone={
                            c.severity === 'ok'
                              ? 'ok'
                              : c.severity === 'warning'
                              ? 'warn'
                              : 'bad'
                          }
                        >
                          {c.severity === 'ok'
                            ? 'Valide'
                            : c.severity === 'blocking'
                            ? 'Bloquant'
                            : c.severity === 'critical'
                            ? 'Critique'
                            : 'Attention'}
                        </StatusPill>
                      </td>
                      <td className="nt">
                        <div className="text-[var(--ink)]">{c.detail}</div>
                        {c.severity !== 'ok' && (
                          <div className="text-[11.5px] text-[var(--mut)] mt-0.5">
                            Action : {c.fix}{' '}
                            {c.id === 'bk_identity' && (
                              <button
                                type="button"
                                onClick={() => setSubTab('synthese')}
                                className="text-[var(--p)] underline font-semibold cursor-pointer"
                              >
                                Compléter Identité
                              </button>
                            )}
                            {c.id === 'bk_docs' && (
                              <button
                                type="button"
                                onClick={() => setSubTab('risques')}
                                className="text-[var(--p)] underline font-semibold cursor-pointer"
                              >
                                Ouvrir Pièces
                              </button>
                            )}
                            {c.id === 'bk_model_health' && onJumpToTarget && (
                              <button
                                type="button"
                                onClick={() => onJumpToTarget(0, ['@@Santé du modèle'], 2)}
                                className="text-[var(--p)] underline font-semibold cursor-pointer"
                              >
                                Voir Dashboard
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard
            title="Prêt pour l’export PDF / Word / Impression"
            icon={<Printer className="w-4 h-4" />}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs space-y-1 text-[var(--mut)]">
                <p className="m-0 text-[var(--ink)] font-semibold">
                  Profil « Dossier banque » prêt à l’emploi : Calibri · En-tête société/chapitre ·
                  Pied « Page X sur Y · date · {bank.docVersion} » · Saut par chapitre · Zone
                  signature.
                </p>
                <p className="m-0">
                  {dossier.hasBlockingError
                    ? 'Export bloqué tant qu’un déséquilibre Plan de financement ou Bilan subsiste.'
                    : dossier.isDraft
                    ? 'Le dossier comporte des points critiques ouverts : le filigrane « BROUILLON — hypothèses non validées » sera automatiquement ajouté et une confirmation explicite vous sera demandée.'
                    : 'Tous les contrôles critiques sont validés. Export final prêt pour le comité bancaire.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={dossier.hasBlockingError}
                  onClick={() => onOpenBankExport?.()}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    dossier.hasBlockingError
                      ? 'bg-[var(--hd)] text-[var(--mut)] border border-[var(--ln)] cursor-not-allowed opacity-70'
                      : 'bg-[var(--p)] text-[var(--on)] hover:opacity-95'
                  }`}
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Configurer &amp; Exporter le dossier banque
                </button>
              </div>
            </div>
          </SectionCard>
        </div>
      )}
    </div>
  );
};
