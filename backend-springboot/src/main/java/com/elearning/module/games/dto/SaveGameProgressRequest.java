package com.elearning.module.games.dto;

import com.elearning.module.games.entity.GameType;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.Map;

@Data
public class SaveGameProgressRequest {

    @NotNull(message = "setId không được để trống")
    private Long setId;

    @NotNull(message = "gameType không được để trống")
    private GameType gameType;

    @NotNull(message = "state không được để trống")
    private Map<String, Object> state;
}
