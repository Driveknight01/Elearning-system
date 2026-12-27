package com.elearning.module.games.live;

import com.elearning.common.exception.AppException;
import com.elearning.common.exception.ErrorCode;
import com.elearning.module.games.dto.LiveAttemptReviewResponse;
import com.elearning.module.games.dto.LiveCardStatResponse;
import com.elearning.module.games.dto.LiveMissedCardResponse;
import com.elearning.module.games.dto.LiveParticipantResponse;
import com.elearning.module.games.dto.LiveRoomStateResponse;
import com.elearning.module.games.dto.LiveTeamStandingResponse;
import com.elearning.module.games.entity.LiveGameMode;
import com.elearning.module.games.entity.LiveRoomStatus;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Predicate;

/**
 * Thread-safe in-memory store ({@link ConcurrentHashMap}) and scoring/ranking engine
 * for active real-time multiplayer Live Game rooms (0ms RAM latency, no Redis required).
 */
@Component
public class LiveRoomManager {

    public static final String WS_ENDPOINT = "/ws";
    public static final String TOPIC_PREFIX = "/topic/room/";
    public static final int MATCH_MISS_PENALTY_MS = 1000;
    private static final int QUIZ_BASE_POINTS = 1000;
    private static final int QUIZ_MAX_SPEED_BONUS = 500;
    private static final int QUIZ_STREAK_STEP_BONUS = 100;
    private static final int QUIZ_MAX_STREAK_STEPS = 5;

    private static final List<String> ANIMAL_TEAM_NAMES = List.of(
            "Unicorns", "Rhinos", "Giraffes", "Tigers",
            "Eagles", "Wolves", "Dolphins", "Pandas",
            "Foxes", "Owls"
    );

    private static final List<String> SPACE_TEAM_NAMES = List.of(
            "Astronauts", "Comets", "Galaxies", "Nebulas",
            "Rockets", "Planets", "Meteors", "Satellites",
            "Supernovas", "Quasars", "Moons", "Pulsars"
    );

    private static final List<String> NATURE_TEAM_NAMES = List.of(
            "Mountains", "Oceans", "Volcanoes", "Forests",
            "Glaciers", "Canyons", "Waterfalls", "Auroras",
            "Deserts", "Islands", "Rivers", "Meadows"
    );

    private List<String> getTeamNamesForTheme(String theme) {
        if ("SPACE".equalsIgnoreCase(theme)) {
            return SPACE_TEAM_NAMES;
        }
        if ("NATURE".equalsIgnoreCase(theme)) {
            return NATURE_TEAM_NAMES;
        }
        return ANIMAL_TEAM_NAMES;
    }

    private static final Duration FINISHED_TTL = Duration.ofHours(2);
    private static final Duration WAITING_TTL = Duration.ofHours(4);

    private final ConcurrentHashMap<String, LiveRoomState> roomsByPin = new ConcurrentHashMap<>();
    private final SecureRandom secureRandom = new SecureRandom();

    public static String playerTopic(String pinCode, String participantId) {
        return TOPIC_PREFIX + pinCode + "/player/" + participantId;
    }

    public String generateUniquePin(Predicate<String> externalConflictChecker) {
        for (int attempt = 0; attempt < 50; attempt++) {
            int code = 100_000 + secureRandom.nextInt(900_000);
            String pin = String.valueOf(code);
            if (!roomsByPin.containsKey(pin) && (externalConflictChecker == null || !externalConflictChecker.test(pin))) {
                return pin;
            }
        }
        throw new AppException(ErrorCode.UNCATEGORIZED_ERROR, "Không thể tạo mã PIN phòng chơi lúc này, vui lòng thử lại");
    }

    public void putRoom(LiveRoomState room) {
        cleanupExpiredRooms();
        roomsByPin.put(room.getPinCode(), room);
    }

