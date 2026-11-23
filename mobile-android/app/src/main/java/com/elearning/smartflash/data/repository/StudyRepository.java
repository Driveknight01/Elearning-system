package com.elearning.smartflash.data.repository;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Handler;
import android.os.Looper;

import com.elearning.smartflash.data.local.db.AppDatabase;
import com.elearning.smartflash.data.local.db.FlashcardDao;
import com.elearning.smartflash.data.local.db.OfflineFlashcardEntity;
import com.elearning.smartflash.data.local.db.OfflineFlashcardSetEntity;
import com.elearning.smartflash.data.local.db.OfflineReviewLogDao;
import com.elearning.smartflash.data.local.db.OfflineReviewLogEntity;
import com.elearning.smartflash.data.local.prefs.TokenManager;
import com.elearning.smartflash.data.remote.api.RetrofitClient;
import com.elearning.smartflash.data.remote.api.StudyApiService;
import com.elearning.smartflash.data.remote.dto.ApiResponse;
import com.elearning.smartflash.data.remote.dto.DueCardsResponseDto;
import com.elearning.smartflash.data.remote.dto.FlashcardItemDto;
import com.elearning.smartflash.data.remote.dto.FlashcardSetDetailDto;
import com.elearning.smartflash.data.remote.dto.IntervalPreviewDto;
import com.elearning.smartflash.data.remote.dto.SetMasterySummaryDto;
import com.elearning.smartflash.data.remote.dto.SmartSessionResponseDto;
import com.elearning.smartflash.data.remote.dto.StudyCardItemDto;
import com.elearning.smartflash.data.remote.dto.StudyReviewRequestDto;
import com.elearning.smartflash.data.remote.dto.StudyReviewResponseDto;
import com.elearning.smartflash.data.remote.dto.UserSummaryDto;
import com.elearning.smartflash.domain.fsrs.FsrsCardState;
import com.elearning.smartflash.domain.fsrs.FsrsRating;
import com.elearning.smartflash.domain.fsrs.FsrsReviewResult;
import com.elearning.smartflash.domain.fsrs.FsrsState;
import com.elearning.smartflash.domain.fsrs.LocalFsrsCalculator;
import com.elearning.smartflash.util.ApiErrorParser;
import com.elearning.smartflash.util.TimeUtils;
import com.elearning.smartflash.worker.WorkManagerSync;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import retrofit2.Response;

/**
 * Offline-first repository orchestrating spaced repetition study sessions across
 * Spring Boot API, RoomDB cache/queue, {@link LocalFsrsCalculator}, and {@link WorkManagerSync}.
 */
public class StudyRepository {

    public interface ResultCallback<T> {
        void onSuccess(T data);
        void onError(String message);
    }

    private static final String DEFAULT_STUDY_MODE = "FLASHCARD_FSRS";
    private static final double WEAK_MASTERY_THRESHOLD = 0.6;
    private static final long GUEST_USER_ID = 0L;

    private final Context appContext;
    private final StudyApiService studyApi;
    private final FlashcardDao flashcardDao;
    private final OfflineReviewLogDao reviewLogDao;
    private final TokenManager tokenManager;
    private final LocalFsrsCalculator fsrsCalculator;
    private final ExecutorService ioExecutor;
    private final Handler mainHandler;

    public StudyRepository(Context context) {
        this.appContext = context.getApplicationContext();
        this.studyApi = RetrofitClient.getInstance(appContext).getStudyApi();
        AppDatabase db = AppDatabase.getInstance(appContext);
        this.flashcardDao = db.flashcardDao();
        this.reviewLogDao = db.offlineReviewLogDao();
        this.tokenManager = TokenManager.getInstance(appContext);
        this.fsrsCalculator = new LocalFsrsCalculator();
        this.ioExecutor = Executors.newFixedThreadPool(2);
        this.mainHandler = new Handler(Looper.getMainLooper());
    }

