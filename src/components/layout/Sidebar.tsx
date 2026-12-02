import React, { useRef } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  CalendarRange,
  Crosshair,
  Download,
  FileCheck2,
  Flag,
  Landmark,
  Layers,
  LayoutDashboard,
  Percent,
  Receipt,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  TrendingUp,
  Truck,
  Upload,
  Wheat,
  X,
  Zap,
} from 'lucide-react';
import { TABS } from '../../engine/finance';

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  dash: LayoutDashboard,
  flag: Flag,
  truck: Truck,
  scen: Layers,
  sens: SlidersHorizontal,
  be: Crosshair,
  pay: Timer,
  proj: TrendingUp,
  van: Activity,
  tri: Percent,
  bank: Landmark,
  bolt: Zap,
  delta: ArrowLeftRight,
  wheat: Wheat,
  table: Receipt,
  bars: BarChart3,
  info: BookOpen,
  file: FileCheck2,
};

const GROUPS: Array<(typeof TABS)[number]['group']> = [
  'Pilotage',
  'Analyse & Scénarios',
  'Rentabilité & Flux',
  'Financement & Risques',
  'Traçabilité',
];

interface SidebarProps {
  activeTab: number;
  onSelectTab: (idx: number) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  criticalCount: number;
  warningCount: number;
  bankBlocked?: boolean;
  bankMissingCount?: number;
  onReset: () => void;
  onBackup: () => void;
  onRestoreFile: (file: File) => void;
  resetSpinning: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  criticalCount,
  warningCount,
  bankBlocked = false,
  bankMissingCount = 0,
  onReset,
  onBackup,
  onRestoreFile,
  resetSpinning,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);

  const navContent = (
    <div className="flex flex-col h-full">
      {/* Brand Lockup */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--ln)] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-lg grid place-items-center text-[var(--on)] shrink-0"
            style={{ background: 'linear-gradient(135deg, var(--pb), var(--tb))' }}
          >
            <Wheat className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-[14.5px] leading-tight tracking-tight text-[var(--ink)] truncate">
              JC-GS SARL
            </div>
            <div className="text-[11.5px] text-[var(--mut)] leading-tight truncate">
              Pilotage financier
            </div>
          </div>
        </div>
        <button
          type="button"
          className="lg:hidden w-8 h-8 rounded-lg grid place-items-center text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)] cursor-pointer"
          onClick={onCloseMobile}
          aria-label="Fermer la navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
        role="tablist"
        aria-label="Onglets de pilotage financier"
      >
        {GROUPS.map((group) => {
          const items = TABS.map((t, idx) => ({ ...t, idx })).filter((t) => t.group === group);
          return (
            <div key={group}>
              <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-[var(--mut)] tracking-wide">
                {group}
              </div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon =
                    item.id === 'alr'
                      ? AlertTriangle
                      : item.id === 'sai'
                      ? CalendarRange
                      : ICON_MAP[item.icon] || LayoutDashboard;
                  const active = activeTab === item.idx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        onSelectTab(item.idx);
                        onCloseMobile();
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[color-mix(in_srgb,var(--p)_12%,transparent)] text-[var(--p)] font-semibold'
                          : 'text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)]'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-[var(--p)]' : 'text-[var(--mut)]'
                        }`}
                      />
                      <span className="truncate flex-1 text-left">{item.label}</span>
                      {item.id === 'alr' && (criticalCount > 0 || warningCount > 0) && (
                        <span
                          className={`text-[11px] font-num font-semibold px-1.5 py-0.5 rounded ${
                            criticalCount > 0
                              ? 'bg-[color-mix(in_srgb,var(--r)_16%,transparent)] text-[var(--r)]'
                              : 'bg-[color-mix(in_srgb,var(--a)_16%,transparent)] text-[var(--a)]'
                          }`}
                        >
                          {criticalCount + warningCount}
                        </span>
                      )}
                      {item.id === 'dossier' && (bankBlocked || bankMissingCount > 0) && (
                        <span
                          className={`text-[11px] font-num font-semibold px-1.5 py-0.5 rounded ${
                            bankBlocked
                              ? 'bg-[color-mix(in_srgb,var(--r)_16%,transparent)] text-[var(--r)]'
                              : 'bg-[color-mix(in_srgb,var(--a)_16%,transparent)] text-[var(--a)]'
                          }`}
                          title={
                            bankBlocked
                              ? 'Déséquilibre comptable : export bloqué'
                              : `${bankMissingCount} élément(s) à compléter`
                          }
                        >
                          {bankBlocked ? '!' : bankMissingCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Grouped Data & Settings Actions */}
        <div className="pt-4 border-t border-[var(--ln)]">
          <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-[var(--mut)] tracking-wide">
            Données &amp; Sauvegarde
          </div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onBackup();
                onCloseMobile();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] font-medium text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0 text-[var(--mut)]" />
              <span className="truncate flex-1 text-left">Sauvegarder</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] font-medium text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4 shrink-0 text-[var(--mut)]" />
              <span className="truncate flex-1 text-left">Restaurer</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onReset();
                onCloseMobile();
              }}
              title="Revenir aux valeurs du fichier Excel"
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] font-medium text-[var(--mut)] hover:text-[var(--r)] hover:bg-[color-mix(in_srgb,var(--r)_8%,transparent)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw
                className={`w-4 h-4 shrink-0 transition-transform duration-500 ${
                  resetSpinning ? '-rotate-360' : ''
                }`}
              />
              <span className="truncate flex-1 text-left">Réinitialiser</span>
            </button>
          </div>
        </div>
      </nav>
    </div>
  );

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) {
            onRestoreFile(f);
            onCloseMobile();
          }
        }}
      />

      {/* Desktop persistent sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 lg:left-0 z-30 bg-[var(--sf)] border-r border-[var(--ln)]">
        {navContent}
      </aside>

      {/* Mobile & tablet slide-over drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-[var(--sf)] border-r border-[var(--ln)] shadow-2xl flex flex-col z-10">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
