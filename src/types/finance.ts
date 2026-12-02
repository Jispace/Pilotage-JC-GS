export type SeasonKey = 'hs' | 'bs';
export type CurrencyCode = 'AR' | 'EUR' | 'USD';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface FinanceState {
  hsM: number;
  bsM: number;
  hsRot: number;
  bsRot: number;
  hsPad: number;
  bsPad: number;
  dec: number;
  dock: number;
  autreKg: number;
  hsCarb: number;
  bsCarb: number;
  adm: number;
  autreRot: number;
  paddyKg: number;
  rend: number;
  hsPrix: number;
  bsPrix: number;
  sous: number;
  cf: [string, number][];
  sacR: [number, number][];
  sacSel: number;
  ir: number;
  inv: number;
  mat: number;
  enr: number;
  buf: number;
  start: SeasonKey;
  camP: number;
  camN: number;
  cp: number[];
  g2: number;
  g3: number;
  g2a: number;
  r: number;
  cli: number;
  pR: number;
  pP: number;
  pA: number;
  pRot: number;
  oR: number;
  oP: number;
  oA: number;
  oRot: number;
  sr: number[];
  so: number[];
  sv: number[];
  sa: number[];
  tr: number;
  tro: number;
  tdv: number;
  tda: number;
  i1: number;
  i2: number;
  lnP: number;
  lnR: number;
  lnN: number;
  lnG: number;
  sRup: number;
  sGas: number;
  sPer: number;
  sCyc: number;
  tvaTx: number;
  tvaCa: number;
  tvaCarb: number;
  tvaSd: number;
  tcR: number;
  tcL: number;
  tcP: number;
  fxM: number;
  fxS: number;
  fxV: number;
  // v2 additions: Year 1 ramp-up & traceable growth bridge factors
  ramp1: number;
  bridgeLinked: boolean;
  g2Vol: number;
  g2Px: number;
  g2Fx: number;
  g2Opt: number;
  g2Ep: number;
  g3Vol: number;
  g3Px: number;
  g3Fx: number;
  g3Opt: number;
  g3Ep: number;
  // v3 additions: Bank credit dossier state
  bank: BankDossierState;
}

export type RiskKey =
  | 'rendement'
  | 'paddy'
  | 'prix'
  | 'rotations'
  | 'change'
  | 'cyclone'
  | 'retard';

export interface BankRiskEntry {
  key: RiskKey;
  label: string;
  severity: 'Élevé' | 'Moyen' | 'Modéré';
  mitigation: string;
}

export type GuaranteeKey = 'mat' | 'cam' | 'caution' | 'hypotheque' | 'autre';

export interface BankGuaranteeEntry {
  key: GuaranteeKey;
  label: string;
  description: string;
  estimatedValue: number;
}

export type SupportingDocStatus = 'À fournir' | 'En cours' | 'Prêt' | 'Déposé';

export interface SupportingDocEntry {
  id: string;
  label: string;
  checked: boolean;
  status: SupportingDocStatus;
  comment: string;
}

export interface BankDossierState {
  // Identité & document
  companyName: string;
  legalForm: string;
  shareCapital: number;
  nif: string;
  stat: string;
  rcs: string;
  address: string;
  managerName: string;
  phone: string;
  email: string;
  docTitle: string;
  docDate: string;
  docVersion: string;
  docObject: string;
  requestedAmountOverride: number | null;
  // Textes de présentation
  companyPresentation: string;
  promotersPresentation: string;
  activityDescription: string;
  marketDescription: string;
  // Paramètres financiers dossier
  otherResources: number;
  manualEquity: number | null;
  depMatYears: number;
  depCamYears: number;
  dscrThreshold: number;
  // Risques, garanties & pièces justificatives
  risks: BankRiskEntry[];
  guarantees: BankGuaranteeEntry[];
  docs: SupportingDocEntry[];
  // Signature
  signCity: string;
}

export interface FinancingPlanReport {
  emplois: {
    materiel: number;
    enregistrement: number;
    camion: number;
    fondsRoulement: number;
    reserveTresorerie: number;
    total: number;
  };
  ressources: {
    apport: number;
    pret: number;
    autres: number;
    total: number;
  };
  diff: number;
  isBalanced: boolean;
  equityPct: number;
  loanAmount: number;
  loanMonths: number;
  loanRate: number;
  loanGraceMonths: number;
  monthlyPayment: number;
}

export interface IncomeStatementYear {
  year: 1 | 2 | 3;
  ca: number;
  achatsPaddy: number;
  coutsVariables: number;
  margeBrute: number;
  margeBrutePct: number;
  fixedLines: { label: string; amount: number }[];
  totalChargesFixes: number;
  chargesFixesPct: number;
  valeurAjoutee: number;
  ebe: number;
  amortMat: number;
  amortCam: number;
  totalAmort: number;
  ebit: number;
  chargesFinancieres: number;
  resultatAvantImpot: number;
  impot: number;
  resultatNet: number;
  margeNettePct: number;
  caf: number;
  pointMortCa: number;
  pointMortOperationnelCa: number;
}

