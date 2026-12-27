package com.elearning.module.games.dto;

import com.elearning.module.assessment.dto.PromptSide;
import com.elearning.module.games.entity.LiveGameMode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Payload for updating a WAITING Live Game room's options in-place (keeping the same room & PIN code).
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateLiveRoomOptionsRequest {

    private LiveGameMode gameMode;

    private PromptSide promptSide;

    @Min(value = 2, message = "Mốc thắng tối thiểu là 2 câu")
    @Max(value = 30, message = "Mốc thắng tối đa là 30 câu")
    private Integer targetCorrectCount;

    private Boolean resetOnWrong;

    private Long setId;

    private String shareToken;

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
