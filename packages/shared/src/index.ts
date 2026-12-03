// 프론트엔드와 API가 함께 쓰는 상수와 타입

/** 이용약관·개인정보처리방침 버전. 내용을 바꾸면 올리세요. */
export const CONSENT_VERSION = '2026-12-03';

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

/** 시도별 인식 패턴 (약칭 + 정식 명칭) */
const REGION_PATTERNS: [Region, RegExp][] = [
  ['서울', /서울/],
  ['부산', /부산/],
  ['대구', /대구/],
  ['인천', /인천/],
  ['광주', /광주/],
  ['대전', /대전/],
  ['울산', /울산/],
  ['세종', /세종/],
  ['경기', /경기/],
  ['강원', /강원/],
  ['충북', /충북|충청북도/],
  ['충남', /충남|충청남도/],
  ['전북', /전북|전라북도/],
  ['전남', /전남|전라남도/],
  ['경북', /경북|경상북도/],
  ['경남', /경남|경상남도/],
  ['제주', /제주/],
];

/** 텍스트에서 시도명 추출 ("경상북도", "전남광주" 등 정식·통합 명칭 포함) */
export function extractRegions(text: string): Region[] {
  return REGION_PATTERNS.filter(([, re]) => re.test(text)).map(([r]) => r);
}

/**
 * 지역 기관명이면 해당 시도 반환, 아니면 빈 배열
 * 예: "대구광역시" → ["대구"], "경기도경제과학진흥원" → ["경기"], "경남테크노파크" → ["경남"]
 */
export function regionsOfLocalGov(agency: string): Region[] {
  const a = agency.trim().replace(/^\((재|사|주)\)\s*/, ''); // "(재)대구…진흥원" 등
  const isLocalGov = /(특별시|광역시|특별자치시|특별자치도|도)$/.test(a);
  const isRegionalAgency = /(테크노파크|진흥원|창조경제혁신센터|신용보증재단)$/.test(a);
  if (!isLocalGov && !isRegionalAgency) return [];
  if (a.startsWith('전남광주')) return ['광주', '전남'];
  // 기관명 맨 앞의 지역만 인정 ("서울산업진흥원"에서 '울산'이 잡히지 않도록)
  return REGION_PATTERNS.filter(([, re]) => new RegExp(`^(?:${re.source})`).test(a)).map(([r]) => r);
}
