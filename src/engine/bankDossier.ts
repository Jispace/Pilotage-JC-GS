import type {
  BalanceSheetReport,
  BalanceSheetSnapshot,
  BankCheckItem,
  BankDossierAnalysis,
  BankDossierState,
  BankGuaranteeEntry,
  BankRiskEntry,
  Cashflow36MonthRow,
  Cashflow36Report,
  CurrencyCode,
  DebtCoverageYear,
  ExportSection,
  FinanceState,
  FinancingPlanReport,
  FullAnalysis,
  IncomeStatementYear,
  RateMap,
  SupportingDocEntry,
} from '../types/finance';
import { d1, f0, fMu, fq, pc } from './currency';
import type { MonteCarloResult } from './finance';
import {
  M,
  checks as auditChecks,
  computeIrrDecomposition,
  computeLoan,
  computeModelHealth,
  mcRun,
} from './finance';

export const DEFAULT_BANK_RISKS: BankRiskEntry[] = [
  {
    key: 'rendement',
    label: 'Rendement (paddy → riz)',
    severity: 'Élevé',
    mitigation:
      'Tests de décorticage systématiques par lot à la réception, sélection de variétés homogènes et réglage hebdomadaire des décortiqueuses.',
  },
  {
    key: 'paddy',
    label: 'Prix du paddy',
    severity: 'Élevé',
    mitigation:
      'Achats groupés en pic de récolte (haute saison), contrats d’approvisionnement anticipés avec coopératives locales et couverture par tampon de trésorerie.',
  },
  {
    key: 'prix',
    label: 'Prix de vente du riz',
    severity: 'Moyen',
    mitigation:
      'Diversification des canaux (grossistes urbains, demi-gros, contrats récurrents) et arbitrage de stockage entre haute et basse saison.',
  },
  {
    key: 'rotations',
    label: 'Rotations (cadence mensuelle)',
    severity: 'Élevé',
    mitigation:
      'Suivi hebdomadaire du niveau de rotation, pré-réservation des commandes et logistique dédiée pour éviter les goulots d’étranglement.',
  },
  {
    key: 'change',
    label: 'Change (EUR / USD)',
    severity: 'Modéré',
    mitigation:
      'Approvisionnement local prioritaire dès que disponible, constitution d’un stock tampon de sacs et indexation partielle des devis matériel.',
  },
  {
    key: 'cyclone',
    label: 'Cyclone & aléas climatiques',
    severity: 'Élevé',
    mitigation:
      'Entrepôt hors zone inondable avec palettes surélevées, assurance multirisque stock/véhicule et maintien d’un cash buffer minimal de 2 à 3 mois de charges fixes.',
  },
  {
    key: 'retard',
    label: 'Retard de paiement client',
    severity: 'Moyen',
    mitigation:
      'Ventes majoritairement au comptant ou acompte ≥ 50 % à la livraison, plafond d’encours par client et relance automatisée à J+7.',
  },
];

export const DEFAULT_BANK_GUARANTEES: BankGuaranteeEntry[] = [
  {
    key: 'mat',
    label: 'Nantissement du matériel',
    description: 'Matériel d’exploitation et équipements de pesage / conditionnement (factures proforma jointes).',
    estimatedValue: 7_000_000,
  },
  {
    key: 'cam',
    label: 'Nantissement du camion',
    description: 'Gage sans dépossession sur le véhicule utilitaire acquis dans le cadre du projet.',
    estimatedValue: 120_000_000,
  },
  {
    key: 'caution',
    label: 'Caution personnelle et solidaire des associés',
    description: 'Engagement personnel du gérant et des associés à hauteur du concours bancaire.',
    estimatedValue: 0,
  },
  {
    key: 'hypotheque',
    label: 'Hypothèque',
    description: '',
    estimatedValue: 0,
  },
  {
    key: 'autre',
    label: 'Autre garantie (délégation d’assurance / blocage compte courant)',
    description: 'Délégation d’assurance tous risques sur camion et stocks ; maintien de l’apport en compte courant.',
    estimatedValue: 0,
  },
];

export const DEFAULT_BANK_DOCS: SupportingDocEntry[] = [
  { id: 'statuts', label: 'Statuts enregistrés', checked: false, status: 'À fournir', comment: '' },
  { id: 'rcs', label: 'Extrait RCS', checked: false, status: 'À fournir', comment: '' },
  { id: 'nif', label: 'NIF', checked: false, status: 'À fournir', comment: '' },
  { id: 'stat', label: 'Carte statistique', checked: false, status: 'À fournir', comment: '' },
  { id: 'id_associes', label: 'Pièces d’identité des associés', checked: false, status: 'À fournir', comment: '' },
  { id: 'cv_associes', label: 'CV des associés', checked: false, status: 'À fournir', comment: '' },
  { id: 'bilan_ouv', label: 'Bilan d’ouverture', checked: false, status: 'Prêt', comment: 'Généré automatiquement par le modèle' },
  {
    id: 'devis_camion_mat',
    label: 'Devis ou factures proforma du camion et du matériel',
    checked: false,
    status: 'À fournir',
    comment: '',
  },
  { id: 'preuve_apport', label: 'Preuve d’apport', checked: false, status: 'À fournir', comment: '' },
  { id: 'releves_bancaires', label: 'Relevés bancaires', checked: false, status: 'À fournir', comment: '' },
  {
    id: 'contrats_loi',
    label: 'Contrats ou lettres d’intention clients et fournisseurs',
    checked: false,
    status: 'À fournir',
    comment: '',
  },
];

export function createDefaultBankState(): BankDossierState {
  return {
    companyName: 'JC-GS SARL',
    legalForm: 'SARL',
    shareCapital: 20_000_000,
    nif: '',
    stat: '',
    rcs: '',
    address: '',
    managerName: '',
    phone: '',
    email: '',
    docTitle: 'Dossier de crédit bancaire — Financement collecte, transformation & négoce rizicole',
    docDate: new Date().toISOString().slice(0, 10),
    docVersion: 'v1.0',
    docObject:
      'Financement d’investissement productif (camion de collecte/livraison, matériel) et fonds de roulement de démarrage.',
    requestedAmountOverride: null,
    companyPresentation:
      'JC-GS SARL est une société spécialisée dans la collecte de paddy, le décorticage, le conditionnement et la commercialisation de riz blanc et sous-produits à Madagascar.',
    promotersPresentation: '',
    activityDescription:
      'Activité structurée autour de deux campagnes annuelles (haute saison et basse saison) avec rotations rapides achat de paddy → décorticage → vente directe aux grossistes et détaillants.',
    marketDescription: '',
    otherResources: 0,
    manualEquity: null,
    depMatYears: 5,
    depCamYears: 5,
    dscrThreshold: 1.25,
    risks: DEFAULT_BANK_RISKS.map((r) => ({ ...r })),
    guarantees: DEFAULT_BANK_GUARANTEES.map((g) => ({ ...g })),
    docs: DEFAULT_BANK_DOCS.map((d) => ({ ...d })),
    signCity: 'Antananarivo',
  };
}

export function mergeBankState(raw: unknown): BankDossierState {
  const def = createDefaultBankState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def;
  const o = raw as Partial<BankDossierState>;

  const mergeListByKey = <T extends { key: string }>(defaults: T[], incoming: unknown): T[] => {
    if (!Array.isArray(incoming)) return defaults;
    return defaults.map((d) => {
      const hit = incoming.find(
        (x): x is Partial<T> => Boolean(x) && typeof x === 'object' && (x as T).key === d.key
      );
      return hit ? { ...d, ...hit } : d;
    });
  };

  const mergeDocs = (defaults: SupportingDocEntry[], incoming: unknown): SupportingDocEntry[] => {
    if (!Array.isArray(incoming)) return defaults;
    return defaults.map((d) => {
      const hit = incoming.find(
        (x): x is Partial<SupportingDocEntry> =>
          Boolean(x) && typeof x === 'object' && (x as SupportingDocEntry).id === d.id
      );
      return hit ? { ...d, ...hit } : d;
    });
  };

  return {
    companyName: typeof o.companyName === 'string' ? o.companyName : def.companyName,
    legalForm: typeof o.legalForm === 'string' ? o.legalForm : def.legalForm,
    shareCapital:
      typeof o.shareCapital === 'number' && isFinite(o.shareCapital)
        ? Math.max(0, o.shareCapital)
        : def.shareCapital,
    nif: typeof o.nif === 'string' ? o.nif : def.nif,
    stat: typeof o.stat === 'string' ? o.stat : def.stat,
    rcs: typeof o.rcs === 'string' ? o.rcs : def.rcs,
    address: typeof o.address === 'string' ? o.address : def.address,
    managerName: typeof o.managerName === 'string' ? o.managerName : def.managerName,
    phone: typeof o.phone === 'string' ? o.phone : def.phone,
    email: typeof o.email === 'string' ? o.email : def.email,
    docTitle: typeof o.docTitle === 'string' ? o.docTitle : def.docTitle,
    docDate: typeof o.docDate === 'string' ? o.docDate : def.docDate,
    docVersion: typeof o.docVersion === 'string' ? o.docVersion : def.docVersion,
    docObject: typeof o.docObject === 'string' ? o.docObject : def.docObject,
    requestedAmountOverride:
      typeof o.requestedAmountOverride === 'number' && isFinite(o.requestedAmountOverride)
        ? o.requestedAmountOverride
        : null,
    companyPresentation:
      typeof o.companyPresentation === 'string' ? o.companyPresentation : def.companyPresentation,
    promotersPresentation:
      typeof o.promotersPresentation === 'string' ? o.promotersPresentation : def.promotersPresentation,
    activityDescription:
      typeof o.activityDescription === 'string' ? o.activityDescription : def.activityDescription,
    marketDescription:
      typeof o.marketDescription === 'string' ? o.marketDescription : def.marketDescription,
    otherResources:
      typeof o.otherResources === 'number' && isFinite(o.otherResources)
        ? Math.max(0, o.otherResources)
        : def.otherResources,
    manualEquity:
      typeof o.manualEquity === 'number' && isFinite(o.manualEquity) ? Math.max(0, o.manualEquity) : null,
    depMatYears:
      typeof o.depMatYears === 'number' && isFinite(o.depMatYears) && o.depMatYears >= 1
        ? Math.min(30, Math.round(o.depMatYears))
        : def.depMatYears,
    depCamYears:
      typeof o.depCamYears === 'number' && isFinite(o.depCamYears) && o.depCamYears >= 1
        ? Math.min(30, Math.round(o.depCamYears))
        : def.depCamYears,
    dscrThreshold:
      typeof o.dscrThreshold === 'number' && isFinite(o.dscrThreshold) && o.dscrThreshold > 0
        ? Math.min(5, Math.max(0.5, o.dscrThreshold))
        : def.dscrThreshold,
    risks: mergeListByKey(def.risks, o.risks),
    guarantees: mergeListByKey(def.guarantees, o.guarantees),
    docs: mergeDocs(def.docs, o.docs),
    signCity: typeof o.signCity === 'string' ? o.signCity : def.signCity,
  };
}

