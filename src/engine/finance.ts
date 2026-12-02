import type {
  AuditCheck,
  CurrencyCode,
  FinanceState,
  FullAnalysis,
  ModelHealthCheck,
  ModelHealthReport,
  ModelResult,
  MonthlyRow,
  RateMap,
  SeasonMetrics,
} from '../types/finance';
import { cuText, d1, f0, fq, pc } from './currency';
import {
  buildBankDossierSections,
  computeBankStatements,
  createDefaultBankState,
  mergeBankState,
} from './bankDossier';

export const D: FinanceState = {
  hsM: 5,
  bsM: 7,
  hsRot: 2,
  bsRot: 2,
  hsPad: 800,
  bsPad: 1400,
  dec: 100,
  dock: 10,
  autreKg: 0,
  hsCarb: 1e6,
  bsCarb: 1e6,
  adm: 3e5,
  autreRot: 0,
  paddyKg: 17200,
  rend: 0.7,
  hsPrix: 2300,
  bsPrix: 3200,
  sous: 0,
  cf: [
    ['Chef projet', 14e5],
    ['Associé', 12e5],
    ['Commercial', 6e5],
    ['Terrain', 4e5],
    ['Aide 2', 6e5],
    ['Gardien', 4e5],
    ['Loyer', 12e5],
    ['Jirama', 8e4],
    ['Entretien véhicule', 3e6],
    ['Autre charge', 0],
  ],
  sacR: [
    [50, 1300],
    [60, 1700],
    [250, 1900],
  ],
  sacSel: 60,
  ir: 0.2,
  inv: 0.7,
  mat: 7e6,
  enr: 2e6,
  buf: 5e6,
  start: 'hs',
  camP: 12e7,
  camN: 1,
  cp: [4e7, 6e7, 8e7, 1e8, 15e7, 2e8],
  g2: 0.48,
  g3: 0.6,
  g2a: 0.98,
  r: 0.12,
  cli: 300,
  pR: -0.08,
  pP: -0.12,
  pA: 0.15,
  pRot: -1.0,
  oR: 0.025,
  oP: 0.05,
  oA: -0.05,
  oRot: 0.5,
  sr: [0.6, 0.625, 0.65, 0.675, 0.7, 0.725, 0.75],
  so: [1, 1.5, 2, 2.5],
  sv: [-0.1, -0.05, 0, 0.05, 0.1],
  sa: [-0.1, -0.05, 0, 0.05, 0.1],
  tr: 0.65,
  tro: 1,
  tdv: -0.1,
  tda: 0.1,
  i1: 4,
  i2: 6,
  lnP: 0.3,
  lnR: 0.18,
  lnN: 24,
  lnG: 3,
  sRup: 0.4,
  sGas: 0.5,
  sPer: 0.05,
  sCyc: 0.6,
  tvaTx: 0.2,
  tvaCa: 0,
  tvaCarb: 0.8,
  tvaSd: 1,
  tcR: 15,
  tcL: 35000,
  tcP: 180000,
  fxM: 0.8,
  fxS: 0.5,
  fxV: 0.15,
  ramp1: 1,
  bridgeLinked: true,
  g2Vol: 0.2,
  g2Px: 0.1,
  g2Fx: 0.1,
  g2Opt: -0.05,
  g2Ep: 0,
  g3Vol: 0.25,
  g3Px: 0.1,
  g3Fx: 0.15,
  g3Opt: -0.05,
  g3Ep: 0.2,
  bank: createDefaultBankState(),
};

export function cloneState(s: FinanceState): FinanceState {
  return structuredClone(s);
}

export function mergeS(o: Record<string, unknown>): FinanceState {
  const n = cloneState(D);
  const record = n as unknown as Record<string, unknown>;
  for (const k of Object.keys(D) as (keyof FinanceState)[]) {
    if (k === 'bank') {
      n.bank = mergeBankState(o.bank);
      continue;
    }
    if (
      k in o &&
      typeof o[k] === typeof D[k] &&
      Array.isArray(o[k]) === Array.isArray(D[k])
    ) {
      record[k] = o[k];
    }
  }
  return n;
}

export const EMP = /^(camP|hsCarb|bsCarb|cf\.8\.1)$/;

export const STEPS: [RegExp, number, number, number][] = [
  [/^(hs|bs)M$/, 1, 0, 12],
  [/^(hs|bs)Rot$/, 0.5, 0.5, 20],
  [/^camN$/, 1, 0, 20],
  [/^rend$/, 1, 0, 100],
  [/^(inv|soc)$/, 1, 0, 100],
  [/^[po][RPA]$/, 1, -100, 100],
  [/^[po]Rot$/, 0.5, -10, 10],
  [/^sr\./, 1, 0, 100],
  [/^so\./, 0.5, 0.5, 20],
  [/^s[va]\./, 1, -100, 100],
  [/^tr$/, 1, 0, 100],
  [/^tro$/, 0.5, 0.5, 20],
  [/^td[va]$/, 1, -100, 100],
  [/^g(2|3|2a)$/, 1, -100, 500],
  [/^ramp1$/, 5, 10, 150],
  [/^g[23](Vol|Px|Fx|Opt|Ep)$/, 1, -50, 200],
  [/^r$/, 1, 0, 100],
  [/^ir$/, 1, 0, 100],
  [/^i[12]$/, 1, 0, 1000],
  [/^lnP$/, 1, 0, 100],
  [/^lnR$/, 0.5, 0, 100],
  [/^ln[NG]$/, 1, 0, 36],
  [/^s(Rup|Cyc)$/, 5, 0, 100],
  [/^sGas$/, 5, 0, 200],
  [/^sPer$/, 1, 0, 25],
  [/^tva(Tx|Ca|Carb|Sd)$/, 5, 0, 100],
  [/^fx[MS]$/, 5, 0, 100],
  [/^fxV$/, 5, -50, 200],
  [/^bank\.dep(Mat|Cam)Years$/, 1, 1, 30],
  [/^bank\.dscrThreshold$/, 0.05, 0.5, 5],
];

export const stOf = (k: string) => STEPS.find((s) => s[0].test(k));

export function getVal(state: FinanceState, k: string): unknown {
  if (k === 'soc') return 1 - state.inv;
  return k.split('.').reduce<unknown>((o, x) => {
    if (o && typeof o === 'object') return (o as Record<string, unknown>)[x];
    return undefined;
  }, state);
}

export function setVal(state: FinanceState, k: string, v: unknown): FinanceState {
  const next = cloneState(state);
  if (k === 'soc') {
    next.inv = +(1 - Number(v)).toFixed(6);
    return next;
  }
  const parts = k.split('.');
  const last = parts.pop()!;
  let cur: unknown = next;
  for (const part of parts) {
    cur = (cur as Record<string, unknown>)[part];
  }
  (cur as Record<string, unknown>)[last] = v;
  return next;
}

export function sacN(p: FinanceState): [number, number] {
  const r = p.sacR.find((x) => x[0] == p.sacSel);
  return r && r[0] > 0
    ? [Math.ceil(p.paddyKg / r[0]), Math.ceil(p.paddyKg / r[0]) * r[1]]
    : [0, 0];
}

export function fxOf(p: FinanceState): number {
  return p.cf.reduce((a, x) => a + x[1], 0);
}

export interface ModelOverrides {
  rend?: number;
  dR?: number;
  dP?: number;
  dA?: number;
  rot?: number;
  dRot?: number;
}

