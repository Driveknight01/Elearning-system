package com.elearning.module.games.entity;

import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Minigame score / completion time record mapped to {@code game_scores}.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "game_scores")
public class GameScore {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "set_id", nullable = false)
    private FlashcardSet flashcardSet;

    @Enumerated(EnumType.STRING)
    @Column(name = "game_type", nullable = false, length = 20)
    private GameType gameType;

    @Builder.Default
    @Column(name = "score", nullable = false)
    private int score = 0;

    @Column(name = "time_ms", nullable = false)
    private int timeMs;

    @Builder.Default
    @Column(name = "mistakes_count", nullable = false)
    private int mistakesCount = 0;

    @Builder.Default
    @Column(name = "played_at", nullable = false)
    private Instant playedAt = Instant.now();

    @PrePersist
    void ensurePlayedAt() {
        if (this.playedAt == null) {
            this.playedAt = Instant.now();
        }
    }
}
