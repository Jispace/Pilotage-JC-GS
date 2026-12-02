import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Maximize2,
  Minimize2,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CurrencyCode,
  ExportImage,
  ExportOptions,
  ExportProfile,
  ExportSection,
  FinanceState,
  FullAnalysis,
  RateMap,
  RenderedExportSection,
} from '../../types/finance';
import { computeBankDossier } from '../../engine/bankDossier';
import { DEFAULT_RATES, fq } from '../../engine/currency';
import {
  createMeasureWidth,
  xAmt,
  xCsv,
  xDocx,
  xDos,
  xHtml,
  xLogo,
  xPdf,
  xRas,
  xReadXlsx,
  xScan,
  xXlsx,
  xmix,
  xtint,
} from '../../engine/exportEngine';

interface SectionNode {
  key: string;
  section: ExportSection;
  selected: boolean;
  expanded: boolean;
  tbCols: boolean[][];
  tbRows: boolean[][];
  imOn: boolean[];
  ntOn: boolean[];
}

interface ExportImportModalProps {
  open: boolean;
  onClose: () => void;
  mainEl: HTMLElement | null;
  state: FinanceState;
  analysis: FullAnalysis;
  cur?: CurrencyCode;
  rate?: RateMap;
  initialPreset?: 'bank' | null;
  onImportFixedCharges: (nextCf: [string, number][], appliedCount: number) => void;
}

const PROF_KEY = 'jcgs-xprof';

