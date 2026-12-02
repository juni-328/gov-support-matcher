-- 로컬 개발용 예시 데이터 (실제 공고가 아닙니다)
INSERT OR REPLACE INTO programs (id, source, source_id, title, agency, category, summary, apply_start, apply_end, url) VALUES
('sample:1', 'sample', '1', '[예시] 청년 예비창업자 사업화 지원', '예시기관', '창업', '만 39세 이하 예비창업자 대상 사업화 자금 지원', '2026-11-01', '2027-01-31', 'https://example.com/1'),
('sample:2', 'sample', '2', '[예시] 서울 소재 중소기업 수출바우처', '예시기관', '수출', '서울 소재 업력 7년 미만 기업 해외 마케팅 지원', '2026-11-15', '2026-12-20', 'https://example.com/2'),
('sample:3', 'sample', '3', '[예시] 벤처기업 R&D 기술개발 지원', '예시기관', '기술', '벤처기업 인증 보유 기업 대상 기술개발 과제', '2026-12-01', '2027-02-28', 'https://example.com/3'),
('sample:4', 'sample', '4', '[예시] 소상공인 경영안정 자금', '예시기관', '금융', '상시근로자 5인 이하 소상공인 저금리 융자', NULL, NULL, 'https://example.com/4'),
('sample:5', 'sample', '5', '[예시] IT 스타트업 인력 채용 지원', '예시기관', '인력', '소프트웨어 업종 업력 3년 미만 기업 채용 인건비 지원', '2026-11-20', '2026-12-09', 'https://example.com/5');

INSERT OR REPLACE INTO program_criteria (program_id, regions, industries, min_years, max_years, max_employees, max_revenue, ceo_max_age, required_certs, biz_types) VALUES
('sample:1', '["전국"]', NULL, NULL, NULL, NULL, NULL, 39, NULL, '["예비창업"]'),
('sample:2', '["서울"]', NULL, NULL, 7, NULL, NULL, NULL, NULL, '["개인","법인"]'),
('sample:3', NULL, NULL, NULL, NULL, NULL, NULL, NULL, '["벤처기업"]', '["법인"]'),
('sample:4', NULL, NULL, NULL, NULL, 5, NULL, NULL, NULL, '["개인","법인"]'),
('sample:5', NULL, '["J58","J62","J63"]', NULL, 3, NULL, NULL, NULL, NULL, NULL);
