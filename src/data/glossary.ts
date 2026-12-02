import type { HelpContext, HelpEntry } from '../types/finance';
import { cuText, d1, f0, fq, pc } from '../engine/currency';
import { M } from '../engine/finance';

const LK = (k: string, t: string) =>
  `<a class="gv" role="button" tabindex="0" data-gk="${k}" title="Voir dans l’application">${t}</a>`;

export const HELP: HelpEntry[] = [
  [
    /^Chiffre d.affaires/i,
    'Chiffre d’affaires (CA)',
    'L’argent encaissé grâce aux ventes, avant de payer quoi que ce soit.',
    'Quantité vendue × prix de vente',
    (c) =>
      `${fq(c.b.hs.rice)} kg de riz × ${LK('hsPrix', f0(c.b.hs.prix, c.cur, c.rate) + ' Ar/kg')} = ${f0(c.b.hs.rm, c.cur, c.rate)} Ar de riz vendu par rotation (haute saison). Sur l’année, avec les rotations et les mois : ${f0(c.b.CA, c.cur, c.rate)} Ar.`,
    'C’est la taille réelle de l’activité. S’il baisse, tout le reste baisse avec lui.',
  ],
  [
    /^(Taux de )?marge brute/i,
    'Marge brute',
    'Ce qui reste des ventes après avoir payé le paddy et les coûts de chaque rotation (sacs, carburant…), avant les charges fixes.',
    'CA − coûts d’achat et d’exploitation',
    (c) =>
      `Année 1 : ${f0(c.b.CA, c.cur, c.rate)} Ar − ${f0(c.b.V, c.cur, c.rate)} Ar = ${f0(c.b.mb, c.cur, c.rate)} Ar${
        c.b.CA > 0 ? ` (${pc(c.b.mb / c.b.CA)} du chiffre d’affaires)` : ''
      }.`,
    'Elle doit payer les charges fixes. Si elle est faible ou négative, l’activité ne peut pas être rentable : regardez le prix du paddy et le rendement.',
  ],
  [
    /^Charges fixes/i,
    'Charges fixes',
    'Dépenses payées chaque mois, même quand on vend peu : salaires, loyer, entretien du véhicule…',
    'Total mensuel × nombre de mois',
    (c) =>
      `${f0(c.b.F, c.cur, c.rate)} Ar par mois × ${c.p.hsM + c.p.bsM} mois (${LK('hsM', c.p.hsM + ' mois HS')} + ${LK('bsM', c.p.bsM + ' mois BS')}) = ${f0(c.b.fx, c.cur, c.rate)} Ar par an.`,
    'Elles pèsent aussi en basse saison. Plus elles sont élevées, plus le projet est fragile.',
  ],
  [
    /^Co.ts (d.achat|par)/i,
    'Charges variables (coûts par rotation)',
    'Dépenses qui augmentent avec les achats : paddy, décorticage, sacs, carburant.',
    'Paddy × coût par kg + frais de la rotation',
    (c) =>
      `${LK('paddyKg', fq(c.p.paddyKg) + ' kg')} de paddy × ${f0(c.b.hs.kgc, c.cur, c.rate)} Ar/kg = ${f0(c.b.hs.pk, c.cur, c.rate)} Ar, plus ${f0(c.b.hs.fr, c.cur, c.rate)} Ar de frais par rotation (haute saison).`,
    'Si le paddy renchérit, la marge fond vite. C’est le premier poste à surveiller.',
  ],
  [
    /^(B.n.fice|R.sultat) net/i,
    'Résultat net (avant et après impôt)',
    'Le vrai bénéfice : ce qui reste après toutes les charges, puis après l’impôt.',
    'Marge brute − charges fixes, puis − IR',
    (c) =>
      `Résultat avant IR ${f0(c.b.net, c.cur, c.rate)} Ar − IR ${f0(c.b.irv, c.cur, c.rate)} Ar (taux ${LK('ir', pc(c.p.ir))}) = ${f0(c.b.after, c.cur, c.rate)} Ar après IR.`,
    'C’est ce qui peut être partagé ou réinvesti. Un résultat négatif signifie que l’activité consomme du capital.',
  ],
  [
    /^(Taux d.IR|Imp.t)/i,
    'IR (impôt sur le revenu)',
    (c) =>
      `Impôt calculé sur le bénéfice avec le taux saisi (${LK('ir', pc(c.p.ir))}) : ${f0(c.b.irv, c.cur, c.rate)} Ar par an. Rien n’est calculé si le résultat est négatif.`,
    'Résultat avant IR × taux',
    (c) =>
      c.b.net > 0
        ? `${f0(c.b.net, c.cur, c.rate)} Ar × ${LK('ir', pc(c.p.ir))} = ${f0(c.b.irv, c.cur, c.rate)} Ar.`
        : `Résultat avant IR de ${f0(c.b.net, c.cur, c.rate)} Ar : pas de bénéfice, donc IR = ${f0(0, c.cur, c.rate)} Ar (taux saisi : ${LK('ir', pc(c.p.ir))}).`,
    'Un impôt sous-estimé gonfle le rendement. Un impôt minimum peut s’appliquer même en perte : faites-le confirmer par votre comptable.',
  ],
  [
    /^(Break-even|Seuils)/i,
    'Seuil de rentabilité (break-even, point mort)',
    'Le niveau de ventes à partir duquel on ne perd plus d’argent.',
    'Charges fixes ÷ taux de marge brute',
    (c) =>
      isFinite(c.X.beCA) && c.X.gm > 0
        ? `Charges fixes ${f0(c.b.fx, c.cur, c.rate)} Ar par an ÷ marge brute ${pc(c.X.gm)} = ${f0(c.X.beCA, c.cur, c.rate)} Ar de CA par an.`
        : `La marge brute est nulle ou négative (${f0(c.b.mb, c.cur, c.rate)} Ar) : le seuil de rentabilité n’existe pas.`,
    'Plus il est bas par rapport aux ventes prévues, plus le projet est solide.',
  ],
  [
    /^Marge de s.curit/i,
    'Marge de sécurité',
    'De combien les ventes peuvent baisser avant de perdre de l’argent.',
    '1 − seuil ÷ ventes prévues',
    (c) =>
      isFinite(c.X.beVol)
        ? `Seuil ${fq(c.X.beVol)} kg de riz par an, ventes prévues ${fq(c.b.vol)} kg par an : marge de ${pc(c.X.sec)}.`
        : `Le seuil de rentabilité n’existe pas avec ces chiffres (ventes prévues : ${fq(c.b.vol)} kg par an).`,
    'Une marge élevée protège contre une mauvaise saison. Sous 20 %, le projet est fragile.',
  ],
  [
    /^(Payback|D.lai de r)/i,
    'Payback (délai de récupération)',
    'Le nombre de mois pour récupérer l’argent investi.',
    'Mois où le cumul des flux nets après impôt dépasse le fonds investi',
    (c) =>
      c.X.pb === null
        ? `Fonds ${f0(c.X.F, c.cur, c.rate)} Ar, flux net annuel ${f0(c.b.after, c.cur, c.rate)} Ar : capital non récupéré en 36 mois.`
        : `Fonds ${f0(c.X.F, c.cur, c.rate)} Ar : récupéré en ${d1(c.X.pb)} mois.`,
    'Plus c’est court, moins le capital reste exposé. Vérifiez que les premiers mois sont réalistes (paiements clients, stocks).',
  ],
  [
    /^VAN\b/,
    'VAN (valeur actuelle nette)',
    'La valeur d’aujourd’hui des gains futurs, moins la somme investie. Un gain dans 2 ans vaut moins qu’un gain immédiat.',
    '−Investissement + Σ flux ÷ (1 + taux)^année',
    (c) =>
      `Fonds ${f0(c.X.F, c.cur, c.rate)} Ar, flux des années 1, 2 et 3 : ${f0(c.X.g[0], c.cur, c.rate)} Ar, ${f0(c.X.g[1], c.cur, c.rate)} Ar et ${f0(c.X.g[2], c.cur, c.rate)} Ar, à ${LK('r', pc(c.p.r))} : VAN = ${f0(c.X.van, c.cur, c.rate)} Ar.`,
    'VAN positive : le projet rapporte plus que le rendement que vous exigez. Négative : mieux vaut ne pas investir.',
  ],
  [
    /^TRI\b/,
    'TRI (taux de rendement interne)',
    'Le rendement annuel du projet, comme un taux d’intérêt.',
    'Taux qui rend la VAN égale à 0',
    (c) =>
      c.X.tri === null
        ? 'Avec ces flux, le TRI n’existe pas (la VAN est négative même à 0 %).'
        : `Investir ${f0(c.X.F, c.cur, c.rate)} Ar pour recevoir ${f0(c.X.g[0], c.cur, c.rate)} Ar, ${f0(c.X.g[1], c.cur, c.rate)} Ar puis ${f0(c.X.g[2], c.cur, c.rate)} Ar (années 1, 2 et 3) : TRI = ${pc(c.X.tri)}.`,
    'À comparer au rendement que vous exigez. Un TRI de plusieurs centaines de % est un signal d’alerte : revérifiez les hypothèses.',
  ],
  [
    /^ROI/,
    'ROI (retour sur investissement)',
    'Pour 1 Ar investi, combien rapporte le projet en un an.',
    'Bénéfice après IR ÷ fonds à lever',
    (c) =>
      `${f0(c.b.after, c.cur, c.rate)} Ar ÷ ${f0(c.X.F, c.cur, c.rate)} Ar = ${pc(c.X.roi)}.`,
    'Mesure simple mais sur une seule année : regardez aussi la VAN et le payback.',
  ],
  [
    /^Camion|^Investissement camion/i,
    'Camion',
    'Véhicule financé par le fonds à lever. S’il est inclus, l’entretien véhicule (charges fixes) et le carburant par rotation doivent être renseignés. Sans camion, ajoutez le transport (base {{M:200}} Ar/kg) dans « Autre coût / kg ».',
    'Investissement camion = prix unitaire × nombre',
    (c) =>
      `${LK('camP', f0(c.p.camP, c.cur, c.rate) + ' Ar')} × ${LK('camN', fq(c.p.camN) + ' camion' + (c.p.camN > 1 ? 's' : ''))} = ${f0(c.p.camP * c.p.camN, c.cur, c.rate)} Ar, inclus dans le fonds à lever (${f0(c.X.F, c.cur, c.rate)} Ar).`,
    'Le camion alourdit le fonds à lever mais évite de payer le transport à chaque rotation. Comparez VAN et TRI avec et sans camion (onglet Camion).',
  ],
  [
    /^(Fonds|Cash buffer)/i,
    'Fonds à lever, fonds de roulement, réserve',
    'Fonds de roulement (BFR) : argent avancé pour acheter le paddy avant d’encaisser les ventes. Réserve (cash buffer) : fonds mis de côté dès le début pour payer les employés et les frais en cas de retard de paiement ou de commande.',
    'Coût d’une rotation + matériel + enregistrement + camion + réserve',
    (c) =>
      `${f0(c.b.hs.rc, c.cur, c.rate)} Ar (rotation) + ${LK('mat', f0(c.p.mat, c.cur, c.rate) + ' Ar')} (matériel) + ${LK('enr', f0(c.p.enr, c.cur, c.rate) + ' Ar')} (enregistrement) + ${f0(c.X.cam, c.cur, c.rate)} Ar (camion) + ${LK('buf', f0(c.p.buf, c.cur, c.rate) + ' Ar')} (réserve) = ${f0(c.b.hs.rc + c.p.mat + c.p.enr + c.X.cam + c.p.buf, c.cur, c.rate)} Ar, arrondi à ${f0(c.X.F, c.cur, c.rate)} Ar.`,
    'Un fonds trop juste bloque l’activité faute de trésorerie, même si elle est rentable sur le papier.',
  ],
  [
    /^Rendement/i,
    'Rendement paddy → riz',
    'Part du paddy qui devient du riz après décorticage.',
    'Riz obtenu ÷ paddy acheté',
    (c) =>
      `${LK('paddyKg', fq(c.p.paddyKg) + ' kg')} de paddy × ${LK('rend', pc(c.p.rend))} = ${fq(c.p.paddyKg * c.p.rend)} kg de riz.`,
    'Un point de rendement en moins réduit directement le CA. Faites-le valider par un test réel.',
  ],
  [
    /^Rotations?/i,
    'Rotation',
    'Un cycle complet : acheter le paddy, le décortiquer, vendre le riz.',
    'Rotations par mois × nombre de mois',
    (c) =>
      `${LK('hsRot', d1(c.p.hsRot) + ' rotations')} par mois × ${fq(c.p.paddyKg)} kg de paddy par rotation = ${fq(c.p.hsRot * c.p.paddyKg)} kg de paddy par mois (haute saison).`,
    'Plus de rotations = plus de profit, mais plus d’argent à avancer et plus de paddy à trouver.',
  ],
  [
    /^(Haute|Basse) saison/i,
    'Haute et basse saison',
    'Haute saison (HS) : récolte, paddy moins cher. Basse saison (BS) : paddy plus cher, riz mieux vendu.',
    '—',
    (c) =>
      `Paddy à ${LK('hsPad', f0(c.p.hsPad, c.cur, c.rate) + ' Ar/kg')} en haute saison (${LK('hsM', c.p.hsM + ' mois')}), ${LK('bsPad', f0(c.p.bsPad, c.cur, c.rate) + ' Ar/kg')} en basse saison (${LK('bsM', c.p.bsM + ' mois')}).`,
    'Les charges fixes courent toute l’année : regardez le résultat de chaque saison, pas seulement celui de l’année.',
  ],
  [
    /^Sc.narios?|^R.sultats par sc/i,
    'Scénarios',
    'Trois versions de l’avenir : pessimiste, réaliste, optimiste.',
    'Mêmes calculs avec rendement, prix et rotations ajustés',
    (c) => {
      const m = M(c.p, { dR: c.p.pR, dP: c.p.pP, dA: c.p.pA, dRot: c.p.pRot });
      return `Pessimiste : résultat annuel ${f0(m.net, c.cur, c.rate)} Ar contre ${f0(c.b.net, c.cur, c.rate)} Ar en réaliste.`;
    },
    'Montre si le projet survit à une mauvaise année. Un scénario pessimiste trop doux rassure à tort.',
  ],
  [
    /^Sensibilit/i,
    'Sensibilité',
    'Ce qui arrive au résultat quand on change une ou deux hypothèses.',
    'Résultat recalculé pour chaque combinaison',
    (c) =>
      `Rendement ${pc(c.p.rend - 0.05)} au lieu de ${LK('rend', pc(c.p.rend))} : résultat annuel ${f0(M(c.p, { rend: c.p.rend - 0.05 }).net, c.cur, c.rate)} Ar au lieu de ${f0(c.b.net, c.cur, c.rate)} Ar.`,
    'Révèle les hypothèses dont dépend le projet.',
  ],
  [
    /^Taux d.actualisation/i,
    'Taux d’actualisation',
    'Le rendement minimum que vous exigez, qui tient compte du risque et du temps.',
    'Utilisé dans la VAN : valeur ÷ (1 + taux)^année',
    (c) =>
      `À ${LK('r', pc(c.p.r))}, {{M:1000000}} Ar reçus dans 1 an valent ${f0(1e6 / (1 + c.p.r), c.cur, c.rate)} Ar aujourd’hui.`,
    'Plus le projet est risqué, plus le taux doit être élevé. Un taux trop bas rend la VAN flatteuse.',
  ],
  [
    /^Projection/i,
    'Projection et croissance',
    'Hausse supposée du résultat en année 2 et en année 3.',
    'Résultat A1 × (1 + taux de croissance)',
    (c) =>
      `Résultat année 1 : ${f0(c.X.g[0], c.cur, c.rate)} Ar ; avec ${LK('g2', pc(c.p.g2))} de croissance : ${f0(c.X.g[1], c.cur, c.rate)} Ar en année 2, puis ${LK('g3', pc(c.p.g3))} : ${f0(c.X.g[2], c.cur, c.rate)} Ar en année 3.`,
    'C’est une hypothèse, pas un fait : la plus risquée du modèle. Demandez ce qui la justifie.',
  ],
  [
    /^Part Investisseur/i,
    'Part investisseur',
    'Part du bénéfice qui revient à celui qui apporte les fonds.',
    'Bénéfice après IR × part',
    (c) => {
      const b = Math.max(0, c.b.after);
      return `${f0(b, c.cur, c.rate)} Ar × ${LK('inv', pc(c.p.inv))} = ${f0(b * c.p.inv, c.cur, c.rate)} Ar pour l’investisseur ; ${pc(1 - c.p.inv)} (${f0(b * (1 - c.p.inv), c.cur, c.rate)} Ar) pour la société.`;
    },
    'C’est ce que vous touchez réellement. Vérifiez que ROI, VAN et TRI en tiennent compte.',
  ],
  [
    /^Marge nette/i,
    'Marge nette',
    'Part du chiffre d’affaires qui reste en bénéfice final.',
    'Résultat après IR ÷ CA',
    (c) =>
      c.b.CA > 0
        ? `${f0(c.b.after, c.cur, c.rate)} Ar ÷ ${f0(c.b.CA, c.cur, c.rate)} Ar = ${pc(c.b.after / c.b.CA)}.`
        : `Pas de chiffre d’affaires (${f0(c.b.CA, c.cur, c.rate)} Ar) : la marge nette ne peut pas être calculée.`,
    'Permet de comparer avec d’autres activités et de juger la solidité du modèle.',
  ],
  [
    /^Tr.sorerie/i,
    'Trésorerie et cash-flow',
    'Trésorerie : l’argent réellement disponible. Cash-flow (flux net) : l’argent qui entre moins celui qui sort sur une période.',
    'Encaissements − décaissements',
    (c) =>
      `Après 12 mois, le cumul est de ${f0(c.X.rows[11][4], c.cur, c.rate)} Ar (fonds investi déjà déduit).`,
    'Une entreprise peut être bénéficiaire et manquer de trésorerie si les clients paient tard ou si les stocks sont élevés.',
  ],
  [
    /^Saisie$/i,
    'Cases jaunes (saisie)',
    'Valeurs que vous pouvez modifier. Les autres cases sont calculées automatiquement.',
    '—',
    (c) =>
      `Changez le prix du paddy en haute saison de ${LK('hsPad', f0(c.p.hsPad, c.cur, c.rate) + ' Ar/kg')} à ${f0(c.p.hsPad + 100, c.cur, c.rate)} Ar/kg : tout se met à jour, ce glossaire aussi.`,
    'Les chiffres reposent sur ces hypothèses : un investisseur doit pouvoir les contester une à une.',
  ],
  [
    null,
    'TVA',
    'Taxe de 20 % sur les ventes locales, collectée auprès du client puis reversée à l’État. Cette application suppose des montants hors taxe.',
    'TVA = prix HT × 20 %',
    (c) =>
      `Riz vendu ${f0(c.b.hs.rm, c.cur, c.rate)} Ar HT : ${f0(c.b.hs.rm * 0.2, c.cur, c.rate)} Ar de TVA (${pc(0.2)}), soit ${f0(c.b.hs.rm * 1.2, c.cur, c.rate)} Ar TTC.`,
    'Selon le statut du riz et de vos achats, la TVA peut créer un décalage de trésorerie : à faire confirmer par un comptable.',
  ],
  [
    null,
    'Endettement',
    'Les sommes empruntées à des banques ou à des tiers, à rembourser avec des intérêts.',
    'Dettes ÷ capitaux propres',
    'Dettes {{M:20000000}} Ar pour {{M:40000000}} Ar de capitaux propres : 50 %.',
    'Le modèle n’inclut aucun emprunt : un investisseur veut savoir si une dette est remboursée avant lui.',
  ],
  [
    null,
    'Prévisionnel',
    'Estimation chiffrée de l’avenir à partir d’hypothèses (ventes, prix, charges).',
    '—',
    (c) =>
      `${fq(c.b.hs.rice)} kg de riz vendus par rotation en haute saison, soit ${f0(c.b.CA, c.cur, c.rate)} Ar de chiffre d’affaires prévu sur l’année.`,
    'C’est une promesse à vérifier, pas un résultat : plus les hypothèses sont documentées, plus il est crédible.',
  ],
];

