import type { Env } from '../types';
import { addDays, escapeHtml, todayKST } from '../lib/util';

/** Resend(https://resend.com)로 메일 발송. 키가 없으면 콘솔에만 출력합니다. */
export async function sendEmail(env: Env, to: string, subject: string, html: string): Promise<void> {
  if (!env.RESEND_API_KEY) {
    console.log(`[email:dry-run] to=${to} subject=${subject}`);
    // 로컬 개발에서만 본문 출력 (재설정 링크 확인용). 운영 로그에는 남기지 않습니다.
    if (env.APP_URL.includes('localhost')) console.log(`[email:dry-run:body] ${html}`);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM, to, subject, html }),
  });
  if (!res.ok) throw new Error(`메일 발송 실패 ${res.status}: ${await res.text()}`);
}

interface Row {
  user_id: string;
  email: string;
  company_id: string;
  title: string;
  apply_end: string | null;
  score: number;
}

/** 아직 알리지 않은 신규 매칭을 사용자별로 묶어 발송 */
export async function sendNewMatchNotifications(env: Env): Promise<number> {
  const { results } = await env.DB.prepare(
    `SELECT u.id AS user_id, u.email, m.company_id, p.title, p.apply_end, m.score
       FROM matches m
       JOIN companies c ON c.id = m.company_id
       JOIN users u ON u.id = c.user_id
       JOIN programs p ON p.id = m.program_id
      WHERE m.notified = 0 AND u.notify_email = 1
      ORDER BY u.id, m.score DESC`,
  ).all<Row>();

  const byUser = new Map<string, Row[]>();
  for (const r of results) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r]);

  let sent = 0;
  for (const rows of byUser.values()) {
    const first = rows[0]!;
    const list = rows
      .slice(0, 10)
      .map((r) => `<li><b>${escapeHtml(r.title)}</b> · 적합도 ${r.score}점 · 마감 ${r.apply_end ?? '상시'}</li>`)
      .join('');
    try {
      await sendEmail(
        env,
        first.email,
        `새로 맞는 지원사업 ${rows.length}건이 있어요`,
        `<p>회원님의 기업 조건에 맞는 새 지원사업입니다.</p><ul>${list}</ul>
         <p><a href="${env.APP_URL}">전체 보기</a></p>
         <p style="color:#888;font-size:12px">최종 지원 자격은 반드시 공고 원문을 확인하세요.</p>`,
      );
      await env.DB.prepare('UPDATE matches SET notified = 1 WHERE company_id = ? AND notified = 0')
        .bind(first.company_id)
        .run();
      sent++;
    } catch (e) {
      console.error('[notify] 실패:', e);
    }
  }
  return sent;
}

/** 즐겨찾기한 공고의 마감 D-7, D-1 알림 (하루 1회 실행) */
export async function sendDeadlineReminders(env: Env): Promise<number> {
  const today = todayKST();
  const d1 = addDays(today, 1);
  const d7 = addDays(today, 7);
  const { results } = await env.DB.prepare(
    `SELECT u.email, p.title, p.apply_end, p.url
       FROM bookmarks b
       JOIN users u ON u.id = b.user_id
       JOIN programs p ON p.id = b.program_id
      WHERE p.apply_end IN (?, ?) AND u.notify_email = 1`,
  )
    .bind(d1, d7)
    .all<{ email: string; title: string; apply_end: string; url: string | null }>();

  const byEmail = new Map<string, typeof results>();
  for (const r of results) byEmail.set(r.email, [...(byEmail.get(r.email) ?? []), r]);

  let sent = 0;
  for (const [email, rows] of byEmail) {
    const list = rows
      .map((r) => {
        const dday = r.apply_end === d1 ? 'D-1' : 'D-7';
        const title = escapeHtml(r.title);
        return `<li>[${dday}] ${r.url ? `<a href="${escapeHtml(r.url)}">${title}</a>` : title}</li>`;
      })
      .join('');
    try {
      await sendEmail(env, email, `관심 지원사업 마감이 다가와요 (${rows.length}건)`, `<ul>${list}</ul>`);
      sent++;
    } catch (e) {
      console.error('[reminder] 실패:', e);
    }
  }
  return sent;
}
