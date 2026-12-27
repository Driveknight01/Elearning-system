package com.elearning.smartflash.data.remote.api;

import com.elearning.smartflash.data.remote.dto.ApiResponse;
import com.elearning.smartflash.data.remote.dto.LeaderboardResponseDto;
import com.elearning.smartflash.data.remote.dto.SubmitGameScoreRequestDto;
import com.elearning.smartflash.data.remote.dto.SubmitGameScoreResponseDto;

import retrofit2.Call;
import retrofit2.http.Body;
import retrofit2.http.GET;
import retrofit2.http.POST;
import retrofit2.http.Path;
import retrofit2.http.Query;

/**
 * Retrofit2 endpoints matching Spring Boot {@code GameController} ({@code /api/v1/games/**}).
 */
public interface GameApiService {

    @POST("games/scores")
    Call<ApiResponse<SubmitGameScoreResponseDto>> submitScore(
            @Body SubmitGameScoreRequestDto request
    );

    @GET("games/leaderboard/{setId}")
    Call<ApiResponse<LeaderboardResponseDto>> getLeaderboard(
            @Path("setId") long setId,
            @Query("gameType") String gameType,
            @Query("limit") Integer limit,
            @Query("shareToken") String shareToken
    );
}
