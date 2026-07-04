-- 미리(Miri) 백엔드 SQLite 스키마 (예선 데모) · STAGE 0
-- ----------------------------------------------------------------------------
-- 원칙:
--  · enum/코드값만 저장(표시 라벨은 프론트). 점수 0~100·triage A/B/C/D 등 API 명세 정합.
--  · 모델 출력(점수·SHAP)은 ScoreService가 런타임 산출 → DB에 점수 캐시는 두지 않음
--    (배치 스냅샷은 STAGE 4의 scores.csv/intervention_tracking이 담당). 여기 DB는
--    '사람이 만든 상태'(동의·상담신청·개입승인·감사로그·상담기록)와 마스터를 보관한다.
--  · 모든 DDL은 idempotent(CREATE TABLE IF NOT EXISTS) → init_db 반복 안전.
--  · 복잡한 중첩 구조(상품 자격요건, 상담기록 finance 스냅샷)는 JSON 텍스트 컬럼으로.
-- ============================================================================

-- ① 차주 마스터 ---------------------------------------------------------------
--   heroes_profile.csv(김설빈) 정합. 점수/등급은 런타임 산출이라 보관하지 않음.
CREATE TABLE IF NOT EXISTS borrowers (
    borrower_id        TEXT PRIMARY KEY,          -- B-HERO-001
    business_name      TEXT NOT NULL,             -- 정읍 한식당
    borrower_name      TEXT,                      -- 박진철 (사장)
    masked_business_no TEXT,                       -- 402-**-****
    food_subtype       TEXT,                       -- 한식
    city               TEXT,                       -- 정읍시
    province           TEXT,                       -- 전라북도
    address            TEXT,
    opened_at          TEXT,                       -- ISO date
    biz_age_years      REAL,
    rm_id              TEXT,                       -- RM-001
    rm_name            TEXT,                       -- 최연준
    scenario_tag       TEXT,                       -- pandemic_survivor_cash_crunch
    status             TEXT NOT NULL DEFAULT 'new' -- new|confirmed|preparing|done|reopen
);

-- ② 동의 (거버넌스, STAGE 6) ---------------------------------------------------
--   consents.csv 정합. (borrower_id, consent_scope, consent_name) 단위로 관리.
CREATE TABLE IF NOT EXISTS consents (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    borrower_id       TEXT NOT NULL REFERENCES borrowers(borrower_id),
    consent_scope     TEXT NOT NULL,              -- terms|data|opt ...
    consent_name      TEXT NOT NULL,              -- 서비스 이용약관 ...
    required          INTEGER NOT NULL DEFAULT 0, -- bool(0/1)
    granted           INTEGER NOT NULL DEFAULT 0, -- bool(0/1)
    updated_at        TEXT,                        -- ISO datetime
    source_screen     TEXT,
    withdrawal_policy TEXT,
    UNIQUE (borrower_id, consent_scope, consent_name)
);

