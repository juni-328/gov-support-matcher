import { CERTIFICATIONS, REGIONS, extractRegions, regionsOfLocalGov } from '@gov/shared';
import { emptyCriteria, extractDates, str, type NormalizedProgram } from './types';

/**
 * 기업마당 지원사업정보 API
 * 키 발급: https://www.bizinfo.go.kr → 활용정보 → 정책정보 개방(API)
 * ⚠ 응답 필드명은 발급 후 받는 API 명세서로 반드시 확인하세요.
 */
const ENDPOINT = 'https://www.bizinfo.go.kr/uss/rss/bizinfoApi.do';

export async function fetchBizinfo(apiKey: string): Promise<NormalizedProgram[]> {
  const url = new URL(ENDPOINT);
  url.searchParams.set('crtfcKey', apiKey);
  url.searchParams.set('dataType', 'json');
  url.searchParams.set('searchCnt', '3000');

  const res = await fetch(url);
  if (!res.ok) throw new Error(`bizinfo HTTP ${res.status}`);
  const data = (await res.json()) as { jsonArray?: Record<string, unknown>[]; reqErr?: string };
  // 키 오류 등은 HTTP 200 + reqErr 로 옴
  if (data.reqErr) throw new Error(`bizinfo: ${data.reqErr}`);
  const items = data.jsonArray ?? [];

  return items
    .filter((it) => str(it.pblancId) && str(it.pblancNm))
    .map((it) => {
      const [start, end] = extractDates(str(it.reqstBeginEndDe));
      const hashtags = str(it.hashtags) ?? '';
      const title = str(it.pblancNm)!;
      const criteria = emptyCriteria();

      const agency = str(it.jrsdInsttNm) ?? str(it.excInsttNm);
      criteria.regions = detectRegions(title, agency ?? '', hashtags);

      const certs = CERTIFICATIONS.filter((c) => title.includes(c));
      if (certs.length) criteria.requiredCerts = certs;

      if (/예비\s*창업/.test(title)) criteria.bizTypes = ['예비창업'];

      const link = str(it.pblancUrl);
      return {
        source: 'bizinfo',
        sourceId: str(it.pblancId)!,
        title,
        agency,
        category: str(it.pldirSportRealmLclasCodeNm),
        summary: stripHtml(str(it.bsnsSumryCn)),
        applyStart: start ?? null,
        applyEnd: end ?? null,
        url: link && !link.startsWith('http') ? `https://www.bizinfo.go.kr${link}` : link,
        raw: it,
        criteria,
      };
    });
}

/**
 * 대상 지역 판단. 기업마당은 지자체 공고에도 17개 시도를 모두 태그하는 경우가 많아 태그는 마지막에 봅니다.
 * 1) 제목 앞 "[경북]" 2) 주관기관이 광역 지자체 3) 일부 시도만 태그 4) 그 외 전국(null)
 */
export function detectRegions(title: string, agency: string, hashtags: string): string[] | null {
  const bracket = title.match(/^\s*\[([^\]]+)\]/);
  if (bracket) {
    const r = extractRegions(bracket[1]!);
    if (r.length) return r;
  }
  const gov = regionsOfLocalGov(agency);
  if (gov.length) return gov;

  const tagRegions = new Set(
    hashtags
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length <= 5)
      .flatMap((t) => extractRegions(t)),
  );
  if (tagRegions.size && tagRegions.size < REGIONS.length) return [...tagRegions];
  return null;
}

function stripHtml(s: string | null): string | null {
  if (!s) return null;
  return s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1000);
}
