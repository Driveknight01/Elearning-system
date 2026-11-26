package com.elearning.module.games.dto;

import com.elearning.module.games.entity.GameType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SubmitGameScoreRequest {

    @NotNull(message = "setId không được để trống")
    private Long setId;

    @NotNull(message = "gameType không được để trống")
    private GameType gameType;

    @NotNull(message = "score không được để trống")
    @Min(value = 0, message = "score phải lớn hơn hoặc bằng 0")
    private Integer score;

    @NotNull(message = "timeMs không được để trống")
    @Min(value = 1, message = "timeMs phải lớn hơn 0")
    private Integer timeMs;

    @Min(value = 0, message = "mistakesCount phải lớn hơn hoặc bằng 0")
    private Integer mistakesCount;

    private List<Long> wrongCardIds;

    private String shareToken;
}
