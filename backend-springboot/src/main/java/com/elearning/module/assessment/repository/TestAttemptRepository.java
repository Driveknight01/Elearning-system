package com.elearning.module.assessment.repository;

import com.elearning.module.assessment.entity.TestAttempt;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Repository for {@link TestAttempt} history queries.
 */
@Repository
public interface TestAttemptRepository extends JpaRepository<TestAttempt, Long> {

    List<TestAttempt> findByUserIdAndFlashcardSetIdOrderByCreatedAtDesc(
            Long userId,
            Long setId,
            Pageable pageable
    );
}
