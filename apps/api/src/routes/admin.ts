import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { collectAll } from '../services/collector';
import { computeAllMatches } from '../services/matcher';

/** 수동 실행용 관리자 API. 헤더 X-Admin-Token 필요 */
const admin = new Hono<AppEnv>();

admin.use('*', async (c, next) => {
  const token = c.req.header('X-Admin-Token');
  if (!c.env.ADMIN_TOKEN || token !== c.env.ADMIN_TOKEN) return c.json({ error: 'forbidden' }, 403);
  await next();
});

admin.post('/sync', async (c) => {
  const collected = await collectAll(c.env);
  const matched = await computeAllMatches(c.env);
  return c.json({ collected, matched });
});

admin.post('/recompute', async (c) => c.json(await computeAllMatches(c.env)));

admin.get('/sync-logs', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM sync_logs ORDER BY id DESC LIMIT 50').all();
  return c.json({ items: results });
});

export default admin;
