package com.elearning.module.games.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LeaderboardEntryResponse {

    private int rank;
    private Long userId;
    private String username;
    private String displayName;
    private String avatarUrl;
    private int score;
    private int timeMs;
    private int mistakesCount;
    private Instant playedAt;
    private boolean currentUser;
}
