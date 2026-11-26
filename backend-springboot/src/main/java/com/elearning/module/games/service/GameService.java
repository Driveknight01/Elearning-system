package com.elearning.module.games.service;

import com.elearning.common.exception.AppException;
import com.elearning.common.exception.ErrorCode;
import com.elearning.module.flashcard.entity.Flashcard;
import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.flashcard.entity.Visibility;
import com.elearning.module.flashcard.repository.FlashcardRepository;
import com.elearning.module.flashcard.repository.FlashcardSetRepository;
import com.elearning.module.games.dto.LeaderboardEntryResponse;
import com.elearning.module.games.dto.LeaderboardResponse;
import com.elearning.module.games.dto.SubmitGameScoreRequest;
import com.elearning.module.games.dto.SubmitGameScoreResponse;
import com.elearning.module.games.entity.GameScore;
import com.elearning.module.games.entity.GameType;
import com.elearning.module.games.repository.GameScoreRepository;
import com.elearning.module.study.entity.LearningLog;
import com.elearning.module.study.repository.LearningLogRepository;
import com.elearning.module.study.service.AsyncDktService;
import com.elearning.module.user.entity.Role;
import com.elearning.module.user.entity.User;
import com.elearning.module.user.repository.UserRepository;
import com.elearning.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Handles minigame score submission, personal-best detection, leaderboard queries
 * for MATCH, BLAST, GEMS, and BLOCKS, and mistake logging to {@code learning_logs}.
 */
@Service
@RequiredArgsConstructor
public class GameService {

    private static final int DEFAULT_LEADERBOARD_LIMIT = 10;
    private static final int MAX_LEADERBOARD_LIMIT = 50;

    private final GameScoreRepository gameScoreRepository;
    private final FlashcardSetRepository flashcardSetRepository;
    private final FlashcardRepository flashcardRepository;
    private final LearningLogRepository learningLogRepository;
    private final UserRepository userRepository;
    private final AsyncDktService asyncDktService;

