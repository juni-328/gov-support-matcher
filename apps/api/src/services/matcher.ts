import type { Reason } from '@gov/shared';
import type { CompanyRow, CriteriaRow, Env } from '../types';
import { businessYears, daysBetween, parseJsonArray, todayKST } from '../lib/util';

/** 이 점수 미만은 추천하지 않음 */
export const MIN_SCORE = 40;
const BATCH_SIZE = 100;

export type ProgramForMatch = CriteriaRow & {
  id: string;
  category: string | null;
  apply_end: string | null;
};

export interface MatchResult {
  eligible: boolean;
  score: number;
  reasons: Reason[];
}

/**
 * 1단계: 필수 조건(지역·사업자 유형·업력·연령·규모·인증) 중 하나라도 불충족이면 제외
 * 2단계: 적합도 점수 (업종 30 + 규모 20 + 인증 15 + 연령 15 + 관심분야 10 + 마감임박 10)
 * 조건 정보가 없으면 중간 점수를 줍니다.
 */
export function scoreMatch(co: CompanyRow, p: ProgramForMatch, today: string): MatchResult {
  const reasons: Reason[] = [];
  let eligible = true;
  let score = 0;
  const ok = (text: string) => reasons.push({ type: 'ok', text });
  const fail = (text: string) => {
    eligible = false;
    reasons.push({ type: 'fail', text });
  };
  const unknown = (text: string) => reasons.push({ type: 'unknown', text });

  // 지역
  const regions = parseJsonArray(p.regions);
  if (regions.length && !regions.includes('전국')) {
    if (regions.includes(co.region)) ok(`지역 조건 충족 (${co.region})`);
    else fail(`지역 조건 불충족 (대상: ${regions.join(', ')})`);
  }

  // 사업자 유형
  const bizTypes = parseJsonArray(p.biz_types);
  if (bizTypes.length) {
    if (bizTypes.includes(co.biz_type)) ok(`${co.biz_type} 대상 사업`);
    else fail(`사업자 유형 불일치 (대상: ${bizTypes.join(', ')})`);
  }

  // 업력 (max_years는 "미만")
  if (p.min_years != null || p.max_years != null) {
    const years = co.biz_type === '예비창업' ? 0 : businessYears(co.founded_date, today);
    if (years == null) unknown('설립일을 입력하면 업력 조건을 확인할 수 있어요');
    else if (p.max_years != null && years >= p.max_years) fail(`업력 ${p.max_years}년 미만 대상 (현재 ${years}년)`);
    else if (p.min_years != null && years < p.min_years) fail(`업력 ${p.min_years}년 이상 대상 (현재 ${years}년)`);
    else ok(`업력 조건 충족 (${years}년)`);
  }

  // 대표자 연령 (15)
  if (p.ceo_max_age != null) {
    if (co.ceo_birth_year == null) {
      unknown(`대표자 만 ${p.ceo_max_age}세 이하 조건이 있어요`);
      score += 7;
    } else {
      const age = Number(today.slice(0, 4)) - co.ceo_birth_year - 1; // 만 나이 근사(보수적)
      if (age > p.ceo_max_age) fail(`대표자 만 ${p.ceo_max_age}세 이하 대상`);
      else {
        ok(`대표자 연령 조건 충족`);
        score += 15;
      }
    }
  } else score += 8;

  // 규모 (20)
  const sizeChecks: ('ok' | 'unknown')[] = [];
  if (p.max_employees != null) {
    if (co.employees == null) sizeChecks.push('unknown');
    else if (co.employees > p.max_employees) fail(`상시근로자 ${p.max_employees}인 이하 대상`);
    else sizeChecks.push('ok');
  }
  if (p.max_revenue != null) {
    if (co.revenue == null) sizeChecks.push('unknown');
    else if (co.revenue > p.max_revenue) fail(`매출 ${p.max_revenue.toLocaleString()}만원 이하 대상`);
    else sizeChecks.push('ok');
  }
  if (sizeChecks.length === 0) score += 10;
  else if (sizeChecks.every((s) => s === 'ok')) {
    ok('기업 규모 조건 충족');
    score += 20;
  } else {
    unknown('직원 수·매출을 입력하면 규모 조건을 확인할 수 있어요');
    score += 10;
  }

  // 인증 (15)
  const requiredCerts = parseJsonArray(p.required_certs);
  if (requiredCerts.length) {
    const has = parseJsonArray(co.certifications);
    const missing = requiredCerts.filter((c) => !has.includes(c));
    if (missing.length) fail(`${missing.join(', ')} 인증 필요`);
    else {
      ok(`${requiredCerts.join(', ')} 인증 보유`);
      score += 15;
    }
  } else score += 8;

  // 업종 (30)
  const industries = parseJsonArray(p.industries);
  if (!industries.length) score += 15;
  else if (!co.industry_code) {
    unknown('업종 코드를 입력하면 업종 조건을 확인할 수 있어요');
    score += 15;
  } else if (industries.some((code) => co.industry_code!.startsWith(code))) {
    ok('업종 일치');
    score += 30;
  } else {
    reasons.push({ type: 'warn', text: `주요 대상 업종이 아니에요 (${industries.join(', ')})` });
  }

  // 관심 분야 (10)
  const interests = parseJsonArray(co.interests);
  if (!interests.length) score += 5;
  else if (p.category && interests.includes(p.category)) {
    ok(`관심 분야(${p.category})`);
    score += 10;
  }

  // 마감 임박 (10)
  if (p.apply_end) {
    const left = daysBetween(today, p.apply_end);
    score += left <= 7 ? 10 : left <= 14 ? 6 : 3;
  } else score += 3;

  return { eligible, score: Math.min(100, score), reasons };
}

