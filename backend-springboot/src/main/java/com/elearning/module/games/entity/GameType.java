package com.elearning.module.games.entity;

/**
 * Supported minigame modes matching {@code game_scores.game_type} and {@code learning_logs.study_mode}.
 */
public enum GameType {
    MATCH,
    BLAST,
    GEMS,
    BLOCKS;

    public String toLearningLogStudyMode() {
        return "GAME_" + name();
    }
}
