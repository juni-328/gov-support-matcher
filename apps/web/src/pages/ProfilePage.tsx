import { useState, type FormEvent } from 'react';
import { BIZ_TYPES, CATEGORIES, CERTIFICATIONS, REGIONS, type CompanyProfile } from '@gov/shared';
import { api } from '../api';

const EMPTY: CompanyProfile = {
  name: '',
  bizType: '법인',
  industryCode: null,
  region: '서울',
  foundedDate: null,
  employees: null,
  revenue: null,
  ceoBirthYear: null,
  certifications: [],
  interests: [],
};

const numOrNull = (v: string) => (v === '' ? null : Number(v));

export default function ProfilePage({
  initial,
  onSaved,
}: {
  initial: CompanyProfile | null;
  onSaved: (c: CompanyProfile) => void;
}) {
  const [form, setForm] = useState<CompanyProfile>(initial ?? EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof CompanyProfile>(key: K, value: CompanyProfile[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  function toggleIn<K extends 'certifications' | 'interests'>(key: K, value: CompanyProfile[K][number]) {
    const list = form[key] as string[];
    set(key, (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]) as CompanyProfile[K]);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { company, matched } = await api<{ company: CompanyProfile; matched: number }>('/companies/me', {
        method: 'PUT',
        body: form,
      });
      alert(`저장했어요. 조건에 맞는 공고 ${matched}건을 찾았어요.`);
      onSaved(company);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const preStartup = form.bizType === '예비창업';

  return (
    <form className="card form" onSubmit={submit}>
      <h2>기업 정보</h2>
      <p className="muted small">입력할수록 추천이 정확해져요. 모르는 항목은 비워두셔도 됩니다.</p>

      <div className="grid">
        <label>
          기업명
          <input value={form.name} onChange={(e) => set('name', e.target.value)} />
        </label>
        <label>
          사업자 유형
          <select value={form.bizType} onChange={(e) => set('bizType', e.target.value as CompanyProfile['bizType'])}>
            {BIZ_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>
          소재지
          <select value={form.region} onChange={(e) => set('region', e.target.value as CompanyProfile['region'])}>
            {REGIONS.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <label>
          업종 코드 <span className="muted small">(예: J62)</span>
          <input
            value={form.industryCode ?? ''}
            onChange={(e) => set('industryCode', e.target.value || null)}
            placeholder="한국표준산업분류"
          />
        </label>
        {!preStartup && (
          <>
            <label>
              설립일
              <input type="date" value={form.foundedDate ?? ''} onChange={(e) => set('foundedDate', e.target.value || null)} />
            </label>
            <label>
              상시근로자 수
              <input type="number" min={0} value={form.employees ?? ''} onChange={(e) => set('employees', numOrNull(e.target.value))} />
            </label>
            <label>
              연매출 <span className="muted small">(만원)</span>
              <input type="number" min={0} value={form.revenue ?? ''} onChange={(e) => set('revenue', numOrNull(e.target.value))} />
            </label>
          </>
        )}
        <label>
          대표자 출생연도
          <input
            type="number"
            min={1900}
            max={2100}
            value={form.ceoBirthYear ?? ''}
            onChange={(e) => set('ceoBirthYear', numOrNull(e.target.value))}
          />
        </label>
      </div>

      <fieldset>
        <legend>보유 인증</legend>
        {CERTIFICATIONS.map((c) => (
          <label key={c} className="check">
            <input type="checkbox" checked={form.certifications.includes(c)} onChange={() => toggleIn('certifications', c)} />
            {c}
          </label>
        ))}
      </fieldset>

      <fieldset>
        <legend>관심 분야</legend>
        {CATEGORIES.map((c) => (
          <label key={c} className="check">
            <input type="checkbox" checked={form.interests.includes(c)} onChange={() => toggleIn('interests', c)} />
            {c}
          </label>
        ))}
      </fieldset>

      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? '저장 중…' : '저장하고 추천 받기'}</button>
    </form>
  );
}
