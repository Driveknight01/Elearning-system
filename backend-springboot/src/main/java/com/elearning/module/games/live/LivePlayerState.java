package com.elearning.module.games.live;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Mutable in-memory state of a single participant in an active Live Game room.
 * All mutations must be guarded by the owning {@link LiveRoomState} monitor.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LivePlayerState {

    private String participantId;
    private Long userId;
    private String nickname;
    private String avatarUrl;
    private String teamName;
    private String sessionId;

    @Builder.Default
    private int score = 0;

    @Builder.Default
    private int currentProgress = 0;

    @Builder.Default
    private int roundNumber = 0;

    private Long lastCardId;

    private LiveQuestionItem currentQuestion;

    @Builder.Default
    private int correctCount = 0;

    @Builder.Default
    private int answeredCount = 0;

    @Builder.Default
    private int streak = 0;

    @Builder.Default
    private int maxStreak = 0;

    @Builder.Default
    private int totalResponseTimeMs = 0;

    @Builder.Default
    private int penaltyMs = 0;

    @Builder.Default
    private int mistakesCount = 0;

    @Builder.Default
    private boolean finished = false;

    @Builder.Default
    private boolean connected = true;

    private Instant joinedAt;
    private Instant finishedAt;

    @Builder.Default
    private Set<Integer> answeredQuestionIndexes = new HashSet<>();

    @Builder.Default
    private Set<Long> clearedCardIds = new HashSet<>();

    @Builder.Default
    private List<Long> correctCardIds = new ArrayList<>();

    @Builder.Default
    private List<Long> wrongCardIds = new ArrayList<>();

    public int getEffectiveTimeMs() {
        return totalResponseTimeMs + penaltyMs;
    }
}
