package com.elearning.smartflash.data.remote.api;

import com.elearning.smartflash.data.remote.dto.ApiResponse;
import com.elearning.smartflash.data.remote.dto.DueCardsResponseDto;
import com.elearning.smartflash.data.remote.dto.SetMasterySummaryDto;
import com.elearning.smartflash.data.remote.dto.SmartSessionResponseDto;
import com.elearning.smartflash.data.remote.dto.StudyReviewRequestDto;
import com.elearning.smartflash.data.remote.dto.StudyReviewResponseDto;
import com.elearning.smartflash.data.remote.dto.SyncBatchReviewRequestDto;
import com.elearning.smartflash.data.remote.dto.SyncBatchReviewResponseDto;

import retrofit2.Call;
import retrofit2.http.Body;
import retrofit2.http.GET;
import retrofit2.http.POST;
import retrofit2.http.Path;
import retrofit2.http.Query;

/**
 * Retrofit2 endpoints matching Spring Boot {@code StudyController} ({@code /api/v1/study/**}).
 */
public interface StudyApiService {

    @GET("study/due-cards")
    Call<ApiResponse<DueCardsResponseDto>> getDueCards(
            @Query("setId") Long setId,
            @Query("limit") Integer limit,
            @Query("includeNew") Boolean includeNew,
            @Query("shareToken") String shareToken
    );

    @GET("study/smart-session")
    Call<ApiResponse<SmartSessionResponseDto>> getSmartSession(
            @Query("setId") Long setId,
            @Query("limit") Integer limit,
            @Query("starredOnly") boolean starredOnly,
            @Query("shareToken") String shareToken
    );

    @POST("study/review")
    Call<ApiResponse<StudyReviewResponseDto>> recordReview(
            @Body StudyReviewRequestDto request
    );

    @POST("study/sync-batch")
    Call<ApiResponse<SyncBatchReviewResponseDto>> syncBatchReviews(
            @Body SyncBatchReviewRequestDto request
    );

    @GET("study/sets/{setId}/mastery")
    Call<ApiResponse<SetMasterySummaryDto>> getSetMasterySummary(
            @Path("setId") long setId,
            @Query("shareToken") String shareToken
    );
}
