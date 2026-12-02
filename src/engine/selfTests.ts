import {
  D,
  cloneState,
  computeIrrDecomposition,
  computeModelHealth,
  computeRotationTargetsTable,
  full,
  mcRun,
  solveIrr,
  solveReverseTargetIrr,
} from './finance';
import { computeBankDossier } from './bankDossier';
import { BACKUP_VERSION, migrateBackup } from './migration';

export interface SelfTestResult {
  id: string;
  name: string;
  expected: string;
  actual: string;
  pass: boolean;
}

export interface SelfTestSummary {
  passed: number;
  failed: number;
  total: number;
  results: SelfTestResult[];
  ranAt: number;
}

/**
 * Tests unitaires automatiques des moteurs financiers :
 * - VAN (actualisation A1-A3 vs investissement initial)
 * - TRI (annulation de la VAN au taux TRI + cas synthétique exact)
 * - Payback (interpolation linéaire mensuelle sur 36 mois)
 * - Seuil de rentabilité (CA * taux de marge brute = charges fixes annuelles)
 * - Montée en charge A1 (ramp1) et TRI prudent
 * - Pont de croissance (liaison g2/g3 aux 5 facteurs)
 * - Migration de sauvegarde v1 -> v2
 * - Solveur inverse TRI cible (35 %)
 * - Monte Carlo (pV, pA, pLoss, pTriBelow, TRI investisseur 70 %)
 * - Seuils de rotations mensuelles (12 %, 25 %, 40 %)
 */