/**
 * Calcule uniquement les états comptables et financiers (sans appeler computeModelHealth ni auditChecks)
 * afin d'éviter toute récursion croisée avec finance.ts.
 */
export function computeBankStatements(
  p: FinanceState,
  X: FullAnalysis,
  cur: CurrencyCode = 'AR',
  rate: RateMap = { EUR: 4890, USD: 4260 }
) {
  const bank = p.bank ?? createDefaultBankState();
  const b = X.b;
  const L = computeLoan(p, X);
  const decomp = computeIrrDecomposition(p, X);

  // 1. Plan de financement (Emplois = X.F ; Ressources = Apport + Prêt + Autres)
  const materiel = Math.max(0, p.mat);
  const enregistrement = Math.max(0, p.enr);
  const camion = Math.max(0, X.cam);
  const reserveTresorerie = Math.max(0, p.buf);
  const fondsRoulement = Math.max(0, X.F - materiel - enregistrement - camion - reserveTresorerie);
  const emploisTotal = materiel + enregistrement + camion + fondsRoulement + reserveTresorerie;

  const pret = L.L;
  const autres = Math.max(0, bank.otherResources || 0);
  const apport = bank.manualEquity !== null ? Math.max(0, bank.manualEquity) : L.eq;
  const ressourcesTotal = apport + pret + autres;
  const fpDiff = Math.round(emploisTotal - ressourcesTotal);
  const fpBalanced = Math.abs(fpDiff) < 1;

  const financingPlan: FinancingPlanReport = {
    emplois: {
      materiel,
      enregistrement,
      camion,
      fondsRoulement,
      reserveTresorerie,
      total: emploisTotal,
    },
    ressources: {
      apport,
      pret,
      autres,
      total: ressourcesTotal,
    },
    diff: fpDiff,
    isBalanced: fpBalanced,
    equityPct: emploisTotal > 0 ? apport / emploisTotal : 0,
    loanAmount: L.L,
    loanMonths: L.n,
    loanRate: p.lnR,
    loanGraceMonths: L.g,
    monthlyPayment: L.A,
  };

  // 2. Compte de résultat prévisionnel sur 3 ans (relié à Dashboard + Projection + Amortissements + Prêt)
  const ramp1 = Math.max(0.1, Math.min(1.5, p.ramp1 ?? 1));
  const totalMonths = Math.max(1, p.hsM + p.bsM);
  const paddyCruising =
    p.paddyKg * b.hs.pad * b.hs.rot * b.hs.m + p.paddyKg * b.bs.pad * b.bs.rot * b.bs.m;
  const otherVarCruising = b.V - paddyCruising;

  const depMatY = Math.max(1, Math.round(bank.depMatYears || 5));
  const depCamY = Math.max(1, Math.round(bank.depCamYears || 5));

  const loanInterestByYear = [0, 1, 2].map((yi) =>
    L.rw.slice(yi * 12, yi * 12 + 12).reduce((s, r) => s + r.it, 0)
  );
  const loanPrincipalByYear = [0, 1, 2].map((yi) =>
    L.rw.slice(yi * 12, yi * 12 + 12).reduce((s, r) => s + r.pp, 0)
  );

  // Build exact Y1/Y2/Y3 revenue, paddy, other variable costs, and fixed cost lines
  const baseFixedLines = p.cf.map(([label, monthly]) => ({
    label,
    amount: monthly * totalMonths,
  }));

  const buildYearPl = (year: 1 | 2 | 3): IncomeStatementYear => {
    let ca = 0;
    let achatsPaddy = 0;
    let coutsVariables = 0;
    let fixedScale = 1;

    if (year === 1) {
      ca = X.bridge.y1Actual.ca;
      achatsPaddy = paddyCruising * ramp1;
      coutsVariables = otherVarCruising * ramp1;
      fixedScale = 1;
    } else if (p.bridgeLinked) {
      if (year === 2) {
        ca = X.bridge.y2.ca;
        const vFactor = (1 + p.g2Vol) * (1 + p.g2Opt);
        achatsPaddy = paddyCruising * vFactor;
        coutsVariables = otherVarCruising * vFactor;
        fixedScale = 1 + p.g2Fx;
      } else {
        ca = X.bridge.y3.ca;
        const vFactor =
          (1 + p.g2Vol) * (1 + p.g2Opt) * (1 + p.g3Vol) * (1 + p.g3Opt);
        achatsPaddy = paddyCruising * vFactor;
        coutsVariables = otherVarCruising * vFactor;
        fixedScale = (1 + p.g2Fx) * (1 + p.g3Fx);
      }
    } else {
      const mult = year === 2 ? 1 + p.g2 : (1 + p.g2) * (1 + p.g3);
      ca = X.bridge.y1Actual.ca * mult;
      achatsPaddy = paddyCruising * ramp1 * mult;
      coutsVariables = otherVarCruising * ramp1 * mult;
      fixedScale = mult;
    }

    const margeBrute = ca - achatsPaddy - coutsVariables;
    const margeBrutePct = ca > 0 ? margeBrute / ca : 0;
    const fixedLines = baseFixedLines.map((l) => ({
      label: l.label,
      amount: l.amount * fixedScale,
    }));
    const totalChargesFixes = fixedLines.reduce((s, l) => s + l.amount, 0);
    const chargesFixesPct = ca > 0 ? totalChargesFixes / ca : 0;

    // Charges fixes indices 0..5 = personnel (salaires), indices 6+ = services extérieurs
    const externalFixed = fixedLines.slice(6).reduce((s, l) => s + l.amount, 0);
    const valeurAjoutee = margeBrute - externalFixed;
    const ebe = margeBrute - totalChargesFixes;

    const amortMat = materiel > 0 && year <= depMatY ? materiel / depMatY : 0;
    const amortCam = camion > 0 && year <= depCamY ? camion / depCamY : 0;
    const totalAmort = amortMat + amortCam;

    const ebit = ebe - totalAmort;
    const chargesFinancieres = loanInterestByYear[year - 1] ?? 0;
    const resultatAvantImpot = ebit - chargesFinancieres;
    const impot = Math.max(0, resultatAvantImpot) * p.ir;
    const resultatNet = resultatAvantImpot - impot;
    const margeNettePct = ca > 0 ? resultatNet / ca : 0;
    const caf = resultatNet + totalAmort;

    const pointMortOperationnelCa = margeBrutePct > 0 ? totalChargesFixes / margeBrutePct : Infinity;
    const pointMortCa =
      margeBrutePct > 0
        ? (totalChargesFixes + totalAmort + chargesFinancieres) / margeBrutePct
        : Infinity;

    return {
      year,
      ca,
      achatsPaddy,
      coutsVariables,
      margeBrute,
      margeBrutePct,
      fixedLines,
      totalChargesFixes,
      chargesFixesPct,
      valeurAjoutee,
      ebe,
      amortMat,
      amortCam,
      totalAmort,
      ebit,
      chargesFinancieres,
      resultatAvantImpot,
      impot,
      resultatNet,
      margeNettePct,
      caf,
      pointMortCa,
      pointMortOperationnelCa,
    };
  };

  const incomeStatement: [IncomeStatementYear, IncomeStatementYear, IncomeStatementYear] = [
    buildYearPl(1),
    buildYearPl(2),
    buildYearPl(3),
  ];

  // 3. Plan de trésorerie sur 36 mois + amortissement + DSCR
  const openingCash = fondsRoulement + reserveTresorerie;
  const rows36: Cashflow36MonthRow[] = [];
  let cumulCash = openingCash;
  let prevBfr = 0;

  const y1VarTotal = Math.max(1, incomeStatement[0].achatsPaddy + incomeStatement[0].coutsVariables);
  const bfrY1 = fondsRoulement;
  const bfrY2 = fondsRoulement * ((incomeStatement[1].achatsPaddy + incomeStatement[1].coutsVariables) / y1VarTotal);
  const bfrY3 = fondsRoulement * ((incomeStatement[2].achatsPaddy + incomeStatement[2].coutsVariables) / y1VarTotal);

  const bsFirst = p.start === 'bs';
  const n1 = bsFirst ? p.bsM : p.hsM;
  const s1 = bsFirst ? b.bs : b.hs;
  const s2 = bsFirst ? b.hs : b.bs;
  const y1SeasonSumCa = b.hs.CA + b.bs.CA;
  const y1SeasonSumV = b.hs.V + b.bs.V;

  // Normalize monthly Y1 seasonal flows so their 12-month sum matches incomeStatement[0] exactly even if hsM+bsM !== 12
  const y1TargetCa = incomeStatement[0].ca;
  const y1TargetV = incomeStatement[0].achatsPaddy + incomeStatement[0].coutsVariables;
  const rawY1Ca = Array.from({ length: 12 }, (_, idx) => {
    const q = idx + 1 <= n1 ? s1 : s2;
    return q.ca * q.rot * ramp1;
  });
  const rawY1V = Array.from({ length: 12 }, (_, idx) => {
    const q = idx + 1 <= n1 ? s1 : s2;
    return q.rc * q.rot * ramp1;
  });
  const sumRawCa = rawY1Ca.reduce((a, v) => a + v, 0) || y1SeasonSumCa * ramp1 || 1;
  const sumRawV = rawY1V.reduce((a, v) => a + v, 0) || y1SeasonSumV * ramp1 || 1;

  let minCash = cumulCash;
  let minCashMonth = 0;

  for (let m = 1; m <= 36; m++) {
    const year: 1 | 2 | 3 = m <= 12 ? 1 : m <= 24 ? 2 : 3;
    const pl = incomeStatement[year - 1];
    let period = '';
    let encaissements = 0;
    let explCost = 0;

    if (year === 1) {
      period = m <= n1 ? (bsFirst ? 'BS' : 'HS') : bsFirst ? 'HS' : 'BS';
      encaissements = (rawY1Ca[m - 1] / sumRawCa) * y1TargetCa;
      const vMonth = (rawY1V[m - 1] / sumRawV) * y1TargetV;
      explCost = vMonth + pl.totalChargesFixes / 12;
    } else {
      period = `Année ${year}`;
      encaissements = pl.ca / 12;
      explCost = (pl.achatsPaddy + pl.coutsVariables + pl.totalChargesFixes) / 12;
    }

    const decaissementsExpl = explCost + pl.impot / 12;
    const lnRow = L.rw[m - 1];
    const interets = lnRow?.it ?? 0;
    const capitalRembourse = lnRow?.pp ?? 0;
    const serviceDette = lnRow?.sv ?? 0;
    const capitalRestantDu = lnRow?.bal ?? 0;

    const bfrNiveau = year === 1 ? bfrY1 : year === 2 ? bfrY2 : bfrY3;
    const variationBfr = bfrNiveau - prevBfr;
    prevBfr = bfrNiveau;

    const soldeMensuel = encaissements - decaissementsExpl - serviceDette - variationBfr;
    cumulCash += soldeMensuel;

    if (cumulCash < minCash || m === 1) {
      if (m === 1 || cumulCash < minCash) {
        minCash = cumulCash;
        minCashMonth = m;
      }
    }

    rows36.push({
      month: m,
      year,
      period,
      encaissements,
      decaissementsExpl,
      interets,
      capitalRembourse,
      serviceDette,
      capitalRestantDu,
      bfrNiveau,
      variationBfr,
      soldeMensuel,
      cumulTresorerie: cumulCash,
    });
  }

  // Re-evaluate strict minimum over M1..M36 so minCashMonth is always between 1 and 36
  minCash = rows36[0]?.cumulTresorerie ?? openingCash;
  minCashMonth = 1;
  for (const r of rows36) {
    if (r.cumulTresorerie < minCash) {
      minCash = r.cumulTresorerie;
      minCashMonth = r.month;
    }
  }

  const threshold = Math.max(0.5, bank.dscrThreshold || 1.25);
  const coverage: DebtCoverageYear[] = ([1, 2, 3] as const).map((y) => {
    const slice = rows36.slice((y - 1) * 12, y * 12);
    const fluxDisponible = slice.reduce(
      (s, r) => s + (r.encaissements - r.decaissementsExpl - r.variationBfr),
      0
    );
    const serviceDette = slice.reduce((s, r) => s + r.serviceDette, 0);
    const dscr = serviceDette > 0 ? fluxDisponible / serviceDette : null;
    const status: DebtCoverageYear['status'] =
      dscr === null ? 'na' : dscr >= threshold ? 'ok' : dscr >= 1 ? 'warn' : 'bad';
    const label =
      dscr === null
        ? 'Prêt soldé / nul'
        : status === 'ok'
        ? `Confortable (≥ ${d1(threshold)}×)`
        : status === 'warn'
        ? `Juste (1,00× – ${d1(threshold)}×)`
        : 'Insuffisant (< 1,00×)';
    return { year: y, fluxDisponible, serviceDette, dscr, status, label };
  });

  const activeCov = coverage.filter((c) => c.dscr !== null);
  const minDscrObj = activeCov.reduce<DebtCoverageYear | null>(
    (acc, c) => (!acc || (c.dscr ?? 0) < (acc.dscr ?? 0) ? c : acc),
    null
  );
  let conclusion = '';
  if (pret <= 0 || !activeCov.length) {
    conclusion = `Aucun endettement bancaire activé (prêt = 0). Point bas de trésorerie à ${f0(
      minCash,
      cur,
      rate
    )} (mois M${minCashMonth}).`;
  } else if (minCash < 0) {
    conclusion = `Capacité de remboursement sous tension : le point bas de trésorerie devient négatif (${f0(
      minCash,
      cur,
      rate
    )} au mois M${minCashMonth}). Augmentez le différé, la durée du prêt ou le cash buffer.`;
  } else if (minDscrObj && (minDscrObj.dscr ?? 0) < 1) {
    conclusion = `Capacité de remboursement insuffisante en Année ${minDscrObj.year} (DSCR = ${d1(
      minDscrObj.dscr ?? 0
    )}× < 1,00×) : les flux disponibles ne couvrent pas le service de la dette.`;
  } else if (minDscrObj && (minDscrObj.dscr ?? 0) < threshold) {
    conclusion = `Capacité de remboursement juste mais positive : DSCR minimal de ${d1(
      minDscrObj.dscr ?? 0
    )}× en Année ${minDscrObj.year} (seuil banque cible : ${d1(
      threshold
    )}×), avec un point bas de trésorerie positif à ${f0(minCash, cur, rate)} (M${minCashMonth}).`;
  } else {
    conclusion = `Capacité de remboursement solide : toutes les échéances sont couvertes avec un DSCR minimal de ${d1(
      minDscrObj?.dscr ?? 0
    )}× (≥ seuil ${d1(threshold)}×) et une trésorerie toujours positive (point bas : ${f0(
      minCash,
      cur,
      rate
    )} au mois M${minCashMonth}).`;
  }

  const cashflow36: Cashflow36Report = {
    openingCash,
    rows: rows36,
    minCash,
    minCashMonth,
    coverage,
    conclusion,
  };

  // 4. Bilan d'ouverture & Bilan prévisionnel sur 3 ans
  const immoBrutes = materiel + enregistrement + camion;
  const capSocial = Math.max(0, bank.shareCapital || 0);
  const apportComplementaire = apport - capSocial;

  const opening: BalanceSheetSnapshot = {
    year: 0,
    label: 'Ouverture (M0)',
    immobilisationsBrutes: immoBrutes,
    amortissementsCumules: 0,
    immobilisationsNettes: immoBrutes,
    bfr: 0,
    tresorerie: fondsRoulement + reserveTresorerie,
    totalActif: immoBrutes + fondsRoulement + reserveTresorerie,
    capitalSocial: capSocial,
    apportComplementaire,
    autresRessources: autres,
    resultatCumule: 0,
    capitauxPropres: apport + autres,
    detteFinanciere: pret,
    totalPassif: apport + autres + pret,
    diff: Math.round(immoBrutes + fondsRoulement + reserveTresorerie - (apport + autres + pret)),
    isBalanced:
      Math.abs(immoBrutes + fondsRoulement + reserveTresorerie - (apport + autres + pret)) < 1,
  };

  let cumAmort = 0;
  let cumNet = 0;
  const bsYears = ([1, 2, 3] as const).map((y) => {
    const pl = incomeStatement[y - 1];
    cumAmort += pl.totalAmort;
    cumNet += pl.resultatNet;
    const endRow = rows36[y * 12 - 1];
    const immoNet = immoBrutes - cumAmort;
    const bfr = endRow.bfrNiveau;
    const treso = endRow.cumulTresorerie;
    const totalActif = immoNet + bfr + treso;

    const capitauxPropres = capSocial + apportComplementaire + autres + cumNet;
    const detteFinanciere = Math.max(0, pret - loanPrincipalByYear.slice(0, y).reduce((a, c) => a + c, 0));
    const totalPassif = capitauxPropres + detteFinanciere;
    const diff = Math.round(totalActif - totalPassif);

    return {
      year: y,
      label: `Fin Année ${y}`,
      immobilisationsBrutes: immoBrutes,
      amortissementsCumules: cumAmort,
      immobilisationsNettes: immoNet,
      bfr,
      tresorerie: treso,
      totalActif,
      capitalSocial: capSocial,
      apportComplementaire,
      autresRessources: autres,
      resultatCumule: cumNet,
      capitauxPropres,
      detteFinanciere,
      totalPassif,
      diff,
      isBalanced: Math.abs(diff) < 1,
    } satisfies BalanceSheetSnapshot;
  }) as [BalanceSheetSnapshot, BalanceSheetSnapshot, BalanceSheetSnapshot];

  const balanceSheet: BalanceSheetReport = {
    opening,
    years: bsYears,
    allBalanced: opening.isBalanced && bsYears.every((y) => y.isBalanced),
  };

  // 5. Champs obligatoires manquants & pièces justificatives manquantes
  const missingMandatoryFields: BankDossierAnalysis['missingMandatoryFields'] = [];
  const reqStr = (
    val: string,
    key: string,
    label: string,
    group: 'identite' | 'textes' | 'risques' | 'garanties'
  ) => {
    if (!val || !val.trim()) missingMandatoryFields.push({ key, label, group });
  };
  reqStr(bank.companyName, 'companyName', 'Nom de la société', 'identite');
  reqStr(bank.legalForm, 'legalForm', 'Forme juridique', 'identite');
  if (!(bank.shareCapital > 0)) {
    missingMandatoryFields.push({ key: 'shareCapital', label: 'Capital social', group: 'identite' });
  }
  reqStr(bank.nif, 'nif', 'NIF', 'identite');
  reqStr(bank.stat, 'stat', 'STAT', 'identite');
  reqStr(bank.rcs, 'rcs', 'RCS', 'identite');
  reqStr(bank.address, 'address', 'Adresse du siège', 'identite');
  reqStr(bank.managerName, 'managerName', 'Nom du gérant', 'identite');
  reqStr(bank.phone, 'phone', 'Téléphone', 'identite');
  reqStr(bank.email, 'email', 'Email professionnel', 'identite');
  reqStr(bank.companyPresentation, 'companyPresentation', 'Présentation de la société', 'textes');
  reqStr(bank.promotersPresentation, 'promotersPresentation', 'Présentation des promoteurs', 'textes');
  reqStr(bank.activityDescription, 'activityDescription', 'Description de l’activité', 'textes');
  reqStr(bank.marketDescription, 'marketDescription', 'Analyse du marché', 'textes');

  const missingDocs = bank.docs.filter((d) => !d.checked);

  return {
    bank,
    decomp,
    financingPlan,
    incomeStatement,
    cashflow36,
    balanceSheet,
    missingMandatoryFields,
    missingDocs,
    minDscrObj,
    threshold,
    fpBalanced,
    fpDiff,
    emploisTotal,
    ressourcesTotal,
    capSocial,
    apport,
    pret,
    minCash,
    minCashMonth,
    opening,
  };
}

