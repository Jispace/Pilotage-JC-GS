import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

function sanitizeCssForHtml2Canvas(doc: Document): void {
  const root = doc.documentElement;
  root.removeAttribute('data-theme');
  root.style.setProperty('--bg', '#ffffff');
  root.style.setProperty('--sf', '#ffffff');
  root.style.setProperty('--sf2', '#f8fafc');
  root.style.setProperty('--hd', '#eef2f5');
  root.style.setProperty('--ln', '#d8e0e8');
  root.style.setProperty('--ln-strong', '#b8c4d0');
  root.style.setProperty('--ink', '#0f1722');
  root.style.setProperty('--mut', '#4b5a6b');
  root.style.setProperty('--p', '#0d7a4e');
  root.style.setProperty('--t', '#0f6a5c');
  root.style.setProperty('--pb', '#0d7a4e');
  root.style.setProperty('--tb', '#0f6a5c');
  root.style.setProperty('--on', '#ffffff');
  root.style.setProperty('--g', '#0d7a4e');
  root.style.setProperty('--a', '#b86e00');
  root.style.setProperty('--r', '#c23b22');
  root.style.setProperty('--b', '#1b6fa8');
  root.style.setProperty('--in', '#fef9e7');
  root.style.setProperty('--inb', '#dfc05a');

  // Rewrite modern CSS functions (color-mix / oklch / oklab) in cloned style tags
  // because html2canvas 1.4.x CSS parser throws on them.
  const styleTags = [...doc.querySelectorAll('style')];
  for (const tag of styleTags) {
    if (!tag.textContent) continue;
    tag.textContent = tag.textContent
      .replace(/color-mix\([^)]*\([^)]*\)[^)]*\)/g, '#eef5f1')
      .replace(/color-mix\([^)]*\)/g, '#eef5f1')
      .replace(/oklch\([^)]*\)/g, '#0f1722')
      .replace(/oklab\([^)]*\)/g, '#0f1722');
  }

  // Also strip inline styles that contain color-mix or oklch
  doc.querySelectorAll<HTMLElement>('[style]').forEach((el) => {
    const st = el.getAttribute('style') || '';
    if (/color-mix|oklch|oklab/i.test(st)) {
      el.setAttribute(
        'style',
        st
          .replace(/color-mix\([^)]*\([^)]*\)[^)]*\)/gi, '#eef5f1')
          .replace(/color-mix\([^)]*\)/gi, '#eef5f1')
          .replace(/oklch\([^)]*\)/gi, '#0f1722')
          .replace(/oklab\([^)]*\)/gi, '#0f1722')
      );
    }
  });
}

