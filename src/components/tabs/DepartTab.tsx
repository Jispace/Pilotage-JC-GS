import React from 'react';
import { Flag, TrendingUp } from 'lucide-react';
import type { FullAnalysis } from '../../types/finance';
import { d1, f0, pc } from '../../engine/currency';
import { checks, full } from '../../engine/finance';
import { DualCashflowChartSvg } from '../ui/Charts';
import { IntroBanner, NumVal, SectionCard, StatusPill } from '../ui/SharedUI';
import type { TabProps } from './DashboardTab';

export const DepartTab: React.FC<TabProps> = ({
  state: p,
  analysis: X,
  cur,
  rate,
  onChangeValue,
}) => {
  const runOption = (sx: 'hs' | 'bs') => {
    const sp = { ...p, start: sx };
    const x = full(sp);
    const c = checks(sp, x, cur, rate);
    return { x, c };
  };

  const H = runOption('hs');
  const Bs = runOption('bs');

  const idH = new Set(H.c.map((k) => k.id));
  const idB = new Set(Bs.c.map((k) => k.id));
  const com = H.c.filter((k) => idB.has(k.id) && k.sev < 3);
  const uq = (o: ReturnType<typeof runOption>, other: Set<string>) =>
    o.c.filter((k) => k.sev < 3 && !other.has(k.id));

  const nm = (sx: 'hs' | 'bs') => (sx === 'hs' ? 'haute saison' : 'basse saison');

  const extra = (o: ReturnType<typeof runOption>, sx: 'hs' | 'bs') => {
    const ng = o.x.rows.slice(0, 12).filter((q) => q[3] < 0);
    const a = o.x.b[sx].rc;
    const c2 = o.x.b[sx === 'hs' ? 'bs' : 'hs'].rc;
    const d = c2 - a;
    const L2: { sev: 1 | 2 | 3; title: string; msg: string }[] = [
      {
        sev: 3,
        title: 'Rotation suivante à financer par les ventes',
        msg: `Après la rotation de démarrage en ${nm(sx)} (${f0(a, cur, rate)} Ar), la rotation en ${nm(
          sx === 'hs' ? 'bs' : 'hs'
        )} coûte ${f0(c2, cur, rate)} Ar, soit ${f0(Math.abs(d), cur, rate)} Ar de ${
          d >= 0 ? 'plus' : 'moins'
        } : elle sera financée par les encaissements de la première saison, pas par le fonds levé.`,
      },
    ];
    if (ng.length) {
      L2.unshift({
        sev: 2,
        title: 'Mois déficitaires en première année',
        msg: `${ng.length} des 12 premiers mois ont un résultat négatif (premier : mois ${ng[0][0]}).`,
      });
    }
    return L2;
  };

  const pts = (x: FullAnalysis) => {
    let c = -x.F;
    const a = [c];
    for (let i = 0; i < 24; i++) {
      c += x.rows[i][3];
      a.push(c);
    }
    return a;
  };

  const aH = pts(H.x);
  const aB = pts(Bs.x);
  const ok = (x: FullAnalysis) => x.van > 0 && x.tri !== null && x.tri > p.r;
  const pbT = (v: number | null) => (v === null ? '> 36 mois' : d1(v) + ' mois');
  const tr = (v: number | null) => (v === null ? 'n/d' : pc(v));

  const dF = H.x.F - Bs.x.F;
  const lowF: 'hs' | 'bs' = dF <= 0 ? 'hs' : 'bs';
  const fast: 'hs' | 'bs' | null =
    H.x.pb !== null && Bs.x.pb !== null && Math.abs(H.x.pb - Bs.x.pb) > 0.05
      ? H.x.pb < Bs.x.pb
        ? 'hs'
        : 'bs'
      : null;

  const renderBtn = (sx: 'hs' | 'bs') =>
    p.start === sx ? (
      <StatusPill tone="ok">Option choisie ✓</StatusPill>
    ) : (
      <button
        type="button"
        onClick={() => onChangeValue('start', sx)}
        className="px-3.5 py-1.5 rounded-lg bg-[var(--g)] text-[var(--on)] text-xs font-semibold cursor-pointer hover:opacity-90"
      >
        Choisir
      </button>
    );

  const renderAlertsBlock = (
    title: string,
    list: { sev: 1 | 2 | 3; title: string; msg: string }[],
    empty: string
  ) => (
    <SectionCard title={title} icon={<Flag className="w-4 h-4" />}>
      {list.length ? (
        <div className="space-y-3">
          {list.map((k, idx) => (
            <div key={idx} className="space-y-1">
              <div className="flex items-center gap-2">
                <StatusPill tone={k.sev === 1 ? 'bad' : k.sev === 2 ? 'warn' : 'ok'}>
                  {k.sev === 1 ? 'Critique' : k.sev === 2 ? 'Important' : 'À noter'}
                </StatusPill>
                <b className="text-sm text-[var(--ink)]">{k.title}</b>
              </div>
              <p
                className="m-0 text-xs text-[var(--mut)] leading-relaxed"
                dangerouslySetInnerHTML={{ __html: k.msg }}
              />
            </div>
          ))}
        </div>
      ) : (
        <p className="m-0 text-xs text-[var(--mut)]">{empty}</p>
      )}
    </SectionCard>
  );

  return (
    <div>
      <IntroBanner
        title="Démarrage : haute saison ou basse saison ?"
        text="Comparez les deux options côte à côte : investissement, indicateurs, courbe de trésorerie et points critiques propres à chaque option. L’option choisie alimente tout le reste de l’application."
      />

      <SectionCard title="Démarrage — les deux options" icon={<Flag className="w-4 h-4" />}>
        <div className="overflow-x-auto">
          <table className="fin-table">
            <thead>
              <tr>
                <th></th>
                <th>Haute saison</th>
                <th>Basse saison</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Rotation de démarrage (achat paddy + frais)</td>
                <td>{f0(H.x.b.hs.rc, cur, rate)}</td>
                <td>{f0(Bs.x.b.bs.rc, cur, rate)}</td>
              </tr>
              <tr>
                <td>Matériel + enregistrement</td>
                <td>{f0(p.mat + p.enr, cur, rate)}</td>
                <td>{f0(p.mat + p.enr, cur, rate)}</td>
              </tr>
              <tr>
                <td>Fonds de roulement</td>
                <td>{f0(H.x.fdr, cur, rate)}</td>
                <td>{f0(Bs.x.fdr, cur, rate)}</td>
              </tr>
              <tr>
                <td>Camion</td>
                <td>{f0(X.cam, cur, rate)}</td>
                <td>{f0(X.cam, cur, rate)}</td>
              </tr>
              <tr>
                <td>Cash buffer</td>
                <td>{f0(p.buf, cur, rate)}</td>
                <td>{f0(p.buf, cur, rate)}</td>
              </tr>
              <tr className="row-total">
                <td>Fonds à lever</td>
                <td>{f0(H.x.F, cur, rate)}</td>
                <td>{f0(Bs.x.F, cur, rate)}</td>
              </tr>
              <tr>
                <td>ROI (bénéfice A1 après IR / fonds)</td>
                <td>{pc(H.x.roi)}</td>
                <td>{pc(Bs.x.roi)}</td>
              </tr>
              <tr>
                <td>VAN (Ar)</td>
                <td>
                  <NumVal v={H.x.van} cur={cur} rate={rate} />
                </td>
                <td>
                  <NumVal v={Bs.x.van} cur={cur} rate={rate} />
                </td>
              </tr>
              <tr>
                <td>TRI</td>
                <td>{tr(H.x.tri)}</td>
                <td>{tr(Bs.x.tri)}</td>
              </tr>
              <tr>
                <td>Payback (mois, flux saisonniers)</td>
                <td>{pbT(H.x.pb)}</td>
                <td>{pbT(Bs.x.pb)}</td>
              </tr>
              <tr>
                <td>Verdict</td>
                <td>
                  <StatusPill tone={ok(H.x) ? 'ok' : 'bad'}>
                    {ok(H.x) ? 'Rentable ✓' : 'À revoir ✗'}
                  </StatusPill>
                </td>
                <td>
                  <StatusPill tone={ok(Bs.x) ? 'ok' : 'bad'}>
                    {ok(Bs.x) ? 'Rentable ✓' : 'À revoir ✗'}
                  </StatusPill>
                </td>
              </tr>
              <tr>
                <td>Votre choix</td>
                <td>{renderBtn('hs')}</td>
                <td>{renderBtn('bs')}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-xs text-[var(--mut)] mt-3 mb-0 leading-relaxed">
          <b className="text-[var(--ink)]">Fonds :</b> démarrer en {nm(lowF)} demande{' '}
          {f0(Math.abs(dF), cur, rate)} Ar de moins.
          {fast && (
            <>
              {' '}
              <b className="text-[var(--ink)]">Payback :</b> démarrer en {nm(fast)} récupère
              l’investissement {d1(Math.abs(H.x.pb! - Bs.x.pb!))} mois plus tôt.
            </>
          )}{' '}
          {fast && fast !== lowF ? (
            'Les deux critères divergent : à arbitrer selon votre trésorerie.'
          ) : (
            <b className="text-[var(--ink)]">Recommandation : démarrer en {nm(lowF)}.</b>
          )}
        </p>
      </SectionCard>

      <SectionCard
        title="Courbe de trésorerie cumulée — 24 mois"
        icon={<TrendingUp className="w-4 h-4" />}
      >
        <DualCashflowChartSvg hsCumul={aH} bsCumul={aB} />
        <p className="text-xs text-[var(--mut)] mt-3 mb-0 leading-relaxed">
          <span className="font-bold text-[var(--g)]">━</span> Haute saison · point bas{' '}
          {f0(Math.min(...aH), cur, rate)} Ar &nbsp;{' '}
          <span className="font-bold text-[var(--a)]">━</span> Basse saison · point bas{' '}
          {f0(Math.min(...aB), cur, rate)} Ar. La courbe part du fonds investi (négatif) et croise
          la ligne pointillée quand il est récupéré.
        </p>
      </SectionCard>

      {renderAlertsBlock(
        'Points critiques — démarrage en haute saison',
        [...uq(H, idB), ...extra(H, 'hs')],
        ''
      )}
      {renderAlertsBlock(
        'Points critiques — démarrage en basse saison',
        [...uq(Bs, idH), ...extra(Bs, 'bs')],
        'Aucun point critique spécifique à cette option.'
      )}
      {renderAlertsBlock(
        'Commun aux deux options',
        com.filter((k) => k.sev === 1),
        'Aucun point critique commun.'
      )}

      <p className="text-xs text-[var(--mut)]">
        {com.filter((k) => k.sev === 2).length} point(s) « Important » communs aux deux options :
        voir les contrôles automatiques du Dashboard.
      </p>
    </div>
  );
};
