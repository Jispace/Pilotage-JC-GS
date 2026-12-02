import type {
  CurrencyCode,
  ExportImage,
  ExportOptions,
  ExportSection,
  ExportTable,
  FinanceState,
  FullAnalysis,
  RateMap,
  RenderedExportSection,
} from '../types/finance';
import { buildBankDossierSections } from './bankDossier';

export const xe = (s: string) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] || c));

const xu8 = (s: string | Uint8Array): Uint8Array =>
  typeof s === 'string' ? new TextEncoder().encode(s) : s;

const xT = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

const xcrc = (b: Uint8Array) => {
  let c = -1;
  for (let i = 0; i < b.length; i++) c = xT[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};

const xb64 = (u: string) => Uint8Array.from(atob(u.split(',')[1]), (c) => c.charCodeAt(0));

export const xmix = (a: string, b: string, t: number) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(a.slice(i, i + 2), 16) * t + parseInt(b.slice(i, i + 2), 16) * (1 - t))
        .toString(16)
        .padStart(2, '0')
    )
    .join('');

export const xtint = (h: string, bg = '#ffffff') => xmix(h, bg, 0.12);

function xzip(fs: [string, string | Uint8Array][], mime: string): Blob {
  const ch: Uint8Array[] = [];
  const cd: Uint8Array[] = [];
  let off = 0;

  for (const [n, d] of fs) {
    const nb = xu8(n);
    const b = xu8(d);
    const c = xcrc(b);
    const h = new DataView(new ArrayBuffer(30));
    const e = new DataView(new ArrayBuffer(46));

    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(6, 0x800, true);
    h.setUint32(14, c, true);
    h.setUint32(18, b.length, true);
    h.setUint32(22, b.length, true);
    h.setUint16(26, nb.length, true);
    ch.push(new Uint8Array(h.buffer), nb, b);

    e.setUint32(0, 0x02014b50, true);
    e.setUint16(4, 20, true);
    e.setUint16(6, 20, true);
    e.setUint16(8, 0x800, true);
    e.setUint32(16, c, true);
    e.setUint32(20, b.length, true);
    e.setUint32(24, b.length, true);
    e.setUint16(28, nb.length, true);
    e.setUint32(42, off, true);
    cd.push(new Uint8Array(e.buffer), nb);
    off += 30 + nb.length + b.length;
  }

  const z = new DataView(new ArrayBuffer(22));
  z.setUint32(0, 0x06054b50, true);
  z.setUint16(8, fs.length, true);
  z.setUint16(10, fs.length, true);
  z.setUint32(12, cd.reduce((a, x) => a + x.length, 0), true);
  z.setUint32(16, off, true);

  return new Blob([...(ch as BlobPart[]), ...(cd as BlobPart[]), new Uint8Array(z.buffer)], {
    type: mime,
  });
}

const XR = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

const xcol = (n: number) => {
  let s = '';
  for (n++; n > 0; n = Math.floor((n - 1) / 26)) {
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  }
  return s;
};

const xnum = (t: string) =>
  /^[−-]?\d[\d\s\u00a0\u202f]*(,\d+)?$/.test(t)
    ? +t.replace(/[\s\u00a0\u202f]/g, '').replace('−', '-').replace(',', '.')
    : null;

export function xXlsx(P: RenderedExportSection[], o: Partial<ExportOptions> = {}): Blob {
  if (o.os) {
    P = [
      {
        t: o.title || 'Export',
        tb: P.flatMap((s) => [{ h: [s.t], rows: [] }, ...s.tb]),
        im: [],
        nt: P.flatMap((s) => s.nt),
      },
    ];
  }

  const nm: string[] = [];
  const sh: string[] = [];

  P.forEach((s, i) => {
    let af: string | null = null;
    let n = s.t.replace(/[\\/?*[\]:]/g, ' ').slice(0, 28).trim() || 'Feuille';
    while (nm.includes(n)) n = n.slice(0, 25) + ' ' + (i + 1);
    nm.push(n);

    const R: { v: string; b?: number }[][] = [[{ v: s.t, b: 1 }]];
    s.tb.forEach((T) => {
      R.push([]);
      if (!af && T.rows.length) {
        af = `A${R.length + 1}:${xcol(T.h.length - 1)}${R.length + 1 + T.rows.length}`;
      }
      R.push(T.h.map((v) => ({ v, b: 1 })));
      T.rows.forEach((r) => R.push(r.map((v) => ({ v }))));
    });
    if (s.nt.length) {
      R.push([]);
      s.nt.forEach((t) => R.push([{ v: t }]));
    }

    const w: number[] = [];
    R.forEach((r) =>
      r.forEach((c, j) => (w[j] = Math.min(60, Math.max(w[j] || 8, String(c.v).length + 2))))
    );

    sh.push(
      `${XR}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${w
        .map((x, j) => `<col min="${j + 1}" max="${j + 1}" width="${x}" customWidth="1"/>`)
        .join('')}</cols><sheetData>${R.map(
        (r, ri) =>
          `<row r="${ri + 1}">${r
            .map((c, j) => {
              const a = xcol(j) + (ri + 1);
              const t = String(c.v);
              const pc = !c.b && o.nf && /^[−-]?\d+(,\d+)?\s*%$/.test(t);
              const k = c.b ? null : pc ? (xnum(t.replace(/\s*%$/, '')) ?? 0) / 100 : xnum(t);
              return k !== null
                ? `<c r="${a}"${o.nf ? ` s="${pc ? 4 : Number.isInteger(k) ? 2 : 3}"` : ''}><v>${k}</v></c>`
                : `<c r="${a}"${c.b ? ' s="1"' : ''} t="inlineStr"><is><t xml:space="preserve">${xe(c.v)}</t></is></c>`;
            })
            .join('')}</row>`
      ).join('')}</sheetData>${o.af && af ? `<autoFilter ref="${af}"/>` : ''}</worksheet>`
    );
  });

  return xzip(
    [
      [
        '[Content_Types].xml',
        `${XR}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sh
          .map(
            (_, i) =>
              `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
          )
          .join('')}</Types>`,
      ],
      [
        '_rels/.rels',
        `${XR}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      ],
      [
        'xl/workbook.xml',
        `${XR}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nm
          .map((n, i) => `<sheet name="${xe(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
          .join('')}</sheets></workbook>`,
      ],
      [
        'xl/_rels/workbook.xml.rels',
        `${XR}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${nm
          .map(
            (_, i) =>
              `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
          )
          .join('')}<Relationship Id="rId${nm.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
      ],
      [
        'xl/styles.xml',
        `${XR}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0%"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="3" applyNumberFormat="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
      ],
      ...sh.map((x, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, x]),
    ],
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
}