export interface Cashflow36MonthRow {
  month: number;
  year: 1 | 2 | 3;
  period: string;
  encaissements: number;
  decaissementsExpl: number;
  interets: number;
  capitalRembourse: number;
  serviceDette: number;
  capitalRestantDu: number;
  bfrNiveau: number;
  variationBfr: number;
  soldeMensuel: number;
  cumulTresorerie: number;
}

export interface DebtCoverageYear {
  year: 1 | 2 | 3;
  fluxDisponible: number;
  serviceDette: number;
  dscr: number | null;
  status: 'ok' | 'warn' | 'bad' | 'na';
  label: string;
}

export interface Cashflow36Report {
  openingCash: number;
  rows: Cashflow36MonthRow[];
  minCash: number;
  minCashMonth: number;
  coverage: DebtCoverageYear[];
  conclusion: string;
}

export interface BalanceSheetSnapshot {
  year: 0 | 1 | 2 | 3;
  label: string;
  immobilisationsBrutes: number;
  amortissementsCumules: number;
  immobilisationsNettes: number;
  bfr: number;
  tresorerie: number;
  totalActif: number;
  capitalSocial: number;
  apportComplementaire: number;
  autresRessources: number;
  resultatCumule: number;
  capitauxPropres: number;
  detteFinanciere: number;
  totalPassif: number;
  diff: number;
  isBalanced: boolean;
}

export interface BalanceSheetReport {
  opening: BalanceSheetSnapshot;
  years: [BalanceSheetSnapshot, BalanceSheetSnapshot, BalanceSheetSnapshot];
  allBalanced: boolean;
}

export interface BankCheckItem {
  id: string;
  category: 'Équilibre' | 'Identité' | 'Rentabilité & Dette' | 'Pièces' | 'Modèle';
  label: string;
  severity: 'blocking' | 'critical' | 'warning' | 'ok';
  detail: string;
  fix: string;
  sectionHint?: string;
}

export interface BankDossierAnalysis {
  financingPlan: FinancingPlanReport;
  incomeStatement: [IncomeStatementYear, IncomeStatementYear, IncomeStatementYear];
  cashflow36: Cashflow36Report;
  balanceSheet: BalanceSheetReport;
  missingMandatoryFields: { key: string; label: string; group: 'identite' | 'textes' | 'risques' | 'garanties' }[];
  missingDocs: SupportingDocEntry[];
  checks: BankCheckItem[];
  hasBlockingError: boolean;
  blockingReasons: string[];
  criticalChecks: BankCheckItem[];
  isDraft: boolean;
  requestedAmount: number;
  triDisplayed: number | null;
  triPrudent: number | null;
  triGapPts: number | null;
}

export interface SeasonMetrics {
  pad: number;
  kgc: number;
  pk: number;
  carb: number;
  sac: number;
  fr: number;
  rc: number;
  rice: number;
  prix: number;
  rm: number;
  sq: number;
  sm: number;
  ca: number;
  ben: number;
  rot: number;
  m: number;
  bm: number;
  mn: number;
  sn: number;
  CA: number;
  V: number;
  rend: number;
  rmo: number;
  rse: number;
}

export interface ModelResult {
  CA: number;
  V: number;
  fx: number;
  vol: number;
  F: number;
  hs: SeasonMetrics;
  bs: SeasonMetrics;
  mb: number;
  net: number;
  irv: number;
  after: number;
}

export type MonthlyRow = [
  month: number,
  period: string,
  resultBeforeIr: number,
  flowAfterIr: number,
  cumulative: number,
  recoveredAt: number | null
];

export interface GrowthBridgeYear {
  ca: number;
  v: number;
  fx: number;
  net: number;
  irv: number;
  after: number;
  impliedGrowth: number;
}

export interface GrowthBridgeResult {
  y1Cruising: GrowthBridgeYear;
  y1Actual: GrowthBridgeYear;
  y2: GrowthBridgeYear;
  y3: GrowthBridgeYear;
  effG2: number;
  effG3: number;
}

export interface FullAnalysis {
  b: ModelResult;
  fdr: number;
  cam: number;
  F: number;
  g: [number, number, number];
  bridge: GrowthBridgeResult;
  effG2: number;
  effG3: number;
  npvAt: (r: number, G?: number[]) => number;
  npv: (r: number) => number;
  npvF: (Fv: number, r: number) => number;
  irrF: (Fv: number) => number | null;
  pbF: (Fv: number) => number | null;
  tri: number | null;
  rows: MonthlyRow[];
  pb: number | null;
  gm: number;
  beCA: number;
  beVol: number;
  pm: number;
  sec: number;
  roi: number;
  van: number;
  a2b: number;
  a3b: number;
}

