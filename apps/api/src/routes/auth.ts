import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { CONSENT_VERSION } from '@gov/shared';
import type { AppEnv } from '../types';
import {
  bearerToken, createSession, deleteSession, hashPassword, randomToken, requireAuth,
  revokeAllSessions, sha256Hex, verifyPassword,
} from '../lib/auth';
import { escapeHtml } from '../lib/util';
import { sendEmail } from '../services/notifier';

const email = z.string().trim().toLowerCase().email('이메일 형식이 올바르지 않습니다.');
const password = z.string().min(8, '비밀번호는 8자 이상이어야 합니다.').max(100);
const credentials = z.object({ email, password });

const RESET_TTL = 60 * 30; // 재설정 링크 유효시간 30분

const auth = new Hono<AppEnv>();

auth.post(
  '/signup',
  zValidator(
    'json',
    credentials.extend({
      agree: z.literal(true, { errorMap: () => ({ message: '이용약관과 개인정보 수집·이용에 동의해주세요.' }) }),
    }),
  ),
  async (c) => {
    const { email, password } = c.req.valid('json');
    const exists = await c.env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first();
    if (exists) return c.json({ error: '이미 가입된 이메일입니다.' }, 409);

    const id = crypto.randomUUID();
    await c.env.DB.prepare(
      `INSERT INTO users (id, email, password_hash, consent_version, consent_at)
       VALUES (?, ?, ?, ?, datetime('now'))`,
    )
      .bind(id, email, await hashPassword(password), CONSENT_VERSION)
      .run();
    return c.json({ token: await createSession(c.env, id) }, 201);
  },
);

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

// ── 비밀번호 재설정 ────────────────────────────────────────────
// 가입 여부가 드러나지 않도록 항상 같은 응답을 돌려줍니다.
auth.post('/password-reset/request', zValidator('json', z.object({ email })), async (c) => {
  const { email } = c.req.valid('json');
  const ok = c.json({ ok: true, message: '가입된 이메일이라면 재설정 링크를 보냈어요. 메일함을 확인해주세요.' });

  // 같은 이메일로 1분 내 재요청 방지
  const limitKey = `prl:${await sha256Hex(email)}`;
  if (await c.env.SESSIONS.get(limitKey)) return ok;
  await c.env.SESSIONS.put(limitKey, '1', { expirationTtl: 60 });

  const user = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>();
  if (!user) return ok;

  const token = randomToken();
  await c.env.SESSIONS.put(`pr:${await sha256Hex(token)}`, user.id, { expirationTtl: RESET_TTL });
  const link = `${c.env.APP_URL}/#/reset?token=${token}`;
  try {
    await sendEmail(
      c.env,
      email,
      '[지원사업 매칭] 비밀번호 재설정 안내',
      `<p>아래 버튼을 눌러 새 비밀번호를 설정해주세요. 링크는 30분 동안 유효합니다.</p>
       <p><a href="${escapeHtml(link)}" style="display:inline-block;padding:10px 16px;background:#2457d6;color:#fff;border-radius:6px;text-decoration:none">비밀번호 재설정</a></p>
       <p style="color:#888;font-size:12px">본인이 요청하지 않았다면 이 메일을 무시하세요. 비밀번호는 바뀌지 않습니다.</p>`,
    );
  } catch (e) {
    console.error('[password-reset] 메일 발송 실패:', e);
  }
  return ok;
});

auth.post(
  '/password-reset/confirm',
  zValidator('json', z.object({ token: z.string().regex(/^[0-9a-f]{64}$/, '링크가 올바르지 않습니다.'), password })),
  async (c) => {
    const { token, password } = c.req.valid('json');
    const key = `pr:${await sha256Hex(token)}`;
    const userId = await c.env.SESSIONS.get(key);
    if (!userId) return c.json({ error: '링크가 만료되었거나 이미 사용되었어요. 다시 요청해주세요.' }, 400);

    await c.env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
      .bind(await hashPassword(password), userId)
      .run();
    await c.env.SESSIONS.delete(key);
    await revokeAllSessions(c.env, userId); // 기존 로그인 모두 해제
    return c.json({ token: await createSession(c.env, userId) });
  },
);

// ── 내 계정 ──────────────────────────────────────────────────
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

// 회원 탈퇴: 비밀번호 확인 후 모든 정보 즉시 삭제
auth.post('/me/delete', requireAuth, zValidator('json', z.object({ password: z.string() })), async (c) => {
  const userId = c.get('userId')!;
  const user = await c.env.DB.prepare('SELECT password_hash FROM users WHERE id = ?')
    .bind(userId)
    .first<{ password_hash: string }>();
  if (!user || !(await verifyPassword(c.req.valid('json').password, user.password_hash))) {
    return c.json({ error: '비밀번호가 올바르지 않습니다.' }, 401);
  }
  const db = c.env.DB;
  await db.batch([
    db.prepare('DELETE FROM bookmarks WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM matches WHERE company_id IN (SELECT id FROM companies WHERE user_id = ?)').bind(userId),
    db.prepare('DELETE FROM companies WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM users WHERE id = ?').bind(userId),
  ]);
  await revokeAllSessions(c.env, userId);
  return c.json({ ok: true });
});

export default auth;