    public void loadSmartSession(
            Long setId,
            int limit,
            boolean starredOnly,
            String shareToken,
            ResultCallback<SmartSessionResponseDto> callback
    ) {
        ioExecutor.execute(() -> {
            long userId = resolveCurrentUserId();
            if (isOnlineAndAuthenticated()) {
                try {
                    Response<ApiResponse<SmartSessionResponseDto>> response = studyApi
                            .getSmartSession(setId, limit, starredOnly, shareToken)
                            .execute();
                    if (response.isSuccessful()
                            && response.body() != null
                            && response.body().isSuccess()
                            && response.body().getData() != null) {
                        SmartSessionResponseDto remote = response.body().getData();
                        remote.setOfflineFallback(false);
                        cacheRemoteSmartSession(userId, remote, shareToken);
                        postSuccess(callback, remote);
                        return;
                    }
                    // If server returned business/permission error (403/404), do not mask it unless offline
                    if (response.code() >= 400 && response.code() < 500) {
                        postError(callback, ApiErrorParser.parseResponseError(response, "Không thể tải phiên học"));
                        return;
                    }
                } catch (Exception ignored) {
                    // Fall back to local RoomDB below
                }
            }

            SmartSessionResponseDto localSession = buildOfflineSmartSession(userId, setId, limit, starredOnly);
            if (localSession != null) {
                postSuccess(callback, localSession);
            } else {
                postError(callback, "Chưa có dữ liệu học ngoại tuyến. Vui lòng kết nối mạng để tải bộ thẻ.");
            }
        });
    }

    public void loadDueCards(
            Long setId,
            int limit,
            boolean includeNew,
            String shareToken,
            ResultCallback<DueCardsResponseDto> callback
    ) {
        ioExecutor.execute(() -> {
            long userId = resolveCurrentUserId();
            if (isOnlineAndAuthenticated()) {
                try {
                    Response<ApiResponse<DueCardsResponseDto>> response = studyApi
                            .getDueCards(setId, limit, includeNew, shareToken)
                            .execute();
                    if (response.isSuccessful()
                            && response.body() != null
                            && response.body().isSuccess()
                            && response.body().getData() != null) {
                        DueCardsResponseDto remote = response.body().getData();
                        cacheStudyCardList(userId, remote.getCards());
                        postSuccess(callback, remote);
                        return;
                    }
                } catch (Exception ignored) {
                    // Fall back to local RoomDB below
                }
            }

            long now = System.currentTimeMillis();
            List<OfflineFlashcardEntity> localDue = setId != null
                    ? flashcardDao.getDueOrNewCardsForSet(userId, setId, now, limit)
                    : flashcardDao.getAllDueCards(userId, now, limit);

            List<StudyCardItemDto> items = new ArrayList<>();
            for (OfflineFlashcardEntity entity : localDue) {
                if (!includeNew && entity.getStateCode() == FsrsState.NEW.getCode()) {
                    continue;
                }
                items.add(toStudyCardItemDto(entity, now));
            }
            DueCardsResponseDto offline = new DueCardsResponseDto();
            offline.setTotalDueCount(items.size());
            offline.setReturnedCount(items.size());
            offline.setCards(items);
            postSuccess(callback, offline);
        });
    }

