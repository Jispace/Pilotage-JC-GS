import React from 'react';
import { X } from 'lucide-react';
import type { HslTheme } from '../../types/finance';

export const DEFAULT_HSL: HslTheme = { h: 156, s: 76, l: 30 };

const PRESETS: [string, number, number, number][] = [
  ['Émeraude', 156, 76, 30],
  ['Bleu', 212, 91, 45],
  ['Violet', 262, 72, 52],
  ['Corail', 10, 82, 52],
  ['Ambre', 32, 92, 44],
  ['Ardoise', 214, 28, 38],
];

interface ThemePanelProps {
  open: boolean;
  onClose: () => void;
  hsl: HslTheme;
  onChangeHsl: (next: HslTheme) => void;
}

export const ThemePanel: React.FC<ThemePanelProps> = ({ open, onClose, hsl, onChangeHsl }) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Couleurs du thème"
      className="no-print animate-panel fixed right-3 sm:right-4 top-20 z-50 w-[min(330px,calc(100vw-24px))] max-h-[calc(100dvh-96px)] overflow-y-auto rounded-2xl border border-[var(--ln)] bg-[var(--sf)] p-4 shadow-2xl"
    >
      <div className="flex items-center justify-between mb-3.5">
        <b className="font-display text-base font-semibold text-[var(--ink)]">Couleurs du thème</b>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="w-8 h-8 rounded-lg grid place-items-center text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap gap-2.5 mb-4">
        {PRESETS.map(([name, h, s, l]) => {
          const active = hsl.h === h && hsl.s === s && hsl.l === l;
          return (
            <button
              key={name}
              type="button"
              title={name}
              aria-label={name}
              aria-pressed={active}
              onClick={() => onChangeHsl({ h, s, l })}
              className={`w-8 h-8 rounded-full border-2 border-[var(--sf)] cursor-pointer transition-transform hover:scale-110 ${
                active ? 'ring-2 ring-[var(--p)]' : 'ring-1 ring-[var(--ln)]'
              }`}
              style={{
                background: `linear-gradient(135deg, hsl(${h} ${s}% ${l}%), hsl(${h + 24} ${
                  s - 10
                }% ${l + 4}%))`,
              }}
            />
          );
        })}
      </div>

      <div className="space-y-3.5 mb-4">
        <label className="block">
          <span className="flex justify-between text-xs font-medium text-[var(--ink)] mb-1.5">
            <span>Teinte</span>
            <output className="font-num text-[var(--mut)]">{hsl.h}°</output>
          </span>
          <input
            type="range"
            min={0}
            max={360}
            step={1}
            value={hsl.h}
            onChange={(e) => onChangeHsl({ ...hsl, h: +e.target.value })}
            className="hsl-range"
            style={{
              background:
                'linear-gradient(90deg,hsl(0 85% 50%),hsl(60 85% 50%),hsl(120 85% 45%),hsl(180 85% 45%),hsl(240 85% 55%),hsl(300 85% 50%),hsl(360 85% 50%))',
            }}
          />
        </label>

        <label className="block">
          <span className="flex justify-between text-xs font-medium text-[var(--ink)] mb-1.5">
            <span>Saturation</span>
            <output className="font-num text-[var(--mut)]">{hsl.s} %</output>
          </span>
          <input
            type="range"
            min={20}
            max={100}
            step={1}
            value={hsl.s}
            onChange={(e) => onChangeHsl({ ...hsl, s: +e.target.value })}
            className="hsl-range"
            style={{
              background: `linear-gradient(90deg,hsl(${hsl.h} 20% ${hsl.l}%),hsl(${hsl.h} 100% ${hsl.l}%))`,
            }}
          />
        </label>

        <label className="block">
          <span className="flex justify-between text-xs font-medium text-[var(--ink)] mb-1.5">
            <span>Luminosité</span>
            <output className="font-num text-[var(--mut)]">{hsl.l} %</output>
          </span>
          <input
            type="range"
            min={28}
            max={58}
            step={1}
            value={hsl.l}
            onChange={(e) => onChangeHsl({ ...hsl, l: +e.target.value })}
            className="hsl-range"
            style={{
              background: `linear-gradient(90deg,hsl(${hsl.h} ${hsl.s}% 28%),hsl(${hsl.h} ${hsl.s}% 58%))`,
            }}
          />
        </label>
      </div>

      <button
        type="button"
        onClick={() => onChangeHsl({ ...DEFAULT_HSL })}
        className="w-full py-2 rounded-xl border border-[var(--ln)] text-xs font-semibold text-[var(--ink)] hover:bg-[var(--hd)] cursor-pointer transition-colors"
      >
        Revenir aux couleurs d’origine
      </button>
    </div>
  );
};