async function loadOpenPrograms(db: D1Database, today: string): Promise<ProgramForMatch[]> {
  const { results } = await db
    .prepare(
      `SELECT p.id, p.category, p.apply_end,
              c.regions, c.industries, c.min_years, c.max_years, c.max_employees,
              c.max_revenue, c.ceo_max_age, c.required_certs, c.biz_types
         FROM programs p
         LEFT JOIN program_criteria c ON c.program_id = p.id
        WHERE p.apply_end IS NULL OR p.apply_end >= ?`,
    )
    .bind(today)
    .all<ProgramForMatch>();
  return results;
}

async function saveMatches(db: D1Database, company: CompanyRow, programs: ProgramForMatch[], today: string) {
  const upsert = db.prepare(`
    INSERT INTO matches (company_id, program_id, score, reasons, stale) VALUES (?, ?, ?, ?, 0)
    ON CONFLICT(company_id, program_id) DO UPDATE SET score = excluded.score, reasons = excluded.reasons, stale = 0
  `);
  const stmts: D1PreparedStatement[] = [
    db.prepare('UPDATE matches SET stale = 1 WHERE company_id = ?').bind(company.id),
  ];
  for (const p of programs) {
    const r = scoreMatch(company, p, today);
    if (r.eligible && r.score >= MIN_SCORE) {
      stmts.push(upsert.bind(company.id, p.id, r.score, JSON.stringify(r.reasons)));
    }
  }
  stmts.push(db.prepare('DELETE FROM matches WHERE company_id = ? AND stale = 1').bind(company.id));

  for (let i = 0; i < stmts.length; i += BATCH_SIZE) {
    await db.batch(stmts.slice(i, i + BATCH_SIZE));
  }
  return stmts.length - 2;
}

/** 한 기업의 매칭을 다시 계산 (프로필 저장 직후) */
export async function computeMatchesForCompany(env: Env, companyId: string): Promise<number> {
  const today = todayKST();
  const company = await env.DB.prepare('SELECT * FROM companies WHERE id = ?').bind(companyId).first<CompanyRow>();
  if (!company) return 0;
  return saveMatches(env.DB, company, await loadOpenPrograms(env.DB, today), today);
}

/** 전체 기업의 매칭을 다시 계산 (공고 수집 직후) */
export async function computeAllMatches(env: Env): Promise<{ companies: number }> {
  const today = todayKST();
  const programs = await loadOpenPrograms(env.DB, today);
  const { results: companies } = await env.DB.prepare('SELECT * FROM companies').all<CompanyRow>();
  for (const company of companies) {
    await saveMatches(env.DB, company, programs, today);
  }
  return { companies: companies.length };
}