export function M(p: FinanceState, o: ModelOverrides = {}): ModelResult {
  const rend = o.rend ?? p.rend + (o.dR || 0);
  const pv = 1 + (o.dP || 0);
  const pp = 1 + (o.dA || 0);
  const F = fxOf(p);
  const sac = sacN(p)[1];

  const seasons: Partial<Record<'hs' | 'bs', SeasonMetrics>> = {};
  let CA = 0;
  let V = 0;
  let fx = 0;
  let vol = 0;

  for (const s of ['hs', 'bs'] as const) {
    const rot = o.rot ?? Math.max(0.5, p[(s + 'Rot') as 'hsRot' | 'bsRot'] + (o.dRot || 0));
    const m = p[(s + 'M') as 'hsM' | 'bsM'];
    const pad = p[(s + 'Pad') as 'hsPad' | 'bsPad'] * pp;
    const kgc = pad + p.dec + p.dock + p.autreKg;
    const pk = p.paddyKg * kgc;
    const carb = p[(s + 'Carb') as 'hsCarb' | 'bsCarb'];
    const fr = carb + p.adm + sac + p.autreRot;
    const rc = pk + fr;

    const rice = p.paddyKg * rend;
    const prix = p[(s + 'Prix') as 'hsPrix' | 'bsPrix'] * pv;
    const rm = rice * prix;
    const sq = p.paddyKg * (1 - rend);
    const sm = sq * p.sous * pv;
    const ca = rm + sm;
    const ben = ca - rc;
    const mn = ben * rot - F;

    seasons[s] = {
      pad,
      kgc,
      pk,
      carb,
      sac,
      fr,
      rc,
      rice,
      prix,
      rm,
      sq,
      sm,
      ca,
      ben,
      rot,
      m,
      bm: ben * rot,
      mn,
      sn: mn * m,
      CA: ca * rot * m,
      V: rc * rot * m,
      rend,
      rmo: rice * rot,
      rse: rice * rot * m,
    };

    CA += ca * rot * m;
    V += rc * rot * m;
    fx += F * m;
    vol += rice * rot * m;
  }

  const mb = CA - V;
  const net = mb - fx;
  const irv = Math.max(0, net) * p.ir;
  const after = net - irv;

  return {
    CA,
    V,
    fx,
    vol,
    F,
    hs: seasons.hs!,
    bs: seasons.bs!,
    mb,
    net,
    irv,
    after,
  };
}

/**
 * Pont de croissance traçable A1 -> A2 -> A3.
 * - A1 (croisière) = M(p) à 100 %
 * - A1 (réalisé) = CA*ramp1 - V*ramp1 - fx (charges fixes constantes à 100 %)
 * - A2 = CA1*(1+Vol)*(1+Px)*(1+Ep) - V1*(1+Vol)*(1+Opt) - fx*(1+Fx)
 * - A3 = CA2*(1+Vol)*(1+Px)*(1+Ep) - V2*(1+Vol)*(1+Opt) - fx*(1+Fx)
 */
export function computeGrowthBridge(p: FinanceState, b: ModelResult) {
  const ramp1 = Math.max(0.1, Math.min(1.5, p.ramp1 ?? 1));

  const y1Cruising = {
    ca: b.CA,
    v: b.V,
    fx: b.fx,
    net: b.net,
    irv: b.irv,
    after: b.after,
    impliedGrowth: 0,
  };

  const ca1 = b.CA * ramp1;
  const v1 = b.V * ramp1;
  const net1 = ca1 - v1 - b.fx;
  const irv1 = Math.max(0, net1) * p.ir;
  const after1 = net1 - irv1;
  const y1Actual = {
    ca: ca1,
    v: v1,
    fx: b.fx,
    net: net1,
    irv: irv1,
    after: after1,
    impliedGrowth: 0,
  };

  const ca2 = b.CA * (1 + p.g2Vol) * (1 + p.g2Px) * (1 + p.g2Ep);
  const v2 = b.V * (1 + p.g2Vol) * (1 + p.g2Opt);
  const fx2 = b.fx * (1 + p.g2Fx);
  const net2 = ca2 - v2 - fx2;
  const irv2 = Math.max(0, net2) * p.ir;
  const after2 = net2 - irv2;
  const g2Bridge = b.after > 0 ? after2 / b.after - 1 : 0;

  const y2 = {
    ca: ca2,
    v: v2,
    fx: fx2,
    net: net2,
    irv: irv2,
    after: after2,
    impliedGrowth: g2Bridge,
  };

  const ca3 = ca2 * (1 + p.g3Vol) * (1 + p.g3Px) * (1 + p.g3Ep);
  const v3 = v2 * (1 + p.g3Vol) * (1 + p.g3Opt);
  const fx3 = fx2 * (1 + p.g3Fx);
  const net3 = ca3 - v3 - fx3;
  const irv3 = Math.max(0, net3) * p.ir;
  const after3 = net3 - irv3;
  const g3Bridge = after2 > 0 ? after3 / after2 - 1 : 0;

  const y3 = {
    ca: ca3,
    v: v3,
    fx: fx3,
    net: net3,
    irv: irv3,
    after: after3,
    impliedGrowth: g3Bridge,
  };

  return {
    y1Cruising,
    y1Actual,
    y2,
    y3,
    effG2: p.bridgeLinked ? g2Bridge : p.g2,
    effG3: p.bridgeLinked ? g3Bridge : p.g3,
  };
}

const FULL_CACHE = new Map<string, FullAnalysis>();
const FULL_CACHE_LIMIT = 64;

function fullUncached(p: FinanceState): FullAnalysis {
  const b = M(p);
  const ramp1 = Math.max(0.1, Math.min(1.5, p.ramp1 ?? 1));
  const fdr = (p.start === 'bs' ? b.bs.rc : b.hs.rc) + p.mat + p.enr;
  const cam = p.camP * p.camN;
  const F = Math.round((fdr + cam + p.buf) / 1e3) * 1e3;

  const bridge = computeGrowthBridge(p, b);
  const effG2 = bridge.effG2;
  const effG3 = bridge.effG3;

  const y1After = bridge.y1Actual.after;
  const g: [number, number, number] = p.bridgeLinked
    ? [y1After, bridge.y2.after, bridge.y3.after]
    : [y1After, y1After * (1 + p.g2), y1After * (1 + p.g2) * (1 + p.g3)];

  const a2b = p.bridgeLinked ? bridge.y2.net : bridge.y1Actual.net * (1 + p.g2);
  const a3b = p.bridgeLinked ? bridge.y3.net : a2b * (1 + p.g3);

  const npvAt = (r: number, G: number[] = g) =>
    -F + G.reduce((s, a, i) => s + a / (1 + r) ** (i + 1), 0);
  const npv = (r: number) => npvAt(r);
  const npvF = (Fv: number, r: number) =>
    -Fv + g.reduce((s, a, i) => s + a / (1 + r) ** (i + 1), 0);

  const irrF = (Fv: number): number | null => {
    if (npvF(Fv, 0) <= 0) return null;
    let lo = 0;
    let hi = 1e3;
    for (let i = 0; i < 300; i++) {
      const k = (lo + hi) / 2;
      if (npvF(Fv, k) > 0) lo = k;
      else hi = k;
    }
    return lo;
  };

  const tri = irrF(F);
  const rows: MonthlyRow[] = [];
  let c = -F;
  let pb: number | null = null;

  for (let m = 1; m <= 36; m++) {
    let per: string;
    let rb: number;
    let fw: number;
    const bsF = p.start === 'bs';
    const n1 = bsF ? p.bsM : p.hsM;
    if (m <= n1) {
      per = bsF ? 'BS' : 'HS';
      const bm = bsF ? b.bs.bm : b.hs.bm;
      rb = bm * ramp1 - b.F;
      fw = rb > 0 ? rb * (1 - p.ir) : rb;
    } else if (m <= 12) {
      per = bsF ? 'HS' : 'BS';
      const bm = bsF ? b.hs.bm : b.bs.bm;
      rb = bm * ramp1 - b.F;
      fw = rb > 0 ? rb * (1 - p.ir) : rb;
    } else if (m <= 24) {
      per = 'Année 2';
      rb = a2b / 12;
      fw = g[1] / 12;
    } else {
      per = 'Année 3';
      rb = a3b / 12;
      fw = g[2] / 12;
    }

    const pr = c;
    c += fw;
    let rec: number | null = null;
    if (pb === null && c >= 0) {
      pb = fw > 0 ? m - 1 + -pr / fw : m;
      rec = pb;
    }
    rows.push([m, per, rb, fw, c, rec]);
  }

  const pbF = (Fv: number): number | null => {
    let acc = -Fv;
    for (const x of rows) {
      const q = acc;
      acc += x[3];
      if (acc >= 0) return x[3] > 0 ? x[0] - 1 + -q / x[3] : x[0];
    }
    return null;
  };

  const gm = b.CA !== 0 ? b.mb / b.CA : 0;
  const beCA = gm > 0 ? b.fx / gm : Infinity;
  const pm = b.vol !== 0 ? b.CA / b.vol : 0;
  const beVol = pm !== 0 ? beCA / pm : Infinity;

  return {
    b,
    fdr,
    cam,
    F,
    g,
    bridge,
    effG2,
    effG3,
    npvAt,
    npv,
    npvF,
    irrF,
    pbF,
    tri,
    rows,
    pb,
    gm,
    beCA,
    beVol,
    pm,
    sec: b.vol !== 0 ? 1 - beVol / b.vol : 0,
    roi: F !== 0 ? g[0] / F : 0,
    van: npv(p.r),
    a2b,
    a3b,
  };
}

