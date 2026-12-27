package com.elearning.module.games.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.*;

import java.io.Serializable;

@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class FriendsActivityParticipantId implements Serializable {

    @Column(name = "session_id", length = 64, nullable = false)
    private String sessionId;

    @Column(name = "participant_id", length = 100, nullable = false)
    private String participantId;
}
