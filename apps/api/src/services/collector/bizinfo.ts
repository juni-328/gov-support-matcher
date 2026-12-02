import { CERTIFICATIONS, extractRegions } from '@gov/shared';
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
  url.searchParams.set('searchCnt', '300');

  const res = await fetch(url);
  if (!res.ok) throw new Error(`bizinfo HTTP ${res.status}`);
  const data = (await res.json()) as { jsonArray?: Record<string, unknown>[] };
  const items = data.jsonArray ?? [];

  return items
    .filter((it) => str(it.pblancId) && str(it.pblancNm))
    .map((it) => {
      const [start, end] = extractDates(str(it.reqstBeginEndDe));
      const hashtags = str(it.hashtags) ?? '';
      const title = str(it.pblancNm)!;
      const criteria = emptyCriteria();

      const regions = extractRegions(`${hashtags} ${title}`);
      if (regions.length) criteria.regions = regions;

      const certs = CERTIFICATIONS.filter((c) => title.includes(c));
      if (certs.length) criteria.requiredCerts = certs;

      if (/예비\s*창업/.test(title)) criteria.bizTypes = ['예비창업'];

      const link = str(it.pblancUrl);
      return {
        source: 'bizinfo',
        sourceId: str(it.pblancId)!,
        title,
        agency: str(it.jrsdInsttNm) ?? str(it.excInsttNm),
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

function stripHtml(s: string | null): string | null {
  if (!s) return null;
  return s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1000);
}