function modelCacheKey(p: FinanceState): string {
  const { bank: _bank, ...core } = p;
  return JSON.stringify(core);
}

export function full(p: FinanceState): FullAnalysis {
  const key = modelCacheKey(p);
  const hit = FULL_CACHE.get(key);
  if (hit) {
    // Refresh LRU position
    FULL_CACHE.delete(key);
    FULL_CACHE.set(key, hit);
    return hit;
  }
  const computed = fullUncached(p);
  FULL_CACHE.set(key, computed);
  if (FULL_CACHE.size > FULL_CACHE_LIMIT) {
    const oldest = FULL_CACHE.keys().next().value;
    if (oldest !== undefined) FULL_CACHE.delete(oldest);
  }
  return computed;
}

/** Calcule le TRI d'un flux [CF1, CF2, CF3] par rapport à l'investissement initial F (y compris TRI négatif > -95 %). */
export function solveIrr(F: number, flows: [number, number, number]): number | null {
  const npv = (k: number) => -F + flows.reduce((s, a, i) => s + a / (1 + k) ** (i + 1), 0);
  if (F <= 0 || flows.every((x) => x <= 0)) return null;
  let lo = -0.95;
  let hi = 1e3;
  if (npv(lo) <= 0) return null;
  if (npv(hi) >= 0) return hi;
  for (let i = 0; i < 200; i++) {
    const k = (lo + hi) / 2;
    if (npv(k) > 0) lo = k;
    else hi = k;
  }
  return lo;
}

/**
 * Décomposition du TRI affiché vers le TRI prudent :
 * 1) Croissance plafonnée à 20 % (A2) et 25 % (A3)
 * 2) Montée en charge A1 à 70 %
 * 3) Application de la part investisseur (p.inv)
 */
export function computeIrrDecomposition(p: FinanceState, X: FullAnalysis) {
  const prudentG2 = Math.min(X.effG2, 0.2);
  const prudentG3 = Math.min(X.effG3, 0.25);
  const prudentRamp = Math.min(p.ramp1 ?? 1, 0.7);

  const triDisplayed = X.tri;

  const cappedAnalysis = full({
    ...p,
    bridgeLinked: false,
    g2: prudentG2,
    g3: prudentG3,
  });
  const triCappedGrowth = cappedAnalysis.tri;

  const rampAnalysis = full({
    ...p,
    ramp1: prudentRamp,
    bridgeLinked: false,
    g2: prudentG2,
    g3: prudentG3,
  });
  const triRamp70 = rampAnalysis.tri;

  const invFlows: [number, number, number] = [
    rampAnalysis.g[0] * p.inv,
    rampAnalysis.g[1] * p.inv,
    rampAnalysis.g[2] * p.inv,
  ];
  const triPrudent = solveIrr(rampAnalysis.F, invFlows);

  return {
    triDisplayed,
    triCappedGrowth,
    triRamp70,
    triPrudent,
    deltaGrowth:
      triDisplayed !== null && triCappedGrowth !== null ? triCappedGrowth - triDisplayed : null,
    deltaRamp:
      triCappedGrowth !== null && triRamp70 !== null ? triRamp70 - triCappedGrowth : null,
    deltaInvestor: triRamp70 !== null && triPrudent !== null ? triPrudent - triRamp70 : null,
    gapTotal: triDisplayed !== null && triPrudent !== null ? triDisplayed - triPrudent : null,
    prudentG2,
    prudentG3,
    prudentRamp,
  };
}

/** Trouve le nombre uniforme de rotations/mois (HS et BS) nécessaire pour atteindre targetIrr. */
export function solveRotationsForTargetIrr(p: FinanceState, targetIrr: number): number | null {
  const evalTri = (rot: number) => full({ ...p, hsRot: rot, bsRot: rot }).tri;
  const loRot = 0.2;
  const hiRot = 20;
  const loTri = evalTri(loRot);
  const hiTri = evalTri(hiRot);
  if (hiTri === null || hiTri < targetIrr) return null;
  if (loTri !== null && loTri >= targetIrr) return loRot;
  let a = loRot;
  let b = hiRot;
  for (let i = 0; i < 60; i++) {
    const mid = (a + b) / 2;
    const t = evalTri(mid);
    if (t !== null && t >= targetIrr) b = mid;
    else a = mid;
  }
  return Math.ceil(b * 20) / 20;
}

export function computeRotationTargetsTable(p: FinanceState) {
  return [0.12, 0.25, 0.4].map((targetIrr) => {
    const rotNeeded = solveRotationsForTargetIrr(p, targetIrr);
    if (rotNeeded === null) {
      return {
        targetIrr,
        rotNeeded: null,
        annualRiceKg: 0,
        annualNetAfterIr: 0,
        deltaVsHs: null,
        deltaVsBs: null,
      };
    }
    const sim = full({ ...p, hsRot: rotNeeded, bsRot: rotNeeded });
    return {
      targetIrr,
      rotNeeded,
      annualRiceKg: sim.b.vol,
      annualNetAfterIr: sim.b.after,
      deltaVsHs: rotNeeded - p.hsRot,
      deltaVsBs: rotNeeded - p.bsRot,
    };
  });
}

export type ReverseLeverKey = 'prix' | 'paddy' | 'rot' | 'rend' | 'fx';

/** Solveur inverse : calcule la valeur d'un levier pour atteindre un TRI cible. */
export function solveReverseTargetIrr(
  p: FinanceState,
  targetIrr: number,
  lever: ReverseLeverKey
): { value: number | null; current: number; unit: 'pct' | 'rot' | 'ar' } {
  const makeState = (val: number): FinanceState => {
    if (lever === 'prix') {
      return { ...p, hsPrix: p.hsPrix * (1 + val), bsPrix: p.bsPrix * (1 + val) };
    }
    if (lever === 'paddy') {
      return { ...p, hsPad: p.hsPad * (1 + val), bsPad: p.bsPad * (1 + val) };
    }
    if (lever === 'rot') {
      return { ...p, hsRot: val, bsRot: val };
    }
    if (lever === 'rend') {
      return { ...p, rend: val };
    }
    return {
      ...p,
      cf: p.cf.map((x) => [x[0], Math.max(0, x[1] * (1 + val))]),
    };
  };

  // Range & direction (higher value => higher IRR for prix, rot, rend; lower value => higher IRR for paddy, fx)
  const spec: Record<
    ReverseLeverKey,
    { lo: number; hi: number; asc: boolean; cur: number; unit: 'pct' | 'rot' | 'ar' }
  > = {
    prix: { lo: -0.6, hi: 2.0, asc: true, cur: 0, unit: 'pct' },
    paddy: { lo: -0.7, hi: 1.5, asc: false, cur: 0, unit: 'pct' },
    rot: { lo: 0.2, hi: 15, asc: true, cur: (p.hsRot + p.bsRot) / 2, unit: 'rot' },
    rend: { lo: 0.45, hi: 0.9, asc: true, cur: p.rend, unit: 'pct' },
    fx: { lo: -0.9, hi: 2.0, asc: false, cur: 0, unit: 'pct' },
  };

  const s = spec[lever];
  const checkHigh = (x: number) => {
    const t = full(makeState(x)).tri;
    return t !== null && t >= targetIrr;
  };

  const bestEnd = s.asc ? s.hi : s.lo;
  const worstEnd = s.asc ? s.lo : s.hi;
  if (!checkHigh(bestEnd)) return { value: null, current: s.cur, unit: s.unit };
  if (checkHigh(worstEnd)) return { value: worstEnd, current: s.cur, unit: s.unit };

  let good = bestEnd;
  let bad = worstEnd;
  for (let i = 0; i < 65; i++) {
    const mid = (good + bad) / 2;
    if (checkHigh(mid)) good = mid;
    else bad = mid;
  }
  return { value: good, current: s.cur, unit: s.unit };
}