    /**
     * Caches a {@link FlashcardSetDetailDto} into RoomDB for offline study without overwriting
     * existing local FSRS scheduling progress for cards already stored.
     */
    public void cacheSetForOffline(FlashcardSetDetailDto setDetail, ResultCallback<Integer> callback) {
        ioExecutor.execute(() -> {
            if (setDetail == null || setDetail.getId() == null) {
                postError(callback, "Bộ thẻ không hợp lệ");
                return;
            }
            long userId = resolveCurrentUserId();
            long now = System.currentTimeMillis();

            OfflineFlashcardSetEntity setEntity = new OfflineFlashcardSetEntity();
            setEntity.setUserId(userId);
            setEntity.setSetId(setDetail.getId());
            setEntity.setTitle(setDetail.getTitle());
            setEntity.setDescription(setDetail.getDescription());
            setEntity.setTermLang(setDetail.getTermLang());
            setEntity.setDefLang(setDetail.getDefLang());
            setEntity.setShareToken(setDetail.getShareToken());
            List<FlashcardItemDto> remoteCards = setDetail.getCards();
            setEntity.setTotalCards(remoteCards != null ? remoteCards.size() : 0);
            setEntity.setOverallMastery(0.5);
            setEntity.setDktModelVersion("offline-fsrs");
            setEntity.setDktFallbackActive(true);
            setEntity.setSyncedAtEpochMs(now);
            flashcardDao.upsertSet(setEntity);

            int cachedCount = 0;
            if (remoteCards != null && !remoteCards.isEmpty()) {
                List<OfflineFlashcardEntity> entities = new ArrayList<>(remoteCards.size());
                for (int i = 0; i < remoteCards.size(); i++) {
                    FlashcardItemDto cardDto = remoteCards.get(i);
                    if (cardDto.getId() == null) {
                        continue;
                    }
                    OfflineFlashcardEntity existing = flashcardDao.getCard(userId, cardDto.getId());
                    OfflineFlashcardEntity entity = existing != null ? existing : new OfflineFlashcardEntity();
                    entity.setUserId(userId);
                    entity.setCardId(cardDto.getId());
                    entity.setSetId(setDetail.getId());
                    entity.setSetTitle(setDetail.getTitle());
                    entity.setTerm(cardDto.getTerm());
                    entity.setDefinition(cardDto.getDefinition());
                    entity.setHint(cardDto.getHint());
                    entity.setImageUrl(cardDto.getImageUrl());
                    entity.setAudioUrl(cardDto.getAudioUrl());
                    entity.setConceptTag(cardDto.getConceptTag());
                    entity.setOrderIndex(cardDto.getOrderIndex() != null ? cardDto.getOrderIndex() : i);
                    if (existing == null) {
                        entity.applyFsrsState(FsrsCardState.newCard(now), 0.0, now);
                        entity.setDktMasteryProb(0.5);
                    } else {
                        entity.setUpdatedAtEpochMs(now);
                    }
                    entities.add(entity);
                }
                flashcardDao.upsertCards(entities);
                cachedCount = entities.size();
            }
            postSuccess(callback, cachedCount);
        });
    }

    /**
     * Records a card rating offline-first: updates RoomDB immediately using {@link LocalFsrsCalculator},
     * then sends to Spring Boot {@code /study/review} if online or queues into {@link OfflineReviewLogEntity}
     * and triggers {@link WorkManagerSync} when offline/failing.
     */
    public void recordReview(
            long setId,
            long cardId,
            int ratingCode,
            int responseTimeMs,
            String studyMode,
            String shareToken,
            ResultCallback<StudyReviewResponseDto> callback
    ) {
        ioExecutor.execute(() -> {
            long userId = resolveCurrentUserId();
            long now = System.currentTimeMillis();
            String safeMode = (studyMode != null && !studyMode.trim().isEmpty())
                    ? studyMode.trim()
                    : DEFAULT_STUDY_MODE;

            OfflineFlashcardEntity localCard = flashcardDao.getCard(userId, cardId);
            FsrsCardState currentState = localCard != null
                    ? localCard.toFsrsCardState()
                    : FsrsCardState.newCard(now);

            FsrsReviewResult localResult = fsrsCalculator.review(currentState, ratingCode, now);
            FsrsCardState nextState = localResult.getNextState();

            if (localCard != null) {
                localCard.applyFsrsState(nextState, fsrsCalculator.calculateRetrievability(nextState, now), now);
                flashcardDao.upsertCard(localCard);
            }

            if (isOnlineAndAuthenticated()) {
                StudyReviewRequestDto request = new StudyReviewRequestDto(
                        cardId,
                        ratingCode,
                        Math.max(0, responseTimeMs),
                        safeMode,
                        TimeUtils.toIsoUtc(now),
                        shareToken
                );
                try {
                    Response<ApiResponse<StudyReviewResponseDto>> response = studyApi
                            .recordReview(request)
                            .execute();
                    if (response.isSuccessful()
                            && response.body() != null
                            && response.body().isSuccess()
                            && response.body().getData() != null) {
                        StudyReviewResponseDto serverRes = response.body().getData();
                        serverRes.setQueuedOffline(false);
                        if (localCard != null) {
                            syncSingleServerResponseToLocal(userId, localCard, serverRes, now);
                        }
                        postSuccess(callback, serverRes);
                        return;
                    }
                    if (response.code() >= 400 && response.code() < 500 && response.code() != 401 && response.code() != 408 && response.code() != 429) {
                        postError(callback, ApiErrorParser.parseResponseError(response, "Không thể ghi nhận lượt học"));
                        return;
                    }
                } catch (Exception ignored) {
                    // Fall through to offline queue
                }
            }

            if (tokenManager.isLoggedIn() && userId > 0L) {
                OfflineReviewLogEntity log = new OfflineReviewLogEntity();
                log.setUserId(userId);
                log.setCardId(cardId);
                log.setSetId(setId);
                log.setRating(ratingCode);
                log.setResponseTimeMs(Math.max(0, responseTimeMs));
                log.setStudyMode(safeMode);
                log.setReviewedAtEpochMs(now);
                log.setShareToken(shareToken);
                log.setSyncStatus(OfflineReviewLogEntity.SYNC_STATUS_PENDING);
                log.setRetryCount(0);
                log.setCreatedAtEpochMs(now);
                reviewLogDao.insertLog(log);

                WorkManagerSync.enqueueSync(appContext);
            }

            double localMastery = localCard != null ? localCard.getDktMasteryProb() : 0.5;
            StudyReviewResponseDto offlineRes = toOfflineReviewResponse(
                    setId,
                    cardId,
                    localResult,
                    localMastery,
                    now,
                    tokenManager.isLoggedIn() && userId > 0L
            );
            postSuccess(callback, offlineRes);
        });
    }

