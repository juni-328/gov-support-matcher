import type { ProgramSummary } from '@gov/shared';
import type { ProgramRow } from '../types';

const DAY = 24 * 60 * 60 * 1000;

/** 한국 시간 기준 오늘 (YYYY-MM-DD) */
export function todayKST(): string {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY);
}

/** 설립일 기준 만 업력 (년) */
export function businessYears(foundedDate: string | null, today: string): number | null {
  if (!foundedDate) return null;
  return Math.floor(daysBetween(foundedDate, today) / 365.25);
}

export function parseJsonArray(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const v = JSON.parse(value);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  );
}

export function toProgramSummary(row: ProgramRow & { bookmarked?: number | null }): ProgramSummary {
  return {
    id: row.id,
    source: row.source,
    title: row.title,
    agency: row.agency,
    category: row.category,
    summary: row.summary,
    applyStart: row.apply_start,
    applyEnd: row.apply_end,
    url: row.url,
    bookmarked: !!row.bookmarked,
  };
}
