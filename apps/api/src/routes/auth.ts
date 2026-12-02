import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { AppEnv } from '../types';
import {
  bearerToken, createSession, deleteSession, hashPassword, requireAuth, verifyPassword,
} from '../lib/auth';

const credentials = z.object({
  email: z.string().trim().toLowerCase().email('이메일 형식이 올바르지 않습니다.'),
  password: z.string().min(8, '비밀번호는 8자 이상이어야 합니다.').max(100),
});

const auth = new Hono<AppEnv>();

auth.post('/signup', zValidator('json', credentials), async (c) => {
  const { email, password } = c.req.valid('json');
  const exists = await c.env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first();
  if (exists) return c.json({ error: '이미 가입된 이메일입니다.' }, 409);

  const id = crypto.randomUUID();
  await c.env.DB.prepare('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)')
    .bind(id, email, await hashPassword(password))
    .run();
  return c.json({ token: await createSession(c.env, id) }, 201);
});

auth.post('/login', zValidator('json', credentials), async (c) => {
  const { email, password } = c.req.valid('json');
  const user = await c.env.DB.prepare('SELECT id, password_hash FROM users WHERE email = ?')
    .bind(email)
    .first<{ id: string; password_hash: string }>();
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return c.json({ error: '이메일 또는 비밀번호가 올바르지 않습니다.' }, 401);
  }
  return c.json({ token: await createSession(c.env, user.id) });
});

auth.post('/logout', async (c) => {
  const token = bearerToken(c.req.header('Authorization'));
  if (token) await deleteSession(c.env, token);
  return c.json({ ok: true });
});

auth.get('/me', requireAuth, async (c) => {
  const user = await c.env.DB.prepare('SELECT id, email, notify_email FROM users WHERE id = ?')
    .bind(c.get('userId'))
    .first<{ id: string; email: string; notify_email: number }>();
  if (!user) return c.json({ error: '사용자를 찾을 수 없습니다.' }, 404);
  return c.json({ id: user.id, email: user.email, notifyEmail: !!user.notify_email });
});

auth.patch('/me', requireAuth, zValidator('json', z.object({ notifyEmail: z.boolean() })), async (c) => {
  await c.env.DB.prepare('UPDATE users SET notify_email = ? WHERE id = ?')
    .bind(c.req.valid('json').notifyEmail ? 1 : 0, c.get('userId'))
    .run();
  return c.json({ ok: true });
});

export default auth;
