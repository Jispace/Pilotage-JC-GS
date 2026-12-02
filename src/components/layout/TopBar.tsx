import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  FileDown,
  HelpCircle,
  Keyboard,
  Loader2,
  Menu,
  Moon,
  Palette,
  Printer,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type { CurrencyCode, SearchItem, ThemePreference } from '../../types/finance';
import { SYM } from '../../engine/currency';
import { TABS } from '../../engine/finance';

interface TopBarProps {
  activeTab: number;
  onOpenMobileNav: () => void;
  cur: CurrencyCode;
  currencyOpen: boolean;
  onToggleCurrency: () => void;
  helpOpen: boolean;
  onOpenHelp: () => void;
  paletteOpen: boolean;
  onTogglePalette: () => void;
  themePref: ThemePreference;
  onToggleTheme: () => void;
  searchItems: SearchItem[];
  onSelectSearchResult: (item: SearchItem) => void;
  onOpenExport: () => void;
  fastEntryMode: boolean;
  onToggleFastEntry: () => void;
  pdfBusy: boolean;
  onExportPdfSnapshot: () => void;
}

const nrm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onOpenMobileNav,
  cur,
  currencyOpen,
  onToggleCurrency,
  helpOpen,
  onOpenHelp,
  paletteOpen,
  onTogglePalette,
  themePref,
  onToggleTheme,
  searchItems,
  onSelectSearchResult,
  onOpenExport,
  fastEntryMode,
  onToggleFastEntry,
  pdfBusy,
  onExportPdfSnapshot,
}) => {
  const [query, setQuery] = useState('');
  const [openResults, setOpenResults] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const mobileWrapRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const words = nrm(query).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const score = (i: SearchItem) => {
      const l = nrm(i.lb);
      return l.startsWith(words[0]) ? 0 : l.includes(words[0]) ? 1 : 2;
    };
    return searchItems
      .filter((item) => words.every((w) => item.n.includes(w)))
      .sort((a, b) => score(a) - score(b))
      .slice(0, 9);
  }, [query, searchItems]);

  useEffect(() => {
    setActiveIdx(results.length ? 0 : -1);
  }, [results.length, query]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const inDesktop = wrapRef.current?.contains(target);
      const inMobile = mobileWrapRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setOpenResults(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const isEditing =
        t &&
        (t.tagName === 'INPUT' ||
          t.tagName === 'SELECT' ||
          t.tagName === 'TEXTAREA' ||
          t.isContentEditable);
      if (e.key === '/' && !isEditing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (window.innerWidth < 640) {
          setMobileSearchOpen(true);
          requestAnimationFrame(() => {
            mobileInputRef.current?.focus();
            mobileInputRef.current?.select();
          });
        } else {
          inputRef.current?.focus();
          inputRef.current?.select();
        }
      }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const currentTab = TABS[activeTab];
  const isDark =
    themePref === 'dark' ||
    (themePref === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const pickResult = (item: SearchItem) => {
    setOpenResults(false);
    setMobileSearchOpen(false);
    inputRef.current?.blur();
    mobileInputRef.current?.blur();
    onSelectSearchResult(item);
  };

  const handleSearchKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    ref: React.RefObject<HTMLInputElement | null>
  ) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!openResults) setOpenResults(true);
      else if (results.length) setActiveIdx((p) => (p + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length) setActiveIdx((p) => (p - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!openResults) setOpenResults(true);
      if (results[activeIdx]) pickResult(results[activeIdx]);
    } else if (e.key === 'Escape') {
      if (openResults) setOpenResults(false);
      else {
        setQuery('');
        setMobileSearchOpen(false);
        ref.current?.blur();
      }
    }
  };

  const renderResultsDropdown = (isMobile = false) =>
    openResults &&
    query.trim() && (
      <div
        role="listbox"
        className={`animate-panel z-50 overflow-y-auto p-1.5 rounded-xl border border-[var(--ln)] bg-[var(--sf)] shadow-xl ${
          isMobile
            ? 'mt-2 max-h-[55vh] w-full'
            : 'absolute top-[calc(100%+8px)] left-0 w-full min-w-[280px] max-w-[calc(100vw-24px)] max-h-[60vh]'
        }`}
      >
        {results.length ? (
          results.map((r, i) => (
            <button
              key={`${r.ti}-${r.lb}`}
              type="button"
              role="option"
              aria-selected={i === activeIdx}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pickResult(r)}
              className={`w-full text-left px-3 py-2 rounded-lg grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 cursor-pointer transition-colors ${
                i === activeIdx
                  ? 'bg-[color-mix(in_srgb,var(--p)_11%,transparent)]'
                  : 'hover:bg-[var(--hd)]'
              }`}
            >
              <span className="col-span-2 text-[11px] font-semibold text-[var(--p)] truncate">
                {TABS[r.ti].label}
              </span>
              <span className="text-sm font-medium text-[var(--ink)] truncate">{r.lb}</span>
              {r.vl && (
                <span className="text-xs font-num text-[var(--mut)] self-center truncate max-w-[120px] sm:max-w-[140px]">
                  {r.vl}
                </span>
              )}
            </button>
          ))
        ) : (
          <div className="py-4 px-3 text-center text-sm text-[var(--mut)]">
            Aucun résultat pour « {query.trim()} »
          </div>
        )}
      </div>
    );

  return (
    <div className="no-print sticky top-0 z-20">
      <header className="h-16 bg-[color-mix(in_srgb,var(--sf)_92%,transparent)] backdrop-blur-md border-b border-[var(--ln)] px-2.5 sm:px-4 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
        {/* Zone 1: Mobile nav trigger + Breadcrumb */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 sm:flex-initial">
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="lg:hidden w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)] grid place-items-center hover:border-[var(--p)] cursor-pointer shrink-0"
            aria-label="Ouvrir le menu des onglets"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-1.5 sm:gap-2 text-sm min-w-0">
            <span className="hidden md:inline text-[var(--mut)] whitespace-nowrap">
              {currentTab.group}
            </span>
            <span className="hidden md:inline text-[var(--ln-strong)]" aria-hidden="true">
              /
            </span>
            <span className="font-display font-semibold text-[var(--ink)] truncate">
              {currentTab.label}
            </span>
          </div>
        </div>

        {/* Zone 2: Global Search (inline >= sm) */}
        <div ref={wrapRef} className="hidden sm:block relative flex-1 max-w-md min-w-[150px]" role="search">
          <Search className="w-4 h-4 text-[var(--mut)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpenResults(true);
            }}
            onFocus={() => {
              if (query.trim()) setOpenResults(true);
            }}
            onKeyDown={(e) => handleSearchKeyDown(e, inputRef)}
            placeholder="Rechercher dans le site…"
            aria-label="Rechercher dans le site"
            aria-expanded={openResults && query.trim().length > 0}
            className="w-full h-9 pl-9 pr-12 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)] text-sm placeholder:text-[var(--mut)] focus:outline-none focus:bg-[var(--sf)] focus:border-[var(--p)] transition-colors"
          />
          {!query && (
            <kbd className="hidden md:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-num font-semibold text-[var(--mut)] border border-[var(--ln)] rounded px-1.5 py-0.5 pointer-events-none">
              /
            </kbd>
          )}
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setOpenResults(false);
                inputRef.current?.focus();
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md grid place-items-center text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)] cursor-pointer"
              aria-label="Effacer la recherche"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {renderResultsDropdown(false)}
        </div>

        {/* Zone 3: Workspace Utilities & Primary Export Action */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen((v) => {
                const next = !v;
                if (next) {
                  requestAnimationFrame(() => mobileInputRef.current?.focus());
                }
                return next;
              });
            }}
            aria-expanded={mobileSearchOpen}
            aria-label="Rechercher dans le site"
            title="Rechercher"
            className={`sm:hidden w-8 h-8 rounded-lg border grid place-items-center cursor-pointer transition-colors ${
              mobileSearchOpen
                ? 'border-[var(--p)] text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,transparent)]'
                : 'border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)] hover:border-[var(--p)]'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleFastEntry}
            aria-pressed={fastEntryMode}
            aria-label="Mode saisie rapide"
            title="Mode saisie rapide : naviguer entre les entrées numériques via Tab / Entrée"
            className={`hidden sm:inline-flex h-9 px-2.5 rounded-lg border text-xs font-semibold items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              fastEntryMode
                ? 'border-[var(--p)] text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,transparent)] ring-1 ring-[color-mix(in_srgb,var(--p)_30%,transparent)]'
                : 'border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)] hover:border-[var(--p)]'
            }`}
          >
            <Keyboard className={`w-3.5 h-3.5 ${fastEntryMode ? 'text-[var(--p)]' : 'text-[var(--mut)]'}`} />
            <span className="hidden xl:inline">Mode saisie rapide</span>
          </button>

          <button
            type="button"
            onClick={onToggleCurrency}
            aria-expanded={currencyOpen}
            title={`Devise d’affichage : ${cur === 'AR' ? 'Ariary' : cur === 'EUR' ? 'Euro' : 'Dollar'}`}
            className={`h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg border text-xs sm:text-sm font-semibold inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              currencyOpen
                ? 'border-[var(--p)] text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_8%,transparent)]'
                : 'border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)] hover:border-[var(--p)]'
            }`}
          >
            <ArrowLeftRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--mut)]" />
            <span className="font-num">{SYM[cur]}</span>
          </button>

          <button
            type="button"
            onClick={onOpenHelp}
            aria-expanded={helpOpen}
            aria-label="Aide et glossaire"
            title="Aide et glossaire"
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border grid place-items-center cursor-pointer transition-colors ${
              helpOpen
                ? 'border-[var(--p)] text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_8%,transparent)]'
                : 'border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)] hover:border-[var(--p)]'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePalette}
            aria-expanded={paletteOpen}
            aria-label="Personnaliser les couleurs"
            title="Couleurs du thème"
            className={`hidden sm:grid w-9 h-9 rounded-lg border place-items-center cursor-pointer transition-colors ${
              paletteOpen
                ? 'border-[var(--p)] text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_8%,transparent)]'
                : 'border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)] hover:border-[var(--p)]'
            }`}
          >
            <Palette className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Changer de thème clair/sombre"
            title="Changer de thème"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)] grid place-items-center hover:border-[var(--p)] cursor-pointer transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onExportPdfSnapshot}
            disabled={pdfBusy}
            aria-label="Exporter en PDF"
            title="Exporter l’onglet actif en PDF propre"
            className="h-8 sm:h-9 px-2 sm:px-2.5 lg:px-3 rounded-lg border border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--p)] hover:text-[var(--p)] cursor-pointer transition-colors whitespace-nowrap disabled:opacity-55"
          >
            {pdfBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--p)]" />
            ) : (
              <FileDown className="w-3.5 h-3.5 text-[var(--p)]" />
            )}
            <span className="hidden md:inline">{pdfBusy ? 'PDF…' : 'Exporter en PDF'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold text-[var(--on)] cursor-pointer transition-opacity hover:opacity-95 whitespace-nowrap"
            style={{ background: 'linear-gradient(135deg, var(--pb), var(--tb))' }}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Exporter</span>
          </button>
        </div>
      </header>

      {/* Mobile expandable search bar (< sm) */}
      {mobileSearchOpen && (
        <div
          ref={mobileWrapRef}
          role="search"
          className="sm:hidden border-b border-[var(--ln)] bg-[var(--sf)] px-3 py-2.5 shadow-md"
        >
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--mut)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={mobileInputRef}
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpenResults(true);
              }}
              onFocus={() => {
                if (query.trim()) setOpenResults(true);
              }}
              onKeyDown={(e) => handleSearchKeyDown(e, mobileInputRef)}
              placeholder="Rechercher dans le site…"
              aria-label="Rechercher dans le site (mobile)"
              className="w-full h-9 pl-9 pr-9 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)] text-sm placeholder:text-[var(--mut)] focus:outline-none focus:bg-[var(--sf)] focus:border-[var(--p)]"
            />
            <button
              type="button"
              onClick={() => {
                if (query) {
                  setQuery('');
                  setOpenResults(false);
                  mobileInputRef.current?.focus();
                } else {
                  setMobileSearchOpen(false);
                }
              }}
              aria-label={query ? 'Effacer la recherche' : 'Fermer la recherche'}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md grid place-items-center text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {renderResultsDropdown(true)}
        </div>
      )}
    </div>
  );
};

interface WorkspaceHeroProps {
  onQuickPrint: () => void;
  onOpenExport: () => void;
  fastEntryMode?: boolean;
  onToggleFastEntry?: () => void;
  paletteOpen?: boolean;
  onTogglePalette?: () => void;
}

export const WorkspaceHero: React.FC<WorkspaceHeroProps> = ({
  onQuickPrint,
  onOpenExport,
  fastEntryMode = false,
  onToggleFastEntry,
  paletteOpen = false,
  onTogglePalette,
}) => {
  return (
    <div className="no-print mb-5 rounded-2xl border border-[var(--ln)] bg-[var(--sf)] px-3.5 sm:px-5 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-3 sm:gap-4 min-w-0">
      <div className="min-w-0 flex-1">
        <h2 className="m-0 font-display text-lg sm:text-xl lg:text-2xl font-bold tracking-tight text-[var(--ink)] break-words">
          Bonjour Jim — Pilotage financier JC-GS SARL
        </h2>
        <p className="m-0 mt-1 text-xs sm:text-sm text-[var(--mut)] leading-relaxed">
          Modifiez les cases sur fond jaune : l’ensemble des indicateurs, graphiques et scénarios se recalcule en direct sur les 19 onglets.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
        {onToggleFastEntry && (
          <button
            type="button"
            onClick={onToggleFastEntry}
            aria-pressed={fastEntryMode}
            className={`sm:hidden h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              fastEntryMode
                ? 'border-[var(--p)] text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,transparent)]'
                : 'border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)]'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>Saisie rapide</span>
          </button>
        )}
        {onTogglePalette && (
          <button
            type="button"
            onClick={onTogglePalette}
            aria-expanded={paletteOpen}
            className={`sm:hidden h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              paletteOpen
                ? 'border-[var(--p)] text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_8%,transparent)]'
                : 'border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Couleurs</span>
          </button>
        )}
        <button
          type="button"
          onClick={onQuickPrint}
          className="h-8 sm:h-9 px-3 rounded-lg border border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--hd)] cursor-pointer transition-colors whitespace-nowrap"
        >
          <Printer className="w-3.5 h-3.5 text-[var(--mut)]" />
          <span>Imprimer</span>
        </button>
        <button
          type="button"
          onClick={onOpenExport}
          className="sm:hidden h-8 px-3 rounded-lg text-xs font-semibold text-[var(--on)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          style={{ background: 'linear-gradient(135deg, var(--pb), var(--tb))' }}
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Exporter</span>
        </button>
      </div>
    </div>
  );
};