    public void getSetMasterySummary(
            long setId,
            String shareToken,
            ResultCallback<SetMasterySummaryDto> callback
    ) {
        ioExecutor.execute(() -> {
            long userId = resolveCurrentUserId();
            if (isOnlineAndAuthenticated()) {
                try {
                    Response<ApiResponse<SetMasterySummaryDto>> response = studyApi
                            .getSetMasterySummary(setId, shareToken)
                            .execute();
                    if (response.isSuccessful()
                            && response.body() != null
                            && response.body().isSuccess()
                            && response.body().getData() != null) {
                        postSuccess(callback, response.body().getData());
                        return;
                    }
                } catch (Exception ignored) {
                    // Fall back to local summary
                }
            }

            OfflineFlashcardSetEntity setEntity = flashcardDao.getSet(userId, setId);
            List<OfflineFlashcardEntity> cards = flashcardDao.getCardsBySet(userId, setId);
            if (setEntity == null && cards.isEmpty()) {
                postError(callback, "Chưa có dữ liệu thống kê ngoại tuyến cho bộ thẻ này.");
                return;
            }
            postSuccess(callback, buildOfflineMasterySummary(setId, setEntity, cards));
        });
    }

    public void getPendingSyncCount(ResultCallback<Integer> callback) {
        ioExecutor.execute(() -> {
            long userId = resolveCurrentUserId();
            if (userId <= 0L) {
                postSuccess(callback, 0);
                return;
            }
            postSuccess(callback, reviewLogDao.countPendingLogs(userId));
        });
    }

    public void triggerManualSync() {
        WorkManagerSync.enqueueSync(appContext);
    }

    private void cacheRemoteSmartSession(long userId, SmartSessionResponseDto remote, String shareToken) {
        long now = System.currentTimeMillis();
        if (remote.getSetId() != null) {
            OfflineFlashcardSetEntity existingSet = flashcardDao.getSet(userId, remote.getSetId());
            OfflineFlashcardSetEntity setEntity = existingSet != null ? existingSet : new OfflineFlashcardSetEntity();
            setEntity.setUserId(userId);
            setEntity.setSetId(remote.getSetId());
            setEntity.setTitle(remote.getSetTitle());
            setEntity.setTermLang(remote.getTermLang());
            setEntity.setDefLang(remote.getDefLang());
            setEntity.setShareToken(shareToken != null ? shareToken : setEntity.getShareToken());
            setEntity.setTotalCards(remote.getTotalCardsInSet());
            setEntity.setOverallMastery(remote.getOverallMastery());
            setEntity.setDktModelVersion(remote.getDktModelVersion());
            setEntity.setDktFallbackActive(remote.isDktFallbackActive());
            setEntity.setSyncedAtEpochMs(now);
            flashcardDao.upsertSet(setEntity);
        }
        cacheStudyCardList(userId, remote.getCards());
    }

