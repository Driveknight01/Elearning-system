package com.elearning.module.games.repository;

import com.elearning.module.games.entity.GameScore;
import com.elearning.module.games.entity.GameType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GameScoreRepository extends JpaRepository<GameScore, Long> {

    @Query("""
            SELECT gs FROM GameScore gs
            JOIN FETCH gs.user u
            WHERE gs.flashcardSet.id = :setId
              AND gs.gameType = :gameType
            ORDER BY gs.timeMs ASC, gs.mistakesCount ASC, gs.playedAt ASC
            """)
    List<GameScore> findTopForMatch(
            @Param("setId") Long setId,
            @Param("gameType") GameType gameType,
            Pageable pageable
    );

    @Query("""
            SELECT gs FROM GameScore gs
            JOIN FETCH gs.user u
            WHERE gs.flashcardSet.id = :setId
              AND gs.gameType = :gameType
            ORDER BY gs.score DESC, gs.timeMs ASC, gs.playedAt ASC
            """)
    List<GameScore> findTopByScore(
            @Param("setId") Long setId,
            @Param("gameType") GameType gameType,
            Pageable pageable
    );

    List<GameScore> findByUserIdAndFlashcardSetIdAndGameType(
            Long userId,
            Long setId,
            GameType gameType
    );
}