/**
 * Calcule l'ensemble des états financiers bancaires, contrôles de cohérence,
 * pièces manquantes et validations avant export.
 */
export function computeBankDossier(
  p: FinanceState,
  X: FullAnalysis,
  cur: CurrencyCode = 'AR',
  rate: RateMap = { EUR: 4890, USD: 4260 }
): BankDossierAnalysis {
  const {
    bank,
    decomp,
    financingPlan,
    incomeStatement,
    cashflow36,
    balanceSheet,
    missingMandatoryFields,
    missingDocs,
    minDscrObj,
    threshold,
    fpBalanced,
    fpDiff,
    emploisTotal,
    ressourcesTotal,
    capSocial,
    apport,
    pret,
    minCash,
    minCashMonth,
    opening,
  } = computeBankStatements(p, X, cur, rate);

  // 6. Contrôles de cohérence complets du dossier bancaire
  const health = computeModelHealth(p, X);
  const existingAudits = auditChecks(p, X, cur, rate);
  const critModelAudits = existingAudits.filter((c) => c.sev === 1);

  const checks: BankCheckItem[] = [
    {
      id: 'bk_fp_balance',
      category: 'Équilibre',
      label: 'Plan de financement : Emplois = Ressources',
      severity: fpBalanced ? 'ok' : 'blocking',
      detail: fpBalanced
        ? `Équilibre exact à ${f0(emploisTotal, cur, rate)} (${pc(financingPlan.equityPct)} apport / ${pc(
            1 - financingPlan.equityPct
          )} dette+autres)`
        : `Déséquilibre bloquant de ${f0(Math.abs(fpDiff), cur, rate)} (Emplois ${f0(
            emploisTotal,
            cur,
            rate
          )} ≠ Ressources ${f0(ressourcesTotal, cur, rate)})`,
      fix: 'Rééquilibrez l’apport des associés, le taux de prêt ou les autres ressources dans le Plan de financement.',
      sectionHint: 'Plan de financement',
    },
    {
      id: 'bk_bs_balance',
      category: 'Équilibre',
      label: 'Bilans (ouverture & A1–A3) : Actif = Passif',
      severity: balanceSheet.allBalanced ? 'ok' : 'blocking',
      detail: balanceSheet.allBalanced
        ? 'Actif = Passif vérifié à l’ouverture et en fin d’Années 1, 2 et 3'
        : `Bilan non équilibré (écart ouverture : ${f0(opening.diff, cur, rate)})`,
      fix: 'Vérifiez l’égalité Emplois = Ressources et la cohérence des immobilisations / dette.',
      sectionHint: 'Bilans',
    },
    {
      id: 'bk_cap_equity',
      category: 'Équilibre',
      label: 'Capital social ≤ Apport des associés',
      severity: capSocial <= apport ? 'ok' : 'warning',
      detail:
        capSocial <= apport
          ? `Capital ${f0(capSocial, cur, rate)} couvert par l’apport (${f0(apport, cur, rate)})`
          : `Capital social (${f0(capSocial, cur, rate)}) supérieur à l’apport du projet (${f0(
              apport,
              cur,
              rate
            )})`,
      fix: 'Ajustez le capital social ou augmentez la part d’apport (réduisez lnP dans Prêt).',
      sectionHint: 'Identité / Prêt',
    },
    {
      id: 'bk_cash_min',
      category: 'Rentabilité & Dette',
      label: 'Trésorerie mensuelle 36 mois toujours positive',
      severity: minCash >= 0 ? 'ok' : 'critical',
      detail:
        minCash >= 0
          ? `Point bas positif : ${f0(minCash, cur, rate)} au mois M${minCashMonth}`
          : `Déficit de trésorerie au mois M${minCashMonth} : ${f0(minCash, cur, rate)}`,
      fix: 'Augmentez le cash buffer, allongez le différé/durée du prêt ou réduisez la mensualité.',
      sectionHint: 'Trésorerie 36 mois',
    },
    {
      id: 'bk_dscr',
      category: 'Rentabilité & Dette',
      label: `Couverture de la dette (DSCR ≥ ${d1(threshold)}×)`,
      severity:
        pret <= 0 || !minDscrObj
          ? 'ok'
          : (minDscrObj.dscr ?? 0) >= threshold
          ? 'ok'
          : (minDscrObj.dscr ?? 0) >= 1
          ? 'warning'
          : 'critical',
      detail:
        pret <= 0 || !minDscrObj
          ? 'Pas de prêt actif'
          : `DSCR min : ${d1(minDscrObj.dscr ?? 0)}× en Année ${minDscrObj.year}`,
      fix: 'Renforcez les flux d’exploitation, réduisez le montant emprunté ou étalez la durée du prêt.',
      sectionHint: 'Couverture de la dette',
    },
    {
      id: 'bk_tri_prudent',
      category: 'Rentabilité & Dette',
      label: 'Crédibilité TRI affiché vs TRI prudent',
      severity:
        X.tri !== null && X.tri > 1.5 ? 'critical' : X.tri !== null && X.tri > 0.75 ? 'warning' : 'ok',
      detail: `TRI affiché : ${X.tri === null ? '—' : pc(X.tri)} · TRI prudent : ${
        decomp.triPrudent === null ? '—' : pc(decomp.triPrudent)
      }`,
      fix: 'Documentez la montée en charge A1 (70 %) et plafonnez g2/g3 dans l’onglet TRI si nécessaire.',
      sectionHint: 'TRI prudent',
    },
    {
      id: 'bk_identity',
      category: 'Identité',
      label: 'Fiche société & textes de présentation complets',
      severity: missingMandatoryFields.length === 0 ? 'ok' : 'critical',
      detail:
        missingMandatoryFields.length === 0
          ? 'Toutes les mentions obligatoires (NIF, STAT, RCS, Gérant, textes) sont renseignées'
          : `${missingMandatoryFields.length} champ(s) obligatoire(s) vide(s) : ${missingMandatoryFields
              .slice(0, 4)
              .map((f) => f.label)
              .join(', ')}${missingMandatoryFields.length > 4 ? '…' : ''}`,
      fix: 'Complétez les champs en surbrillance dans l’onglet Identité & Textes.',
      sectionHint: 'Identité & Textes',
    },
    {
      id: 'bk_docs',
      category: 'Pièces',
      label: 'Pièces justificatives bancaires cochées',
      severity: missingDocs.length === 0 ? 'ok' : 'critical',
      detail:
        missingDocs.length === 0
          ? '11 / 11 pièces justificatives vérifiées'
          : `${missingDocs.length} / ${bank.docs.length} pièce(s) non cochée(s)`,
      fix: 'Cochez les pièces réunies et précisez leur statut dans l’annexe Pièces à joindre.',
      sectionHint: 'Pièces à joindre',
    },
    {
      id: 'bk_model_health',
      category: 'Modèle',
      label: `Santé globale du modèle (${health.score}/100) & alertes critiques`,
      severity:
        critModelAudits.length > 0 || health.score < 55
          ? 'critical'
          : health.openCount > 0
          ? 'warning'
          : 'ok',
      detail:
        critModelAudits.length > 0
          ? `${critModelAudits.length} alerte(s) critique(s) : ${critModelAudits.map((c) => c.title).join(', ')}`
          : `Score ${health.score}/100 (${health.grade}) · ${health.openCount} point(s) d’attention`,
      fix: 'Corrigez les points critiques signalés dans le panneau Contrôles ou Santé du modèle.',
      sectionHint: 'Dashboard',
    },
  ];

  const blockingReasons = checks.filter((c) => c.severity === 'blocking').map((c) => c.detail);
  const criticalChecks = checks.filter(
    (c) => c.severity === 'blocking' || c.severity === 'critical'
  );
  const requestedAmount =
    bank.requestedAmountOverride !== null && bank.requestedAmountOverride > 0
      ? bank.requestedAmountOverride
      : pret > 0
      ? pret
      : X.F;

  return {
    financingPlan,
    incomeStatement,
    cashflow36,
    balanceSheet,
    missingMandatoryFields,
    missingDocs,
    checks,
    hasBlockingError: blockingReasons.length > 0,
    blockingReasons,
    criticalChecks,
    isDraft: criticalChecks.length > 0,
    requestedAmount,
    triDisplayed: X.tri,
    triPrudent: decomp.triPrudent,
    triGapPts: decomp.gapTotal !== null ? decomp.gapTotal * 100 : null,
  };
}