    private void cacheStudyCardList(long userId, List<StudyCardItemDto> cards) {
        if (cards == null || cards.isEmpty()) {
            return;
        }
        long now = System.currentTimeMillis();
        boolean hasPendingLogs = userId > 0L && reviewLogDao.countPendingLogs(userId) > 0;
        List<OfflineFlashcardEntity> entities = new ArrayList<>(cards.size());

        for (int i = 0; i < cards.size(); i++) {
            StudyCardItemDto dto = cards.get(i);
            if (dto.getCardId() == null) {
                continue;
            }
            OfflineFlashcardEntity existing = flashcardDao.getCard(userId, dto.getCardId());
            OfflineFlashcardEntity entity = existing != null ? existing : new OfflineFlashcardEntity();
            entity.setUserId(userId);
            entity.setCardId(dto.getCardId());
            entity.setSetId(dto.getSetId() != null ? dto.getSetId() : 0L);
            entity.setSetTitle(dto.getSetTitle());
            entity.setTerm(dto.getTerm());
            entity.setDefinition(dto.getDefinition());
            entity.setHint(dto.getHint());
            entity.setImageUrl(dto.getImageUrl());
            entity.setAudioUrl(dto.getAudioUrl());
            entity.setConceptTag(dto.getConceptTag());
            entity.setOrderIndex(dto.getOrderIndex() != null ? dto.getOrderIndex() : i);
            entity.setStarred(dto.isStarred());

            // Preserve newer local FSRS state if offline logs are still pending sync
            if (existing == null || !hasPendingLogs) {
                entity.setStateCode(FsrsState.fromNameOrCode(dto.getState(), dto.getStateCode()).getCode());
                entity.setStability(dto.getStability());
                entity.setDifficulty(dto.getDifficulty());
                entity.setRetrievability(dto.getRetrievability());
                entity.setReps(dto.getReps());
                entity.setLapses(dto.getLapses());
                entity.setLastReviewAtEpochMs(TimeUtils.parseNullableIsoToEpochMs(dto.getLastReviewAt()));
                entity.setNextReviewAtEpochMs(TimeUtils.parseIsoToEpochMs(dto.getNextReviewAt(), now));
                entity.setDktMasteryProb(dto.getDktMasteryProb());
                entity.setUpdatedAtEpochMs(now);
            }
            entities.add(entity);
        }
        flashcardDao.upsertCards(entities);
    }