export function computeModelHealth(p: FinanceState, X: FullAnalysis): ModelHealthReport {
  const b = X.b;
  const sumMonths = p.hsM + p.bsM;
  const vanFormula =
    -X.F +
    X.g[0] / (1 + p.r) +
    X.g[1] / (1 + p.r) ** 2 +
    X.g[2] / (1 + p.r) ** 3;
  const vanDiff = Math.abs(X.van - vanFormula);
  const vanAtTri = X.tri !== null ? Math.abs(X.npv(X.tri)) : 0;
  const expectedF = Math.round((X.fdr + X.cam + p.buf) / 1e3) * 1e3;
  const fDiff = Math.abs(X.F - expectedF);
  const hasTruck = p.camN > 0;
  const ent = p.cf[8]?.[1] ?? 0;
  const truckOk = hasTruck
    ? p.camP > 0 && ent > 0 && p.hsCarb > 0 && p.bsCarb > 0
    : p.camP === 0 && ent === 0 && p.autreKg >= 200;

  const rotTargets = computeRotationTargetsTable(p);
  const rot12 = rotTargets.find((r) => Math.abs(r.targetIrr - 0.12) < 0.001)?.rotNeeded ?? null;
  const avgRot =
    sumMonths > 0 ? (p.hsRot * p.hsM + p.bsRot * p.bsM) / sumMonths : (p.hsRot + p.bsRot) / 2;
  const rotMinOk = rot12 === null ? false : avgRot >= rot12 && b.vol > X.beVol;

  const triNoTruck = full({ ...p, camN: 0, camP: 0 }).tri;
  const triTruckDeltaOk = !(
    (!hasTruck && X.tri !== null && X.tri > 1.5) ||
    (X.tri !== null && X.tri > 1.5)
  );

  const pbOk = X.pb !== null && X.pb >= 12;
  const seasonMarginOk = X.gm > 0 && b.hs.sn >= 0 && b.bs.sn >= 0;
  const bankCore = computeBankStatements(p, X);
  const bankBalanceOk = bankCore.fpBalanced && bankCore.balanceSheet.allBalanced;
  const missingDocsCount = bankCore.missingDocs.length;

  const items: ModelHealthCheck[] = [
    {
      id: 'hm_months',
      label: 'HS + BS = 12 mois',
      ok: sumMonths === 12,
      sev: 1,
      penalty: sumMonths === 12 ? 0 : 18,
      detail: `${p.hsM} mois HS + ${p.bsM} mois BS = ${sumMonths} mois`,
      fix: 'Ajustez HS et BS dans le Dashboard afin que la somme fasse exactement 12 mois.',
      tab: 0,
      tg: ['[data-k=hsM]', '[data-k=bsM]'],
    },
    {
      id: 'hm_van_sum',
      label: 'VAN = somme des flux actualisés',
      ok: vanDiff < 1,
      sev: 1,
      penalty: vanDiff < 1 ? 0 : 15,
      detail: vanDiff < 1 ? `Cohérence exacte (écart ${vanDiff.toFixed(2)} Ar)` : `Écart de ${fq(vanDiff)} Ar`,
      fix: 'Vérifiez le taux d’actualisation r et les flux A1–A3.',
      tab: 8,
      tg: ['[data-k=r]'],
    },
    {
      id: 'hm_van_tri',
      label: 'VAN au TRI proche de 0',
      ok: X.tri === null || vanAtTri < 500,
      sev: 2,
      penalty: X.tri === null || vanAtTri < 500 ? 0 : 10,
      detail:
        X.tri === null
          ? 'TRI non calculable (flux cumulés insuffisants)'
          : `VAN(${pc(X.tri)}) = ${fq(vanAtTri)} Ar`,
      fix: 'Si le TRI n’est pas convergent, vérifiez la positivité des flux A1–A3.',
      tab: 9,
      tg: ['@TRI'],
    },
    {
      id: 'hm_pb',
      label: 'Payback cohérent (12 à 36 mois)',
      ok: pbOk,
      sev: X.pb === null ? 2 : X.pb < 12 ? 2 : 3,
      penalty: pbOk ? 0 : 10,
      detail:
        X.pb === null
          ? 'Non récupéré sur 36 mois'
          : X.pb < 12
          ? `${d1(X.pb)} mois (< 12 mois : très rapide, vérifier ramp1/prix)`
          : `${d1(X.pb)} mois`,
      fix:
        X.pb === null
          ? 'Réduisez le fonds à lever ou améliorez les rotations / marges.'
          : 'Contrôlez la montée en charge A1 (ramp1) et le prix de vente HS.',
      tab: 6,
      tg: ['@Payback (mois, flux saisonniers)'],
    },
    {
      id: 'hm_fonds',
      label: 'Fonds à lever recalculé & buffer',
      ok: fDiff <= 1 && p.buf >= b.F,
      sev: fDiff > 1 ? 1 : 2,
      penalty: fDiff <= 1 && p.buf >= b.F ? 0 : fDiff > 1 ? 15 : 8,
      detail: `Fonds ${fq(X.F)} Ar · buffer ${d1(b.F > 0 ? p.buf / b.F : 0)} mois de CF`,
      fix: 'Maintenez un cash buffer au moins égal à 1 à 3 mois de charges fixes.',
      tab: 0,
      tg: ['[data-k=buf]'],
    },
    {
      id: 'hm_season',
      label: 'Marge par saison positive',
      ok: seasonMarginOk,
      sev: X.gm <= 0 ? 1 : 2,
      penalty: seasonMarginOk ? 0 : X.gm <= 0 ? 20 : 10,
      detail: `HS ${fq(b.hs.sn)} Ar · BS ${fq(b.bs.sn)} Ar`,
      fix: 'Ajustez prix de vente, prix paddy ou rotations sur la saison déficitaire.',
      tab: 0,
      tg: ['[data-k=hsPrix]', '[data-k=bsPrix]'],
    },
    {
      id: 'hm_truck',
      label: 'Part camion & coûts liés cohérents',
      ok: truckOk,
      sev: hasTruck && !(p.camP > 0) ? 1 : 2,
      penalty: truckOk ? 0 : 10,
      detail: hasTruck
        ? `${p.camN} camion(s) · entretien ${fq(ent)} Ar/mois`
        : `Sans camion · transport ${fq(p.autreKg)} Ar/kg`,
      fix: hasTruck
        ? 'Renseignez prix camion, entretien véhicule et carburant HS/BS.'
        : 'Sans camion, mettez entretien à 0 et ajoutez le transport dans Autre coût/kg.',
      tab: 2,
      tg: hasTruck ? ['[data-k=camP]', "[data-k='cf.8.1']"] : ['[data-k=autreKg]', "[data-k='cf.8.1']"],
    },
    {
      id: 'hm_rot',
      label: 'Rotations minimales (seuil & TRI 12 %)',
      ok: rotMinOk,
      sev: b.vol <= X.beVol ? 1 : 2,
      penalty: rotMinOk ? 0 : b.vol <= X.beVol ? 15 : 8,
      detail: `Moy. ${d1(avgRot)} rot/mois · seuil TRI 12 % : ${rot12 !== null ? d1(rot12) + ' rot/mois' : 'n/a'}`,
      fix: 'Augmentez le nombre de rotations/mois ou optimisez le coût variable par kg.',
      tab: 0,
      tg: ['[data-k=hsRot]', '[data-k=bsRot]'],
    },
    {
      id: 'hm_tri_cam',
      label: 'Crédibilité TRI avec / sans camion',
      ok: triTruckDeltaOk,
      sev: !hasTruck && X.tri !== null && X.tri > 1.5 ? 1 : 2,
      penalty: triTruckDeltaOk ? 0 : 12,
      detail: `Actuel : ${X.tri !== null ? pc(X.tri) : '—'} · Sans camion : ${triNoTruck !== null ? pc(triNoTruck) : '—'}`,
      fix: 'Appliquez le scénario prudent dans l’onglet TRI (ramp1 70 %, g2 ≤ 20 %, g3 ≤ 25 %).',
      tab: 9,
      tg: ['@TRI'],
    },
    {
      id: 'hm_bank_balance',
      label: 'Équilibre bancaire (Emplois=Ressources & Actif=Passif)',
      ok: bankBalanceOk,
      sev: 1,
      penalty: bankBalanceOk ? 0 : 15,
      detail: bankBalanceOk
        ? 'Plan de financement et bilans M0–A3 strictement équilibrés'
        : `Écart détecté (Plan : ${fq(bankCore.fpDiff)} Ar · Bilan : ${fq(bankCore.opening.diff)} Ar)`,
      fix: 'Rééquilibrez le plan de financement dans l’onglet Dossier banque.',
      tab: 18,
      tg: ['@@Plan de financement'],
    },
    {
      id: 'hm_bank_docs',
      label: 'Pièces justificatives du dossier banque',
      ok: missingDocsCount === 0,
      sev: 2,
      penalty: missingDocsCount === 0 ? 0 : 4,
      detail:
        missingDocsCount === 0
          ? '11 / 11 pièces cochées'
          : `${missingDocsCount} / ${bankCore.bank.docs.length} pièce(s) non cochée(s)`,
      fix: 'Cochez les pièces réunies dans Dossier banque › Pièces à joindre.',
      tab: 18,
      tg: ['@@Pièces à joindre'],
    },
  ];

  const totalPenalty = items.reduce((s, x) => s + (x.ok ? 0 : x.penalty), 0);
  const score = Math.max(0, Math.min(100, 100 - totalPenalty));
  const grade = score >= 80 ? 'Solide' : score >= 55 ? 'À consolider' : 'Fragile';

  return {
    score,
    grade,
    checks: items,
    openCount: items.filter((x) => !x.ok).length,
  };
}

