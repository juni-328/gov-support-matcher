import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { SITE } from '../site';

type Mode = 'login' | 'signup' | 'forgot';

export default function AuthPage({ onLogin }: { onLogin: (token: string) => void }) {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  function switchMode(next: Mode) {
    setMode(next);
    setError('');
    setNotice('');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'forgot') {
        const { message } = await api<{ message: string }>('/auth/password-reset/request', {
          method: 'POST',
          body: { email },
        });
        setNotice(message);
      } else {
        const { token } = await api<{ token: string }>(`/auth/${mode}`, {
          method: 'POST',
          body: mode === 'signup' ? { email, password, agree } : { email, password },
        });
        onLogin(token);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const title = { login: '로그인', signup: '회원가입', forgot: '비밀번호 재설정' }[mode];

  return (
    <div className="auth">
      <h1>{SITE.serviceName}</h1>
      <p className="muted">우리 회사에 맞는 정부지원사업을 자동으로 찾아드려요.</p>
      <form onSubmit={submit} className="card">
        <h2>{title}</h2>
        {mode === 'forgot' && (
          <p className="muted small">가입한 이메일을 입력하면 비밀번호 재설정 링크를 보내드려요.</p>
        )}
        <label>
          이메일
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        {mode !== 'forgot' && (
          <label>
            비밀번호 {mode === 'signup' && <span className="muted small">(8자 이상)</span>}
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            />
          </label>
        )}

        {mode === 'signup' && (
          <div className="consent">
            <div className="consent-box small">
              <b>[필수] 개인정보 수집·이용 동의</b>
              <ul>
                <li>항목: 이메일, 비밀번호 / (선택) 기업 정보</li>
                <li>목적: 회원 관리, 맞춤 지원사업 추천, 알림 발송</li>
                <li>보유 기간: 회원 탈퇴 시까지</li>
                <li>국외 이전: Cloudflare(미국), Resend(미국)</li>
              </ul>
              동의를 거부할 수 있으나, 거부하면 가입할 수 없습니다.
            </div>
            <label className="check">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
              <span>
                만 14세 이상이며,{' '}
                <a href="#/terms" target="_blank" rel="noreferrer">이용약관</a>과{' '}
                <a href="#/privacy" target="_blank" rel="noreferrer">개인정보처리방침</a>을 확인하고 위 수집·이용에
                동의합니다.
              </span>
            </label>
          </div>
        )}

        {error && <p className="error">{error}</p>}
        {notice && <p className="notice">{notice}</p>}
        <button type="submit" disabled={busy || (mode === 'signup' && !agree)}>
          {mode === 'login' ? '로그인' : mode === 'signup' ? '회원가입' : '재설정 링크 받기'}
        </button>

        <div className="auth-links">
          {mode === 'login' && (
            <>
              <button type="button" className="ghost" onClick={() => switchMode('signup')}>처음이신가요? 회원가입</button>
              <button type="button" className="ghost" onClick={() => switchMode('forgot')}>비밀번호를 잊으셨나요?</button>
            </>
          )}
          {mode !== 'login' && (
            <button type="button" className="ghost" onClick={() => switchMode('login')}>로그인으로 돌아가기</button>
          )}
        </div>
      </form>
      <LegalLinks />
    </div>
  );
}

export function LegalLinks() {
  return (
    <p className="muted small legal-links">
      <a href="#/terms">이용약관</a> · <a href="#/privacy"><b>개인정보처리방침</b></a>
    </p>
  );
}
