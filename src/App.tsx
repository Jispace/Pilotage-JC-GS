import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Check, AlertCircle, Keyboard, X } from 'lucide-react';
import type {
  CheckSeverity,
  CurrencyCode,
  FinanceState,
  HslTheme,
  JournalEntry,
  RateMap,
  RateMeta,
  ResolvedGhost,
  SearchItem,
  ThemePreference,
} from './types/finance';
import {
  DEFAULT_RATES,
  RATE_MAX,
  RATE_MIN,
  fetchLiveRates,
  fq,
} from './engine/currency';
import {
  D,
  TABS,
  checks,
  cloneState,
  flatState,
  full,
  fv,
  lbl,
  setVal,
} from './engine/finance';
import {
  loadStateFromStorage,
  migrateBackup,
  saveStateToStorage,
  wrapBackup,
} from './engine/migration';
import { computeBankStatements } from './engine/bankDossier';
import { runFinancialSelfTests } from './engine/selfTests';
import { buildSearchIndex } from './engine/searchIndex';
import { exportActiveTabToPdf } from './engine/pdfSnapshot';
import { HELP } from './data/glossary';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar, WorkspaceHero } from './components/layout/TopBar';
import { ChecksPanel } from './components/panels/ChecksPanel';
import { CurrencyPopover } from './components/panels/CurrencyPopover';
import { GlossaryDrawer } from './components/panels/GlossaryDrawer';
import { DEFAULT_HSL, ThemePanel } from './components/panels/ThemePanel';
import { ExportImportModal } from './components/modals/ExportImportModal';
import { FloatingModelHealthDock } from './components/ui/ModelHealthCard';

import { DashboardTab } from './components/tabs/DashboardTab';
import { DepartTab } from './components/tabs/DepartTab';
import { CamionTab } from './components/tabs/CamionTab';
import { ScenariosTab } from './components/tabs/ScenariosTab';
import { SensibiliteTab } from './components/tabs/SensibiliteTab';
import { BreakEvenTab, PaybackTab } from './components/tabs/BreakEvenPaybackTabs';
import { ProjectionTab, TriTab, VanTab } from './components/tabs/ProjectionVanTriTabs';
import { MonteCarloTab, PretTab, StressTab } from './components/tabs/PretStressMcTabs';
import {
  AlertesTab,
  JournalTab,
  RisqueChangeTab,
  SaisonnaliteTab,
  TvaTaxesTab,
} from './components/tabs/AlertesSaisonTvaFxJournalTabs';
import { DossierBanqueTab } from './components/tabs/DossierBanqueTab';

