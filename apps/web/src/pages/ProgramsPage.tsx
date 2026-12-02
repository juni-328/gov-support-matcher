import { useEffect, useState, type FormEvent } from 'react';
import { CATEGORIES, type ProgramSummary } from '@gov/shared';
import { api } from '../api';
import ProgramCard from '../components/ProgramCard';

interface ListResponse {
  items: ProgramSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export default function ProgramsPage() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page) });
    if (query) params.set('q', query);
    if (category) params.set('category', category);
    setData(null);
    api<ListResponse>(`/programs?${params}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [query, category, page]);

  function search(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setQuery(q.trim());
  }

  const lastPage = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <section>
      <form className="toolbar" onSubmit={search}>
        <input placeholder="사업명, 기관명 검색" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="">전체 분야</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button type="submit">검색</button>
      </form>
      {error && <p className="error">{error}</p>}
      {!data ? (
        <p className="muted">불러오는 중…</p>
      ) : (
        <>
          <p className="muted small">진행 중인 공고 {data.total}건</p>
          <div className="list">
            {data.items.map((p) => <ProgramCard key={p.id} program={p} />)}
          </div>
          <div className="pager">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)}>이전</button>
            <span>{page} / {lastPage}</span>
            <button disabled={page >= lastPage} onClick={() => setPage(page + 1)}>다음</button>
          </div>
        </>
      )}
    </section>
  );
}
