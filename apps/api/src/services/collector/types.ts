export interface NormalizedCriteria {
  regions: string[] | null;
  industries: string[] | null;
  minYears: number | null;
  maxYears: number | null;
  maxEmployees: number | null;
  maxRevenue: number | null;
  ceoMaxAge: number | null;
  requiredCerts: string[] | null;
  bizTypes: string[] | null;
}

export interface NormalizedProgram {
  source: string;
  sourceId: string;
  title: string;
  agency: string | null;
  category: string | null;
  summary: string | null;
  applyStart: string | null;
  applyEnd: string | null;
  url: string | null;
  raw: unknown;
  criteria: NormalizedCriteria;
}

export const emptyCriteria = (): NormalizedCriteria => ({
  regions: null,
  industries: null,
  minYears: null,
  maxYears: null,
  maxEmployees: null,
  maxRevenue: null,
  ceoMaxAge: null,
  requiredCerts: null,
  bizTypes: null,
});

/** "20261201 ~ 20261231", "2026-12-01 ~ 2026-12-31" 등에서 날짜 추출 */
export function extractDates(text: string | null | undefined): string[] {
  if (!text) return [];
  return [...text.matchAll(/(\d{4})[-.]?(\d{2})[-.]?(\d{2})/g)].map(
    ([, y, m, d]) => `${y}-${m}-${d}`,
  );
}

export function str(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
}
