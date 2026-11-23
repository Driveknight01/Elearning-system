package com.elearning.module.study.repository;

import com.elearning.module.study.entity.AiModelVersion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AiModelVersionRepository extends JpaRepository<AiModelVersion, Long> {

    Optional<AiModelVersion> findByVersionTag(String versionTag);

    Optional<AiModelVersion> findFirstByModelTypeAndActiveTrueOrderByTrainedAtDesc(String modelType);
}
