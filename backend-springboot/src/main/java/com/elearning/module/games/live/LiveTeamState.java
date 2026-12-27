package com.elearning.module.games.live;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Mutable in-memory progress of a team in {@code TEAM_LIVE}.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveTeamState {

    private String teamName;

    @Builder.Default
    private int teamIndex = 0;

    @Builder.Default
    private int maxSlots = 4;

    @Builder.Default
    private int progress = 0;

    @Builder.Default
    private int score = 0;

    @Builder.Default
    private int correctCount = 0;

    @Builder.Default
    private int wrongCount = 0;

    @Builder.Default
    private int roundNumber = 0;

    private Long lastCardId;

    @Builder.Default
    private boolean finished = false;

    private Instant finishedAt;

    private LiveTeamQuestionState currentQuestion;

    @Builder.Default
    private List<String> memberParticipantIds = new ArrayList<>();

    /**
     * Quizlet Live Elimination Pool: each teammate's currently visible answer card IDs (up to 4 each, disjoint).
     */
    @Builder.Default
    private Map<String, List<Long>> handCardIdsByParticipant = new LinkedHashMap<>();

    /**
     * Remaining card IDs in this team's match pool waiting to refill slots as answers are eliminated.
     */
    @Builder.Default
    private List<Long> reserveCardIds = new ArrayList<>();

    /**
     * BLAST_LIVE: Currently floating asteroid card IDs by slot index (only the blasted slot is replaced each round).
     */
    @Builder.Default
    private List<Long> activeBoardCardIds = new ArrayList<>();
}
