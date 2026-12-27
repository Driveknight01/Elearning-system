package com.elearning.module.games.repository;

import com.elearning.module.games.entity.GameProgress;
import com.elearning.module.games.entity.GameType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface GameProgressRepository extends JpaRepository<GameProgress, Long> {

    Optional<GameProgress> findByUserIdAndFlashcardSetIdAndGameType(
            Long userId,
            Long setId,
            GameType gameType
    );

    void deleteByUserIdAndFlashcardSetIdAndGameType(
            Long userId,
            Long setId,
            GameType gameType
    );
}