    public Optional<LiveRoomState> getRoom(String pinCode) {
        if (pinCode == null || pinCode.isBlank()) {
            return Optional.empty();
        }
        return Optional.ofNullable(roomsByPin.get(pinCode.trim()));
    }

    public LiveRoomState requireRoom(String pinCode) {
        return getRoom(pinCode)
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy phòng chơi với mã PIN: " + pinCode));
    }

    public void removeRoom(String pinCode) {
        if (pinCode != null) {
            roomsByPin.remove(pinCode.trim());
        }
    }

    public int getActiveRoomCount() {
        return roomsByPin.size();
    }

    public List<LiveRoomState> listRooms() {
        return new ArrayList<>(roomsByPin.values());
    }

    /**
     * Removes stale waiting or finished rooms from RAM to keep heap usage bounded.
     */
    public void cleanupExpiredRooms() {
        Instant now = Instant.now();
        roomsByPin.entrySet().removeIf(entry -> {
            LiveRoomState room = entry.getValue();
            if (room.getStatus() == LiveRoomStatus.FINISHED && room.getEndedAt() != null) {
                return Duration.between(room.getEndedAt(), now).compareTo(FINISHED_TTL) > 0;
            }
            if (room.getStatus() == LiveRoomStatus.WAITING && room.getCreatedAt() != null) {
                return Duration.between(room.getCreatedAt(), now).compareTo(WAITING_TTL) > 0;
            }
            return false;
        });
    }

    /**
     * Computes authentic Quizlet Live team count for {@code n >= 3} players:
     * <ul>
     *     <li>3 players → 1 team of 3 ({@code [3]})</li>
     *     <li>4 players → 2 teams of 2 ({@code [2, 2]})</li>
     *     <li>5 players → 2 teams ({@code [3, 2]})</li>
     *     <li>6+ players → balanced teams of 3–4 players ({@code ceil(n / 4.0)})</li>
     * </ul>
     */
    public int calculateQuizletTeamCount(int playerCount) {
        if (playerCount < 3) {
            throw new AppException(ErrorCode.INVALID_REQUEST, "Chế độ TEAM_LIVE yêu cầu tối thiểu 3 người chơi");
        }
        if (playerCount == 3) {
            return 1;
        }
        if (playerCount <= 5) {
            return 2;
        }
        return Math.max(2, (int) Math.ceil(playerCount / 4.0));
    }

    public int calculateBlastGroupCount(int playerCount) {
        if (playerCount < 2) {
            throw new AppException(ErrorCode.INVALID_REQUEST, "Chế độ BLAST_LIVE yêu cầu tối thiểu 2 người chơi");
        }
        return Math.max(1, (int) Math.ceil(playerCount / 4.0));
    }