    private SmartSessionResponseDto buildOfflineSmartSession(
            long userId,
            Long setId,
            int limit,
            boolean starredOnly
    ) {
        long now = System.currentTimeMillis();
        OfflineFlashcardSetEntity setEntity = setId != null ? flashcardDao.getSet(userId, setId) : null;
        List<OfflineFlashcardEntity> allCards = setId != null
                ? flashcardDao.getCardsBySet(userId, setId)
                : flashcardDao.getAllDueCards(userId, now, limit);

        if (allCards == null || allCards.isEmpty()) {
            return null;
        }

        List<OfflineFlashcardEntity> dueAndWeak = new ArrayList<>();
        List<OfflineFlashcardEntity> dueOnly = new ArrayList<>();
        List<OfflineFlashcardEntity> weakOnly = new ArrayList<>();
        List<OfflineFlashcardEntity> newCards = new ArrayList<>();
        List<OfflineFlashcardEntity> extraCards = new ArrayList<>();

        int dueCount = 0;
        int weakCount = 0;
        int newCount = 0;
        double masterySum = 0.0;

        for (OfflineFlashcardEntity card : allCards) {
            masterySum += card.getDktMasteryProb();
            if (starredOnly && !card.isStarred()) {
                continue;
            }
            if (card.getStateCode() == FsrsState.NEW.getCode()) {
                newCount++;
                newCards.add(card);
                continue;
            }
            boolean isDue = card.getNextReviewAtEpochMs() <= now;
            boolean isWeak = card.getDktMasteryProb() < WEAK_MASTERY_THRESHOLD;
            if (isDue) dueCount++;
            if (isWeak) weakCount++;

            if (isDue && isWeak) {
                dueAndWeak.add(card);
            } else if (isDue) {
                dueOnly.add(card);
            } else if (isWeak) {
                weakOnly.add(card);
            } else {
                extraCards.add(card);
            }
        }

        dueAndWeak.sort(Comparator.comparingDouble(OfflineFlashcardEntity::getDktMasteryProb)
                .thenComparingLong(OfflineFlashcardEntity::getNextReviewAtEpochMs));
        dueOnly.sort(Comparator.comparingLong(OfflineFlashcardEntity::getNextReviewAtEpochMs));
        weakOnly.sort(Comparator.comparingDouble(OfflineFlashcardEntity::getDktMasteryProb));

        List<OfflineFlashcardEntity> prioritized = new ArrayList<>(allCards.size());
        prioritized.addAll(dueAndWeak);
        prioritized.addAll(dueOnly);
        prioritized.addAll(weakOnly);
        prioritized.addAll(newCards);
        prioritized.addAll(extraCards);

        int safeLimit = Math.max(1, limit);
        List<OfflineFlashcardEntity> selected = prioritized.size() > safeLimit
                ? prioritized.subList(0, safeLimit)
                : prioritized;

        List<StudyCardItemDto> dtoList = new ArrayList<>(selected.size());
        for (OfflineFlashcardEntity entity : selected) {
            dtoList.add(toStudyCardItemDto(entity, now));
        }

        SmartSessionResponseDto session = new SmartSessionResponseDto();
        session.setSetId(setId);
        session.setSetTitle(setEntity != null
                ? setEntity.getTitle()
                : (setId == null ? "Ôn tập thông minh (Ngoại tuyến)" : "Bộ thẻ ngoại tuyến"));
        session.setTermLang(setEntity != null ? setEntity.getTermLang() : null);
        session.setDefLang(setEntity != null ? setEntity.getDefLang() : null);
        session.setTotalCardsInSet(allCards.size());
        session.setDueCount(dueCount);
        session.setWeakCount(weakCount);
        session.setNewCount(newCount);
        session.setOverallMastery(setEntity != null ? setEntity.getOverallMastery() : masterySum / allCards.size());
        session.setDktModelVersion("offline-fsrs");
        session.setDktFallbackActive(true);
        session.setOfflineFallback(true);
        session.setCards(dtoList);
        return session;
    }

    private StudyCardItemDto toStudyCardItemDto(OfflineFlashcardEntity entity, long now) {
        FsrsCardState state = entity.toFsrsCardState();
        double retrievability = fsrsCalculator.calculateRetrievability(state, now);
        boolean due = entity.getStateCode() != FsrsState.NEW.getCode() && entity.getNextReviewAtEpochMs() <= now;
        boolean weak = entity.getDktMasteryProb() < WEAK_MASTERY_THRESHOLD;

        StudyCardItemDto dto = new StudyCardItemDto();
        dto.setCardId(entity.getCardId());
        dto.setSetId(entity.getSetId());
        dto.setSetTitle(entity.getSetTitle());
        dto.setTerm(entity.getTerm());
        dto.setDefinition(entity.getDefinition());
        dto.setHint(entity.getHint());
        dto.setImageUrl(entity.getImageUrl());
        dto.setAudioUrl(entity.getAudioUrl());
        dto.setConceptTag(entity.getConceptTag());
        dto.setOrderIndex(entity.getOrderIndex());
        dto.setStarred(entity.isStarred());
        dto.setState(state.getState().name());
        dto.setStateCode(state.getState().getCode());
        dto.setStability(entity.getStability());
        dto.setDifficulty(entity.getDifficulty());
        dto.setRetrievability(retrievability);
        dto.setReps(entity.getReps());
        dto.setLapses(entity.getLapses());
        dto.setLastReviewAt(entity.getLastReviewAtEpochMs() != null
                ? TimeUtils.toIsoUtc(entity.getLastReviewAtEpochMs())
                : null);
        dto.setNextReviewAt(TimeUtils.toIsoUtc(entity.getNextReviewAtEpochMs()));
        dto.setDue(due);
        dto.setDktMasteryProb(entity.getDktMasteryProb());
        dto.setWeak(weak);
        dto.setPriorityReason(resolvePriorityReason(state.getState(), due, weak));
        dto.setIntervalPreviews(buildIntervalPreviews(state, now));
        return dto;
    }

