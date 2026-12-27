package com.elearning.module.games.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "friends_activities")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FriendsActivity {

    @Id
    @Column(name = "session_id", length = 64, nullable = false)
    private String sessionId;

    @Column(name = "set_id")
    private Long setId;

    @Column(name = "share_token", length = 64)
    private String shareToken;

    @Builder.Default
    @Column(name = "set_title", length = 255, nullable = false)
    private String setTitle = "";

    @Builder.Default
    @Column(name = "card_count", nullable = false)
    private Integer cardCount = 0;

    @Builder.Default
    @Column(name = "mode_key", length = 32, nullable = false)
    private String modeKey = "learn";

    @Column(name = "mode_title", length = 100)
    private String modeTitle;

    @Builder.Default
    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Builder.Default
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();
}