export function xDocx(P: RenderedExportSection[], o: ExportOptions): Blob {
  const mm = 56.7;
  const pw = o.paper === 'A3' ? 16838 : 11906;
  const ph = o.paper === 'A3' ? 23811 : 16838;
  const [W, H] = o.land ? [ph, pw] : [pw, ph];
  const m = Math.round(o.mar * mm);
  const cw = W - 2 * m;
  const med: [string, Uint8Array][] = [];
  let id = 0;
  let b = '';
  const fontName = o.font || 'Calibri';
  const dateStr = new Date().toLocaleDateString('fr-FR');
  const versionStr = o.docVersion || 'v1.0';
  const companyStr = o.companyName || 'JC-GS SARL';

  const p = (t: string, st = '', rp = '', pPrExtra = '') =>
    `<w:p>${
      st || pPrExtra
        ? `<w:pPr>${st ? `<w:pStyle w:val="${st}"/>` : ''}${pPrExtra}</w:pPr>`
        : ''
    }<w:r>${rp}<w:t xml:space="preserve">${xe(t)}</w:t></w:r></w:p>`;

  const tbl = (T: ExportTable) => {
    const n = T.h.length;
    const g = Math.floor(cw / Math.max(1, n));
    const c = (t: string, h?: number) => {
      const missing = !h && /\[À RENSEIGNER\s*:[^\]]+\]/.test(t);
      return `<w:tc><w:tcPr><w:tcW w:w="${o.fit ? g : 0}" w:type="${o.fit ? 'dxa' : 'auto'}"/>${
        h
          ? `<w:shd w:val="clear" w:color="auto" w:fill="${xtint(o.color || '#0F8A55', o.bg).slice(1)}"/>`
          : missing
          ? `<w:shd w:val="clear" w:color="auto" w:fill="FEF3C7"/>`
          : ''
      }</w:tcPr>${p(t, '', h ? '<w:rPr><w:b/></w:rPr>' : missing ? '<w:rPr><w:b/><w:color w:val="92400E"/></w:rPr>' : '')}</w:tc>`;
    };

    return `<w:tbl><w:tblPr><w:tblW w:w="${o.fit ? cw : 0}" w:type="${o.fit ? 'dxa' : 'auto'}"/><w:tblBorders>${[
      'top',
      'left',
      'bottom',
      'right',
      'insideH',
      'insideV',
    ]
      .map((k) => `<w:${k} w:val="single" w:sz="4" w:color="${xmix(o.tx, o.bg, 0.27).slice(1)}"/>`)
      .join('')}</w:tblBorders>${
      o.fit ? '<w:tblLayout w:type="fixed"/>' : ''
    }</w:tblPr><w:tblGrid>${T.h.map(() => `<w:gridCol w:w="${g}"/>`).join('')}</w:tblGrid><w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${T.h
      .map((x) => c(x, 1))
      .join('')}</w:tr>${T.rows
      .map((r) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map((x) => c(x)).join('')}</w:tr>`)
      .join('')}</w:tbl><w:p/>`;
  };

  const img = (I: ExportImage, mx?: number) => {
    id++;
    med.push(['word/media/img' + id + '.png', xb64(I.u)]);
    const ew = (mx || Math.min(cw * 635, 6.5e6)) | 0;
    const eh = ((ew * I.h) / I.w) | 0;
    return `<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${ew}" cy="${eh}"/><wp:docPr id="${id}" name="img${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="img${id}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rI${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${ew}" cy="${eh}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  };

  if (o.logo) b += img(o.logo, 1.1e6);
  const hasCover = P.some((s) => s.isCover);
  if (!hasCover) {
    b += p(o.title, 'Title');
    if (o.date) b += p(`Édité le ${dateStr}`);
  }
  if (o.draftWatermark) {
    b += p(
      'BROUILLON — hypothèses non validées',
      '',
      '<w:rPr><w:b/><w:color w:val="C23B22"/><w:sz w:val="22"/></w:rPr>'
    );
  }
  if (o.confidential) {
    b += p(
      'DOCUMENT CONFIDENTIEL',
      '',
      '<w:rPr><w:b/><w:color w:val="526173"/><w:sz w:val="18"/></w:rPr>'
    );
  }

  P.forEach((s, idx) => {
    const pb = idx > 0 && s.pageBreakBefore && o.chapterBreak !== false ? '<w:pageBreakBefore/>' : '';
    if (s.isCover && s.coverMeta) {
      b += p(s.coverMeta.companyName, 'Title', '', pb);
      b += p(s.coverMeta.title, 'Heading1');
      b += p(`Objet : ${s.coverMeta.objectText}`, '', '<w:rPr><w:b/></w:rPr>');
      b += p(`Montant demandé : ${s.coverMeta.requestedAmountText}`, '', '<w:rPr><w:b/></w:rPr>');
      b += p(`Date : ${s.coverMeta.date} · Version : ${s.coverMeta.version}`);
      s.tb.forEach((T) => (b += tbl(T)));
    } else {
      b += p(s.t, 'Heading1', '', `${pb}<w:keepNext/>`);
      (s.paragraphs || []).forEach((para) => {
        b += p(para, '', '', '<w:spacing w:after="100"/>');
      });
      s.tb.forEach((T) => (b += tbl(T)));
    }
    s.im.forEach((I) => (b += img(I)));
    s.nt.forEach((t) => (b += p(t, '', '<w:rPr><w:i/><w:sz w:val="18"/></w:rPr>')));
    if (s.isSignature && o.signatureBlock !== false && s.signatureMeta) {
      b += tbl({
        h: [
          `Signature & cachet — ${s.signatureMeta.companyName}`,
          'Réservé à l’établissement bancaire',
        ],
        rows: [
          [
            `Fait à ${s.signatureMeta.city}, le ${s.signatureMeta.date}\nLe Gérant : ${s.signatureMeta.managerName}\n\nSignature et cachet :`,
            'Date de réception :\nAnalyste crédit :\nAvis / Observations :',
          ],
        ],
      });
    }
  });

  const hf = o.hf;
  const pn = o.pn;
  const NS =
    'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
  const sp = `<w:sectPr>${hf ? '<w:headerReference w:type="default" r:id="rH"/>' : ''}${
    hf || pn ? '<w:footerReference w:type="default" r:id="rF"/>' : ''
  }<w:pgSz w:w="${W}" w:h="${H}"${o.land ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${m}" w:right="${m}" w:bottom="${m}" w:left="${m}" w:header="${(m / 2) | 0}" w:footer="${(m / 2) | 0}" w:gutter="0"/></w:sectPr>`;
  const RT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  const BO = (o.bg || '#ffffff').toLowerCase() !== '#ffffff';
  const st = (i: string, n: string, sz: number, bd: number) =>
    `<w:style w:type="paragraph" w:styleId="${i}"><w:name w:val="${n}"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="200" w:after="80"/><w:keepNext/></w:pPr><w:rPr>${
      bd ? '<w:b/>' : ''
    }<w:color w:val="${(o.color || '#0F8A55').slice(1)}"/><w:sz w:val="${sz}"/></w:rPr></w:style>`;

  const hdrBadges = [
    o.draftWatermark ? '[BROUILLON — hypothèses non validées]' : '',
    o.confidential ? '[CONFIDENTIEL]' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const hdrText = hf
    ? `${companyStr} — ${o.title}${hdrBadges ? '  ' + hdrBadges : ''}`
    : hdrBadges;

  return xzip(
    [
      [
        '[Content_Types].xml',
        `${XR}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>${
          BO
            ? '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>'
            : ''
        }</Types>`,
      ],
      [
        '_rels/.rels',
        `${XR}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RT}officeDocument" Target="word/document.xml"/></Relationships>`,
      ],
      [
        'word/document.xml',
        `${XR}<w:document ${NS}>${BO ? `<w:background w:color="${o.bg.slice(1)}"/>` : ''}<w:body>${b}${sp}</w:body></w:document>`,
      ],
      [
        'word/_rels/document.xml.rels',
        `${XR}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rS" Type="${RT}styles" Target="styles.xml"/><Relationship Id="rH" Type="${RT}header" Target="header1.xml"/><Relationship Id="rF" Type="${RT}footer" Target="footer1.xml"/>${
          BO ? `<Relationship Id="rSet" Type="${RT}settings" Target="settings.xml"/>` : ''
        }${med
          .map((_, i) => `<Relationship Id="rI${i + 1}" Type="${RT}image" Target="media/img${i + 1}.png"/>`)
          .join('')}</Relationships>`,
      ],
      ...(BO
        ? ([
            [
              'word/settings.xml',
              `${XR}<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:displayBackgroundShape/></w:settings>`,
            ],
          ] as [string, string][])
        : []),
      [
        'word/styles.xml',
        `${XR}<w:styles xmlns="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${xe(
          fontName
        )}" w:hAnsi="${xe(fontName)}" w:cs="${xe(fontName)}"/><w:color w:val="${(
          o.tx || '#12261C'
        ).slice(1)}"/><w:sz w:val="20"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${st(
          'Title',
          'Title',
          36,
          1
        )}${st('Heading1', 'heading 1', 26, 1)}</w:styles>`,
      ],
      [
        'word/header1.xml',
        `${XR}<w:hdr ${NS}>${p(hdrText, '', '<w:rPr><w:sz w:val="16"/><w:color w:val="526173"/></w:rPr>')}</w:hdr>`,
      ],
      [
        'word/footer1.xml',
        `${XR}<w:ftr ${NS}><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="526173"/></w:rPr><w:t xml:space="preserve">${xe(
          `${dateStr} · ${versionStr}`
        )}${pn ? '   |   ' : ''}</w:t></w:r>${
          pn
            ? '<w:r><w:rPr><w:sz w:val="16"/><w:color w:val="526173"/></w:rPr><w:t xml:space="preserve">Page </w:t></w:r><w:fldSimple w:instr="PAGE"><w:r><w:t>1</w:t></w:r></w:fldSimple><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="526173"/></w:rPr><w:t xml:space="preserve"> sur </w:t></w:r><w:fldSimple w:instr="NUMPAGES"><w:r><w:t>1</w:t></w:r></w:fldSimple>'
            : ''
        }</w:p></w:ftr>`,
      ],
      ...med,
    ],
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
}

const XMAP: Record<string, number> = {
  '’': 0x92,
  '‘': 0x91,
  '“': 0x93,
  '”': 0x94,
  '—': 0x97,
  '–': 0x96,
  '€': 0x80,
  '…': 0x85,
  '•': 0x95,
};

const xl = (s: string) =>
  [
    ...String(s)
      .replace(/[\u202f\u00a0\u2009]/g, ' ')
      .replace(/\u2212/g, '-')
      .replace(/✅/g, 'OK')
      .replace(/⚠️?/g, '!')
      .replace(/🔴/g, '!!')
      .replace(/[\u200b\uFE0F]/g, ''),
  ]
    .map((c) => ((c.codePointAt(0) ?? 0) < 256 ? c : String.fromCharCode(XMAP[c] || 63)))
    .join('');

const xp = (s: string) => xl(s).replace(/[\\()]/g, '\\$&');

export function createMeasureWidth(fontFamily = 'Arial') {
  const c = document.createElement('canvas').getContext('2d')!;
  return (t: string, z: number, b: boolean) => {
    c.font = (b ? 'bold ' : '') + z + 'px ' + fontFamily;
    return c.measureText(t).width;
  };
}

export function xPdf(
  P: RenderedExportSection[],
  o: ExportOptions,
  MW: (t: string, z: number, b: boolean) => number
): Blob {
  const mm = 2.8346;
  const [pw, ph] = o.paper === 'A3' ? [841.89, 1190.55] : [595.28, 841.89];
  const k = (o.scale || 100) / 100;
  const FM =
    (
      {
        Calibri: ['Helvetica', 'Helvetica-Bold'],
        Helvetica: ['Helvetica', 'Helvetica-Bold'],
        Arial: ['Helvetica', 'Helvetica-Bold'],
        Georgia: ['Times-Roman', 'Times-Bold'],
        'Times New Roman': ['Times-Roman', 'Times-Bold'],
        'Courier New': ['Courier', 'Courier-Bold'],
      } as Record<string, [string, string]>
    )[o.font] || ['Helvetica', 'Helvetica-Bold'];

  const cl = [1, 3, 5].map((i) => parseInt((o.color || '#0F8A55').slice(i, i + 2), 16) / 255);
  const rg = cl.map((v) => v.toFixed(3)).join(' ') + ' rg';
  const rgStroke = cl.map((v) => v.toFixed(3)).join(' ') + ' RG';
  const hx = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const bgc = hx(o.bg || '#ffffff');
  const txc = hx(o.tx || '#12261C');
  const mx2 = (t: number) => txc.map((v, i) => (v * t + bgc[i] * (1 - t)).toFixed(3)).join(' ');
  const TX = mx2(1) + ' rg';
  const MU = mx2(0.65) + ' rg';
  const BD = mx2(0.27) + ' RG';
  const BGON = (o.bg || '#ffffff').toLowerCase() !== '#ffffff';

  const W = (o.land ? ph : pw) / k;
  const H = (o.land ? pw : ph) / k;
  const m = (o.mar * mm) / k;
  const top = m + (o.hf ? 22 : 6);
  const bot = H - m - (o.hf || o.pn ? 20 : 6);
  const cw = W - 2 * m;

  const wr = (s: string, w: number, z: number, b: boolean) => {
    const out: string[] = [];
    for (const pa of String(s).split('\n')) {
      let l = '';
      for (const wd of pa.split(' ')) {
        const t = l ? l + ' ' + wd : wd;
        if (MW(xl(t), z, b) <= w || !l) l = t;
        else {
          out.push(l);
          l = wd;
        }
      }
      out.push(l);
    }
    return out.flatMap((l) => {
      if (MW(xl(l), z, b) <= w) return [l];
      const r: string[] = [];
      let c = '';
      for (const ch of l) {
        if (MW(xl(c + ch), z, b) > w && c) {
          r.push(c);
          c = '';
        }
        c += ch;
      }
      return r.concat(c);
    });
  };

  const runLayoutPass = (tocPageMap?: Record<string, number>) => {
    const pg: string[][] = [];
    const pgChapter: string[] = [];
    const sectionStartPage: Record<string, number> = {};
    const IM: ExportImage[] = [];
    let ops: string[] = [];
    let y = top;
    let activeChapter = o.title;

    const np = (ch?: string) => {
      ops = [];
      pg.push(ops);
      if (ch !== undefined) activeChapter = ch;
      pgChapter.push(activeChapter);
      y = top;
    };
    const T = (x: number, yy: number, s: string, z: number, b: boolean, g?: string) =>
      ops.push(
        `BT ${g || TX} /F${b ? 2 : 1} ${z} Tf ${x.toFixed(1)} ${(H - yy).toFixed(1)} Td (${xp(s)}) Tj ET`
      );

    np(P[0]?.chapter || o.title);
    const hasCover = P.some((s) => s.isCover);
    if (!hasCover) {
      T(m, y + 16, o.title, 16, true, rg);
      y += 26;
      if (o.date) {
        T(m, y + 9, 'Édité le ' + new Date().toLocaleDateString('fr-FR'), 9, false, MU);
        y += 16;
      }
    }

    const drawRow = (cells: string[], ws: number[], hd: boolean) => {
      const L = cells.map((c, j) => wr(c, ws[j] - 6, 8.5, hd));
      const h = Math.max(...L.map((l) => l.length)) * 10.5 + 6;
      if (y + h > bot) np();
      let x = m;
      L.forEach((l, j) => {
        const cellTxt = cells[j] || '';
        const isMiss = !hd && /\[À RENSEIGNER\s*:[^\]]+\]/.test(cellTxt);
        if (hd) {
          ops.push(
            `${cl.map((v, i) => (bgc[i] * 0.88 + v * 0.12).toFixed(3)).join(' ')} rg ${x} ${H - y - h} ${ws[j]} ${h} re f`
          );
        } else if (isMiss) {
          ops.push(`0.996 0.953 0.780 rg ${x} ${H - y - h} ${ws[j]} ${h} re f`);
        }
        ops.push(`${BD} ${x} ${(H - y - h).toFixed(1)} ${ws[j].toFixed(1)} ${h} re S`);
        l.forEach((t, idx) =>
          T(x + 3, y + 10.5 + idx * 10.5 - 1, t, 8.5, hd || isMiss, isMiss ? '0.573 0.251 0.055 rg' : undefined)
        );
        x += ws[j];
      });
      y += h;
    };

    const drawTable = (Tb: ExportTable) => {
      const nat = Tb.h.map(
        (h, j) =>
          Math.max(
            MW(xl(h), 8.5, true),
            ...Tb.rows.map((r) => Math.min(MW(xl(r[j] || ''), 8.5, false), 220))
          ) + 8
      );
      const sm = nat.reduce((a, b) => a + b, 0) || 1;
      const ws = nat.map((w) => (w * cw) / sm);
      drawRow(Tb.h, ws, true);
      Tb.rows.forEach((r) => {
        const h = Math.max(...r.map((c, j) => wr(c, ws[j] - 6, 8.5, false).length)) * 10.5 + 6;
        if (y + h > bot) {
          np();
          drawRow(Tb.h, ws, true);
        }
        drawRow(r, ws, false);
      });
      y += 9;
    };

    P.forEach((s, idx) => {
      const chName = s.chapter || s.t;
      if (idx > 0 && s.pageBreakBefore && o.chapterBreak !== false) {
        np(chName);
      } else {
        if (y + 44 > bot) np(chName);
        else {
          activeChapter = chName;
          pgChapter[pg.length - 1] = chName;
        }
      }

      sectionStartPage[s.t] = pg.length;
      sectionStartPage[chName] = pg.length;

      if (s.isCover && s.coverMeta) {
        const cm = s.coverMeta;
        y += 24;
        ops.push(`${rgStroke} 2 w ${m} ${(H - y).toFixed(1)} m ${(W - m).toFixed(1)} ${(H - y).toFixed(1)} l S`);
        y += 26;
        T(m, y + 14, `${cm.companyName} (${cm.legalForm})`, 14, true, rg);
        y += 28;
        wr(cm.title, cw, 20, true).forEach((line) => {
          T(m, y + 20, line, 20, true);
          y += 26;
        });
        y += 14;
        ops.push(
          `${cl.map((v, i) => (bgc[i] * 0.90 + v * 0.10).toFixed(3)).join(' ')} rg ${m} ${H - y - 54} ${cw} 54 re f`
        );
        ops.push(`${rgStroke} 1 w ${m} ${(H - y - 54).toFixed(1)} ${cw.toFixed(1)} 54 re S`);
        T(m + 12, y + 18, 'MONTANT DU CONCOURS DEMANDÉ', 9, true, rg);
        T(m + 12, y + 39, cm.requestedAmountText, 15, true);
        y += 72;
        s.tb.forEach((Tb) => drawTable(Tb));
      } else {
        T(m, y + 13, s.t, 12.5, true, rg);
        y += 20;

        (s.paragraphs || []).forEach((para) => {
          wr(para, cw, 9.5, false).forEach((line) => {
            if (y + 13 > bot) np(chName);
            T(m, y + 9.5, line, 9.5, false);
            y += 13;
          });
          y += 4;
        });

        if (s.isToc && s.tocEntries) {
          const tocTable: ExportTable = {
            h: ['N°', 'Chapitre', 'Page'],
            rows: s.tocEntries.map((e) => {
              const matched = tocPageMap
                ? Object.entries(tocPageMap).find(
                    ([k]) =>
                      k.startsWith(e.num) ||
                      k.toLowerCase().includes(e.title.slice(0, 18).toLowerCase())
                  )?.[1]
                : undefined;
              return [e.num, e.title, `p. ${matched ?? e.estPage ?? '—'}`];
            }),
          };
          drawTable(tocTable);
        } else {
          s.tb.forEach((Tb) => drawTable(Tb));
        }
      }

      s.im.forEach((I) => {
        const w = Math.min(cw, I.w * 1.6);
        const h = (w * I.h) / I.w;
        if (y + h > bot) np(chName);
        IM.push(I);
        ops.push(`q ${w.toFixed(1)} 0 0 ${h.toFixed(1)} ${m} ${(H - y - h).toFixed(1)} cm /I${IM.length} Do Q`);
        y += h + 10;
      });

      s.nt.forEach((t) =>
        wr(t, cw, 8.5, false).forEach((l) => {
          if (y + 11 > bot) np(chName);
          T(m, y + 8.5, l, 8.5, false, MU);
          y += 11;
        })
      );

      if (s.isSignature && o.signatureBlock !== false && s.signatureMeta) {
        const sigH = 92;
        if (y + sigH + 12 > bot) np(chName);
        y += 10;
        const boxW = (cw - 14) / 2;
        ops.push(`${BD} 0.8 w ${m} ${(H - y - sigH).toFixed(1)} ${boxW.toFixed(1)} ${sigH} re S`);
        ops.push(
          `${BD} 0.8 w ${(m + boxW + 14).toFixed(1)} ${(H - y - sigH).toFixed(1)} ${boxW.toFixed(1)} ${sigH} re S`
        );
        T(m + 8, y + 14, `Signature & cachet — ${s.signatureMeta.companyName}`, 9, true, rg);
        T(m + 8, y + 30, `Fait à ${s.signatureMeta.city}, le ${s.signatureMeta.date}`, 8.5, false);
        T(m + 8, y + 44, `Le Gérant : ${s.signatureMeta.managerName}`, 8.5, false);
        T(m + 8, y + 78, 'Signature et cachet de l’entreprise :', 8, false, MU);

        const rx = m + boxW + 22;
        T(rx, y + 14, 'Cadre réservé à l’établissement financier', 9, true, rg);
        T(rx, y + 32, 'Date de dépôt / réception :', 8.5, false, MU);
        T(rx, y + 52, 'Chargé d’affaires / Analyste :', 8.5, false, MU);
        T(rx, y + 78, 'Avis & visa :', 8, false, MU);
        y += sigH + 8;
      }

      y += 8;
    });

    return { pg, pgChapter, sectionStartPage, IM };
  };

  const pass1 = runLayoutPass();
  const needsSecondPass = P.some((s) => s.isToc);
  const { pg, pgChapter, IM } = needsSecondPass
    ? runLayoutPass(pass1.sectionStartPage)
    : pass1;

  if (o.logo) {
    const L = o.logo;
    const lh = Math.min(34, L.h);
    const lw = (lh * L.w) / L.h;
    IM.push(L);
    pg.forEach((p2) =>
      p2.push(
        `q ${lw.toFixed(1)} 0 0 ${lh.toFixed(1)} ${(W - m - lw).toFixed(1)} ${(H - m - lh).toFixed(1)} cm /I${IM.length} Do Q`
      )
    );
  }

  const N = pg.length;
  const dateStr = new Date().toLocaleDateString('fr-FR');
  const versionStr = o.docVersion || 'v1.0';
  const companyStr = o.companyName || o.title;

  pg.forEach((ops2, i) => {
    const pre: string[] = [];
    // Background watermarks placed BEFORE page content so text stays sharp above
    if (o.draftWatermark) {
      const wm = 'BROUILLON - hypotheses non validees';
      pre.push(
        `BT 0.91 0.80 0.78 rg /F2 25 Tf 0.766 0.643 -0.643 0.766 ${(W * 0.16).toFixed(1)} ${(H * 0.28).toFixed(1)} Td (${xp(wm)}) Tj ET`
      );
    }
    if (o.confidential) {
      if (!o.draftWatermark) {
        pre.push(
          `BT 0.88 0.89 0.91 rg /F2 36 Tf 0.766 0.643 -0.643 0.766 ${(W * 0.26).toFixed(1)} ${(H * 0.34).toFixed(1)} Td (CONFIDENTIEL) Tj ET`
        );
      } else {
        pre.push(
          `BT 0.76 0.23 0.13 rg /F2 8 Tf ${(W - m - 74).toFixed(1)} ${(H - m + 4).toFixed(1)} Td (CONFIDENTIEL) Tj ET`
        );
      }
    }

    const post: string[] = [];
    const curOps = post;
    const addTxt = (x: number, yy: number, s: string, z: number, b: boolean, g: string) =>
      curOps.push(
        `BT ${g} /F${b ? 2 : 1} ${z} Tf ${x.toFixed(1)} ${(H - yy).toFixed(1)} Td (${xp(s)}) Tj ET`
      );

    if (o.hf) {
      const hdrLeft = `${companyStr} — ${pgChapter[i] || o.title}`;
      addTxt(m, m + 4, hdrLeft, 8, false, MU);
      if (o.date) {
        const ds = o.confidential && !o.draftWatermark ? `${dateStr} · CONFIDENTIEL` : dateStr;
        addTxt(W - m - MW(ds, 8, false), m + 4, ds, 8, false, MU);
      }
      curOps.push(`${BD} 0.4 w ${m} ${(H - m - 9).toFixed(1)} m ${(W - m).toFixed(1)} ${(H - m - 9).toFixed(1)} l S`);
    }
    if (o.hf || o.pn) {
      const fLeft = `${dateStr} · ${versionStr}${o.draftWatermark ? ' · BROUILLON' : ''}`;
      const pn2 = o.pn ? `Page ${i + 1} sur ${N}` : '';
      curOps.push(`${BD} 0.4 w ${m} ${(m + 8).toFixed(1)} m ${(W - m).toFixed(1)} ${(m + 8).toFixed(1)} l S`);
      addTxt(m, H - m + 4, fLeft, 8, false, MU);
      if (pn2) addTxt(W - m - MW(pn2, 8, false), H - m + 4, pn2, 8, false, MU);
    }

    pg[i] = [...pre, ...ops2, ...post];
  });

  const ch: Uint8Array[] = [];
  const off: number[] = [];
  let len = 0;

  const add = (x: string | Uint8Array) => {
    const q = typeof x === 'string' ? Uint8Array.from(x, (c) => c.charCodeAt(0)) : x;
    ch.push(q);
    len += q.length;
  };
  const ob = (n: number, bd: (string | Uint8Array)[]) => {
    off[n] = len;
    add(n + ' 0 obj\n');
    bd.forEach(add);
    add('\nendobj\n');
  };

  const bs = 4 + IM.length;
  add('%PDF-1.4\n');
  ob(1, ['<</Type/Catalog/Pages 2 0 R>>']);
  ob(2, [`<</Type/Pages/Kids[${pg.map((_, i) => bs + 1 + i * 2 + ' 0 R').join(' ')}]/Count ${N}>>`]);
  ob(3, [`<</Type/Font/Subtype/Type1/BaseFont/${FM[0]}/Encoding/WinAnsiEncoding>>`]);
  ob(4, [`<</Type/Font/Subtype/Type1/BaseFont/${FM[1]}/Encoding/WinAnsiEncoding>>`]);

  IM.forEach((I, i) => {
    const d = xb64(I.j);
    ob(5 + i, [
      `<</Type/XObject/Subtype/Image/Width ${I.pw}/Height ${I.ph}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${d.length}>>\nstream\n`,
      d,
      '\nendstream',
    ]);
  });

  pg.forEach((ops2, i) => {
    const c = Uint8Array.from(
      `q ${k} 0 0 ${k} 0 0 cm\n` +
        (BGON ? `${bgc.map((v) => v.toFixed(3)).join(' ')} rg 0 0 ${W.toFixed(2)} ${H.toFixed(2)} re f\n` : '') +
        ops2.join('\n') +
        '\nQ',
      (x) => x.charCodeAt(0)
    );
    const n = bs + 1 + i * 2;
    ob(n, [
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${(W * k).toFixed(2)} ${(H * k).toFixed(2)}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>/XObject<<${IM.map(
        (_, idx) => `/I${idx + 1} ${5 + idx} 0 R`
      ).join('')}>>>>/Contents ${n + 1} 0 R>>`,
    ]);
    ob(n + 1, [`<</Length ${c.length}>>\nstream\n`, c, '\nendstream']);
  });

  const tot = bs + 1 + N * 2;
  const xo = len;
  add(
    `xref\n0 ${tot}\n0000000000 65535 f \n` +
      off
        .slice(1, tot)
        .map((v) => String(v).padStart(10, '0') + ' 00000 n \n')
        .join('') +
      `trailer\n<</Size ${tot}/Root 1 0 R>>\nstartxref\n${xo}\n%%EOF`
  );

  return new Blob(ch as BlobPart[], { type: 'application/pdf' });
}

const XPAL: Record<string, string> = {
  '--g': '#0F8A55',
  '--a': '#B86E00',
  '--r': '#C23B22',
  '--b': '#1B6FA8',
  '--mut': '#56695E',
  '--ln': '#D6E0DA',
  '--ink': '#12261C',
};

export function xsv(v: SVGSVGElement, bg: string, tx: string): string {
  const c = v.cloneNode(true) as SVGSVGElement;
  const b = v.viewBox.baseVal;
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  if (b && b.width) {
    c.setAttribute('width', String(b.width));
    c.setAttribute('height', String(b.height));
  }
  return c.outerHTML.replace(/var\((--[\w-]+)\)/g, (_, k) =>
    k === '--ink'
      ? tx
      : k === '--mut'
      ? xmix(tx, bg, 0.75)
      : k === '--ln'
      ? xmix(tx, bg, 0.2)
      : k === '--sf' || k === '--bg'
      ? bg
      : XPAL[k] || '#555'
  );
}

const xeHi = (s: string) =>
  xe(s).replace(
    /\[À RENSEIGNER\s*:[^\]]+\]/g,
    (m) =>
      `<mark class="dossier-missing" style="background:#fef3c7;border:1px solid #d97706;padding:0 4px;border-radius:3px;color:#92400e;font-weight:700">${m}</mark>`
  );

export function xHtml(P: ExportSection[], o: ExportOptions): string {
  const dateStr = new Date().toLocaleDateString('fr-FR');
  const hasCover = P.some((s) => s.isCover);

  const banner = [
    o.draftWatermark
      ? `<div style="border:1.5px solid #c23b22;background:#fef2f2;color:#991b1b;padding:6px 10px;border-radius:6px;font-weight:700;font-size:11px;margin-bottom:10px;text-align:center;letter-spacing:0.04em">BROUILLON — hypothèses non validées</div>`
      : '',
    o.confidential
      ? `<div style="text-align:right;font-size:10px;font-weight:700;letter-spacing:0.12em;color:#526173;margin-bottom:6px">CONFIDENTIEL · ${xe(
          o.docVersion || 'v1.0'
        )}</div>`
      : '',
  ].join('');

  const topHeader = hasCover
    ? ''
    : `${o.logo ? `<img src="${o.logo.u}" alt="Logo" style="float:right;max-height:44px;max-width:140px">` : ''}<h1>${xe(
        o.title
      )}</h1>${o.date ? `<p class="n">Édité le ${dateStr}</p>` : ''}`;

  const sectionsHtml = P.map((s, idx) => {
    const breakStyle =
      idx > 0 && s.pageBreakBefore && o.chapterBreak !== false
        ? 'page-break-before:always;break-before:page;'
        : '';

    if (s.isCover && s.coverMeta) {
      const cm = s.coverMeta;
      return (
        `<section style="padding:18pt 16pt;border:2px solid ${xe(o.color || '#0F8A55')};border-radius:8px;margin-bottom:14pt">` +
        `${o.logo ? `<img src="${o.logo.u}" alt="Logo" style="float:right;max-height:52px;max-width:160px">` : ''}` +
        `<div style="font-size:11pt;font-weight:700;color:${xe(o.color || '#0F8A55')};letter-spacing:0.04em">${xeHi(cm.companyName)} · ${xeHi(cm.legalForm)}</div>` +
        `<h1 style="margin:8pt 0 10pt;font-size:19pt;line-height:1.2">${xeHi(cm.title)}</h1>` +
        `<div style="background:${xtint(o.color || '#0F8A55', o.bg)};border-left:4px solid ${xe(o.color || '#0F8A55')};padding:10pt 12pt;margin:10pt 0;border-radius:4px">` +
        `<div style="font-size:8.5pt;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${xe(o.color || '#0F8A55')}">Montant demandé</div>` +
        `<div style="font-size:15pt;font-weight:700;margin-top:2pt">${xeHi(cm.requestedAmountText)}</div>` +
        `<div style="font-size:9pt;margin-top:4pt"><b>Objet :</b> ${xeHi(cm.objectText)}</div>` +
        `</div>` +
        s.tb
          .map(
            (Tb) =>
              `<table style="break-inside:avoid"><thead><tr>${Tb.h.map((h) => `<th>${xeHi(h)}</th>`).join('')}</tr></thead><tbody>${Tb.rows
                .map((r) => `<tr>${r.map((c) => `<td>${xeHi(c)}</td>`).join('')}</tr>`)
                .join('')}</tbody></table>`
          )
          .join('') +
        s.nt.map((t) => `<p class="n">${xeHi(t)}</p>`).join('') +
        `</section>`
      );
    }

    const paras = (s.paragraphs || [])
      .map((p) => `<p style="margin:4pt 0 7pt;break-inside:avoid">${xeHi(p)}</p>`)
      .join('');

    const tables = s.tb
      .map(
        (Tb) =>
          `<table style="break-inside:avoid"><thead><tr>${Tb.h
            .map((h) => `<th>${xeHi(h)}</th>`)
            .join('')}</tr></thead><tbody>${Tb.rows
            .map((r) => `<tr style="break-inside:avoid">${r.map((c) => `<td>${xeHi(c)}</td>`).join('')}</tr>`)
            .join('')}</tbody></table>`
      )
      .join('');

    const sigHtml =
      s.isSignature && o.signatureBlock !== false && s.signatureMeta
        ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12pt;margin-top:14pt;break-inside:avoid">` +
          `<div style="border:1px solid #94a3b8;border-radius:6px;padding:10pt;min-height:80pt">` +
          `<div style="font-weight:700;font-size:9pt;color:${xe(o.color || '#0F8A55')}">Signature &amp; cachet — ${xeHi(s.signatureMeta.companyName)}</div>` +
          `<div style="font-size:8.5pt;margin-top:4pt">Fait à ${xeHi(s.signatureMeta.city)}, le ${xeHi(s.signatureMeta.date)}</div>` +
          `<div style="font-size:8.5pt;margin-top:3pt">Le Gérant : ${xeHi(s.signatureMeta.managerName)}</div>` +
          `<div style="font-size:8pt;color:#64748b;margin-top:26pt">Signature et cachet de l’entreprise</div>` +
          `</div>` +
          `<div style="border:1px solid #94a3b8;border-radius:6px;padding:10pt;min-height:80pt">` +
          `<div style="font-weight:700;font-size:9pt;color:${xe(o.color || '#0F8A55')}">Cadre réservé à l’établissement financier</div>` +
          `<div style="font-size:8pt;color:#64748b;margin-top:8pt">Date de réception : ______________________</div>` +
          `<div style="font-size:8pt;color:#64748b;margin-top:12pt">Analyste / Chargé d’affaires : ________________</div>` +
          `<div style="font-size:8pt;color:#64748b;margin-top:12pt">Avis du comité de crédit :</div>` +
          `</div></div>`
        : '';

    return (
      `<section style="${breakStyle}">` +
      `<h2 style="break-after:avoid">${xeHi(s.t)}</h2>` +
      paras +
      tables +
      s.im.map((v) => `<div class="g" style="break-inside:avoid">${xsv(v, o.bg, o.tx)}</div>`).join('') +
      s.nt.map((t) => `<p class="n">${xeHi(t)}</p>`).join('') +
      sigHtml +
      `</section>`
    );
  }).join('');

  return banner + topHeader + sectionsHtml;
}

export function xRas(v: SVGSVGElement, bg: string, tx: string): Promise<ExportImage> {
  return new Promise((ok, ko) => {
    const b = v.viewBox.baseVal;
    const w = b.width || 360;
    const h = b.height || 170;
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      c.width = w * 2;
      c.height = h * 2;
      const g = c.getContext('2d')!;
      g.fillStyle = bg;
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(im, 0, 0, c.width, c.height);
      ok({
        u: c.toDataURL('image/png'),
        j: c.toDataURL('image/jpeg', 0.92),
        w,
        h,
        pw: c.width,
        ph: c.height,
      });
    };
    im.onerror = () => ko(new Error('graphique non convertible'));
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xsv(v, bg, tx));
  });
}

const xtx = (e: Element | null) => {
  if (!e) return '';
  const c = e.cloneNode(true) as Element;
  c.querySelectorAll('button,svg,sup,.hq').forEach((x) => x.remove());
  return c.textContent?.replace(/\s+/g, ' ').trim() || '';
};

export function xTbl(t: HTMLTableElement): ExportTable | null {
  const cell = (c: HTMLTableCellElement) => {
    const f = c.querySelector('input,select') as HTMLInputElement | HTMLSelectElement | null;
    if (f) {
      if (f.tagName === 'SELECT') {
        const sel = f as HTMLSelectElement;
        return sel.selectedOptions[0]?.text || '';
      }
      return f.value;
    }
    return xtx(c);
  };
  const R = [...t.rows].map((r) => [...r.cells].map(cell));
  if (!R.length) return null;
  const n = Math.max(...R.map((r) => r.length));
  return t.rows[0].cells[0]?.tagName === 'TH'
    ? { h: R[0], rows: R.slice(1) }
    : { h: ['Élément', 'Valeur', 'Note'].slice(0, n), rows: R };
}

export function xScan(root: HTMLElement): ExportSection[] {
  return [...root.querySelectorAll('section')].map((e, i) => ({
    t: xtx(e.querySelector('h3,h2')) || 'Section ' + (i + 1),
    tb: [...e.querySelectorAll('table')].map(xTbl).filter((x): x is ExportTable => Boolean(x)),
    im: [...e.querySelectorAll('svg')].filter(
      (v) => !v.classList.contains('ic') && !v.closest('button')
    ),
    nt: [...e.querySelectorAll('.note,.intro')]
      .map((n) => n.textContent?.replace(/\s+/g, ' ').trim() || '')
      .filter(Boolean),
  }));
}

export function xDos(
  state: FinanceState,
  X: FullAnalysis,
  cur: CurrencyCode = 'AR',
  rate: RateMap = { EUR: 4890, USD: 4260 }
): ExportSection[] {
  return buildBankDossierSections(state, X, cur, rate);
}

export function xLogo(f: File): Promise<ExportImage> {
  return new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, 300 / im.width);
        const c = document.createElement('canvas');
        c.width = im.width * k;
        c.height = im.height * k;
        const g = c.getContext('2d')!;
        g.fillStyle = '#fff';
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(im, 0, 0, c.width, c.height);
        ok({
          u: c.toDataURL('image/png'),
          j: c.toDataURL('image/jpeg', 0.92),
          w: c.width,
          h: c.height,
          pw: c.width,
          ph: c.height,
        });
      };
      im.onerror = () => ko(new Error('image illisible'));
      im.src = r.result as string;
    };
    r.readAsDataURL(f);
  });
}

