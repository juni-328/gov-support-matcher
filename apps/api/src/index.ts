import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import type { AppEnv, Env } from './types';
import auth from './routes/auth';
import companies from './routes/companies';
import programs from './routes/programs';
import matches from './routes/matches';
import admin from './routes/admin';
import { runScheduled } from './cron';

const app = new Hono<AppEnv>().basePath('/api');

app.use('*', logger());
app.use(
  '*',
  cors({
    origin: (origin, c) => {
      const allowed = (c.env as Env).CORS_ORIGIN.split(',').map((s) => s.trim());
      return allowed.includes('*') || allowed.includes(origin) ? origin : null;
    },
    allowHeaders: ['Content-Type', 'Authorization', 'X-Admin-Token'],
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  }),
);

app.get('/health', (c) => c.json({ ok: true }));
app.route('/auth', auth);
app.route('/companies', companies);
app.route('/programs', programs);
app.route('/matches', matches);
app.route('/admin', admin);

app.notFound((c) => c.json({ error: 'Not Found' }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: '서버 오류가 발생했습니다.' }, 500);
});

export default {
  fetch: app.fetch,
  scheduled(controller, env, ctx) {
    ctx.waitUntil(runScheduled(controller, env));
  },
} satisfies ExportedHandler<Env>;
