package com.elearning.module.games.controller;

import com.elearning.common.dto.ApiResponse;
import com.elearning.module.games.dto.LeaderboardResponse;
import com.elearning.module.games.dto.SubmitGameScoreRequest;
import com.elearning.module.games.dto.SubmitGameScoreResponse;
import com.elearning.module.games.entity.GameType;
import com.elearning.module.games.service.GameService;
import com.elearning.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for Minigames (MATCH, BLAST, GEMS, BLOCKS) score submission and leaderboards.
 */
@Tag(name = "Minigames & Leaderboard", description = "API lưu kỷ lục điểm/thời gian và bảng xếp hạng cho MATCH, BLAST, GEMS, BLOCKS")
@RestController
@RequestMapping("/api/v1/games")
@RequiredArgsConstructor
public class GameController {

    private final GameService gameService;

    @Operation(summary = "Lưu kết quả chơi minigame và ghi nhận các thẻ trả lời sai vào learning_logs")
    @PostMapping("/scores")
    public ResponseEntity<ApiResponse<SubmitGameScoreResponse>> submitScore(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @Valid @RequestBody SubmitGameScoreRequest request
    ) {
        SubmitGameScoreResponse data = gameService.submitScore(currentUser, request);
        return ResponseEntity.ok(ApiResponse.success("Lưu kết quả trò chơi thành công", data));
    }

    @Operation(summary = "Lấy bảng xếp hạng theo bộ thẻ và loại trò chơi")
    @GetMapping("/leaderboard/{setId}")
    public ResponseEntity<ApiResponse<LeaderboardResponse>> getLeaderboard(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @PathVariable Long setId,
            @RequestParam(required = false, defaultValue = "MATCH") GameType gameType,
            @RequestParam(required = false, defaultValue = "10") Integer limit,
            @RequestParam(required = false) String shareToken
    ) {
        LeaderboardResponse data = gameService.getLeaderboard(currentUser, setId, gameType, limit, shareToken);
        return ResponseEntity.ok(ApiResponse.success("Tải bảng xếp hạng thành công", data));
    }
}
