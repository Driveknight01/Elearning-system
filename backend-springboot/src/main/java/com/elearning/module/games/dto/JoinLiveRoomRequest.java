package com.elearning.module.games.dto;

import jakarta.validation.constraints.Size;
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
public class JoinLiveRoomRequest {

    @Size(max = 60, message = "Tên hiển thị tối đa 60 ký tự")
    private String nickname;

    /**
     * Optional existing participantId when reconnecting to the same room.
     */
    private String participantId;
}
