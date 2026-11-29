package com.elearning.module.games.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JoinLiveRoomResponse {

    private String participantId;
    private String nickname;
    private String teamName;
    private LiveRoomStateResponse room;
}