export function xCsv(t: string): string[][] {
  const d = [';', '\t', ',']
    .map((c) => [c, t.split('\n')[0].split(c).length] as [string, number])
    .sort((a, b) => b[1] - a[1])[0][0];
  const R: string[][] = [];
  let r: string[] = [];
  let c = '';
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const h = t[i];
    if (q) {
      if (h === '"') {
        if (t[i + 1] === '"') {
          c += '"';
          i++;
        } else q = false;
      } else c += h;
    } else if (h === '"') q = true;
    else if (h === d) {
      r.push(c);
      c = '';
    } else if (h === '\n' || h === '\r') {
      if (h === '\r' && t[i + 1] === '\n') i++;
      r.push(c);
      c = '';
      R.push(r);
      r = [];
    } else c += h;
  }
  if (c || r.length) {
    r.push(c);
    R.push(r);
  }
  return R.filter((x) => x.some((y) => y.trim()));
}

export async function xReadXlsx(buf: ArrayBuffer): Promise<string[][]> {
  const v = new DataView(buf);
  const u = new Uint8Array(buf);
  let e = u.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('fichier .xlsx invalide');

  const n = v.getUint16(e + 10, true);
  const F: Record<string, { m: number; cs: number; lo: number }> = {};
  let p = v.getUint32(e + 16, true);
  for (let i = 0; i < n; i++) {
    const nl = v.getUint16(p + 28, true);
    const xl2 = v.getUint16(p + 30, true);
    const cl = v.getUint16(p + 32, true);
    F[new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl))] = {
      m: v.getUint16(p + 10, true),
      cs: v.getUint32(p + 20, true),
      lo: v.getUint32(p + 42, true),
    };
    p += 46 + nl + xl2 + cl;
  }

  const rd = async (k: string): Promise<string | null> => {
    const f = F[k];
    if (!f) return null;
    const h = f.lo;
    const s0 = h + 30 + v.getUint16(h + 26, true) + v.getUint16(h + 28, true);
    const d = u.subarray(s0, s0 + f.cs);
    if (f.m === 0) return new TextDecoder().decode(d);
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('navigateur sans décompression');
    }
    return new TextDecoder().decode(
      await new Response(
        new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
      ).arrayBuffer()
    );
  };

  const dp = (t: string) => new DOMParser().parseFromString(t, 'application/xml');
  const sh = Object.keys(F)
    .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k))
    .sort()[0];
  if (!sh) throw new Error('aucune feuille trouvée');

  const ssXml = await rd('xl/sharedStrings.xml');
  const ss = ssXml
    ? [...dp(ssXml).getElementsByTagName('si')].map((x) =>
        [...x.getElementsByTagName('t')].map((t) => t.textContent).join('')
      )
    : [];

  const shXml = await rd(sh);
  if (!shXml) return [];

  return [...dp(shXml).getElementsByTagName('row')]
    .map((r) => {
      const o: string[] = [];
      [...r.getElementsByTagName('c')].forEach((c) => {
        const col =
          (c.getAttribute('r') || 'A')
            .replace(/\d+/g, '')
            .split('')
            .reduce((a, h) => a * 26 + h.charCodeAt(0) - 64, 0) - 1;
        const t = c.getAttribute('t');
        const vv = c.getElementsByTagName('v')[0];
        const is = c.getElementsByTagName('is')[0];
        o[col] =
          t === 's' && vv
            ? ss[+vv.textContent!] || ''
            : is
            ? [...is.getElementsByTagName('t')].map((x) => x.textContent).join('')
            : vv
            ? vv.textContent || ''
            : '';
      });
      return Array.from(o, (x) => (x == null ? '' : String(x)));
    })
    .filter((r) => r.some((x) => x.trim()));
}

export const xAmt = (t: string): number | null => {
  const s = String(t).replace(/[\s\u00a0\u202f]/g, '').replace(/Ar$/i, '');
  const n = /^\d+,\d{1,2}$/.test(s) ? +s.replace(',', '.') : +s.replace(/,/g, '');
  return s !== '' && isFinite(n) && n >= 0 ? n : null;
};