const XT: [string, string][] = [
  ['chiffre d[’\']affaires|\\bCA\\b', 'Chiffre d’affaires'],
  ['marge brute', 'Marge brute'],
  ['charges fixes', 'Charges fixes'],
  ['charges variables|co[uû]ts par rotation', 'Charges variables'],
  [
    'r[ée]sultat net|b[ée]n[ée]fice net|r[ée]sultat (?:avant|apr[èe]s) IR|b[ée]n[ée]fice (?:avant|apr[èe]s) IR',
    'Résultat net',
  ],
  ['\\bIR\\b|imp[ôo]t sur le revenu', 'IR'],
  ['seuil de rentabilit[ée]|break-even|point mort', 'Seuil'],
  ['marge de s[ée]curit[ée]', 'Marge de sécurité'],
  ['payback|d[ée]lai de r[ée]cup[ée]ration', 'Payback'],
  ['\\bVAN\\b|valeur actuelle nette', 'VAN'],
  ['\\bTRI\\b|taux de rendement interne', 'TRI'],
  ['\\bROI\\b|retour sur investissement', 'ROI'],
  ['camions?', 'Camion'],
  ['fonds [àa] lever|fonds de roulement|\\bBFR\\b|cash buffer', 'Fonds'],
  ['rendement paddy(?: → riz)?', 'Rendement'],
  ['rotations?', 'Rotation'],
  ['haute saison|basse saison|\\bHS\\b|\\bBS\\b', 'Haute'],
  ['sc[ée]narios?', 'Scénarios'],
  ['sensibilit[ée]', 'Sensibilité'],
  ['taux d[’\']actualisation', 'Taux d’actualisation'],
  ['projection|croissance', 'Projection'],
  ['part investisseur', 'Part investisseur'],
  ['marge nette', 'Marge nette'],
  ['tr[ée]sorerie|cash-flow|flux net', 'Trésorerie'],
  ['cases jaunes', 'Cases jaunes'],
  ['\\bTVA\\b', 'TVA'],
  ['endettement', 'Endettement'],
  ['pr[ée]visionnel', 'Prévisionnel'],
];