    /**
     * Randomly assigns players into balanced Quizlet-style teams (or numbered Blast groups of up to 4)
     * and populates {@code room.getTeams()}.
     */
    public void assignTeams(LiveRoomState room, Random random) {
        List<LivePlayerState> allPlayers = new ArrayList<>(room.getPlayers().values());
        boolean isBlast = room.getGameMode() == LiveGameMode.BLAST_LIVE;
        int teamCount = isBlast
                ? calculateBlastGroupCount(allPlayers.size())
                : calculateQuizletTeamCount(allPlayers.size());

        LivePlayerState hostPlayer = null;
        List<LivePlayerState> otherPlayers = new ArrayList<>(allPlayers.size());
        for (LivePlayerState p : allPlayers) {
            if (hostPlayer == null && room.getHostId() != null && room.getHostId().equals(p.getUserId())) {
                hostPlayer = p;
            } else {
                otherPlayers.add(p);
            }
        }
        Collections.shuffle(otherPlayers, random);

        List<LivePlayerState> playerList = new ArrayList<>(allPlayers.size());
        if (hostPlayer != null) {
            playerList.add(hostPlayer);
        }
        playerList.addAll(otherPlayers);

        List<String> shuffledTeamNames = isBlast
                ? List.of()
                : new ArrayList<>(getTeamNamesForTheme(room.getMascotTheme()));
        if (!isBlast) {
            Collections.shuffle(shuffledTeamNames, random);
        }

        int playerCount = playerList.size();
        int baseSlots = playerCount / teamCount;
        int extraSlots = playerCount % teamCount;

        Map<String, LiveTeamState> newTeams = new LinkedHashMap<>();
        List<String> selectedNames = new ArrayList<>(teamCount);
        for (int t = 0; t < teamCount; t++) {
            String teamName = isBlast
                    ? "Group " + (t + 1)
                    : (t < shuffledTeamNames.size() ? shuffledTeamNames.get(t) : "Team " + (t + 1));
            int slots = baseSlots + (t < extraSlots ? 1 : 0);
            selectedNames.add(teamName);
            newTeams.put(teamName, LiveTeamState.builder()
                    .teamName(teamName)
                    .teamIndex(t)
                    .maxSlots(slots)
                    .memberParticipantIds(new ArrayList<>())
                    .build());
        }

        // Round-robin distribution guarantees balanced sizes: [3], [2,2], [3,2], [3,3], [4,3], [4,4], [3,3,3]...
        for (int i = 0; i < playerList.size(); i++) {
            LivePlayerState player = playerList.get(i);
            String teamName = selectedNames.get(i % teamCount);
            player.setTeamName(teamName);
            newTeams.get(teamName).getMemberParticipantIds().add(player.getParticipantId());
        }

        room.setTeams(newTeams);
    }

    /**
     * Initializes team buckets for Custom Team Selection:
     * Host is always placed in the first team; all other players remain unassigned to choose their own team.
     */
    public void initCustomTeams(LiveRoomState room, Random random) {
        int playerCount = room.getPlayers().size();
        boolean isBlast = room.getGameMode() == LiveGameMode.BLAST_LIVE;
        int teamCount = isBlast
                ? calculateBlastGroupCount(playerCount)
                : calculateQuizletTeamCount(playerCount);
        int baseSlots = playerCount / teamCount;
        int extraSlots = playerCount % teamCount;

        List<String> shuffledTeamNames = isBlast
                ? List.of()
                : new ArrayList<>(getTeamNamesForTheme(room.getMascotTheme()));
        if (!isBlast) {
            Collections.shuffle(shuffledTeamNames, random);
        }

        Map<String, LiveTeamState> emptyTeams = new LinkedHashMap<>();
        String firstTeamName = null;
        for (int t = 0; t < teamCount; t++) {
            String teamName = isBlast
                    ? "Group " + (t + 1)
                    : (t < shuffledTeamNames.size() ? shuffledTeamNames.get(t) : "Team " + (t + 1));
            if (t == 0) {
                firstTeamName = teamName;
            }
            int slots = baseSlots + (t < extraSlots ? 1 : 0);
            emptyTeams.put(teamName, LiveTeamState.builder()
                    .teamName(teamName)
                    .teamIndex(t)
                    .maxSlots(slots)
                    .memberParticipantIds(new ArrayList<>())
                    .build());
        }

        LiveTeamState firstTeam = firstTeamName != null ? emptyTeams.get(firstTeamName) : null;
        for (LivePlayerState p : room.getPlayers().values()) {
            boolean isHostPlayer = room.getHostId() != null && room.getHostId().equals(p.getUserId());
            if (isHostPlayer && firstTeam != null && firstTeam.getMemberParticipantIds().size() < firstTeam.getMaxSlots()) {
                p.setTeamName(firstTeam.getTeamName());
                firstTeam.getMemberParticipantIds().add(p.getParticipantId());
            } else {
                p.setTeamName(null);
            }
        }
        room.setTeams(emptyTeams);
    }

