import { useEffect, useState } from 'react';
import type { CompanyProfile } from '@gov/shared';
import { api, tokenStore } from './api';
import AuthPage from './pages/AuthPage';
import ProfilePage from './pages/ProfilePage';
import MatchesPage from './pages/MatchesPage';
import ProgramsPage from './pages/ProgramsPage';
import BookmarksPage from './pages/BookmarksPage';

type Tab = 'matches' | 'programs' | 'bookmarks' | 'profile';
const TABS: [Tab, string][] = [
  ['matches', '맞춤 추천'],
  ['programs', '전체 공고'],
  ['bookmarks', '관심 공고'],
  ['profile', '기업 정보'],
];

export default function App() {
  const [token, setToken] = useState(tokenStore.get());
  const [tab, setTab] = useState<Tab>('matches');
  const [company, setCompany] = useState<CompanyProfile | null | undefined>(undefined);

  useEffect(() => {
    if (!token) return;
    api<{ company: CompanyProfile | null }>('/companies/me')
      .then(({ company }) => {
        setCompany(company);
        if (!company) setTab('profile');
      })
      .catch(() => logout());
  }, [token]);

  function logout() {
    api('/auth/logout', { method: 'POST' }).catch(() => {});
    tokenStore.clear();
    setToken(null);
    setCompany(undefined);
  }

  if (!token) {
    return (
      <AuthPage
        onLogin={(t) => {
          tokenStore.set(t);
          setToken(t);
        }}
      />
    );
  }

  return (
    <div className="app">
      <header className="header">
        <h1>지원사업 매칭</h1>
        <nav>
          {TABS.map(([key, label]) => (
            <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
          <button className="ghost" onClick={logout}>로그아웃</button>
        </nav>
      </header>
      <main>
        {company === undefined && <p className="muted">불러오는 중…</p>}
        {company !== undefined && tab === 'matches' &&
          (company ? <MatchesPage /> : <p>먼저 기업 정보를 입력해주세요.</p>)}
        {tab === 'programs' && <ProgramsPage />}
        {tab === 'bookmarks' && <BookmarksPage />}
        {company !== undefined && tab === 'profile' && (
          <ProfilePage
            initial={company}
            onSaved={(c) => {
              setCompany(c);
              setTab('matches');
            }}
          />
        )}
      </main>
      <footer className="muted small">
        추천 결과는 참고용입니다. 최종 지원 자격은 반드시 공고 원문을 확인하세요.
      </footer>
    </div>
  );
}
