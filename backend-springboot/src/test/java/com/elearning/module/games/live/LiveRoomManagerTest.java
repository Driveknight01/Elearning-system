package com.elearning.module.games.live;

import com.elearning.common.exception.AppException;
import com.elearning.module.games.dto.LiveParticipantResponse;
import com.elearning.module.games.dto.LiveTeamStandingResponse;
import com.elearning.module.games.entity.LiveGameMode;
import com.elearning.module.games.entity.LiveRoomStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Random;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LiveRoomManagerTest {

    private LiveRoomManager roomManager;

    @BeforeEach
    void setUp() {
        roomManager = new LiveRoomManager();
    }

    @Test
    void generateUniquePin_shouldReturnSixDigitNumericPin() {
        String pin = roomManager.generateUniquePin(p -> false);
        assertThat(pin).matches("^\\d{6}$");
    }

    @Test
    void calculateQuizScore_shouldRewardSpeedAndStreak() {
        int wrong = roomManager.calculateQuizScore(false, 1000, 20000, 0);
        int fastFirst = roomManager.calculateQuizScore(true, 2000, 20000, 1);
        int slowFirst = roomManager.calculateQuizScore(true, 18000, 20000, 1);
        int fastStreak3 = roomManager.calculateQuizScore(true, 2000, 20000, 3);

        assertThat(wrong).isZero();
        assertThat(fastFirst).isGreaterThan(slowFirst);
        assertThat(fastFirst).isEqualTo(1450);
        assertThat(fastStreak3).isEqualTo(1650);
    }

    @Test
    void assignTeams_shouldFollowQuizletTeamSplittingRules() {
        // < 3 players rejected
        LiveRoomState twoPlayers = createTeamRoom(2);
        assertThatThrownBy(() -> roomManager.assignTeams(twoPlayers, new Random(1)))
                .isInstanceOf(AppException.class);

        // 3 players -> 1 team of 3
        assertThat(splitSizes(3)).containsExactly(3);
        // 4 players -> 2 teams of 2
        assertThat(splitSizes(4)).containsExactly(2, 2);
        // 5 players -> 2 teams: [3, 2]
        assertThat(splitSizes(5)).containsExactly(3, 2);
        // 6 players -> 2 teams: [3, 3]
        assertThat(splitSizes(6)).containsExactly(3, 3);
        // 7 players -> 2 teams: [4, 3]
        assertThat(splitSizes(7)).containsExactly(4, 3);
        // 9 players -> 3 teams: [3, 3, 3]
        assertThat(splitSizes(9)).containsExactly(3, 3, 3);
    }

    @Test
    void buildTeamLeaderboard_shouldRankByTeamProgressFirst() {
        LiveRoomState room = createTeamRoom(4);
        roomManager.assignTeams(room, new Random(42));

        List<LiveTeamState> teams = List.copyOf(room.getTeams().values());
        teams.get(0).setProgress(3);
        teams.get(0).setScore(4000);
        teams.get(1).setProgress(5);
        teams.get(1).setScore(3500);

        List<LiveTeamStandingResponse> standings = roomManager.buildTeamLeaderboard(room);
        assertThat(standings).hasSize(2);
        assertThat(standings.get(0).getTeamName()).isEqualTo(teams.get(1).getTeamName());
        assertThat(standings.get(0).getCurrentProgress()).isEqualTo(5);
        assertThat(standings.get(0).getRank()).isEqualTo(1);
    }

    @Test
    void buildLeaderboard_forMatchRace_shouldRankByClearedPairsThenEffectiveTime() {
        LiveRoomState room = LiveRoomState.builder()
                .pinCode("654321")
                .gameMode(LiveGameMode.MATCH_RACE_1V1)
                .status(LiveRoomStatus.IN_PROGRESS)
                .pairCount(3)
                .players(new LinkedHashMap<>())
                .build();

        LivePlayerState pFastWithPenalty = LivePlayerState.builder()
                .participantId("p1")
                .nickname("FastWithMiss")
                .clearedCardIds(Set.of(1L, 2L, 3L))
                .correctCount(3)
                .answeredCount(3)
                .totalResponseTimeMs(7500)
                .penaltyMs(2000)
                .finished(true)
                .joinedAt(Instant.now())
                .build();

        LivePlayerState pClean = LivePlayerState.builder()
                .participantId("p2")
                .nickname("CleanRacer")
                .clearedCardIds(Set.of(1L, 2L, 3L))
                .correctCount(3)
                .answeredCount(3)
                .totalResponseTimeMs(8200)
                .penaltyMs(0)
                .finished(true)
                .joinedAt(Instant.now().plusMillis(10))
                .build();

        room.getPlayers().put("p1", pFastWithPenalty);
        room.getPlayers().put("p2", pClean);

        List<LiveParticipantResponse> leaderboard = roomManager.buildLeaderboard(room);
        assertThat(leaderboard).hasSize(2);
        assertThat(leaderboard.get(0).getNickname()).isEqualTo("CleanRacer");
        assertThat(leaderboard.get(0).getRank()).isEqualTo(1);
        assertThat(leaderboard.get(0).getEffectiveTimeMs()).isEqualTo(8200);
        assertThat(leaderboard.get(1).getNickname()).isEqualTo("FastWithMiss");
        assertThat(leaderboard.get(1).getEffectiveTimeMs()).isEqualTo(9500);
    }

    private LiveRoomState createTeamRoom(int playerCount) {
        LiveRoomState room = LiveRoomState.builder()
                .pinCode("123456")
                .gameMode(LiveGameMode.TEAM_LIVE)
                .status(LiveRoomStatus.WAITING)
                .targetCorrectCount(12)
                .players(new LinkedHashMap<>())
                .build();

        for (int i = 1; i <= playerCount; i++) {
            LivePlayerState player = LivePlayerState.builder()
                    .participantId("p" + i)
                    .nickname("Player " + i)
                    .joinedAt(Instant.now().plusMillis(i))
                    .build();
            room.getPlayers().put(player.getParticipantId(), player);
        }
        return room;
    }

    private List<Integer> splitSizes(int playerCount) {
        LiveRoomState room = createTeamRoom(playerCount);
        roomManager.assignTeams(room, new Random(7));
        return room.getTeams().values().stream()
                .map(t -> t.getMemberParticipantIds().size())
                .sorted(Comparator.reverseOrder())
                .toList();
    }
}
