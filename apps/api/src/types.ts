export interface Env {
  DB: D1Database;
  SESSIONS: KVNamespace;
  APP_URL: string;
  CORS_ORIGIN: string;
  MAIL_FROM: string;
  BIZINFO_API_KEY?: string;
  KSTARTUP_API_KEY?: string;
  RESEND_API_KEY?: string;
  ADMIN_TOKEN?: string;
}

export type AppEnv = {
  Bindings: Env;
  Variables: { userId: string | undefined };
};

export interface CompanyRow {
  id: string;
  user_id: string;
  name: string;
  biz_type: string;
  industry_code: string | null;
  region: string;
  founded_date: string | null;
  employees: number | null;
  revenue: number | null;
  ceo_birth_year: number | null;
  certifications: string;
  interests: string;
}

export interface ProgramRow {
  id: string;
  source: string;
  title: string;
  agency: string | null;
  category: string | null;
  summary: string | null;
  apply_start: string | null;
  apply_end: string | null;
  url: string | null;
}

export interface CriteriaRow {
  regions: string | null;
  industries: string | null;
  min_years: number | null;
  max_years: number | null;
  max_employees: number | null;
  max_revenue: number | null;
  ceo_max_age: number | null;
  required_certs: string | null;
  biz_types: string | null;
}
