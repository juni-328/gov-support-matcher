// 프론트엔드와 API가 함께 쓰는 상수와 타입

export const REGIONS = [
  '서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종',
  '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주',
] as const;

/** 기업마당 지원분야 대분류 기준 */
export const CATEGORIES = ['금융', '기술', '인력', '수출', '내수', '창업', '경영', '기타'] as const;

export const BIZ_TYPES = ['예비창업', '개인', '법인'] as const;

export const CERTIFICATIONS = [
  '벤처기업', '이노비즈', '메인비즈', '여성기업', '장애인기업', '사회적기업', '소셜벤처',
] as const;

export type Region = (typeof REGIONS)[number];
export type Category = (typeof CATEGORIES)[number];
export type BizType = (typeof BIZ_TYPES)[number];

export interface CompanyProfile {
  name: string;
  bizType: BizType;
  /** 한국표준산업분류 코드 (예: J62 = 컴퓨터 프로그래밍) */
  industryCode: string | null;
  region: Region;
  /** YYYY-MM-DD */
  foundedDate: string | null;
  employees: number | null;
  /** 연매출, 단위: 만원 */
  revenue: number | null;
  ceoBirthYear: number | null;
  certifications: string[];
  interests: Category[];
}

/** ok: 충족 / fail: 불충족(자격 없음) / warn: 점수 감점 / unknown: 정보 부족 */
export interface Reason {
  type: 'ok' | 'fail' | 'warn' | 'unknown';
  text: string;
}

export interface ProgramSummary {
  id: string;
  source: string;
  title: string;
  agency: string | null;
  category: string | null;
  summary: string | null;
  applyStart: string | null;
  applyEnd: string | null;
  url: string | null;
  bookmarked?: boolean;
}

export interface MatchItem extends ProgramSummary {
  score: number;
  reasons: Reason[];
}

/** 텍스트에서 시도명 추출 */
export function extractRegions(text: string): Region[] {
  return REGIONS.filter((r) => text.includes(r));
}
