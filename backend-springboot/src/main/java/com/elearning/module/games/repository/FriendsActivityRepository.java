package com.elearning.module.games.repository;

import com.elearning.module.games.entity.FriendsActivity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface FriendsActivityRepository extends JpaRepository<FriendsActivity, String> {

    List<FriendsActivity> findBySessionIdInOrderByCreatedAtDesc(Collection<String> sessionIds);

    @Modifying
    @Query(value = """
            INSERT INTO friends_activities (
                session_id, set_id, share_token, set_title, card_count,
                mode_key, mode_title, created_at, expires_at, updated_at
            ) VALUES (
                :sessionId, :setId, :shareToken, :setTitle, :cardCount,
                :modeKey, :modeTitle, :createdAt, :expiresAt, :updatedAt
            )
            ON CONFLICT (session_id) DO NOTHING
            """, nativeQuery = true)
    void insertIfAbsent(
            @Param("sessionId") String sessionId,
            @Param("setId") Long setId,
            @Param("shareToken") String shareToken,
            @Param("setTitle") String setTitle,
            @Param("cardCount") Integer cardCount,
            @Param("modeKey") String modeKey,
            @Param("modeTitle") String modeTitle,
            @Param("createdAt") Instant createdAt,
            @Param("expiresAt") Instant expiresAt,
            @Param("updatedAt") Instant updatedAt
    );
}
