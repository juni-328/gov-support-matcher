import { useEffect, useState } from 'react';
import type { ProgramSummary } from '@gov/shared';
import { api } from '../api';
import ProgramCard from '../components/ProgramCard';

export default function BookmarksPage() {
  const [items, setItems] = useState<ProgramSummary[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ items: ProgramSummary[] }>('/programs/bookmarked')
      .then((d) => setItems(d.items))
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!items) return <p className="muted">불러오는 중…</p>;
  if (!items.length) return <p className="muted">☆를 눌러 관심 공고를 저장하면 마감 7일 전, 1일 전에 메일로 알려드려요.</p>;

  return (
    <section>
      <h2>관심 공고 {items.length}건</h2>
      <div className="list">
        {items.map((p) => <ProgramCard key={p.id} program={p} />)}
      </div>
    </section>
  );
}
