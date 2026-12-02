import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { BIZ_TYPES, CATEGORIES, CERTIFICATIONS, REGIONS, type CompanyProfile } from '@gov/shared';
import type { AppEnv, CompanyRow } from '../types';
import { requireAuth } from '../lib/auth';
import { parseJsonArray } from '../lib/util';
import { computeMatchesForCompany } from '../services/matcher';

const profileSchema = z.object({
  name: z.string().trim().max(100).default(''),
  bizType: z.enum(BIZ_TYPES),
  industryCode: z.string().trim().toUpperCase().max(10).nullable().default(null),
  region: z.enum(REGIONS),
  foundedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  employees: z.number().int().min(0).nullable().default(null),
  revenue: z.number().int().min(0).nullable().default(null),
  ceoBirthYear: z.number().int().min(1900).max(2100).nullable().default(null),
  certifications: z.array(z.enum(CERTIFICATIONS)).default([]),
  interests: z.array(z.enum(CATEGORIES)).default([]),
});

function toProfile(row: CompanyRow): CompanyProfile {
  return {
    name: row.name,
    bizType: row.biz_type as CompanyProfile['bizType'],
    industryCode: row.industry_code,
    region: row.region as CompanyProfile['region'],
    foundedDate: row.founded_date,
    employees: row.employees,
    revenue: row.revenue,
    ceoBirthYear: row.ceo_birth_year,
    certifications: parseJsonArray(row.certifications),
    interests: parseJsonArray(row.interests) as CompanyProfile['interests'],
  };
}

const companies = new Hono<AppEnv>();
companies.use('*', requireAuth);

companies.get('/me', async (c) => {
  const row = await c.env.DB.prepare('SELECT * FROM companies WHERE user_id = ?')
    .bind(c.get('userId'))
    .first<CompanyRow>();
  return c.json({ company: row ? toProfile(row) : null });
});

companies.put('/me', zValidator('json', profileSchema), async (c) => {
  const p = c.req.valid('json');
  const userId = c.get('userId')!;
  await c.env.DB.prepare(
    `INSERT INTO companies (id, user_id, name, biz_type, industry_code, region, founded_date,
                            employees, revenue, ceo_birth_year, certifications, interests)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
     ON CONFLICT(user_id) DO UPDATE SET
       name = excluded.name, biz_type = excluded.biz_type, industry_code = excluded.industry_code,
       region = excluded.region, founded_date = excluded.founded_date, employees = excluded.employees,
       revenue = excluded.revenue, ceo_birth_year = excluded.ceo_birth_year,
       certifications = excluded.certifications, interests = excluded.interests,
       updated_at = datetime('now')`,
  )
    .bind(
      crypto.randomUUID(), userId, p.name, p.bizType, p.industryCode || null, p.region,
      p.foundedDate, p.employees, p.revenue, p.ceoBirthYear,
      JSON.stringify(p.certifications), JSON.stringify(p.interests),
    )
    .run();

  const row = await c.env.DB.prepare('SELECT * FROM companies WHERE user_id = ?')
    .bind(userId)
    .first<CompanyRow>();
  const matched = await computeMatchesForCompany(c.env, row!.id);
  return c.json({ company: toProfile(row!), matched });
});

export default companies;
