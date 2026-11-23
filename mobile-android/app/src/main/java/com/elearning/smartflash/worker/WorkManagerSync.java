package com.elearning.smartflash.worker;

import android.content.Context;

import androidx.annotation.NonNull;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import com.elearning.smartflash.data.local.db.AppDatabase;
import com.elearning.smartflash.data.local.db.FlashcardDao;
import com.elearning.smartflash.data.local.db.OfflineFlashcardEntity;
import com.elearning.smartflash.data.local.db.OfflineReviewLogDao;
import com.elearning.smartflash.data.local.db.OfflineReviewLogEntity;
import com.elearning.smartflash.data.local.prefs.TokenManager;
import com.elearning.smartflash.data.remote.api.RetrofitClient;
import com.elearning.smartflash.data.remote.api.StudyApiService;
import com.elearning.smartflash.data.remote.dto.ApiResponse;
import com.elearning.smartflash.data.remote.dto.StudyReviewRequestDto;
import com.elearning.smartflash.data.remote.dto.StudyReviewResponseDto;
import com.elearning.smartflash.data.remote.dto.SyncBatchReviewRequestDto;
import com.elearning.smartflash.data.remote.dto.SyncBatchReviewResponseDto;
import com.elearning.smartflash.data.remote.dto.UserSummaryDto;
import com.elearning.smartflash.domain.fsrs.FsrsRating;
import com.elearning.smartflash.domain.fsrs.FsrsState;
import com.elearning.smartflash.util.ApiErrorParser;
import com.elearning.smartflash.util.TimeUtils;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

import retrofit2.Response;

/**
 * Schedules and executes background synchronization of queued offline FSRS review logs
 * from RoomDB to Spring Boot {@code POST /api/v1/study/sync-batch} once network connectivity returns.
 */
public final class WorkManagerSync {

    public static final String ONE_TIME_WORK_NAME = "smartflash_study_sync_once";
    public static final String PERIODIC_WORK_NAME = "smartflash_study_sync_periodic";

    private static final int MAX_BATCH_SIZE = 200;
    private static final long SYNCED_LOG_RETENTION_MS = 7L * 24L * 60L * 60L * 1000L;

    private WorkManagerSync() {
    }

    /**
     * Enqueues a connected-network sync job immediately (or runs as soon as network is available).
     */
    public static void enqueueSync(Context context) {
        Constraints constraints = new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build();

        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(StudySyncWorker.class)
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
                .build();

        WorkManager.getInstance(context.getApplicationContext())
                .enqueueUniqueWork(ONE_TIME_WORK_NAME, ExistingWorkPolicy.REPLACE, request);
    }

    /**
     * Registers a lightweight periodic safety-net sync every 6 hours when connected.
     */
    public static void schedulePeriodicSync(Context context) {
        Constraints constraints = new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build();

        PeriodicWorkRequest periodicRequest = new PeriodicWorkRequest.Builder(
                StudySyncWorker.class,
                6,
                TimeUnit.HOURS
        )
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 1, TimeUnit.MINUTES)
                .build();

