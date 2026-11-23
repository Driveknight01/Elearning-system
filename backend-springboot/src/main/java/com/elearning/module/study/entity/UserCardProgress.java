package com.elearning.module.study.entity;

import com.elearning.module.flashcard.entity.Flashcard;
import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.study.fsrs.FsrsCardState;
import com.elearning.module.study.fsrs.FsrsRating;
import com.elearning.module.study.fsrs.FsrsState;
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
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Per-(user, card) FSRS-4.5 spaced repetition state and latest DKT mastery probability,
 * mapped to {@code user_card_progress}.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(
        name = "user_card_progress",
        uniqueConstraints = @UniqueConstraint(name = "uq_ucp_user_card", columnNames = {"user_id", "card_id"})
)
public class UserCardProgress {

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
    @Column(name = "state", nullable = false)
    private short state = FsrsState.NEW.getCode();

    @Builder.Default
    @Column(name = "stability", nullable = false)
    private double stability = 0.0;

    @Builder.Default
    @Column(name = "difficulty", nullable = false)
    private double difficulty = 0.0;

    @Builder.Default
    @Column(name = "elapsed_days", nullable = false)
    private int elapsedDays = 0;

    @Builder.Default
    @Column(name = "scheduled_days", nullable = false)
    private int scheduledDays = 0;

    @Builder.Default
    @Column(name = "reps", nullable = false)
    private int reps = 0;

    @Builder.Default
    @Column(name = "lapses", nullable = false)
    private int lapses = 0;

    @Column(name = "last_rating")
    private Short lastRating;

    @Column(name = "last_review_at")
    private Instant lastReviewAt;

    @Builder.Default
    @Column(name = "next_review_at", nullable = false)
    private Instant nextReviewAt = Instant.now();

    @Builder.Default
    @Column(name = "dkt_mastery_prob", nullable = false)
    private double dktMasteryProb = 0.5;

    @Builder.Default
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PrePersist
    @PreUpdate
    void touchUpdatedAt() {
        this.updatedAt = Instant.now();
        if (this.nextReviewAt == null) {
            this.nextReviewAt = this.updatedAt;
        }
    }

    public FsrsCardState toFsrsCardState() {
        return FsrsCardState.builder()
                .state(FsrsState.fromCode(this.state))
                .stability(this.stability)
                .difficulty(this.difficulty)
                .elapsedDays(this.elapsedDays)
                .scheduledDays(this.scheduledDays)
                .reps(this.reps)
                .lapses(this.lapses)
                .lastRating(this.lastRating != null ? FsrsRating.fromCode(this.lastRating) : null)
                .lastReviewAt(this.lastReviewAt)
                .nextReviewAt(this.nextReviewAt != null ? this.nextReviewAt : Instant.now())
                .build();
    }

    public void applyFsrsCardState(FsrsCardState next) {
        this.state = next.getState().getCode();
        this.stability = next.getStability();
        this.difficulty = next.getDifficulty();
        this.elapsedDays = next.getElapsedDays();
        this.scheduledDays = next.getScheduledDays();
        this.reps = next.getReps();
        this.lapses = next.getLapses();
        this.lastRating = next.getLastRating() != null ? next.getLastRating().getCode() : null;
        this.lastReviewAt = next.getLastReviewAt();
        this.nextReviewAt = next.getNextReviewAt();
        this.updatedAt = Instant.now();
    }
}
