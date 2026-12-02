-- 사용자
CREATE TABLE users (
  id            TEXT PRIMARY KEY,
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  notify_email  INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 기업 프로필 (사용자당 1개)
CREATE TABLE companies (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name            TEXT NOT NULL DEFAULT '',
  biz_type        TEXT NOT NULL,            -- 예비창업 / 개인 / 법인
  industry_code   TEXT,                     -- 한국표준산업분류
  region          TEXT NOT NULL,            -- 시도명
  founded_date    TEXT,                     -- YYYY-MM-DD
  employees       INTEGER,
  revenue         INTEGER,                  -- 만원
  ceo_birth_year  INTEGER,
  certifications  TEXT NOT NULL DEFAULT '[]', -- JSON 배열
  interests       TEXT NOT NULL DEFAULT '[]', -- JSON 배열 (관심 분야)
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 지원사업 공고 (id = "{source}:{source_id}")
CREATE TABLE programs (
  id          TEXT PRIMARY KEY,
  source      TEXT NOT NULL,
  source_id   TEXT NOT NULL,
  title       TEXT NOT NULL,
  agency      TEXT,
  category    TEXT,
  summary     TEXT,
  apply_start TEXT,                       -- YYYY-MM-DD
  apply_end   TEXT,                       -- YYYY-MM-DD, NULL = 상시
  url         TEXT,
  raw_json    TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (source, source_id)
);
CREATE INDEX idx_programs_apply_end ON programs(apply_end);
CREATE INDEX idx_programs_category ON programs(category);

-- 공고별 지원 자격 (NULL = 조건 없음 또는 미확인)
CREATE TABLE program_criteria (
  program_id     TEXT PRIMARY KEY REFERENCES programs(id) ON DELETE CASCADE,
  regions        TEXT,     -- JSON 배열, ["전국"] 또는 NULL = 전국
  industries     TEXT,     -- JSON 배열, 산업분류 코드 접두어
  min_years      INTEGER,  -- 업력 이상
  max_years      INTEGER,  -- 업력 미만
  max_employees  INTEGER,  -- 이하
  max_revenue    INTEGER,  -- 이하, 만원
  ceo_max_age    INTEGER,  -- 이하
  required_certs TEXT,     -- JSON 배열
  biz_types      TEXT      -- JSON 배열
);

-- 매칭 결과
CREATE TABLE matches (
  company_id  TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  program_id  TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  score       INTEGER NOT NULL,
  reasons     TEXT NOT NULL DEFAULT '[]',
  notified    INTEGER NOT NULL DEFAULT 0,
  stale       INTEGER NOT NULL DEFAULT 0,  -- 재계산 시 사용
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (company_id, program_id)
);
CREATE INDEX idx_matches_notified ON matches(notified);

-- 즐겨찾기
CREATE TABLE bookmarks (
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, program_id)
);

-- 수집 로그
CREATE TABLE sync_logs (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  source   TEXT NOT NULL,
  fetched  INTEGER NOT NULL DEFAULT 0,
  status   TEXT NOT NULL,
  message  TEXT,
  ran_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
