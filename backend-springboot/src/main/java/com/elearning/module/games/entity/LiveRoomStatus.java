package com.elearning.module.games.entity;

/**
 * Lifecycle status of a real-time multiplayer room persisted in {@code live_game_rooms.status}.
 */
public enum LiveRoomStatus {
    WAITING,
    IN_PROGRESS,
    FINISHED
}
