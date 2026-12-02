import type { CurrencyCode, RateMap, RateMeta } from '../types/finance';

export const SYM: Record<CurrencyCode, string> = {
  AR: 'Ar',
  EUR: '€',
  USD: '$',
};

export const CURRENCY_NAMES: Record<CurrencyCode, string> = {
  AR: 'Ariary (MGA)',
  EUR: 'Euro (€)',
  USD: 'Dollar US ($)',
};

export const MON =
  /^(hsPad|bsPad|dec|dock|autreKg|hsCarb|bsCarb|adm|autreRot|hsPrix|bsPrix|sous|mat|enr|buf|camP|cf\.\d+\.1|sacR\.\d+\.1|cp\.\d+)$/;

export const DEFAULT_RATES: RateMap = {
  EUR: 4890,
  USD: 4260,
};

export const DEFAULT_RATE_META: RateMeta = {
  live: false,
  t: null,
  src: 'valeurs de secours (juillet 2026)',
  err: false,
};

export const RATE_MIN = 100;
export const RATE_MAX = 99999;

export function fq(v: number): string {
  return (v < 0 ? '−' : '') + Math.abs(Math.round(v)).toLocaleString('fr-FR');
}

export function fcx(v: number, cur: CurrencyCode, rate: RateMap): string {
  if (cur === 'AR') return fq(v);
  const x = v / rate[cur];
  const a = Math.abs(x);
  const r = Math.round(a * 100) / 100;
  return (
    (x < 0 && r > 0 ? '−' : '') +
    r.toLocaleString('fr-FR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: a < 1 ? 3 : a < 100 ? 2 : 0,
    })
  );
}

export function f0(v: number, cur: CurrencyCode, rate: RateMap): string {
  return cur === 'AR' ? fq(v) : fcx(v, cur, rate);
}

export function fMx(v: number, cur: CurrencyCode, rate: RateMap): string {
  if (cur === 'AR') {
    return (
      (v < 0 ? '−' : '') +
      (Math.abs(v) / 1e6).toLocaleString('fr-FR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) +
      ' M'
    );
  }
  const x = v / rate[cur];
  const a = Math.abs(x);
  const s = SYM[cur];
  const n = a >= 1e6 ? a / 1e6 : a >= 1e3 ? a / 1e3 : a;
  return (
    (Math.round(a * 100) > 0 && x < 0 ? '−' : '') +
    n.toLocaleString('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) +
    (a >= 1e6 ? ' M' : a >= 1e3 ? ' k' : ' ') +
    s
  );
}

export function fM(v: number, cur: CurrencyCode, rate: RateMap): string {
  return fMx(v, cur, rate);
}

export function fMu(v: number, cur: CurrencyCode, rate: RateMap): string {
  return cur === 'AR' ? fM(v, cur, rate) + ' Ar' : fM(v, cur, rate);
}

export function d1(v: number): string {
  return v.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
}

export function dMn(v: number, cur: CurrencyCode, rate: RateMap): string {
  return cur === 'AR' ? d1(v / 1e6) : d1(v / rate[cur] / 1e3);
}

export function pc(v: number): string {
  return (v * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' %';
}

export function cuText(h: string, cur: CurrencyCode, rate: RateMap): string {
  let out = h.replace(/\{\{M:([\d.e+-]+)\}\}/g, (_, x) => f0(+x, cur, rate));
  if (cur === 'AR') return out;
  const s = SYM[cur];
  out = out.replace(/\bM Ar\b/g, () => 'k ' + s).replace(/\bAr\b/g, () => s);
  return out;
}

export const gp = (t: string): string => t.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export const fi = (v: string | number): string => {
  const m = String(v).match(/^(-?)(\d+)(\.\d+)?$/);
  return m ? m[1] + gp(m[2]) + (m[3] ? m[3].replace('.', ',') : '') : String(v);
};

export async function fetchLiveRates(): Promise<{
  EUR: number;
  USD: number;
  t: number;
  src: string;
} | null> {
  const sources = [
    async () => {
      const r = await fetch('https://open.er-api.com/v6/latest/MGA', { cache: 'no-store' });
      const j = await r.json();
      if (j.result !== 'success' || !j.rates?.EUR || !j.rates?.USD) throw new Error('bad payload');
      return {
        EUR: 1 / j.rates.EUR,
        USD: 1 / j.rates.USD,
        t: (j.time_last_update_unix || Date.now() / 1e3) * 1e3,
        src: 'open.er-api.com',
      };
    },
    async () => {
      const r = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/mga.json');
      const j = await r.json();
      const m = j?.mga;
      if (!m?.eur || !m?.usd) throw new Error('bad payload');
      return {
        EUR: 1 / m.eur,
        USD: 1 / m.usd,
        t: Date.parse(j.date) || Date.now(),
        src: 'currency-api',
      };
    },
  ];

  for (const fn of sources) {
    try {
      const o = await fn();
      if (o.EUR > 100 && o.EUR < 1e5 && o.USD > 100 && o.USD < 1e5) {
        return o;
      }
    } catch {
      // try next source
    }
  }
  return null;
}