    /**
     * Calculates quiz points from correctness, response speed (ms), and consecutive streak.
     */
    public int calculateQuizScore(boolean correct, int responseTimeMs, int timeLimitMs, int newStreak) {
        if (!correct) {
            return 0;
        }
        int safeLimit = Math.max(1000, timeLimitMs);
        int clampedTime = Math.max(0, Math.min(responseTimeMs, safeLimit));
        double speedRatio = 1.0 - ((double) clampedTime / safeLimit);
        int speedBonus = (int) Math.round(QUIZ_MAX_SPEED_BONUS * speedRatio);
        int streakSteps = Math.max(0, Math.min(newStreak - 1, QUIZ_MAX_STREAK_STEPS));
        int streakBonus = streakSteps * QUIZ_STREAK_STEP_BONUS;
        return QUIZ_BASE_POINTS + speedBonus + streakBonus;
    }

    /**
     * Calculates match-race score awarded for clearing a pair.
     */
    public int calculateMatchPairScore(int elapsedMs) {
        int safeElapsed = Math.max(0, elapsedMs);
        int speedBonus = Math.max(0, 300 - (safeElapsed / 50));
        return 200 + speedBonus;
    }

    /**
     * Builds the ordered participant leaderboard for the current room state.
     */
    public List<LiveParticipantResponse> buildLeaderboard(LiveRoomState room) {
        List<LivePlayerState> sorted = new ArrayList<>(room.getPlayers().values());
        Comparator<LivePlayerState> comparator;
        if (room.getGameMode() == LiveGameMode.MATCH_RACE_1V1) {
            comparator = Comparator.comparingInt((LivePlayerState p) -> p.getClearedCardIds().size()).reversed()
                    .thenComparing(Comparator.comparing(LivePlayerState::isFinished).reversed())
                    .thenComparingInt(LivePlayerState::getEffectiveTimeMs)
                    .thenComparing(LivePlayerState::getJoinedAt, Comparator.nullsLast(Comparator.naturalOrder()));
        } else if (room.getGameMode() == LiveGameMode.CLASSIC_LIVE) {
            comparator = Comparator.comparing(LivePlayerState::isFinished).reversed()
                    .thenComparing(Comparator.comparingInt(LivePlayerState::getCurrentProgress).reversed())
                    .thenComparing(LivePlayerState::getFinishedAt, Comparator.nullsLast(Comparator.naturalOrder()))
                    .thenComparing(Comparator.comparingInt(LivePlayerState::getScore).reversed())
                    .thenComparingInt(LivePlayerState::getTotalResponseTimeMs)
                    .thenComparing(LivePlayerState::getJoinedAt, Comparator.nullsLast(Comparator.naturalOrder()));
        } else {
            comparator = Comparator.comparingInt(LivePlayerState::getScore).reversed()
                    .thenComparing(Comparator.comparingInt(LivePlayerState::getCorrectCount).reversed())
                    .thenComparingInt(LivePlayerState::getTotalResponseTimeMs)
                    .thenComparing(LivePlayerState::getJoinedAt, Comparator.nullsLast(Comparator.naturalOrder()));
        }

        sorted.sort(comparator);

        int totalItems = Math.max(1, room.getTotalItems());
        List<LiveParticipantResponse> result = new ArrayList<>(sorted.size());
        int rank = 1;
        for (LivePlayerState p : sorted) {
            int progressCount;
            if (room.getGameMode() == LiveGameMode.MATCH_RACE_1V1) {
                progressCount = room.getNumberOfRounds() > 1
                        ? p.getCurrentProgress()
                        : p.getClearedCardIds().size();
            } else if (room.getGameMode() == LiveGameMode.TEAM_LIVE && p.getTeamName() != null && room.getTeams().containsKey(p.getTeamName())) {
                progressCount = room.getTeams().get(p.getTeamName()).getProgress();
            } else {
                progressCount = p.getCurrentProgress();
            }

            double progress = Math.min(100.0, Math.round((progressCount * 1000.0) / totalItems) / 10.0);
            result.add(LiveParticipantResponse.builder()
                    .rank(rank++)
                    .participantId(p.getParticipantId())
                    .userId(p.getUserId())
                    .nickname(p.getNickname())
                    .avatarUrl(p.getAvatarUrl())
                    .teamName(p.getTeamName())
                    .score(p.getScore())
                    .currentProgress(progressCount)
                    .correctCount(p.getCorrectCount())
                    .answeredCount(p.getAnsweredCount())
                    .totalItems(totalItems)
                    .progressPercent(progress)
                    .streak(p.getStreak())
                    .effectiveTimeMs(p.getEffectiveTimeMs())
                    .penaltyMs(p.getPenaltyMs())
                    .finished(p.isFinished())
                    .connected(p.isConnected())
                    .build());
        }
        return result;
    }