export function checks(
  p: FinanceState,
  X: FullAnalysis,
  cur: CurrencyCode,
  rate: RateMap
): AuditCheck[] {
  const b = X.b;
  const L: AuditCheck[] = [];
  const f = (v: number) => f0(v, cur, rate);
  const A = (
    id: string,
    sev: 1 | 2 | 3,
    title: string,
    msg: string,
    tab: number,
    where: string,
    tg: string[]
  ) => L.push({ id, sev, title, msg: cuText(msg, cur, rate), tab, where, tg });
  const B = (v: string) => `<b>${v}</b>`;

  if (p.hsM + p.bsM !== 12) {
    A(
      'mois',
      1,
      'Le total des mois n’est pas 12',
      `Haute saison ${B(p.hsM + ' mois')} + basse saison ${B(p.bsM + ' mois')} = ${B(p.hsM + p.bsM + ' mois')} au lieu de 12. Le seuil de rentabilité, le payback et les projections sont faussés.`,
      0,
      'Dashboard › Haute / Basse saison › Nombre de mois',
      ['[data-k=hsM]', '[data-k=bsM]']
    );
  }

  if (!isFinite(X.beVol) || X.gm <= 0) {
    A(
      'marge',
      1,
      'Marge brute nulle ou négative',
      `La marge brute est de ${B(f(b.mb) + ' Ar')} pour ${B(f(b.CA) + ' Ar')} de chiffre d’affaires : le riz est vendu au prix coûtant ou en dessous. Le seuil de rentabilité n’existe pas. Revoyez les prix de vente et d’achat.`,
      0,
      'Dashboard › Compte de résultat › Marge brute',
      ['@Marge brute (avant charges fixes)']
    );
  }

  const hasTruck = p.camN > 0;
  const ent = p.cf[8]?.[1] ?? 0;
  const pl2 = p.camN > 1 ? 's' : '';
  const miss = [!(p.hsCarb > 0) && 'haute saison', !(p.bsCarb > 0) && 'basse saison'].filter(
    Boolean
  ) as string[];

  if (hasTruck) {
    if (!(p.camP > 0)) {
      A(
        'camP',
        1,
        'Prix du camion à renseigner',
        `Vous avez indiqué ${B(fq(p.camN) + ' camion' + pl2)} mais le prix unitaire est vide. Le prix du camion, l’entretien véhicule et le carburant par rotation sont dépendants : sans prix, le fonds à lever (${B(f(X.F) + ' Ar')}) est sous-estimé et les indicateurs sont faussés.`,
        0,
        'Dashboard › Investissement › Camion — prix unitaire',
        ['[data-k=camP]']
      );
    }
    if (!(ent > 0)) {
      A(
        'entret',
        1,
        'Entretien véhicule à renseigner',
        `Un camion est inclus : renseignez l’entretien véhicule dans les charges fixes par mois (actuellement vide). Sans lui, les charges fixes (${B(f(b.F) + ' Ar')} par mois) sont sous-estimées.`,
        0,
        'Dashboard › Charges fixes › Entretien véhicule',
        ["[data-k='cf.8.1']"]
      );
    }
    if (miss.length) {
      A(
        'carb',
        1,
        'Prix du carburant par rotation à renseigner',
        `Un camion est inclus : renseignez le carburant par rotation en ${B(miss.join(' et en '))}. Il est actuellement vide, donc le coût de chaque rotation est sous-estimé.`,
        0,
        'Dashboard › Coûts par rotation › Carburant',
        [
          ...(!(p.hsCarb > 0) ? ['[data-k=hsCarb]'] : []),
          ...(!(p.bsCarb > 0) ? ['[data-k=bsCarb]'] : []),
        ]
      );
    }
  } else {
    if (p.camP > 0) {
      A(
        'camN0',
        3,
        'Camion exclu du calcul',
        `Un prix de camion (${B(f(p.camP) + ' Ar')}) est saisi mais le nombre est à 0 : aucun camion n’est financé. Mettez le nombre à 1 pour l’inclure.`,
        0,
        'Dashboard › Investissement › Camion — nombre',
        ['[data-k=camN]']
      );
    }
    if (ent > 0) {
      A(
        'sansEnt',
        2,
        'Sans camion : supprimer l’entretien véhicule',
        `Aucun camion n’est inclus, mais les charges fixes contiennent encore ${B(f(ent) + ' Ar')} par mois d’entretien véhicule (${f(ent * 12)} Ar par an). Supprimez cette ligne (mettez-la à 0).`,
        0,
        'Dashboard › Charges fixes › Entretien véhicule',
        ["[data-k='cf.8.1']"]
      );
    }
    if (p.hsCarb === D.hsCarb || p.bsCarb === D.bsCarb) {
      A(
        'sansCarb',
        2,
        'Sans camion : ajuster le carburant par rotation',
        `Le carburant reste valable, mais il ne sert plus qu’à la livraison chez les clients : son coût n’est pas le même qu’avec un camion (actuellement ${B(f(p.hsCarb) + ' Ar')} en haute saison et ${B(f(p.bsCarb) + ' Ar')} en basse saison). Ajustez-le ; ce point disparaît dès que vous modifiez le montant.`,
        0,
        'Dashboard › Coûts par rotation › Carburant',
        ['[data-k=hsCarb]', '[data-k=bsCarb]']
      );
    }
    if (!(p.autreKg >= 200)) {
      A(
        'transp',
        2,
        'Sans camion : ajouter le transport dans les autres coûts',
        `La marchandise ne se déplace pas seule. Ajoutez le prix du transport, de base ${B('{{M:200}} Ar/kg')}, dans « Autre coût / kg » (actuellement ${B(f(p.autreKg) + ' Ar/kg')}). Sur ${fq(p.paddyKg)} kg de paddy, cela représente environ ${B(f(200 * p.paddyKg) + ' Ar')} par rotation.`,
        0,
        'Dashboard › Coûts par kg de paddy › Autre coût / kg',
        ['[data-k=autreKg]']
      );
    }
  }

  if (p.buf < b.F) {
    A(
      'buf',
      2,
      'Cash buffer inférieur à un mois de charges fixes',
      `Le cash buffer, réserve mise de côté dès le début pour payer les employés et les frais en cas de retard de paiement ou de commande, est de ${B(f(p.buf) + ' Ar')}. Il ne couvre que ${B(d1(b.F > 0 ? p.buf / b.F : 0) + ' mois')} de charges fixes (${f(b.F)} Ar par mois).`,
      0,
      'Dashboard › Investissement › Cash buffer',
      ['[data-k=buf]']
    );
  }

  const neg = [
    b.hs.sn < 0 && 'haute saison (' + f(b.hs.sn) + ' Ar)',
    b.bs.sn < 0 && 'basse saison (' + f(b.bs.sn) + ' Ar)',
  ].filter(Boolean) as string[];
  if (neg.length) {
    A(
      'saison',
      2,
      'Une saison est déficitaire',
      `Résultat en perte : ${B(neg.join(' et '))}. Les charges fixes (${f(b.F)} Ar par mois) sont payées toute l’année, même quand les ventes sont faibles.`,
      0,
      'Dashboard › Compte de résultat › Bénéfice net avant IR',
      ['@Bénéfice net avant IR']
    );
  }

  if (X.pb === null) {
    A(
      'payback',
      2,
      'Capital non récupéré en 36 mois',
      `Le fonds investi est de ${B(f(X.F) + ' Ar')}. Après 36 mois, la trésorerie cumulée est encore de ${B(f(X.rows[35][4]) + ' Ar')} (négatif = capital pas encore revenu).`,
      6,
      'Payback Period › Payback (mois)',
      ['@Payback (mois, flux saisonniers)']
    );
  } else if (X.pb < 12) {
    A(
      'pbFast',
      2,
      'Payback inférieur à 12 mois',
      `Récupération en ${B(d1(X.pb) + ' mois')} : un retour sous 12 mois est exceptionnellement rapide en négoce/transformation. Vérifiez la montée en charge A1 (${pc(p.ramp1 ?? 1)}) et les prix de vente.`,
      6,
      'Payback Period › Payback (mois)',
      ['@Payback (mois, flux saisonniers)']
    );
  }

  if (Math.max(X.effG2, X.effG3) > 0.3) {
    A(
      'croiss',
      2,
      'Croissance supposée très élevée',
      `Croissance nette effective de ${B(pc(X.effG2))} en année 2 et ${B(pc(X.effG3))} en année 3, supérieure au plafond prudent (+20 % / +25 %). Cette hypothèse gonfle la VAN et le TRI.`,
      7,
      'Projection (CF) › Pont de croissance',
      p.bridgeLinked ? ['[data-k=g2Vol]', '[data-k=g3Vol]'] : ['[data-k=g2]', '[data-k=g3]']
    );
  }

  // Volume growth without sufficient funds / capacity / working capital
  const volGrowth = Math.max(p.g2Vol ?? 0, p.g3Vol ?? 0);
  if (volGrowth > 0.15 && (!hasTruck || p.buf < b.F * 2 || X.fdr < b.hs.rc)) {
    const reasons = [
      !hasTruck && 'aucun camion financé (capacité logistique limitée)',
      p.buf < b.F * 2 && `tampon de trésorerie < 2 mois de CF (${f(p.buf)} Ar)`,
      X.fdr < b.hs.rc && 'fonds de roulement de démarrage inférieur à 1 rotation HS',
    ].filter(Boolean) as string[];
    if (reasons.length) {
      A(
        'volCap',
        2,
        'Croissance en volume sans capacité ou BFR suffisant',
        `Vous projetez jusqu’à ${B(pc(volGrowth))} d’expansion en volume, mais : ${B(reasons.join(' ; '))}.`,
        7,
        'Projection (CF) › Justification & capacité',
        ['[data-k=g2Vol]', '[data-k=buf]', '[data-k=camN]']
      );
    }
  }

  if (p.rend > 0.68) {
    const d = b.CA - M(p, { rend: p.rend - 0.01 }).CA;
    A(
      'rend',
      2,
      'Rendement paddy → riz à confirmer',
      `Rendement de ${B(pc(p.rend))} : ${fq(p.rend * 100)} kg de riz pour 100 kg de paddy. À confirmer par un test de décorticage : chaque point en moins retire environ ${B(f(d) + ' Ar')} de chiffre d’affaires par an.`,
      0,
      'Dashboard › Achat › Rendement paddy → riz',
      ['[data-k=rend]']
    );
  }

  if (p.r < 0.15) {
    A(
      'taux',
      2,
      'Taux d’actualisation faible',
      `Taux de ${B(pc(p.r))} : faible pour un projet à risque. À 25 %, la VAN serait de ${B(f(X.npv(0.25)) + ' Ar')} au lieu de ${B(f(X.van) + ' Ar')}.`,
      8,
      'VAN › Taux d’actualisation',
      ['[data-k=r]']
    );
  }

  if (p.ir <= 0 || p.ir > 0.5) {
    A(
      'ir',
      2,
      'Taux d’IR inhabituel',
      `Taux d’IR de ${B(pc(p.ir))} : valeur inhabituelle, vérifiez la saisie.`,
      0,
      'Dashboard › Compte de résultat › Taux d’IR',
      ['[data-k=ir]']
    );
  }

  // 3-tier TRI credibility check + sans camion > 150 % check
  if (X.tri !== null) {
    if (!hasTruck && X.tri > 1.5) {
      A(
        'triNoTruck',
        1,
        'TRI > 150 % sans camion',
        `Sans camion dans l’investissement, le dénominateur (${B(f(X.F) + ' Ar')}) est fortement réduit et propulse le TRI à ${B(pc(X.tri))}. Vérifiez l’intégration des coûts de transport tiers et appliquez le TRI prudent.`,
        9,
        'TRI › Comparatif & proposition prudente',
        ['@TRI']
      );
    } else if (X.tri > 1.5) {
      A(
        'tri',
        1,
        'TRI critique (> 150 %)',
        `TRI affiché de ${B(pc(X.tri))} : niveau critique peu défendable face à un comité d’investissement. Utilisez « Appliquer la proposition » dans l’onglet TRI.`,
        9,
        'TRI › Résultat',
        ['@TRI']
      );
    } else if (X.tri > 0.75) {
      A(
        'tri',
        2,
        'TRI important (> 75 %)',
        `TRI affiché de ${B(pc(X.tri))} : hypothèses très favorables. Comparez avec le TRI prudent dans l’onglet TRI.`,
        9,
        'TRI › Résultat',
        ['@TRI']
      );
    } else if (X.tri > 0.4) {
      A(
        'tri',
        3,
        'TRI à surveiller (> 40 %)',
        `TRI affiché de ${B(pc(X.tri))} : supérieur à 40 % (taux exigé : ${pc(p.r)}). Documentez la montée en charge et la justification de croissance.`,
        9,
        'TRI › Résultat',
        ['@TRI']
      );
    }
  }

  // Rotations approaching / below TRI thresholds (12%, 25%, 40%)
  const rotTable = computeRotationTargetsTable(p);
  const avgRot =
    p.hsM + p.bsM > 0 ? (p.hsRot * p.hsM + p.bsRot * p.bsM) / (p.hsM + p.bsM) : p.hsRot;
  const nearThresh = rotTable.find(
    (row) => row.rotNeeded !== null && Math.abs(avgRot - row.rotNeeded) <= 0.3
  );
  const r12 = rotTable[0]?.rotNeeded ?? null;
  if (r12 !== null && avgRot < r12) {
    A(
      'rotThresh',
      2,
      'Rotations sous le seuil TRI 12 %',
      `Moyenne actuelle de ${B(d1(avgRot) + ' rot/mois')}, inférieure au minimum requis (${B(d1(r12) + ' rot/mois')}) pour atteindre 12 % de TRI.`,
      12,
      'Monte Carlo › Seuils de rotations',
      ['[data-k=hsRot]', '[data-k=bsRot]']
    );
  } else if (nearThresh && nearThresh.rotNeeded !== null) {
    A(
      'rotThresh',
      3,
      `Rotations proches du seuil TRI ${pc(nearThresh.targetIrr)}`,
      `Moyenne de ${B(d1(avgRot) + ' rot/mois')} très proche du seuil de ${B(d1(nearThresh.rotNeeded) + ' rot/mois')} (TRI ${pc(nearThresh.targetIrr)}). Une baisse mineure de cadence réduit nettement le TRI.`,
      12,
      'Monte Carlo › Seuils de rotations',
      ['[data-k=hsRot]', '[data-k=bsRot]']
    );
  }

  if (isFinite(X.sec) && X.sec < 0.2) {
    A(
      'secu',
      2,
      'Marge de sécurité faible',
      X.sec < 0
        ? `Les ventes prévues (${B(fq(b.vol) + ' kg')} par an) sont déjà sous le seuil de rentabilité (${B(fq(X.beVol) + ' kg')}) : le projet est en perte.`
        : `Marge de sécurité de ${B(pc(X.sec))} : si les ventes baissent de plus de ${B(fq(b.vol - X.beVol) + ' kg')} de riz par an (sur ${fq(b.vol)} kg prévus), le projet passe en perte.`,
      5,
      'Break-Even › Marge de sécurité',
      ['@Marge de sécurité']
    );
  }

  if (p.inv < 1) {
    A(
      'inv',
      3,
      'ROI, VAN et TRI calculés sur 100 % du bénéfice',
      `Avec une part investisseur de ${B(pc(p.inv))} (société : ${pc(1 - p.inv)}), le ROI de l’investisseur est d’environ ${B(pc(X.roi * p.inv))} au lieu de ${pc(X.roi)}.`,
      0,
      'Dashboard › Compte de résultat › Part Investisseur',
      ['[data-k=inv]', '[data-k=soc]']
    );
  }

  const bankCore = computeBankStatements(p, X, cur, rate);
  if (!bankCore.fpBalanced || !bankCore.balanceSheet.allBalanced) {
    A(
      'bankBalance',
      1,
      'Déséquilibre Plan de financement ou Bilan (export bancaire bloqué)',
      `Écart Emplois/Ressources : ${B(f(bankCore.fpDiff) + ' Ar')} · écart bilan ouverture : ${B(f(bankCore.opening.diff) + ' Ar')}. L’export du dossier banque est bloqué tant que l’équilibre n’est pas rétabli.`,
      18,
      'Dossier banque › Plan de financement & Bilans',
      ['@@Plan de financement']
    );
  }
  if (bankCore.missingDocs.length > 0) {
    A(
      'bankDocs',
      2,
      `Pièces justificatives manquantes (${bankCore.missingDocs.length}/${bankCore.bank.docs.length})`,
      `Pièces non cochées pour le dossier banque : ${B(
        bankCore.missingDocs
          .slice(0, 4)
          .map((d) => d.label)
          .join(', ') + (bankCore.missingDocs.length > 4 ? '…' : '')
      )}.`,
      18,
      'Dossier banque › Pièces à joindre',
      ['@@Pièces à joindre']
    );
  }
  if (bankCore.missingMandatoryFields.length > 0) {
    A(
      'bankIdentity',
      2,
      `Champs obligatoires du dossier banque à renseigner (${bankCore.missingMandatoryFields.length})`,
      `Mentions manquantes : ${B(
        bankCore.missingMandatoryFields
          .slice(0, 4)
          .map((fld) => fld.label)
          .join(', ') + (bankCore.missingMandatoryFields.length > 4 ? '…' : '')
      )}.`,
      18,
      'Dossier banque › Identité & Textes',
      ['@@Identité']
    );
  }

  A(
    'modele',
    3,
    'Éléments non modélisés',
    'TVA, charges sociales et amortissement du matériel et du camion (avec sa valeur de revente) ne sont pas dans le calcul.',
    0,
    'Dashboard › Charges fixes',
    ['@@Charges fixes']
  );

  return L;
}

