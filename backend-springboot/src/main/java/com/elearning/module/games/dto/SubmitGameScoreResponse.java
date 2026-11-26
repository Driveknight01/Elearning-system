package com.elearning.module.games.dto;

import com.elearning.module.games.entity.GameType;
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
public class SubmitGameScoreResponse {

    private Long scoreId;
    private Long setId;
    private GameType gameType;
    private int score;
    private int timeMs;
    private int mistakesCount;
    private boolean personalBest;
    private int loggedMistakesCount;
    private Instant playedAt;
}