export function runFinancialSelfTests(logToConsole = true): SelfTestSummary {
  const results: SelfTestResult[] = [];
  const base = cloneState(D);
  const X = full(base);

  // 1. VAN analytique sur flux A1-A3
  const expectedVan =
    -X.F +
    X.g[0] / (1 + base.r) +
    X.g[1] / (1 + base.r) ** 2 +
    X.g[2] / (1 + base.r) ** 3;
  const vanDiff = Math.abs(X.van - expectedVan);
  results.push({
    id: 'van_formula',
    name: 'VAN = -F + Σ CFt / (1+r)^t',
    expected: `${Math.round(expectedVan).toLocaleString('fr-FR')} Ar`,
    actual: `${Math.round(X.van).toLocaleString('fr-FR')} Ar (écart ${vanDiff.toFixed(4)})`,
    pass: vanDiff < 1e-4,
  });

  // 2. TRI annule la VAN + test synthétique connu (F=100, CF=[40,40,40] -> TRI≈9.701%)
  const vanAtTri = X.tri !== null ? Math.abs(X.npv(X.tri)) : Infinity;
  const synthTri = solveIrr(100, [40, 40, 40]);
  const synthOk = synthTri !== null && Math.abs(synthTri - 0.09701025) < 1e-4;
  results.push({
    id: 'tri_zero_npv',
    name: 'TRI : VAN(TRI) ≈ 0 & cas synthétique (F=100, CF=40×3)',
    expected: 'VAN(TRI) < 1 Ar & TRI synth. ≈ 9,701 %',
    actual: `VAN=${vanAtTri.toFixed(4)} Ar · synth=${synthTri !== null ? (synthTri * 100).toFixed(3) + ' %' : 'null'}`,
    pass: X.tri !== null && vanAtTri < 1 && synthOk,
  });

  // 3. Payback cohérent avec la trésorerie cumulée mensuelle
  let expectedPb: number | null = null;
  let cum = -X.F;
  for (const r of X.rows) {
    const prev = cum;
    cum += r[3];
    if (expectedPb === null && cum >= 0) {
      expectedPb = r[3] > 0 ? r[0] - 1 + -prev / r[3] : r[0];
    }
  }
  const pbMatch =
    (X.pb === null && expectedPb === null) ||
    (X.pb !== null && expectedPb !== null && Math.abs(X.pb - expectedPb) < 1e-6);
  results.push({
    id: 'payback_interp',
    name: 'Payback : interpolation linéaire sur 36 mois',
    expected: expectedPb !== null ? `${expectedPb.toFixed(2)} mois` : 'null',
    actual: X.pb !== null ? `${X.pb.toFixed(2)} mois` : 'null',
    pass: pbMatch,
  });

  // 4. Seuil de rentabilité : beCA * gm == b.fx
  const fxFromBe = X.beCA * X.gm;
  const beDiff = Math.abs(fxFromBe - X.b.fx);
  results.push({
    id: 'breakeven_identity',
    name: 'Break-Even : CA_seuil × Taux_marge = Charges fixes annuelles',
    expected: `${Math.round(X.b.fx).toLocaleString('fr-FR')} Ar`,
    actual: `${Math.round(fxFromBe).toLocaleString('fr-FR')} Ar (écart ${beDiff.toFixed(4)})`,
    pass: Number.isFinite(X.beCA) && beDiff < 1e-2,
  });

  // 5. Montée en charge A1 & TRI prudent
  const ramped = full({ ...base, ramp1: 0.7 });
  const decomp = computeIrrDecomposition(base, X);
  const rampOk =
    ramped.g[0] < X.g[0] &&
    decomp.triPrudent !== null &&
    X.tri !== null &&
    decomp.triPrudent <= X.tri;
  results.push({
    id: 'prudent_ramp1',
    name: 'TRI prudent & ramp1 70 % : monotonicité respectée',
    expected: 'g[0] diminue & TRI prudent ≤ TRI affiché',
    actual: `A1(70%)=${Math.round(ramped.g[0]).toLocaleString('fr-FR')} < ${Math.round(X.g[0]).toLocaleString('fr-FR')} · TRI prudent=${decomp.triPrudent !== null ? (decomp.triPrudent * 100).toFixed(1) + '%' : 'null'}`,
    pass: rampOk,
  });

  // 6. Pont de croissance : variation g2Vol se propage à effG2 et VAN
  const volPlus = full({ ...base, bridgeLinked: true, g2Vol: base.g2Vol + 0.1 });
  const bridgeOk = volPlus.effG2 > X.effG2 && volPlus.van > X.van;
  results.push({
    id: 'growth_bridge',
    name: 'Pont de croissance : +10 pts volume A2 → hausse effG2 & VAN',
    expected: `effG2 > ${(X.effG2 * 100).toFixed(1)} %`,
    actual: `effG2=${(volPlus.effG2 * 100).toFixed(1)} % · ΔVAN=+${Math.round(volPlus.van - X.van).toLocaleString('fr-FR')} Ar`,
    pass: bridgeOk,
  });

  // 7. Migration v1 -> v2
  const legacyV1 = {
    hsM: 5,
    bsM: 7,
    g2: 0.33,
    g3: 0.44,
    pR: -0.05,
    pP: -0.05,
    pA: 0.05,
    pRot: -0.5,
  };
  const mig = migrateBackup(legacyV1);
  const migOk =
    mig.migrated &&
    mig.versionFrom === 1 &&
    mig.state.g2 === 0.33 &&
    mig.state.bridgeLinked === false &&
    mig.state.ramp1 === 1 &&
    mig.state.pR === D.pR;
  results.push({
    id: 'backup_migration_v1_v2',
    name: `Migration sauvegarde v1 → v${BACKUP_VERSION}`,
    expected: 'g2=33% conservé, bridgeLinked=false, ramp1=100%, bornes v2',
    actual: `v${mig.versionFrom} · g2=${(mig.state.g2 * 100).toFixed(0)}% · bridge=${String(mig.state.bridgeLinked)} · pR=${(mig.state.pR * 100).toFixed(0)}%`,
    pass: migOk,
  });

  // 8. Solveur inverse pour TRI cible 35 %
  const revRot = solveReverseTargetIrr(base, 0.35, 'rot');
  const revTri =
    revRot.value !== null ? full({ ...base, hsRot: revRot.value, bsRot: revRot.value }).tri : null;
  const revOk = revTri !== null && Math.abs(revTri - 0.35) < 0.01;
  results.push({
    id: 'reverse_solver_tri',
    name: 'Solveur inverse : rotations pour TRI cible = 35 %',
    expected: 'TRI obtenu ≈ 35,0 % (±1 pt)',
    actual: `rot=${revRot.value !== null ? revRot.value.toFixed(2) : 'null'} → TRI=${revTri !== null ? (revTri * 100).toFixed(2) + ' %' : 'null'}`,
    pass: revOk,
  });

  // 9. Monte Carlo : cohérence probabilités & TRI investisseur 70 %
  const mc = mcRun(base);
  const mcOk =
    Math.abs(mc.pA + mc.pLoss - 1) < 1e-6 &&
    mc.pLoss > 0 &&
    mc.tInv[1] !== null &&
    mc.t[1] !== null &&
    mc.tInv[1] <= mc.t[1];
  results.push({
    id: 'monte_carlo_coherence',
    name: 'Monte Carlo : pA + pLoss = 100 %, pLoss > 0 & TRI inv. 70 % ≤ TRI projet',
    expected: 'pA + pLoss = 1,00 · pLoss > 0 · TRI inv ≤ TRI',
    actual: `pLoss=${(mc.pLoss * 100).toFixed(1)}% · pTRI<r=${(mc.pTriBelow * 100).toFixed(1)}% · méd. inv=${mc.tInv[1] !== null ? (mc.tInv[1] * 100).toFixed(1) + '%' : '—'}`,
    pass: mcOk,
  });

  // 10. Seuils de rotations (12 %, 25 %, 40 %) croissants
  const rotTable = computeRotationTargetsTable(base);
  const r0 = rotTable[0]?.rotNeeded;
  const r1 = rotTable[1]?.rotNeeded;
  const r2 = rotTable[2]?.rotNeeded;
  const rotOrderOk = r0 !== null && r1 !== null && r2 !== null && r0 <= r1 && r1 <= r2;
  results.push({
    id: 'rotation_thresholds_order',
    name: 'Seuils de rotations mensuelles : ordre croissant (12 % ≤ 25 % ≤ 40 %)',
    expected: 'rot(12 %) ≤ rot(25 %) ≤ rot(40 %)',
    actual: `${r0?.toFixed(2) ?? '—'} · ${r1?.toFixed(2) ?? '—'} · ${r2?.toFixed(2) ?? '—'} rot/mois`,
    pass: rotOrderOk,
  });

  // 11. Dossier banque : Plan de financement Emplois === Ressources === X.F
  const bd = computeBankDossier(base, X);
  results.push({
    id: 'bank_financing_plan_balance',
    name: 'Dossier banque : Plan de financement Emplois = Ressources = Fonds à lever',
    expected: `${Math.round(X.F).toLocaleString('fr-FR')} Ar (écart 0)`,
    actual: `Emplois=${Math.round(bd.financingPlan.emplois.total).toLocaleString('fr-FR')} · Ressources=${Math.round(bd.financingPlan.ressources.total).toLocaleString('fr-FR')}`,
    pass: bd.financingPlan.isBalanced && Math.abs(bd.financingPlan.emplois.total - X.F) < 1,
  });

  // 12. Dossier banque : Bilans M0..A3 Actif === Passif
  const bsMaxDiff = Math.max(
    Math.abs(bd.balanceSheet.opening.diff),
    ...bd.balanceSheet.years.map((y) => Math.abs(y.diff))
  );
  results.push({
    id: 'bank_balance_sheet_equality',
    name: 'Dossier banque : Bilan d’ouverture & Bilans A1–A3 (Actif = Passif)',
    expected: 'Écart = 0 Ar sur M0, A1, A2, A3',
    actual: `Écart max = ${bsMaxDiff} Ar`,
    pass: bd.balanceSheet.allBalanced && bsMaxDiff === 0,
  });

  // 13. Dossier banque : Trésorerie 36 mois en M12/M24/M36 === Trésorerie Bilan A1/A2/A3
  const cashSyncDiff = Math.max(
    Math.abs(bd.cashflow36.rows[11].cumulTresorerie - bd.balanceSheet.years[0].tresorerie),
    Math.abs(bd.cashflow36.rows[23].cumulTresorerie - bd.balanceSheet.years[1].tresorerie),
    Math.abs(bd.cashflow36.rows[35].cumulTresorerie - bd.balanceSheet.years[2].tresorerie)
  );
  results.push({
    id: 'bank_cashflow36_bilan_sync',
    name: 'Dossier banque : Cumul trésorerie M12/M24/M36 = Trésorerie Bilan A1–A3',
    expected: 'Écart < 1 Ar',
    actual: `Écart max = ${cashSyncDiff.toFixed(4)} Ar`,
    pass: bd.cashflow36.rows.length === 36 && cashSyncDiff < 1,
  });

  // 14. Dossier banque : 11 pièces justificatives & remontée dans Santé du modèle
  const mh = computeModelHealth(base, X);
  const docsCheck = mh.checks.find((c) => c.id === 'hm_bank_docs');
  const docsOk =
    base.bank.docs.length === 11 &&
    bd.missingDocs.length === 11 &&
    Boolean(docsCheck && !docsCheck.ok);
  results.push({
    id: 'bank_missing_docs_detection',
    name: 'Dossier banque : 11 pièces à joindre suivies dans Santé du modèle',
    expected: '11 pièces suivies · alerte active si non cochées',
    actual: `${bd.missingDocs.length}/${base.bank.docs.length} non cochée(s) · Santé=${docsCheck ? String(docsCheck.ok) : 'absente'}`,
    pass: docsOk,
  });

  const passed = results.filter((r) => r.pass).length;
  const failed = results.length - passed;

  if (logToConsole && typeof console !== 'undefined') {
    console.groupCollapsed(
      `[JC-GS Modèle] Tests financiers automatiques : ${passed}/${results.length} réussis`
    );
    console.table(
      results.map((r) => ({
        Test: r.name,
        Statut: r.pass ? 'PASS' : 'FAIL',
        Attendu: r.expected,
        Observé: r.actual,
      }))
    );
    console.groupEnd();
  }

  return {
    passed,
    failed,
    total: results.length,
    results,
    ranAt: Date.now(),
  };
}
