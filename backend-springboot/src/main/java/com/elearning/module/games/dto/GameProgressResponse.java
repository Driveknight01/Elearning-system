package com.elearning.module.games.dto;

import com.elearning.module.games.entity.GameType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GameProgressResponse {
    private Long setId;
    private GameType gameType;
    private Map<String, Object> state;
    private Instant updatedAt;
}
