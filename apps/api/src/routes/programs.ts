import { Hono } from 'hono';
import type { AppEnv, CriteriaRow, ProgramRow } from '../types';
import { optionalAuth, requireAuth } from '../lib/auth';
import { toProgramSummary, todayKST } from '../lib/util';

const PAGE_SIZE = 20;
const programs = new Hono<AppEnv>();

// 공고 목록: ?q=검색어&category=금융&page=1&includeClosed=1
programs.get('/', optionalAuth, async (c) => {
  const q = c.req.query('q')?.trim();
  const category = c.req.query('category');
  const page = Math.max(1, Number(c.req.query('page')) || 1);
  const where: string[] = [];
  const binds: unknown[] = [];

  if (c.req.query('includeClosed') !== '1') {
    where.push('(p.apply_end IS NULL OR p.apply_end >= ?)');
    binds.push(todayKST());
  }
  if (q) {
    where.push('(p.title LIKE ? OR p.summary LIKE ? OR p.agency LIKE ?)');
    binds.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (category) {
    where.push('p.category = ?');
    binds.push(category);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM programs p ${whereSql}`)
    .bind(...binds)
    .first<number>('n');
  const { results } = await c.env.DB.prepare(
    `SELECT p.*, b.program_id IS NOT NULL AS bookmarked
       FROM programs p
       LEFT JOIN bookmarks b ON b.program_id = p.id AND b.user_id = ?
       ${whereSql}
      ORDER BY p.apply_end IS NULL, p.apply_end ASC
      LIMIT ? OFFSET ?`,
  )
    .bind(c.get('userId') ?? '', ...binds, PAGE_SIZE, (page - 1) * PAGE_SIZE)
    .all<ProgramRow & { bookmarked: number }>();

  return c.json({ items: results.map(toProgramSummary), total: total ?? 0, page, pageSize: PAGE_SIZE });
});

// 즐겨찾기 목록 (/:id 보다 먼저 정의)
programs.get('/bookmarked', requireAuth, async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT p.*, 1 AS bookmarked FROM bookmarks b JOIN programs p ON p.id = b.program_id
      WHERE b.user_id = ? ORDER BY p.apply_end IS NULL, p.apply_end ASC`,
  )
    .bind(c.get('userId'))
    .all<ProgramRow & { bookmarked: number }>();
  return c.json({ items: results.map(toProgramSummary) });
});

programs.get('/:id', optionalAuth, async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(
    `SELECT p.*, b.program_id IS NOT NULL AS bookmarked FROM programs p
       LEFT JOIN bookmarks b ON b.program_id = p.id AND b.user_id = ?
      WHERE p.id = ?`,
  )
    .bind(c.get('userId') ?? '', id)
    .first<ProgramRow & { bookmarked: number }>();
  if (!row) return c.json({ error: '공고를 찾을 수 없습니다.' }, 404);
  const criteria = await c.env.DB.prepare('SELECT * FROM program_criteria WHERE program_id = ?')
    .bind(id)
    .first<CriteriaRow>();
  return c.json({ program: toProgramSummary(row), criteria });
});

programs.post('/:id/bookmark', requireAuth, async (c) => {
  const id = c.req.param('id');
  const exists = await c.env.DB.prepare('SELECT 1 FROM programs WHERE id = ?').bind(id).first();
  if (!exists) return c.json({ error: '공고를 찾을 수 없습니다.' }, 404);
  await c.env.DB.prepare('INSERT OR IGNORE INTO bookmarks (user_id, program_id) VALUES (?, ?)')
    .bind(c.get('userId'), id)
    .run();
  return c.json({ ok: true });
});

programs.delete('/:id/bookmark', requireAuth, async (c) => {
  await c.env.DB.prepare('DELETE FROM bookmarks WHERE user_id = ? AND program_id = ?')
    .bind(c.get('userId'), c.req.param('id'))
    .run();
  return c.json({ ok: true });
});

export default programs;
