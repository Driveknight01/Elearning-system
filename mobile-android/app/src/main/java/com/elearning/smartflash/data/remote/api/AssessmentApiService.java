package com.elearning.smartflash.data.remote.api;

import com.elearning.smartflash.data.remote.dto.ApiResponse;
import com.elearning.smartflash.data.remote.dto.GeneratedTestResponseDto;
import com.elearning.smartflash.data.remote.dto.SubmitTestRequestDto;
import com.elearning.smartflash.data.remote.dto.SubmitTestResponseDto;

import java.util.List;

import retrofit2.Call;
import retrofit2.http.Body;
import retrofit2.http.GET;
import retrofit2.http.POST;
import retrofit2.http.Query;

/**
 * Retrofit2 endpoints matching Spring Boot {@code AssessmentController} ({@code /api/v1/assessments/**}).
 */
public interface AssessmentApiService {

    @GET("assessments/generate-test")
    Call<ApiResponse<GeneratedTestResponseDto>> generateTest(
            @Query("setId") Long setId,
            @Query("mode") String mode,
            @Query("questionCount") Integer questionCount,
            @Query("questionTypes") List<String> questionTypes,
            @Query("promptSide") String promptSide,
            @Query("starredOnly") boolean starredOnly,
            @Query("shareToken") String shareToken
    );

    @POST("assessments/submit-test")
    Call<ApiResponse<SubmitTestResponseDto>> submitTest(
            @Body SubmitTestRequestDto request
    );
}