const XR = new RegExp(XT.map((t) => '(' + t[0] + ')').join('|'), 'gi');
let XI: number[] | null = null;

export function linkGlossaryHtml(html: string, selfIdx: number): { html: string; rel: number[] } {
  if (!XI) XI = XT.map((t) => HELP.findIndex((h) => h[1].startsWith(t[1])));
  const d = document.createElement('div');
  d.innerHTML = html;
  const seen = new Set<number>([selfIdx]);
  const rel: number[] = [];
  const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT);
  const ns: Text[] = [];
  while (w.nextNode()) ns.push(w.currentNode as Text);

  ns.forEach((n) => {
    if (n.parentElement?.closest('a,button')) return;
    const t = n.nodeValue || '';
    let m: RegExpExecArray | null;
    let last = 0;
    let f: DocumentFragment | null = null;
    XR.lastIndex = 0;

    while ((m = XR.exec(t))) {
      const s = m[0];
      const matchIdx = m.slice(1).findIndex((x) => x !== undefined);
      const idx = XI![matchIdx];
      if (idx < 0 || seen.has(idx) || (/^[A-Za-z]{2,3}$/.test(s) && s !== s.toUpperCase())) {
        continue;
      }
      if (!f) f = document.createDocumentFragment();
      f.append(t.slice(last, m.index));
      const a = document.createElement('a');
      a.className = 'gt';
      a.setAttribute('role', 'button');
      a.tabIndex = 0;
      a.dataset.gt = String(idx);
      a.title = 'Voir : ' + HELP[idx][1];
      a.textContent = s;
      f.append(a);
      last = m.index + s.length;
      seen.add(idx);
      rel.push(idx);
    }
    if (f) {
      f.append(t.slice(last));
      n.replaceWith(f);
    }
  });

  return { html: d.innerHTML, rel };
}