export type CheckSeverity = 1 | 2 | 3;

export interface AuditCheck {
  id: string;
  sev: CheckSeverity;
  title: string;
  msg: string;
  tab: number;
  where: string;
  tg: string[];
}

export interface ModelHealthCheck {
  id: string;
  label: string;
  ok: boolean;
  sev: CheckSeverity;
  penalty: number;
  detail: string;
  fix: string;
  tab: number;
  tg: string[];
}

export interface ModelHealthReport {
  score: number;
  grade: 'Solide' | 'À consolider' | 'Fragile';
  checks: ModelHealthCheck[];
  openCount: number;
}

export interface IrrDecomposition {
  triDisplayed: number | null;
  triCappedGrowth: number | null;
  triRamp70: number | null;
  triPrudent: number | null;
  deltaGrowth: number | null;
  deltaRamp: number | null;
  deltaInvestor: number | null;
  gapTotal: number | null;
  prudentG2: number;
  prudentG3: number;
  prudentRamp: number;
}

export interface RotationTargetRow {
  targetIrr: number;
  rotNeeded: number | null;
  annualRiceKg: number;
  annualNetAfterIr: number;
  deltaVsHs: number | null;
  deltaVsBs: number | null;
}

export interface ResolvedGhost {
  id: string;
  sev: CheckSeverity;
  title: string;
  idx: number;
}

export interface RateMap {
  EUR: number;
  USD: number;
}

export interface RateMeta {
  live: boolean;
  t: number | null;
  src: string;
  err: boolean;
  man?: boolean;
}

export interface JournalEntry {
  t: number;
  k?: string;
  a?: unknown;
  b?: unknown;
  n?: string;
  c?: number;
}

export interface HslTheme {
  h: number;
  s: number;
  l: number;
}

export interface HelpContext {
  p: FinanceState;
  X: FullAnalysis;
  b: ModelResult;
  cur: CurrencyCode;
  rate: RateMap;
}

export type HelpEntry = [
  match: RegExp | null,
  title: string,
  definition: string | ((c: HelpContext) => string),
  formula: string,
  example: string | ((c: HelpContext) => string),
  why: string
];

export interface SearchItem {
  ti: number;
  lb: string;
  vl: string;
  n: string;
}

export interface ExportTable {
  h: string[];
  rows: string[][];
}

export interface ExportImage {
  u: string;
  j: string;
  w: number;
  h: number;
  pw: number;
  ph: number;
}

export interface ExportSection {
  t: string;
  tb: ExportTable[];
  im: SVGSVGElement[];
  nt: string[];
  g?: boolean;
  chapter?: string;
  pageBreakBefore?: boolean;
  paragraphs?: string[];
  isCover?: boolean;
  isToc?: boolean;
  isSignature?: boolean;
  coverMeta?: {
    companyName: string;
    legalForm: string;
    title: string;
    date: string;
    version: string;
    objectText: string;
    requestedAmountText: string;
    identifiers: string;
    contact: string;
  };
  tocEntries?: { num: string; title: string; estPage?: number }[];
  signatureMeta?: {
    city: string;
    date: string;
    managerName: string;
    companyName: string;
  };
}

export interface RenderedExportSection {
  t: string;
  tb: ExportTable[];
  im: ExportImage[];
  nt: string[];
  g?: boolean;
  chapter?: string;
  pageBreakBefore?: boolean;
  paragraphs?: string[];
  isCover?: boolean;
  isToc?: boolean;
  isSignature?: boolean;
  coverMeta?: ExportSection['coverMeta'];
  tocEntries?: ExportSection['tocEntries'];
  signatureMeta?: ExportSection['signatureMeta'];
}

export interface ExportOptions {
  fmt: 'print' | 'xlsx' | 'docx' | 'pdf';
  name: string;
  title: string;
  paper: 'A4' | 'A3';
  land: boolean;
  mar: number;
  fit: boolean;
  date: boolean;
  hf: boolean;
  pn: boolean;
  color: string;
  font: string;
  scale: number;
  af: boolean;
  nf: boolean;
  os: boolean;
  logo: ExportImage | null;
  bg: string;
  tx: string;
  confidential?: boolean;
  draftWatermark?: boolean;
  dossierMode?: boolean;
  companyName?: string;
  docVersion?: string;
  chapterBreak?: boolean;
  signatureBlock?: boolean;
}

export interface ExportProfile {
  v: Record<string, string>;
  c: Record<string, boolean>;
  fmt: ExportOptions['fmt'];
  logo: ExportImage | null;
}

export interface BackupEnvelope {
  version: number;
  exportedAt: string;
  app: string;
  state: FinanceState;
}

export interface MigrationResult {
  state: FinanceState;
  versionFrom: number;
  migrated: boolean;
  notes: string[];
}

export interface ABSnapshot {
  name: string;
  savedAt: number;
  state: FinanceState;
}