/**
 * Construit les sections structurées complètes du Dossier de crédit bancaire dans l'ordre exact demandé :
 * Page de garde, Sommaire, Résumé exécutif, Société & Promoteurs, Activité & Marché,
 * Plan de financement, Compte de résultat 3 ans, Plan de trésorerie 36 mois, Amortissement & Couverture,
 * Bilan d'ouverture & Bilan 3 ans, Risques/Sensibilité/Scénarios, Garanties, Contrôles de cohérence,
 * Annexes (Monte Carlo + Pièces à joindre + Signature).
 */
export function buildBankDossierSections(
  p: FinanceState,
  X: FullAnalysis,
  cur: CurrencyCode = 'AR',
  rate: RateMap = { EUR: 4890, USD: 4260 },
  mcOverride?: MonteCarloResult | null
): ExportSection[] {
  const b = X.b;
  const bank = p.bank ?? createDefaultBankState();
  const D = computeBankDossier(p, X, cur, rate);
  const mc = mcOverride ?? mcRun(p);
  const f = (v: number) => f0(v, cur, rate);
  const fm = (v: number) => fMu(v, cur, rate);
  const optText = (val: string, label: string) =>
    val && val.trim() ? val.trim() : `[À RENSEIGNER : ${label}]`;

  const displayDate = bank.docDate
    ? new Date(bank.docDate + 'T00:00:00').toLocaleDateString('fr-FR')
    : new Date().toLocaleDateString('fr-FR');

  const coverMeta = {
    companyName: optText(bank.companyName, 'Nom de la société'),
    legalForm: optText(bank.legalForm, 'Forme juridique'),
    title: optText(bank.docTitle, 'Titre du document'),
    date: displayDate,
    version: bank.docVersion || 'v1.0',
    objectText: optText(bank.docObject, 'Objet de la demande'),
    requestedAmountText: `${f(D.requestedAmount)} ${cur === 'AR' ? 'Ar' : ''} (${fm(D.requestedAmount)})`,
    identifiers: `Capital : ${f(bank.shareCapital)} ${cur === 'AR' ? 'Ar' : ''} · NIF : ${optText(
      bank.nif,
      'NIF'
    )} · STAT : ${optText(bank.stat, 'STAT')} · RCS : ${optText(bank.rcs, 'RCS')}`,
    contact: `Gérant : ${optText(bank.managerName, 'Gérant')} · ${optText(
      bank.address,
      'Adresse'
    )} · Tél : ${optText(bank.phone, 'Téléphone')} · Email : ${optText(bank.email, 'Email')}`,
  };

  const sections: ExportSection[] = [];

  // 0. Page de garde
  sections.push({
    t: 'Page de garde',
    chapter: 'Page de garde',
    g: true,
    isCover: true,
    coverMeta,
    tb: [
      {
        h: ['Élément du dossier', 'Information'],
        rows: [
          ['Société', `${coverMeta.companyName} (${coverMeta.legalForm})`],
          ['Titre du document', coverMeta.title],
          ['Date & Version', `${coverMeta.date} — ${coverMeta.version}`],
          ['Objet de la demande', coverMeta.objectText],
          ['Montant demandé', coverMeta.requestedAmountText],
          ['Identification légale', coverMeta.identifiers],
          ['Direction & contact', coverMeta.contact],
        ],
      },
    ],
    im: [],
    nt: D.isDraft ? ['Statut documentaire : BROUILLON — hypothèses non validées'] : ['Dossier prêt pour comité de crédit'],
  });

  // 1. Sommaire placeholder (page numbers resolved automatically in PDF/Print)
  const tocTitles: [string, string][] = [
    ['1.', 'Résumé exécutif'],
    ['2.', 'Présentation de la société et des promoteurs'],
    ['3.', 'Description de l’activité et du marché'],
    ['4.', 'Plan de financement'],
    ['5.', 'Compte de résultat prévisionnel sur 3 ans'],
    ['6.', 'Plan de trésorerie sur 36 mois'],
    ['7.', 'Tableau d’amortissement du prêt & Couverture de la dette'],
    ['8.', 'Bilan d’ouverture et bilan prévisionnel sur 3 ans'],
    ['9.', 'Risques, sensibilité et scénarios'],
    ['10.', 'Garanties proposées'],
    ['11.', 'Contrôles de cohérence'],
    ['12.', 'Annexes : Simulation Monte Carlo et pièces à joindre'],
  ];

  sections.push({
    t: 'Sommaire',
    chapter: 'Sommaire',
    g: true,
    isToc: true,
    pageBreakBefore: true,
    tocEntries: tocTitles.map(([num, title], i) => ({ num, title, estPage: i + 3 })),
    tb: [
      {
        h: ['N°', 'Chapitre', 'Page'],
        rows: tocTitles.map(([num, title], i) => [num, title, `p. ${i + 3}`]),
      },
    ],
    im: [],
    nt: ['Les numéros de page sont mis à jour automatiquement lors de l’export PDF.'],
  });

  // 2. Résumé exécutif d'une page
  const fpSummary = D.financingPlan;
  const activeGuarantees = bank.guarantees.filter(
    (g) => (g.description && g.description.trim()) || (g.estimatedValue || 0) > 0
  );
  const totalGuarantees = bank.guarantees.reduce((s, g) => s + (g.estimatedValue || 0), 0);
  const guaranteesSummaryText =
    activeGuarantees.length > 0
      ? activeGuarantees
          .map(
            (g) =>
              `${g.label}${g.description?.trim() ? ` (${g.description.trim()})` : ''}${
                g.estimatedValue > 0 ? ` — ${fm(g.estimatedValue)}` : ''
              }`
          )
          .join(' ; ')
      : '[À RENSEIGNER : Garanties proposées]';

  const minDscr = D.cashflow36.coverage.reduce<number | null>(
    (acc, c) => (c.dscr === null ? acc : acc === null ? c.dscr : Math.min(acc, c.dscr)),
    null
  );
  sections.push({
    t: '1. Résumé exécutif',
    chapter: '1. Résumé exécutif',
    g: true,
    pageBreakBefore: true,
    paragraphs: [
      `Projet : ${coverMeta.companyName} sollicite un concours bancaire de ${fm(
        fpSummary.ressources.pret
      )} (${f(fpSummary.ressources.pret)} ${cur === 'AR' ? 'Ar' : ''}) sur un besoin total de ${fm(
        fpSummary.emplois.total
      )}, complété par un apport des associés de ${fm(fpSummary.ressources.apport)} (${pc(
        fpSummary.equityPct
      )}).`,
      `Trois chiffres clés : (1) Chiffre d’affaires A1 de ${fm(D.incomeStatement[0].ca)} ; (2) Résultat net A1 de ${fm(
        D.incomeStatement[0].resultatNet
      )} (A3 : ${fm(D.incomeStatement[2].resultatNet)}) ; (3) TRI affiché de ${
        D.triDisplayed === null ? '—' : pc(D.triDisplayed)
      } contre un TRI prudent de ${D.triPrudent === null ? '—' : pc(D.triPrudent)}.`,
      `Capacité de remboursement : ${D.cashflow36.conclusion}`,
      `Garanties proposées : ${guaranteesSummaryText}. Total des sûretés chiffrées : ${fm(
        totalGuarantees
      )} (couverture : ${fpSummary.loanAmount > 0 ? pc(totalGuarantees / fpSummary.loanAmount) : '—'} du prêt).`,
    ],
    tb: [
      {
        h: ['Indicateur clé de synthèse', 'Montant (M Ar / unité)', 'Détail (Ar exact / portée)'],
        rows: [
          ['Besoin de financement total (Emplois)', fm(fpSummary.emplois.total), f(fpSummary.emplois.total)],
          ['Apport des associés', `${fm(fpSummary.ressources.apport)} (${pc(fpSummary.equityPct)})`, f(fpSummary.ressources.apport)],
          ['Prêt bancaire demandé', `${fm(fpSummary.ressources.pret)} (${pc(p.lnP)})`, f(fpSummary.ressources.pret)],
          ['Chiffre d’affaires Année 1 / Année 3', `${fm(D.incomeStatement[0].ca)} → ${fm(D.incomeStatement[2].ca)}`, `${f(D.incomeStatement[0].ca)} → ${f(D.incomeStatement[2].ca)}`],
          ['Résultat net comptable A1 / A2 / A3', `${fm(D.incomeStatement[0].resultatNet)} / ${fm(D.incomeStatement[1].resultatNet)} / ${fm(D.incomeStatement[2].resultatNet)}`, f(D.incomeStatement[0].resultatNet)],
          ['Capacité de remboursement (DSCR min / point bas)', minDscr === null ? 'Sans dette' : `${d1(minDscr)}×`, `Point bas M${D.cashflow36.minCashMonth} : ${f(D.cashflow36.minCash)}`],
          ['VAN (taux ' + pc(p.r) + ')', fm(X.van), f(X.van)],
          ['TRI affiché vs TRI prudent (70 % / 20-25 % / inv.)', `${D.triDisplayed === null ? '—' : pc(D.triDisplayed)} vs ${D.triPrudent === null ? '—' : pc(D.triPrudent)}`, D.triGapPts === null ? '—' : `Écart : ${D.triGapPts.toFixed(1)} pts`],
          ['Payback (sans prêt / avec prêt)', `${X.pb === null ? '> 36 mois' : d1(X.pb) + ' mois'}`, 'Horizon 36 mois'],
          [
            'Garanties proposées (Nantissement, Caution, Hypothèque)',
            `${fm(totalGuarantees)} (${fpSummary.loanAmount > 0 ? pc(totalGuarantees / fpSummary.loanAmount) : '—'})`,
            activeGuarantees.length > 0
              ? activeGuarantees.map((g) => g.label).join(' · ')
              : '[À RENSEIGNER : Garanties]',
          ],
        ],
      },
    ],
    im: [],
    nt: ['Synthèse exprimée en millions d’Ariary (M Ar) avec contre-valeur exacte en Ariary.'],
  });

  // 3. Présentation de la société et des promoteurs
  sections.push({
    t: '2. Présentation de la société et des promoteurs',
    chapter: '2. Société et promoteurs',
    g: true,
    pageBreakBefore: true,
    paragraphs: [
      `Présentation de la société : ${optText(bank.companyPresentation, 'Présentation de la société')}`,
      `Présentation des promoteurs & gouvernance : ${optText(
        bank.promotersPresentation,
        'Présentation des promoteurs'
      )}`,
    ],
    tb: [
      {
        h: ['Identification légale & administrative', 'Valeur'],
        rows: [
          ['Raison sociale', optText(bank.companyName, 'Nom de la société')],
          ['Forme juridique', optText(bank.legalForm, 'Forme juridique')],
          ['Capital social', bank.shareCapital > 0 ? f(bank.shareCapital) : '[À RENSEIGNER : Capital social]'],
          ['NIF', optText(bank.nif, 'NIF')],
          ['STAT', optText(bank.stat, 'STAT')],
          ['RCS', optText(bank.rcs, 'RCS')],
          ['Adresse du siège', optText(bank.address, 'Adresse')],
          ['Gérant / Représentant légal', optText(bank.managerName, 'Gérant')],
          ['Téléphone', optText(bank.phone, 'Téléphone')],
          ['Email', optText(bank.email, 'Email')],
        ],
      },
    ],
    im: [],
    nt: ['Tout champ obligatoire laissé vide apparaît explicitement avec la mention [À RENSEIGNER].'],
  });

  // 4. Description de l'activité et du marché
  sections.push({
    t: '3. Description de l’activité et du marché',
    chapter: '3. Activité et marché',
    g: true,
    pageBreakBefore: true,
    paragraphs: [
      `Description de l’activité : ${optText(bank.activityDescription, 'Description de l’activité')}`,
      `Étude du marché & débouchés : ${optText(bank.marketDescription, 'Analyse du marché')}`,
    ],
    tb: [
      {
        h: ['Paramètre opérationnel clé', 'Haute saison', 'Basse saison', 'Annuel / Base'],
        rows: [
          ['Durée (mois)', `${p.hsM} mois`, `${p.bsM} mois`, `${p.hsM + p.bsM} mois`],
          ['Rotations mensuelles', `${d1(p.hsRot)}`, `${d1(p.bsRot)}`, `Paddy/rot : ${fq(p.paddyKg)} kg`],
          ['Prix d’achat paddy (Ar/kg)', f(p.hsPad), f(p.bsPad), `Rendement : ${pc(p.rend)}`],
          ['Prix de vente riz (Ar/kg)', f(p.hsPrix), f(p.bsPrix), `Volume riz A1 : ${fq(b.vol)} kg`],
          ['Montée en charge A1 / Croissance A2-A3', pc(p.ramp1 ?? 1), pc(X.effG2), pc(X.effG3)],
        ],
      },
    ],
    im: [],
    nt: ['Hypothèses issues directement du tableau de bord et de l’onglet Projection.'],
  });

  // 5. Plan de financement
  const fp = D.financingPlan;
  sections.push({
    t: '4. Plan de financement',
    chapter: '4. Plan de financement',
    g: true,
    pageBreakBefore: true,
    tb: [
      {
        h: ['Emplois (Besoins du projet)', 'Montant (M Ar)', 'Montant (Ar)', 'Part (%)'],
        rows: [
          ['Matériel', fm(fp.emplois.materiel), f(fp.emplois.materiel), fp.emplois.total ? pc(fp.emplois.materiel / fp.emplois.total) : '0 %'],
          ['Enregistrement & frais initiaux', fm(fp.emplois.enregistrement), f(fp.emplois.enregistrement), fp.emplois.total ? pc(fp.emplois.enregistrement / fp.emplois.total) : '0 %'],
          ['Camion', fm(fp.emplois.camion), f(fp.emplois.camion), fp.emplois.total ? pc(fp.emplois.camion / fp.emplois.total) : '0 %'],
          ['Fonds de roulement de démarrage', fm(fp.emplois.fondsRoulement), f(fp.emplois.fondsRoulement), fp.emplois.total ? pc(fp.emplois.fondsRoulement / fp.emplois.total) : '0 %'],
          ['Réserve de trésorerie (cash buffer)', fm(fp.emplois.reserveTresorerie), f(fp.emplois.reserveTresorerie), fp.emplois.total ? pc(fp.emplois.reserveTresorerie / fp.emplois.total) : '0 %'],
          ['TOTAL EMPLOIS', fm(fp.emplois.total), f(fp.emplois.total), '100 %'],
        ],
      },
      {
        h: ['Ressources (Financement)', 'Montant (M Ar)', 'Montant (Ar)', 'Part (%)'],
        rows: [
          ['Apport des associés', fm(fp.ressources.apport), f(fp.ressources.apport), pc(fp.equityPct)],
          ['Prêt bancaire demandé', fm(fp.ressources.pret), f(fp.ressources.pret), fp.ressources.total ? pc(fp.ressources.pret / fp.ressources.total) : '0 %'],
          ['Autres ressources', fm(fp.ressources.autres), f(fp.ressources.autres), fp.ressources.total ? pc(fp.ressources.autres / fp.ressources.total) : '0 %'],
          ['TOTAL RESSOURCES', fm(fp.ressources.total), f(fp.ressources.total), '100 %'],
          ['Contrôle Emplois = Ressources', fp.isBalanced ? 'ÉQUILIBRÉ ✓' : `ÉCART : ${f(fp.diff)}`, f(fp.diff), fp.isBalanced ? 'OK' : 'BLOQUANT'],
        ],
      },
      {
        h: ['Caractéristiques du prêt (onglet Prêt)', 'Valeur'],
        rows: [
          ['Apport en % du projet', pc(fp.equityPct)],
          ['Montant du prêt', `${f(fp.loanAmount)} (${fm(fp.loanAmount)})`],
          ['Durée du prêt', `${fp.loanMonths} mois`],
          ['Taux d’intérêt annuel', pc(fp.loanRate)],
          ['Différé de remboursement (intérêts seuls)', `${fp.loanGraceMonths} mois`],
          ['Mensualité constante (hors différé)', f(fp.monthlyPayment)],
        ],
      },
    ],
    im: [],
    nt: [
      fp.isBalanced
        ? 'Contrôle Emplois = Ressources validé à l’Ariary près.'
        : 'ALERTE BLOQUANTE : Les emplois et les ressources ne sont pas équilibrés.',
    ],
  });

  // 6. Compte de résultat prévisionnel sur 3 ans
  const [y1, y2, y3] = D.incomeStatement;
  const fixedRows = y1.fixedLines.map((line, i) => [
    `Charge fixe — ${line.label}`,
    f(line.amount),
    f(y2.fixedLines[i]?.amount ?? 0),
    f(y3.fixedLines[i]?.amount ?? 0),
  ]);
  sections.push({
    t: '5. Compte de résultat prévisionnel sur 3 ans',
    chapter: '5. Compte de résultat 3 ans',
    g: true,
    pageBreakBefore: true,
    tb: [
      {
        h: ['Poste (en Ariary)', 'Année 1', 'Année 2', 'Année 3'],
        rows: [
          ['Chiffre d’affaires', f(y1.ca), f(y2.ca), f(y3.ca)],
          ['Achats de paddy', f(-y1.achatsPaddy), f(-y2.achatsPaddy), f(-y3.achatsPaddy)],
          ['Autres coûts variables (décorticage, sacs, transport, admin)', f(-y1.coutsVariables), f(-y2.coutsVariables), f(-y3.coutsVariables)],
          ['Marge brute', f(y1.margeBrute), f(y2.margeBrute), f(y3.margeBrute)],
          ...fixedRows,
          ['Total charges fixes', f(-y1.totalChargesFixes), f(-y2.totalChargesFixes), f(-y3.totalChargesFixes)],
          ['Excédent Brut d’Exploitation (EBE)', f(y1.ebe), f(y2.ebe), f(y3.ebe)],
          [`Amortissement matériel (${bank.depMatYears} ans)`, f(-y1.amortMat), f(-y2.amortMat), f(-y3.amortMat)],
          [`Amortissement camion (${bank.depCamYears} ans)`, f(-y1.amortCam), f(-y2.amortCam), f(-y3.amortCam)],
          ['Résultat d’exploitation (EBIT)', f(y1.ebit), f(y2.ebit), f(y3.ebit)],
          ['Charges financières du prêt', f(-y1.chargesFinancieres), f(-y2.chargesFinancieres), f(-y3.chargesFinancieres)],
          ['Résultat avant impôt (EBT)', f(y1.resultatAvantImpot), f(y2.resultatAvantImpot), f(y3.resultatAvantImpot)],
          [`Impôt sur les résultats (${pc(p.ir)})`, f(-y1.impot), f(-y2.impot), f(-y3.impot)],
          ['RÉSULTAT NET COMPTABLE', f(y1.resultatNet), f(y2.resultatNet), f(y3.resultatNet)],
          ['Capacité d’autofinancement (CAF = RN + Amort.)', f(y1.caf), f(y2.caf), f(y3.caf)],
        ],
      },
      {
        h: ['Soldes intermédiaires & ratios', 'Année 1', 'Année 2', 'Année 3'],
        rows: [
          ['Valeur ajoutée', f(y1.valeurAjoutee), f(y2.valeurAjoutee), f(y3.valeurAjoutee)],
          ['Marge brute (%)', pc(y1.margeBrutePct), pc(y2.margeBrutePct), pc(y3.margeBrutePct)],
          ['Charges fixes / Chiffre d’affaires (%)', pc(y1.chargesFixesPct), pc(y2.chargesFixesPct), pc(y3.chargesFixesPct)],
          ['Marge nette (%)', pc(y1.margeNettePct), pc(y2.margeNettePct), pc(y3.margeNettePct)],
          ['Point mort global (CA seuil)', isFinite(y1.pointMortCa) ? f(y1.pointMortCa) : '—', isFinite(y2.pointMortCa) ? f(y2.pointMortCa) : '—', isFinite(y3.pointMortCa) ? f(y3.pointMortCa) : '—'],
        ],
      },
    ],
    im: [],
    nt: [
      `Années 2 et 3 calculées exactement avec les hypothèses de l’onglet Projection (${p.bridgeLinked ? 'pont à 5 facteurs' : 'taux manuels'} : ${pc(X.effG2)} en A2, ${pc(X.effG3)} en A3 ; montée en charge A1 : ${pc(p.ramp1 ?? 1)}).`,
    ],
  });

  // 7. Plan de trésorerie sur 36 mois
  sections.push({
    t: '6. Plan de trésorerie sur 36 mois',
    chapter: '6. Trésorerie sur 36 mois',
    g: true,
    pageBreakBefore: true,
    paragraphs: [
      `Trésorerie initiale disponible après financement des immobilisations (ouverture M0) : ${f(
        D.cashflow36.openingCash
      )} (${fm(D.cashflow36.openingCash)}). Point bas de trésorerie sur 36 mois : ${f(
        D.cashflow36.minCash
      )} atteint au mois M${D.cashflow36.minCashMonth}.`,
    ],
    tb: [
      {
        h: ['Mois', 'Période', 'Encaissements', 'Décaissements expl.', 'Service dette', 'Variation BFR', 'Solde mensuel', 'Cumul trésorerie'],
        rows: D.cashflow36.rows.map((r) => [
          `M${r.month}`,
          r.period,
          f(r.encaissements),
          f(r.decaissementsExpl),
          f(r.serviceDette),
          f(r.variationBfr),
          f(r.soldeMensuel),
          f(r.cumulTresorerie),
        ]),
      },
    ],
    im: [],
    nt: ['Le cumul de trésorerie en M12, M24 et M36 correspond exactement à la trésorerie portée au Bilan prévisionnel.'],
  });

  // 8. Tableau d'amortissement du prêt & Couverture de la dette
  const L = computeLoan(p, X);
  sections.push({
    t: '7. Tableau d’amortissement du prêt & Couverture de la dette',
    chapter: '7. Amortissement & Couverture',
    g: true,
    pageBreakBefore: true,
    paragraphs: [D.cashflow36.conclusion],
    tb: [
      {
        h: ['Année', 'Flux disponibles', 'Service de la dette', 'Ratio couverture (DSCR)', `Statut (seuil ${d1(bank.dscrThreshold)}×)`],
        rows: D.cashflow36.coverage.map((c) => [
          `Année ${c.year}`,
          f(c.fluxDisponible),
          f(c.serviceDette),
          c.dscr === null ? '— (prêt soldé)' : `${d1(c.dscr)}×`,
          c.label,
        ]),
      },
      {
        h: ['Mois', 'Intérêts', 'Capital remboursé', 'Service total', 'Capital restant dû'],
        rows: D.cashflow36.rows.slice(0, Math.min(36, Math.max(12, L.n))).map((r) => [
          `M${r.month}`,
          f(r.interets),
          f(r.capitalRembourse),
          f(r.serviceDette),
          f(r.capitalRestantDu),
        ]),
      },
    ],
    im: [],
    nt: [
      `Point bas de trésorerie : ${f(D.cashflow36.minCash)} au mois M${D.cashflow36.minCashMonth}.`,
    ],
  });

  // 9. Bilan d'ouverture & Bilan prévisionnel sur 3 ans
  const bo = D.balanceSheet.opening;
  const [b1, b2, b3] = D.balanceSheet.years;
  sections.push({
    t: '8. Bilan d’ouverture et bilan prévisionnel sur 3 ans',
    chapter: '8. Bilans',
    g: true,
    pageBreakBefore: true,
    tb: [
      {
        h: ['ACTIF (en Ariary)', 'Ouverture (M0)', 'Année 1', 'Année 2', 'Année 3'],
        rows: [
          ['Immobilisations brutes', f(bo.immobilisationsBrutes), f(b1.immobilisationsBrutes), f(b2.immobilisationsBrutes), f(b3.immobilisationsBrutes)],
          ['Amortissements cumulés', f(-bo.amortissementsCumules), f(-b1.amortissementsCumules), f(-b2.amortissementsCumules), f(-b3.amortissementsCumules)],
          ['Immobilisations nettes', f(bo.immobilisationsNettes), f(b1.immobilisationsNettes), f(b2.immobilisationsNettes), f(b3.immobilisationsNettes)],
          ['BFR / Stocks & créances d’exploitation', f(bo.bfr), f(b1.bfr), f(b2.bfr), f(b3.bfr)],
          ['Trésorerie active', f(bo.tresorerie), f(b1.tresorerie), f(b2.tresorerie), f(b3.tresorerie)],
          ['TOTAL ACTIF', f(bo.totalActif), f(b1.totalActif), f(b2.totalActif), f(b3.totalActif)],
        ],
      },
      {
        h: ['PASSIF (en Ariary)', 'Ouverture (M0)', 'Année 1', 'Année 2', 'Année 3'],
        rows: [
          ['Capital social', f(bo.capitalSocial), f(b1.capitalSocial), f(b2.capitalSocial), f(b3.capitalSocial)],
          ['Apport complémentaire / Compte courant associés', f(bo.apportComplementaire), f(b1.apportComplementaire), f(b2.apportComplementaire), f(b3.apportComplementaire)],
          ['Autres ressources', f(bo.autresRessources), f(b1.autresRessources), f(b2.autresRessources), f(b3.autresRessources)],
          ['Résultat cumulé mis en réserves', f(bo.resultatCumule), f(b1.resultatCumule), f(b2.resultatCumule), f(b3.resultatCumule)],
          ['Capitaux propres totaux', f(bo.capitauxPropres), f(b1.capitauxPropres), f(b2.capitauxPropres), f(b3.capitauxPropres)],
          ['Dette financière (capital restant dû)', f(bo.detteFinanciere), f(b1.detteFinanciere), f(b2.detteFinanciere), f(b3.detteFinanciere)],
          ['TOTAL PASSIF', f(bo.totalPassif), f(b1.totalPassif), f(b2.totalPassif), f(b3.totalPassif)],
          [
            'Contrôle Actif = Passif',
            bo.isBalanced ? 'ÉQUILIBRÉ ✓' : `ÉCART ${f(bo.diff)}`,
            b1.isBalanced ? 'ÉQUILIBRÉ ✓' : `ÉCART ${f(b1.diff)}`,
            b2.isBalanced ? 'ÉQUILIBRÉ ✓' : `ÉCART ${f(b2.diff)}`,
            b3.isBalanced ? 'ÉQUILIBRÉ ✓' : `ÉCART ${f(b3.diff)}`,
          ],
        ],
      },
    ],
    im: [],
    nt: [
      D.balanceSheet.allBalanced
        ? 'Équilibre comptable Actif = Passif vérifié sur toutes les périodes (M0 à Année 3).'
        : 'ALERTE BLOQUANTE : Écart détecté entre Actif et Passif.',
    ],
  });

  // 10. Risques, sensibilité et scénarios
  const scRows = [
    ['Pessimiste', { dR: p.pR, dP: p.pP, dA: p.pA, dRot: p.pRot }],
    ['Réaliste (base)', {}],
    ['Optimiste', { dR: p.oR, dP: p.oP, dA: p.oA, dRot: p.oRot }],
  ].map(([label, o]) => {
    const q = M(p, o as Parameters<typeof M>[1]);
    return [label as string, f(q.CA), f(q.net), f(q.after), f(q.hs.sn), f(q.bs.sn)];
  });

  const sensRendHeader = ['Rendement \\ Rotations', ...p.so.map((rot) => `${d1(rot)} rot/m`)];
  const sensRendRows = p.sr.map((rendVal) => [
    pc(rendVal),
    ...p.so.map((rotVal) => fm(M(p, { rend: rendVal, rot: rotVal }).net)),
  ]);

  const sensPxHeader = ['Prix vente \\ Prix paddy', ...p.sa.map((a) => pc(a))];
  const sensPxRows = p.sv.map((pv) => [
    pc(pv),
    ...p.sa.map((pa) => fm(M(p, { dP: pv, dA: pa }).net)),
  ]);

  sections.push({
    t: '9. Risques, sensibilité et scénarios',
    chapter: '9. Risques & Sensibilité',
    g: true,
    pageBreakBefore: true,
    tb: [
      {
        h: ['Risque identifié', 'Gravité', 'Mesure d’atténuation'],
        rows: bank.risks.map((r) => [
          r.label,
          r.severity,
          optText(r.mitigation, `Mesure pour ${r.label}`),
        ]),
      },
      {
        h: ['Scénario', 'Chiffre d’affaires', 'Résultat avant IR', 'Résultat après IR', 'Résultat HS', 'Résultat BS'],
        rows: scRows,
      },
      { h: sensRendHeader, rows: sensRendRows },
      { h: sensPxHeader, rows: sensPxRows },
    ],
    im: [],
    nt: [
      'Les matrices de sensibilité expriment le résultat net annuel avant impôt (en millions d’Ariary).',
    ],
  });

  // 11. Garanties proposées
  sections.push({
    t: '10. Garanties proposées',
    chapter: '10. Garanties proposées',
    g: true,
    pageBreakBefore: true,
    tb: [
      {
        h: ['Type de garantie', 'Description & portée', 'Valeur estimée'],
        rows: bank.guarantees.map((gItem) => [
          gItem.label,
          gItem.description?.trim() ? gItem.description.trim() : 'Non activée / à préciser',
          gItem.estimatedValue > 0 ? `${f(gItem.estimatedValue)} (${fm(gItem.estimatedValue)})` : '—',
        ]),
      },
    ],
    im: [],
    nt: [
      `Total des sûretés chiffrées : ${f(
        bank.guarantees.reduce((s, g) => s + (g.estimatedValue || 0), 0)
      )} (couverture prêt : ${
        fp.loanAmount > 0
          ? pc(bank.guarantees.reduce((s, g) => s + (g.estimatedValue || 0), 0) / fp.loanAmount)
          : '—'
      }).`,
    ],
  });

  // 12. Contrôles de cohérence
  sections.push({
    t: '11. Contrôles de cohérence',
    chapter: '11. Contrôles de cohérence',
    g: true,
    pageBreakBefore: true,
    tb: [
      {
        h: ['Catégorie', 'Contrôle automatique', 'Résultat', 'Détail / Recommandation'],
        rows: D.checks.map((c) => [
          c.category,
          c.label,
          c.severity === 'ok'
            ? 'OK ✓'
            : c.severity === 'blocking'
            ? 'BLOQUANT ✗'
            : c.severity === 'critical'
            ? 'CRITIQUE !'
            : 'ATTENTION',
          c.severity === 'ok' ? c.detail : `${c.detail} → ${c.fix}`,
        ]),
      },
    ],
    im: [],
    nt: [
      D.isDraft
        ? 'Des points critiques restent ouverts : le dossier porte la mention « BROUILLON — hypothèses non validées ».'
        : 'Tous les contrôles critiques sont validés.',
    ],
  });

  // 13. Annexes : Simulation Monte Carlo et pièces à joindre (+ zone signature)
  sections.push({
    t: '12. Annexes : Simulation Monte Carlo et pièces à joindre',
    chapter: '12. Annexes & Pièces',
    g: true,
    pageBreakBefore: true,
    isSignature: true,
    signatureMeta: {
      city: bank.signCity || 'Antananarivo',
      date: displayDate,
      managerName: optText(bank.managerName, 'Le Gérant'),
      companyName: coverMeta.companyName,
    },
    tb: [
      {
        h: ['Annexe A — Simulation Monte Carlo (1 000 tirages)', 'Valeur'],
        rows: [
          ['Probabilité de VAN positive', pc(mc.pV)],
          ['Probabilité de résultat annuel positif', pc(mc.pA)],
          ['Probabilité de perte annuelle (résultat ≤ 0)', pc(mc.pLoss)],
          [`Probabilité TRI projet < taux exigé (${pc(p.r)})`, pc(mc.pTriBelow)],
          ['VAN P10 · Médiane · P90', mc.v.map((x) => (x == null ? '—' : fm(x))).join(' · ')],
          ['TRI projet P10 · Médiane · P90', mc.t.map((x) => (x == null ? '—' : pc(x))).join(' · ')],
          ['TRI investisseur 70 % (P10 · Médiane · P90)', mc.tInv.map((x) => (x == null ? '—' : pc(x))).join(' · ')],
        ],
      },
      {
        h: ['Annexe B — Pièces à joindre', 'Présence', 'Statut', 'Commentaire / Date de dépôt'],
        rows: bank.docs.map((doc) => [
          doc.label,
          doc.checked ? 'Fournie ✓' : 'MANQUANTE !',
          doc.status,
          doc.comment?.trim() || (doc.checked ? 'Dossier complet' : 'À joindre avant dépôt en banque'),
        ]),
      },
    ],
    im: [],
    nt: [
      D.missingDocs.length > 0
        ? `Pièces manquantes (${D.missingDocs.length}) : ${D.missingDocs.map((d) => d.label).join(', ')}.`
        : 'Toutes les pièces justificatives (11/11) sont cochées.',
    ],
  });

  return sections;
}
