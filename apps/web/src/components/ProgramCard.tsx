import { useState } from 'react';
import type { MatchItem, ProgramSummary } from '@gov/shared';
import { api } from '../api';

function dday(applyEnd: string | null): string {
  if (!applyEnd) return '상시';
  const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' }));
  const diff = Math.round((Date.parse(applyEnd) - today.getTime()) / 86_400_000);
  if (diff < 0) return '마감';
  return diff === 0 ? 'D-Day' : `D-${diff}`;
}

const ICON = { ok: '✔', fail: '✖', warn: '!', unknown: '?' } as const;

export default function ProgramCard({ program }: { program: ProgramSummary | MatchItem }) {
  const [bookmarked, setBookmarked] = useState(!!program.bookmarked);
  const match = 'score' in program ? program : null;
  const d = dday(program.applyEnd);

  async function toggle() {
    const next = !bookmarked;
    setBookmarked(next);
    try {
      await api(`/programs/${encodeURIComponent(program.id)}/bookmark`, { method: next ? 'POST' : 'DELETE' });
    } catch {
      setBookmarked(!next);
    }
  }

  return (
    <article className="card">
      <div className="card-head">
        <div className="tags">
          {program.category && <span className="tag">{program.category}</span>}
          <span className={`tag ${/^D-[0-7]$|D-Day/.test(d) ? 'urgent' : ''}`}>{d}</span>
          {match && <span className="score">{match.score}점</span>}
        </div>
        <button className="star" onClick={toggle} aria-label="관심 공고">
          {bookmarked ? '★' : '☆'}
        </button>
      </div>
      <h3>{program.title}</h3>
      <p className="muted small">
        {program.agency ?? '기관 정보 없음'} · {program.applyStart ?? '?'} ~ {program.applyEnd ?? '상시'}
      </p>
      {program.summary && <p className="summary">{program.summary}</p>}
      {match && match.reasons.length > 0 && (
        <ul className="reasons">
          {match.reasons.map((r, i) => (
            <li key={i} className={r.type}>
              <span>{ICON[r.type]}</span> {r.text}
            </li>
          ))}
        </ul>
      )}
      {program.url && (
        <a href={program.url} target="_blank" rel="noreferrer">
          공고 원문 보기 →
        </a>
      )}
    </article>
  );
}
