import { createMiddleware } from 'hono/factory';
import type { AppEnv, Env } from '../types';

const enc = new TextEncoder();
const SESSION_TTL = 60 * 60 * 24 * 30; // 30일
const ITERATIONS = 100_000; // Workers의 PBKDF2 최대 반복 횟수

const toHex = (buf: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex: string) => new Uint8Array(hex.match(/.{2}/g)!.map((h) => parseInt(h, 16)));

export async function hashPassword(password: string, saltHex?: string): Promise<string> {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    key,
    256,
  );
  return `${toHex(salt)}:${toHex(bits)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt] = stored.split(':');
  if (!salt) return false;
  const candidate = await hashPassword(password, salt);
  if (candidate.length !== stored.length) return false;
  let diff = 0;
  for (let i = 0; i < stored.length; i++) diff |= candidate.charCodeAt(i) ^ stored.charCodeAt(i);
  return diff === 0;
}

export async function createSession(env: Env, userId: string): Promise<string> {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  await env.SESSIONS.put(`s:${token}`, userId, { expirationTtl: SESSION_TTL });
  return token;
}

export async function deleteSession(env: Env, token: string): Promise<void> {
  await env.SESSIONS.delete(`s:${token}`);
}

export function bearerToken(header: string | undefined): string | null {
  const m = header?.match(/^Bearer\s+(\S+)$/i);
  return m ? m[1]! : null;
}

async function resolveUser(env: Env, header: string | undefined): Promise<string | undefined> {
  const token = bearerToken(header);
  if (!token) return undefined;
  return (await env.SESSIONS.get(`s:${token}`)) ?? undefined;
}

/** 로그인 필수 */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const userId = await resolveUser(c.env, c.req.header('Authorization'));
  if (!userId) return c.json({ error: '로그인이 필요합니다.' }, 401);
  c.set('userId', userId);
  await next();
});

/** 로그인 선택 (로그인 시 userId 설정) */
export const optionalAuth = createMiddleware<AppEnv>(async (c, next) => {
  c.set('userId', await resolveUser(c.env, c.req.header('Authorization')));
  await next();
});