const HELP_TAB_MAP: Record<number, { tab: number; tg: string[] }> = {
  0: { tab: 0, tg: ['@Chiffre d’affaires'] },
  1: { tab: 0, tg: ['@Marge brute (avant charges fixes)'] },
  2: { tab: 0, tg: ['@@Charges fixes'] },
  3: { tab: 0, tg: ['@@Coûts par rotation'] },
  4: { tab: 0, tg: ['@Bénéfice net avant IR'] },
  5: { tab: 0, tg: ['[data-k=ir]'] },
  6: { tab: 5, tg: ['@Seuil de rentabilité (CA)'] },
  7: { tab: 5, tg: ['@Marge de sécurité'] },
  8: { tab: 6, tg: ['@Payback (mois, flux saisonniers)'] },
  9: { tab: 1, tg: ['@@Décomposition du fonds à lever'] },
  10: { tab: 8, tg: ['@VAN'] },
  11: { tab: 9, tg: ['@TRI'] },
  12: { tab: 0, tg: ['@ROI (bénéfice ÷ fonds à lever)'] },
  13: { tab: 2, tg: ['[data-k=camP]'] },
  14: { tab: 0, tg: ['[data-k=rend]'] },
  15: { tab: 0, tg: ['[data-k=hsRot]'] },
  16: { tab: 0, tg: ['[data-k=hsM]'] },
  17: { tab: 3, tg: ['@@Scénarios'] },
  18: { tab: 4, tg: ['@@Matrice de sensibilité'] },
  19: { tab: 8, tg: ['[data-k=r]'] },
  20: { tab: 7, tg: ['[data-k=g2]'] },
  21: { tab: 0, tg: ['[data-k=inv]'] },
  22: { tab: 5, tg: ['@Marge nette'] },
  23: { tab: 6, tg: ['@@Trésorerie'] },
};

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const mainRef = useRef<HTMLElement>(null);

  // Core persisted state (versioned v2 storage with automatic v1 migration)
  const [state, setState] = useState<FinanceState>(() => loadStateFromStorage('jcgs-S').state);

  const [log, setLog] = useState<JournalEntry[]>(() => {
    const arr = readStorageJson<JournalEntry[]>('jcgs-log', []);
    return Array.isArray(arr) ? arr.slice(-300) : [];
  });

  const [cur, setCur] = useState<CurrencyCode>(() => {
    try {
      const c = localStorage.getItem('jcgs-cur');
      return c === 'EUR' || c === 'USD' ? c : 'AR';
    } catch {
      return 'AR';
    }
  });

  const [rate, setRate] = useState<RateMap>(() => {
    const saved = readStorageJson<{ EUR?: number; USD?: number }>('jcgs-rates', {});
    return {
      EUR: saved.EUR && saved.EUR >= RATE_MIN ? saved.EUR : DEFAULT_RATES.EUR,
      USD: saved.USD && saved.USD >= RATE_MIN ? saved.USD : DEFAULT_RATES.USD,
    };
  });

  const [rateMeta, setRateMeta] = useState<RateMeta>(() => {
    const saved = readStorageJson<{ t?: number; src?: string; man?: boolean }>('jcgs-rates', {});
    return {
      live: false,
      t: saved.t || null,
      src: saved.src || 'secours',
      err: false,
      man: Boolean(saved.man),
    };
  });
  const [rateBusy, setRateBusy] = useState(false);

  const [hsl, setHsl] = useState<HslTheme>(() => {
    const saved = readStorageJson<Partial<HslTheme>>('jcgs-hsl', {});
    return {
      h: typeof saved.h === 'number' ? saved.h : DEFAULT_HSL.h,
      s: typeof saved.s === 'number' ? saved.s : DEFAULT_HSL.s,
      l: typeof saved.l === 'number' ? saved.l : DEFAULT_HSL.l,
    };
  });

  const [themePref, setThemePref] = useState<ThemePreference>(() => {
    try {
      const t = localStorage.getItem('jcgs-theme');
      return t === 'light' || t === 'dark' ? t : 'system';
    } catch {
      return 'system';
    }
  });

  // Navigation & UI Popovers
  const [activeTab, setActiveTab] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [chkOpen, setChkOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpTermIdx, setHelpTermIdx] = useState<number | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportPreset, setExportPreset] = useState<'bank' | null>(null);
  const [fastEntryMode, setFastEntryMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('jcgs-fast') === '1';
    } catch {
      return false;
    }
  });
  const [pdfBusy, setPdfBusy] = useState(false);
  const [inlineHealthVisible, setInlineHealthVisible] = useState(true);

  // Confirmations & notifications (no window.alert/confirm)
  const [resetSpinning, setResetSpinning] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'reset' | 'clearLog' | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  // Checks mark & resolved ghost animation
  const [activeMark, setActiveMark] = useState<{ id: string; sev: 1 | 2 | 3 } | null>(null);
  const [pendingTargets, setPendingTargets] = useState<{
    tg: string[];
    color: string;
    focusInput?: boolean;
  } | null>(null);
  const [ghosts, setGhosts] = useState<ResolvedGhost[]>([]);
  const [resolvedFlash, setResolvedFlash] = useState(false);

  // Run automated model self-tests once on startup (console output)
  useEffect(() => {
    runFinancialSelfTests(true);
  }, []);

  // Persist state, log, currency, theme (versioned envelope)
  useEffect(() => {
    saveStateToStorage('jcgs-S', state);
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem('jcgs-log', JSON.stringify(log.slice(-300)));
    } catch {
      // ignore
    }
  }, [log]);

  useEffect(() => {
    try {
      localStorage.setItem('jcgs-cur', cur);
    } catch {
      // ignore
    }
  }, [cur]);

  useEffect(() => {
    try {
      localStorage.setItem('jcgs-fast', fastEntryMode ? '1' : '0');
    } catch {
      // ignore
    }
  }, [fastEntryMode]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--h', String(hsl.h));
    root.style.setProperty('--s', `${hsl.s}%`);
    root.style.setProperty('--l', `${hsl.l}%`);
    try {
      localStorage.setItem('jcgs-hsl', JSON.stringify(hsl));
    } catch {
      // ignore
    }
  }, [hsl]);

  useEffect(() => {
    const root = document.documentElement;
    if (themePref === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', themePref);
    try {
      localStorage.setItem('jcgs-theme', themePref);
    } catch {
      // ignore
    }
  }, [themePref]);

  // FX Rate fetching
  const refreshRates = useCallback(
    async (force = false) => {
      if (rateMeta.man && !force) return;
      setRateBusy(true);
      try {
        const res = await fetchLiveRates();
        if (res) {
          const nextRate = { EUR: res.EUR, USD: res.USD };
          const nextMeta: RateMeta = { live: true, t: Date.now(), src: res.src, err: false, man: false };
          setRate(nextRate);
          setRateMeta(nextMeta);
          try {
            localStorage.setItem('jcgs-rates', JSON.stringify({ ...nextRate, ...nextMeta }));
          } catch {
            // ignore
          }
        } else {
          setRateMeta((prev) => ({ ...prev, live: false, err: true }));
        }
      } finally {
        setRateBusy(false);
      }
    },
    [rateMeta.man]
  );

  useEffect(() => {
    refreshRates(false);
    const id = window.setInterval(() => refreshRates(false), 20 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [refreshRates]);

  const handleUpdateRate = (c: 'EUR' | 'USD', value: number) => {
    const clamped = Math.min(RATE_MAX, Math.max(RATE_MIN, Math.round(value * 100) / 100));
    const nextRate = { ...rate, [c]: clamped };
    const nextMeta: RateMeta = { live: false, t: Date.now(), src: 'manuel', err: false, man: true };
    setRate(nextRate);
    setRateMeta(nextMeta);
    try {
      localStorage.setItem('jcgs-rates', JSON.stringify({ ...nextRate, ...nextMeta }));
    } catch {
      // ignore
    }
  };

  // Financial model analysis & deferred secondary checks/search to keep rapid edits fluid
  const deferredState = useDeferredValue(state);
  const analysis = useMemo(() => full(state), [state]);
  const deferredAnalysis = useMemo(() => full(deferredState), [deferredState]);
  const checksList = useMemo(
    () => checks(deferredState, deferredAnalysis, cur, rate),
    [deferredState, deferredAnalysis, cur, rate]
  );
  const searchItems = useMemo(
    () => buildSearchIndex(deferredState, deferredAnalysis, cur, rate),
    [deferredState, deferredAnalysis, cur, rate]
  );
  const bankCore = useMemo(
    () => computeBankStatements(deferredState, deferredAnalysis, cur, rate),
    [deferredState, deferredAnalysis, cur, rate]
  );

  // Track resolved audit checks for ghost animation
  const prevChecksRef = useRef(checksList);
  useEffect(() => {
    const prev = prevChecksRef.current;
    prevChecksRef.current = checksList;
    const curIds = new Set(checksList.map((c) => c.id));
    const disappeared = prev
      .map((c, idx) => ({ ...c, idx }))
      .filter((c) => !curIds.has(c.id));

    if (disappeared.length > 0) {
      setGhosts((g) => [...g, ...disappeared.map((d) => ({ id: d.id, sev: d.sev, title: d.title, idx: d.idx }))]);
      if (activeMark && !curIds.has(activeMark.id)) {
        setActiveMark(null);
        setResolvedFlash(true);
        window.setTimeout(() => setResolvedFlash(false), 2600);
      }
      const timer = window.setTimeout(() => {
        const goneIds = new Set(disappeared.map((d) => d.id));
        setGhosts((g) => g.filter((x) => !goneIds.has(x.id)));
      }, 2700);
      return () => window.clearTimeout(timer);
    }
  }, [checksList, activeMark]);

  // Show temporary notification banner
  const showToast = useCallback((kind: 'ok' | 'err', msg: string) => {
    setToast({ kind, msg });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 4000);
  }, []);

  // State mutator with Journal diffing
  const handleChangeValue = useCallback((k: string, val: number | string) => {
    setState((prev) => {
      const next = setVal(prev, k, val);
      const a = flatState(prev);
      const b = flatState(next);
      const now = Date.now();
      const entries: JournalEntry[] = [];
      Object.keys(b).forEach((key) => {
        if (a[key] !== b[key]) {
          entries.push({ t: now, k: key, a: a[key], b: b[key] });
        }
      });
      if (entries.length) {
        setLog((prevLog) => {
          const out = [...prevLog];
          for (const entry of entries) {
            const last = out[out.length - 1];
            if (last && !last.n && last.k === entry.k && now - last.t < 8000) {
              out[out.length - 1] = { ...last, t: now, b: entry.b };
            } else {
              out.push(entry);
            }
          }
          return out.slice(-300);
        });
      }
      return next;
    });
  }, []);

  // Atomic multi-field mutation (used by prudent proposal, bridge unlink/link, A/B load, reverse solver)
  const handleBatchUpdate = useCallback((patch: Partial<FinanceState>, label?: string) => {
    setState((prev) => {
      const next = { ...cloneState(prev), ...patch };
      const a = flatState(prev);
      const b = flatState(next);
      const changed = Object.keys(b).filter((k) => a[k] !== b[k]).length;
      if (changed > 0) {
        setLog((prevLog) =>
          [...prevLog, { t: Date.now(), n: label || 'Mise à jour groupée', c: changed }].slice(-300)
        );
      }
      return next;
    });
  }, []);

  // DOM target highlighting
  useEffect(() => {
    if (!pendingTargets || !mainRef.current) return;
    const root = mainRef.current;

    const clearOld = () => {
      root.querySelectorAll('.mk-target').forEach((el) => {
        el.classList.remove('mk-target');
        (el as HTMLElement).style.removeProperty('--mc');
      });
    };

    const resolveSelector = (sel: string): HTMLElement | null => {
      if (sel.startsWith('@@')) {
        const needle = sel.slice(2).toLowerCase();
        const headings = [...root.querySelectorAll('section h2, section h3')];
        const hit = headings.find((h) => (h.textContent || '').toLowerCase().includes(needle));
        return hit ? (hit.closest('section') as HTMLElement) : null;
      }
      if (sel.startsWith('@')) {
        const needle = sel.slice(1).toLowerCase();
        const cells = [...root.querySelectorAll('td')];
        const hit = cells.find((td) => (td.textContent || '').toLowerCase().includes(needle));
        return hit ? (hit.closest('tr') as HTMLElement) : null;
      }
      const el = root.querySelector(sel) as HTMLElement | null;
      if (!el) return null;
      return (el.closest('.stp') as HTMLElement) || el;
    };

    const timer = window.setTimeout(() => {
      clearOld();
      let firstEl: HTMLElement | null = null;
      pendingTargets.tg.forEach((sel) => {
        const target = resolveSelector(sel);
        if (target) {
          target.classList.add('mk-target');
          target.style.setProperty('--mc', pendingTargets.color);
          if (!firstEl) firstEl = target;
        }
      });

      if (firstEl) {
        (firstEl as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (pendingTargets.focusInput) {
          const inp = (firstEl as HTMLElement).querySelector('input') || (firstEl as HTMLElement);
          if (inp && 'focus' in inp) {
            (inp as HTMLElement).focus({ preventScroll: true });
          }
        }
      }
      setPendingTargets(null);

      const clearTimer = window.setTimeout(() => {
        clearOld();
      }, 3800);
      return () => window.clearTimeout(clearTimer);
    }, 60);

    return () => window.clearTimeout(timer);
  }, [activeTab, pendingTargets]);

  const navigateAndHighlight = (
    tab: number,
    tg: string[],
    color = 'var(--p)',
    focusInput = false
  ) => {
    setActiveTab(tab);
    setPendingTargets({ tg, color, focusInput });
  };

  const handleGoCheck = (id: string) => {
    const chk = checksList.find((x) => x.id === id);
    if (!chk) return;
    const sevColor = chk.sev === 1 ? 'var(--m1)' : chk.sev === 2 ? 'var(--m2)' : 'var(--m3)';
    setActiveMark({ id: chk.id, sev: chk.sev });
    navigateAndHighlight(chk.tab, chk.tg, sevColor, true);
  };

  const handleSelectSearchResult = (item: SearchItem) => {
    navigateAndHighlight(item.ti, [`@${item.lb}`, `@@${item.lb}`], 'var(--p)', false);
  };

  const handleOpenHelp = (idx: number | null) => {
    setCurrencyOpen(false);
    setPaletteOpen(false);
    setHelpTermIdx(idx);
    setHelpOpen(true);
  };

  const handleJumpToGlossaryTerm = (idx: number) => {
    const target = HELP_TAB_MAP[idx];
    if (target) {
      navigateAndHighlight(target.tab, target.tg, 'var(--p)', false);
    } else if (HELP[idx]?.[0]) {
      navigateAndHighlight(0, [`@${HELP[idx][1]}`], 'var(--p)', false);
    }
  };

  const handleJumpToKey = (key: string) => {
    const tabMap: Record<string, number> = {
      g2: 7,
      g3: 7,
      r: 8,
      lnP: 10,
      lnR: 10,
      lnN: 10,
      lnG: 10,
      camP: 0,
      camN: 0,
      buf: 0,
      mat: 0,
      enr: 0,
    };
    const tab = tabMap[key] ?? 0;
    navigateAndHighlight(tab, [`[data-k=${key}]`], 'var(--p)', true);
  };

  const handleJumpToTarget = (tab: number, tg: string[], sev: CheckSeverity = 2) => {
    const sevColor = sev === 1 ? 'var(--m1)' : sev === 2 ? 'var(--m2)' : 'var(--m3)';
    navigateAndHighlight(tab, tg, sevColor, true);
  };

  // Backup / Restore / Reset / Journal Actions
  const handleBackup = () => {
    const payload = wrapBackup(state);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jcgs-pilotage-v${payload.version}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('ok', `Sauvegarde JSON v${payload.version} téléchargée.`);
  };

  const handleRestoreFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const mig = migrateBackup(parsed);
        const next = mig.state;
        const a = flatState(state);
        const b = flatState(next);
        const changed = Object.keys(b).filter((k) => a[k] !== b[k]).length;
        setState(next);
        if (changed > 0 || mig.migrated) {
          setLog((prev) =>
            [
              ...prev,
              {
                t: Date.now(),
                n: mig.migrated
                  ? `Restauration + migration v${mig.versionFrom}→v3`
                  : 'Restauration sauvegarde',
                c: changed,
              },
            ].slice(-300)
          );
        }
        showToast(
          'ok',
          mig.migrated
            ? `Sauvegarde v${mig.versionFrom} migrée vers v3 (${changed} valeur(s) modifiée(s)).`
            : `Sauvegarde restaurée (${changed} valeur(s) modifiée(s)).`
        );
      } catch (err) {
        showToast(
          'err',
          err instanceof Error ? err.message : 'Fichier JSON invalide ou corrompu.'
        );
      }
    };
    reader.readAsText(file);
  };

  const executeReset = () => {
    setConfirmAction(null);
    setResetSpinning(true);
    window.setTimeout(() => setResetSpinning(false), 550);
    try {
      sessionStorage.removeItem('jcgs-prudent-undo');
    } catch {
      // ignore
    }
    const fresh = cloneState(D);
    const a = flatState(state);
    const b = flatState(fresh);
    const changed = Object.keys(b).filter((k) => a[k] !== b[k]).length;
    setState(fresh);
    if (changed > 0) {
      setLog((prev) =>
        [...prev, { t: Date.now(), n: 'Réinitialisation', c: changed }].slice(-300)
      );
    }
    showToast('ok', 'Paramètres réinitialisés aux valeurs de référence.');
  };

  const handleExportJournalCsv = () => {
    const lines = [
      'Date;Élément;Avant;Après',
      ...log.map((x) => {
        const d = new Date(x.t).toLocaleString('fr-FR');
        if (x.n) return `"${d}";"${x.n}";"—";"${x.c ?? 0} valeur(s)"`;
        return `"${d}";"${lbl(x.k || '', state)}";"${fv(x.k || '', x.a)}";"${fv(x.k || '', x.b)}"`;
      }),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jcgs-journal-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleImportFixedCharges = (nextCf: [string, number][], appliedCount: number) => {
    setState((prev) => ({ ...prev, cf: nextCf }));
    setLog((prev) =>
      [...prev, { t: Date.now(), n: 'Import de charges fixes', c: appliedCount }].slice(-300)
    );
    showToast('ok', `${appliedCount} charge(s) fixe(s) importée(s).`);
  };

  const toggleTheme = () => {
    const sysDark =
      typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isCurrentlyDark = themePref === 'dark' || (themePref === 'system' && sysDark);
    setThemePref(isCurrentlyDark ? 'light' : 'dark');
  };

  const handleToggleFastEntry = () => {
    setFastEntryMode((prev) => {
      const next = !prev;
      if (next) {
        requestAnimationFrame(() => {
          const firstInput = mainRef.current?.querySelector<HTMLInputElement>('input[data-k]');
          if (firstInput) {
            firstInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
            firstInput.focus();
            firstInput.select();
          }
        });
      }
      return next;
    });
  };

  const handleExportPdfSnapshot = async () => {
    if (!mainRef.current || pdfBusy) return;
    setPdfBusy(true);
    try {
      await exportActiveTabToPdf(mainRef.current, TABS[activeTab].label);
      showToast('ok', `PDF « ${TABS[activeTab].label} » généré et téléchargé.`);
    } catch (e) {
      showToast(
        'err',
        e instanceof Error ? `Erreur PDF : ${e.message}` : 'Impossible de générer le PDF.'
      );
    } finally {
      setPdfBusy(false);
    }
  };

  const critCount = checksList.filter((x) => x.sev === 1).length;
  const warnCount = checksList.filter((x) => x.sev === 2).length;

  const commonTabProps = {
    state,
    analysis,
    cur,
    rate,
    onChangeValue: handleChangeValue,
    onOpenHelp: (idx: number) => handleOpenHelp(idx),
    onJumpToTarget: handleJumpToTarget,
    onBatchUpdate: handleBatchUpdate,
  };

  const renderActiveTab = () => {
    switch (activeTab) {
      case 0:
        return (
          <DashboardTab
            {...commonTabProps}
            onHealthInViewChange={setInlineHealthVisible}
          />
        );
      case 1:
        return <DepartTab {...commonTabProps} />;
      case 2:
        return <CamionTab {...commonTabProps} />;
      case 3:
        return <ScenariosTab {...commonTabProps} />;
      case 4:
        return <SensibiliteTab {...commonTabProps} />;
      case 5:
        return <BreakEvenTab {...commonTabProps} />;
      case 6:
        return <PaybackTab {...commonTabProps} />;
      case 7:
        return <ProjectionTab {...commonTabProps} />;
      case 8:
        return <VanTab {...commonTabProps} />;
      case 9:
        return <TriTab {...commonTabProps} />;
      case 10:
        return <PretTab {...commonTabProps} />;
      case 11:
        return <StressTab {...commonTabProps} />;
      case 12:
        return <MonteCarloTab {...commonTabProps} />;
      case 13:
        return <AlertesTab {...commonTabProps} />;
      case 14:
        return <SaisonnaliteTab {...commonTabProps} />;
      case 15:
        return <TvaTaxesTab {...commonTabProps} />;
      case 16:
        return <RisqueChangeTab {...commonTabProps} />;
      case 17:
        return (
          <JournalTab
            {...commonTabProps}
            log={log}
            onExportCsv={handleExportJournalCsv}
            onClearLog={() => setConfirmAction('clearLog')}
          />
        );
      case 18:
        return (
          <DossierBanqueTab
            {...commonTabProps}
            onOpenBankExport={() => {
              setExportPreset('bank');
              setExportOpen(true);
            }}
          />
        );
      default:
        return <DashboardTab {...commonTabProps} />;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] overflow-x-clip">
      {/* Persistent Desktop Sidebar + Mobile Drawer */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(idx) => {
          setActiveTab(idx);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        criticalCount={critCount}
        warningCount={warnCount}
        bankBlocked={!bankCore.fpBalanced || !bankCore.balanceSheet.allBalanced}
        bankMissingCount={bankCore.missingDocs.length + bankCore.missingMandatoryFields.length}
        onReset={() => {
          setConfirmAction('reset');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onBackup={handleBackup}
        onRestoreFile={handleRestoreFile}
        resetSpinning={resetSpinning}
      />

      {/* Main Content Shell */}
      <div className="lg:pl-60 min-h-screen flex flex-col min-w-0">
        <TopBar
          activeTab={activeTab}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          cur={cur}
          currencyOpen={currencyOpen}
          onToggleCurrency={() => {
            setPaletteOpen(false);
            setHelpOpen(false);
            setCurrencyOpen((v) => !v);
          }}
          helpOpen={helpOpen}
          onOpenHelp={() => {
            if (helpOpen) setHelpOpen(false);
            else handleOpenHelp(null);
          }}
          paletteOpen={paletteOpen}
          onTogglePalette={() => {
            setCurrencyOpen(false);
            setHelpOpen(false);
            setPaletteOpen((v) => !v);
          }}
          themePref={themePref}
          onToggleTheme={toggleTheme}
          searchItems={searchItems}
          onSelectSearchResult={handleSelectSearchResult}
          onOpenExport={() => {
            setExportPreset(activeTab === 18 ? 'bank' : null);
            setExportOpen(true);
          }}
          fastEntryMode={fastEntryMode}
          onToggleFastEntry={handleToggleFastEntry}
          pdfBusy={pdfBusy}
          onExportPdfSnapshot={handleExportPdfSnapshot}
        />

        <div className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-5 min-w-0">
          {/* Hero Header & Workspace Utilities */}
          <WorkspaceHero
            onQuickPrint={() => {
              setExportPreset(activeTab === 18 ? 'bank' : null);
              setExportOpen(true);
            }}
            onOpenExport={() => {
              setExportPreset(activeTab === 18 ? 'bank' : null);
              setExportOpen(true);
            }}
            fastEntryMode={fastEntryMode}
            onToggleFastEntry={handleToggleFastEntry}
            paletteOpen={paletteOpen}
            onTogglePalette={() => {
              setCurrencyOpen(false);
              setHelpOpen(false);
              setPaletteOpen((v) => !v);
            }}
          />

          {/* Inline Confirmations (Replaces window.confirm safely) */}
          {confirmAction && (
            <div
              role="alert"
              className="no-print animate-panel mb-4 rounded-xl border border-[var(--a)] bg-[color-mix(in_srgb,var(--a)_10%,transparent)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
            >
              <span className="font-medium text-[var(--ink)]">
                {confirmAction === 'reset'
                  ? 'Revenir aux valeurs d’origine du dossier JC-GS SARL ? Vos saisies actuelles seront remplacées.'
                  : 'Vider définitivement tout l’historique du journal des modifications ?'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (confirmAction === 'reset') executeReset();
                    else {
                      setLog([]);
                      setConfirmAction(null);
                      showToast('ok', 'Journal vidé.');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[var(--r)] text-white text-xs font-semibold cursor-pointer"
                >
                  Confirmer
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--ln)] bg-[var(--sf)] text-xs font-semibold cursor-pointer"
                >
                  Annuler
                </button>
              </div>
            </div>
          )}

          {/* Inline Notification Toast */}
          {toast && (
            <div
              role="status"
              className={`no-print animate-panel mb-4 rounded-xl border px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold ${
                toast.kind === 'ok'
                  ? 'border-[color-mix(in_srgb,var(--g)_35%,transparent)] bg-[color-mix(in_srgb,var(--g)_10%,transparent)] text-[var(--g)]'
                  : 'border-[color-mix(in_srgb,var(--r)_35%,transparent)] bg-[color-mix(in_srgb,var(--r)_10%,transparent)] text-[var(--r)]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {toast.kind === 'ok' ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                {toast.msg}
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Fermer le message"
                className="p-1 rounded hover:bg-black/5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Automated Audit Checks Panel */}
          <ChecksPanel
            checksList={checksList}
            ghosts={ghosts}
            state={state}
            analysis={analysis}
            cur={cur}
            rate={rate}
            chkOpen={chkOpen}
            onToggleChkOpen={setChkOpen}
            activeMark={activeMark}
            resolvedFlash={resolvedFlash}
            onGoCheck={handleGoCheck}
            onClearMark={() => {
              setActiveMark(null);
              mainRef.current?.querySelectorAll('.mk-target').forEach((el) => {
                el.classList.remove('mk-target');
                (el as HTMLElement).style.removeProperty('--mc');
              });
            }}
          />

          {/* Fast Entry Mode Hint Bar */}
          {fastEntryMode && (
            <div className="no-print animate-panel mb-4 rounded-xl border border-[color-mix(in_srgb,var(--p)_35%,transparent)] bg-[color-mix(in_srgb,var(--p)_8%,transparent)] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-medium text-[var(--ink)]">
                <Keyboard className="w-3.5 h-3.5 text-[var(--p)] shrink-0" />
                <span>
                  <b className="text-[var(--p)]">Mode saisie rapide actif</b> — Utilisez{' '}
                  <kbd className="px-1.5 py-0.5 rounded border border-[var(--ln)] bg-[var(--sf)] font-num text-[11px]">
                    Tab
                  </kbd>
                  ,{' '}
                  <kbd className="px-1.5 py-0.5 rounded border border-[var(--ln)] bg-[var(--sf)] font-num text-[11px]">
                    Maj + Tab
                  </kbd>{' '}
                  ou{' '}
                  <kbd className="px-1.5 py-0.5 rounded border border-[var(--ln)] bg-[var(--sf)] font-num text-[11px]">
                    Entrée
                  </kbd>{' '}
                  pour passer directement d’une entrée numérique à la suivante.
                </span>
              </span>
              <button
                type="button"
                onClick={() => setFastEntryMode(false)}
                className="text-[var(--mut)] hover:text-[var(--ink)] font-semibold cursor-pointer"
              >
                Désactiver
              </button>
            </div>
          )}

          {/* Active Workspace Tab */}
          <main
            ref={mainRef}
            key={TABS[activeTab].id}
            data-fast-entry={fastEntryMode ? 'true' : 'false'}
            className="animate-panel pb-16 min-w-0"
          >
            {renderActiveTab()}
          </main>
        </div>

        {/* Subtle Footer */}
        <footer className="no-print border-t border-[var(--ln)] bg-[var(--sf)] px-4 lg:px-8 py-3 text-xs text-[var(--mut)] flex flex-wrap items-center justify-between gap-2">
          <span>JC-GS SARL — Modèle financier interactif (19 vues analytiques)</span>
          <span className="font-num">
            {cur === 'AR'
              ? 'Devise : Ariary (Ar)'
              : cur === 'EUR'
              ? `Devise : € (1 € = ${fq(rate.EUR)} Ar)`
              : `Devise : $ (1 $ = ${fq(rate.USD)} Ar)`}{' '}
            · Enregistrement local automatique
          </span>
        </footer>
      </div>

      {/* Floating Model Health Dock when out of viewport or on non-Dashboard tabs */}
      <FloatingModelHealthDock
        visible={activeTab !== 0 || !inlineHealthVisible}
        state={state}
        analysis={analysis}
        activeTab={activeTab}
        hasBottomBar={Boolean(activeMark || resolvedFlash)}
        onJumpToTarget={handleJumpToTarget}
        onGoDashboard={() => {
          setActiveTab(0);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Floating Popovers & Drawers */}
      <CurrencyPopover
        open={currencyOpen}
        onClose={() => setCurrencyOpen(false)}
        cur={cur}
        onSetCur={setCur}
        rate={rate}
        meta={rateMeta}
        busy={rateBusy}
        onUpdateRate={handleUpdateRate}
        onRefreshRates={() => refreshRates(true)}
      />

      <GlossaryDrawer
        open={helpOpen}
        initialTermIdx={helpTermIdx}
        onClose={() => setHelpOpen(false)}
        state={state}
        analysis={analysis}
        cur={cur}
        rate={rate}
        onJumpToTerm={handleJumpToGlossaryTerm}
        onJumpToKey={handleJumpToKey}
      />

      <ThemePanel
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        hsl={hsl}
        onChangeHsl={setHsl}
      />

      <ExportImportModal
        open={exportOpen}
        onClose={() => {
          setExportOpen(false);
          setExportPreset(null);
        }}
        mainEl={mainRef.current}
        state={state}
        analysis={analysis}
        cur={cur}
        rate={rate}
        initialPreset={exportPreset}
        onImportFixedCharges={handleImportFixedCharges}
      />
    </div>
  );
}
