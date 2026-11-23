package com.elearning.module.study.repository;

import com.elearning.module.study.entity.LearningLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;

@Repository
public interface LearningLogRepository extends JpaRepository<LearningLog, Long> {

    @Query("""
            SELECT l FROM LearningLog l
            JOIN FETCH l.card c
            WHERE l.user.id = :userId
              AND l.flashcardSet.id = :setId
            ORDER BY l.reviewedAt DESC, l.id DESC
            """)
    List<LearningLog> findRecentByUserIdAndSetId(
            @Param("userId") Long userId,
            @Param("setId") Long setId,
            org.springframework.data.domain.Pageable pageable
    );

    long countByUserIdAndFlashcardSetId(Long userId, Long setId);

    long countByUserIdAndReviewedAtGreaterThanEqual(Long userId, Instant since);
}
