import React, { useState } from 'react';
import { Minus, Plus, RotateCcw, X } from 'lucide-react';
import type { CurrencyCode, RateMap, RateMeta } from '../../types/finance';
import { RATE_MAX, RATE_MIN, SYM } from '../../engine/currency';

interface CurrencyPopoverProps {
  open: boolean;
  onClose: () => void;
  cur: CurrencyCode;
  onSetCur: (c: CurrencyCode) => void;
  rate: RateMap;
  meta: RateMeta;
  busy: boolean;
  onUpdateRate: (c: 'EUR' | 'USD', value: number) => void;
  onRefreshRates: () => void;
}

export const CurrencyPopover: React.FC<CurrencyPopoverProps> = ({
  open,
  onClose,
  cur,
  onSetCur,
  rate,
  meta,
  busy,
  onUpdateRate,
  onRefreshRates,
}) => {
  const [convSrc, setConvSrc] = useState<CurrencyCode | null>(null);
  const [convRaw, setConvRaw] = useState<Record<CurrencyCode, string>>({
    AR: '1 000 000',
    EUR: '100',
    USD: '100',
  });

  if (!open) return null;

  const activeConv = convSrc || cur;
  const fN = (v: number, d = 2) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
  const valNum =
    parseFloat(
      (convRaw[activeConv] || '0').replace(/[\s\u202f\u00a0]/g, '').replace(',', '.')
    ) || 0;
  const arVal = valNum * (activeConv === 'AR' ? 1 : rate[activeConv]);
  const otherOutputs = (['AR', 'EUR', 'USD'] as CurrencyCode[])
    .filter((x) => x !== activeConv)
    .map((x) => `= ${fN(arVal / (x === 'AR' ? 1 : rate[x]), x === 'AR' ? 0 : 2)} ${SYM[x]}`);

  const when = meta.t
    ? new Date(meta.t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
    : '';
  const statusText = busy
    ? 'Mise à jour du cours…'
    : meta.man
    ? 'Cours saisi à la main · ↻ pour reprendre le cours en direct' +
      (meta.err ? ' (cours en direct indisponible)' : '')
    : meta.live
    ? `Cours en direct (${meta.src}) · ${when}`
    : meta.err
    ? `Hors ligne : dernier cours connu${when ? ' du ' + when : ' (valeurs de secours)'}`
    : `Cours ${meta.src}${when ? ' du ' + when : ''}`;

  const clampRate = (v: number) => Math.min(RATE_MAX, Math.max(RATE_MIN, Math.round(v * 100) / 100));

  return (
    <div
      role="dialog"
      aria-label="Devise d’affichage"
      className="no-print animate-panel fixed right-3 sm:right-4 top-20 z-50 w-[min(350px,calc(100vw-24px))] max-h-[calc(100dvh-96px)] overflow-y-auto rounded-2xl border border-[var(--ln)] bg-[var(--sf)] p-4 shadow-2xl"
    >
      <div className="flex items-center justify-between mb-3">
        <b className="font-display text-base font-semibold text-[var(--ink)]">
          Devise d’affichage
        </b>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="w-8 h-8 rounded-lg grid place-items-center text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div
        role="group"
        aria-label="Devise"
        className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--hd)] mb-3.5"
      >
        {(
          [
            ['AR', 'Ar'],
            ['EUR', '€ Euro'],
            ['USD', '$ Dollar'],
          ] as [CurrencyCode, string][]
        ).map(([c, label]) => (
          <button
            key={c}
            type="button"
            aria-pressed={cur === c}
            onClick={() => {
              onSetCur(c);
              setConvSrc(null);
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              cur === c
                ? 'bg-[var(--sf)] text-[var(--p)] shadow-sm'
                : 'text-[var(--mut)] hover:text-[var(--ink)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Editable EUR / USD Rates */}
      <div className="space-y-2 mb-3.5">
        {(['EUR', 'USD'] as const).map((c) => (
          <div key={c} className="flex items-center justify-between gap-2 text-sm">
            <span className="text-[var(--mut)] font-medium">1 {SYM[c]}</span>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 h-8 p-0.5 rounded-lg bg-[var(--sf2)] border border-[var(--ln)]">
                <button
                  type="button"
                  onClick={() => onUpdateRate(c, clampRate(Math.round(rate[c]) - 10))}
                  aria-label={`Diminuer le cours 1 ${SYM[c]}`}
                  className="w-6 h-6 rounded grid place-items-center bg-[var(--sf)] text-[var(--p)] border border-[var(--ln)] hover:bg-[var(--p)] hover:text-[var(--on)] cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label={`Cours de 1 ${SYM[c]} en Ariary`}
                  value={fN(rate[c], 0)}
                  onChange={(e) => {
                    const v = parseFloat(
                      e.target.value.replace(/[\s\u202f\u00a0]/g, '').replace(',', '.')
                    );
                    if (v >= RATE_MIN) onUpdateRate(c, clampRate(v));
                  }}
                  className="w-16 text-center font-num text-xs font-semibold bg-[var(--in)] text-[var(--ink)] rounded h-6 px-1 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => onUpdateRate(c, clampRate(Math.round(rate[c]) + 10))}
                  aria-label={`Augmenter le cours 1 ${SYM[c]}`}
                  className="w-6 h-6 rounded grid place-items-center bg-[var(--sf)] text-[var(--p)] border border-[var(--ln)] hover:bg-[var(--p)] hover:text-[var(--on)] cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </span>
              <span className="font-num text-xs font-semibold text-[var(--ink)]">Ar</span>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Converter */}
      <div className="p-3 rounded-xl bg-[var(--hd)] mb-3">
        <label htmlFor="cvi" className="block text-xs font-semibold text-[var(--mut)] mb-1.5">
          Conversion rapide
        </label>
        <div className="flex items-center gap-2">
          <input
            id="cvi"
            type="text"
            inputMode="decimal"
            value={convRaw[activeConv]}
            onChange={(e) =>
              setConvRaw((prev) => ({
                ...prev,
                [activeConv]: e.target.value,
              }))
            }
            className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-[var(--ln)] bg-[var(--sf)] text-[var(--ink)] font-num text-sm text-right"
          />
          <div className="inline-grid grid-cols-3 gap-0.5 p-0.5 rounded-lg bg-[var(--sf2)] border border-[var(--ln)] shrink-0">
            {(['AR', 'EUR', 'USD'] as CurrencyCode[]).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={activeConv === c}
                onClick={() => setConvSrc(c)}
                className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer ${
                  activeConv === c
                    ? 'bg-[var(--sf)] text-[var(--p)] shadow-sm'
                    : 'text-[var(--mut)] hover:text-[var(--ink)]'
                }`}
              >
                {SYM[c]}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-xs font-num font-semibold text-[var(--ink)]">
          <span>{otherOutputs[0]}</span>
          <span>{otherOutputs[1]}</span>
        </div>
      </div>

      {/* Status footer */}
      <div className="flex items-center gap-2 text-xs text-[var(--mut)]">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            meta.live ? 'bg-[var(--g)]' : 'bg-[var(--a)]'
          }`}
        />
        <span className="flex-1 leading-snug">{statusText}</span>
        <button
          type="button"
          onClick={onRefreshRates}
          aria-label="Actualiser le cours"
          title="Actualiser le cours"
          className="w-7 h-7 rounded-lg border border-[var(--ln)] bg-[var(--sf)] grid place-items-center text-[var(--ink)] hover:border-[var(--p)] cursor-pointer shrink-0"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
        </button>
      </div>
    </div>
  );
};
