package com.elearning.module.games.dto;

import com.elearning.module.games.entity.LiveGameMode;
import com.elearning.module.games.entity.LiveRoomStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveRoomHistoryItemResponse {

    private Long roomId;
    private String pinCode;
    private Long setId;
    private String setTitle;
    private LiveGameMode gameMode;
    private LiveRoomStatus status;
    private int participantCount;
    private Instant createdAt;
    private Instant startedAt;
    private Instant endedAt;
}
