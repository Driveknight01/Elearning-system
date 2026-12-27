package com.elearning.module.games.dto;

import com.elearning.module.games.entity.GameType;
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
public class LeaderboardResponse {

    private Long setId;
    private String setTitle;
    private GameType gameType;
    private List<LeaderboardEntryResponse> entries;
    private LeaderboardEntryResponse personalBest;
}
