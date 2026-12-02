import { Hono } from 'hono';
import type { MatchItem, Reason } from '@gov/shared';
import type { AppEnv, ProgramRow } from '../types';
import { requireAuth } from '../lib/auth';
import { toProgramSummary, todayKST } from '../lib/util';

const matches = new Hono<AppEnv>();
matches.use('*', requireAuth);

// 내 기업에 맞는 공고 (적합도 순)
matches.get('/', async (c) => {
  const userId = c.get('userId')!;
  const { results } = await c.env.DB.prepare(
    `SELECT p.*, m.score, m.reasons, b.program_id IS NOT NULL AS bookmarked
       FROM companies co
       JOIN matches m ON m.company_id = co.id
       JOIN programs p ON p.id = m.program_id
       LEFT JOIN bookmarks b ON b.program_id = p.id AND b.user_id = co.user_id
      WHERE co.user_id = ? AND (p.apply_end IS NULL OR p.apply_end >= ?)
      ORDER BY m.score DESC, p.apply_end IS NULL, p.apply_end ASC
      LIMIT 200`,
  )
    .bind(userId, todayKST())
    .all<ProgramRow & { score: number; reasons: string; bookmarked: number }>();

  const items: MatchItem[] = results.map((r) => ({
    ...toProgramSummary(r),
    score: r.score,
    reasons: JSON.parse(r.reasons) as Reason[],
  }));
  return c.json({ items });
});

export default matches;
