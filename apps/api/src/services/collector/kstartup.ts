import { extractRegions } from '@gov/shared';
import { emptyCriteria, extractDates, str, type NormalizedProgram } from './types';

/**
 * K-Startup 사업공고 API (공공데이터포털)
 * 키 발급: https://www.data.go.kr → "창업진흥원_K-Startup 조회서비스" 활용신청
 * serviceKey는 Encoding/Decoding 어느 키를 넣어도 됩니다.
 * ⚠ 응답 필드명은 공공데이터포털의 활용가이드로 반드시 확인하세요.
 */
const ENDPOINT =
  'https://apis.data.go.kr/B552735/kisedKstartupService02/getAnnouncementInformation02';

export async function fetchKstartup(serviceKey: string): Promise<NormalizedProgram[]> {
  const url = new URL(ENDPOINT);
  // Encoding 키(%2B 등 포함)를 넣어도 동작하도록 디코딩 후 사용
  url.searchParams.set('serviceKey', serviceKey.includes('%') ? decodeURIComponent(serviceKey.trim()) : serviceKey.trim());
  url.searchParams.set('page', '1');
  url.searchParams.set('perPage', '300');
  url.searchParams.set('returnType', 'json');
  url.searchParams.set('cond[rcrt_prgs_yn::EQ]', 'Y'); // 모집 진행중

  const res = await fetch(url);
  if (!res.ok) throw new Error(`kstartup HTTP ${res.status}`);
  const data = (await res.json()) as { data?: Record<string, unknown>[] };
  const items = data.data ?? [];

  return items
    .filter((it) => str(it.pbanc_sn) && str(it.biz_pbanc_nm))
    .map((it) => {
      const criteria = emptyCriteria();

      const region = str(it.supt_regin) ?? '';
      if (region && !region.includes('전국')) {
        const regions = extractRegions(region);
        if (regions.length) criteria.regions = regions;
      }

      // 업력: "예비창업자,1년미만,3년미만,7년미만" 형태
      const enyy = str(it.biz_enyy) ?? '';
      const years = [...enyy.matchAll(/(\d+)\s*년\s*미만/g)].map((m) => Number(m[1]));
      if (years.length) criteria.maxYears = Math.max(...years);
      if (enyy && !/\d+\s*년/.test(enyy) && enyy.includes('예비')) criteria.bizTypes = ['예비창업'];

      // 연령: "만 20세 미만,만 20세 이상 ~ 만 39세 이하,만 40세 이상" 중 일부가 나열됨
      // "40세 이상" 구간이 포함되면 상한 없음
      const ageText = str(it.biz_trgt_age) ?? '';
      const age = ageText.match(/(\d+)\s*세\s*이하/);
      if (age && !/\d+\s*세\s*이상\s*(,|$)/.test(ageText)) criteria.ceoMaxAge = Number(age[1]);

      return {
        source: 'kstartup',
        sourceId: str(it.pbanc_sn)!,
        title: str(it.biz_pbanc_nm)!,
        agency: str(it.pbanc_ntrp_nm) ?? str(it.sprv_inst),
        category: mapCategory(str(it.supt_biz_clsfc)),
        summary: str(it.pbanc_ctnt)?.slice(0, 1000) ?? null,
        applyStart: extractDates(str(it.pbanc_rcpt_bgng_dt))[0] ?? null,
        applyEnd: extractDates(str(it.pbanc_rcpt_end_dt))[0] ?? null,
        url: str(it.detl_pg_url),
        raw: it,
        criteria,
      };
    });
}

function mapCategory(c: string | null): string {
  if (!c) return '창업';
  if (c.includes('융자')) return '금융';
  if (c.includes('기술') || c.includes('R&D')) return '기술';
  if (c.includes('글로벌')) return '수출';
  if (c.includes('인력')) return '인력';
  return '창업';
}
