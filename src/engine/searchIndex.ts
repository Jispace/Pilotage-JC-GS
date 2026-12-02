import type { CurrencyCode, FinanceState, FullAnalysis, RateMap, SearchItem } from '../types/finance';
import { d1, f0, fMx, fq, pc } from './currency';
import { computeBankStatements } from './bankDossier';
import { computeIrrDecomposition, computeLoan, computeModelHealth, fxOf, mcRun, sacN } from './finance';

const nrm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export function buildSearchIndex(
  p: FinanceState,
  X: FullAnalysis,
  cur: CurrencyCode,
  rate: RateMap
): SearchItem[] {
  const b = X.b;
  const items: SearchItem[] = [];

  const add = (ti: number, lb: string, vl = '') => {
    const cleanLb = lb.trim();
    const cleanVl = vl.trim();
    if (!cleanLb) return;
    items.push({
      ti,
      lb: cleanLb,
      vl: cleanVl,
      n: nrm(`${cleanLb} ${cleanVl}`),
    });
  };

  // Tab 0 — Dashboard
  add(0, 'Chiffre d’affaires (CA)', f0(b.CA, cur, rate));
  add(0, 'Marge brute (avant charges fixes)', f0(b.mb, cur, rate));
  add(0, 'Charges fixes annuelles', f0(b.fx, cur, rate));
  add(0, 'Bénéfice net avant IR', f0(b.net, cur, rate));
  add(0, 'Taux d’IR', pc(p.ir));
  add(0, 'Bénéfice net après IR', f0(b.after, cur, rate));
  add(0, 'Part Investisseur', pc(p.inv));
  add(0, 'Part Société', pc(1 - p.inv));
  add(0, 'Fonds à lever', f0(X.F, cur, rate));
  add(0, 'ROI (bénéfice ÷ fonds à lever)', pc(X.roi));
  add(0, 'Payback (mois, flux saisonniers)', X.pb === null ? '> 36 mois' : `${d1(X.pb)} mois`);
  add(0, 'Santé du modèle', `${computeModelHealth(p, X).score}/100`);
  add(0, 'Comparateur A/B & curseurs temps réel', 'Pilotage dynamique');
  add(0, 'TRI', X.tri === null ? '—' : pc(X.tri));
  add(0, 'Haute saison — mois', String(p.hsM));
  add(0, 'Basse saison — mois', String(p.bsM));
  add(0, 'Rotations / mois (HS)', d1(p.hsRot));
  add(0, 'Rotations / mois (BS)', d1(p.bsRot));
  add(0, 'Paddy par rotation (kg)', fq(p.paddyKg));
  add(0, 'Rendement paddy → riz', pc(p.rend));
  add(0, 'Prix du paddy HS', `${f0(p.hsPad, cur, rate)}/kg`);
  add(0, 'Prix du paddy BS', `${f0(p.bsPad, cur, rate)}/kg`);
  add(0, 'Prix de vente du riz HS', `${f0(p.hsPrix, cur, rate)}/kg`);
  add(0, 'Prix de vente du riz BS', `${f0(p.bsPrix, cur, rate)}/kg`);
  add(0, 'Décorticage (Ar/kg)', f0(p.dec, cur, rate));
  add(0, 'Docker (Ar/kg)', f0(p.dock, cur, rate));
  add(0, 'Autre coût / kg', f0(p.autreKg, cur, rate));
  add(0, 'Carburant / rotation (HS)', f0(p.hsCarb, cur, rate));
  add(0, 'Carburant / rotation (BS)', f0(p.bsCarb, cur, rate));
  add(0, 'Frais admin / rotation', f0(p.adm, cur, rate));
  add(0, 'Sous-produits / kg', f0(p.sous, cur, rate));
  add(0, 'Sacs — capacité & coût', `${sacN(p)[0]} kg · ${f0(sacN(p)[1], cur, rate)}`);
  add(0, 'Charges fixes mensuelles', f0(fxOf(p), cur, rate));
  p.cf.forEach(([name, amount]) => add(0, `Charge fixe : ${name}`, f0(amount, cur, rate)));
  add(0, 'Matériel & équipements', f0(p.mat, cur, rate));
  add(0, 'Enregistrement & frais initiaux', f0(p.enr, cur, rate));
  add(0, 'Cash buffer (trésorerie de départ)', f0(p.buf, cur, rate));
  add(0, 'Camion — prix unitaire', f0(p.camP, cur, rate));
  add(0, 'Camion — nombre', String(p.camN));
  add(0, 'Saison de démarrage', p.start === 'hs' ? 'Haute saison' : 'Basse saison');

  // Tab 1 — Démarrage
  add(1, 'Décomposition du fonds à lever', f0(X.F, cur, rate));
  add(1, 'Fonds de roulement initial (FDR)', f0(X.fdr, cur, rate));
  add(1, 'Immobilisations (matériel + camion + enregistrement)', f0(p.mat + X.cam + p.enr, cur, rate));
  add(1, 'Cash buffer recommandé (3 mois)', f0(Math.ceil((b.F * 3) / 1e6) * 1e6, cur, rate));
  add(1, 'Tableau du personnel', '6 postes');

  // Tab 2 — Camion
  const fuelY = b.hs.carb * p.hsRot * p.hsM + b.bs.carb * p.bsRot * p.bsM;
  add(2, 'Comparatif avec camion vs sans camion', f0(X.cam, cur, rate));
  add(2, 'Entretien véhicule annuel', f0((p.cf[8]?.[1] ?? 0) * 12, cur, rate));
  add(2, 'Carburant annuel', f0(fuelY, cur, rate));

  // Tab 3 — Scénarios
  const pess = p.pP;
  add(3, 'Scénario Pessimiste / Réaliste / Optimiste', pc(pess));
  add(3, 'Variation rendement (Pessimiste / Optimiste)', `${pc(p.pR)} / ${pc(p.oR)}`);
  add(3, 'Variation prix vente (Pessimiste / Optimiste)', `${pc(p.pP)} / ${pc(p.oP)}`);
  add(3, 'Variation prix achat paddy', `${pc(p.pA)} / ${pc(p.oA)}`);

  // Tab 4 — Sensibilité
  add(4, 'Matrice de sensibilité Prix vente × Prix paddy', f0(b.after, cur, rate));
  add(4, 'Impact +1 % rendement paddy → riz', '');

  // Tab 5 — Break-Even
  add(5, 'Seuil de rentabilité (CA)', isFinite(X.beCA) ? f0(X.beCA, cur, rate) : '—');
  add(5, 'Seuil de rentabilité (volume riz)', isFinite(X.beVol) ? `${fq(X.beVol)} kg` : '—');
  add(5, 'Marge sur coûts variables', pc(X.gm));
  add(5, 'Point mort (mois)', isFinite(X.pm) ? d1(X.pm) : '—');
  add(5, 'Marge de sécurité', isFinite(X.sec) ? pc(X.sec) : '—');

  // Tab 6 — Payback Period
  add(6, 'Délai de récupération (Payback)', X.pb === null ? '> 36 mois' : `${d1(X.pb)} mois`);
  add(6, 'Trésorerie cumulée sur 36 mois', f0(X.rows[35]?.[4] ?? 0, cur, rate));

  // Tab 7 — Projection (CF)
  add(7, 'Montée en charge Année 1 (ramp1)', pc(p.ramp1 ?? 1));
  add(7, 'Pont de croissance (volume, prix, CF, optimisation, épices)', `${pc(X.effG2)} / ${pc(X.effG3)}`);
  add(7, 'Croissance Année 2', pc(X.effG2));
  add(7, 'Croissance Année 3', pc(X.effG3));
  add(7, 'Flux Année 1 / Année 2 / Année 3', `${fMx(X.g[0], cur, rate)} · ${fMx(X.g[1], cur, rate)} · ${fMx(X.g[2], cur, rate)}`);

  // Tab 8 — VAN
  add(8, 'Taux d’actualisation (r)', pc(p.r));
  add(8, 'Valeur Actuelle Nette (VAN)', f0(X.van, cur, rate));

  // Tab 9 — TRI
  const decomp = computeIrrDecomposition(p, X);
  add(9, 'Taux de Rendement Interne (TRI)', X.tri === null ? '—' : pc(X.tri));
  add(9, 'TRI prudent & décomposition', decomp.triPrudent === null ? '—' : pc(decomp.triPrudent));
  add(9, 'Solveur inverse TRI cible', 'Rotations, prix, paddy, rendement');

  // Tab 10 — Prêt
  const ln = computeLoan(p, X);
  add(10, 'Simulation de prêt bancaire', pc(p.lnP));
  add(10, 'Montant emprunté', f0(ln.L, cur, rate));
  add(10, 'Apport fonds propres requis', f0(ln.eq, cur, rate));
  add(10, 'Mensualité (hors différé)', f0(ln.A, cur, rate));
  add(10, 'Total des intérêts du prêt', f0(ln.ti, cur, rate));
  add(10, 'VAN fonds propres (avec prêt)', f0(ln.vanE, cur, rate));

  // Tab 11 — Stress test
  add(11, 'Stress test : rupture paddy', pc(p.sRup));
  add(11, 'Stress test : hausse carburant', pc(p.sGas));
  add(11, 'Stress test : perte de stock / avarie', pc(p.sPer));
  add(11, 'Stress test : choc cyclonique', pc(p.sCyc));

  // Tab 12 — Monte Carlo
  const mc = mcRun(p);
  add(12, 'Simulation Monte Carlo (1 000 tirages)', `${pc(mc.pV)} VAN > 0`);
  add(12, 'Probabilité de VAN positive', pc(mc.pV));
  add(12, 'Probabilité de résultat annuel positif', pc(mc.pA));

  // Tab 13 — Alertes
  add(13, 'Alertes trésorerie et BFR / stock', f0(p.buf, cur, rate));
  add(13, 'Couverture charges fixes par le tampon', `${d1(fxOf(p) ? p.buf / fxOf(p) : 0)} mois`);

  // Tab 14 — Saisonnalité
  add(14, 'Saisonnalité (12 premiers mois)', `${p.hsM}m HS / ${p.bsM}m BS`);
  add(14, 'Effet sur les marges (HS vs BS)', `${pc(b.hs.ca ? b.hs.ben / b.hs.ca : 0)} / ${pc(b.bs.ca ? b.bs.ben / b.bs.ca : 0)}`);

  // Tab 15 — TVA & taxes
  add(15, 'Taux de TVA (%)', pc(p.tvaTx));
  add(15, 'Part du CA soumise à la TVA (%)', pc(p.tvaCa));
  add(15, 'Ristourne communale (Ar/kg de paddy)', f0(p.tcR, cur, rate));
  add(15, 'Laissez-passer (Ar/rotation)', f0(p.tcL, cur, rate));
  add(15, 'IFPB et patente (Ar/mois)', f0(p.tcP, cur, rate));

  // Tab 16 — Risque de change
  add(16, 'Matériel importé en € (%)', pc(p.fxM));
  add(16, 'Sacs importés en $ (%)', pc(p.fxS));
  add(16, 'Dépréciation de l’ariary testée (%)', pc(p.fxV));
  add(16, 'Risque de change EUR / USD', `1 € = ${fq(rate.EUR)} Ar`);

  // Tab 17 — Journal
  add(17, 'Journal des modifications', 'Historique & export CSV');

  // Tab 18 — Dossier banque
  const bk = computeBankStatements(p, X, cur, rate);
  add(18, 'Dossier banque — Plan de financement (Emplois = Ressources)', f0(bk.emploisTotal, cur, rate));
  add(18, 'Dossier banque — Compte de résultat 3 ans', f0(bk.incomeStatement[0].resultatNet, cur, rate));
  add(18, 'Dossier banque — Plan de trésorerie 36 mois & point bas', f0(bk.minCash, cur, rate));
  add(18, 'Dossier banque — Couverture de la dette (DSCR)', bk.minDscrObj?.dscr != null ? `${d1(bk.minDscrObj.dscr)}×` : '—');
  add(18, 'Dossier banque — Bilan d’ouverture & Bilan 3 ans (Actif = Passif)', bk.balanceSheet.allBalanced ? 'Équilibré' : 'Déséquilibre');
  add(18, 'Dossier banque — Garanties, risques & pièces à joindre', `${p.bank.docs.length - bk.missingDocs.length}/${p.bank.docs.length} pièces`);
  add(18, 'Dossier banque — Identité légale (NIF, STAT, RCS, Gérant)', bk.bank.companyName);

  return items;
}
