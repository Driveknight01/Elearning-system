package com.elearning.module.study.entity;

import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.data.domain.Persistable;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Cached DKT knowledge mastery state per {@code (user_id, set_id)} mapped to {@code dkt_knowledge_states}.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "dkt_knowledge_states")
public class DktKnowledgeState implements Persistable<DktKnowledgeStateId> {

    @Builder.Default
    @EmbeddedId
    private DktKnowledgeStateId id = new DktKnowledgeStateId();

    @MapsId("userId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @MapsId("setId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "set_id", nullable = false)
    private FlashcardSet flashcardSet;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "model_version_id")
    private AiModelVersion modelVersion;

    @Builder.Default
    @Column(name = "overall_mastery", nullable = false, precision = 5, scale = 4)
    private BigDecimal overallMastery = new BigDecimal("0.5000");

    @Builder.Default
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "card_mastery_map", nullable = false, columnDefinition = "jsonb")
    private Map<String, Double> cardMasteryMap = new HashMap<>();

    @Builder.Default
    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "weak_card_ids", nullable = false)
    private List<Long> weakCardIds = new ArrayList<>();

    @Builder.Default
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @Builder.Default
    @Transient
    private boolean newEntity = true;

    @Override
    public DktKnowledgeStateId getId() {
        return id;
    }

    @Override
    public boolean isNew() {
        return newEntity;
    }

    @PostLoad
    @PostPersist
    void markNotNew() {
        this.newEntity = false;
    }

    @PrePersist
    @PreUpdate
    void touchUpdatedAt() {
        this.updatedAt = Instant.now();
        if (this.id == null) {
            this.id = new DktKnowledgeStateId();
        }
        if (this.user != null && this.user.getId() != null) {
            this.id.setUserId(this.user.getId());
        }
        if (this.flashcardSet != null && this.flashcardSet.getId() != null) {
            this.id.setSetId(this.flashcardSet.getId());
        }
        if (this.cardMasteryMap == null) {
            this.cardMasteryMap = new HashMap<>();
        }
        if (this.weakCardIds == null) {
            this.weakCardIds = new ArrayList<>();
        }
    }
}
