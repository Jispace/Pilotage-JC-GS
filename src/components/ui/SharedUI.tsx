import React from 'react';
import { HelpCircle, Info } from 'lucide-react';
import type { CurrencyCode, RateMap } from '../../types/finance';
import { f0 } from '../../engine/currency';
import { findHelpIndexByLabel } from '../../data/glossary';

export const HelpDot: React.FC<{
  label: string;
  onOpenHelp: (idx: number) => void;
}> = ({ label, onOpenHelp }) => {
  const idx = findHelpIndexByLabel(label);
  if (idx < 0) return null;
  return (
    <button
      type="button"
      className="q inline-flex items-center justify-center w-[18px] h-[18px] ml-1.5 rounded-full text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,transparent)] hover:bg-[var(--p)] hover:text-[var(--on)] transition-colors align-middle cursor-pointer shrink-0"
      aria-label={`Aide : ${label}`}
      title={`Aide : ${label}`}
      onClick={(e) => {
        e.stopPropagation();
        onOpenHelp(idx);
      }}
    >
      <HelpCircle className="w-3 h-3" strokeWidth={2.3} />
    </button>
  );
};

export const IntroBanner: React.FC<{
  title: string;
  text: string;
  onOpenHelp?: (idx: number) => void;
}> = ({ title, text, onOpenHelp }) => (
  <div className="intro flex items-start gap-3 rounded-xl border border-[var(--ln)] bg-[var(--sf)] px-3.5 sm:px-4 py-3 sm:py-3.5 mb-4 min-w-0">
    <div className="w-8 h-8 rounded-lg bg-[color-mix(in_srgb,var(--p)_11%,transparent)] text-[var(--p)] grid place-items-center shrink-0 mt-0.5">
      <Info className="w-4 h-4" />
    </div>
    <div className="min-w-0 flex-1 text-sm">
      <b className="font-display font-semibold text-[var(--ink)] block mb-0.5 break-words">
        {title}
        {onOpenHelp && <HelpDot label={title} onOpenHelp={onOpenHelp} />}
      </b>
      <p className="m-0 text-xs sm:text-sm text-[var(--mut)] leading-relaxed break-words">
        {text}
      </p>
    </div>
  </div>
);

export const SectionCard: React.FC<{
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  onOpenHelp?: (idx: number) => void;
  rightSlot?: React.ReactNode;
}> = ({ title, icon, children, className = '', onOpenHelp, rightSlot }) => (
  <section
    className={`c rounded-2xl border border-[var(--ln)] bg-[var(--sf)] p-3.5 sm:p-5 mb-4 min-w-0 ${className}`}
  >
    <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3.5">
      <h3 className="m-0 font-display text-[15px] sm:text-[15.5px] font-semibold tracking-tight text-[var(--ink)] flex items-center gap-2.5 min-w-0 max-w-full">
        {icon && (
          <span className="w-7 h-7 rounded-lg bg-[color-mix(in_srgb,var(--p)_11%,transparent)] text-[var(--p)] grid place-items-center shrink-0">
            {icon}
          </span>
        )}
        <span className="min-w-0 break-words leading-snug">
          {title}
          {onOpenHelp && <HelpDot label={title} onOpenHelp={onOpenHelp} />}
        </span>
      </h3>
      {rightSlot && <div className="max-w-full shrink-0">{rightSlot}</div>}
    </div>
    {children}
  </section>
);

export const NumVal: React.FC<{
  v: number;
  cur: CurrencyCode;
  rate: RateMap;
  suffix?: string;
}> = ({ v, cur, rate, suffix = '' }) => {
  const txt = f0(v, cur, rate) + suffix;
  if (v < 0) return <span className="text-[var(--r)] font-medium">{txt}</span>;
  return <>{txt}</>;
};

export const LinkText: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="text-[var(--b)] font-medium">{children}</span>
);

export const StatusPill: React.FC<{
  tone: 'ok' | 'warn' | 'bad';
  children: React.ReactNode;
}> = ({ tone, children }) => {
  const cls =
    tone === 'ok'
      ? 'bg-[color-mix(in_srgb,var(--g)_15%,transparent)] text-[var(--g)]'
      : tone === 'warn'
      ? 'bg-[color-mix(in_srgb,var(--a)_16%,transparent)] text-[var(--a)]'
      : 'bg-[color-mix(in_srgb,var(--r)_16%,transparent)] text-[var(--r)]';
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold whitespace-normal sm:whitespace-nowrap max-w-full leading-snug ${cls}`}
    >
      {children}
    </span>
  );
};