        WorkManager.getInstance(context.getApplicationContext())
                .enqueueUniquePeriodicWork(
                        PERIODIC_WORK_NAME,
                        ExistingPeriodicWorkPolicy.KEEP,
                        periodicRequest
                );
    }

    public static void cancelAll(Context context) {
        WorkManager manager = WorkManager.getInstance(context.getApplicationContext());
        manager.cancelUniqueWork(ONE_TIME_WORK_NAME);
        manager.cancelUniqueWork(PERIODIC_WORK_NAME);
    }

    /**
     * Background worker pushing queued {@link OfflineReviewLogEntity} rows in batches of up to 200 items.
     */
    public static class StudySyncWorker extends Worker {

        public StudySyncWorker(@NonNull Context context, @NonNull WorkerParameters params) {
            super(context, params);
        }

        @NonNull
        @Override
        public Result doWork() {
            Context appContext = getApplicationContext();
            TokenManager tokenManager = TokenManager.getInstance(appContext);
            UserSummaryDto user = tokenManager.getUser();
            if (!tokenManager.isLoggedIn() || user == null || user.getId() == null) {
                return Result.success();
            }

            long userId = user.getId();
            AppDatabase db = AppDatabase.getInstance(appContext);
            OfflineReviewLogDao logDao = db.offlineReviewLogDao();
            FlashcardDao flashcardDao = db.flashcardDao();
            StudyApiService studyApi = RetrofitClient.getInstance(appContext).getStudyApi();

            while (true) {
                List<OfflineReviewLogEntity> pending = logDao.getPendingLogs(userId, MAX_BATCH_SIZE);
                if (pending == null || pending.isEmpty()) {
                    break;
                }

                List<Long> localIds = new ArrayList<>(pending.size());
                List<StudyReviewRequestDto> payload = new ArrayList<>(pending.size());
                for (OfflineReviewLogEntity entity : pending) {
                    localIds.add(entity.getLocalId());
                    payload.add(new StudyReviewRequestDto(
                            entity.getCardId(),
                            entity.getRating(),
                            entity.getResponseTimeMs(),
                            entity.getStudyMode(),
                            TimeUtils.toIsoUtc(entity.getReviewedAtEpochMs()),
                            entity.getShareToken()
                    ));
                }

                try {
                    Response<ApiResponse<SyncBatchReviewResponseDto>> response = studyApi
                            .syncBatchReviews(new SyncBatchReviewRequestDto(payload))
                            .execute();

                    if (response.isSuccessful()
                            && response.body() != null
                            && response.body().isSuccess()) {
                        logDao.markLogsSynced(localIds);
                        SyncBatchReviewResponseDto data = response.body().getData();
                        if (data != null && data.getResults() != null) {
                            applyServerResultsToLocalCache(userId, data.getResults(), flashcardDao);
                        }
                        long cleanupThreshold = System.currentTimeMillis() - SYNCED_LOG_RETENTION_MS;
                        logDao.deleteOldSyncedLogs(cleanupThreshold);
                    } else {
                        String error = ApiErrorParser.parseResponseError(
                                response,
                                "HTTP " + response.code()
                        );
                        logDao.markLogsFailed(localIds, error);
                        if (isPermanentClientError(response.code())) {
                            return Result.failure();
                        }
                        return Result.retry();
                    }
                } catch (IOException ioEx) {
                    logDao.markLogsFailed(localIds, ApiErrorParser.parseThrowable(ioEx, "Lỗi mạng"));
                    return Result.retry();
                } catch (Exception ex) {
                    logDao.markLogsFailed(localIds, ApiErrorParser.parseThrowable(ex, "Lỗi đồng bộ"));
                    return Result.retry();
                }
            }

            return Result.success();
        }

        private void applyServerResultsToLocalCache(
                long userId,
                List<StudyReviewResponseDto> results,
                FlashcardDao flashcardDao
        ) {
            long now = System.currentTimeMillis();
            for (StudyReviewResponseDto res : results) {
                if (res.getCardId() == null) {
                    continue;
                }
                OfflineFlashcardEntity existing = flashcardDao.getCard(userId, res.getCardId());
                if (existing == null) {
                    continue;
                }
                int stateCode = FsrsState.fromNameOrCode(res.getState(), res.getStateCode()).getCode();
                Integer lastRatingCode = res.getRatingCode() >= 1 && res.getRatingCode() <= 4
                        ? FsrsRating.fromCode(res.getRatingCode()).getCode()
                        : existing.getLastRatingCode();
                Long lastReviewMs = TimeUtils.parseNullableIsoToEpochMs(res.getLastReviewAt());
                long nextReviewMs = TimeUtils.parseIsoToEpochMs(res.getNextReviewAt(), now);

                flashcardDao.updateCardProgress(
                        userId,
                        res.getCardId(),
                        stateCode,
                        res.getStability(),
                        res.getDifficulty(),
                        existing.getRetrievability(),
                        res.getElapsedDays(),
                        res.getScheduledDays(),
                        res.getReps(),
                        res.getLapses(),
                        lastRatingCode,
                        lastReviewMs,
                        nextReviewMs,
                        res.getDktMasteryProb(),
                        now
                );
            }
        }

        private boolean isPermanentClientError(int httpCode) {
            return httpCode >= 400 && httpCode < 500 && httpCode != 401 && httpCode != 408 && httpCode != 429;
        }
    }
}
