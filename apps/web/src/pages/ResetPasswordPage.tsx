import { useState, type FormEvent } from 'react';
import { api } from '../api';

export default function ResetPasswordPage({ token, onDone }: { token: string; onDone: (sessionToken: string) => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError('두 비밀번호가 서로 달라요.');
    setError('');
    setBusy(true);
    try {
      const res = await api<{ token: string }>('/auth/password-reset/confirm', {
        method: 'POST',
        body: { token, password },
      });
      alert('비밀번호를 바꿨어요. 다른 기기에서는 모두 로그아웃됩니다.');
      onDone(res.token);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <form onSubmit={submit} className="card">
        <h2>새 비밀번호 설정</h2>
        <label>
          새 비밀번호 <span className="muted small">(8자 이상)</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
        </label>
        <label>
          새 비밀번호 확인
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? '변경 중…' : '비밀번호 변경'}</button>
        <a href="#/" className="small">로그인 화면으로</a>
      </form>
    </div>
  );
}
