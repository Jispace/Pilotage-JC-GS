import React, { useMemo, useState } from 'react';
import { ArrowLeft, MapPin, Search, X } from 'lucide-react';
import type { CurrencyCode, FinanceState, FullAnalysis, RateMap } from '../../types/finance';
import { HELP, renderHelpEntry } from '../../data/glossary';

interface GlossaryDrawerProps {
  open: boolean;
  initialTermIdx: number | null;
  onClose: () => void;
  state: FinanceState;
  analysis: FullAnalysis;
  cur: CurrencyCode;
  rate: RateMap;
  onJumpToTerm: (helpIdx: number) => void;
  onJumpToKey: (key: string) => void;
}

const nrm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const GlossaryDrawer: React.FC<GlossaryDrawerProps> = ({
  open,
  initialTermIdx,
  onClose,
  state,
  analysis,
  cur,
  rate,
  onJumpToTerm,
  onJumpToKey,
}) => {
  const [termIdx, setTermIdx] = useState<number | null>(initialTermIdx);
  const [history, setHistory] = useState<number[]>([]);
  const [query, setQuery] = useState('');
  const [openedAccordions, setOpenedAccordions] = useState<Set<number>>(new Set());

  React.useEffect(() => {
    if (open) {
      setTermIdx(initialTermIdx);
      setHistory([]);
    }
  }, [open, initialTermIdx]);

  const ctx = useMemo(
    () => ({ p: state, X: analysis, b: analysis.b, cur, rate }),
    [state, analysis, cur, rate]
  );

  const renderedAll = useMemo(
    () => HELP.map((e, i) => ({ i, title: e[1], ...renderHelpEntry(i, ctx) })),
    [ctx]
  );

  if (!open) return null;

  const isTermView = termIdx !== null && termIdx >= 0 && termIdx < HELP.length;
  const currentTitle = isTermView ? HELP[termIdx!][1] : 'Glossaire et aide';

  const filteredList = (() => {
    const words = nrm(query.trim()).split(/\s+/).filter(Boolean);
    if (!words.length) return renderedAll;
    return renderedAll.filter((o) => {
      const h = nrm(o.title + ' ' + o.txt);
      return words.every((w) =>
        new RegExp('(?:^|[^a-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(h)
      );
    });
  })();

  const handleContentClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const gt = target.closest('[data-gt]') as HTMLElement | null;
    if (gt) {
      const nextIdx = Number(gt.dataset.gt);
      if (isTermView && termIdx !== null) {
        setHistory((h) => [...h, termIdx]);
      }
      setTermIdx(nextIdx);
      return;
    }
    const gk = target.closest('[data-gk]') as HTMLElement | null;
    if (gk && gk.dataset.gk) {
      onJumpToKey(gk.dataset.gk);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Glossaire et aide"
      className="no-print animate-panel fixed right-3 sm:right-4 top-20 z-50 w-[min(430px,calc(100vw-24px))] h-[min(600px,calc(100dvh-110px))] flex flex-col rounded-2xl border border-[var(--ln)] bg-[var(--sf)] shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="p-3.5 border-b border-[var(--ln)] bg-[var(--sf)] shrink-0">
        <div className="flex items-center gap-2">
          {isTermView && (
            <button
              type="button"
              onClick={() => {
                if (history.length > 0) {
                  const prev = history[history.length - 1];
                  setHistory((h) => h.slice(0, -1));
                  setTermIdx(prev);
                } else {
                  setTermIdx(null);
                }
              }}
              aria-label="Retour au glossaire"
              className="w-8 h-8 rounded-lg grid place-items-center text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <strong className="font-display text-[15px] font-semibold text-[var(--ink)] flex-1 truncate">
            {currentTitle}
          </strong>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le glossaire"
            className="w-8 h-8 rounded-lg grid place-items-center text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative mt-2.5">
          <Search className="w-3.5 h-3.5 text-[var(--mut)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (isTermView) setTermIdx(null);
            }}
            placeholder="Rechercher un terme"
            aria-label="Rechercher un terme"
            className="w-full h-9 pl-8 pr-3 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)] text-sm placeholder:text-[var(--mut)] focus:outline-none focus:border-[var(--p)]"
          />
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3" onClick={handleContentClick}>
        {isTermView && termIdx !== null ? (
          <div>
            <div dangerouslySetInnerHTML={{ __html: renderedAll[termIdx].html }} />
            {renderedAll[termIdx].rel.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-3 mb-2">
                <span className="text-xs font-semibold text-[var(--mut)] mr-1">Voir aussi</span>
                {renderedAll[termIdx].rel.map((j) => (
                  <button
                    key={j}
                    type="button"
                    data-gt={j}
                    className="px-2.5 py-1 rounded-full border border-[var(--ln)] text-xs font-semibold text-[var(--p)] hover:bg-[color-mix(in_srgb,var(--p)_10%,transparent)] cursor-pointer"
                  >
                    {HELP[j][1]}
                  </button>
                ))}
              </div>
            )}
            {renderedAll[termIdx].hasTarget && (
              <button
                type="button"
                onClick={() => onJumpToTerm(termIdx)}
                className="mt-3 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[var(--p)] text-[var(--on)] text-xs font-semibold cursor-pointer hover:opacity-95"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Voir dans l’application</span>
              </button>
            )}
          </div>
        ) : filteredList.length > 0 ? (
          <div className="divide-y divide-[var(--ln)]">
            {filteredList.map((o) => {
              const isOpen = openedAccordions.has(o.i);
              return (
                <details
                  key={o.i}
                  open={isOpen}
                  onToggle={(e) => {
                    const next = new Set(openedAccordions);
                    if ((e.target as HTMLDetailsElement).open) next.add(o.i);
                    else next.delete(o.i);
                    setOpenedAccordions(next);
                  }}
                  className="py-2"
                >
                  <summary className="cursor-pointer font-display text-sm font-semibold text-[var(--ink)] py-1">
                    {o.title}
                  </summary>
                  <div className="pt-1 pb-2">
                    <div dangerouslySetInnerHTML={{ __html: o.html }} />
                    {o.hasTarget && (
                      <button
                        type="button"
                        onClick={() => onJumpToTerm(o.i)}
                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--p)] text-[var(--on)] text-xs font-semibold cursor-pointer"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>Voir dans l’application</span>
                      </button>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-[var(--mut)] py-6 text-center">
            Aucun terme ne correspond à « {query.trim()} ».
          </p>
        )}
      </div>
    </div>
  );
};
