package com.elearning.module.study.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Tracks trained DKT model versions and validation metrics mapped to {@code ai_model_versions}.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "ai_model_versions")
public class AiModelVersion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Builder.Default
    @Column(name = "model_type", nullable = false, length = 30)
    private String modelType = "DKT_LSTM";

    @Column(name = "version_tag", nullable = false, unique = true, length = 50)
    private String versionTag;

    @Column(name = "weights_path", nullable = false, columnDefinition = "TEXT")
    private String weightsPath;

    @Column(name = "auc_score", precision = 5, scale = 4)
    private BigDecimal aucScore;

    @Column(name = "loss_value", precision = 6, scale = 4)
    private BigDecimal lossValue;

    @Builder.Default
    @Column(name = "trained_samples_count", nullable = false)
    private long trainedSamplesCount = 0L;

    @Builder.Default
    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Builder.Default
    @Column(name = "trained_at", nullable = false)
    private Instant trainedAt = Instant.now();

    @PrePersist
    void ensureTrainedAt() {
        if (this.trainedAt == null) {
            this.trainedAt = Instant.now();
        }
    }
}