    /**
     * Aggregates team standings for {@link LiveGameMode#TEAM_LIVE} ranked by team progress first.
     */
    public List<LiveTeamStandingResponse> buildTeamLeaderboard(LiveRoomState room) {
        if (room.getGameMode() != LiveGameMode.TEAM_LIVE && room.getGameMode() != LiveGameMode.BLAST_LIVE) {
            return List.of();
        }

        int target = Math.max(1, room.getTargetCorrectCount());
        List<LiveTeamState> teamStates = new ArrayList<>(room.getTeams().values());

        if (teamStates.isEmpty()) {
            // Fallback if teams haven't been formally assigned yet in WAITING lobby
            Map<String, List<LivePlayerState>> byTeam = new LinkedHashMap<>();
            for (LivePlayerState player : room.getPlayers().values()) {
                String team = player.getTeamName() != null ? player.getTeamName() : "Unassigned";
                byTeam.computeIfAbsent(team, k -> new ArrayList<>()).add(player);
            }
            List<LiveTeamStandingResponse> fallback = new ArrayList<>();
            int rank = 1;
            for (Map.Entry<String, List<LivePlayerState>> entry : byTeam.entrySet()) {
                List<LivePlayerState> members = entry.getValue();
                fallback.add(LiveTeamStandingResponse.builder()
                        .rank(rank++)
                        .teamName(entry.getKey())
                        .currentProgress(0)
                        .targetCorrectCount(target)
                        .totalScore(members.stream().mapToInt(LivePlayerState::getScore).sum())
                        .totalCorrect(members.stream().mapToInt(LivePlayerState::getCorrectCount).sum())
                        .memberCount(members.size())
                        .progressPercent(0.0)
                        .finished(false)
                        .memberNicknames(members.stream().map(LivePlayerState::getNickname).toList())
                        .build());
            }
            return fallback;
        }

        boolean isFreshWaitingLobby = room.getStatus() == LiveRoomStatus.WAITING
                && teamStates.stream().allMatch(t -> t.getProgress() == 0 && t.getScore() == 0 && !t.isFinished());
        if (!isFreshWaitingLobby) {
            teamStates.sort(Comparator.comparing(LiveTeamState::isFinished).reversed()
                    .thenComparing(Comparator.comparingInt(LiveTeamState::getProgress).reversed())
                    .thenComparing(LiveTeamState::getFinishedAt, Comparator.nullsLast(Comparator.naturalOrder()))
                    .thenComparing(Comparator.comparingInt(LiveTeamState::getScore).reversed())
                    .thenComparing(Comparator.comparingInt(LiveTeamState::getCorrectCount).reversed())
                    .thenComparingInt(LiveTeamState::getTeamIndex));
        }

        List<LiveTeamStandingResponse> ranked = new ArrayList<>(teamStates.size());
        int rank = 1;
        for (LiveTeamState ts : teamStates) {
            List<String> nicknames = ts.getMemberParticipantIds().stream()
                    .map(pid -> room.getPlayers().get(pid))
                    .filter(p -> p != null)
                    .map(LivePlayerState::getNickname)
                    .toList();
            double pct = Math.min(100.0, Math.round((ts.getProgress() * 1000.0) / target) / 10.0);
            ranked.add(LiveTeamStandingResponse.builder()
                    .rank(rank++)
                    .teamIndex(ts.getTeamIndex())
                    .teamName(ts.getTeamName())
                    .currentProgress(ts.getProgress())
                    .targetCorrectCount(target)
                    .totalScore(ts.getScore())
                    .totalCorrect(ts.getCorrectCount())
                    .memberCount(nicknames.size())
                    .maxSlots(ts.getMaxSlots())
                    .progressPercent(pct)
                    .finished(ts.isFinished())
                    .memberNicknames(nicknames)
                    .build());
        }
        return ranked;
    }

