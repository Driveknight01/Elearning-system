-- ============================================================================
-- V4: Lưu trữ bền vững phiên "Học cùng bạn bè" (Study with Friends) & Checkpoint
-- DBMS: PostgreSQL 16+
-- ============================================================================

-- 35. Phiên hoạt động Học cùng bạn bè (Friends Activities)
CREATE TABLE friends_activities (
    session_id  VARCHAR(64) PRIMARY KEY,
    set_id      BIGINT NULL,
    share_token VARCHAR(64) NULL,
    set_title   VARCHAR(255) NOT NULL DEFAULT '',
    card_count  INT NOT NULL DEFAULT 0,
    mode_key    VARCHAR(32) NOT NULL DEFAULT 'learn',
    mode_title  VARCHAR(100) NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at  TIMESTAMPTZ NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_friends_activities_set_id
        FOREIGN KEY (set_id) REFERENCES flashcard_sets(id) ON DELETE SET NULL
);

-- 36. Thành viên & tiến độ / checkpoint học dở trong từng phiên Học cùng bạn bè
CREATE TABLE friends_activity_participants (
    session_id       VARCHAR(64) NOT NULL,
    participant_id   VARCHAR(100) NOT NULL,
    user_id          BIGINT NULL,
    name             VARCHAR(150) NOT NULL DEFAULT 'Bạn học',
    avatar_url       TEXT NULL,
    is_host          BOOLEAN NOT NULL DEFAULT FALSE,
    status           VARCHAR(20) NOT NULL DEFAULT 'studying',
    progress_pct     INT NOT NULL DEFAULT 0,
    accuracy_pct     INT NULL,
    score            INT NULL,
    time_ms          BIGINT NULL,
    missed_card_ids  JSONB NOT NULL DEFAULT '[]'::jsonb,
    known_card_ids   JSONB NOT NULL DEFAULT '[]'::jsonb,
    checkpoint_state JSONB NULL,
    is_active        BOOLEAN NOT NULL DEFAULT TRUE,
    joined_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (session_id, participant_id),
    CONSTRAINT fk_fap_session_id
        FOREIGN KEY (session_id) REFERENCES friends_activities(session_id) ON DELETE CASCADE,
    CONSTRAINT fk_fap_user_id
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_friends_activities_created_at
    ON friends_activities (created_at DESC);

CREATE INDEX idx_friends_activity_participants_participant_id
    ON friends_activity_participants (participant_id);

CREATE INDEX idx_friends_activity_participants_user_id
    ON friends_activity_participants (user_id);
