package com.elearning.module.games.entity;

import com.elearning.module.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Persisted final result of a participant (registered user or guest) in {@code live_game_participants}.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "live_game_participants")
public class LiveGameParticipant {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id", nullable = false)
    private LiveGameRoom room;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "nickname", nullable = false, length = 60)
    private String nickname;

    @Column(name = "team_name", length = 50)
    private String teamName;

    @Builder.Default
    @Column(name = "final_score", nullable = false)
    private int finalScore = 0;

    @Builder.Default
    @Column(name = "correct_count", nullable = false)
    private int correctCount = 0;

    @Column(name = "rank_position")
    private Integer rankPosition;
}
