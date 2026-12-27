package com.elearning.module.assessment.controller;

import com.elearning.common.dto.ApiResponse;
import com.elearning.module.assessment.dto.AssessmentMode;
import com.elearning.module.assessment.dto.GeneratedTestResponse;
import com.elearning.module.assessment.dto.PromptSide;
import com.elearning.module.assessment.dto.QuestionType;
import com.elearning.module.assessment.dto.SubmitTestRequest;
import com.elearning.module.assessment.dto.SubmitTestResponse;
import com.elearning.module.assessment.dto.TestAttemptSummaryResponse;
import com.elearning.module.assessment.service.AssessmentService;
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

import java.util.List;

/**
 * REST endpoints for Test generation, DKT-driven Adaptive Learn, and test submission grading.
 */
@Tag(name = "Assessments (Test & Adaptive Learn)", description = "API sinh đề kiểm tra thông minh, học thích ứng theo DKT và chấm điểm")
@RestController
@RequestMapping("/api/v1/assessments")
@RequiredArgsConstructor
public class AssessmentController {

    private final AssessmentService assessmentService;

    @Operation(summary = "Sinh bài kiểm tra hoặc phiên Adaptive Learn (chuyển sang tự luận khi DKT >= 0.75)")
    @GetMapping("/generate-test")
    public ResponseEntity<ApiResponse<GeneratedTestResponse>> generateTest(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @RequestParam Long setId,
            @RequestParam(required = false, defaultValue = "TEST") AssessmentMode mode,
            @RequestParam(required = false) Integer questionCount,
            @RequestParam(required = false) List<QuestionType> questionTypes,
            @RequestParam(required = false, defaultValue = "TERM") PromptSide promptSide,
            @RequestParam(required = false, defaultValue = "false") boolean starredOnly,
            @RequestParam(required = false) String shareToken
    ) {
        GeneratedTestResponse data = assessmentService.generateTest(
                currentUser, setId, mode, questionCount, questionTypes, promptSide, starredOnly, shareToken
        );
        return ResponseEntity.ok(ApiResponse.success("Tạo bài kiểm tra thành công", data));
    }

    @Operation(summary = "Nộp bài kiểm tra, chấm điểm và lưu lịch sử học tập")
    @PostMapping("/submit-test")
    public ResponseEntity<ApiResponse<SubmitTestResponse>> submitTest(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @Valid @RequestBody SubmitTestRequest request
    ) {
        SubmitTestResponse data = assessmentService.submitTest(currentUser, request);
        return ResponseEntity.ok(ApiResponse.success("Chấm điểm bài kiểm tra thành công", data));
    }

    @Operation(summary = "Lấy lịch sử các lần làm bài kiểm tra của người dùng trên 1 bộ thẻ")
    @GetMapping("/history/{setId}")
    public ResponseEntity<ApiResponse<List<TestAttemptSummaryResponse>>> getAttemptHistory(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @PathVariable Long setId,
            @RequestParam(required = false, defaultValue = "10") Integer limit,
            @RequestParam(required = false) String shareToken
    ) {
        List<TestAttemptSummaryResponse> data = assessmentService.getAttemptHistory(
                currentUser, setId, limit, shareToken
        );
        return ResponseEntity.ok(ApiResponse.success("Tải lịch sử kiểm tra thành công", data));
    }
}
