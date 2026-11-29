package com.elearning.module.games.dto;

import com.elearning.module.assessment.dto.PromptSide;
import com.elearning.module.games.entity.LiveGameMode;
import com.elearning.module.games.entity.LiveRoomStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveRoomStateResponse {

    private Long roomId;
    private String pinCode;
    private Long setId;
    private String setTitle;
    private Long hostId;
    private String hostName;
    private Long classId;
    private LiveGameMode gameMode;
    private LiveRoomStatus status;
    private String wsEndpoint;
    private String topicDestination;
    private int questionCount;
    private int targetCorrectCount;
    private boolean resetOnWrong;
    private int timePerQuestionSec;
    private int pairCount;
    private int teamSize;
    private int maxPlayers;
    private int participantCount;
    private boolean teamLobbyOpen;
    private String teamAssignmentMode;
    private String mascotTheme;
    private PromptSide promptSide;
    private String asteroidSpeed;
    private int numberOfAnswers;
    private int gameDurationSec;
    private boolean playerAudio;
    private boolean hiddenCards;
    private int numberOfRounds;
    private Integer numberOfWinners;
    private String winnerName;
    private String winnerTeamName;
    private List<LiveParticipantResponse> participants;
    private List<LiveTeamStandingResponse> teamStandings;
    private List<LiveQuestionPublicDto> questions;
    private List<LiveMatchPairDto> matchBoard;
    private List<LiveMissedCardResponse> mostMissedCards;
    private List<LiveCardStatResponse> cardStats;
    private List<LiveAttemptReviewResponse> attemptReviews;
    private Instant createdAt;
    private Instant startedAt;
    private Instant endedAt;
}