export async function exportActiveTabToPdf(rootEl: HTMLElement, tabLabel: string): Promise<void> {
  const prevScrollX = window.scrollX;
  const prevScrollY = window.scrollY;

  const canvas = await html2canvas(rootEl, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
    ignoreElements: (el) => el.classList?.contains('no-print'),
    onclone: (clonedDoc, clonedEl) => {
      sanitizeCssForHtml2Canvas(clonedDoc);

      clonedDoc.body.style.background = '#ffffff';
      clonedDoc.body.style.color = '#0f1722';

      // Ensure .no-print nodes are completely hidden
      clonedEl.querySelectorAll<HTMLElement>('.no-print').forEach((n) => {
        n.style.display = 'none';
      });

      // Expand horizontal scroll containers so wide tables aren't clipped
      clonedEl.querySelectorAll<HTMLElement>('.overflow-x-auto').forEach((wrap) => {
        wrap.style.overflow = 'visible';
      });

      // Hide +/- buttons inside steppers for a clean printable look
      clonedEl.querySelectorAll<HTMLElement>('.stp button').forEach((btn) => {
        btn.style.display = 'none';
      });

      // Replace inputs and selects with crisp static value spans
      clonedEl.querySelectorAll<HTMLInputElement>('input').forEach((inp) => {
        const span = clonedDoc.createElement('span');
        span.textContent = inp.value || inp.placeholder || '—';
        span.style.display = 'inline-block';
        span.style.padding = '3px 7px';
        span.style.borderRadius = '6px';
        span.style.background = '#fef9e7';
        span.style.border = '1px solid #dfc05a';
        span.style.color = '#0f1722';
        span.style.fontFamily = '"JetBrains Mono", monospace';
        span.style.fontSize = '12px';
        span.style.fontWeight = '600';
        span.style.whiteSpace = 'nowrap';
        inp.replaceWith(span);
      });

      clonedEl.querySelectorAll<HTMLSelectElement>('select').forEach((sel) => {
        const span = clonedDoc.createElement('span');
        span.textContent = sel.selectedOptions[0]?.text || sel.value || '—';
        span.style.display = 'inline-block';
        span.style.padding = '3px 8px';
        span.style.borderRadius = '6px';
        span.style.background = '#fef9e7';
        span.style.border = '1px solid #dfc05a';
        span.style.color = '#0f1722';
        span.style.fontSize = '12px';
        span.style.fontWeight = '600';
        sel.replaceWith(span);
      });

      // Hide interactive "?" help dot buttons in print output
      clonedEl.querySelectorAll<HTMLElement>('.hq').forEach((btn) => {
        btn.style.display = 'none';
      });

      // Resolve CSS variables on SVG attributes (e.g. Recharts) for html2canvas
      const svgPal: Record<string, string> = {
        '--p': '#0d7a4e',
        '--t': '#0f6a5c',
        '--b': '#1b6fa8',
        '--g': '#0d7a4e',
        '--a': '#b86e00',
        '--r': '#c23b22',
        '--ln': '#d8e0e8',
        '--ln-strong': '#b8c4d0',
        '--mut': '#4b5a6b',
        '--ink': '#0f1722',
        '--sf': '#ffffff',
        '--bg': '#ffffff',
      };
      clonedEl.querySelectorAll('svg [stroke], svg [fill], svg [stop-color]').forEach((node) => {
        ['stroke', 'fill', 'stop-color'].forEach((attr) => {
          const val = node.getAttribute(attr);
          if (!val) return;
          const m = val.match(/^var\((--[\w-]+)\)$/);
          if (m && svgPal[m[1]]) {
            node.setAttribute(attr, svgPal[m[1]]);
          }
        });
      });

      clonedEl.style.padding = '8px 12px';
      clonedEl.style.background = '#ffffff';
      clonedEl.style.color = '#0f1722';
    },
  });

  window.scrollTo(prevScrollX, prevScrollY);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = 10;
  const headerH = 14;
  const footerH = 10;
  const usableW = pageWidth - marginX * 2;
  const usableH = pageHeight - headerH - footerH;

  const imgWidthMm = usableW;
  const pxPerMm = canvas.width / imgWidthMm;
  const sliceHeightPx = Math.floor(usableH * pxPerMm);

  const totalPages = Math.max(1, Math.ceil(canvas.height / sliceHeightPx));
  const dateStr = new Date().toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  for (let page = 0; page < totalPages; page++) {
    if (page > 0) pdf.addPage();

    // Printable header
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(13, 122, 78);
    pdf.text(`JC-GS SARL — ${tabLabel}`, marginX, 8.5);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(90, 102, 115);
    pdf.text(`Édité le ${dateStr}`, pageWidth - marginX, 8.5, { align: 'right' });
    pdf.setDrawColor(216, 224, 232);
    pdf.line(marginX, 10.5, pageWidth - marginX, 10.5);

    // Slice canvas chunk cleanly for current page
    const sy = page * sliceHeightPx;
    const sh = Math.min(sliceHeightPx, canvas.height - sy);
    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = canvas.width;
    sliceCanvas.height = sh;
    const ctx = sliceCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(canvas, 0, sy, canvas.width, sh, 0, 0, canvas.width, sh);
      const sliceImg = sliceCanvas.toDataURL('image/jpeg', 0.94);
      const sliceHeightMm = (sh * imgWidthMm) / canvas.width;
      pdf.addImage(sliceImg, 'JPEG', marginX, headerH, imgWidthMm, Math.min(usableH, sliceHeightMm));
    }

    // Printable footer
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(110, 120, 132);
    pdf.text('Pilotage financier JC-GS SARL', marginX, pageHeight - 5);
    pdf.text(`Page ${page + 1} / ${totalPages}`, pageWidth - marginX, pageHeight - 5, {
      align: 'right',
    });
  }

  const slug = tabLabel
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const isoDate = new Date().toISOString().slice(0, 10);
  pdf.save(`JC-GS_${slug || 'onglet'}_${isoDate}.pdf`);
}
