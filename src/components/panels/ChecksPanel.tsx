import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  GripHorizontal,
  Info,
  MapPin,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AuditCheck,
  CurrencyCode,
  FinanceState,
  FullAnalysis,
  RateMap,
  ResolvedGhost,
} from '../../types/finance';
import { cuText, d1, f0 } from '../../engine/currency';
import { recoData } from '../../engine/finance';

const SEV_LABEL = ['', 'Critique', 'Important', 'Info'];

interface ChecksPanelProps {
  checksList: AuditCheck[];
  ghosts: ResolvedGhost[];
  state: FinanceState;
  analysis: FullAnalysis;
  cur: CurrencyCode;
  rate: RateMap;
  chkOpen: boolean;
  onToggleChkOpen: (open: boolean) => void;
  activeMark: { id: string; sev: 1 | 2 | 3 } | null;
  resolvedFlash: boolean;
  onGoCheck: (id: string) => void;
  onClearMark: () => void;
}

export const ChecksPanel: React.FC<ChecksPanelProps> = ({
  checksList,
  ghosts,
  state,
  analysis,
  cur,
  rate,
  chkOpen,
  onToggleChkOpen,
  activeMark,
  resolvedFlash,
  onGoCheck,
  onClearMark,
}) => {
  const inlineRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const [showFloatingChip, setShowFloatingChip] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerHeight, setDrawerHeight] = useState<number>(() => {
    try {
      const h = Number(localStorage.getItem('jcgs-ckh') || 0);
      return h >= 180 ? h : 360;
    } catch {
      return 360;
    }
  });

  useEffect(() => {
    const onScroll = () => {
      if (!inlineRef.current) return;
      const rect = inlineRef.current.getBoundingClientRect();
      setShowFloatingChip(rect.bottom < 72);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const rec = recoData(state, analysis);
  const moisCouv = rec.fc > 0 ? d1(state.buf / rec.fc) + ' mois' : '—';
  const critCount = checksList.filter((x) => x.sev === 1).length;
  const warnCount = checksList.filter((x) => x.sev === 2).length;
  const urgentCount = critCount + warnCount;

  const renderRecoCard = (compact = false) => (
    <div
      className={`flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3 rounded-xl border px-3.5 py-3 my-2.5 ${
        rec.ok
          ? 'border-[color-mix(in_srgb,var(--p)_28%,transparent)] bg-[color-mix(in_srgb,var(--p)_6%,transparent)]'
          : 'border-[color-mix(in_srgb,var(--a)_38%,transparent)] bg-[color-mix(in_srgb,var(--a)_8%,transparent)]'
      } ${compact ? 'py-2.5' : ''}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div
          className="w-8 h-8 rounded-lg grid place-items-center text-[var(--on)] shrink-0 mt-0.5"
          style={{ background: 'linear-gradient(135deg, var(--pb), var(--tb))' }}
        >
          <Wallet className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[var(--mut)]">Cash buffer recommandé</div>
          <div className="font-num font-bold text-base text-[var(--ink)]">
            {cuText(`${f0(rec.rec, cur, rate)} Ar`, cur, rate)}
          </div>
          {!compact && (
            <div className="text-xs text-[var(--mut)] mt-0.5 leading-relaxed">
              {cuText(
                `= 3 mois de charges fixes (${f0(rec.fc, cur, rate)} Ar par mois) : environ 1 mois avant les premières ventes, 1 mois de retard de paiement ou de commande, 1 mois d’imprévus.`,
                cur,
                rate
              )}
            </div>
          )}
        </div>
      </div>
      <div className="text-left sm:text-right shrink-0 space-y-0.5">
        <span
          className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${
            rec.ok
              ? 'bg-[color-mix(in_srgb,var(--g)_15%,transparent)] text-[var(--g)]'
              : 'bg-[color-mix(in_srgb,var(--r)_16%,transparent)] text-[var(--r)]'
          }`}
        >
          {rec.ok ? 'Suffisant ✓' : 'Insuffisant'}
        </span>
        <div className="text-xs text-[var(--mut)] font-num">
          {cuText(
            `Actuel : ${f0(state.buf, cur, rate)} Ar (${moisCouv})${
              rec.ok ? '' : ` · manque ${f0(rec.rec - state.buf, cur, rate)} Ar`
            }`,
            cur,
            rate
          )}
        </div>
        {!compact && (
          <div className="text-xs text-[var(--mut)] font-num">
            {cuText(`Fonds avec ce buffer : ${f0(rec.F, cur, rate)} Ar`, cur, rate)}
          </div>
        )}
      </div>
    </div>
  );

  const combinedItems = (() => {
    const rows: Array<{ type: 'check'; item: AuditCheck } | { type: 'ghost'; item: ResolvedGhost }> =
      checksList.map((item) => ({ type: 'check', item }));
    [...ghosts]
      .sort((a, b) => a.idx - b.idx)
      .forEach((g) => {
        rows.splice(Math.min(g.idx, rows.length), 0, { type: 'ghost', item: g });
      });
    return rows;
  })();

  const renderCheckList = () => (
    <ul className="divide-y divide-[var(--ln)] m-0 p-0 list-none">
      {combinedItems.map((entry) => {
        if (entry.type === 'ghost') {
          const g = entry.item;
          return (
            <li
              key={`ghost-${g.id}`}
              className="flex items-center gap-3 py-2.5 px-2 rounded-lg bg-[color-mix(in_srgb,var(--g)_12%,transparent)] transition-all"
            >
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-[color-mix(in_srgb,var(--g)_20%,transparent)] text-[var(--g)] shrink-0">
                <Check className="w-3 h-3 check-draw-path" strokeWidth={3} />
                Résolu
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-[var(--ink)] line-through decoration-[var(--g)]">
                  {g.title}
                </div>
                <div className="text-xs font-medium text-[var(--g)]">Point résolu</div>
              </div>
            </li>
          );
        }

        const x = entry.item;
        const isActive = activeMark?.id === x.id;
        const sevCls =
          x.sev === 1
            ? 'bg-[color-mix(in_srgb,var(--m1)_16%,transparent)] text-[var(--m1)]'
            : x.sev === 2
            ? 'bg-[color-mix(in_srgb,var(--m2)_16%,transparent)] text-[var(--m2)]'
            : 'bg-[color-mix(in_srgb,var(--m3)_16%,transparent)] text-[var(--m3)]';
        const sevColor =
          x.sev === 1 ? 'var(--m1)' : x.sev === 2 ? 'var(--m2)' : 'var(--m3)';

        return (
          <li key={x.id}>
            <button
              type="button"
              onClick={() => onGoCheck(x.id)}
              className={`w-full text-left flex items-start gap-3 py-3 px-2.5 rounded-lg transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[color-mix(in_srgb,var(--p)_10%,transparent)]'
                  : 'hover:bg-[var(--hd)]'
              }`}
              style={isActive ? { boxShadow: `inset 3px 0 0 ${sevColor}` } : undefined}
            >
              <span
                className={`mt-0.5 min-w-[74px] text-center px-2 py-0.5 rounded text-[11.5px] font-semibold shrink-0 ${sevCls}`}
              >
                {SEV_LABEL[x.sev]}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-[var(--ink)]">{x.title}</span>
                <span
                  className="block text-xs text-[var(--mut)] mt-0.5 leading-relaxed [&_b]:text-[var(--ink)] [&_b]:font-semibold"
                  dangerouslySetInnerHTML={{ __html: x.msg }}
                />
                <span
                  className="inline-flex items-center gap-1 text-xs font-semibold mt-1"
                  style={{ color: sevColor }}
                >
                  <MapPin className="w-3 h-3" />
                  {x.where}
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--mut)] self-center shrink-0" />
            </button>
          </li>
        );
      })}
    </ul>
  );

  const handleResizePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const y0 = e.clientY;
    const h0 = drawerRef.current?.offsetHeight || drawerHeight;
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(180, Math.min(window.innerHeight - 100, h0 + (ev.clientY - y0)));
      setDrawerHeight(next);
    };
    const onUp = () => {
      target.removeEventListener('pointermove', onMove as EventListener);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onUp);
      try {
        localStorage.setItem('jcgs-ckh', String(Math.round(drawerRef.current?.offsetHeight || drawerHeight)));
      } catch {
        // ignore
      }
    };
    target.addEventListener('pointermove', onMove as EventListener);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onUp);
  };

  const activeCheck = activeMark ? checksList.find((c) => c.id === activeMark.id) : null;

  return (
    <>
      {/* Inline Collapsible Banner */}
      <div
        ref={inlineRef}
        className="chk mb-4 rounded-2xl border border-[var(--ln)] bg-[var(--sf)] px-4 py-1"
      >
        <button
          type="button"
          onClick={() => onToggleChkOpen(!chkOpen)}
          aria-expanded={chkOpen}
          className="w-full py-2.5 flex items-center flex-wrap gap-2 text-left cursor-pointer"
        >
          <Info className="w-4 h-4 text-[var(--p)] shrink-0" />
          <span className="font-display font-semibold text-sm text-[var(--ink)]">
            Contrôles automatiques
          </span>
          {critCount > 0 && (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-[color-mix(in_srgb,var(--m1)_16%,transparent)] text-[var(--m1)]">
              {critCount} critique{critCount > 1 ? 's' : ''}
            </span>
          )}
          {warnCount > 0 && (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-[color-mix(in_srgb,var(--m2)_16%,transparent)] text-[var(--m2)]">
              {warnCount} à surveiller
            </span>
          )}
          {critCount === 0 && warnCount === 0 && (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-[color-mix(in_srgb,var(--g)_15%,transparent)] text-[var(--g)]">
              Rien d’urgent ✓
            </span>
          )}
          <span className="text-xs text-[var(--mut)] ml-1">
            touchez un point pour le localiser
          </span>
          <ChevronDown
            className={`w-4 h-4 text-[var(--mut)] ml-auto transition-transform duration-150 ${
              chkOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {chkOpen && (
          <div className="pb-3 pt-1 border-t border-[var(--ln)]">
            {renderRecoCard(false)}
            <p className="text-xs text-[var(--mut)] my-2">
              <b className="text-[var(--m1)]">Critique</b> : le plan ne peut pas tenir tel quel.{' '}
              <b className="text-[var(--m2)]">Important</b> : hypothèse risquée à valider.{' '}
              <b className="text-[var(--m3)]">Info</b> : limite du modèle. Touchez une ligne pour
              accéder directement à la case concernée.
            </p>
            {renderCheckList()}
          </div>
        )}
      </div>

      {/* Floating Chip when scrolled past */}
      {showFloatingChip && !drawerOpen && (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label={`Contrôles automatiques : ${urgentCount} point(s)`}
          title="Ouvrir les contrôles automatiques"
          className="no-print fixed right-3 sm:right-4 top-20 z-40 w-10 h-10 sm:w-11 sm:h-11 rounded-xl border border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)] shadow-lg grid place-items-center hover:border-[var(--p)] cursor-pointer transition-colors"
        >
          <Info className="w-5 h-5 text-[var(--p)]" />
          <span
            className={`absolute -top-2 -right-2 min-w-[20px] h-5 px-1 rounded-full text-[11px] font-bold font-num text-white grid place-items-center border-2 border-[var(--bg)] ${
              urgentCount > 0 ? 'bg-[#dc2626]' : 'bg-[var(--g)]'
            }`}
          >
            {urgentCount > 0 ? urgentCount : <Check className="w-3 h-3" strokeWidth={3} />}
          </span>
        </button>
      )}

      {/* Floating Resizable Checks Drawer */}
      {drawerOpen && (
        <div
          ref={drawerRef}
          role="dialog"
          aria-label="Contrôles automatiques"
          style={{ height: `${drawerHeight}px` }}
          className="no-print animate-panel fixed right-3 sm:right-4 top-20 z-45 w-[min(460px,calc(100vw-24px))] min-h-[180px] max-h-[calc(100dvh-110px)] flex flex-col rounded-2xl border border-[var(--ln)] bg-[var(--sf)] shadow-2xl overflow-hidden"
        >
          <div className="px-4 py-2.5 border-b border-[var(--ln)] flex items-center gap-2 shrink-0">
            <Info className="w-4 h-4 text-[var(--p)] shrink-0" />
            <strong className="font-display text-sm font-semibold flex-1 truncate">
              Contrôles automatiques
            </strong>
            {critCount > 0 && (
              <span className="px-2 py-0.5 rounded text-xs font-semibold bg-[color-mix(in_srgb,var(--m1)_16%,transparent)] text-[var(--m1)]">
                {critCount}
              </span>
            )}
            {warnCount > 0 && (
              <span className="px-2 py-0.5 rounded text-xs font-semibold bg-[color-mix(in_srgb,var(--m2)_16%,transparent)] text-[var(--m2)]">
                {warnCount}
              </span>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Fermer"
              className="w-8 h-8 rounded-lg grid place-items-center text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="px-3 pt-1 shrink-0">{renderRecoCard(true)}</div>
          <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-2">{renderCheckList()}</div>
          <button
            type="button"
            onPointerDown={handleResizePointerDown}
            onDoubleClick={() => {
              localStorage.removeItem('jcgs-ckh');
              setDrawerHeight(360);
            }}
            aria-label="Glisser pour redimensionner"
            title="Glisser pour redimensionner · double-clic : taille par défaut"
            className="h-5 w-full border-t border-[var(--ln)] bg-[var(--hd)] text-[var(--mut)] hover:text-[var(--p)] grid place-items-center cursor-ns-resize shrink-0"
          >
            <GripHorizontal className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Bottom Active Target Bar (mkbar) */}
      {(activeCheck || resolvedFlash) && (
        <div className="no-print fixed bottom-4 left-1/2 lg:left-[calc(50%+120px)] -translate-x-1/2 z-40 flex items-center gap-2.5 max-w-[min(560px,calc(100vw-24px))] px-3.5 py-2 rounded-xl border border-[var(--ln)] bg-[var(--sf)] shadow-xl text-sm">
          {resolvedFlash ? (
            <>
              <span className="w-6 h-6 rounded-full bg-[var(--g)] text-[var(--on)] grid place-items-center shrink-0">
                <Check className="w-3.5 h-3.5 check-draw-path" strokeWidth={3} />
              </span>
              <span className="font-semibold text-[var(--g)]">Point résolu</span>
            </>
          ) : (
            activeCheck && (
              <>
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{
                    background:
                      activeCheck.sev === 1
                        ? 'var(--m1)'
                        : activeCheck.sev === 2
                        ? 'var(--m2)'
                        : 'var(--m3)',
                  }}
                />
                <span className="truncate font-medium">
                  <b>{SEV_LABEL[activeCheck.sev]}</b> · {activeCheck.title}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onToggleChkOpen(true);
                    inlineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[color-mix(in_srgb,var(--p)_12%,transparent)] text-[var(--p)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                  <span>Contrôles</span>
                </button>
                <button
                  type="button"
                  onClick={onClearMark}
                  aria-label="Effacer le repère"
                  className="p-1 rounded-lg text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            )
          )}
        </div>
      )}
    </>
  );
};
