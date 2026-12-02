import type { Env } from '../../types';
import { fetchBizinfo } from './bizinfo';
import { fetchKstartup } from './kstartup';
import type { NormalizedProgram } from './types';

const BATCH_SIZE = 50;

/** 모든 출처에서 공고를 수집해 D1에 저장 */
export async function collectAll(env: Env): Promise<{ source: string; fetched: number; error?: string }[]> {
  const sources: [string, string | undefined, (key: string) => Promise<NormalizedProgram[]>][] = [
    ['bizinfo', env.BIZINFO_API_KEY, fetchBizinfo],
    ['kstartup', env.KSTARTUP_API_KEY, fetchKstartup],
  ];

  const results = [];
  for (const [source, key, fetcher] of sources) {
    if (!key) {
      results.push({ source, fetched: 0, error: 'API 키 없음 (건너뜀)' });
      continue;
    }
    try {
      const programs = await fetcher(key);
      await savePrograms(env.DB, programs);
      await log(env.DB, source, programs.length, 'ok');
      results.push({ source, fetched: programs.length });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error(`[collect] ${source} 실패:`, message);
      await log(env.DB, source, 0, 'error', message);
      results.push({ source, fetched: 0, error: message });
    }
  }
  return results;
}

async function savePrograms(db: D1Database, programs: NormalizedProgram[]): Promise<void> {
  const upsertProgram = db.prepare(`
    INSERT INTO programs (id, source, source_id, title, agency, category, summary, apply_start, apply_end, url, raw_json)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
    ON CONFLICT(source, source_id) DO UPDATE SET
      title = excluded.title, agency = excluded.agency, category = excluded.category,
      summary = excluded.summary, apply_start = excluded.apply_start, apply_end = excluded.apply_end,
      url = excluded.url, raw_json = excluded.raw_json, updated_at = datetime('now')
  `);
  const upsertCriteria = db.prepare(`
    INSERT OR REPLACE INTO program_criteria
      (program_id, regions, industries, min_years, max_years, max_employees, max_revenue, ceo_max_age, required_certs, biz_types)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
  `);
  const json = (v: string[] | null) => (v && v.length ? JSON.stringify(v) : null);

  const stmts: D1PreparedStatement[] = [];
  for (const p of programs) {
    const id = `${p.source}:${p.sourceId}`;
    const c = p.criteria;
    stmts.push(
      upsertProgram.bind(
        id, p.source, p.sourceId, p.title, p.agency, p.category, p.summary,
        p.applyStart, p.applyEnd, p.url, JSON.stringify(p.raw),
      ),
      upsertCriteria.bind(
        id, json(c.regions), json(c.industries), c.minYears, c.maxYears, c.maxEmployees,
        c.maxRevenue, c.ceoMaxAge, json(c.requiredCerts), json(c.bizTypes),
      ),
    );
  }
  for (let i = 0; i < stmts.length; i += BATCH_SIZE) {
    await db.batch(stmts.slice(i, i + BATCH_SIZE));
  }
}

async function log(db: D1Database, source: string, fetched: number, status: string, message?: string) {
  await db
    .prepare('INSERT INTO sync_logs (source, fetched, status, message) VALUES (?, ?, ?, ?)')
    .bind(source, fetched, status, message ?? null)
    .run();
}
