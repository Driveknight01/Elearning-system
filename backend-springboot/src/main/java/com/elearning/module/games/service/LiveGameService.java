package com.elearning.module.games.service;

import com.elearning.common.exception.AppException;
import com.elearning.common.exception.ErrorCode;
import com.elearning.module.assessment.dto.PromptSide;
import com.elearning.module.assessment.service.DistractorGenerator;
import com.elearning.module.flashcard.entity.Flashcard;
import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.flashcard.entity.Visibility;
import com.elearning.module.flashcard.repository.FlashcardRepository;
import com.elearning.module.flashcard.repository.FlashcardSetRepository;
import com.elearning.module.games.dto.CreateLiveRoomRequest;
import com.elearning.module.games.dto.JoinLiveRoomRequest;
import com.elearning.module.games.dto.JoinLiveRoomResponse;
import com.elearning.module.games.dto.LiveAnswerFeedbackResponse;
import com.elearning.module.games.dto.LiveAttemptReviewResponse;
import com.elearning.module.games.dto.LiveCardStatResponse;
import com.elearning.module.games.dto.LiveCurrentQuestionResponse;
import com.elearning.module.games.dto.LiveGameEvent;
import com.elearning.module.games.dto.LiveMissedCardResponse;
import com.elearning.module.games.dto.LiveParticipantResponse;
import com.elearning.module.games.dto.LiveRoomHistoryItemResponse;
import com.elearning.module.games.dto.LiveRoomStateResponse;
import com.elearning.module.games.dto.SubmitLiveAnswerRequest;
import com.elearning.module.games.dto.UpdateLiveRoomOptionsRequest;
import com.elearning.module.games.entity.LiveGameMode;
import com.elearning.module.games.entity.LiveGameParticipant;
import com.elearning.module.games.entity.LiveGameRoom;
import com.elearning.module.games.entity.LiveRoomStatus;
import com.elearning.module.games.live.LiveEventType;
import com.elearning.module.games.live.LiveMatchPairItem;
import com.elearning.module.games.live.LivePlayerState;
import com.elearning.module.games.live.LiveQuestionItem;
import com.elearning.module.games.live.LiveRoomManager;
import com.elearning.module.games.live.LiveRoomState;
import com.elearning.module.games.live.LiveTeamQuestionState;
import com.elearning.module.games.live.LiveTeamState;
import com.elearning.module.games.repository.LiveGameParticipantRepository;
import com.elearning.module.games.repository.LiveGameRoomRepository;
import com.elearning.module.study.entity.LearningLog;
import com.elearning.module.study.repository.LearningLogRepository;
import com.elearning.module.study.service.AsyncDktService;
import com.elearning.module.user.entity.Role;
import com.elearning.module.user.entity.User;
import com.elearning.module.user.repository.UserRepository;
import com.elearning.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/**
 * Core orchestration service for Real-time Multiplayer Live Games:
 * <ul>
 *     <li>{@link LiveGameMode#CLASSIC_LIVE}: 2+ individual players race to {@code targetCorrectCount} (default 12)
 *         4-option multiple-choice questions; configurable {@code resetOnWrong} (reset to 0 vs keep progress).</li>
 *     <li>{@link LiveGameMode#TEAM_LIVE}: 3+ players auto-split by Quizlet rules (3→1 team, 4→2x2, 5→3+2, 6+→3–4/team);
 *         all teammates share the same prompt while the correct answer appears on ONLY ONE teammate's screen.</li>
 *     <li>{@link LiveGameMode#MATCH_RACE_1V1}: Shared Match board speed race with +1000ms miss penalty.</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LiveGameService {

    private static final String LIVE_GAME_STUDY_MODE = "LIVE_GAME";
    private static final int DEFAULT_TARGET_CORRECT = 12;
    private static final int DEFAULT_TIME_PER_QUESTION_SEC = 20;
    private static final int DEFAULT_MATCH_PAIRS = 6;
    private static final int DEFAULT_TEAM_SIZE = 3;
    private static final int DEFAULT_MAX_PLAYERS_BATTLE = 50;
    private static final int DEFAULT_MAX_PLAYERS_RACE = 2;
    private static final int TEAM_OPTIONS_PER_PLAYER = 4;
    private static final Long ELIMINATED_SLOT_ID = -1L;
    public static final String ELIMINATED_OPTION_TOKEN = "__ELIMINATED__";

    private final LiveRoomManager roomManager;
    private final LiveGameRoomRepository liveGameRoomRepository;
    private final LiveGameParticipantRepository liveGameParticipantRepository;
    private final FlashcardSetRepository flashcardSetRepository;
    private final FlashcardRepository flashcardRepository;
    private final UserRepository userRepository;
    private final LearningLogRepository learningLogRepository;
    private final AsyncDktService asyncDktService;
    private final DistractorGenerator distractorGenerator;
    private final SimpMessagingTemplate messagingTemplate;

    private final SecureRandom random = new SecureRandom();

    /**
     * Creates a new Live Game room with a 6-digit PIN, persists the initial DB record,
     * and registers the live state in RAM ({@link LiveRoomManager}).
     */
    @Transactional
    public LiveRoomStateResponse createRoom(UserPrincipal currentUser, CreateLiveRoomRequest request) {
        if (currentUser == null) {
            throw new AppException(ErrorCode.UNAUTHORIZED);
        }

        User host = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));
        FlashcardSet set = loadAccessibleSet(request.getSetId(), request.getShareToken(), currentUser);

        List<Flashcard> cards = flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(set.getId());
        int minRequiredCards = request.getGameMode() == LiveGameMode.MATCH_RACE_1V1 ? 3 : 4;
        if (cards.size() < minRequiredCards) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Bộ thẻ cần tối thiểu " + minRequiredCards + " thẻ để tạo phòng chơi chế độ " + request.getGameMode()
            );
        }

        String pinCode = roomManager.generateUniquePin(pin ->
                liveGameRoomRepository.existsByPinCodeAndStatusIn(
                        pin, List.of(LiveRoomStatus.WAITING, LiveRoomStatus.IN_PROGRESS)
                )
        );

        LiveGameMode mode = request.getGameMode();
        int targetCorrect = request.getTargetCorrectCount() != null
                ? request.getTargetCorrectCount()
                : (request.getQuestionCount() != null ? request.getQuestionCount() : DEFAULT_TARGET_CORRECT);
        boolean resetOnWrong = request.getResetOnWrong() == null || request.getResetOnWrong();
        int timePerQuestionSec = request.getTimePerQuestionSec() != null
                ? request.getTimePerQuestionSec()
                : DEFAULT_TIME_PER_QUESTION_SEC;
        int pairCount = Math.min(
                request.getPairCount() != null ? request.getPairCount() : DEFAULT_MATCH_PAIRS,
                cards.size()
        );
        int teamSize = request.getTeamSize() != null ? request.getTeamSize() : DEFAULT_TEAM_SIZE;
        int maxPlayers = request.getMaxPlayers() != null
                ? request.getMaxPlayers()
                : (mode == LiveGameMode.MATCH_RACE_1V1 ? DEFAULT_MAX_PLAYERS_RACE : DEFAULT_MAX_PLAYERS_BATTLE);

        LiveGameRoom savedRoom = liveGameRoomRepository.save(LiveGameRoom.builder()
                .host(host)
                .flashcardSet(set)
                .classId(request.getClassId())
                .pinCode(pinCode)
                .gameMode(mode)
                .status(LiveRoomStatus.WAITING)
                .createdAt(Instant.now())
                .build());

        LiveRoomState roomState = LiveRoomState.builder()
                .roomId(savedRoom.getId())
                .pinCode(pinCode)
                .hostId(host.getId())
                .hostName(StringUtils.hasText(host.getFullName()) ? host.getFullName() : host.getUsername())
                .setId(set.getId())
                .setTitle(set.getTitle())
                .classId(request.getClassId())
                .gameMode(mode)
                .status(LiveRoomStatus.WAITING)
                .promptSide(request.getPromptSide() != null ? request.getPromptSide() : PromptSide.TERM)
                .questionCount(targetCorrect)
                .targetCorrectCount(targetCorrect)
                .resetOnWrong(resetOnWrong)
                .timePerQuestionSec(timePerQuestionSec)
                .pairCount(pairCount)
                .teamSize(teamSize)
                .maxPlayers(maxPlayers)
                .mascotTheme(normalizeMascotTheme(request.getMascotTheme()))
                .asteroidSpeed(StringUtils.hasText(request.getAsteroidSpeed()) ? request.getAsteroidSpeed().trim().toUpperCase() : "NORMAL")
                .numberOfAnswers(request.getNumberOfAnswers() != null ? request.getNumberOfAnswers() : 4)
                .gameDurationSec(request.getGameDurationSec() != null ? request.getGameDurationSec() : 60)
                .playerAudio(request.getPlayerAudio() == null || request.getPlayerAudio())
                .hiddenCards(Boolean.TRUE.equals(request.getHiddenCards()))
                .numberOfRounds(request.getNumberOfRounds() != null ? request.getNumberOfRounds() : 1)
                .numberOfWinners(request.getNumberOfWinners())
                .createdAt(savedRoom.getCreatedAt())
                .build();

        roomManager.putRoom(roomState);
        log.info("Created Live Game room pin={} mode={} target={} resetOnWrong={} setId={} hostId={}",
                pinCode, mode, targetCorrect, resetOnWrong, set.getId(), host.getId());

        return roomManager.toStateResponse(roomState, false);
    }

    /**
     * Retrieves the current room snapshot by 6-digit PIN (allowed for Guests and authenticated users).
     */
    public LiveRoomStateResponse getRoomState(String pinCode) {
        LiveRoomState room = roomManager.requireRoom(pinCode);
        synchronized (room) {
            boolean includePayload = room.getStatus() == LiveRoomStatus.IN_PROGRESS
                    && room.getGameMode() == LiveGameMode.MATCH_RACE_1V1;
            if (room.getStatus() == LiveRoomStatus.FINISHED) {
                return roomManager.toStateResponse(
                        room,
                        includePayload,
                        buildMostMissedCards(room),
                        buildSetCardStats(room),
                        new ArrayList<>(room.getAttemptReviews())
                );
            }
            return roomManager.toStateResponse(room, includePayload);
        }
    }

    /**
     * Returns the private current question & options for a specific participant (supports reconnect/refresh).
     * In {@code TEAM_LIVE}, only this participant's own options are returned — never teammates' options.
     */
    public LiveCurrentQuestionResponse getCurrentQuestion(String pinCode, String participantId, UserPrincipal currentUser) {
        LiveRoomState room = roomManager.requireRoom(pinCode);
        synchronized (room) {
            if (room.getStatus() != LiveRoomStatus.IN_PROGRESS) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Trận đấu hiện không diễn ra");
            }
            Long userId = currentUser != null ? currentUser.getId() : null;
            LivePlayerState player = resolvePlayer(room, participantId, userId, null);
            if (player == null) {
                throw new AppException(ErrorCode.FORBIDDEN, "Bạn không nằm trong phòng chơi này");
            }
            if (room.getGameMode() == LiveGameMode.TEAM_LIVE || room.getGameMode() == LiveGameMode.BLAST_LIVE) {
                LiveTeamState team = room.getTeams().get(player.getTeamName());
                if (team == null || team.getCurrentQuestion() == null) {
                    throw new AppException(ErrorCode.RESOURCE_NOT_FOUND, "Chưa có câu hỏi hiện tại cho nhóm của bạn");
                }
                return toTeamPlayerQuestionDto(room, team, player.getParticipantId());
            }
            if (room.getGameMode() == LiveGameMode.CLASSIC_LIVE) {
                if (player.getCurrentQuestion() == null) {
                    throw new AppException(ErrorCode.RESOURCE_NOT_FOUND, "Chưa có câu hỏi hiện tại");
                }
                return toIndividualQuestionDto(room, player);
            }
            throw new AppException(ErrorCode.INVALID_REQUEST, "Chế độ này không sử dụng câu hỏi từng vòng");
        }
    }

    /**
     * Joins a room lobby (or reconnects an existing participant). Supports both logged-in users and Guests.
     */
    public JoinLiveRoomResponse joinRoom(
            String pinCode,
            UserPrincipal currentUser,
            JoinLiveRoomRequest request,
            String wsSessionId
    ) {
        LiveRoomState room = roomManager.requireRoom(pinCode);
        String requestedNickname = request != null && request.getNickname() != null
                ? request.getNickname().trim()
                : null;
        String requestedParticipantId = request != null && StringUtils.hasText(request.getParticipantId())
                ? request.getParticipantId().trim()
                : null;

        User user = currentUser != null ? userRepository.findById(currentUser.getId()).orElse(null) : null;

        LivePlayerState joinedPlayer;
        LiveRoomStateResponse snapshot;

        synchronized (room) {
            if (room.getStatus() == LiveRoomStatus.FINISHED) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Phòng chơi này đã kết thúc");
            }

            if (requestedParticipantId != null && room.getPlayers().containsKey(requestedParticipantId)) {
                joinedPlayer = room.getPlayers().get(requestedParticipantId);
                joinedPlayer.setConnected(true);
                if (wsSessionId != null) {
                    joinedPlayer.setSessionId(wsSessionId);
                }
            } else {
                LivePlayerState existingByUser = user != null ? findPlayerByUserId(room, user.getId()) : null;
                if (existingByUser != null) {
                    joinedPlayer = existingByUser;
                    joinedPlayer.setConnected(true);
                    if (wsSessionId != null) {
                        joinedPlayer.setSessionId(wsSessionId);
                    }
                    if (StringUtils.hasText(requestedNickname)) {
                        joinedPlayer.setNickname(deduplicateNickname(room, requestedNickname, existingByUser.getParticipantId()));
                    }
                } else {
                    if (room.getStatus() != LiveRoomStatus.WAITING) {
                        throw new AppException(ErrorCode.INVALID_REQUEST, "Trận đấu đã bắt đầu, không thể tham gia thêm");
                    }
                    if (room.getPlayers().size() >= room.getMaxPlayers()) {
                        throw new AppException(ErrorCode.INVALID_REQUEST, "Phòng chơi đã đủ số người tối đa (" + room.getMaxPlayers() + ")");
                    }

                    String resolvedName = resolveNickname(requestedNickname, user);
                    String uniqueName = deduplicateNickname(room, resolvedName, null);
                    String participantId = UUID.randomUUID().toString().replace("-", "").substring(0, 12);

                    joinedPlayer = LivePlayerState.builder()
                            .participantId(participantId)
                            .userId(user != null ? user.getId() : null)
                            .nickname(uniqueName)
                            .avatarUrl(user != null ? user.getAvatarUrl() : null)
                            .sessionId(wsSessionId)
                            .joinedAt(Instant.now())
                            .connected(true)
                            .build();

                    room.getPlayers().put(participantId, joinedPlayer);
                }
            }

            boolean includePayload = room.getStatus() == LiveRoomStatus.IN_PROGRESS
                    && room.getGameMode() == LiveGameMode.MATCH_RACE_1V1;
            snapshot = roomManager.toStateResponse(room, includePayload);
        }

        broadcast(room, LiveEventType.PLAYER_JOINED, snapshot);

        return JoinLiveRoomResponse.builder()
                .participantId(joinedPlayer.getParticipantId())
                .nickname(joinedPlayer.getNickname())
                .teamName(joinedPlayer.getTeamName())
                .room(snapshot)
                .build();
    }

    /**
     * Marks a player as disconnected or removes them from the lobby, broadcasting {@code PLAYER_LEFT}.
     */
    public void leaveRoom(String pinCode, String participantId, String wsSessionId) {
        LiveRoomState room = roomManager.getRoom(pinCode).orElse(null);
        if (room == null) {
            return;
        }

        LiveRoomStateResponse snapshot = null;
        synchronized (room) {
            LivePlayerState target = resolvePlayer(room, participantId, null, wsSessionId);
            if (target == null) {
                return;
            }
            if (room.getStatus() == LiveRoomStatus.WAITING) {
                room.getPlayers().remove(target.getParticipantId());
                for (LiveTeamState team : room.getTeams().values()) {
                    team.getMemberParticipantIds().remove(target.getParticipantId());
                }
            } else {
                target.setConnected(false);
            }
            snapshot = roomManager.toStateResponse(room, false);
        }

        broadcast(room, LiveEventType.PLAYER_LEFT, snapshot);
    }

    /**
     * Handles unexpected WebSocket disconnects across all active rooms.
     */
    public void handleSessionDisconnect(String wsSessionId) {
        if (!StringUtils.hasText(wsSessionId)) {
            return;
        }
        for (LiveRoomState room : roomManager.listRooms()) {
            LiveRoomStateResponse snapshot = null;
            synchronized (room) {
                LivePlayerState target = findPlayerBySessionId(room, wsSessionId);
                if (target != null && target.isConnected()) {
                    if (room.getStatus() == LiveRoomStatus.WAITING) {
                        room.getPlayers().remove(target.getParticipantId());
                        for (LiveTeamState team : room.getTeams().values()) {
                            team.getMemberParticipantIds().remove(target.getParticipantId());
                        }
                    } else {
                        target.setConnected(false);
                    }
                    snapshot = roomManager.toStateResponse(room, false);
                }
            }
            if (snapshot != null) {
                broadcast(room, LiveEventType.PLAYER_LEFT, snapshot);
            }
        }
    }

    /**
     * Updates a {@code WAITING} room's options (gameMode, promptSide, targetCorrectCount, resetOnWrong, or flashcard set)
     * in-place while preserving the existing room, PIN code, and all joined participants (Host only).
     */
    @Transactional
    public LiveRoomStateResponse updateRoomOptions(
            String pinCode,
            UserPrincipal currentUser,
            UpdateLiveRoomOptionsRequest request
    ) {
        LiveRoomState room = roomManager.requireRoom(pinCode);
        requireHost(room, currentUser);

        FlashcardSet newSet = null;
        if (request != null && request.getSetId() != null && !request.getSetId().equals(room.getSetId())) {
            newSet = loadAccessibleSet(request.getSetId(), request.getShareToken(), currentUser);
            LiveGameMode effectiveMode = request.getGameMode() != null ? request.getGameMode() : room.getGameMode();
            int minRequiredCards = effectiveMode == LiveGameMode.MATCH_RACE_1V1 ? 3 : 4;
            List<Flashcard> cards = flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(newSet.getId());
            if (cards.size() < minRequiredCards) {
                throw new AppException(
                        ErrorCode.INVALID_REQUEST,
                        "Bộ thẻ cần tối thiểu " + minRequiredCards + " thẻ để chơi chế độ " + effectiveMode
                );
            }
        }

        LiveRoomStateResponse snapshot;
        LiveGameMode updatedMode;
        synchronized (room) {
            if (room.getStatus() != LiveRoomStatus.WAITING) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Chỉ có thể thay đổi tùy chọn khi đang ở sảnh chờ");
            }
            if (newSet != null) {
                room.setSetId(newSet.getId());
                room.setSetTitle(newSet.getTitle());
            }
            if (request != null) {
                if (request.getGameMode() != null && request.getGameMode() != room.getGameMode()) {
                    room.setGameMode(request.getGameMode());
                    room.setTeamLobbyOpen(false);
                    room.setTeamAssignmentMode("RANDOM");
                    room.getTeams().clear();
                    for (LivePlayerState p : room.getPlayers().values()) {
                        p.setTeamName(null);
                    }
                }
                if (request.getPromptSide() != null) {
                    room.setPromptSide(request.getPromptSide());
                }
                if (request.getTargetCorrectCount() != null) {
                    room.setTargetCorrectCount(request.getTargetCorrectCount());
                    room.setQuestionCount(request.getTargetCorrectCount());
                }
                if (request.getResetOnWrong() != null) {
                    room.setResetOnWrong(request.getResetOnWrong());
                }
                if (StringUtils.hasText(request.getMascotTheme())) {
                    room.setMascotTheme(normalizeMascotTheme(request.getMascotTheme()));
                }
                if (StringUtils.hasText(request.getAsteroidSpeed())) {
                    room.setAsteroidSpeed(request.getAsteroidSpeed().trim().toUpperCase());
                }
                if (request.getNumberOfAnswers() != null) {
                    room.setNumberOfAnswers(request.getNumberOfAnswers());
                }
                if (request.getGameDurationSec() != null) {
                    room.setGameDurationSec(request.getGameDurationSec());
                }
                if (request.getPlayerAudio() != null) {
                    room.setPlayerAudio(request.getPlayerAudio());
                }
                if (request.getHiddenCards() != null) {
                    room.setHiddenCards(request.getHiddenCards());
                }
                if (request.getNumberOfRounds() != null) {
                    room.setNumberOfRounds(Math.max(1, Math.min(5, request.getNumberOfRounds())));
                }
                if (request.getNumberOfWinners() != null) {
                    room.setNumberOfWinners(Math.max(1, Math.min(10, request.getNumberOfWinners())));
                }
            }
            updatedMode = room.getGameMode();
            snapshot = roomManager.toStateResponse(room, false);
        }

        if (room.getRoomId() != null) {
            FlashcardSet persistedSet = newSet;
            liveGameRoomRepository.findById(room.getRoomId()).ifPresent(entity -> {
                entity.setGameMode(updatedMode);
                if (persistedSet != null) {
                    entity.setFlashcardSet(persistedSet);
                }
                liveGameRoomRepository.save(entity);
            });
        }

        broadcast(room, LiveEventType.ROOM_UPDATED, snapshot);
        return snapshot;
    }

    /**
     * Shuffles teams in {@link LiveGameMode#TEAM_LIVE} lobby (Host only, requires >= 3 players).
     */
    public LiveRoomStateResponse shuffleTeams(String pinCode, UserPrincipal currentUser) {
        LiveRoomState room = roomManager.requireRoom(pinCode);
        LiveRoomStateResponse snapshot;
        synchronized (room) {
            requireHost(room, currentUser);
            if (room.getGameMode() != LiveGameMode.TEAM_LIVE && room.getGameMode() != LiveGameMode.BLAST_LIVE) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Chỉ chế độ TEAM_LIVE hoặc BLAST_LIVE mới hỗ trợ chia nhóm");
            }
            if (room.getStatus() != LiveRoomStatus.WAITING) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Chỉ có thể xáo đội khi đang ở sảnh chờ");
            }
            room.setTeamLobbyOpen(true);
            room.setTeamAssignmentMode("RANDOM");
            roomManager.assignTeams(room, random);
            snapshot = roomManager.toStateResponse(room, false);
        }
        broadcast(room, LiveEventType.TEAMS_SHUFFLED, snapshot);
        return snapshot;
    }

    /**
     * Switches between {@code RANDOM} and {@code CUSTOM} team assignment in the Team Lobby (Host only).
     */
    public LiveRoomStateResponse setTeamAssignmentMode(String pinCode, UserPrincipal currentUser, String mode) {
        LiveRoomState room = roomManager.requireRoom(pinCode);
        String normalizedMode = "CUSTOM".equalsIgnoreCase(mode) ? "CUSTOM" : "RANDOM";
        LiveRoomStateResponse snapshot;
        synchronized (room) {
            requireHost(room, currentUser);
            if (room.getGameMode() != LiveGameMode.TEAM_LIVE && room.getGameMode() != LiveGameMode.BLAST_LIVE) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Chỉ chế độ TEAM_LIVE hoặc BLAST_LIVE mới hỗ trợ chia nhóm");
            }
            if (room.getStatus() != LiveRoomStatus.WAITING) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Chỉ có thể đổi chế độ chia đội ở sảnh chờ");
            }
            room.setTeamLobbyOpen(true);
            room.setTeamAssignmentMode(normalizedMode);
            if ("CUSTOM".equals(normalizedMode)) {
                roomManager.initCustomTeams(room, random);
            } else {
                roomManager.assignTeams(room, random);
            }
            snapshot = roomManager.toStateResponse(room, false);
        }
        broadcast(room, LiveEventType.TEAMS_SHUFFLED, snapshot);
        return snapshot;
    }

    /**
     * Allows a participant (User or Guest) to pick or leave a team during Custom Team selection.
     * Passing {@code teamName == null} or blank leaves the current team.
     */
    public LiveRoomStateResponse selectTeam(
            String pinCode,
            UserPrincipal currentUser,
            String participantId,
            String teamName
    ) {
        LiveRoomState room = roomManager.requireRoom(pinCode);
        LiveRoomStateResponse snapshot;
        synchronized (room) {
            if (room.getStatus() != LiveRoomStatus.WAITING
                    || (room.getGameMode() != LiveGameMode.TEAM_LIVE && room.getGameMode() != LiveGameMode.BLAST_LIVE)) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Hiện không thể chọn đội cho phòng này");
            }
            Long userId = currentUser != null ? currentUser.getId() : null;
            LivePlayerState player = resolvePlayer(room, participantId, userId, null);
            if (player == null) {
                throw new AppException(ErrorCode.FORBIDDEN, "Bạn không nằm trong phòng chơi này");
            }
            if ("CUSTOM".equalsIgnoreCase(room.getTeamAssignmentMode())
                    && room.getHostId() != null
                    && Objects.equals(player.getUserId(), room.getHostId())) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Chủ phòng luôn ở trong đội đầu tiên ở chế độ đội tùy chỉnh");
            }

            // Remove from any previous team
            if (StringUtils.hasText(player.getTeamName())) {
                LiveTeamState prev = room.getTeams().get(player.getTeamName());
                if (prev != null) {
                    prev.getMemberParticipantIds().remove(player.getParticipantId());
                }
                player.setTeamName(null);
            }

            // Join new team if specified
            if (StringUtils.hasText(teamName)) {
                LiveTeamState targetTeam = room.getTeams().get(teamName.trim());
                if (targetTeam == null) {
                    throw new AppException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy đội: " + teamName);
                }
                if (targetTeam.getMemberParticipantIds().size() >= targetTeam.getMaxSlots()) {
                    throw new AppException(ErrorCode.INVALID_REQUEST, "Đội " + targetTeam.getTeamName() + " đã đủ thành viên");
                }
                targetTeam.getMemberParticipantIds().add(player.getParticipantId());
                player.setTeamName(targetTeam.getTeamName());
            }

            snapshot = roomManager.toStateResponse(room, false);
        }
        broadcast(room, LiveEventType.TEAMS_SHUFFLED, snapshot);
        return snapshot;
    }

    /**
     * Starts the Live Game (Host only):
     * <ul>
     *     <li>{@code CLASSIC_LIVE}: requires >= 2 players; assigns initial 4-option question to each player.</li>
     *     <li>{@code TEAM_LIVE}: requires >= 3 players; splits teams per Quizlet rules and assigns
     *         shared prompt with distributed options (correct answer on ONLY 1 teammate's screen).</li>
     *     <li>{@code MATCH_RACE_1V1}: requires >= 2 players; generates shared match board.</li>
     * </ul>
     */
    @Transactional
    public LiveRoomStateResponse startRoom(String pinCode, UserPrincipal currentUser) {
        LiveRoomState room = roomManager.requireRoom(pinCode);
        List<Flashcard> cards = flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(room.getSetId());

        LiveRoomStateResponse snapshot;
        Map<String, LiveCurrentQuestionResponse> privateAssignments = new LinkedHashMap<>();
        Instant startedAt = Instant.now();

        synchronized (room) {
            requireHost(room, currentUser);
            if (room.getStatus() != LiveRoomStatus.WAITING) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Phòng chơi không ở trạng thái chờ để bắt đầu");
            }

            int minPlayers = room.getGameMode() == LiveGameMode.TEAM_LIVE ? 3 : 2;
            if (room.getPlayers().size() < minPlayers) {
                throw new AppException(
                        ErrorCode.INVALID_REQUEST,
                        "Chế độ " + room.getGameMode() + " cần tối thiểu " + minPlayers + " người chơi để bắt đầu"
                );
            }

            if (room.getGameMode() == LiveGameMode.MATCH_RACE_1V1) {
                int boardCardsCount = room.getNumberOfRounds() > 1 ? cards.size() : room.getPairCount();
                room.setMatchBoard(buildMatchBoard(cards, boardCardsCount));
                room.setTargetCorrectCount(room.getTotalItems());
                room.setQuestions(List.of());
            } else if (room.getGameMode() == LiveGameMode.TEAM_LIVE) {
                if (needsTeamAssignment(room)) {
                    roomManager.assignTeams(room, random);
                }
                room.setQuestions(List.of());
                room.setMatchBoard(List.of());
                for (LiveTeamState team : room.getTeams().values()) {
                    initTeamAnswerPool(room, team, cards);
                    for (String memberId : team.getMemberParticipantIds()) {
                        privateAssignments.put(memberId, toTeamPlayerQuestionDto(room, team, memberId));
                    }
                }
            } else if (room.getGameMode() == LiveGameMode.BLAST_LIVE) {
                if (needsTeamAssignment(room)) {
                    roomManager.assignTeams(room, random);
                }
                room.setQuestions(List.of());
                room.setMatchBoard(List.of());
                for (LiveTeamState group : room.getTeams().values()) {
                    assignNextBlastGroupQuestion(room, group, cards);
                    for (String memberId : group.getMemberParticipantIds()) {
                        privateAssignments.put(memberId, toTeamPlayerQuestionDto(room, group, memberId));
                    }
                }
            } else {
                // CLASSIC_LIVE: each individual gets their own cycling 4-option question feed
                room.setQuestions(List.of());
                room.setMatchBoard(List.of());
                for (LivePlayerState player : room.getPlayers().values()) {
                    assignNextIndividualQuestion(room, player, cards);
                    privateAssignments.put(player.getParticipantId(), toIndividualQuestionDto(room, player));
                }
            }

            room.setStatus(LiveRoomStatus.IN_PROGRESS);
            room.setStartedAt(startedAt);
            snapshot = roomManager.toStateResponse(room, room.getGameMode() == LiveGameMode.MATCH_RACE_1V1);
        }

        liveGameRoomRepository.findById(room.getRoomId()).ifPresent(dbRoom -> {
            dbRoom.setStatus(LiveRoomStatus.IN_PROGRESS);
            dbRoom.setStartedAt(startedAt);
            liveGameRoomRepository.save(dbRoom);
        });

        broadcast(room, LiveEventType.GAME_START, snapshot);

        for (Map.Entry<String, LiveCurrentQuestionResponse> entry : privateAssignments.entrySet()) {
            sendToPlayer(room, entry.getKey(), LiveEventType.QUESTION_ASSIGNED, entry.getValue());
        }

        return snapshot;
    }

    /**
     * Processes a player's real-time answer or match event, broadcasts live standings,
     * pushes next question(s) to affected player/team, and ends the match immediately when a winner reaches target.
     */
    @Transactional
    public LiveAnswerFeedbackResponse submitAnswer(
            String pinCode,
            UserPrincipal currentUser,
            SubmitLiveAnswerRequest request,
            String wsSessionId
    ) {
        LiveRoomState room = roomManager.requireRoom(pinCode);
        List<Flashcard> cards = room.getGameMode() == LiveGameMode.MATCH_RACE_1V1
                ? List.of()
                : flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(room.getSetId());

        LiveAnswerFeedbackResponse feedback;
        LiveEventType eventType;
        Map<String, LiveCurrentQuestionResponse> nextAssignments = new LinkedHashMap<>();
        boolean shouldFinishRoom = false;

        synchronized (room) {
            if (room.getStatus() != LiveRoomStatus.IN_PROGRESS) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Trận đấu chưa bắt đầu hoặc đã kết thúc");
            }

            Long userId = currentUser != null ? currentUser.getId() : null;
            LivePlayerState player = resolvePlayer(room, request.getParticipantId(), userId, wsSessionId);
            if (player == null) {
                throw new AppException(ErrorCode.FORBIDDEN, "Bạn không nằm trong phòng chơi này");
            }

            if (room.getGameMode() == LiveGameMode.MATCH_RACE_1V1) {
                feedback = processMatchSubmission(room, player, request);
                eventType = LiveEventType.PROGRESS_UPDATE;
                if (room.getNumberOfWinners() != null && room.getNumberOfWinners() > 0) {
                    long finishedCount = room.getPlayers().values().stream()
                            .filter(LivePlayerState::isFinished)
                            .count();
                    long connectedCount = Math.max(1, room.getPlayers().values().stream()
                            .filter(LivePlayerState::isConnected)
                            .count());
                    shouldFinishRoom = finishedCount >= Math.min(room.getNumberOfWinners(), connectedCount);
                } else {
                    shouldFinishRoom = !room.getPlayers().isEmpty()
                            && room.getPlayers().values().stream()
                            .filter(LivePlayerState::isConnected)
                            .allMatch(LivePlayerState::isFinished);
                }
            } else if (room.getGameMode() == LiveGameMode.TEAM_LIVE) {
                feedback = processTeamLiveSubmission(room, player, request, cards, nextAssignments);
                eventType = LiveEventType.SCORE_UPDATE;
                shouldFinishRoom = feedback.isFinished();
            } else if (room.getGameMode() == LiveGameMode.BLAST_LIVE) {
                feedback = processBlastLiveSubmission(room, player, request, cards, nextAssignments);
                eventType = LiveEventType.SCORE_UPDATE;
                shouldFinishRoom = false;
            } else {
                feedback = processClassicLiveSubmission(room, player, request, cards, nextAssignments);
                eventType = LiveEventType.SCORE_UPDATE;
                shouldFinishRoom = feedback.isFinished();
            }
        }

        broadcast(room, eventType, feedback);

        if (!shouldFinishRoom) {
            for (Map.Entry<String, LiveCurrentQuestionResponse> entry : nextAssignments.entrySet()) {
                sendToPlayer(room, entry.getKey(), LiveEventType.QUESTION_ASSIGNED, entry.getValue());
            }
        } else {
            finishRoomInternal(room);
        }

        return feedback;
    }

    /**
     * Temporary QA/Test helper (Host only): immediately completes the match with 50% initial-correct
     * and 50% initial-wrong attempts for Host's team (or Host individual) so all 3 Results tabs can be tested instantly.
     */
    @Transactional
    public LiveRoomStateResponse debugFinishHalf(String pinCode, UserPrincipal currentUser) {
        LiveRoomState room = roomManager.requireRoom(pinCode);
        List<Flashcard> allCards = flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(room.getSetId());

        synchronized (room) {
            requireHost(room, currentUser);
            if (room.getGameMode() == LiveGameMode.TEAM_LIVE && room.getTeams().isEmpty()) {
                if (room.getPlayers().size() >= 3) {
                    roomManager.assignTeams(room, random);
                } else {
                    // Allow instant 1-or-2 player QA testing even before 3 players join
                    String fallbackTeam = "Unicorns";
                    List<String> memberIds = new ArrayList<>(room.getPlayers().keySet());
                    room.getPlayers().values().forEach(p -> p.setTeamName(fallbackTeam));
                    Map<String, LiveTeamState> single = new LinkedHashMap<>();
                    single.put(fallbackTeam, LiveTeamState.builder()
                            .teamName(fallbackTeam)
                            .teamIndex(0)
                            .maxSlots(Math.max(2, memberIds.size()))
                            .memberParticipantIds(memberIds)
                            .build());
                    room.setTeams(single);
                }
            }

            if (room.getStartedAt() == null) {
                room.setStartedAt(Instant.now());
            }
            room.setStatus(LiveRoomStatus.IN_PROGRESS);
            room.setCorrectCardCounts(new LinkedHashMap<>());
            room.setMissedCardCounts(new LinkedHashMap<>());
            room.setAttemptReviews(new ArrayList<>());

            LivePlayerState hostPlayer = findPlayerByUserId(room, room.getHostId());
            if (hostPlayer == null && !room.getPlayers().isEmpty()) {
                hostPlayer = room.getPlayers().values().iterator().next();
            }
            String hostPid = hostPlayer != null ? hostPlayer.getParticipantId() : "host";
            String hostTeamName = hostPlayer != null ? hostPlayer.getTeamName() : null;

            int target = Math.max(2, room.getTargetCorrectCount());
            int sampleCount = Math.min(target, allCards.size());
            int halfCorrect = sampleCount / 2;

            for (int i = 0; i < sampleCount; i++) {
                Flashcard card = allCards.get(i);
                String prompt = DistractorGenerator.extractPrompt(card, room.getPromptSide());
                String correctAns = DistractorGenerator.extractAnswer(card, room.getPromptSide());
                Flashcard distractorCard = allCards.get((i + 1) % allCards.size());
                String wrongAns = DistractorGenerator.extractAnswer(distractorCard, room.getPromptSide());

                boolean isFirstTryCorrect = i < halfCorrect;
                if (isFirstTryCorrect) {
                    room.getCorrectCardCounts().merge(card.getId(), 1, Integer::sum);
                    if (hostPlayer != null) {
                        hostPlayer.getCorrectCardIds().add(card.getId());
                    }
                } else {
                    // Split wrong cards between 0% accuracy (Often missed) and 50% accuracy (Sometimes missed)
                    if (i % 2 == 0) {
                        room.getMissedCardCounts().merge(card.getId(), 2, Integer::sum);
                    } else {
                        room.getMissedCardCounts().merge(card.getId(), 1, Integer::sum);
                        room.getCorrectCardCounts().merge(card.getId(), 1, Integer::sum);
                    }
                    if (hostPlayer != null) {
                        hostPlayer.getWrongCardIds().add(card.getId());
                    }
                }

                recordAttemptReview(
                        room,
                        allCards,
                        card.getId(),
                        prompt,
                        correctAns,
                        isFirstTryCorrect ? correctAns : wrongAns,
                        isFirstTryCorrect,
                        hostPid,
                        room.getGameMode() == LiveGameMode.TEAM_LIVE ? hostTeamName : null
                );
            }

            Instant now = Instant.now();
            if (room.getGameMode() == LiveGameMode.TEAM_LIVE && hostTeamName != null && room.getTeams().containsKey(hostTeamName)) {
                int idx = 0;
                for (LiveTeamState ts : room.getTeams().values()) {
                    if (ts.getTeamName().equals(hostTeamName)) {
                        ts.setProgress(target);
                        ts.setCorrectCount(halfCorrect);
                        ts.setWrongCount(sampleCount - halfCorrect);
                        ts.setScore(halfCorrect * 1200);
                        ts.setFinished(true);
                        ts.setFinishedAt(now);
                    } else {
                        ts.setProgress(Math.min(target - 1, 2 + idx));
                        ts.setScore(2400);
                    }
                    idx++;
                }
                room.setWinnerTeamName(hostTeamName);
                room.setWinnerName(hostTeamName);
            } else if (hostPlayer != null) {
                hostPlayer.setCurrentProgress(target);
                hostPlayer.setCorrectCount(halfCorrect);
                hostPlayer.setMistakesCount(sampleCount - halfCorrect);
                hostPlayer.setScore(halfCorrect * 1200);
                hostPlayer.setFinished(true);
                hostPlayer.setFinishedAt(now);
                room.setWinnerName(hostPlayer.getNickname());
            }
        }

        return finishRoomInternal(room);
    }

    /**
     * Resets an {@code IN_PROGRESS} or {@code FINISHED} room back to {@code WAITING} lobby
     * while preserving the same room, PIN code, options, and all joined participants (Host only).
     * Broadcasts {@code ROOM_UPDATED} so every user in the room returns to the lobby together.
     */
    @Transactional
    public LiveRoomStateResponse resetRoomToLobby(String pinCode, UserPrincipal currentUser) {
        LiveRoomState room = roomManager.requireRoom(pinCode);
        LiveRoomStateResponse snapshot;
        synchronized (room) {
            requireHost(room, currentUser);
            room.setStatus(LiveRoomStatus.WAITING);
            room.setStartedAt(null);
            room.setEndedAt(null);
            room.setPersisted(false);
            room.setTeamLobbyOpen(false);
            room.setTeamAssignmentMode("RANDOM");
            room.setWinnerName(null);
            room.setWinnerTeamName(null);
            room.setTeams(new LinkedHashMap<>());
            room.setQuestions(new ArrayList<>());
            room.setMatchBoard(new ArrayList<>());
            room.setCorrectCardCounts(new LinkedHashMap<>());
            room.setMissedCardCounts(new LinkedHashMap<>());
            room.setAttemptReviews(new ArrayList<>());

            room.getPlayers().entrySet().removeIf(entry -> !entry.getValue().isConnected());

            for (LivePlayerState p : room.getPlayers().values()) {
                p.setTeamName(null);
                p.setScore(0);
                p.setCurrentProgress(0);
                p.setCorrectCount(0);
                p.setAnsweredCount(0);
                p.setMistakesCount(0);
                p.setStreak(0);
                p.setMaxStreak(0);
                p.setTotalResponseTimeMs(0);
                p.setPenaltyMs(0);
                p.setRoundNumber(0);
                p.setLastCardId(null);
                p.setFinished(false);
                p.setFinishedAt(null);
                p.setCurrentQuestion(null);
                p.getClearedCardIds().clear();
                p.getAnsweredQuestionIndexes().clear();
                p.getCorrectCardIds().clear();
                p.getWrongCardIds().clear();
            }

            snapshot = roomManager.toStateResponse(room, false);
        }

        if (room.getRoomId() != null) {
            liveGameRoomRepository.findById(room.getRoomId()).ifPresent(dbRoom -> {
                dbRoom.setStatus(LiveRoomStatus.WAITING);
                dbRoom.setStartedAt(null);
                dbRoom.setEndedAt(null);
                liveGameRoomRepository.save(dbRoom);
            });
        }

        broadcast(room, LiveEventType.ROOM_UPDATED, snapshot);
        return snapshot;
    }

    /**
     * Ends a Live Game room (Host only), persists final standings & learning logs, and broadcasts {@code GAME_OVER}.
     */
    @Transactional
    public LiveRoomStateResponse finishRoom(String pinCode, UserPrincipal currentUser) {
        LiveRoomState room = roomManager.requireRoom(pinCode);
        synchronized (room) {
            requireHost(room, currentUser);
        }
        return finishRoomInternal(room);
    }

    /**
     * Lists recent Live Game rooms hosted by the authenticated user.
     */
    @Transactional(readOnly = true)
    public List<LiveRoomHistoryItemResponse> getHostedHistory(UserPrincipal currentUser, int limit) {
        if (currentUser == null) {
            throw new AppException(ErrorCode.UNAUTHORIZED);
        }
        int safeLimit = Math.max(1, Math.min(limit, 50));
        List<LiveGameRoom> rooms = liveGameRoomRepository.findByHostIdOrderByCreatedAtDesc(
                currentUser.getId(), PageRequest.of(0, safeLimit)
        );
        return rooms.stream()
                .map(r -> LiveRoomHistoryItemResponse.builder()
                        .roomId(r.getId())
                        .pinCode(r.getPinCode())
                        .setId(r.getFlashcardSet().getId())
                        .setTitle(r.getFlashcardSet().getTitle())
                        .gameMode(r.getGameMode())
                        .status(r.getStatus())
                        .participantCount(liveGameParticipantRepository.findByRoomIdOrderByRankPositionAsc(r.getId()).size())
                        .createdAt(r.getCreatedAt())
                        .startedAt(r.getStartedAt())
                        .endedAt(r.getEndedAt())
                        .build())
                .toList();
    }

    // =========================================================================
    // BLAST_LIVE (Shared-arena group race: +1 correct replaces ONLY blasted asteroid, -1 wrong)
    // =========================================================================

    private void assignNextBlastGroupQuestion(LiveRoomState room, LiveTeamState group, List<Flashcard> cards) {
        replaceBlastAsteroidAndAssignQuestion(room, group, cards, null);
    }

    private void replaceBlastAsteroidAndAssignQuestion(
            LiveRoomState room,
            LiveTeamState group,
            List<Flashcard> cards,
            Integer blastedOptionIndex
    ) {
        Map<Long, Flashcard> cardById = new LinkedHashMap<>();
        for (Flashcard c : cards) {
            cardById.put(c.getId(), c);
        }

        int optionCount = Math.max(3, Math.min(6, room.getNumberOfAnswers()));
        List<Long> boardIds = new ArrayList<>(group.getActiveBoardCardIds());

        // Initial spawn (or if option count changed): populate distinct cards across all slots
        if (boardIds.isEmpty() || blastedOptionIndex == null) {
            boardIds.clear();
            List<Flashcard> pool = new ArrayList<>(cards);
            Collections.shuffle(pool, random);
            Set<String> seenNorm = new HashSet<>();
            for (Flashcard c : pool) {
                if (boardIds.size() >= optionCount) {
                    break;
                }
                String ans = DistractorGenerator.extractAnswer(c, room.getPromptSide());
                String norm = DistractorGenerator.normalizeText(ans);
                String dedupeKey = "...".equals(norm) && StringUtils.hasText(c.getImageUrl())
                        ? "img:" + c.getImageUrl().trim()
                        : norm;
                if (StringUtils.hasText(ans) && seenNorm.add(dedupeKey)) {
                    boardIds.add(c.getId());
                }
            }
        } else {
            // Incremental replacement: keep surviving asteroids in place, replace ONLY the blasted slot
            int slotIdx = (blastedOptionIndex >= 0 && blastedOptionIndex < boardIds.size())
                    ? blastedOptionIndex
                    : boardIds.indexOf(group.getLastCardId());
            if (slotIdx < 0 && !boardIds.isEmpty()) {
                slotIdx = 0;
            }
            if (slotIdx >= 0 && slotIdx < boardIds.size()) {
                Long blastedCardId = boardIds.get(slotIdx);
                Set<String> survivorNorms = new HashSet<>();
                for (int i = 0; i < boardIds.size(); i++) {
                    if (i == slotIdx) {
                        continue;
                    }
                    Flashcard surv = cardById.get(boardIds.get(i));
                    if (surv != null) {
                        String sNorm = DistractorGenerator.normalizeText(
                                DistractorGenerator.extractAnswer(surv, room.getPromptSide())
                        );
                        String sKey = "...".equals(sNorm) && StringUtils.hasText(surv.getImageUrl())
                                ? "img:" + surv.getImageUrl().trim()
                                : sNorm;
                        survivorNorms.add(sKey);
                    }
                }

                List<Flashcard> pool = new ArrayList<>(cards);
                Collections.shuffle(pool, random);
                Flashcard replacement = null;
                // Prefer a fresh card (different from blasted card & not duplicating any survivor)
                for (Flashcard c : pool) {
                    if (Objects.equals(c.getId(), blastedCardId)) {
                        continue;
                    }
                    String norm = DistractorGenerator.normalizeText(
                            DistractorGenerator.extractAnswer(c, room.getPromptSide())
                    );
                    String cKey = "...".equals(norm) && StringUtils.hasText(c.getImageUrl())
                            ? "img:" + c.getImageUrl().trim()
                            : norm;
                    if (StringUtils.hasText(norm) && !survivorNorms.contains(cKey)) {
                        replacement = c;
                        break;
                    }
                }
                // Fallback for very small sets (e.g. 4 cards total with 4 asteroids): respawn blasted card in that slot
                if (replacement == null) {
                    replacement = cardById.get(blastedCardId);
                }
                if (replacement != null) {
                    boardIds.set(slotIdx, replacement.getId());
                }
            }
        }

        group.setActiveBoardCardIds(boardIds);

        // Pick next target card from active board (excluding the just-answered card whenever possible)
        List<Flashcard> activeCards = boardIds.stream()
                .map(cardById::get)
                .filter(Objects::nonNull)
                .toList();
        List<Flashcard> eligibleTargets = activeCards.stream()
                .filter(c -> activeCards.size() <= 1 || !Objects.equals(c.getId(), group.getLastCardId()))
                .toList();
        if (eligibleTargets.isEmpty()) {
            eligibleTargets = activeCards;
        }

        Flashcard chosen = eligibleTargets.get(random.nextInt(eligibleTargets.size()));
        group.setLastCardId(chosen.getId());
        group.setRoundNumber(group.getRoundNumber() + 1);

        String prompt = DistractorGenerator.extractPrompt(chosen, room.getPromptSide());
        String correctAnswer = DistractorGenerator.extractAnswer(chosen, room.getPromptSide());
        List<String> sharedOptions = activeCards.stream()
                .map(c -> DistractorGenerator.extractAnswer(c, room.getPromptSide()))
                .toList();
        List<String> sharedOptionImages = activeCards.stream()
                .map(c -> c.getImageUrl() != null ? c.getImageUrl() : "")
                .toList();

        Map<String, List<String>> optionsByMember = new LinkedHashMap<>();
        for (String memberId : group.getMemberParticipantIds()) {
            optionsByMember.put(memberId, new ArrayList<>(sharedOptions));
        }

        group.setCurrentQuestion(LiveTeamQuestionState.builder()
                .roundNumber(group.getRoundNumber())
                .cardId(chosen.getId())
                .prompt(prompt)
                .imageUrl(chosen.getImageUrl())
                .correctAnswer(correctAnswer)
                .correctHolderParticipantId(null)
                .optionsByParticipantId(optionsByMember)
                .optionImageUrls(sharedOptionImages)
                .build());
    }

    private LiveAnswerFeedbackResponse processBlastLiveSubmission(
            LiveRoomState room,
            LivePlayerState player,
            SubmitLiveAnswerRequest request,
            List<Flashcard> cards,
            Map<String, LiveCurrentQuestionResponse> nextAssignments
    ) {
        LiveTeamState group = player.getTeamName() != null ? room.getTeams().get(player.getTeamName()) : null;
        if (group == null || group.getCurrentQuestion() == null) {
            throw new AppException(ErrorCode.INVALID_REQUEST, "Không tìm thấy câu hỏi hiện tại cho nhóm của bạn");
        }
        LiveTeamQuestionState groupQuestion = group.getCurrentQuestion();
        if (request.getRoundNumber() != null && request.getRoundNumber() != group.getRoundNumber()) {
            throw new AppException(ErrorCode.INVALID_REQUEST, "Câu hỏi vòng này đã có người bắn trúng trước");
        }

        List<String> playerOptions = groupQuestion.getOptionsByParticipantId()
                .getOrDefault(player.getParticipantId(), List.of());
        String chosenAnswer = resolveChosenOption(playerOptions, request);
        boolean isCorrect = StringUtils.hasText(chosenAnswer)
                && DistractorGenerator.normalizeText(chosenAnswer)
                .equals(DistractorGenerator.normalizeText(groupQuestion.getCorrectAnswer()));

        int responseTimeMs = request.getResponseTimeMs() != null
                ? Math.max(0, request.getResponseTimeMs())
                : 1500;
        player.setAnsweredCount(player.getAnsweredCount() + 1);
        player.setTotalResponseTimeMs(player.getTotalResponseTimeMs() + responseTimeMs);

        int pointsDelta;
        if (isCorrect) {
            pointsDelta = 1;
            player.setScore(player.getScore() + 1);
            player.setCurrentProgress(player.getCurrentProgress() + 1);
            player.setCorrectCount(player.getCorrectCount() + 1);
            player.setStreak(player.getStreak() + 1);
            player.setMaxStreak(Math.max(player.getMaxStreak(), player.getStreak()));
            group.setScore(group.getScore() + 1);
            group.setCorrectCount(group.getCorrectCount() + 1);
            player.getCorrectCardIds().add(groupQuestion.getCardId());
            room.getCorrectCardCounts().merge(groupQuestion.getCardId(), 1, Integer::sum);
        } else {
            pointsDelta = -1;
            player.setScore(player.getScore() - 1);
            player.setMistakesCount(player.getMistakesCount() + 1);
            player.setStreak(0);
            group.setWrongCount(group.getWrongCount() + 1);
            player.getWrongCardIds().add(groupQuestion.getCardId());
            room.getMissedCardCounts().merge(groupQuestion.getCardId(), 1, Integer::sum);
        }

        recordAttemptReview(
                room,
                cards,
                groupQuestion.getCardId(),
                groupQuestion.getPrompt(),
                groupQuestion.getCorrectAnswer(),
                chosenAnswer,
                isCorrect,
                player.getParticipantId(),
                group.getTeamName()
        );

        LiveCurrentQuestionResponse callerNextQuestion = null;
        if (isCorrect) {
            Integer resolvedBlastedIdx = request.getSelectedOptionIndex();
            if (resolvedBlastedIdx == null || resolvedBlastedIdx < 0 || resolvedBlastedIdx >= playerOptions.size()) {
                String normCorrect = DistractorGenerator.normalizeText(groupQuestion.getCorrectAnswer());
                resolvedBlastedIdx = 0;
                for (int i = 0; i < playerOptions.size(); i++) {
                    if (DistractorGenerator.normalizeText(playerOptions.get(i)).equals(normCorrect)) {
                        resolvedBlastedIdx = i;
                        break;
                    }
                }
            }
            replaceBlastAsteroidAndAssignQuestion(room, group, cards, resolvedBlastedIdx);
            for (String memberId : group.getMemberParticipantIds()) {
                LiveCurrentQuestionResponse memberDto = toTeamPlayerQuestionDto(room, group, memberId);
                nextAssignments.put(memberId, memberDto);
                if (memberId.equals(player.getParticipantId())) {
                    callerNextQuestion = memberDto;
                }
            }
        }

        return LiveAnswerFeedbackResponse.builder()
                .participantId(player.getParticipantId())
                .nickname(player.getNickname())
                .teamName(group.getTeamName())
                .correct(isCorrect)
                .progressReset(false)
                .currentProgress(player.getCurrentProgress())
                .targetCorrectCount(room.getTargetCorrectCount())
                .pointsEarned(pointsDelta)
                .totalScore(player.getScore())
                .streak(player.getStreak())
                .prompt(groupQuestion.getPrompt())
                .selectedOptionIndex(request.getSelectedOptionIndex())
                .selectedAnswer(chosenAnswer)
                .correctAnswer(groupQuestion.getCorrectAnswer())
                .answeredByNickname(player.getNickname())
                .answeredCount(player.getAnsweredCount())
                .totalItems(room.getTargetCorrectCount())
                .progressPercent(0.0)
                .effectiveTimeMs(player.getEffectiveTimeMs())
                .penaltyMs(player.getPenaltyMs())
                .finished(false)
                .nextQuestion(callerNextQuestion)
                .leaderboard(roomManager.buildLeaderboard(room))
                .teamStandings(roomManager.buildTeamLeaderboard(room))
                .build();
    }

    // =========================================================================
    // CLASSIC_LIVE (Individual race to targetCorrectCount)
    // =========================================================================

    private LiveAnswerFeedbackResponse processClassicLiveSubmission(
            LiveRoomState room,
            LivePlayerState player,
            SubmitLiveAnswerRequest request,
            List<Flashcard> cards,
            Map<String, LiveCurrentQuestionResponse> nextAssignments
    ) {
        LiveQuestionItem currentQ = player.getCurrentQuestion();
        if (currentQ == null) {
            throw new AppException(ErrorCode.INVALID_REQUEST, "Không tìm thấy câu hỏi hiện tại");
        }
        if (request.getRoundNumber() != null && request.getRoundNumber() != player.getRoundNumber()) {
            throw new AppException(ErrorCode.INVALID_REQUEST, "Câu hỏi này đã được xử lý, vui lòng trả lời câu mới nhất");
        }

        String chosenAnswer = resolveChosenOption(currentQ.getOptions(), request);
        boolean isCorrect = evaluateQuizAnswer(currentQ, request);
        int timeLimitMs = room.getTimePerQuestionSec() * 1000;
        int responseTimeMs = request.getResponseTimeMs() != null
                ? Math.max(0, Math.min(request.getResponseTimeMs(), timeLimitMs))
                : timeLimitMs / 2;

        player.setAnsweredCount(player.getAnsweredCount() + 1);
        player.setTotalResponseTimeMs(player.getTotalResponseTimeMs() + responseTimeMs);

        int pointsEarned;
        boolean progressReset = false;
        if (isCorrect) {
            player.setCorrectCount(player.getCorrectCount() + 1);
            player.setCurrentProgress(player.getCurrentProgress() + 1);
            player.setStreak(player.getStreak() + 1);
            player.setMaxStreak(Math.max(player.getMaxStreak(), player.getStreak()));
            pointsEarned = roomManager.calculateQuizScore(true, responseTimeMs, timeLimitMs, player.getStreak());
            player.setScore(player.getScore() + pointsEarned);
            player.getCorrectCardIds().add(currentQ.getCardId());
            room.getCorrectCardCounts().merge(currentQ.getCardId(), 1, Integer::sum);
        } else {
            player.setStreak(0);
            player.setMistakesCount(player.getMistakesCount() + 1);
            pointsEarned = 0;
            player.getWrongCardIds().add(currentQ.getCardId());
            room.getMissedCardCounts().merge(currentQ.getCardId(), 1, Integer::sum);

            if (room.isResetOnWrong()) {
                player.setCurrentProgress(0);
                progressReset = true;
            }
        }
        recordAttemptReview(room, cards, currentQ.getCardId(), currentQ.getPrompt(), currentQ.getCorrectAnswer(), chosenAnswer, isCorrect, player.getParticipantId(), null);

        int target = Math.max(1, room.getTargetCorrectCount());
        LiveCurrentQuestionResponse nextQuestionDto = null;
        if (player.getCurrentProgress() >= target) {
            player.setFinished(true);
            player.setFinishedAt(Instant.now());
            room.setWinnerName(player.getNickname());
        } else {
            assignNextIndividualQuestion(room, player, cards);
            nextQuestionDto = toIndividualQuestionDto(room, player);
            nextAssignments.put(player.getParticipantId(), nextQuestionDto);
        }

        double progressPct = Math.min(100.0, Math.round((player.getCurrentProgress() * 1000.0) / target) / 10.0);
        return LiveAnswerFeedbackResponse.builder()
                .participantId(player.getParticipantId())
                .nickname(player.getNickname())
                .teamName(null)
                .correct(isCorrect)
                .progressReset(progressReset)
                .currentProgress(player.getCurrentProgress())
                .targetCorrectCount(target)
                .pointsEarned(pointsEarned)
                .totalScore(player.getScore())
                .streak(player.getStreak())
                .prompt(currentQ.getPrompt())
                .selectedAnswer(chosenAnswer)
                .correctAnswer(currentQ.getCorrectAnswer())
                .answeredByNickname(player.getNickname())
                .answeredCount(player.getAnsweredCount())
                .totalItems(target)
                .progressPercent(progressPct)
                .effectiveTimeMs(player.getEffectiveTimeMs())
                .penaltyMs(player.getPenaltyMs())
                .finished(player.isFinished())
                .nextQuestion(nextQuestionDto)
                .leaderboard(roomManager.buildLeaderboard(room))
                .teamStandings(List.of())
                .build();
    }

    // =========================================================================
    // TEAM_LIVE (Shared prompt, correct answer on ONLY 1 teammate's screen)
    // =========================================================================

    private LiveAnswerFeedbackResponse processTeamLiveSubmission(
            LiveRoomState room,
            LivePlayerState player,
            SubmitLiveAnswerRequest request,
            List<Flashcard> cards,
            Map<String, LiveCurrentQuestionResponse> nextAssignments
    ) {
        LiveTeamState team = player.getTeamName() != null ? room.getTeams().get(player.getTeamName()) : null;
        if (team == null || team.getCurrentQuestion() == null) {
            throw new AppException(ErrorCode.INVALID_REQUEST, "Không tìm thấy câu hỏi hiện tại cho đội của bạn");
        }
        LiveTeamQuestionState teamQuestion = team.getCurrentQuestion();
        if (request.getRoundNumber() != null && request.getRoundNumber() != team.getRoundNumber()) {
            throw new AppException(ErrorCode.INVALID_REQUEST, "Câu hỏi vòng này đã được đồng đội trả lời");
        }

        List<String> playerOptions = teamQuestion.getOptionsByParticipantId()
                .getOrDefault(player.getParticipantId(), List.of());
        List<Long> playerHand = team.getHandCardIdsByParticipant() != null
                ? team.getHandCardIdsByParticipant().getOrDefault(player.getParticipantId(), List.of())
                : List.of();

        String chosenAnswer = resolveChosenOption(playerOptions, request);
        boolean isCorrect;
        if (request.getSelectedOptionIndex() != null
                && request.getSelectedOptionIndex() >= 0
                && request.getSelectedOptionIndex() < playerHand.size()) {
            Long clickedCardId = playerHand.get(request.getSelectedOptionIndex());
            isCorrect = Objects.equals(clickedCardId, teamQuestion.getCardId())
                    && Objects.equals(player.getParticipantId(), teamQuestion.getCorrectHolderParticipantId());
        } else {
            isCorrect = Objects.equals(player.getParticipantId(), teamQuestion.getCorrectHolderParticipantId())
                    && StringUtils.hasText(chosenAnswer)
                    && DistractorGenerator.normalizeText(chosenAnswer)
                    .equals(DistractorGenerator.normalizeText(teamQuestion.getCorrectAnswer()));
        }

        int timeLimitMs = room.getTimePerQuestionSec() * 1000;
        int responseTimeMs = request.getResponseTimeMs() != null
                ? Math.max(0, Math.min(request.getResponseTimeMs(), timeLimitMs))
                : timeLimitMs / 2;

        player.setAnsweredCount(player.getAnsweredCount() + 1);
        player.setTotalResponseTimeMs(player.getTotalResponseTimeMs() + responseTimeMs);

        int pointsEarned;
        boolean progressReset = false;
        if (isCorrect) {
            team.setProgress(team.getProgress() + 1);
            team.setCorrectCount(team.getCorrectCount() + 1);
            player.setCorrectCount(player.getCorrectCount() + 1);
            player.setStreak(player.getStreak() + 1);
            player.setMaxStreak(Math.max(player.getMaxStreak(), player.getStreak()));
            pointsEarned = roomManager.calculateQuizScore(true, responseTimeMs, timeLimitMs, player.getStreak());
            player.setScore(player.getScore() + pointsEarned);
            team.setScore(team.getScore() + pointsEarned);
            player.getCorrectCardIds().add(teamQuestion.getCardId());
            room.getCorrectCardCounts().merge(teamQuestion.getCardId(), 1, Integer::sum);
        } else {
            team.setWrongCount(team.getWrongCount() + 1);
            player.setStreak(0);
            player.setMistakesCount(player.getMistakesCount() + 1);
            pointsEarned = 0;
            player.getWrongCardIds().add(teamQuestion.getCardId());
            room.getMissedCardCounts().merge(teamQuestion.getCardId(), 1, Integer::sum);

            if (room.isResetOnWrong()) {
                team.setProgress(0);
                progressReset = true;
            }
        }
        recordAttemptReview(room, cards, teamQuestion.getCardId(), teamQuestion.getPrompt(), teamQuestion.getCorrectAnswer(), chosenAnswer, isCorrect, player.getParticipantId(), team.getTeamName());

        int target = Math.max(1, room.getTargetCorrectCount());
        boolean teamWon = team.getProgress() >= target;
        LiveCurrentQuestionResponse callerNextQuestion = null;

        if (teamWon) {
            Instant now = Instant.now();
            team.setFinished(true);
            team.setFinishedAt(now);
            room.setWinnerTeamName(team.getTeamName());
            room.setWinnerName(team.getTeamName());
            for (String memberId : team.getMemberParticipantIds()) {
                LivePlayerState member = room.getPlayers().get(memberId);
                if (member != null) {
                    member.setFinished(true);
                    member.setFinishedAt(now);
                }
            }
        } else {
            if (isCorrect) {
                // Quizlet 4-Slot Elimination Pool: replace the answered slot in-place with a reserve card
                // if available, or mark that exact slot as ELIMINATED_SLOT_ID (rendered as a checkmark card!)
                List<Long> holderHand = team.getHandCardIdsByParticipant()
                        .get(teamQuestion.getCorrectHolderParticipantId());
                if (holderHand != null) {
                    int slotIdx = holderHand.indexOf(teamQuestion.getCardId());
                    if (slotIdx >= 0) {
                        if (!team.getReserveCardIds().isEmpty()) {
                            holderHand.set(slotIdx, team.getReserveCardIds().remove(0));
                        } else {
                            holderHand.set(slotIdx, ELIMINATED_SLOT_ID);
                        }
                    }
                }
                assignNextTeamQuestionFromHands(room, team, cards);
            } else if (progressReset) {
                // Wrong answer with reset ON -> reset pool & redeal all cards fresh across teammates
                initTeamAnswerPool(room, team, cards);
            } else {
                // Wrong answer in Fast Mode (no reset) -> keep hands intact, pick next question from remaining hands
                assignNextTeamQuestionFromHands(room, team, cards);
            }

            for (String memberId : team.getMemberParticipantIds()) {
                LiveCurrentQuestionResponse memberDto = toTeamPlayerQuestionDto(room, team, memberId);
                nextAssignments.put(memberId, memberDto);
                if (memberId.equals(player.getParticipantId())) {
                    callerNextQuestion = memberDto;
                }
            }
        }

        double progressPct = Math.min(100.0, Math.round((team.getProgress() * 1000.0) / target) / 10.0);
        return LiveAnswerFeedbackResponse.builder()
                .participantId(player.getParticipantId())
                .nickname(player.getNickname())
                .teamName(team.getTeamName())
                .correct(isCorrect)
                .progressReset(progressReset)
                .currentProgress(team.getProgress())
                .targetCorrectCount(target)
                .pointsEarned(pointsEarned)
                .totalScore(team.getScore())
                .streak(player.getStreak())
                .prompt(teamQuestion.getPrompt())
                .selectedAnswer(chosenAnswer)
                .correctAnswer(teamQuestion.getCorrectAnswer())
                .answeredByNickname(player.getNickname())
                .answeredCount(team.getCorrectCount() + team.getWrongCount())
                .totalItems(target)
                .progressPercent(progressPct)
                .effectiveTimeMs(player.getEffectiveTimeMs())
                .penaltyMs(player.getPenaltyMs())
                .finished(teamWon)
                .nextQuestion(callerNextQuestion)
                .leaderboard(roomManager.buildLeaderboard(room))
                .teamStandings(roomManager.buildTeamLeaderboard(room))
                .build();
    }

    // =========================================================================
    // MATCH_RACE_1V1
    // =========================================================================

    private LiveAnswerFeedbackResponse processMatchSubmission(
            LiveRoomState room,
            LivePlayerState player,
            SubmitLiveAnswerRequest request
    ) {
        if (request.getCardId() == null) {
            throw new AppException(ErrorCode.INVALID_REQUEST, "Thiếu cardId cho chế độ MATCH_RACE_1V1");
        }
        Long cardId = request.getCardId();
        LiveMatchPairItem boardPair = room.getMatchBoard().stream()
                .filter(pair -> pair.getCardId().equals(cardId))
                .findFirst()
                .orElseThrow(() -> new AppException(ErrorCode.INVALID_REQUEST, "cardId không thuộc bàn cờ hiện tại: " + cardId));

        boolean matched = Boolean.TRUE.equals(request.getMatched());
        int elapsedMs = request.getElapsedMs() != null ? Math.max(0, request.getElapsedMs()) : player.getTotalResponseTimeMs();
        player.setTotalResponseTimeMs(Math.max(player.getTotalResponseTimeMs(), elapsedMs));

        int totalItems = Math.max(1, room.getTotalItems());
        int pointsEarned = 0;
        if (matched) {
            boolean counted;
            if (room.getNumberOfRounds() > 1) {
                counted = player.getCurrentProgress() < totalItems;
                if (counted) {
                    player.setCurrentProgress(player.getCurrentProgress() + 1);
                    player.getClearedCardIds().add(cardId);
                    player.setCorrectCount(player.getCurrentProgress());
                    player.setAnsweredCount(player.getAnsweredCount() + 1);
                }
            } else {
                counted = player.getClearedCardIds().add(cardId);
                if (counted) {
                    player.setCorrectCount(player.getClearedCardIds().size());
                    player.setAnsweredCount(player.getClearedCardIds().size());
                    player.setCurrentProgress(player.getClearedCardIds().size());
                }
            }
            if (counted) {
                player.setStreak(player.getStreak() + 1);
                player.setMaxStreak(Math.max(player.getMaxStreak(), player.getStreak()));
                pointsEarned = roomManager.calculateMatchPairScore(elapsedMs);
                player.setScore(player.getScore() + pointsEarned);
                player.getCorrectCardIds().add(cardId);
                room.getCorrectCardCounts().merge(cardId, 1, Integer::sum);
                recordAttemptReview(
                        room, List.of(), cardId,
                        boardPair.getTerm(), boardPair.getDefinition(), boardPair.getDefinition(),
                        true, player.getParticipantId(), null
                );
            }
        } else {
            player.setStreak(0);
            player.setMistakesCount(player.getMistakesCount() + 1);
            player.setPenaltyMs(player.getPenaltyMs() + LiveRoomManager.MATCH_MISS_PENALTY_MS);
            player.getWrongCardIds().add(cardId);
            room.getMissedCardCounts().merge(cardId, 1, Integer::sum);
            recordAttemptReview(
                    room, List.of(), cardId,
                    boardPair.getTerm(), boardPair.getDefinition(),
                    StringUtils.hasText(request.getSelectedAnswer()) ? request.getSelectedAnswer() : "Ghép sai",
                    false, player.getParticipantId(), null
            );
        }

        int currentProgress = room.getNumberOfRounds() > 1
                ? player.getCurrentProgress()
                : player.getClearedCardIds().size();
        if (currentProgress >= totalItems && !player.isFinished()) {
            player.setFinished(true);
            player.setFinishedAt(Instant.now());
            if (room.getWinnerName() == null) {
                room.setWinnerName(player.getNickname());
            }
        }

        double progress = Math.min(100.0, Math.round((currentProgress * 1000.0) / totalItems) / 10.0);
        return LiveAnswerFeedbackResponse.builder()
                .participantId(player.getParticipantId())
                .nickname(player.getNickname())
                .teamName(player.getTeamName())
                .correct(matched)
                .progressReset(false)
                .currentProgress(currentProgress)
                .targetCorrectCount(totalItems)
                .pointsEarned(pointsEarned)
                .totalScore(player.getScore())
                .streak(player.getStreak())
                .correctAnswer(null)
                .answeredByNickname(player.getNickname())
                .answeredCount(currentProgress)
                .totalItems(totalItems)
                .progressPercent(progress)
                .effectiveTimeMs(player.getEffectiveTimeMs())
                .penaltyMs(player.getPenaltyMs())
                .finished(player.isFinished())
                .leaderboard(roomManager.buildLeaderboard(room))
                .teamStandings(List.of())
                .build();
    }

    // =========================================================================
    // Question & Distributed Team Option Generators
    // =========================================================================

    private static String buildLiveAnswerDedupKey(Flashcard card, PromptSide promptSide) {
        String ans = DistractorGenerator.extractAnswer(card, promptSide);
        String trimmed = ans == null ? "" : ans.trim();
        if (trimmed.isEmpty() || "...".equals(trimmed)) {
            if (StringUtils.hasText(card.getImageUrl())) {
                return "img:" + card.getImageUrl().trim();
            }
            return "card:" + card.getId();
        }
        return DistractorGenerator.normalizeText(trimmed);
    }

    private void assignNextIndividualQuestion(LiveRoomState room, LivePlayerState player, List<Flashcard> allCards) {
        Flashcard target = pickNextCard(allCards, player.getLastCardId());
        int nextRound = player.getRoundNumber() + 1;
        String prompt = DistractorGenerator.extractPrompt(target, room.getPromptSide());
        String correctAnswer = DistractorGenerator.extractAnswer(target, room.getPromptSide());

        // Select 1 target + up to 3 distinct distractor Flashcard objects directly so every option
        // (including image-only cards whose text is "...") keeps its exact card imageUrl & index.
        Set<String> seenKeys = new HashSet<>();
        seenKeys.add(buildLiveAnswerDedupKey(target, room.getPromptSide()));
        List<Flashcard> distractorPool = new ArrayList<>();
        for (Flashcard c : allCards) {
            if (Objects.equals(c.getId(), target.getId())) {
                continue;
            }
            String ans = DistractorGenerator.extractAnswer(c, room.getPromptSide());
            if (!StringUtils.hasText(ans) && !StringUtils.hasText(c.getImageUrl())) {
                continue;
            }
            String key = buildLiveAnswerDedupKey(c, room.getPromptSide());
            if (seenKeys.add(key)) {
                distractorPool.add(c);
            }
        }
        Collections.shuffle(distractorPool, random);

        List<Flashcard> optionCards = new ArrayList<>(4);
        optionCards.add(target);
        int distractorLimit = Math.min(3, distractorPool.size());
        for (int i = 0; i < distractorLimit; i++) {
            optionCards.add(distractorPool.get(i));
        }
        Collections.shuffle(optionCards, random);

        List<String> options = new ArrayList<>(optionCards.size());
        List<String> optionImages = new ArrayList<>(optionCards.size());
        int correctIdx = 0;
        for (int i = 0; i < optionCards.size(); i++) {
            Flashcard oc = optionCards.get(i);
            if (Objects.equals(oc.getId(), target.getId())) {
                correctIdx = i;
            }
            options.add(DistractorGenerator.extractAnswer(oc, room.getPromptSide()));
            optionImages.add(oc.getImageUrl() != null ? oc.getImageUrl() : "");
        }

        player.setRoundNumber(nextRound);
        player.setLastCardId(target.getId());
        player.setCurrentQuestion(LiveQuestionItem.builder()
                .questionIndex(nextRound - 1)
                .cardId(target.getId())
                .prompt(prompt)
                .imageUrl(target.getImageUrl())
                .options(options)
                .optionImageUrls(optionImages)
                .correctAnswer(correctAnswer)
                .correctOptionIndex(correctIdx)
                .timeLimitSec(room.getTimePerQuestionSec())
                .build());
    }

    /**
     * Initializes the authentic Quizlet Live Elimination Pool for a team:
     * picks {@code targetCorrectCount} cards (at least 1 per member when target &lt; memberCount),
     * deals up to 4 disjoint answers onto each teammate's screen, and queues the rest in reserve.
     */
    private void initTeamAnswerPool(LiveRoomState room, LiveTeamState team, List<Flashcard> allCards) {
        List<String> members = team.getMemberParticipantIds();
        int target = Math.max(1, room.getTargetCorrectCount());
        int poolSize = Math.max(target, Math.min(allCards.size(), members.size()));

        // Prefer unique answers (image-only cards deduplicated by imageUrl so all image cards stay eligible)
        List<Flashcard> shuffled = new ArrayList<>(allCards);
        Collections.shuffle(shuffled, random);

        List<Long> poolCardIds = new ArrayList<>(poolSize);
        Set<String> seenAnswers = new HashSet<>();
        for (Flashcard c : shuffled) {
            if (poolCardIds.size() >= poolSize) {
                break;
            }
            String key = buildLiveAnswerDedupKey(c, room.getPromptSide());
            if (StringUtils.hasText(key) && seenAnswers.add(key)) {
                poolCardIds.add(c.getId());
            }
        }
        // If the set has fewer unique answers than poolSize, fill remaining slots cleanly
        int cursor = 0;
        while (poolCardIds.size() < poolSize && !shuffled.isEmpty()) {
            poolCardIds.add(shuffled.get(cursor % shuffled.size()).getId());
            cursor++;
        }
        Collections.shuffle(poolCardIds, random);

        Map<String, List<Long>> hands = new LinkedHashMap<>();
        for (String memberId : members) {
            hands.put(memberId, new ArrayList<>(TEAM_OPTIONS_PER_PLAYER));
        }

        List<Long> reserve = new ArrayList<>();
        int maxVisible = members.size() * TEAM_OPTIONS_PER_PLAYER;
        int idx = 0;
        for (Long cardId : poolCardIds) {
            if (idx < maxVisible) {
                String memberId = members.get(idx % members.size());
                hands.get(memberId).add(cardId);
            } else {
                reserve.add(cardId);
            }
            idx++;
        }

        team.setHandCardIdsByParticipant(hands);
        team.setReserveCardIds(reserve);
        assignNextTeamQuestionFromHands(room, team, allCards);
    }

    /**
     * Picks the next shared team prompt from the answers currently visible on teammates' screens,
     * guaranteeing EXACTLY ONE teammate holds the correct answer while hands shrink as cards are eliminated.
     */
    private void assignNextTeamQuestionFromHands(LiveRoomState room, LiveTeamState team, List<Flashcard> allCards) {
        Map<Long, Flashcard> cardById = new HashMap<>(allCards.size());
        for (Flashcard c : allCards) {
            cardById.put(c.getId(), c);
        }

        List<String> members = team.getMemberParticipantIds();
        List<String[]> candidates = new ArrayList<>(); // [memberId, cardIdStr]
        for (String memberId : members) {
            List<Long> hand = team.getHandCardIdsByParticipant().getOrDefault(memberId, List.of());
            for (Long cardId : hand) {
                if (cardId != null && cardId > 0 && cardById.containsKey(cardId)) {
                    candidates.add(new String[]{memberId, String.valueOf(cardId)});
                }
            }
        }

        if (candidates.isEmpty()) {
            initTeamAnswerPool(room, team, allCards);
            return;
        }

        // Avoid repeating the exact same card twice in a row when other cards remain
        List<String[]> preferred = candidates;
        if (team.getLastCardId() != null && candidates.size() > 1) {
            String lastIdStr = String.valueOf(team.getLastCardId());
            List<String[]> filtered = candidates.stream()
                    .filter(pair -> !pair[1].equals(lastIdStr))
                    .toList();
            if (!filtered.isEmpty()) {
                preferred = filtered;
            }
        }

        String[] picked = preferred.get(random.nextInt(preferred.size()));
        String correctHolderId = picked[0];
        Flashcard target = cardById.get(Long.valueOf(picked[1]));

        int nextRound = team.getRoundNumber() + 1;
        String prompt = DistractorGenerator.extractPrompt(target, room.getPromptSide());
        String correctAnswer = DistractorGenerator.extractAnswer(target, room.getPromptSide());
        String correctDedupKey = buildLiveAnswerDedupKey(target, room.getPromptSide());

        Map<String, List<String>> optionsByMember = new LinkedHashMap<>();
        Map<String, List<String>> optionImagesByMember = new LinkedHashMap<>();
        for (String memberId : members) {
            List<Long> hand = team.getHandCardIdsByParticipant().getOrDefault(memberId, List.of());
            List<String> memberOptions = new ArrayList<>(hand.size());
            List<String> memberImages = new ArrayList<>(hand.size());
            boolean isHolder = memberId.equals(correctHolderId);
            for (Long cid : hand) {
                if (Objects.equals(cid, ELIMINATED_SLOT_ID)) {
                    memberOptions.add(ELIMINATED_OPTION_TOKEN);
                    memberImages.add("");
                    continue;
                }
                Flashcard c = cardById.get(cid);
                if (c == null) {
                    continue;
                }
                String ans = DistractorGenerator.extractAnswer(c, room.getPromptSide());
                // Guarantee non-holders never show a duplicate of the correct answer (without colliding on image-only "...")
                if (!isHolder && buildLiveAnswerDedupKey(c, room.getPromptSide()).equals(correctDedupKey)) {
                    memberOptions.add(ELIMINATED_OPTION_TOKEN);
                    memberImages.add("");
                    continue;
                }
                memberOptions.add(ans);
                memberImages.add(c.getImageUrl() != null ? c.getImageUrl() : "");
            }
            optionsByMember.put(memberId, memberOptions);
            optionImagesByMember.put(memberId, memberImages);
        }

        team.setRoundNumber(nextRound);
        team.setLastCardId(target.getId());
        team.setCurrentQuestion(LiveTeamQuestionState.builder()
                .roundNumber(nextRound)
                .cardId(target.getId())
                .prompt(prompt)
                .imageUrl(target.getImageUrl())
                .correctAnswer(correctAnswer)
                .correctHolderParticipantId(correctHolderId)
                .optionsByParticipantId(optionsByMember)
                .optionImageUrlsByParticipantId(optionImagesByMember)
                .build());
    }

    private Flashcard pickNextCard(List<Flashcard> allCards, Long lastCardId) {
        if (allCards.size() == 1) {
            return allCards.get(0);
        }
        List<Flashcard> candidates = allCards.stream()
                .filter(c -> !Objects.equals(c.getId(), lastCardId))
                .toList();
        if (candidates.isEmpty()) {
            candidates = allCards;
        }
        return candidates.get(random.nextInt(candidates.size()));
    }

    private LiveCurrentQuestionResponse toIndividualQuestionDto(LiveRoomState room, LivePlayerState player) {
        LiveQuestionItem q = player.getCurrentQuestion();
        return LiveCurrentQuestionResponse.builder()
                .participantId(player.getParticipantId())
                .teamName(null)
                .roundNumber(player.getRoundNumber())
                .cardId(q.getCardId())
                .prompt(q.getPrompt())
                .imageUrl(q.getImageUrl())
                .options(q.getOptions())
                .optionImageUrls(q.getOptionImageUrls())
                .currentProgress(player.getCurrentProgress())
                .targetCorrectCount(room.getTargetCorrectCount())
                .resetOnWrong(room.isResetOnWrong())
                .build();
    }

    private LiveCurrentQuestionResponse toTeamPlayerQuestionDto(
            LiveRoomState room,
            LiveTeamState team,
            String participantId
    ) {
        LiveTeamQuestionState q = team.getCurrentQuestion();
        List<String> memberOptions = q.getOptionsByParticipantId().getOrDefault(participantId, List.of());
        List<String> memberOptionImages =
                q.getOptionImageUrlsByParticipantId() != null && q.getOptionImageUrlsByParticipantId().containsKey(participantId)
                        ? q.getOptionImageUrlsByParticipantId().get(participantId)
                        : q.getOptionImageUrls();
        return LiveCurrentQuestionResponse.builder()
                .participantId(participantId)
                .teamName(team.getTeamName())
                .roundNumber(team.getRoundNumber())
                .cardId(q.getCardId())
                .prompt(q.getPrompt())
                .imageUrl(q.getImageUrl())
                .options(memberOptions)
                .optionImageUrls(memberOptionImages)
                .currentProgress(team.getProgress())
                .targetCorrectCount(room.getTargetCorrectCount())
                .resetOnWrong(room.isResetOnWrong())
                .build();
    }

    // =========================================================================
    // Finish, Persistence & Most Missed Cards
    // =========================================================================

    private LiveRoomStateResponse finishRoomInternal(LiveRoomState room) {
        LiveRoomStateResponse finalSnapshot;
        List<LiveParticipantResponse> finalLeaderboard;
        List<LivePlayerState> playerStatesSnapshot;
        boolean shouldPersist;
        Instant endedAt = Instant.now();

        synchronized (room) {
            if (room.getStatus() == LiveRoomStatus.FINISHED && room.isPersisted()) {
                return roomManager.toStateResponse(room, false, buildMostMissedCards(room));
            }
            room.setStatus(LiveRoomStatus.FINISHED);
            room.setEndedAt(endedAt);
            finalLeaderboard = roomManager.buildLeaderboard(room);
            playerStatesSnapshot = new ArrayList<>(room.getPlayers().values());
            shouldPersist = !room.isPersisted();
            room.setPersisted(true);
            finalSnapshot = roomManager.toStateResponse(
                    room,
                    false,
                    buildMostMissedCards(room),
                    buildSetCardStats(room),
                    new ArrayList<>(room.getAttemptReviews())
            );
        }

        if (shouldPersist) {
            persistFinalResults(room, finalLeaderboard, playerStatesSnapshot, endedAt);
        }

        broadcast(room, LiveEventType.GAME_OVER, finalSnapshot);
        return finalSnapshot;
    }

    private void recordAttemptReview(
            LiveRoomState room,
            List<Flashcard> cards,
            Long cardId,
            String prompt,
            String correctAnswer,
            String selectedAnswer,
            boolean correct,
            String participantId,
            String teamName
    ) {
        if (cardId == null) {
            return;
        }
        // Keep the INITIAL attempt per (teamName or participantId, cardId) just like Quizlet's "Câu trả lời ban đầu"
        boolean alreadyRecorded = room.getAttemptReviews().stream().anyMatch(r ->
                Objects.equals(r.getCardId(), cardId)
                        && (teamName != null
                        ? Objects.equals(r.getTeamName(), teamName)
                        : Objects.equals(r.getParticipantId(), participantId))
        );
        if (alreadyRecorded) {
            return;
        }
        Flashcard card = cards.stream().filter(c -> Objects.equals(c.getId(), cardId)).findFirst().orElse(null);
        room.getAttemptReviews().add(LiveAttemptReviewResponse.builder()
                .cardId(cardId)
                .term(card != null ? card.getTerm() : prompt)
                .definition(card != null ? card.getDefinition() : correctAnswer)
                .prompt(prompt)
                .correctAnswer(correctAnswer)
                .selectedAnswer(selectedAnswer)
                .correct(correct)
                .participantId(participantId)
                .teamName(teamName)
                .build());
    }

    private List<LiveCardStatResponse> buildSetCardStats(LiveRoomState room) {
        List<Flashcard> allCards = flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(room.getSetId());
        List<LiveCardStatResponse> stats = new ArrayList<>(allCards.size());
        for (Flashcard c : allCards) {
            int correctCnt = room.getCorrectCardCounts().getOrDefault(c.getId(), 0);
            int wrongCnt = room.getMissedCardCounts().getOrDefault(c.getId(), 0);
            stats.add(LiveCardStatResponse.builder()
                    .cardId(c.getId())
                    .term(c.getTerm())
                    .definition(c.getDefinition())
                    .prompt(DistractorGenerator.extractPrompt(c, room.getPromptSide()))
                    .correctAnswer(DistractorGenerator.extractAnswer(c, room.getPromptSide()))
                    .correctCount(correctCnt)
                    .wrongCount(wrongCnt)
                    .build());
        }
        return stats;
    }

    private List<LiveMissedCardResponse> buildMostMissedCards(LiveRoomState room) {
        if (room.getMissedCardCounts().isEmpty()) {
            return List.of();
        }
        Map<Long, Flashcard> cardById = new HashMap<>();
        flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(room.getSetId())
                .forEach(c -> cardById.put(c.getId(), c));

        return room.getMissedCardCounts().entrySet().stream()
                .sorted(Map.Entry.<Long, Integer>comparingByValue(Comparator.reverseOrder()))
                .limit(10)
                .map(e -> {
                    Flashcard card = cardById.get(e.getKey());
                    if (card == null) {
                        return null;
                    }
                    return LiveMissedCardResponse.builder()
                            .cardId(card.getId())
                            .term(card.getTerm())
                            .definition(card.getDefinition())
                            .missCount(e.getValue())
                            .build();
                })
                .filter(Objects::nonNull)
                .toList();
    }

    private void persistFinalResults(
            LiveRoomState room,
            List<LiveParticipantResponse> finalLeaderboard,
            List<LivePlayerState> playerStates,
            Instant endedAt
    ) {
        LiveGameRoom dbRoom = liveGameRoomRepository.findById(room.getRoomId()).orElse(null);
        if (dbRoom == null) {
            return;
        }
        dbRoom.setStatus(LiveRoomStatus.FINISHED);
        dbRoom.setEndedAt(endedAt);
        liveGameRoomRepository.save(dbRoom);

        Map<String, Integer> rankByParticipantId = new HashMap<>();
        for (LiveParticipantResponse entry : finalLeaderboard) {
            rankByParticipantId.put(entry.getParticipantId(), entry.getRank());
        }

        List<LiveGameParticipant> dbParticipants = new ArrayList<>();
        for (LivePlayerState p : playerStates) {
            User userRef = p.getUserId() != null ? userRepository.findById(p.getUserId()).orElse(null) : null;
            dbParticipants.add(LiveGameParticipant.builder()
                    .room(dbRoom)
                    .user(userRef)
                    .nickname(p.getNickname())
                    .teamName(p.getTeamName())
                    .finalScore(p.getScore())
                    .correctCount(p.getCorrectCount())
                    .rankPosition(rankByParticipantId.get(p.getParticipantId()))
                    .build());
        }
        if (!dbParticipants.isEmpty()) {
            liveGameParticipantRepository.saveAll(dbParticipants);
        }

        FlashcardSet setRef = dbRoom.getFlashcardSet();
        Map<Long, Flashcard> cardById = new HashMap<>();
        flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(room.getSetId())
                .forEach(c -> cardById.put(c.getId(), c));

        List<LearningLog> logs = new ArrayList<>();
        List<Long> usersToRefreshDkt = new ArrayList<>();
        for (LivePlayerState p : playerStates) {
            if (p.getUserId() == null) {
                continue;
            }
            User userRef = userRepository.findById(p.getUserId()).orElse(null);
            if (userRef == null) {
                continue;
            }
            boolean hasAnyLog = false;
            for (Long cardId : p.getCorrectCardIds()) {
                Flashcard card = cardById.get(cardId);
                if (card != null) {
                    logs.add(LearningLog.builder()
                            .user(userRef)
                            .card(card)
                            .flashcardSet(setRef)
                            .studyMode(LIVE_GAME_STUDY_MODE)
                            .correct(true)
                            .reviewedAt(endedAt)
                            .build());
                    hasAnyLog = true;
                }
            }
            for (Long cardId : p.getWrongCardIds()) {
                Flashcard card = cardById.get(cardId);
                if (card != null) {
                    logs.add(LearningLog.builder()
                            .user(userRef)
                            .card(card)
                            .flashcardSet(setRef)
                            .studyMode(LIVE_GAME_STUDY_MODE)
                            .correct(false)
                            .reviewedAt(endedAt)
                            .build());
                    hasAnyLog = true;
                }
            }
            if (hasAnyLog) {
                usersToRefreshDkt.add(userRef.getId());
            }
        }

        if (!logs.isEmpty()) {
            learningLogRepository.saveAll(logs);
            for (Long userId : usersToRefreshDkt) {
                asyncDktService.refreshKnowledgeStateAsync(userId, room.getSetId());
            }
        }
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    private List<LiveMatchPairItem> buildMatchBoard(List<Flashcard> allCards, int requestedPairs) {
        List<Flashcard> pool = new ArrayList<>(allCards);
        Collections.shuffle(pool, random);
        int count = Math.min(requestedPairs, pool.size());

        List<LiveMatchPairItem> board = new ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            Flashcard card = pool.get(i);
            board.add(LiveMatchPairItem.builder()
                    .pairIndex(i)
                    .cardId(card.getId())
                    .term(card.getTerm())
                    .definition(card.getDefinition())
                    .imageUrl(card.getImageUrl())
                    .build());
        }
        return board;
    }

    private int findOptionIndex(List<String> options, String correctAnswer) {
        String normalizedCorrect = DistractorGenerator.normalizeText(correctAnswer);
        for (int i = 0; i < options.size(); i++) {
            if (DistractorGenerator.normalizeText(options.get(i)).equals(normalizedCorrect)) {
                return i;
            }
        }
        return 0;
    }

    private boolean evaluateQuizAnswer(LiveQuestionItem question, SubmitLiveAnswerRequest request) {
        if (request.getSelectedOptionIndex() != null) {
            int idx = request.getSelectedOptionIndex();
            return idx >= 0 && idx < question.getOptions().size() && idx == question.getCorrectOptionIndex();
        }
        if (StringUtils.hasText(request.getSelectedAnswer())) {
            return DistractorGenerator.normalizeText(request.getSelectedAnswer())
                    .equals(DistractorGenerator.normalizeText(question.getCorrectAnswer()));
        }
        return false;
    }

    private String resolveChosenOption(List<String> options, SubmitLiveAnswerRequest request) {
        if (request.getSelectedOptionIndex() != null) {
            int idx = request.getSelectedOptionIndex();
            if (idx >= 0 && idx < options.size()) {
                return options.get(idx);
            }
            return null;
        }
        return request.getSelectedAnswer();
    }

    private void broadcast(LiveRoomState room, LiveEventType type, Object payload) {
        LiveGameEvent<Object> event = LiveGameEvent.of(
                type,
                room.getPinCode(),
                room.getGameMode(),
                room.getStatus(),
                payload
        );
        messagingTemplate.convertAndSend(LiveRoomManager.TOPIC_PREFIX + room.getPinCode(), event);
    }

    private void sendToPlayer(LiveRoomState room, String participantId, LiveEventType type, Object payload) {
        LiveGameEvent<Object> event = LiveGameEvent.of(
                type,
                room.getPinCode(),
                room.getGameMode(),
                room.getStatus(),
                payload
        );
        messagingTemplate.convertAndSend(LiveRoomManager.playerTopic(room.getPinCode(), participantId), event);
    }

    private void requireHost(LiveRoomState room, UserPrincipal currentUser) {
        if (currentUser == null) {
            throw new AppException(ErrorCode.UNAUTHORIZED);
        }
        boolean isHost = Objects.equals(room.getHostId(), currentUser.getId());
        boolean isAdmin = currentUser.getRole() == Role.ADMIN;
        if (!isHost && !isAdmin) {
            throw new AppException(ErrorCode.FORBIDDEN, "Chỉ chủ phòng (Host) mới có quyền thực hiện thao tác này");
        }
    }

    private boolean needsTeamAssignment(LiveRoomState room) {
        if (room.getTeams().isEmpty()) {
            return true;
        }
        int assignedMembers = room.getTeams().values().stream()
                .mapToInt(t -> t.getMemberParticipantIds().size())
                .sum();
        if (assignedMembers != room.getPlayers().size()) {
            return true;
        }
        return room.getPlayers().values().stream().anyMatch(p -> !StringUtils.hasText(p.getTeamName()));
    }

    private LivePlayerState resolvePlayer(LiveRoomState room, String participantId, Long userId, String wsSessionId) {
        if (StringUtils.hasText(participantId) && room.getPlayers().containsKey(participantId.trim())) {
            return room.getPlayers().get(participantId.trim());
        }
        if (userId != null) {
            LivePlayerState byUser = findPlayerByUserId(room, userId);
            if (byUser != null) {
                return byUser;
            }
        }
        if (StringUtils.hasText(wsSessionId)) {
            return findPlayerBySessionId(room, wsSessionId);
        }
        return null;
    }

    private LivePlayerState findPlayerByUserId(LiveRoomState room, Long userId) {
        for (LivePlayerState p : room.getPlayers().values()) {
            if (Objects.equals(p.getUserId(), userId)) {
                return p;
            }
        }
        return null;
    }

    private LivePlayerState findPlayerBySessionId(LiveRoomState room, String sessionId) {
        for (LivePlayerState p : room.getPlayers().values()) {
            if (Objects.equals(p.getSessionId(), sessionId)) {
                return p;
            }
        }
        return null;
    }

    private String resolveNickname(String requestedNickname, User user) {
        if (StringUtils.hasText(requestedNickname)) {
            return requestedNickname;
        }
        if (user != null) {
            if (StringUtils.hasText(user.getFullName())) {
                return user.getFullName().trim();
            }
            return user.getUsername();
        }
        throw new AppException(ErrorCode.INVALID_REQUEST, "Vui lòng nhập tên hiển thị (nickname) để vào phòng");
    }

    private String deduplicateNickname(LiveRoomState room, String desired, String excludeParticipantId) {
        String candidate = desired;
        int suffix = 2;
        while (isNicknameTaken(room, candidate, excludeParticipantId)) {
            candidate = desired + " #" + suffix++;
        }
        return candidate;
    }

    private boolean isNicknameTaken(LiveRoomState room, String nickname, String excludeParticipantId) {
        for (LivePlayerState p : room.getPlayers().values()) {
            if (excludeParticipantId != null && excludeParticipantId.equals(p.getParticipantId())) {
                continue;
            }
            if (p.getNickname() != null && p.getNickname().equalsIgnoreCase(nickname)) {
                return true;
            }
        }
        return false;
    }

    private String normalizeMascotTheme(String theme) {
        if ("SPACE".equalsIgnoreCase(theme)) {
            return "SPACE";
        }
        if ("NATURE".equalsIgnoreCase(theme)) {
            return "NATURE";
        }
        return "ANIMALS";
    }

    private FlashcardSet loadAccessibleSet(Long setId, String shareToken, UserPrincipal currentUser) {
        FlashcardSet set = flashcardSetRepository.findByIdAndDeletedAtIsNull(setId)
                .orElseThrow(() -> new AppException(ErrorCode.SET_NOT_FOUND));

        if (set.getVisibility() == Visibility.PUBLIC) {
            return set;
        }
        if (currentUser != null) {
            boolean isOwner = set.getOwner().getId().equals(currentUser.getId());
            boolean isAdmin = currentUser.getRole() == Role.ADMIN;
            if (isOwner || isAdmin) {
                return set;
            }
        }
        if (set.getVisibility() == Visibility.LINK_ONLY
                && shareToken != null
                && shareToken.equals(set.getShareToken())) {
            return set;
        }
        throw new AppException(ErrorCode.FORBIDDEN, "Bạn không có quyền truy cập bộ thẻ này");
    }
}