function mulb(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface MonteCarloResult {
  V: number[];
  pV: number;
  pA: number;
  pLoss: number;
  pTriBelow: number;
  v: [number | null, number | null, number | null];
  t: [number | null, number | null, number | null];
  nt: number;
  tInv: [number | null, number | null, number | null];
  pInvTriBelow: number;
  ntInv: number;
}

let MCK = '';
let MCV: MonteCarloResult | null = null;

export function mcRun(p: FinanceState): MonteCarloResult {
  const k = modelCacheKey(p);
  if (k === MCK && MCV) return MCV;
  const rn = mulb(12345);
  const u = (a: number, b: number) => a + ((b - a) * (rn() + rn())) / 2;
  const V: number[] = [];
  const T: number[] = [];
  const TInv: number[] = [];
  const A: number[] = [];
  let triBelowCount = 0;
  let invTriBelowCount = 0;

  for (let i = 0; i < 1000; i++) {
    const dR = u(p.pR, p.oR);
    const dP = u(p.pP, p.oP);
    const dA = u(p.pA, p.oA);
    const dT = u(p.pRot, p.oRot);
    const Y = full({
      ...p,
      rend: Math.min(1, Math.max(0, p.rend + dR)),
      hsPrix: p.hsPrix * (1 + dP),
      bsPrix: p.bsPrix * (1 + dP),
      hsPad: p.hsPad * (1 + dA),
      bsPad: p.bsPad * (1 + dA),
      hsRot: Math.max(0.5, p.hsRot + dT),
      bsRot: Math.max(0.5, p.bsRot + dT),
    });
    V.push(Y.van);
    A.push(Y.b.after);
    if (Y.tri !== null) T.push(Y.tri);
    if (Y.tri === null || Y.tri < p.r) triBelowCount++;

    // TRI investisseur à 70 %
    const t70 = solveIrr(Y.F, [Y.g[0] * 0.7, Y.g[1] * 0.7, Y.g[2] * 0.7]);
    if (t70 !== null) TInv.push(t70);
    if (t70 === null || t70 < p.r) invTriBelowCount++;
  }

  const q = (arr: number[], x: number): number | null => {
    const z = [...arr].sort((m, n) => m - n);
    return z.length ? z[Math.min(z.length - 1, Math.floor(x * z.length))] : null;
  };

  MCK = k;
  MCV = {
    V,
    pV: V.filter((x) => x > 0).length / 1000,
    pA: A.filter((x) => x > 0).length / 1000,
    pLoss: A.filter((x) => x <= 0).length / 1000,
    pTriBelow: triBelowCount / 1000,
    v: [q(V, 0.1), q(V, 0.5), q(V, 0.9)],
    t: [q(T, 0.1), q(T, 0.5), q(T, 0.9)],
    nt: T.length,
    tInv: [q(TInv, 0.1), q(TInv, 0.5), q(TInv, 0.9)],
    pInvTriBelow: invTriBelowCount / 1000,
    ntInv: TInv.length,
  };
  return MCV;
}

export function buildDossierHtml(
  p: FinanceState,
  X: FullAnalysis,
  cur: CurrencyCode = 'AR',
  rate: RateMap = { EUR: 4890, USD: 4260 }
): string {
  const esc = (s: string) =>
    String(s)
      .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] || c))
      .replace(
        /\[À RENSEIGNER\s*:[^\]]+\]/g,
        (m) =>
          `<mark style="background:#fef3c7;border:1px solid #d97706;padding:1px 4px;border-radius:3px;color:#92400e;font-weight:700">${m}</mark>`
      );

  const sections = buildBankDossierSections(p, X, cur, rate);
  const T = (h: string[], rw: string[][]) =>
    `<table border="1" cellspacing="0" cellpadding="5" style="border-collapse:collapse;width:100%;font-size:12px;margin:6px 0 10px"><tr>${h
      .map((x) => `<th style="background:#e4eee8;text-align:left">${esc(x)}</th>`)
      .join('')}</tr>${rw
      .map((x) => `<tr>${x.map((y) => `<td>${esc(y)}</td>`).join('')}</tr>`)
      .join('')}</table>`;

  const body = sections
    .map((s) => {
      const paras = (s.paragraphs || [])
        .map((para) => `<p style="margin:4px 0 8px;line-height:1.5">${esc(para)}</p>`)
        .join('');
      const tables = s.tb.map((tb) => T(tb.h, tb.rows)).join('');
      const notes = s.nt
        .map((note) => `<p style="font-size:11px;color:#526173;margin:3px 0">${esc(note)}</p>`)
        .join('');
      return `<section><h2>${esc(s.t)}</h2>${paras}${tables}${notes}</section>`;
    })
    .join('');

  const company = p.bank?.companyName?.trim() || 'JC-GS SARL';
  return `<h1>${esc(company)} — Dossier de crédit bancaire</h1>${body}`;
}