    private String resolvePriorityReason(FsrsState state, boolean due, boolean weak) {
        if (state == FsrsState.NEW) return "NEW_CARD";
        if (due && weak) return "DUE_AND_WEAK";
        if (due) return "DUE_FSRS";
        if (weak) return "WEAK_DKT";
        return "REVIEW_EXTRA";
    }

    private Map<Integer, IntervalPreviewDto> buildIntervalPreviews(FsrsCardState state, long now) {
        Map<FsrsRating, FsrsReviewResult> preview = fsrsCalculator.previewAllRatings(state, now);
        Map<Integer, IntervalPreviewDto> out = new LinkedHashMap<>();
        for (FsrsRating rating : FsrsRating.values()) {
            FsrsReviewResult res = preview.get(rating);
            out.put(rating.getCode(), new IntervalPreviewDto(
                    rating.name(),
                    rating.getCode(),
                    res.getNextState().getState().name(),
                    res.getNextState().getScheduledDays(),
                    res.getScheduledSeconds(),
                    res.getFormattedLabel()
            ));
        }
        return out;
    }

    private void syncSingleServerResponseToLocal(
            long userId,
            OfflineFlashcardEntity localCard,
            StudyReviewResponseDto serverRes,
            long now
    ) {
        int stateCode = FsrsState.fromNameOrCode(serverRes.getState(), serverRes.getStateCode()).getCode();
        Integer lastRatingCode = serverRes.getRatingCode() >= 1 && serverRes.getRatingCode() <= 4
                ? serverRes.getRatingCode()
                : localCard.getLastRatingCode();
        Long lastReviewMs = TimeUtils.parseNullableIsoToEpochMs(serverRes.getLastReviewAt());
        long nextReviewMs = TimeUtils.parseIsoToEpochMs(serverRes.getNextReviewAt(), now);

        flashcardDao.updateCardProgress(
                userId,
                localCard.getCardId(),
                stateCode,
                serverRes.getStability(),
                serverRes.getDifficulty(),
                localCard.getRetrievability(),
                serverRes.getElapsedDays(),
                serverRes.getScheduledDays(),
                serverRes.getReps(),
                serverRes.getLapses(),
                lastRatingCode,
                lastReviewMs,
                nextReviewMs,
                serverRes.getDktMasteryProb(),
                now
        );
    }

