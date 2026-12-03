import { useEffect, useState } from 'react';
import { api } from '../api';

interface Me {
  email: string;
  notifyEmail: boolean;
}

export default function AccountPage({ onDeleted }: { onDeleted: () => void }) {
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState('');

  useEffect(() => {
    api<Me>('/auth/me').then(setMe).catch((e) => setError(e.message));
  }, []);

  async function toggleNotify(notifyEmail: boolean) {
    setMe((m) => (m ? { ...m, notifyEmail } : m));
    try {
      await api('/auth/me', { method: 'PATCH', body: { notifyEmail } });
    } catch (e) {
      setMe((m) => (m ? { ...m, notifyEmail: !notifyEmail } : m));
      setError((e as Error).message);
    }
  }

  async function deleteAccount() {
    if (!confirm('정말 탈퇴할까요? 기업 정보, 관심 공고 등 모든 정보가 즉시 삭제되며 되돌릴 수 없어요.')) return;
    setError('');
    try {
      await api('/auth/me/delete', { method: 'POST', body: { password } });
      alert('탈퇴가 완료됐어요. 그동안 이용해주셔서 감사합니다.');
      onDeleted();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!me) return error ? <p className="error">{error}</p> : <p className="muted">불러오는 중…</p>;

  return (
    <section className="list">
      <div className="card">
        <h2>계정</h2>
        <p>{me.email}</p>
        <label className="check">
          <input type="checkbox" checked={me.notifyEmail} onChange={(e) => toggleNotify(e.target.checked)} />
          새 추천 공고·관심 공고 마감 알림 메일 받기
        </label>
      </div>

      <div className="card">
        <h3>회원 탈퇴</h3>
        <p className="muted small">탈퇴하면 계정, 기업 정보, 관심 공고가 모두 즉시 삭제됩니다.</p>
        {!deleting ? (
          <button className="danger" onClick={() => setDeleting(true)}>탈퇴하기</button>
        ) : (
          <div className="toolbar">
            <input type="password" placeholder="비밀번호 확인" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            <button className="danger" onClick={deleteAccount} disabled={!password}>탈퇴</button>
            <button className="ghost" onClick={() => setDeleting(false)}>취소</button>
          </div>
        )}
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