export function recoData(p: FinanceState, X: FullAnalysis) {
  const fc = X.b.F;
  const rec = Math.ceil((fc * 3) / 1e6) * 1e6;
  return {
    X,
    fc,
    rec,
    ok: p.buf >= rec,
    F: Math.round((X.fdr + X.cam + rec) / 1e3) * 1e3,
  };
}

export const LBL: Record<string, string> = {
  hsM: 'Haute saison : mois',
  bsM: 'Basse saison : mois',
  hsRot: 'Haute saison : rotations/mois',
  bsRot: 'Basse saison : rotations/mois',
  hsPad: 'Prix du paddy HS',
  bsPad: 'Prix du paddy BS',
  paddyKg: 'Paddy par rotation (kg)',
  rend: 'Rendement paddy → riz',
  hsPrix: 'Prix de vente du riz HS',
  bsPrix: 'Prix de vente du riz BS',
  dec: 'Décorticage (Ar/kg)',
  dock: 'Docker (Ar/kg)',
  hsCarb: 'Carburant HS (par rotation)',
  bsCarb: 'Carburant BS (par rotation)',
  adm: 'Frais admin (par rotation)',
  buf: 'Tampon de trésorerie',
  mat: 'Matériel',
  enr: 'Enregistrement',
  camP: 'Prix du camion',
  camN: 'Nombre de camions',
  inv: 'Part investisseur',
  ir: 'Impôt sur le résultat',
  r: 'Taux d’actualisation',
  sacSel: 'Sac choisi (kg)',
  start: 'Saison de démarrage',
  lnP: 'Prêt : part financée',
  lnR: 'Prêt : taux',
  lnN: 'Prêt : durée (mois)',
  lnG: 'Prêt : différé (mois)',
  g2: 'Croissance année 2',
  g3: 'Croissance année 3',
  sous: 'Sous-produits (Ar/kg)',
  tvaTx: 'TVA : taux',
  tvaCa: 'TVA : part du CA taxable',
  tvaCarb: 'TVA : carburant déductible',
  tvaSd: 'TVA : sacs et décorticage',
  tcR: 'Ristourne communale (Ar/kg)',
  tcL: 'Laissez-passer (Ar/rotation)',
  tcP: 'IFPB et patente (Ar/mois)',
  fxM: 'Change : matériel importé',
  fxS: 'Change : sacs importés',
  fxV: 'Change : dépréciation testée',
  ramp1: 'Montée en charge année 1 (%)',
  bridgeLinked: 'Lier g2/g3 au pont de croissance',
  g2Vol: 'Pont A2 : volume',
  g2Px: 'Pont A2 : prix de vente',
  g2Fx: 'Pont A2 : charges fixes',
  g2Opt: 'Pont A2 : optimisation coûts',
  g2Ep: 'Pont A2 : diversification épices',
  g3Vol: 'Pont A3 : volume',
  g3Px: 'Pont A3 : prix de vente',
  g3Fx: 'Pont A3 : charges fixes',
  g3Opt: 'Pont A3 : optimisation coûts',
  g3Ep: 'Pont A3 : diversification épices',
  'bank.companyName': 'Dossier : nom société',
  'bank.legalForm': 'Dossier : forme juridique',
  'bank.shareCapital': 'Dossier : capital social',
  'bank.nif': 'Dossier : NIF',
  'bank.stat': 'Dossier : STAT',
  'bank.rcs': 'Dossier : RCS',
  'bank.address': 'Dossier : adresse',
  'bank.managerName': 'Dossier : gérant',
  'bank.phone': 'Dossier : téléphone',
  'bank.email': 'Dossier : email',
  'bank.depMatYears': 'Amortissement matériel (ans)',
  'bank.depCamYears': 'Amortissement camion (ans)',
  'bank.dscrThreshold': 'Seuil DSCR banque',
  'bank.otherResources': 'Autres ressources',
};