    private StudyReviewResponseDto toOfflineReviewResponse(
            long setId,
            long cardId,
            FsrsReviewResult result,
            double dktMasteryProb,
            long now,
            boolean queuedOffline
    ) {
        FsrsCardState next = result.getNextState();
        StudyReviewResponseDto dto = new StudyReviewResponseDto();
        dto.setCardId(cardId);
        dto.setSetId(setId);
        dto.setRating(result.getRating().name());
        dto.setRatingCode(result.getRating().getCode());
        dto.setState(next.getState().name());
        dto.setStateCode(next.getState().getCode());
        dto.setStability(next.getStability());
        dto.setDifficulty(next.getDifficulty());
        dto.setRetrievabilityBeforeReview(result.getRetrievabilityBeforeReview());
        dto.setElapsedDays(next.getElapsedDays());
        dto.setScheduledDays(next.getScheduledDays());
        dto.setScheduledSeconds(result.getScheduledSeconds());
        dto.setScheduledLabel(result.getFormattedLabel());
        dto.setReps(next.getReps());
        dto.setLapses(next.getLapses());
        dto.setLastReviewAt(next.getLastReviewAtEpochMs() != null
                ? TimeUtils.toIsoUtc(next.getLastReviewAtEpochMs())
                : TimeUtils.toIsoUtc(now));
        dto.setNextReviewAt(TimeUtils.toIsoUtc(next.getNextReviewAtEpochMs()));
        dto.setDktMasteryProb(dktMasteryProb);
        dto.setDktAsyncTriggered(false);
        dto.setNextIntervalPreviews(buildIntervalPreviews(next, now));
        dto.setQueuedOffline(queuedOffline);
        return dto;
    }

    private SetMasterySummaryDto buildOfflineMasterySummary(
            long setId,
            OfflineFlashcardSetEntity setEntity,
            List<OfflineFlashcardEntity> cards
    ) {
        long now = System.currentTimeMillis();
        int mastered = 0;
        int learning = 0;
        int newCount = 0;
        int dueCount = 0;
        int weakCount = 0;
        double sum = 0.0;
        List<Long> weakCardIds = new ArrayList<>();
        Map<Long, Double> cardMasteries = new LinkedHashMap<>();

        for (OfflineFlashcardEntity card : cards) {
            double m = card.getDktMasteryProb();
            sum += m;
            cardMasteries.put(card.getCardId(), m);
            if (m < WEAK_MASTERY_THRESHOLD) {
                weakCount++;
                weakCardIds.add(card.getCardId());
            }
            if (card.getStateCode() == FsrsState.NEW.getCode()) {
                newCount++;
            } else {
                if (card.getNextReviewAtEpochMs() <= now) {
                    dueCount++;
                }
                if (card.getStateCode() == FsrsState.REVIEW.getCode() && m >= 0.75) {
                    mastered++;
                } else {
                    learning++;
                }
            }
        }

        SetMasterySummaryDto summary = new SetMasterySummaryDto();
        summary.setSetId(setId);
        summary.setSetTitle(setEntity != null ? setEntity.getTitle() : "Bộ thẻ ngoại tuyến");
        summary.setTotalCards(cards.size());
        summary.setMasteredCount(mastered);
        summary.setLearningCount(learning);
        summary.setNewCount(newCount);
        summary.setDueCount(dueCount);
        summary.setWeakCount(weakCount);
        summary.setOverallMastery(cards.isEmpty() ? 0.5 : sum / cards.size());
        summary.setWeakCardIds(weakCardIds);
        summary.setCardMasteries(cardMasteries);
        summary.setDktModelVersion("offline-fsrs");
        summary.setDktFallbackActive(true);
        summary.setUpdatedAt(TimeUtils.toIsoUtc(now));
        return summary;
    }

    private long resolveCurrentUserId() {
        UserSummaryDto user = tokenManager.getUser();
        if (user != null && user.getId() != null) {
            return user.getId();
        }
        return GUEST_USER_ID;
    }

    private boolean isOnlineAndAuthenticated() {
        return tokenManager.isLoggedIn() && isNetworkAvailable();
    }

    private boolean isNetworkAvailable() {
        ConnectivityManager cm = (ConnectivityManager) appContext.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) {
            return false;
        }
        Network activeNetwork = cm.getActiveNetwork();
        if (activeNetwork == null) {
            return false;
        }
        NetworkCapabilities caps = cm.getNetworkCapabilities(activeNetwork);
        return caps != null && (
                caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                        || caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)
                        || caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
        );
    }

    private <T> void postSuccess(ResultCallback<T> callback, T data) {
        if (callback == null) return;
        mainHandler.post(() -> callback.onSuccess(data));
    }

    private <T> void postError(ResultCallback<T> callback, String message) {
        if (callback == null) return;
        mainHandler.post(() -> callback.onError(message));
    }
}
