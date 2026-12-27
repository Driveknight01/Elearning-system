-- ============================================================================
-- V5: Lưu trữ bền vững tiến trình chơi dở các Minigame (BLOCKS, GEMS, ...)
-- DBMS: PostgreSQL 16+
-- ============================================================================

CREATE TABLE game_progress (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL,
    set_id      BIGINT NOT NULL,
    game_type   VARCHAR(20) NOT NULL,
    state_json  JSONB NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_game_progress_user_id
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_game_progress_set_id
        FOREIGN KEY (set_id) REFERENCES flashcard_sets(id) ON DELETE CASCADE,
    CONSTRAINT uq_game_progress_user_set_type
        UNIQUE (user_id, set_id, game_type)
);

CREATE INDEX idx_game_progress_user_set
    ON game_progress (user_id, set_id);