export const PCTK =
  /^(rend|inv|ir|g2|g3|g2a|ramp1|g[23](Vol|Px|Fx|Opt|Ep)|r|tr|[po][RPA]|lnP|lnR|tva(Tx|Ca|Carb|Sd)|fx[MS]|fxV|sRup|sGas|sPer|sCyc)$/;

export function lbl(k: string, state: FinanceState): string {
  const m = k.match(/^cf\.(\d+)\.1$/);
  if (m && state.cf[+m[1]]) return state.cf[+m[1]][0] + ' (par mois)';
  return LBL[k] || k;
}

export function fv(k: string, v: unknown): string {
  if (typeof v !== 'number') return String(v);
  if (PCTK.test(k)) return pc(v);
  if (Math.abs(v) < 10) return v.toLocaleString('fr-FR', { maximumFractionDigits: 3 });
  return fq(v);
}

export function flatState(
  o: unknown,
  p = '',
  a: Record<string, unknown> = {}
): Record<string, unknown> {
  if (o && typeof o === 'object') {
    for (const k of Object.keys(o)) {
      flatState((o as Record<string, unknown>)[k], p ? p + '.' + k : k, a);
    }
  } else {
    a[p] = o;
  }
  return a;
}

export interface TabDefinition {
  id: string;
  label: string;
  group: 'Pilotage' | 'Analyse & Scénarios' | 'Rentabilité & Flux' | 'Financement & Risques' | 'Traçabilité';
  icon: string;
}

export const TABS: TabDefinition[] = [
  { id: 'dash', label: 'Dashboard', group: 'Pilotage', icon: 'dash' },
  { id: 'depart', label: 'Démarrage', group: 'Pilotage', icon: 'flag' },
  { id: 'camion', label: 'Camion', group: 'Pilotage', icon: 'truck' },
  { id: 'scen', label: 'Scénarios', group: 'Analyse & Scénarios', icon: 'scen' },
  { id: 'sens', label: 'Sensibilité', group: 'Analyse & Scénarios', icon: 'sens' },
  { id: 'be', label: 'Break-Even', group: 'Rentabilité & Flux', icon: 'be' },
  { id: 'pay', label: 'Payback Period', group: 'Rentabilité & Flux', icon: 'pay' },
  { id: 'proj', label: 'Projection (CF)', group: 'Rentabilité & Flux', icon: 'proj' },
  { id: 'van', label: 'VAN', group: 'Rentabilité & Flux', icon: 'van' },
  { id: 'tri', label: 'TRI', group: 'Rentabilité & Flux', icon: 'tri' },
  { id: 'pret', label: 'Prêt', group: 'Financement & Risques', icon: 'bank' },
  { id: 'stress', label: 'Stress test', group: 'Analyse & Scénarios', icon: 'bolt' },
  { id: 'mc', label: 'Monte Carlo', group: 'Analyse & Scénarios', icon: 'delta' },
  { id: 'alr', label: 'Alertes', group: 'Financement & Risques', icon: 'flag' },
  { id: 'sai', label: 'Saisonnalité', group: 'Financement & Risques', icon: 'wheat' },
  { id: 'tva', label: 'TVA & taxes', group: 'Financement & Risques', icon: 'table' },
  { id: 'fxr', label: 'Risque de change', group: 'Financement & Risques', icon: 'bars' },
  { id: 'jrn', label: 'Journal', group: 'Traçabilité', icon: 'info' },
  { id: 'dossier', label: 'Dossier banque', group: 'Financement & Risques', icon: 'file' },
];

export function computeLoan(p: FinanceState, X: FullAnalysis) {
  const F = X.F;
  const L = Math.round((F * p.lnP) / 1e3) * 1e3;
  const i = p.lnR / 12;
  const n = Math.max(1, Math.round(p.lnN));
  const g = Math.min(n - 1, Math.max(0, Math.round(p.lnG)));
  const k = n - g;
  const A = L > 0 ? (i > 0 ? (L * i) / (1 - (1 + i) ** -k) : L / k) : 0;
  const eq = F - L;
  const rw: {
    m: number;
    it: number;
    pp: number;
    sv: number;
    bal: number;
    fw: number;
    net: number;
    c: number;
    rec: number | null;
  }[] = [];
  let bal = L;
  let c = -eq;
  let pb: number | null = null;
  let ti = 0;
  let neg = 0;
  let minc = c;
  let minm = 0;

  for (let m = 1; m <= 36; m++) {
    const it = m <= n ? bal * i : 0;
    const pp = m <= g || m > n ? 0 : A - it;
    const sv = it + pp;
    bal -= pp;
    const fw = X.rows[m - 1][3];
    const net = fw - sv;
    const q = c;
    c += net;
    ti += it;
    if (net < 0) neg++;
    if (c < minc) {
      minc = c;
      minm = m;
    }
    let rec: number | null = null;
    if (pb === null && c >= 0) {
      pb = net > 0 ? m - 1 + -q / net : m;
      rec = pb;
    }
    rw.push({ m, it, pp, sv, bal, fw, net, c, rec });
  }

  const sm = (a: 'sv' | 'fw', y: number) =>
    rw.slice(y * 12, y * 12 + 12).reduce((s, x) => s + x[a], 0);
  const ys = [0, 1, 2].map((y) => sm('sv', y));
  const yf = [0, 1, 2].map((y) => sm('fw', y));
  const cf = [-eq, X.g[0] - ys[0], X.g[1] - ys[1], X.g[2] - ys[2]];
  const npvE = (q: number) => cf.reduce((a, x, j) => a + x / (1 + q) ** j, 0);
  const vanE = npvE(p.r);
  let triE: number | null = null;
  if (eq > 0 && npvE(0) > 0) {
    let lo = 0;
    let hi = 1e3;
    for (let j = 0; j < 300; j++) {
      const q = (lo + hi) / 2;
      if (npvE(q) > 0) lo = q;
      else hi = q;
    }
    triE = lo;
  }

  return { F, L, i, n, g, k, A, eq, rw, pb, ti, neg, minc, minm, ys, yf, vanE, triE };
}
