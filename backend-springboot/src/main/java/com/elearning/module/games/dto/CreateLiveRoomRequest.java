package com.elearning.module.games.dto;

import com.elearning.module.assessment.dto.PromptSide;
import com.elearning.module.games.entity.LiveGameMode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateLiveRoomRequest {

    @NotNull(message = "setId không được để trống")
    private Long setId;

    @NotNull(message = "gameMode không được để trống")
    private LiveGameMode gameMode;

    private Long classId;

    private String shareToken;

    @Builder.Default
    private PromptSide promptSide = PromptSide.TERM;

    @Min(value = 2, message = "Số câu hỏi mục tiêu tối thiểu là 2")
    @Max(value = 30, message = "Số câu hỏi mục tiêu tối đa là 30")
    private Integer questionCount;

    /**
     * Target number of correct answers to win Classic Live / Team Live (Quizlet default = 12).
     * Falls back to {@code questionCount} if omitted.
     */
    @Min(value = 2, message = "Mốc thắng tối thiểu là 2 câu")
    @Max(value = 30, message = "Mốc thắng tối đa là 30 câu")
    private Integer targetCorrectCount;

    /**
     * Quizlet Classic Live rule:
     * {@code true} (default) = 1 wrong answer resets progress to 0;
     * {@code false} = wrong answer keeps current progress bar intact.
     */
    @Builder.Default
    private Boolean resetOnWrong = true;

    @Min(value = 5, message = "Thời gian mỗi câu tối thiểu 5 giây")
    @Max(value = 60, message = "Thời gian mỗi câu tối đa 60 giây")
    private Integer timePerQuestionSec;

    @Min(value = 3, message = "Số cặp ghép tối thiểu là 3")
    @Max(value = 8, message = "Số cặp ghép tối đa là 8")
    private Integer pairCount;

    @Min(value = 2, message = "Kích thước đội tối thiểu là 2")
    @Max(value = 6, message = "Kích thước đội tối đa là 6")
    private Integer teamSize;

    @Min(value = 2, message = "Số người chơi tối thiểu là 2")
    @Max(value = 100, message = "Số người chơi tối đa là 100")
    private Integer maxPlayers;

    private String mascotTheme;

    private String asteroidSpeed;

    @Min(value = 3, message = "Số lượng đáp án tối thiểu là 3")
    @Max(value = 6, message = "Số lượng đáp án tối đa là 6")
    private Integer numberOfAnswers;

    @Min(value = 30, message = "Thời lượng trò chơi tối thiểu là 30 giây")
    @Max(value = 300, message = "Thời lượng trò chơi tối đa là 300 giây")
    private Integer gameDurationSec;

    private Boolean playerAudio;

    private Boolean hiddenCards;

    @Min(value = 1, message = "Số vòng chơi tối thiểu là 1")
    @Max(value = 5, message = "Số vòng chơi tối đa là 5")
    private Integer numberOfRounds;

    @Min(value = 1, message = "Số người chiến thắng tối thiểu là 1")
    @Max(value = 10, message = "Số người chiến thắng tối đa là 10")
    private Integer numberOfWinners;
}
