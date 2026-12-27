package com.elearning.module.games.live;

/**
 * Real-time STOMP broadcast event types emitted on {@code /topic/room/{pinCode}}.
 */
public enum LiveEventType {
    PLAYER_JOINED,
    PLAYER_LEFT,
    ROOM_UPDATED,
    TEAMS_SHUFFLED,
    GAME_START,
    QUESTION_ASSIGNED,
    SCORE_UPDATE,
    PROGRESS_UPDATE,
    PLAYER_FINISHED,
    GAME_OVER,
    ROOM_ERROR
}
