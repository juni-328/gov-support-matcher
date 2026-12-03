-- 개인정보 수집·이용 및 이용약관 동의 기록
ALTER TABLE users ADD COLUMN consent_version TEXT;
ALTER TABLE users ADD COLUMN consent_at TEXT;