export function renderHelpEntry(i: number, c: HelpContext) {
  const e = HELP[i];
  const ev = (x: string | ((ctx: HelpContext) => string)) => (typeof x === 'function' ? x(c) : x);
  const def = cuText(ev(e[2]), c.cur, c.rate);
  const fm =
    e[3] && e[3] !== '—'
      ? `<div class="rounded-lg bg-[var(--hd)] px-3 py-2 font-num text-xs overflow-x-auto my-2">${e[3]}</div>`
      : '';
  const exText = cuText(ev(e[4]), c.cur, c.rate);
  const whyText = cuText(e[5], c.cur, c.rate);

  const raw = `<p class="my-2 text-sm leading-relaxed">${def}</p>${fm}<div class="my-2.5 rounded-xl bg-[color-mix(in_srgb,var(--g)_10%,transparent)] px-3.5 py-2.5 text-sm"><b class="block text-xs font-semibold text-[var(--mut)] mb-0.5">${
    typeof e[4] === 'function' ? 'Avec vos chiffres (se met à jour en direct)' : 'Exemple'
  }</b><span>${exText}</span></div><div class="my-2.5 border-l-2 border-[var(--p)] pl-3 text-sm"><b class="block text-xs font-semibold text-[var(--mut)] mb-0.5">Pourquoi c’est important</b><span>${whyText}</span></div>`;

  const linked = linkGlossaryHtml(raw, i);
  const plainText = raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  return {
    html: linked.html,
    rel: linked.rel,
    txt: plainText,
    hasTarget: !!e[0],
  };
}

export function findHelpIndexByLabel(label: string): number {
  const t = label.trim();
  return HELP.findIndex((h) => h[0] && h[0].test(t));
}
