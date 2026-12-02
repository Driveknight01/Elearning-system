package com.elearning.module.games.repository;

import com.elearning.module.games.entity.FriendsActivityParticipant;
import com.elearning.module.games.entity.FriendsActivityParticipantId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface FriendsActivityParticipantRepository
        extends JpaRepository<FriendsActivityParticipant, FriendsActivityParticipantId> {

    List<FriendsActivityParticipant> findByIdSessionIdOrderByJoinedAtAsc(String sessionId);

    List<FriendsActivityParticipant> findByIdSessionIdInOrderByJoinedAtAsc(Collection<String> sessionIds);

    List<FriendsActivityParticipant> findByIdParticipantId(String participantId);

    List<FriendsActivityParticipant> findByUserId(Long userId);

    @Modifying
    @Query(value = """
            INSERT INTO friends_activity_participants (
                session_id, participant_id, user_id, name, avatar_url,
                is_host, status, progress_pct, missed_card_ids, known_card_ids,
                is_active, joined_at, updated_at
            ) VALUES (
                :sessionId, :participantId, :userId, :name, :avatarUrl,
                :isHost, :status, :progressPct, '[]'::jsonb, '[]'::jsonb,
                TRUE, :joinedAt, :updatedAt
            )
            ON CONFLICT (session_id, participant_id) DO NOTHING
            """, nativeQuery = true)
    void insertIfAbsent(
            @Param("sessionId") String sessionId,
            @Param("participantId") String participantId,
            @Param("userId") Long userId,
            @Param("name") String name,
            @Param("avatarUrl") String avatarUrl,
            @Param("isHost") boolean isHost,
            @Param("status") String status,
            @Param("progressPct") Integer progressPct,
            @Param("joinedAt") Instant joinedAt,
            @Param("updatedAt") Instant updatedAt
    );
}
