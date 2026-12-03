import { useEffect, useState } from 'react';
import type { CompanyProfile } from '@gov/shared';
import { api, tokenStore } from './api';
import { SITE } from './site';
import AuthPage, { LegalLinks } from './pages/AuthPage';
import ProfilePage from './pages/ProfilePage';
import MatchesPage from './pages/MatchesPage';
import ProgramsPage from './pages/ProgramsPage';
import BookmarksPage from './pages/BookmarksPage';
import AccountPage from './pages/AccountPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import { PrivacyPage, TermsPage } from './pages/LegalPages';

type Tab = 'matches' | 'programs' | 'bookmarks' | 'profile' | 'account';
const TABS: [Tab, string][] = [
  ['matches', '맞춤 추천'],
  ['programs', '전체 공고'],
  ['bookmarks', '관심 공고'],
  ['profile', '기업 정보'],
  ['account', '계정'],
];

/** "#/reset?token=abc" → { path: "/reset", params } */
function readHash() {
  const [path = '/', query = ''] = window.location.hash.replace(/^#/, '').split('?');
  return { path: path || '/', params: new URLSearchParams(query) };
}

function useHashRoute() {
  const [route, setRoute] = useState(readHash);
  useEffect(() => {
    const onChange = () => {
      setRoute(readHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export default function App() {
  const route = useHashRoute();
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
      .catch(() => clearSession());
  }, [token]);

  function login(t: string) {
    tokenStore.set(t);
    setToken(t);
  }

  function clearSession() {
    tokenStore.clear();
    setToken(null);
    setCompany(undefined);
    setTab('matches');
  }

  function logout() {
    api('/auth/logout', { method: 'POST' }).catch(() => {});
    clearSession();
  }

  // 로그인 여부와 관계없이 열리는 화면
  if (route.path === '/privacy' || route.path === '/terms') {
    return (
      <div className="app">
        <header className="header">
          <h1><a href="#/">{SITE.serviceName}</a></h1>
        </header>
        <main>{route.path === '/privacy' ? <PrivacyPage /> : <TermsPage />}</main>
        <footer className="muted small"><a href="#/">← 돌아가기</a></footer>
      </div>
    );
  }

  if (route.path === '/reset') {
    return (
      <ResetPasswordPage
        token={route.params.get('token') ?? ''}
        onDone={(t) => {
          login(t);
          window.location.hash = '#/';
        }}
      />
    );
  }

  if (!token) return <AuthPage onLogin={login} />;

  return (
    <div className="app">
      <header className="header">
        <h1>{SITE.serviceName}</h1>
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
        {company === undefined && tab !== 'account' && <p className="muted">불러오는 중…</p>}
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
        {tab === 'account' && <AccountPage onDeleted={clearSession} />}
      </main>
      <footer className="muted small">
        추천 결과는 참고용입니다. 최종 지원 자격은 반드시 공고 원문을 확인하세요.
        <LegalLinks />
      </footer>
    </div>
  );
}
