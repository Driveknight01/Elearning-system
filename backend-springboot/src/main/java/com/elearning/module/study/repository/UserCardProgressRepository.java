package com.elearning.module.study.repository;

import com.elearning.module.study.entity.UserCardProgress;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface UserCardProgressRepository extends JpaRepository<UserCardProgress, Long> {

    Optional<UserCardProgress> findByUserIdAndCardId(Long userId, Long cardId);

    List<UserCardProgress> findAllByUserIdAndFlashcardSetId(Long userId, Long setId);

    @Query("""
            SELECT p FROM UserCardProgress p
            JOIN FETCH p.card c
            JOIN FETCH p.flashcardSet s
            WHERE p.user.id = :userId
              AND s.deletedAt IS NULL
              AND p.nextReviewAt <= :now
            ORDER BY p.nextReviewAt ASC
            """)
    List<UserCardProgress> findDueByUserId(
            @Param("userId") Long userId,
            @Param("now") Instant now,
            Pageable pageable
    );

    @Query("""
            SELECT p FROM UserCardProgress p
            JOIN FETCH p.card c
            JOIN FETCH p.flashcardSet s
            WHERE p.user.id = :userId
              AND s.deletedAt IS NULL
            ORDER BY p.dktMasteryProb ASC, p.nextReviewAt ASC
            """)
    List<UserCardProgress> findAllActiveByUserIdOrderByWeakest(
            @Param("userId") Long userId,
            Pageable pageable
    );

    @Query("""
            SELECT COUNT(p) FROM UserCardProgress p
            JOIN p.flashcardSet s
            WHERE p.user.id = :userId
              AND s.deletedAt IS NULL
              AND p.nextReviewAt <= :now
            """)
    long countDueByUserId(@Param("userId") Long userId, @Param("now") Instant now);
}
