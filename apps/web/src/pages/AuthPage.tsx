import { useState, type FormEvent } from 'react';
import { api } from '../api';

export default function AuthPage({ onLogin }: { onLogin: (token: string) => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { token } = await api<{ token: string }>(`/auth/${mode}`, {
        method: 'POST',
        body: { email, password },
      });
      onLogin(token);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <h1>지원사업 매칭</h1>
      <p className="muted">우리 회사에 맞는 정부지원사업을 자동으로 찾아드려요.</p>
      <form onSubmit={submit} className="card">
        <label>
          이메일
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          비밀번호 {mode === 'signup' && <span className="muted small">(8자 이상)</span>}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={busy}>{mode === 'login' ? '로그인' : '회원가입'}</button>
        <button type="button" className="ghost" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
          {mode === 'login' ? '처음이신가요? 회원가입' : '이미 계정이 있어요'}
        </button>
      </form>
    </div>
  );
}
