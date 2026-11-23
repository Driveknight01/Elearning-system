package com.elearning.module.study.entity;

import com.elearning.module.flashcard.entity.Flashcard;
import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
 * Append-only interaction history log mapped to {@code learning_logs}.
 * Feeds the Python PyTorch LSTM DKT model and future FSRS parameter optimization.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "learning_logs")
public class LearningLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "card_id", nullable = false)
    private Flashcard card;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "set_id", nullable = false)
    private FlashcardSet flashcardSet;

    @Builder.Default
    @Column(name = "study_mode", nullable = false, length = 30)
    private String studyMode = "FLASHCARD_FSRS";

    @Column(name = "fsrs_rating")
    private Short fsrsRating;

    @Column(name = "is_correct", nullable = false)
    private boolean correct;

    @Column(name = "response_time_ms")
    private Integer responseTimeMs;

    @Column(name = "state_before")
    private Short stateBefore;

    @Column(name = "stability_before")
    private Double stabilityBefore;

    @Column(name = "difficulty_before")
    private Double difficultyBefore;

    @Builder.Default
    @Column(name = "reviewed_at", nullable = false)
    private Instant reviewedAt = Instant.now();

    @PrePersist
    void ensureReviewedAt() {
        if (this.reviewedAt == null) {
            this.reviewedAt = Instant.now();
        }
    }
}
