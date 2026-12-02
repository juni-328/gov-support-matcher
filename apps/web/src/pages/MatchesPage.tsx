import { useEffect, useState } from 'react';
import type { MatchItem } from '@gov/shared';
import { api } from '../api';
import ProgramCard from '../components/ProgramCard';

export default function MatchesPage() {
  const [items, setItems] = useState<MatchItem[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ items: MatchItem[] }>('/matches')
      .then((d) => setItems(d.items))
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!items) return <p className="muted">불러오는 중…</p>;
  if (!items.length) return <p className="muted">아직 맞는 공고가 없어요. 새 공고가 수집되면 알려드릴게요.</p>;

  return (
    <section>
      <h2>맞춤 추천 {items.length}건</h2>
      <div className="list">
        {items.map((p) => <ProgramCard key={p.id} program={p} />)}
      </div>
    </section>
  );
}