    /**
     * Creates a thread-safe public snapshot DTO of the room. Must be called under room lock.
     */
    public LiveRoomStateResponse toStateResponse(
            LiveRoomState room,
            boolean includeGamePayload,
            List<LiveMissedCardResponse> mostMissedCards,
            List<LiveCardStatResponse> cardStats,
            List<LiveAttemptReviewResponse> attemptReviews
    ) {
        return LiveRoomStateResponse.builder()
                .roomId(room.getRoomId())
                .pinCode(room.getPinCode())
                .setId(room.getSetId())
                .setTitle(room.getSetTitle())
                .hostId(room.getHostId())
                .hostName(room.getHostName())
                .classId(room.getClassId())
                .gameMode(room.getGameMode())
                .status(room.getStatus())
                .wsEndpoint(WS_ENDPOINT)
                .topicDestination(TOPIC_PREFIX + room.getPinCode())
                .questionCount(room.getQuestionCount())
                .targetCorrectCount(room.getTargetCorrectCount())
                .resetOnWrong(room.isResetOnWrong())
                .timePerQuestionSec(room.getTimePerQuestionSec())
                .pairCount(room.getPairCount())
                .teamSize(room.getTeamSize())
                .maxPlayers(room.getMaxPlayers())
                .participantCount(room.getPlayers().size())
                .teamLobbyOpen(room.isTeamLobbyOpen())
                .teamAssignmentMode(room.getTeamAssignmentMode())
                .mascotTheme(room.getMascotTheme())
                .promptSide(room.getPromptSide())
                .asteroidSpeed(room.getAsteroidSpeed())
                .numberOfAnswers(room.getNumberOfAnswers())
                .gameDurationSec(room.getGameDurationSec())
                .playerAudio(room.isPlayerAudio())
                .hiddenCards(room.isHiddenCards())
                .numberOfRounds(room.getNumberOfRounds())
                .numberOfWinners(room.getNumberOfWinners())
                .winnerName(room.getWinnerName())
                .winnerTeamName(room.getWinnerTeamName())
                .participants(buildLeaderboard(room))
                .teamStandings(buildTeamLeaderboard(room))
                .questions(includeGamePayload
                        ? room.getQuestions().stream().map(LiveQuestionItem::toPublicDto).toList()
                        : List.of())
                .matchBoard(includeGamePayload
                        ? room.getMatchBoard().stream().map(LiveMatchPairItem::toDto).toList()
                        : List.of())
                .mostMissedCards(mostMissedCards != null ? mostMissedCards : List.of())
                .cardStats(cardStats != null ? cardStats : List.of())
                .attemptReviews(attemptReviews != null ? attemptReviews : List.of())
                .createdAt(room.getCreatedAt())
                .startedAt(room.getStartedAt())
                .endedAt(room.getEndedAt())
                .build();
    }

    public LiveRoomStateResponse toStateResponse(
            LiveRoomState room,
            boolean includeGamePayload,
            List<LiveMissedCardResponse> mostMissedCards
    ) {
        return toStateResponse(room, includeGamePayload, mostMissedCards, List.of(), List.of());
    }

    public LiveRoomStateResponse toStateResponse(LiveRoomState room, boolean includeGamePayload) {
        return toStateResponse(room, includeGamePayload, List.of());
    }
}
