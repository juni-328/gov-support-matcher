import type { Env } from './types';
import { collectAll } from './services/collector';
import { computeAllMatches } from './services/matcher';
import { sendDeadlineReminders, sendNewMatchNotifications } from './services/notifier';

export const DAILY_REMINDER_CRON = '0 0 * * *';

export async function runScheduled(controller: ScheduledController, env: Env): Promise<void> {
  if (controller.cron === DAILY_REMINDER_CRON) {
    const sent = await sendDeadlineReminders(env);
    console.log(`[cron] 마감 알림 ${sent}건 발송`);
    return;
  }

  const collected = await collectAll(env);
  console.log('[cron] 수집 결과', JSON.stringify(collected));
  const matched = await computeAllMatches(env);
  console.log(`[cron] 매칭 재계산: 기업 ${matched.companies}곳`);
  const sent = await sendNewMatchNotifications(env);
  console.log(`[cron] 신규 매칭 알림 ${sent}명 발송`);
}