function readProfiles(): Record<string, ExportProfile> {
  try {
    return JSON.parse(localStorage.getItem(PROF_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function writeProfiles(p: Record<string, ExportProfile>) {
  try {
    localStorage.setItem(PROF_KEY, JSON.stringify(p));
  } catch {
    // ignore storage limits
  }
}

function defaultSections(
  mainEl: HTMLElement | null,
  state: FinanceState,
  analysis: FullAnalysis,
  cur: CurrencyCode,
  rate: RateMap,
  bankOnly = false
): SectionNode[] {
  const pageSecs = mainEl ? xScan(mainEl) : [];
  const dosSecs = xDos(state, analysis, cur, rate);
  return [...pageSecs, ...dosSecs].map((s, idx) => ({
    key: `${idx}-${s.t}`,
    section: s,
    selected: bankOnly ? Boolean(s.g) : !s.g,
    expanded: false,
    tbCols: s.tb.map((t) => t.h.map(() => true)),
    tbRows: s.tb.map((t) => t.rows.map(() => true)),
    imOn: s.im.map(() => true),
    ntOn: s.nt.map(() => true),
  }));
}

export const ExportImportModal: React.FC<ExportImportModalProps> = ({
  open,
  onClose,
  mainEl,
  state,
  analysis,
  cur = 'AR',
  rate = DEFAULT_RATES,
  initialPreset = null,
  onImportFixedCharges,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const previewWrapRef = useRef<HTMLDivElement>(null);
  const isolatedWrapRef = useRef<HTMLDivElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const [modalTab, setModalTab] = useState<'export' | 'import'>('export');
  const [isCssFullscreen, setIsCssFullscreen] = useState(false);

  // Export options state
  const [fmt, setFmt] = useState<ExportOptions['fmt']>('print');
  const [name, setName] = useState('JC-GS_SARL_Pilotage');
  const [title, setTitle] = useState('JC-GS SARL — Pilotage financier');
  const [color, setColor] = useState('#0F8A55');
  const [bg, setBg] = useState('#ffffff');
  const [tx, setTx] = useState('#12261C');
  const [font, setFont] = useState('Calibri');
  const [paper, setPaper] = useState<'A4' | 'A3'>('A4');
  const [land, setLand] = useState(false);
  const [mar, setMar] = useState(15);
  const [scale, setScale] = useState(100);
  const [fit, setFit] = useState(true);
  const [includeDate, setIncludeDate] = useState(true);
  const [hf, setHf] = useState(true);
  const [pn, setPn] = useState(true);
  const [confidential, setConfidential] = useState(true);
  const [chapterBreak, setChapterBreak] = useState(true);
  const [signatureBlock, setSignatureBlock] = useState(true);
  const [os, setOs] = useState(false);
  const [af, setAf] = useState(true);
  const [nf, setNf] = useState(true);
  const [logo, setLogo] = useState<ExportImage | null>(null);
  const [logoError, setLogoError] = useState('');

  // Sections & details
  const [nodes, setNodes] = useState<SectionNode[]>([]);

  // Preview zoom & isolated modal
  const [zoom, setZoom] = useState(0.72);
  const [isolatedOpen, setIsolatedOpen] = useState(false);
  const [isolatedZoom, setIsolatedZoom] = useState(0.85);
  const [isolatedFull, setIsolatedFull] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportErr, setExportErr] = useState('');
  const [guardConfirmOpen, setGuardConfirmOpen] = useState(false);

  // Profiles
  const [profiles, setProfiles] = useState<Record<string, ExportProfile>>(() => readProfiles());
  const [selectedProfile, setSelectedProfile] = useState('');
  const [savingProfileOpen, setSavingProfileOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');

  // Import fixed charges state
  const [impRows, setImpRows] = useState<string[][]>([]);
  const [impFileLabel, setImpFileLabel] = useState('');
  const [impErr, setImpErr] = useState('');
  const [impHeader, setImpHeader] = useState(true);
  const [impColLbl, setImpColLbl] = useState(0);
  const [impColAmt, setImpColAmt] = useState(1);
  const [impDup, setImpDup] = useState<'skip' | 'repl' | 'add'>('skip');
  const [impDrag, setImpDrag] = useState(false);
  const [impConfirmOpen, setImpConfirmOpen] = useState(false);
  const [impDoneMsg, setImpDoneMsg] = useState('');

  const applyBankProfilePreset = (targetFormat: ExportOptions['fmt'] = 'pdf') => {
    const companySlug = (state.bank?.companyName || 'JC-GS_SARL')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
    setFmt(targetFormat);
    setName(`Dossier_Bancaire_${companySlug || 'JC-GS_SARL'}`);
    setTitle(state.bank?.docTitle || 'Dossier de crédit bancaire');
    setFont('Calibri');
    setPaper('A4');
    setLand(false);
    setMar(15);
    setScale(100);
    setFit(true);
    setIncludeDate(true);
    setHf(true);
    setPn(true);
    setConfidential(true);
    setChapterBreak(true);
    setSignatureBlock(true);
    setNodes((prev) => prev.map((n) => ({ ...n, selected: Boolean(n.section.g) })));
    setGuardConfirmOpen(false);
    setExportErr('');
  };

  // Re-scan active tab sections whenever modal opens
  useEffect(() => {
    if (!open) return;
    const isBank = initialPreset === 'bank';
    setNodes(defaultSections(mainEl, state, analysis, cur, rate, isBank));
    if (isBank) {
      const companySlug = (state.bank?.companyName || 'JC-GS_SARL')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '');
      setModalTab('export');
      setFmt('pdf');
      setName(`Dossier_Bancaire_${companySlug || 'JC-GS_SARL'}`);
      setTitle(state.bank?.docTitle || 'Dossier de crédit bancaire');
      setFont('Calibri');
      setPaper('A4');
      setLand(false);
      setHf(true);
      setPn(true);
      setConfidential(true);
      setChapterBreak(true);
      setSignatureBlock(true);
    }
    setExportErr('');
    setGuardConfirmOpen(false);
    setImpDoneMsg('');
    setImpConfirmOpen(false);
  }, [open, mainEl, state, analysis, cur, rate, initialPreset]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isolatedOpen) setIsolatedOpen(false);
        else onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, isolatedOpen, onClose]);

  const dossierValidation = useMemo(
    () => computeBankDossier(state, analysis, cur, rate),
    [state, analysis, cur, rate]
  );

  const hasDossierSelected = useMemo(
    () => nodes.some((n) => n.selected && n.section.g),
    [nodes]
  );

  const opts: ExportOptions = useMemo(
    () => ({
      fmt,
      name: name || 'JC-GS_SARL_Pilotage',
      title: title || 'JC-GS SARL — Pilotage financier',
      paper,
      land,
      mar,
      fit,
      date: includeDate,
      hf,
      pn,
      color,
      font,
      scale,
      af,
      nf,
      os,
      logo,
      bg,
      tx,
      confidential,
      draftWatermark: hasDossierSelected && dossierValidation.isDraft,
      dossierMode: hasDossierSelected,
      companyName: state.bank?.companyName || 'JC-GS SARL',
      docVersion: state.bank?.docVersion || 'v1.0',
      chapterBreak,
      signatureBlock,
    }),
    [
      fmt,
      name,
      title,
      paper,
      land,
      mar,
      fit,
      includeDate,
      hf,
      pn,
      color,
      font,
      scale,
      af,
      nf,
      os,
      logo,
      bg,
      tx,
      confidential,
      hasDossierSelected,
      dossierValidation.isDraft,
      state.bank?.companyName,
      state.bank?.docVersion,
      chapterBreak,
      signatureBlock,
    ]
  );

  // Build selected sections respecting column/row/image/note filters
  const filteredSections: ExportSection[] = useMemo(() => {
    return nodes
      .filter((n) => n.selected)
      .map((n) => {
        const tb = n.section.tb
          .map((t, ti) => {
            const cols = n.tbCols[ti] || t.h.map(() => true);
            const rows = n.tbRows[ti] || t.rows.map(() => true);
            const keepCols = cols.map((v, j) => (v ? j : -1)).filter((j) => j >= 0);
            if (!keepCols.length) return null;
            const filteredRows = t.rows
              .filter((_, ri) => rows[ri])
              .map((r) => keepCols.map((j) => r[j] ?? ''));
            if (!filteredRows.length && t.rows.length > 0) return null;
            return {
              h: keepCols.map((j) => t.h[j]),
              rows: filteredRows,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        return {
          ...n.section,
          t: n.section.t,
          tb,
          im: n.section.im.filter((_, i) => n.imOn[i]),
          nt: n.section.nt.filter((_, i) => n.ntOn[i]),
          g: n.section.g,
        };
      });
  }, [nodes]);

  const previewHtml = useMemo(() => {
    if (!filteredSections.length) {
      return '<p style="color:#64748b;font-style:italic">Aucune section sélectionnée.</p>';
    }
    return xHtml(filteredSections, opts);
  }, [filteredSections, opts]);

  const paperMm = useMemo(() => {
    const baseW = paper === 'A3' ? 297 : 210;
    const baseH = paper === 'A3' ? 420 : 297;
    return {
      wMm: land ? baseH : baseW,
      hMm: land ? baseW : baseH,
    };
  }, [paper, land]);

  const paperPxW = (paperMm.wMm * 96) / 25.4;
  const paperPxH = (paperMm.hMm * 96) / 25.4;

  const previewDocCss = useMemo(() => {
    const k = scale / 100;
    const thBg = xtint(color || '#0F8A55', bg || '#ffffff');
    const bd = xmix(tx || '#12261C', bg || '#ffffff', 0.27);
    const mut = xmix(tx || '#12261C', bg || '#ffffff', 0.65);
    return `
      .xprev-content { font-family: ${font}, sans-serif; color: ${tx}; font-size: ${(10 * k).toFixed(1)}pt; line-height: 1.45; }
      .xprev-content h1 { font-size: ${(16 * k).toFixed(1)}pt; color: ${color}; margin: 0 0 4pt; font-weight: 700; }
      .xprev-content h2 { font-size: ${(12 * k).toFixed(1)}pt; color: ${color}; margin: 12pt 0 5pt; border-bottom: 1.5px solid ${color}; padding-bottom: 2pt; font-weight: 700; }
      .xprev-content table { width: ${fit ? '100%' : 'auto'}; border-collapse: collapse; margin: 5pt 0 9pt; font-size: ${(8.5 * k).toFixed(1)}pt; ${fit ? 'table-layout: fixed;' : ''} }
      .xprev-content th, .xprev-content td { border: 1px solid ${bd}; padding: 3.5pt 5pt; text-align: left; vertical-align: top; word-wrap: break-word; }
      .xprev-content th { background: ${thBg}; font-weight: 700; }
      .xprev-content td:not(:first-child), .xprev-content th:not(:first-child) { text-align: right; }
      .xprev-content .n { font-size: ${(8 * k).toFixed(1)}pt; color: ${mut}; margin: 3pt 0; }
      .xprev-content .g svg { max-width: 100%; height: auto; margin: 4pt 0; display: block; }
    `;
  }, [color, bg, tx, font, scale, fit]);

  const dossierAllChecked = useMemo(() => {
    const dNodes = nodes.filter((n) => n.section.g);
    return dNodes.length > 0 && dNodes.every((n) => n.selected);
  }, [nodes]);

  const toggleAllSections = (val: boolean) => {
    setNodes((prev) => prev.map((n) => ({ ...n, selected: val })));
  };

  const toggleDossierAll = (val: boolean) => {
    setNodes((prev) => prev.map((n) => (n.section.g ? { ...n, selected: val } : n)));
  };

  const moveNode = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= nodes.length) return;
    setNodes((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleLogoUpload = async (file: File) => {
    setLogoError('');
    try {
      const img = await xLogo(file);
      setLogo(img);
    } catch {
      setLogoError('Impossible de lire ce fichier image.');
    }
  };

  const saveCurrentProfile = () => {
    const nm = newProfileName.trim();
    if (!nm) return;
    const prof: ExportProfile = {
      fmt,
      logo,
      v: {
        xn: name,
        xtt: title,
        xcl: color,
        xbg: bg,
        xtx: tx,
        xfn: font,
        xpp: paper,
        xor: land ? 'l' : 'p',
        xmr: String(mar),
        xsc: String(scale),
      },
      c: {
        xft: fit,
        xdt: includeDate,
        xhf: hf,
        xpn: pn,
        xconf: confidential,
        xbrk: chapterBreak,
        xsig: signatureBlock,
        xos: os,
        xaf: af,
        xnf: nf,
      },
    };
    const next = { ...profiles, [nm]: prof };
    setProfiles(next);
    writeProfiles(next);
    setSelectedProfile(nm);
    setNewProfileName('');
    setSavingProfileOpen(false);
  };

  const applyProfile = (profName: string) => {
    if (profName === '__BANK_PRESET__') {
      applyBankProfilePreset('pdf');
      return;
    }
    const prof = profiles[profName];
    if (!prof) return;
    setFmt(prof.fmt || 'print');
    setLogo(prof.logo || null);
    if (prof.v) {
      if (prof.v.xn !== undefined) setName(prof.v.xn);
      if (prof.v.xtt !== undefined) setTitle(prof.v.xtt);
      if (prof.v.xcl !== undefined) setColor(prof.v.xcl);
      if (prof.v.xbg !== undefined) setBg(prof.v.xbg);
      if (prof.v.xtx !== undefined) setTx(prof.v.xtx);
      if (prof.v.xfn !== undefined) setFont(prof.v.xfn);
      if (prof.v.xpp === 'A4' || prof.v.xpp === 'A3') setPaper(prof.v.xpp);
      if (prof.v.xor !== undefined) setLand(prof.v.xor === 'l');
      if (prof.v.xmr !== undefined) setMar(+prof.v.xmr || 15);
      if (prof.v.xsc !== undefined) setScale(+prof.v.xsc || 100);
    }
    if (prof.c) {
      if (prof.c.xft !== undefined) setFit(prof.c.xft);
      if (prof.c.xdt !== undefined) setIncludeDate(prof.c.xdt);
      if (prof.c.xhf !== undefined) setHf(prof.c.xhf);
      if (prof.c.xpn !== undefined) setPn(prof.c.xpn);
      if (prof.c.xconf !== undefined) setConfidential(prof.c.xconf);
      if (prof.c.xbrk !== undefined) setChapterBreak(prof.c.xbrk);
      if (prof.c.xsig !== undefined) setSignatureBlock(prof.c.xsig);
      if (prof.c.xos !== undefined) setOs(prof.c.xos);
      if (prof.c.xaf !== undefined) setAf(prof.c.xaf);
      if (prof.c.xnf !== undefined) setNf(prof.c.xnf);
    }
  };

  const deleteProfile = () => {
    if (!selectedProfile || !profiles[selectedProfile]) return;
    const next = { ...profiles };
    delete next[selectedProfile];
    setProfiles(next);
    writeProfiles(next);
    setSelectedProfile('');
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
  };

  const executeExportNow = async () => {
    setGuardConfirmOpen(false);
    setExportErr('');
    setExportBusy(true);
    try {
      if (fmt === 'print') {
        const html = xHtml(filteredSections, opts);
        const docHtml = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${title}</title><style>@page{size:${paper}${land ? ' landscape' : ''};margin:${mar}mm}body{margin:0;padding:0;background:${bg};color:${tx};font-family:${font},sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}${previewDocCss}</style></head><body><div class="xprev-content">${html}</div></body></html>`;
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);
        const doc = iframe.contentDocument || iframe.contentWindow?.document;
        if (doc) {
          doc.open();
          doc.write(docHtml);
          doc.close();
          setTimeout(() => {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
            setTimeout(() => iframe.remove(), 1200);
          }, 150);
        }
        return;
      }

      const rendered: RenderedExportSection[] = [];
      for (const s of filteredSections) {
        const im: ExportImage[] = [];
        for (const svg of s.im) {
          try {
            im.push(await xRas(svg, bg, tx));
          } catch {
            // ignore unconvertible svg
          }
        }
        rendered.push({
          ...s,
          t: s.t,
          tb: s.tb,
          im,
          nt: s.nt,
        });
      }

      const safeBase = name.replace(/[\\/:*?"<>|]/g, '_') || 'JC-GS_SARL';
      if (fmt === 'xlsx') {
        downloadBlob(xXlsx(rendered, opts), `${safeBase}.xlsx`);
      } else if (fmt === 'docx') {
        downloadBlob(xDocx(rendered, opts), `${safeBase}.docx`);
      } else if (fmt === 'pdf') {
        const mw = createMeasureWidth(font);
        downloadBlob(xPdf(rendered, opts, mw), `${safeBase}.pdf`);
      }
    } catch (e) {
      setExportErr(e instanceof Error ? e.message : 'Erreur lors de la génération du fichier.');
    } finally {
      setExportBusy(false);
    }
  };

  const runExport = async () => {
    if (!filteredSections.length) {
      setExportErr('Sélectionnez au moins une section à exporter.');
      return;
    }
    if (hasDossierSelected && dossierValidation.hasBlockingError) {
      setExportErr(
        'Export bloqué : ' + dossierValidation.blockingReasons.join(' | ')
      );
      return;
    }
    if (hasDossierSelected && dossierValidation.criticalChecks.length > 0 && !guardConfirmOpen) {
      setGuardConfirmOpen(true);
      return;
    }
    await executeExportNow();
  };

  // Fixed charges import logic
  const handleImportFile = async (file: File) => {
    setImpErr('');
    setImpDoneMsg('');
    setImpConfirmOpen(false);
    if (file.size > 2 * 1024 * 1024) {
      setImpErr('Le fichier dépasse 2 Mo.');
      return;
    }
    try {
      let rows: string[][] = [];
      if (/\.xlsx$/i.test(file.name)) {
        rows = await xReadXlsx(await file.arrayBuffer());
      } else {
        rows = xCsv(await file.text());
      }
      if (!rows.length) {
        setImpErr('Aucune donnée exploitable trouvée dans ce fichier.');
        return;
      }
      setImpRows(rows);
      setImpFileLabel(`${file.name} (${rows.length} ligne${rows.length > 1 ? 's' : ''})`);
      const colCount = Math.max(...rows.map((r) => r.length));
      setImpColLbl(0);
      setImpColAmt(colCount > 1 ? 1 : 0);
    } catch (e) {
      setImpErr(e instanceof Error ? e.message : 'Fichier illisible.');
    }
  };

  const impParsed = useMemo(() => {
    if (!impRows.length) return { cols: [] as string[], preview: [] as { lbl: string; amt: number | null; status: 'ok' | 'dup' | 'err' }[], valid: [] as [string, number][], dupCount: 0, errCount: 0 };
    const startIdx = impHeader ? 1 : 0;
    const colCount = Math.max(...impRows.map((r) => r.length));
    const cols = Array.from({ length: colCount }, (_, i) => {
      const h = impHeader ? impRows[0]?.[i] : '';
      return `Colonne ${i + 1}${h ? ` (${h})` : ''}`;
    });
    const existingSet = new Set(state.cf.map((x) => x[0].trim().toLowerCase()));
    const dataRows = impRows.slice(startIdx);
    let dupCount = 0;
    let errCount = 0;
    const valid: [string, number][] = [];

    const preview = dataRows.map((r) => {
      const label = String(r[impColLbl] ?? '').trim();
      const amt = xAmt(String(r[impColAmt] ?? ''));
      if (!label || amt === null) {
        errCount++;
        return { lbl: label || '—', amt, status: 'err' as const };
      }
      const isDup = existingSet.has(label.toLowerCase());
      if (isDup) dupCount++;
      valid.push([label, amt]);
      return { lbl: label, amt, status: isDup ? ('dup' as const) : ('ok' as const) };
    });

    return { cols, preview, valid, dupCount, errCount };
  }, [impRows, impHeader, impColLbl, impColAmt, state.cf]);

  const executeImport = () => {
    if (!impParsed.valid.length) return;
    const next = state.cf.map(([k, v]) => [k, v] as [string, number]);
    let applied = 0;
    for (const [label, amt] of impParsed.valid) {
      const idx = next.findIndex((x) => x[0].trim().toLowerCase() === label.toLowerCase());
      if (idx >= 0) {
        if (impDup === 'skip') continue;
        if (impDup === 'repl') {
          next[idx] = [next[idx][0], amt];
          applied++;
          continue;
        }
      }
      next.push([label, amt]);
      applied++;
    }
    onImportFixedCharges(next, applied);
    setImpConfirmOpen(false);
    setImpDoneMsg(`${applied} ligne(s) importée(s) dans les charges fixes.`);
  };

  const toggleFullscreen = async () => {
    const el = dialogRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsCssFullscreen(false);
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
        setIsCssFullscreen(true);
      } else {
        setIsCssFullscreen((v) => !v);
      }
    } catch {
      setIsCssFullscreen((v) => !v);
    }
  };

  if (!open) return null;

  const fitZoomForWidth = (wrap: HTMLDivElement | null) => {
    if (!wrap) return 0.75;
    const avail = Math.max(240, wrap.clientWidth - 36);
    return Math.min(1.5, Math.max(0.4, Number((avail / paperPxW).toFixed(2))));
  };

  const fitZoomForPage = (wrap: HTMLDivElement | null) => {
    if (!wrap) return 0.65;
    const aw = Math.max(240, wrap.clientWidth - 36);
    const ah = Math.max(240, wrap.clientHeight - 36);
    return Math.min(1.5, Math.max(0.4, Number(Math.min(aw / paperPxW, ah / paperPxH).toFixed(2))));
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Imprimer, exporter et importer"
        className={`animate-panel flex flex-col bg-[var(--sf)] border border-[var(--ln)] shadow-2xl overflow-hidden ${
          isCssFullscreen
            ? 'w-screen h-screen rounded-none'
            : 'w-[min(1180px,100%)] h-[min(860px,94vh)] rounded-2xl'
        }`}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--ln)] bg-[var(--sf)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="w-8 h-8 rounded-lg grid place-items-center text-[var(--on)] shrink-0"
              style={{ background: 'linear-gradient(135deg, var(--pb), var(--tb))' }}
            >
              <Printer className="w-4 h-4" />
            </div>
            <h3 className="m-0 font-display text-base font-bold text-[var(--ink)] truncate">
              Exporter, imprimer & importer
            </h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleFullscreen}
              className="h-8 px-2.5 rounded-lg border border-[var(--ln)] bg-[var(--sf)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 hover:bg-[var(--hd)] cursor-pointer"
            >
              {isCssFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isCssFullscreen ? 'Réduire' : 'Plein écran'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="w-8 h-8 rounded-lg grid place-items-center text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="px-3 sm:px-4 py-2 border-b border-[var(--ln)] bg-[var(--sf2)] flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setModalTab('export')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              modalTab === 'export'
                ? 'bg-[var(--p)] text-[var(--on)]'
                : 'text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)]'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exporter / Imprimer</span>
          </button>
          <button
            type="button"
            onClick={() => setModalTab('import')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              modalTab === 'import'
                ? 'bg-[var(--p)] text-[var(--on)]'
                : 'text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--hd)]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Importer des charges fixes</span>
          </button>
        </div>

        {/* Tab 1: EXPORT */}
        {modalTab === 'export' ? (
          <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[420px_1fr] overflow-y-auto lg:overflow-hidden">
            {/* Left controls */}
            <div className="overflow-visible lg:overflow-y-auto p-3.5 sm:p-4 space-y-4 border-b lg:border-b-0 lg:border-r border-[var(--ln)] shrink-0">
              {/* Format */}
              <fieldset className="rounded-xl border border-[var(--ln)] p-3 m-0">
                <legend className="px-1.5 text-xs font-semibold text-[var(--p)]">Format</legend>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(
                    [
                      ['print', 'Impression', Printer],
                      ['xlsx', 'Excel', FileSpreadsheet],
                      ['docx', 'Word', FileText],
                      ['pdf', 'PDF', FileText],
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={fmt === id}
                      onClick={() => setFmt(id)}
                      className={`py-2 px-2 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        fmt === id
                          ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,transparent)] text-[var(--p)]'
                          : 'border-[var(--ln)] bg-[var(--sf)] text-[var(--mut)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              {/* Contenu et ordre */}
              <fieldset className="rounded-xl border border-[var(--ln)] p-3 m-0">
                <legend className="px-1.5 text-xs font-semibold text-[var(--p)]">
                  Contenu et ordre
                </legend>
                <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                  <button
                    type="button"
                    onClick={() => toggleAllSections(true)}
                    className="px-2.5 py-1 rounded-md border border-[var(--ln)] text-xs font-semibold hover:bg-[var(--hd)] cursor-pointer"
                  >
                    Tout sélectionner
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAllSections(false)}
                    className="px-2.5 py-1 rounded-md border border-[var(--ln)] text-xs font-semibold hover:bg-[var(--hd)] cursor-pointer"
                  >
                    Tout désélectionner
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  <label className="flex-1 flex items-center gap-2 py-1.5 px-2 rounded-lg bg-[color-mix(in_srgb,var(--p)_8%,transparent)] text-xs font-semibold text-[var(--p)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dossierAllChecked}
                      onChange={(e) => toggleDossierAll(e.target.checked)}
                      className="accent-[var(--p)]"
                    />
                    <span>Dossier banque ({nodes.filter((n) => n.section.g).length} chapitres)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => applyBankProfilePreset('pdf')}
                    className="py-1.5 px-2.5 rounded-lg bg-[var(--p)] text-[var(--on)] text-xs font-semibold cursor-pointer hover:opacity-90"
                  >
                    Profil « Dossier banque »
                  </button>
                </div>

                <div className="space-y-1 max-h-56 sm:max-h-60 overflow-y-auto pr-1">
                  {nodes.map((n, idx) => (
                    <div
                      key={n.key}
                      className="rounded-lg border border-[var(--ln)] bg-[var(--sf2)] px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={n.selected}
                          onChange={(e) =>
                            setNodes((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x))
                            )
                          }
                          className="accent-[var(--p)] shrink-0"
                        />
                        <span className="flex-1 min-w-0 truncate font-medium text-[var(--ink)]">
                          {n.section.t}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setNodes((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, expanded: !x.expanded } : x))
                            )
                          }
                          title="Détail du contenu"
                          className="p-1 rounded hover:bg-[var(--hd)] text-[var(--mut)] cursor-pointer"
                        >
                          <ChevronRight
                            className={`w-3.5 h-3.5 transition-transform ${n.expanded ? 'rotate-90' : ''}`}
                          />
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveNode(idx, -1)}
                          aria-label="Monter"
                          className="p-1 rounded hover:bg-[var(--hd)] text-[var(--mut)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === nodes.length - 1}
                          onClick={() => moveNode(idx, 1)}
                          aria-label="Descendre"
                          className="p-1 rounded hover:bg-[var(--hd)] text-[var(--mut)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>

                      {n.expanded && (
                        <div className="mt-2 pt-2 border-t border-[var(--ln)] space-y-2 text-[11px] text-[var(--mut)]">
                          {n.section.tb.map((t, ti) => (
                            <div key={ti} className="space-y-1">
                              <div className="font-semibold text-[var(--ink)]">Tableau {ti + 1}</div>
                              <div className="flex flex-wrap gap-1.5">
                                {t.h.map((colName, ci) => (
                                  <label key={ci} className="inline-flex items-center gap-1 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={n.tbCols[ti]?.[ci] ?? true}
                                      onChange={(e) =>
                                        setNodes((prev) =>
                                          prev.map((x, i) => {
                                            if (i !== idx) return x;
                                            const tbCols = x.tbCols.map((row, rti) =>
                                              rti === ti
                                                ? row.map((v, rci) => (rci === ci ? e.target.checked : v))
                                                : row
                                            );
                                            return { ...x, tbCols };
                                          })
                                        )
                                      }
                                      className="accent-[var(--p)]"
                                    />
                                    <span>{colName || `Col ${ci + 1}`}</span>
                                  </label>
                                ))}
                              </div>
                            </div>
                          ))}
                          {n.section.im.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {n.section.im.map((_, ii) => (
                                <label key={ii} className="inline-flex items-center gap-1 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={n.imOn[ii] ?? true}
                                    onChange={(e) =>
                                      setNodes((prev) =>
                                        prev.map((x, i) =>
                                          i === idx
                                            ? {
                                                ...x,
                                                imOn: x.imOn.map((v, rii) =>
                                                  rii === ii ? e.target.checked : v
                                                ),
                                              }
                                            : x
                                        )
                                      )
                                    }
                                    className="accent-[var(--p)]"
                                  />
                                  <span>Graphique {ii + 1}</span>
                                </label>
                              ))}
                            </div>
                          )}
                          {n.section.nt.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {n.section.nt.map((_, ni) => (
                                <label key={ni} className="inline-flex items-center gap-1 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={n.ntOn[ni] ?? true}
                                    onChange={(e) =>
                                      setNodes((prev) =>
                                        prev.map((x, i) =>
                                          i === idx
                                            ? {
                                                ...x,
                                                ntOn: x.ntOn.map((v, rni) =>
                                                  rni === ni ? e.target.checked : v
                                                ),
                                              }
                                            : x
                                        )
                                      )
                                    }
                                    className="accent-[var(--p)]"
                                  />
                                  <span>Note {ni + 1}</span>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </fieldset>

              {/* Options */}
              <fieldset className="rounded-xl border border-[var(--ln)] p-3 m-0 space-y-2.5 text-xs">
                <legend className="px-1.5 text-xs font-semibold text-[var(--p)]">Options</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="block">
                    <span className="block text-[var(--mut)] mb-1">Nom de fichier</span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full h-8 px-2 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[var(--mut)] mb-1">Titre du document</span>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full h-8 px-2 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)]"
                    />
                  </label>
                </div>

                {/* Logo & colors */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="h-8 px-2.5 rounded-lg border border-[var(--ln)] bg-[var(--sf)] hover:bg-[var(--hd)] font-semibold cursor-pointer"
                  >
                    {logo ? 'Changer le logo' : 'Ajouter un logo'}
                  </button>
                  {logo && (
                    <button
                      type="button"
                      onClick={() => setLogo(null)}
                      className="h-8 px-2 rounded-lg border border-[var(--ln)] text-[var(--r)] hover:bg-[var(--hd)] cursor-pointer"
                    >
                      Retirer
                    </button>
                  )}
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) handleLogoUpload(f);
                    }}
                  />
                  {logoError && <span className="text-[var(--r)]">{logoError}</span>}
                </div>

                <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-2">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-7 h-7 rounded border border-[var(--ln)] cursor-pointer"
                    />
                    <span className="text-[var(--mut)]">Titres</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={bg}
                      onChange={(e) => setBg(e.target.value)}
                      className="w-7 h-7 rounded border border-[var(--ln)] cursor-pointer"
                    />
                    <span className="text-[var(--mut)]">Fond</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={tx}
                      onChange={(e) => setTx(e.target.value)}
                      className="w-7 h-7 rounded border border-[var(--ln)] cursor-pointer"
                    />
                    <span className="text-[var(--mut)]">Texte</span>
                  </label>
                </div>

                {fmt !== 'xlsx' ? (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <label className="block">
                        <span className="block text-[var(--mut)] mb-1">Police</span>
                        <select
                          value={font}
                          onChange={(e) => setFont(e.target.value)}
                          className="w-full h-8 px-2 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)]"
                        >
                          <option value="Calibri">Calibri</option>
                          <option value="Georgia">Georgia</option>
                          <option value="Helvetica">Helvetica</option>
                          <option value="Arial">Arial</option>
                          <option value="Times New Roman">Times New Roman</option>
                          <option value="Courier New">Courier New</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="block text-[var(--mut)] mb-1">Papier</span>
                        <select
                          value={paper}
                          onChange={(e) => setPaper(e.target.value as 'A4' | 'A3')}
                          className="w-full h-8 px-2 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)]"
                        >
                          <option value="A4">A4</option>
                          <option value="A3">A3</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="block text-[var(--mut)] mb-1">Orientation</span>
                        <select
                          value={land ? 'l' : 'p'}
                          onChange={(e) => setLand(e.target.value === 'l')}
                          className="w-full h-8 px-2 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)]"
                        >
                          <option value="p">Portrait</option>
                          <option value="l">Paysage</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="block text-[var(--mut)] mb-1">Marges</span>
                        <select
                          value={mar}
                          onChange={(e) => setMar(+e.target.value)}
                          className="w-full h-8 px-2 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)]"
                        >
                          <option value={10}>10 mm</option>
                          <option value={15}>15 mm</option>
                          <option value={20}>20 mm</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="block text-[var(--mut)] mb-1">Échelle</span>
                        <select
                          value={scale}
                          onChange={(e) => setScale(+e.target.value)}
                          className="w-full h-8 px-2 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)]"
                        >
                          <option value={80}>80 %</option>
                          <option value={90}>90 %</option>
                          <option value={100}>100 %</option>
                          <option value={110}>110 %</option>
                        </select>
                      </label>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={fit}
                          onChange={(e) => setFit(e.target.checked)}
                          className="accent-[var(--p)]"
                        />
                        <span>Ajuster les tableaux</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeDate}
                          onChange={(e) => setIncludeDate(e.target.checked)}
                          className="accent-[var(--p)]"
                        />
                        <span>Inclure la date</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={hf}
                          onChange={(e) => setHf(e.target.checked)}
                          className="accent-[var(--p)]"
                        />
                        <span>En-têtes & pieds de page</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pn}
                          onChange={(e) => setPn(e.target.checked)}
                          className="accent-[var(--p)]"
                        />
                        <span>Numéros de page (X sur Y)</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={confidential}
                          onChange={(e) => setConfidential(e.target.checked)}
                          className="accent-[var(--p)]"
                        />
                        <span>Filigrane « Confidentiel »</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={chapterBreak}
                          onChange={(e) => setChapterBreak(e.target.checked)}
                          className="accent-[var(--p)]"
                        />
                        <span>Saut de page par chapitre</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer sm:col-span-2">
                        <input
                          type="checkbox"
                          checked={signatureBlock}
                          onChange={(e) => setSignatureBlock(e.target.checked)}
                          className="accent-[var(--p)]"
                        />
                        <span>Zone de signature et cachet en fin de dossier</span>
                      </label>
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={os}
                        onChange={(e) => setOs(e.target.checked)}
                        className="accent-[var(--p)]"
                      />
                      <span>Une seule feuille</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={af}
                        onChange={(e) => setAf(e.target.checked)}
                        className="accent-[var(--p)]"
                      />
                      <span>Filtre automatique</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={nf}
                        onChange={(e) => setNf(e.target.checked)}
                        className="accent-[var(--p)]"
                      />
                      <span>Formats numériques</span>
                    </label>
                  </div>
                )}
              </fieldset>

              {/* Profiles */}
              <fieldset className="rounded-xl border border-[var(--ln)] p-3 m-0 text-xs space-y-2">
                <legend className="px-1.5 text-xs font-semibold text-[var(--p)]">Profils</legend>
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={selectedProfile}
                    onChange={(e) => setSelectedProfile(e.target.value)}
                    className="flex-1 min-w-[120px] h-8 px-2 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)]"
                  >
                    <option value="">— Profil enregistré —</option>
                    <option value="__BANK_PRESET__">★ Dossier banque (prêt à l’emploi)</option>
                    {Object.keys(profiles)
                      .sort()
                      .map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedProfile}
                    onClick={() => applyProfile(selectedProfile)}
                    className="h-8 px-2.5 rounded-lg border border-[var(--ln)] bg-[var(--sf)] hover:bg-[var(--hd)] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Appliquer
                  </button>
                  <button
                    type="button"
                    onClick={() => setSavingProfileOpen((v) => !v)}
                    className="h-8 px-2.5 rounded-lg border border-[var(--ln)] bg-[var(--sf)] hover:bg-[var(--hd)] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Save className="w-3 h-3" />
                    <span>Enregistrer</span>
                  </button>
                  <button
                    type="button"
                    disabled={!selectedProfile}
                    onClick={deleteProfile}
                    aria-label="Supprimer le profil"
                    className="h-8 w-8 rounded-lg border border-[var(--ln)] grid place-items-center text-[var(--r)] hover:bg-[var(--hd)] disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {savingProfileOpen && (
                  <div className="flex items-center gap-1.5 pt-1">
                    <input
                      type="text"
                      value={newProfileName}
                      onChange={(e) => setNewProfileName(e.target.value)}
                      placeholder="Nom du profil…"
                      className="flex-1 h-8 px-2 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)]"
                    />
                    <button
                      type="button"
                      onClick={saveCurrentProfile}
                      className="h-8 px-3 rounded-lg bg-[var(--p)] text-[var(--on)] font-semibold cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                )}
              </fieldset>
            </div>

            {/* Right preview */}
            <div className="flex flex-col min-h-[380px] lg:min-h-0 bg-[var(--hd)]">
              <div className="px-3.5 py-2 border-b border-[var(--ln)] bg-[var(--sf)] flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
                <span className="font-semibold text-[var(--mut)]">
                  Aperçu {paper} {land ? 'Paysage' : 'Portrait'} · {filteredSections.length} section(s)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
                    aria-label="Dézoomer"
                    className="w-7 h-7 rounded-md border border-[var(--ln)] grid place-items-center hover:bg-[var(--hd)] cursor-pointer"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-num w-11 text-center font-semibold">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
                    aria-label="Zoomer"
                    className="w-7 h-7 rounded-md border border-[var(--ln)] grid place-items-center hover:bg-[var(--hd)] cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsolatedZoom(fitZoomForWidth(previewWrapRef.current));
                      setIsolatedOpen(true);
                    }}
                    className="h-7 px-2.5 rounded-md border border-[var(--ln)] font-semibold hover:bg-[var(--hd)] cursor-pointer"
                  >
                    Aperçu seul
                  </button>
                </div>
              </div>

              <div ref={previewWrapRef} className="flex-1 min-h-0 overflow-auto p-4">
                <style>{previewDocCss}</style>
                <div
                  className="mx-auto shadow-lg border border-[var(--ln)] transition-transform origin-top"
                  style={{
                    width: `${paperPxW}px`,
                    minHeight: `${paperPxH}px`,
                    padding: `${(mar * 96) / 25.4}px`,
                    background: bg,
                    color: tx,
                    transform: `scale(${zoom})`,
                    marginBottom: `-${Math.max(0, paperPxH * (1 - zoom) - 24)}px`,
                  }}
                >
                  <div
                    className="xprev-content"
                    dangerouslySetInnerHTML={{ __html: previewHtml }}
                  />
                </div>
              </div>

              {hasDossierSelected && dossierValidation.hasBlockingError && (
                <div className="px-4 py-2.5 bg-[color-mix(in_srgb,var(--r)_14%,transparent)] border-t border-[color-mix(in_srgb,var(--r)_35%,transparent)] text-[var(--r)] text-xs font-semibold">
                  Export bloqué : {dossierValidation.blockingReasons.join(' · ')}
                </div>
              )}

              {hasDossierSelected && !dossierValidation.hasBlockingError && dossierValidation.criticalChecks.length > 0 && (
                <div className="px-4 py-2.5 bg-[color-mix(in_srgb,var(--a)_12%,transparent)] border-t border-[color-mix(in_srgb,var(--a)_35%,transparent)] text-xs space-y-1.5 max-h-40 overflow-y-auto">
                  <div className="font-semibold text-[var(--a)] flex items-center justify-between gap-2">
                    <span>
                      Garde-fou avant export : {dossierValidation.criticalChecks.length} point(s) critique(s) ouvert(s) (mention « BROUILLON — hypothèses non validées » active)
                    </span>
                  </div>
                  <ul className="m-0 pl-4 space-y-0.5 text-[var(--ink)]">
                    {dossierValidation.criticalChecks.map((c) => (
                      <li key={c.id}>
                        <b>{c.label}</b> — {c.detail}
                      </li>
                    ))}
                  </ul>
                  {guardConfirmOpen && (
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[var(--ink)]">
                        Confirmer l’export avec le filigrane BROUILLON ?
                      </span>
                      <button
                        type="button"
                        onClick={executeExportNow}
                        className="px-3 py-1 rounded-md bg-[var(--a)] text-white font-semibold cursor-pointer"
                      >
                        Confirmer l’export BROUILLON
                      </button>
                      <button
                        type="button"
                        onClick={() => setGuardConfirmOpen(false)}
                        className="px-2.5 py-1 rounded-md border border-[var(--ln)] bg-[var(--sf)] font-semibold cursor-pointer"
                      >
                        Annuler
                      </button>
                    </div>
                  )}
                </div>
              )}

              {exportErr && (
                <div className="px-4 py-2 bg-[color-mix(in_srgb,var(--r)_14%,transparent)] text-[var(--r)] text-xs font-semibold">
                  {exportErr}
                </div>
              )}

              <div className="px-3.5 sm:px-4 py-3 border-t border-[var(--ln)] bg-[var(--sf)] flex flex-wrap items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-3.5 rounded-lg border border-[var(--ln)] text-xs font-semibold text-[var(--ink)] hover:bg-[var(--hd)] cursor-pointer"
                >
                  Fermer
                </button>
                <button
                  type="button"
                  disabled={exportBusy || (hasDossierSelected && dossierValidation.hasBlockingError)}
                  onClick={runExport}
                  className="h-9 px-4 rounded-lg text-xs font-semibold text-[var(--on)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, var(--pb), var(--tb))' }}
                >
                  {fmt === 'print' ? <Printer className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
                  <span>
                    {exportBusy
                      ? 'Génération…'
                      : hasDossierSelected && dossierValidation.hasBlockingError
                      ? 'Export bloqué (équilibre)'
                      : fmt === 'print'
                      ? 'Imprimer maintenant'
                      : `Télécharger (.${fmt})`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Tab 2: IMPORT FIXED CHARGES */
          <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setImpDrag(true);
              }}
              onDragLeave={() => setImpDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setImpDrag(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleImportFile(f);
              }}
              onClick={() => importInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
                impDrag
                  ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,transparent)]'
                  : 'border-[var(--ln-strong)] bg-[var(--sf2)] hover:border-[var(--p)]'
              }`}
            >
              <Upload className="w-7 h-7 mx-auto mb-2 text-[var(--p)]" />
              <div className="font-display text-sm font-semibold text-[var(--ink)]">
                Déposez un fichier Excel (.xlsx) ou CSV / TSV / TXT ici, ou cliquez pour parcourir
              </div>
              <div className="text-xs text-[var(--mut)] mt-1">
                Taille maximale : 2 Mo · Colonnes attendues : Libellé et Montant mensuel (Ar)
              </div>
              <input
                ref={importInputRef}
                type="file"
                accept=".xlsx,.csv,.tsv,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) handleImportFile(f);
                }}
              />
            </div>

            {impFileLabel && (
              <div className="text-xs font-semibold text-[var(--p)]">Fichier chargé : {impFileLabel}</div>
            )}
            {impErr && (
              <div className="p-3 rounded-xl bg-[color-mix(in_srgb,var(--r)_12%,transparent)] text-[var(--r)] text-xs font-semibold">
                {impErr}
              </div>
            )}
            {impDoneMsg && (
              <div className="p-3 rounded-xl bg-[color-mix(in_srgb,var(--g)_12%,transparent)] text-[var(--g)] text-xs font-semibold flex items-center gap-2">
                <Check className="w-4 h-4" />
                <span>{impDoneMsg}</span>
              </div>
            )}

            {impRows.length > 0 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <label className="flex items-center gap-2 rounded-xl border border-[var(--ln)] px-3 py-2 bg-[var(--sf2)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={impHeader}
                      onChange={(e) => setImpHeader(e.target.checked)}
                      className="accent-[var(--p)]"
                    />
                    <span>La première ligne contient les en-têtes</span>
                  </label>
                  <label className="block">
                    <span className="block text-[var(--mut)] mb-1">Colonne Libellé</span>
                    <select
                      value={impColLbl}
                      onChange={(e) => setImpColLbl(+e.target.value)}
                      className="w-full h-9 px-2 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)]"
                    >
                      {impParsed.cols.map((c, i) => (
                        <option key={i} value={i}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="block text-[var(--mut)] mb-1">Colonne Montant mensuel</span>
                    <select
                      value={impColAmt}
                      onChange={(e) => setImpColAmt(+e.target.value)}
                      className="w-full h-9 px-2 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)]"
                    >
                      {impParsed.cols.map((c, i) => (
                        <option key={i} value={i}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="block text-[var(--mut)] mb-1">En cas de doublon</span>
                    <select
                      value={impDup}
                      onChange={(e) => setImpDup(e.target.value as 'skip' | 'repl' | 'add')}
                      className="w-full h-9 px-2 rounded-lg border border-[var(--ln)] bg-[var(--bg)] text-[var(--ink)]"
                    >
                      <option value="skip">Ignorer</option>
                      <option value="repl">Remplacer le montant</option>
                      <option value="add">Ajouter en nouvelle ligne</option>
                    </select>
                  </label>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[var(--ln)]">
                  <table className="fin-table">
                    <thead>
                      <tr>
                        <th>Libellé</th>
                        <th>Montant mensuel (Ar)</th>
                        <th>Statut</th>
                      </tr>
                    </thead>
                    <tbody>
                      {impParsed.preview.slice(0, 8).map((r, i) => (
                        <tr key={i}>
                          <td>{r.lbl}</td>
                          <td>{r.amt === null ? '—' : fq(r.amt)}</td>
                          <td>
                            {r.status === 'ok' ? (
                              <span className="text-[var(--g)] font-semibold">Valide</span>
                            ) : r.status === 'dup' ? (
                              <span className="text-[var(--a)] font-semibold">Doublon</span>
                            ) : (
                              <span className="text-[var(--r)] font-semibold">Invalide</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="text-xs text-[var(--mut)]">
                    <b className="text-[var(--ink)]">{impParsed.valid.length}</b> ligne(s) valide(s) ·{' '}
                    <b>{impParsed.dupCount}</b> doublon(s) · <b>{impParsed.errCount}</b> ligne(s) ignorée(s)
                  </div>

                  {impParsed.valid.length > 0 && !impConfirmOpen && (
                    <button
                      type="button"
                      onClick={() => setImpConfirmOpen(true)}
                      className="h-9 px-4 rounded-lg text-xs font-semibold text-[var(--on)] cursor-pointer"
                      style={{ background: 'linear-gradient(135deg, var(--pb), var(--tb))' }}
                    >
                      Importer dans les charges fixes
                    </button>
                  )}

                  {impConfirmOpen && (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--a)] bg-[color-mix(in_srgb,var(--a)_10%,transparent)] px-3 py-2 text-xs">
                      <span className="font-semibold text-[var(--ink)]">
                        Confirmer l’import ({impParsed.valid.length} ligne(s)) ?
                      </span>
                      <button
                        type="button"
                        onClick={executeImport}
                        className="px-3 py-1 rounded-md bg-[var(--p)] text-[var(--on)] font-semibold cursor-pointer"
                      >
                        Confirmer
                      </button>
                      <button
                        type="button"
                        onClick={() => setImpConfirmOpen(false)}
                        className="px-2.5 py-1 rounded-md border border-[var(--ln)] font-semibold cursor-pointer"
                      >
                        Annuler
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Dedicated Isolated Fullscreen Preview Modal */}
      {isolatedOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu du document"
          className={`fixed inset-0 z-60 bg-[var(--bg)] flex flex-col ${
            isolatedFull ? 'p-0' : 'p-2 sm:p-4'
          }`}
        >
          <div className="min-h-12 h-auto py-2 px-3 sm:px-4 border-b border-[var(--ln)] bg-[var(--sf)] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <strong className="font-display text-sm font-bold text-[var(--ink)]">
              Aperçu {paper} {land ? 'Paysage' : 'Portrait'}
            </strong>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setIsolatedZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
                className="w-7 h-7 rounded-md border border-[var(--ln)] grid place-items-center hover:bg-[var(--hd)] cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-num w-11 text-center font-semibold">
                {Math.round(isolatedZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setIsolatedZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
                className="w-7 h-7 rounded-md border border-[var(--ln)] grid place-items-center hover:bg-[var(--hd)] cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsolatedZoom(fitZoomForWidth(isolatedWrapRef.current))}
                className="h-7 px-2 rounded-md border border-[var(--ln)] hover:bg-[var(--hd)] font-semibold cursor-pointer"
              >
                Largeur
              </button>
              <button
                type="button"
                onClick={() => setIsolatedZoom(fitZoomForPage(isolatedWrapRef.current))}
                className="h-7 px-2 rounded-md border border-[var(--ln)] hover:bg-[var(--hd)] font-semibold cursor-pointer"
              >
                Page
              </button>
              <button
                type="button"
                onClick={() => setIsolatedZoom(1)}
                className="h-7 px-2 rounded-md border border-[var(--ln)] hover:bg-[var(--hd)] font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3 h-3 inline mr-1" />
                100 %
              </button>
              <button
                type="button"
                onClick={() => setIsolatedFull((v) => !v)}
                className="h-7 px-2 rounded-md border border-[var(--ln)] hover:bg-[var(--hd)] font-semibold cursor-pointer"
              >
                {isolatedFull ? 'Fenêtré' : 'Plein écran'}
              </button>
              <button
                type="button"
                onClick={() => setIsolatedOpen(false)}
                className="h-7 px-2.5 rounded-md bg-[var(--p)] text-[var(--on)] font-semibold cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
          <div ref={isolatedWrapRef} className="flex-1 min-h-0 overflow-auto p-6 bg-[var(--hd)]">
            <style>{previewDocCss}</style>
            <div
              className="mx-auto shadow-xl border border-[var(--ln)] origin-top"
              style={{
                width: `${paperPxW}px`,
                minHeight: `${paperPxH}px`,
                padding: `${(mar * 96) / 25.4}px`,
                background: bg,
                color: tx,
                transform: `scale(${isolatedZoom})`,
              }}
            >
              <div className="xprev-content" dangerouslySetInnerHTML={{ __html: previewHtml }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
