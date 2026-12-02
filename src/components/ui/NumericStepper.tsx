import React, { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { CurrencyCode, FinanceState, RateMap } from '../../types/finance';
import { MON, fi, gp } from '../../engine/currency';
import { EMP, getVal, stOf } from '../../engine/finance';

interface NumericStepperProps {
  k: string;
  scale?: number;
  state: FinanceState;
  cur: CurrencyCode;
  rate: RateMap;
  onChangeValue: (k: string, rawVal: number) => void;
  ariaLabel?: string;
  compact?: boolean;
}

export const NumericStepper: React.FC<NumericStepperProps> = ({
  k,
  scale = 1,
  state,
  cur,
  rate,
  onChangeValue,
  ariaLabel,
}) => {
  const isMon = MON.test(k) && cur !== 'AR';
  const effectiveScale = isMon ? scale / rate[cur] : scale;
  const rawModelVal = Number(getVal(state, k) ?? 0);
  const scaledVal = +(
    rawModelVal * effectiveScale
  ).toFixed(isMon ? (Math.abs(rawModelVal * effectiveScale) >= 100 ? 2 : 4) : 4);

  const stepDef = stOf(k);
  const isEmpZero = EMP.test(k) && scaledVal === 0;
  const formattedModel = isEmpZero ? '' : fi(scaledVal);

  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(formattedModel);
  const inputRef = useRef<HTMLInputElement>(null);
  const holdTimer = useRef<number>(0);
  const repeatTimer = useRef<number>(0);
  const debounceTimer = useRef<number>(0);
  const pendingCommit = useRef<number | null>(null);

  useEffect(() => {
    if (!focused) {
      setDraft(formattedModel);
    }
  }, [formattedModel, focused]);

  const flushPendingCommit = () => {
    if (debounceTimer.current) {
      window.clearTimeout(debounceTimer.current);
      debounceTimer.current = 0;
    }
    if (pendingCommit.current !== null) {
      const val = pendingCommit.current;
      pendingCommit.current = null;
      onChangeValue(k, val);
    }
  };

  const stopHold = () => {
    window.clearTimeout(holdTimer.current);
    window.clearInterval(repeatTimer.current);
    holdTimer.current = 0;
    repeatTimer.current = 0;
  };

  useEffect(
    () => () => {
      stopHold();
      if (debounceTimer.current) window.clearTimeout(debounceTimer.current);
    },
    []
  );

  const formatLive = (rawInput: string, cursorPos: number | null) => {
    const pos = cursorPos == null ? rawInput.length : cursorPos;
    const nb = rawInput.slice(0, pos).replace(/\D/g, '').length;
    const neg = /^\s*[-−]/.test(rawInput);
    const x = rawInput.replace(/[^\d.,]/g, '');
    const idx = x.search(/[.,]/);
    let ip = idx < 0 ? x : x.slice(0, idx);
    const dp = idx < 0 ? '' : ',' + x.slice(idx + 1).replace(/[.,]/g, '');
    ip = ip.replace(/^0+(?=\d)/, '');
    const out = (neg ? '-' : '') + gp(ip) + dp;
    return { out, nb };
  };

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = e.target;
    const { out, nb } = formatLive(el.value, el.selectionStart);
    setDraft(out);

    requestAnimationFrame(() => {
      if (inputRef.current && document.activeElement === inputRef.current) {
        let c = 0;
        let j = 0;
        for (; j < out.length && c < nb; j++) {
          if (/\d/.test(out[j])) c++;
        }
        try {
          inputRef.current.setSelectionRange(j, j);
        } catch {
          // ignore
        }
      }
    });

    const clean = out.replace(/[\s\u202f\u00a0]/g, '').replace(',', '.');
    const v = clean === '' ? 0 : parseFloat(clean);
    if (!isNaN(v)) {
      pendingCommit.current = v / effectiveScale;
      if (debounceTimer.current) window.clearTimeout(debounceTimer.current);
      debounceTimer.current = window.setTimeout(() => {
        flushPendingCommit();
      }, 110);
    }
  };

  const applyStep = (dir: -1 | 1) => {
    flushPendingCommit();
    if (!stepDef) return false;
    const [, step, min, max] = stepDef;
    const curScaled = +(Number(getVal(state, k) ?? 0) * effectiveScale).toFixed(4);
    const nextScaled = Math.min(max, Math.max(min, +(curScaled + dir * step).toFixed(4)));
    if (nextScaled === curScaled) return false;
    onChangeValue(k, nextScaled / effectiveScale);
    const nextStr = EMP.test(k) && nextScaled === 0 ? '' : fi(nextScaled);
    setDraft(nextStr);
    return true;
  };

  const handlePointerDown = (dir: -1 | 1, e: React.PointerEvent) => {
    if (e.button > 0) return;
    e.preventDefault();
    stopHold();
    applyStep(dir);
    holdTimer.current = window.setTimeout(() => {
      repeatTimer.current = window.setInterval(() => {
        if (!applyStep(dir)) stopHold();
      }, 85);
    }, 420);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const fastScope = e.currentTarget.closest('[data-fast-entry="true"]');
    if (fastScope && (e.key === 'Tab' || e.key === 'Enter')) {
      flushPendingCommit();
      const inputs = [...fastScope.querySelectorAll<HTMLInputElement>('input[data-k]')].filter(
        (el) => !el.disabled && el.offsetParent !== null
      );
      if (inputs.length > 0) {
        e.preventDefault();
        const curIdx = inputs.indexOf(e.currentTarget);
        const dir = e.shiftKey && e.key === 'Tab' ? -1 : 1;
        const nextIdx = curIdx < 0 ? 0 : (curIdx + dir + inputs.length) % inputs.length;
        const target = inputs[nextIdx];
        target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        target.focus();
        requestAnimationFrame(() => target.select());
      }
      return;
    }

    if (e.key === 'Enter') {
      flushPendingCommit();
    }

    if (!stepDef) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      applyStep(e.key === 'ArrowUp' ? 1 : -1);
    }
  };

  const inputEl = (
    <input
      ref={inputRef}
      type="text"
      className={
        stepDef
          ? 'w-[66px] min-w-[50px] max-w-[88px] h-7 border-0 px-1 text-center rounded-md bg-[var(--in)] text-[var(--ink)] font-num text-[13px] font-medium focus:outline-none'
          : 'fin-input'
      }
      data-k={k}
      data-s={effectiveScale}
      inputMode="decimal"
      value={focused ? draft : formattedModel}
      placeholder={EMP.test(k) ? 'à remplir' : undefined}
      aria-label={ariaLabel || k}
      onFocus={(e) => {
        setFocused(true);
        setDraft(formattedModel);
        if (e.currentTarget.closest('[data-fast-entry="true"]')) {
          const el = e.currentTarget;
          requestAnimationFrame(() => {
            try {
              el.select();
            } catch {
              // ignore
            }
          });
        }
      }}
      onBlur={() => {
        flushPendingCommit();
        setFocused(false);
        setDraft(formattedModel);
      }}
      onChange={handleInput}
      onKeyDown={handleKeyDown}
    />
  );

  if (!stepDef) return inputEl;

  const [, , min, max] = stepDef;
  const atMin = scaledVal <= min;
  const atMax = scaledVal >= max;

  return (
    <span
      className="stp inline-flex items-center gap-1 h-9 p-0.5 rounded-lg bg-[var(--sf2)] border border-[var(--ln)] align-middle max-w-full"
      data-k-wrap={k}
    >
      <button
        type="button"
        className={`w-7 h-7 rounded-md grid place-items-center transition-colors cursor-pointer bg-[var(--sf)] text-[var(--p)] border border-[var(--ln)] hover:bg-[var(--p)] hover:text-[var(--on)] hover:border-transparent active:scale-95 ${
          atMin ? 'opacity-35 cursor-not-allowed' : ''
        }`}
        aria-label="Diminuer"
        tabIndex={-1}
        onPointerDown={(e) => handlePointerDown(-1, e)}
        onPointerUp={stopHold}
        onPointerCancel={stopHold}
        onPointerLeave={stopHold}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          if (e.detail === 0) applyStep(-1);
        }}
      >
        <Minus className="w-3.5 h-3.5" strokeWidth={2.5} />
      </button>
      {inputEl}
      <button
        type="button"
        className={`w-7 h-7 rounded-md grid place-items-center transition-colors cursor-pointer bg-[var(--sf)] text-[var(--p)] border border-[var(--ln)] hover:bg-[var(--p)] hover:text-[var(--on)] hover:border-transparent active:scale-95 ${
          atMax ? 'opacity-35 cursor-not-allowed' : ''
        }`}
        aria-label="Augmenter"
        tabIndex={-1}
        onPointerDown={(e) => handlePointerDown(1, e)}
        onPointerUp={stopHold}
        onPointerCancel={stopHold}
        onPointerLeave={stopHold}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          if (e.detail === 0) applyStep(1);
        }}
      >
        <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
      </button>
    </span>
  );
};
