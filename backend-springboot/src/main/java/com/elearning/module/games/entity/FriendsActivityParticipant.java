package com.elearning.module.games.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;

@Entity
@Table(name = "friends_activity_participants")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FriendsActivityParticipant {

    @EmbeddedId
    private FriendsActivityParticipantId id;

    @Column(name = "user_id")
    private Long userId;

    @Builder.Default
    @Column(name = "name", length = 150, nullable = false)
    private String name = "Bạn học";

    @Column(name = "avatar_url", columnDefinition = "TEXT")
    private String avatarUrl;

    @Builder.Default
    @Column(name = "is_host", nullable = false)
    private boolean host = false;

    @Builder.Default
    @Column(name = "status", length = 20, nullable = false)
    private String status = "studying";

    @Builder.Default
    @Column(name = "progress_pct", nullable = false)
    private Integer progressPct = 0;

    @Column(name = "accuracy_pct")
    private Integer accuracyPct;

    @Column(name = "score")
    private Integer score;

    @Column(name = "time_ms")
    private Long timeMs;

    @Builder.Default
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "missed_card_ids", nullable = false, columnDefinition = "jsonb")
    private Set<Long> missedCardIds = new LinkedHashSet<>();

    @Builder.Default
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "known_card_ids", nullable = false, columnDefinition = "jsonb")
    private Set<Long> knownCardIds = new LinkedHashSet<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "checkpoint_state", columnDefinition = "jsonb")
    private Map<String, Object> checkpointState;

    @Builder.Default
    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Builder.Default
    @Column(name = "joined_at", nullable = false)
    private Instant joinedAt = Instant.now();

    @Builder.Default
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();
}
