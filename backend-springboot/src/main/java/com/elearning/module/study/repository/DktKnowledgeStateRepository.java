package com.elearning.module.study.repository;

import com.elearning.module.study.entity.DktKnowledgeState;
import com.elearning.module.study.entity.DktKnowledgeStateId;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface DktKnowledgeStateRepository extends JpaRepository<DktKnowledgeState, DktKnowledgeStateId> {

    @EntityGraph(attributePaths = "modelVersion")
    Optional<DktKnowledgeState> findByIdUserIdAndIdSetId(Long userId, Long setId);
}
