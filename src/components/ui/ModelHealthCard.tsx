import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  LayoutDashboard,
  ShieldCheck,
} from 'lucide-react';
import type { CheckSeverity, FinanceState, FullAnalysis } from '../../types/finance';
import { computeModelHealth } from '../../engine/finance';

interface ModelHealthCardProps {
  state: FinanceState;
  analysis: FullAnalysis;
  onJumpToTarget?: (tab: number, tg: string[], sev?: CheckSeverity) => void;
  onInViewChange?: (inView: boolean) => void;
}

const SEV_META: Record<CheckSeverity, { label: string; cls: string }> = {
  1: {
    label: 'Critique',
    cls: 'bg-[color-mix(in_srgb,var(--r)_14%,transparent)] text-[var(--r)]',
  },
  2: {
    label: 'Important',
    cls: 'bg-[color-mix(in_srgb,var(--a)_16%,transparent)] text-[var(--a)]',
  },
  3: {
    label: 'Info',
    cls: 'bg-[color-mix(in_srgb,var(--b)_14%,transparent)] text-[var(--b)]',
  },
};

export const ModelHealthCard: React.FC<ModelHealthCardProps> = ({
  state,
  analysis,
  onJumpToTarget,
  onInViewChange,
}) => {
  const report = useMemo(() => computeModelHealth(state, analysis), [state, analysis]);
  const [expanded, setExpanded] = useState(report.openCount > 0);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!onInViewChange) return;
    const el = sectionRef.current;
    if (!el) return;

    let lastVisible: boolean | null = null;
    const emit = (v: boolean) => {
      if (lastVisible !== v) {
        lastVisible = v;
        onInViewChange(v);
      }
    };

    const checkRect = () => {
      const rect = el.getBoundingClientRect();
      const vw = window.innerWidth || document.documentElement.clientWidth;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const topBoundary = 64; // sticky TopBar height
      const isVisible =
        rect.bottom > topBoundary + 12 &&
        rect.top < vh - 12 &&
        rect.right > 0 &&
        rect.left < vw;
      emit(isVisible);
    };

    checkRect();

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        () => {
          checkRect();
        },
        { threshold: [0, 0.05, 0.25], rootMargin: '-64px 0px 0px 0px' }
      );
      observer.observe(el);
    }

    window.addEventListener('scroll', checkRect, { passive: true });
    window.addEventListener('resize', checkRect, { passive: true });

    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', checkRect);
      window.removeEventListener('resize', checkRect);
    };
  }, [onInViewChange]);

  const toneVar =
    report.score >= 80 ? 'var(--g)' : report.score >= 55 ? 'var(--a)' : 'var(--r)';

  return (
    <section
      ref={sectionRef}
      data-model-health-inline="true"
      aria-label="Santé du modèle financier"
      className="rounded-2xl border border-[var(--ln)] bg-[var(--sf)] p-3.5 sm:p-5 mb-4 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl border border-[var(--ln)] grid place-items-center shrink-0"
            style={{
              backgroundColor: `color-mix(in srgb, ${toneVar} 12%, transparent)`,
              color: toneVar,
            }}
          >
            <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="m-0 font-display text-base font-bold text-[var(--ink)] tracking-tight">
                Santé du modèle
              </h2>
              <span
                className="font-num text-xs font-bold px-2 py-0.5 rounded-md whitespace-nowrap"
                style={{
                  backgroundColor: `color-mix(in srgb, ${toneVar} 14%, transparent)`,
                  color: toneVar,
                }}
              >
                {report.score} / 100 · {report.grade}
              </span>
            </div>
            <p className="m-0 mt-0.5 text-xs text-[var(--mut)] leading-relaxed">
              {report.openCount === 0
                ? 'Tous les contrôles de cohérence comptable et financière sont validés.'
                : `${report.openCount} point(s) ouvert(s) sur ${report.checks.length} contrôles structurants.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <div className="flex-1 sm:w-40 md:w-44 h-2 rounded-full bg-[var(--sf2)] border border-[var(--ln)] overflow-hidden min-w-[60px]">
            <div
              className="h-full transition-all duration-300"
              style={{ width: `${report.score}%`, backgroundColor: toneVar }}
            />
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="no-print inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] hover:bg-[var(--hd)] text-xs font-semibold text-[var(--ink)] cursor-pointer transition-colors shrink-0 whitespace-nowrap"
          >
            <Activity className="w-3.5 h-3.5 text-[var(--p)]" />
            <span>Détails ({report.checks.length})</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5 text-[var(--mut)]" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-[var(--mut)]" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 pt-3.5 border-t border-[var(--ln)] overflow-x-auto max-w-full">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Contrôle</th>
                <th>Statut / Gravité</th>
                <th>Observation</th>
                <th>Correction proposée</th>
                <th className="no-print text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {report.checks.map((c) => {
                const sevMeta = SEV_META[c.sev];
                return (
                  <tr key={c.id}>
                    <td className="font-medium text-[var(--ink)] min-w-[140px]">{c.label}</td>
                    <td>
                      {c.ok ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-[color-mix(in_srgb,var(--g)_14%,transparent)] text-[var(--g)] whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          OK
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap ${sevMeta.cls}`}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {sevMeta.label} (−{c.penalty})
                        </span>
                      )}
                    </td>
                    <td className="font-num text-xs text-[var(--mut)] min-w-[140px]">{c.detail}</td>
                    <td className="nt text-xs text-[var(--ink)] min-w-[180px]">
                      {c.ok ? '—' : c.fix}
                    </td>
                    <td className="no-print text-right">
                      {onJumpToTarget && (
                        <button
                          type="button"
                          onClick={() => onJumpToTarget(c.tab, c.tg, c.sev)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--ln)] bg-[var(--sf2)] hover:border-[var(--p)] hover:text-[var(--p)] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <span>{c.ok ? 'Voir' : 'Corriger'}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

interface FloatingModelHealthDockProps {
  visible: boolean;
  state: FinanceState;
  analysis: FullAnalysis;
  activeTab: number;
  hasBottomBar?: boolean;
  onJumpToTarget?: (tab: number, tg: string[], sev?: CheckSeverity) => void;
  onGoDashboard?: () => void;
}

export const FloatingModelHealthDock: React.FC<FloatingModelHealthDockProps> = ({
  visible,
  state,
  analysis,
  activeTab,
  hasBottomBar = false,
  onJumpToTarget,
  onGoDashboard,
}) => {
  const [expanded, setExpanded] = useState(false);
  const report = useMemo(() => computeModelHealth(state, analysis), [state, analysis]);

  useEffect(() => {
    if (!visible) setExpanded(false);
  }, [visible]);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded]);

  if (!visible) return null;

  const toneVar =
    report.score >= 80 ? 'var(--g)' : report.score >= 55 ? 'var(--a)' : 'var(--r)';
  const bottomCls = hasBottomBar ? 'bottom-16 sm:bottom-[4.5rem]' : 'bottom-3 sm:bottom-4';

  if (!expanded) {
    return (
      <div
        className={`no-print animate-panel fixed right-3 sm:right-4 ${bottomCls} z-40 max-w-[calc(100vw-24px)]`}
      >
        <div className="rounded-2xl border border-[var(--ln)] bg-[color-mix(in_srgb,var(--sf)_96%,transparent)] backdrop-blur-md shadow-xl px-2.5 sm:px-3 py-2 flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-expanded={false}
            aria-label={`Santé du modèle ${report.score} sur 100, ouvrir les détails`}
            className="flex items-center gap-2 min-w-0 cursor-pointer text-left group"
          >
            <span
              className="w-8 h-8 rounded-lg border border-[var(--ln)] grid place-items-center shrink-0"
              style={{
                backgroundColor: `color-mix(in srgb, ${toneVar} 14%, transparent)`,
                color: toneVar,
              }}
            >
              <ShieldCheck className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5">
                <span className="font-display text-xs font-bold text-[var(--ink)] truncate">
                  <span className="hidden min-[380px]:inline">Santé du modèle</span>
                  <span className="min-[380px]:hidden">Santé</span>
                </span>
                <span
                  className="font-num text-[11px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${toneVar} 14%, transparent)`,
                    color: toneVar,
                  }}
                >
                  {report.score}/100
                </span>
              </span>
              <span className="hidden sm:flex items-center gap-2 mt-1">
                <span className="w-20 h-1.5 rounded-full bg-[var(--sf2)] border border-[var(--ln)] overflow-hidden">
                  <span
                    className="block h-full transition-all duration-300"
                    style={{ width: `${report.score}%`, backgroundColor: toneVar }}
                  />
                </span>
                <span className="text-[11px] text-[var(--mut)] whitespace-nowrap">
                  {report.openCount === 0
                    ? 'Tout OK'
                    : `${report.openCount} ouvert${report.openCount > 1 ? 's' : ''}`}
                </span>
              </span>
            </span>
          </button>

          {report.openCount > 0 && (
            <span
              className="sm:hidden font-num text-[11px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap shrink-0"
              style={{
                backgroundColor: `color-mix(in srgb, ${toneVar} 14%, transparent)`,
                color: toneVar,
              }}
            >
              {report.openCount}!
            </span>
          )}

          {activeTab !== 0 && onGoDashboard && (
            <button
              type="button"
              onClick={onGoDashboard}
              title="Revenir en tête du Dashboard"
              aria-label="Revenir en tête du Dashboard"
              className="w-7 h-7 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] text-[var(--mut)] hover:text-[var(--p)] hover:border-[var(--p)] grid place-items-center cursor-pointer shrink-0 transition-colors"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label="Déplier le panneau Santé du modèle"
            title="Voir les contrôles de santé du modèle"
            className="w-7 h-7 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] text-[var(--ink)] hover:border-[var(--p)] hover:text-[var(--p)] grid place-items-center cursor-pointer shrink-0 transition-colors"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Santé du modèle financier (panneau flottant)"
      className={`no-print animate-panel fixed right-3 sm:right-4 ${bottomCls} z-45 w-[min(460px,calc(100vw-24px))] max-h-[calc(100dvh-150px)] flex flex-col rounded-2xl border border-[var(--ln)] bg-[var(--sf)] shadow-2xl overflow-hidden`}
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-[var(--ln)] bg-[var(--sf)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-8 h-8 rounded-lg border border-[var(--ln)] grid place-items-center shrink-0"
            style={{
              backgroundColor: `color-mix(in srgb, ${toneVar} 14%, transparent)`,
              color: toneVar,
            }}
          >
            <ShieldCheck className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <strong className="font-display text-sm font-bold text-[var(--ink)] truncate">
                Santé du modèle
              </strong>
              <span
                className="font-num text-[11px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap"
                style={{
                  backgroundColor: `color-mix(in srgb, ${toneVar} 14%, transparent)`,
                  color: toneVar,
                }}
              >
                {report.score} / 100 · {report.grade}
              </span>
            </div>
            <div className="text-[11px] text-[var(--mut)] truncate">
              {report.openCount === 0
                ? 'Tous les contrôles sont validés'
                : `${report.openCount} point(s) ouvert(s) sur ${report.checks.length}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {activeTab !== 0 && onGoDashboard && (
            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                onGoDashboard();
              }}
              className="h-7 px-2 rounded-lg border border-[var(--ln)] bg-[var(--sf2)] hover:border-[var(--p)] text-[11px] font-semibold text-[var(--ink)] inline-flex items-center gap-1 cursor-pointer"
              title="Revenir au Dashboard"
            >
              <LayoutDashboard className="w-3 h-3 text-[var(--p)]" />
              <span className="hidden min-[380px]:inline">Dashboard</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded(false)}
            aria-label="Réduire le panneau Santé du modèle"
            title="Réduire"
            className="w-7 h-7 rounded-lg grid place-items-center text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)] cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Progress strip */}
      <div className="px-3.5 py-2 bg-[var(--sf2)] border-b border-[var(--ln)] shrink-0">
        <div className="w-full h-1.5 rounded-full bg-[var(--sf)] border border-[var(--ln)] overflow-hidden">
          <div
            className="h-full transition-all duration-300"
            style={{ width: `${report.score}%`, backgroundColor: toneVar }}
          />
        </div>
      </div>

      {/* Scrollable checks list */}
      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[var(--ln)]">
        {report.checks.map((c) => {
          const sevMeta = SEV_META[c.sev];
          return (
            <div key={c.id} className="px-3.5 py-2.5 flex flex-col gap-1 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-[var(--ink)] leading-snug min-w-0">
                  {c.label}
                </div>
                {c.ok ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[color-mix(in_srgb,var(--g)_14%,transparent)] text-[var(--g)] shrink-0">
                    <CheckCircle2 className="w-3 h-3" />
                    OK
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold shrink-0 whitespace-nowrap ${sevMeta.cls}`}
                  >
                    <AlertTriangle className="w-3 h-3" />
                    {sevMeta.label} (−{c.penalty})
                  </span>
                )}
              </div>
              <div className="font-num text-[11.5px] text-[var(--mut)] break-words">
                {c.detail}
              </div>
              {(!c.ok || onJumpToTarget) && (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11.5px] text-[var(--ink)] min-w-0 flex-1">
                    {c.ok ? 'Cohérence vérifiée' : c.fix}
                  </span>
                  {onJumpToTarget && (
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToTarget(c.tab, c.tg, c.sev);
                        if (window.innerWidth < 768) setExpanded(false);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--ln)] bg-[var(--sf2)] hover:border-[var(--p)] hover:text-[var(--p)] text-[11px] font-semibold cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                    >
                      <span>{c.ok ? 'Voir' : 'Corriger'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

