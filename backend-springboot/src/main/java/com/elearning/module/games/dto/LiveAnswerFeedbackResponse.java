package com.elearning.module.games.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveAnswerFeedbackResponse {

    private String participantId;
    private String nickname;
    private String teamName;
    private boolean correct;
    private boolean progressReset;
    private int currentProgress;
    private int targetCorrectCount;
    private int pointsEarned;
    private int totalScore;
    private int streak;
    private String prompt;
    private Integer selectedOptionIndex;
    private String selectedAnswer;
    private String correctAnswer;
    private String answeredByNickname;
    private int answeredCount;
    private int totalItems;
    private double progressPercent;
    private int effectiveTimeMs;
    private int penaltyMs;
    private boolean finished;
    private LiveCurrentQuestionResponse nextQuestion;
    private List<LiveParticipantResponse> leaderboard;
    private List<LiveTeamStandingResponse> teamStandings;
}
