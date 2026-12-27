package com.elearning.module.games.entity;

/**
 * Supported real-time multiplayer modes persisted in {@code live_game_rooms.game_mode}.
 */
public enum LiveGameMode {
    /**
     * Individual speed-quiz battle (Quizlet Live Individuals).
     */
    CLASSIC_LIVE,

    /**
     * Random-team collaborative speed-quiz battle (Quizlet Live Teams).
     */
    TEAM_LIVE,

    /**
     * Head-to-head real-time Match card race (1v1 Match Race).
     */
    MATCH_RACE_1V1,

    /**
     * Real-time multiplayer Blast asteroid shooter (groups of up to 4, first-to-blast scores).
     */
    BLAST_LIVE
}
