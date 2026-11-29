package com.elearning.module.games.live;

import com.elearning.module.assessment.dto.PromptSide;
import com.elearning.module.games.dto.LiveAttemptReviewResponse;
import com.elearning.module.games.entity.LiveGameMode;
import com.elearning.module.games.entity.LiveRoomStatus;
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
 * In-memory live game room state stored in {@link LiveRoomManager}'s {@code ConcurrentHashMap}.
 * Synchronize on this instance for atomic state transitions across concurrent STOMP frames.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveRoomState {

    private Long roomId;
    private String pinCode;
    private Long hostId;
    private String hostName;
    private Long setId;
    private String setTitle;
    private Long classId;
    private LiveGameMode gameMode;

    @Builder.Default
    private LiveRoomStatus status = LiveRoomStatus.WAITING;

    @Builder.Default
    private PromptSide promptSide = PromptSide.TERM;

    @Builder.Default
    private int questionCount = 12;

    @Builder.Default
    private int targetCorrectCount = 12;

    @Builder.Default
    private boolean resetOnWrong = true;

    @Builder.Default
    private int timePerQuestionSec = 20;

    @Builder.Default
    private int pairCount = 6;

    @Builder.Default
    private int teamSize = 2;

    @Builder.Default
    private int maxPlayers = 50;

    private Instant createdAt;
    private Instant startedAt;
    private Instant endedAt;

    @Builder.Default
    private boolean persisted = false;

    @Builder.Default
    private boolean teamLobbyOpen = false;

    @Builder.Default
    private String teamAssignmentMode = "RANDOM";

    @Builder.Default
    private String mascotTheme = "ANIMALS";

    @Builder.Default
    private String asteroidSpeed = "NORMAL";

    @Builder.Default
    private int numberOfAnswers = 4;

    @Builder.Default
    private int gameDurationSec = 60;

    @Builder.Default
    private boolean playerAudio = true;

    @Builder.Default
    private boolean hiddenCards = false;

    @Builder.Default
    private int numberOfRounds = 1;

    private Integer numberOfWinners;

    @Builder.Default
    private Map<String, LivePlayerState> players = new LinkedHashMap<>();

    @Builder.Default
    private Map<String, LiveTeamState> teams = new LinkedHashMap<>();

    @Builder.Default
    private Map<Long, Integer> correctCardCounts = new LinkedHashMap<>();

    @Builder.Default
    private Map<Long, Integer> missedCardCounts = new LinkedHashMap<>();

    @Builder.Default
    private List<LiveAttemptReviewResponse> attemptReviews = new ArrayList<>();

    @Builder.Default
    private List<LiveQuestionItem> questions = new ArrayList<>();

    @Builder.Default
    private List<LiveMatchPairItem> matchBoard = new ArrayList<>();

    private String winnerName;
    private String winnerTeamName;

    public int getTotalItems() {
        if (gameMode == LiveGameMode.MATCH_RACE_1V1) {
            if (numberOfRounds > 1) {
                return Math.max(1, pairCount) * numberOfRounds;
            }
            return matchBoard.isEmpty() ? pairCount : matchBoard.size();
        }
        return targetCorrectCount > 0 ? targetCorrectCount : questionCount;
    }
}
