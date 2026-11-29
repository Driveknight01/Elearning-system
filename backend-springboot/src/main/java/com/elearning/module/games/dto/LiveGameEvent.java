package com.elearning.module.games.dto;

import com.elearning.module.games.entity.LiveGameMode;
import com.elearning.module.games.entity.LiveRoomStatus;
import com.elearning.module.games.live.LiveEventType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Unified STOMP broadcast envelope emitted on {@code /topic/room/{pinCode}}.
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveGameEvent<T> {

    private LiveEventType type;
    private String pinCode;
    private LiveGameMode gameMode;
    private LiveRoomStatus status;
    private Instant timestamp;
    private T payload;

    public static <T> LiveGameEvent<T> of(
            LiveEventType type,
            String pinCode,
            LiveGameMode gameMode,
            LiveRoomStatus status,
            T payload
    ) {
        return LiveGameEvent.<T>builder()
                .type(type)
                .pinCode(pinCode)
                .gameMode(gameMode)
                .status(status)
                .timestamp(Instant.now())
                .payload(payload)
                .build();
    }
}