-- ③ 감사로그 (거버넌스) -------------------------------------------------------
--   audit_log.csv 정합. 누가·언제·왜 데이터/도구에 접근했는지 append-only.
CREATE TABLE IF NOT EXISTS audit_log (
    log_id            TEXT PRIMARY KEY,           -- 외부 생성 id 허용
    created_at        TEXT NOT NULL,
    actor_role        TEXT,                        -- rm|customer|system
    actor_id          TEXT,
    actor_name        TEXT,
    borrower_id       TEXT,
    action            TEXT NOT NULL,
    purpose           TEXT,
    related_screen    TEXT,
    validation_result TEXT,                        -- L1 검증 결과
    case_status       TEXT,
    data_used         TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_borrower ON audit_log(borrower_id);
CREATE INDEX IF NOT EXISTS idx_audit_created  ON audit_log(created_at);

-- ④ 개입 케이스 (검증/개선, STAGE 4·5) ----------------------------------------
--   intervention_cases.csv 정합. before/after 점수는 build_scores 실점수 병합본.
CREATE TABLE IF NOT EXISTS intervention_cases (
    intervention_id       TEXT PRIMARY KEY,        -- INT-001
    borrower_id           TEXT NOT NULL REFERENCES borrowers(borrower_id),
    intervention_type     TEXT,                    -- 부담완화 상담 ...
    recommended_product_id TEXT,                   -- loan119_private_business_2026
    intervention_at       TEXT,
    approved_by_rm        INTEGER DEFAULT 0,       -- HITL 승인 여부(bool)
    rm_id                 TEXT,
    rm_name               TEXT,
    outcome_status        TEXT,                    -- partial_recovery|better|worse ...
    next_action           TEXT,
    score_merge_status    TEXT,                    -- merged|pending
    before_score_12m      REAL,                    -- 0~1 (모델 축)
    after_score_12m       REAL,
    delta_score_12m       REAL,
    score_note            TEXT
);
CREATE INDEX IF NOT EXISTS idx_intv_borrower ON intervention_cases(borrower_id);

-- ⑤ 상품 카탈로그 (행동, STAGE 2 매칭/RAG) ------------------------------------
--   products.json(21종) 정합. 필터용 핵심 컬럼 + 자격/정책 등 중첩구조는 raw_json.
CREATE TABLE IF NOT EXISTS products (
    product_id      TEXT PRIMARY KEY,              -- semas_general_management_2026
    name            TEXT NOT NULL,
    source          TEXT,                           -- 소진공 ...
    product_type    TEXT,                           -- 정책융자|만기연장|재기지원 ...
    debt_category   TEXT,                           -- conditional_debt ...
    fund_purpose    TEXT,                           -- JSON array (["운전자금"])
    raw_json        TEXT NOT NULL                   -- 원본 상품 객체 전체(자격/정책/URL 등)
);

-- ⑥ 고객앱 상담신청 (고객→직원 연결, API ⑤/③) --------------------------------
--   care-data APP_REQUESTS / 고객 POST /api/customer/consult → 직원 GET app-requests.
CREATE TABLE IF NOT EXISTS app_requests (
    id              TEXT PRIMARY KEY,              -- REQ-20260610-001
    borrower_id     TEXT REFERENCES borrowers(borrower_id),
    purpose         TEXT,                           -- 상환조정|정책자금|비용점검 ...
    method          TEXT,                           -- 전화|지점|비대면
    time_pref       TEXT,                           -- 내일 오전 ...
    topic           TEXT,
    msg             TEXT,
    status          TEXT NOT NULL DEFAULT 'received', -- received|assigned|done
    created_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_appreq_status ON app_requests(status);

-- ⑦ 상담준비/기록 (직원 행동·기록, API ⑥) ------------------------------------
--   localStorage 'miri_prep_records_v7' 승격. finance[]는 저장시점 스냅샷(조건 동결).
CREATE TABLE IF NOT EXISTS prep_records (
    id            TEXT PRIMARY KEY,                -- rec_park_1781050000000
    case_id       TEXT NOT NULL,                   -- = borrower_id
    snapshot_json TEXT NOT NULL,                   -- name/grade/score/reasons/finance/script/draft 등 전체
    memo          TEXT DEFAULT '',
    status        TEXT NOT NULL DEFAULT 'ready',   -- ready|done
    completed_at  INTEGER                          -- epoch ms
);
CREATE INDEX IF NOT EXISTS idx_prep_case ON prep_records(case_id);

-- ⑧ 재학습 이력 (개선, STAGE 5 · ★뼈대) -------------------------------------
--   재학습 배관의 '배관(seam)' 증거. 재학습 1회 = 1행(언제·어떤 데이터소스·표본수·AUC).
--   ⚠️ 예선은 합성 스냅샷 → AUC는 메커니즘 시연값이지 '개선 실증'이 아님(over-claim 금지).
--   본선 실데이터 연결 시 같은 배관으로 자동 누적(AUC 전후 추세 = 검증뷰 ⑦ kpi.auc 연결).
CREATE TABLE IF NOT EXISTS model_runs (
    run_id        TEXT PRIMARY KEY,                -- RUN-<ts>-<short>
    created_at    TEXT NOT NULL,                   -- ISO datetime
    data_source   TEXT NOT NULL,                   -- fixed|real (DataSource seam 식별)
    n_samples     INTEGER,                         -- 학습 표본 수
    n_folds       INTEGER,                         -- CV fold 수
    auc_3m        REAL,
    auc_6m        REAL,
    auc_12m       REAL,                            -- 대표 AUC(검증뷰 kpi.auc와 동일 호라이즌)
    saved_to      TEXT,                            -- 아티팩트 저장 경로(미저장=NULL, dry-run)
    note          TEXT
);
CREATE INDEX IF NOT EXISTS idx_modelruns_created ON model_runs(created_at);

-- ⑨ 챗봇 대화 이력 (STAGE 3 멀티턴) --------------------------------------------
--   고객 AI 도우미 멀티턴 — answer_question이 message_history 왕복에 사용. 한 턴 = 한 행
--   (pydantic-ai new_messages_json 원본). 누수검증 통과한 '클린 턴'만 저장(정보차단벽).
--   비영속 대화 스크래치 성격 → 점수·상태 아님(모델 내부값 저장 금지 원칙과 무관, 발화·응답만).
CREATE TABLE IF NOT EXISTS chat_messages (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id    TEXT NOT NULL,                 -- 클라이언트 생성 대화 세션 id
    borrower_id   TEXT,                          -- 교차 차주 이력 혼입 차단용(로드 필터)
    messages_json TEXT NOT NULL,                 -- result.new_messages_json() 한 턴분(JSON 배열)
    created_at    TEXT NOT NULL                  -- ISO datetime(UTC)
);
CREATE INDEX IF NOT EXISTS idx_chat_session ON chat_messages(session_id, id);