    @Transactional
    public SubmitGameScoreResponse submitScore(UserPrincipal currentUser, SubmitGameScoreRequest request) {
        if (currentUser == null) {
            throw new AppException(ErrorCode.UNAUTHORIZED);
        }

        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));

        FlashcardSet set = loadAccessibleSet(request.getSetId(), request.getShareToken(), currentUser);

        GameType gameType = request.getGameType();
        List<Long> wrongCardIds = request.getWrongCardIds() != null ? request.getWrongCardIds() : List.of();
        int mistakesCount = request.getMistakesCount() != null
                ? request.getMistakesCount()
                : wrongCardIds.size();

        List<GameScore> previousScores = gameScoreRepository.findByUserIdAndFlashcardSetIdAndGameType(
                user.getId(), set.getId(), gameType
        );

        GameScore newScore = GameScore.builder()
                .user(user)
                .flashcardSet(set)
                .gameType(gameType)
                .score(request.getScore())
                .timeMs(request.getTimeMs())
                .mistakesCount(mistakesCount)
                .playedAt(Instant.now())
                .build();

        boolean personalBest = previousScores.stream()
                .allMatch(prev -> isBetterScore(newScore, prev, gameType));

        GameScore savedScore = gameScoreRepository.save(newScore);

        int loggedMistakesCount = logMistakes(user, set, gameType, wrongCardIds);
        if (loggedMistakesCount > 0) {
            scheduleAsyncDktRefresh(user.getId(), set.getId());
        }

        return SubmitGameScoreResponse.builder()
                .scoreId(savedScore.getId())
                .setId(set.getId())
                .gameType(gameType)
                .score(savedScore.getScore())
                .timeMs(savedScore.getTimeMs())
                .mistakesCount(savedScore.getMistakesCount())
                .personalBest(personalBest)
                .loggedMistakesCount(loggedMistakesCount)
                .playedAt(savedScore.getPlayedAt())
                .build();
    }

    @Transactional(readOnly = true)
    public LeaderboardResponse getLeaderboard(
            UserPrincipal currentUser,
            Long setId,
            GameType gameType,
            Integer limit,
            String shareToken
    ) {
        FlashcardSet set = loadAccessibleSet(setId, shareToken, currentUser);
        GameType safeGameType = gameType != null ? gameType : GameType.MATCH;
        int safeLimit = clampLimit(limit);

        PageRequest fetchWindow = PageRequest.of(0, Math.max(safeLimit * 5, 50));
        List<GameScore> rawScores = safeGameType == GameType.MATCH
                ? gameScoreRepository.findTopForMatch(set.getId(), safeGameType, fetchWindow)
                : gameScoreRepository.findTopByScore(set.getId(), safeGameType, fetchWindow);

        // Keep each player's best record while preserving leaderboard ordering.
        Map<Long, GameScore> bestByUser = new LinkedHashMap<>();
        for (GameScore gs : rawScores) {
            bestByUser.putIfAbsent(gs.getUser().getId(), gs);
        }

        Long currentUserId = currentUser != null ? currentUser.getId() : null;
        List<LeaderboardEntryResponse> entries = new ArrayList<>();
        LeaderboardEntryResponse personalBest = null;

        int rank = 1;
        for (GameScore gs : bestByUser.values()) {
            boolean isCurrent = currentUserId != null && currentUserId.equals(gs.getUser().getId());
            LeaderboardEntryResponse entry = toLeaderboardEntry(rank, gs, isCurrent);
            if (entries.size() < safeLimit) {
                entries.add(entry);
            }
            if (isCurrent) {
                personalBest = entry;
            }
            rank++;
        }

        if (personalBest == null && currentUserId != null) {
            personalBest = resolvePersonalBestEntry(currentUserId, set.getId(), safeGameType);
        }

        return LeaderboardResponse.builder()
                .setId(set.getId())
                .setTitle(set.getTitle())
                .gameType(safeGameType)
                .entries(entries)
                .personalBest(personalBest)
                .build();
    }

    private int logMistakes(User user, FlashcardSet set, GameType gameType, List<Long> wrongCardIds) {
        if (wrongCardIds == null || wrongCardIds.isEmpty()) {
            return 0;
        }

        Map<Long, Flashcard> cardById = flashcardRepository
                .findAllByFlashcardSetIdOrderByOrderIndexAsc(set.getId())
                .stream()
                .collect(Collectors.toMap(Flashcard::getId, Function.identity()));

        Instant now = Instant.now();
        List<LearningLog> logs = new ArrayList<>();
        for (Long cardId : wrongCardIds) {
            if (cardId == null) {
                continue;
            }
            Flashcard card = cardById.get(cardId);
            if (card == null) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Thẻ không thuộc bộ thẻ này: cardId=" + cardId);
            }
            logs.add(LearningLog.builder()
                    .user(user)
                    .card(card)
                    .flashcardSet(set)
                    .studyMode(gameType.toLearningLogStudyMode())
                    .fsrsRating(null)
                    .correct(false)
                    .reviewedAt(now)
                    .build());
        }

        if (!logs.isEmpty()) {
            learningLogRepository.saveAll(logs);
        }
        return logs.size();
    }

    private LeaderboardEntryResponse resolvePersonalBestEntry(Long userId, Long setId, GameType gameType) {
        List<GameScore> userScores = gameScoreRepository.findByUserIdAndFlashcardSetIdAndGameType(userId, setId, gameType);
        if (userScores.isEmpty()) {
            return null;
        }

        Comparator<GameScore> comparator = gameType == GameType.MATCH
                ? Comparator.comparingInt(GameScore::getTimeMs)
                .thenComparingInt(GameScore::getMistakesCount)
                .thenComparing(GameScore::getPlayedAt)
                : Comparator.comparingInt(GameScore::getScore).reversed()
                .thenComparingInt(GameScore::getTimeMs)
                .thenComparing(GameScore::getPlayedAt);

        return userScores.stream()
                .min(comparator)
                .map(gs -> toLeaderboardEntry(0, gs, true))
                .orElse(null);
    }

    private static boolean isBetterScore(GameScore candidate, GameScore baseline, GameType gameType) {
        if (gameType == GameType.MATCH) {
            if (candidate.getTimeMs() != baseline.getTimeMs()) {
                return candidate.getTimeMs() < baseline.getTimeMs();
            }
            return candidate.getMistakesCount() < baseline.getMistakesCount();
        }
        if (candidate.getScore() != baseline.getScore()) {
            return candidate.getScore() > baseline.getScore();
        }
        return candidate.getTimeMs() < baseline.getTimeMs();
    }

    private static LeaderboardEntryResponse toLeaderboardEntry(int rank, GameScore gs, boolean currentUser) {
        User u = gs.getUser();
        return LeaderboardEntryResponse.builder()
                .rank(rank)
                .userId(u.getId())
                .username(u.getUsername())
                .displayName(u.getFullName())
                .avatarUrl(u.getAvatarUrl())
                .score(gs.getScore())
                .timeMs(gs.getTimeMs())
                .mistakesCount(gs.getMistakesCount())
                .playedAt(gs.getPlayedAt())
                .currentUser(currentUser)
                .build();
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

    private void scheduleAsyncDktRefresh(Long userId, Long setId) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    asyncDktService.refreshKnowledgeStateAsync(userId, setId);
                }
            });
        } else {
            asyncDktService.refreshKnowledgeStateAsync(userId, setId);
        }
    }

    private static int clampLimit(Integer limit) {
        if (limit == null) {
            return DEFAULT_LEADERBOARD_LIMIT;
        }
        return Math.max(1, Math.min(limit, MAX_LEADERBOARD_LIMIT));
    }
}
