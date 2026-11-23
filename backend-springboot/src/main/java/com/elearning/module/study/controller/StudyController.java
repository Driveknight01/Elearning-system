package com.elearning.module.study.controller;

import com.elearning.common.dto.ApiResponse;
import com.elearning.module.study.dto.DueCardsResponse;
import com.elearning.module.study.dto.SetMasterySummaryResponse;
import com.elearning.module.study.dto.SmartSessionResponse;
import com.elearning.module.study.dto.StudyReviewRequest;
import com.elearning.module.study.dto.StudyReviewResponse;
import com.elearning.module.study.dto.SyncBatchReviewRequest;
import com.elearning.module.study.dto.SyncBatchReviewResponse;
import com.elearning.module.study.service.StudyService;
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
 * REST endpoints for personalized FSRS-4.5 + DKT spaced repetition study sessions.
 */
@Tag(name = "Study (FSRS + DKT)", description = "API lập lịch ôn tập FSRS-4.5, phiên học thông minh DKT và đồng bộ offline")
@RestController
@RequestMapping("/api/v1/study")
@RequiredArgsConstructor
public class StudyController {

    private final StudyService studyService;

    @Operation(summary = "Lấy danh sách thẻ đến hạn ôn tập theo FSRS-4.5")
    @GetMapping("/due-cards")
    public ResponseEntity<ApiResponse<DueCardsResponse>> getDueCards(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @RequestParam(required = false) Long setId,
            @RequestParam(required = false, defaultValue = "20") Integer limit,
            @RequestParam(required = false) Boolean includeNew,
            @RequestParam(required = false) String shareToken
    ) {
        DueCardsResponse data = studyService.getDueCards(currentUser, setId, limit, includeNew, shareToken);
        return ResponseEntity.ok(ApiResponse.success("Tải danh sách thẻ đến hạn thành công", data));
    }

    @Operation(summary = "Tạo phiên học thông minh kết hợp FSRS đến hạn + thẻ yếu DKT")
    @GetMapping("/smart-session")
    public ResponseEntity<ApiResponse<SmartSessionResponse>> getSmartSession(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @RequestParam(required = false) Long setId,
            @RequestParam(required = false, defaultValue = "20") Integer limit,
            @RequestParam(required = false, defaultValue = "false") boolean starredOnly,
            @RequestParam(required = false) String shareToken
    ) {
        SmartSessionResponse data = studyService.getSmartSession(currentUser, setId, limit, starredOnly, shareToken);
        return ResponseEntity.ok(ApiResponse.success("Khởi tạo phiên học thông minh thành công", data));
    }

    @Operation(summary = "Ghi nhận 1 lượt vuốt thẻ FSRS-4.5 và kích hoạt cập nhật DKT bất đồng bộ")
    @PostMapping("/review")
    public ResponseEntity<ApiResponse<StudyReviewResponse>> recordReview(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @Valid @RequestBody StudyReviewRequest request
    ) {
        StudyReviewResponse data = studyService.recordReview(currentUser, request);
        return ResponseEntity.ok(ApiResponse.success("Ghi nhận lượt ôn tập thành công", data));
    }

    @Operation(summary = "Đồng bộ hàng loạt lượt vuốt thẻ offline từ Android RoomDB")
    @PostMapping("/sync-batch")
    public ResponseEntity<ApiResponse<SyncBatchReviewResponse>> syncBatchReviews(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @Valid @RequestBody SyncBatchReviewRequest request
    ) {
        SyncBatchReviewResponse data = studyService.syncBatchReviews(currentUser, request);
        return ResponseEntity.ok(ApiResponse.success("Đồng bộ lịch sử ôn tập thành công", data));
    }

    @Operation(summary = "Xem tổng kết mức độ thành thạo FSRS & DKT của 1 bộ thẻ")
    @GetMapping("/sets/{setId}/mastery")
    public ResponseEntity<ApiResponse<SetMasterySummaryResponse>> getSetMasterySummary(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @PathVariable Long setId,
            @RequestParam(required = false) String shareToken
    ) {
        SetMasterySummaryResponse data = studyService.getSetMasterySummary(currentUser, setId, shareToken);
        return ResponseEntity.ok(ApiResponse.success("Tải thống kê mức độ thành thạo thành công", data));
    }
}
