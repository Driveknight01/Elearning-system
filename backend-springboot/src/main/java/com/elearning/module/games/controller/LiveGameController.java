package com.elearning.module.games.controller;

import com.elearning.common.dto.ApiResponse;
import com.elearning.module.games.dto.CreateLiveRoomRequest;
import com.elearning.module.games.dto.JoinLiveRoomRequest;
import com.elearning.module.games.dto.JoinLiveRoomResponse;
import com.elearning.module.games.dto.LiveAnswerFeedbackResponse;
import com.elearning.module.games.dto.LiveCurrentQuestionResponse;
import com.elearning.module.games.dto.LiveGameEvent;
import com.elearning.module.games.dto.LiveRoomHistoryItemResponse;
import com.elearning.module.games.dto.LiveRoomStateResponse;
import com.elearning.module.games.dto.SubmitLiveAnswerRequest;
import com.elearning.module.games.dto.UpdateLiveRoomOptionsRequest;
import com.elearning.module.games.live.LiveEventType;
import com.elearning.module.games.live.LiveRoomManager;
import com.elearning.module.games.service.LiveGameService;
import com.elearning.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageExceptionHandler;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.util.List;
import java.util.Map;

/**
 * Dual REST + WebSocket STOMP controller for Real-time Multiplayer Live Games
 * ({@code CLASSIC_LIVE}, {@code TEAM_LIVE}, {@code MATCH_RACE_1V1}).
 *
 * <p>STOMP endpoints (prefix {@code /app}):
 * <ul>
 *     <li>{@code /app/room/{pinCode}/join}</li>
 *     <li>{@code /app/room/{pinCode}/leave}</li>
 *     <li>{@code /app/room/{pinCode}/start}</li>
 *     <li>{@code /app/room/{pinCode}/submit}</li>
 *     <li>{@code /app/room/{pinCode}/finish}</li>
 * </ul>
 * Broadcast topic: {@code /topic/room/{pinCode}}.
 */
@Slf4j
@Tag(name = "Live Multiplayer Arena", description = "API REST & WebSocket STOMP cho đấu trường Live (CLASSIC_LIVE, TEAM_LIVE, MATCH_RACE_1V1)")
@RestController
@RequestMapping("/api/v1/games/live-rooms")
@RequiredArgsConstructor
public class LiveGameController {

    private final LiveGameService liveGameService;
    private final SimpMessagingTemplate messagingTemplate;

    // =========================================================================
    // REST Endpoints
    // =========================================================================

    @Operation(summary = "Khởi tạo phòng chơi Live mới (sinh mã PIN 6 số)")
    @PostMapping
    public ResponseEntity<ApiResponse<LiveRoomStateResponse>> createRoom(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @Valid @RequestBody CreateLiveRoomRequest request
    ) {
        LiveRoomStateResponse data = liveGameService.createRoom(currentUser, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Tạo phòng chơi Live thành công", data));
    }

    @Operation(summary = "Lấy lịch sử các phòng chơi Live đã tạo của tài khoản hiện tại")
    @GetMapping("/history")
    public ResponseEntity<ApiResponse<List<LiveRoomHistoryItemResponse>>> getHostedHistory(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @RequestParam(required = false, defaultValue = "20") Integer limit
    ) {
        List<LiveRoomHistoryItemResponse> data = liveGameService.getHostedHistory(currentUser, limit != null ? limit : 20);
        return ResponseEntity.ok(ApiResponse.success("Tải lịch sử phòng chơi thành công", data));
    }

    @Operation(summary = "Tra cứu trạng thái phòng chơi theo mã PIN 6 số (hỗ trợ cả Guest)")
    @GetMapping("/{pinCode}")
    public ResponseEntity<ApiResponse<LiveRoomStateResponse>> getRoomState(
            @PathVariable String pinCode
    ) {
        LiveRoomStateResponse data = liveGameService.getRoomState(pinCode);
        return ResponseEntity.ok(ApiResponse.success("Tải thông tin phòng chơi thành công", data));
    }

    @Operation(summary = "Lấy câu hỏi hiện tại riêng của từng người chơi (dùng cho Classic Live & Team Live khi tải lại trang/reconnect)")
    @GetMapping("/{pinCode}/current-question")
    public ResponseEntity<ApiResponse<LiveCurrentQuestionResponse>> getCurrentQuestion(
            @PathVariable String pinCode,
            @RequestParam(required = false) String participantId,
            @AuthenticationPrincipal UserPrincipal currentUser
    ) {
        LiveCurrentQuestionResponse data = liveGameService.getCurrentQuestion(pinCode, participantId, currentUser);
        return ResponseEntity.ok(ApiResponse.success("Tải câu hỏi hiện tại thành công", data));
    }

    @Operation(summary = "Tham gia sảnh chờ phòng chơi Live (hỗ trợ cả Guest nhập nickname và User đã đăng nhập)")
    @PostMapping("/{pinCode}/join")
    public ResponseEntity<ApiResponse<JoinLiveRoomResponse>> joinRoomRest(
            @PathVariable String pinCode,
            @AuthenticationPrincipal UserPrincipal currentUser,
            @Valid @RequestBody(required = false) JoinLiveRoomRequest request
    ) {
        JoinLiveRoomResponse data = liveGameService.joinRoom(pinCode, currentUser, request, null);
        return ResponseEntity.ok(ApiResponse.success("Tham gia phòng chơi thành công", data));
    }

    @Operation(summary = "Cập nhật tùy chọn phòng chơi (chế độ cá nhân/chia đội, chế độ nhanh, học phần...) ngay trên phòng & mã PIN hiện tại (chỉ Host)")
    @PatchMapping("/{pinCode}/options")
    public ResponseEntity<ApiResponse<LiveRoomStateResponse>> updateRoomOptions(
            @PathVariable String pinCode,
            @AuthenticationPrincipal UserPrincipal currentUser,
            @Valid @RequestBody UpdateLiveRoomOptionsRequest request
    ) {
        LiveRoomStateResponse data = liveGameService.updateRoomOptions(pinCode, currentUser, request);
        return ResponseEntity.ok(ApiResponse.success("Đã cập nhật tùy chọn phòng chơi", data));
    }

    @Operation(summary = "Xáo đội ngẫu nhiên trong sảnh chờ chế độ TEAM_LIVE (chỉ Host)")
    @PostMapping("/{pinCode}/shuffle-teams")
    public ResponseEntity<ApiResponse<LiveRoomStateResponse>> shuffleTeams(
            @PathVariable String pinCode,
            @AuthenticationPrincipal UserPrincipal currentUser
    ) {
        LiveRoomStateResponse data = liveGameService.shuffleTeams(pinCode, currentUser);
        return ResponseEntity.ok(ApiResponse.success("Đã xáo đội ngẫu nhiên", data));
    }

    @Operation(summary = "Chuyển chế độ chia đội RANDOM / CUSTOM trong sảnh chờ TEAM_LIVE (chỉ Host)")
    @PostMapping("/{pinCode}/team-mode")
    public ResponseEntity<ApiResponse<LiveRoomStateResponse>> setTeamAssignmentMode(
            @PathVariable String pinCode,
            @AuthenticationPrincipal UserPrincipal currentUser,
            @RequestBody Map<String, String> payload
    ) {
        String mode = payload != null ? payload.get("mode") : "RANDOM";
        LiveRoomStateResponse data = liveGameService.setTeamAssignmentMode(pinCode, currentUser, mode);
        return ResponseEntity.ok(ApiResponse.success("Đã cập nhật chế độ chia đội", data));
    }

    @Operation(summary = "Người chơi chọn hoặc rời đội trong chế độ Custom Teams (hỗ trợ cả Guest)")
    @PostMapping("/{pinCode}/select-team")
    public ResponseEntity<ApiResponse<LiveRoomStateResponse>> selectTeam(
            @PathVariable String pinCode,
            @AuthenticationPrincipal UserPrincipal currentUser,
            @RequestBody Map<String, String> payload
    ) {
        String participantId = payload != null ? payload.get("participantId") : null;
        String teamName = payload != null ? payload.get("teamName") : null;
        LiveRoomStateResponse data = liveGameService.selectTeam(pinCode, currentUser, participantId, teamName);
        return ResponseEntity.ok(ApiResponse.success("Cập nhật đội thành công", data));
    }

    @Operation(summary = "Bắt đầu trận đấu Live và phát bộ câu hỏi/bàn cờ đồng loạt (chỉ Host)")
    @PostMapping("/{pinCode}/start")
    public ResponseEntity<ApiResponse<LiveRoomStateResponse>> startRoomRest(
            @PathVariable String pinCode,
            @AuthenticationPrincipal UserPrincipal currentUser
    ) {
        LiveRoomStateResponse data = liveGameService.startRoom(pinCode, currentUser);
        return ResponseEntity.ok(ApiResponse.success("Trận đấu đã bắt đầu", data));
    }

    @Operation(summary = "Gửi đáp án / tiến độ ghép thẻ (REST fallback ngoài WebSocket STOMP)")
    @PostMapping("/{pinCode}/submit")
    public ResponseEntity<ApiResponse<LiveAnswerFeedbackResponse>> submitAnswerRest(
            @PathVariable String pinCode,
            @AuthenticationPrincipal UserPrincipal currentUser,
            @RequestBody SubmitLiveAnswerRequest request
    ) {
        LiveAnswerFeedbackResponse data = liveGameService.submitAnswer(pinCode, currentUser, request, null);
        return ResponseEntity.ok(ApiResponse.success("Đã ghi nhận câu trả lời", data));
    }

    @Operation(summary = "[DEV/TEST] Hoàn thành nhanh trận đấu với 50% câu đúng và 50% câu sai cho đội của Host")
    @PostMapping("/{pinCode}/debug-finish-half")
    public ResponseEntity<ApiResponse<LiveRoomStateResponse>> debugFinishHalf(
            @PathVariable String pinCode,
            @AuthenticationPrincipal UserPrincipal currentUser
    ) {
        LiveRoomStateResponse data = liveGameService.debugFinishHalf(pinCode, currentUser);
        return ResponseEntity.ok(ApiResponse.success("Đã tạo kết quả mẫu 50/50", data));
    }

    @Operation(summary = "Đưa toàn bộ phòng chơi về lại sảnh chờ WAITING, giữ nguyên mã PIN và người chơi (chỉ Host)")
    @PostMapping("/{pinCode}/reset")
    public ResponseEntity<ApiResponse<LiveRoomStateResponse>> resetRoomToLobby(
            @PathVariable String pinCode,
            @AuthenticationPrincipal UserPrincipal currentUser
    ) {
        LiveRoomStateResponse data = liveGameService.resetRoomToLobby(pinCode, currentUser);
        return ResponseEntity.ok(ApiResponse.success("Đã đưa toàn bộ phòng về sảnh chờ", data));
    }

    @Operation(summary = "Kết thúc phòng chơi Live và lưu kết quả xuống PostgreSQL (chỉ Host)")
    @PostMapping("/{pinCode}/finish")
    public ResponseEntity<ApiResponse<LiveRoomStateResponse>> finishRoomRest(
            @PathVariable String pinCode,
            @AuthenticationPrincipal UserPrincipal currentUser
    ) {
        LiveRoomStateResponse data = liveGameService.finishRoom(pinCode, currentUser);
        return ResponseEntity.ok(ApiResponse.success("Đã kết thúc phòng chơi", data));
    }

    // =========================================================================
    // WebSocket STOMP Message Mappings (/app/room/{pinCode}/...)
    // =========================================================================

    @MessageMapping("/room/{pinCode}/join")
    public void handleWsJoin(
            @DestinationVariable String pinCode,
            @Payload(required = false) JoinLiveRoomRequest request,
            SimpMessageHeaderAccessor headerAccessor,
            Principal principal
    ) {
        liveGameService.joinRoom(pinCode, extractUserPrincipal(principal), request, headerAccessor.getSessionId());
    }

    @MessageMapping("/room/{pinCode}/leave")
    public void handleWsLeave(
            @DestinationVariable String pinCode,
            @Payload(required = false) Map<String, String> payload,
            SimpMessageHeaderAccessor headerAccessor
    ) {
        String participantId = payload != null ? payload.get("participantId") : null;
        liveGameService.leaveRoom(pinCode, participantId, headerAccessor.getSessionId());
    }

    @MessageMapping("/room/{pinCode}/start")
    public void handleWsStart(
            @DestinationVariable String pinCode,
            Principal principal
    ) {
        liveGameService.startRoom(pinCode, extractUserPrincipal(principal));
    }

    @MessageMapping("/room/{pinCode}/submit")
    public void handleWsSubmit(
            @DestinationVariable String pinCode,
            @Payload SubmitLiveAnswerRequest request,
            SimpMessageHeaderAccessor headerAccessor,
            Principal principal
    ) {
        liveGameService.submitAnswer(pinCode, extractUserPrincipal(principal), request, headerAccessor.getSessionId());
    }

    @MessageMapping("/room/{pinCode}/finish")
    public void handleWsFinish(
            @DestinationVariable String pinCode,
            Principal principal
    ) {
        liveGameService.finishRoom(pinCode, extractUserPrincipal(principal));
    }

    @MessageExceptionHandler
    public void handleWsException(Throwable ex, SimpMessageHeaderAccessor headerAccessor) {
        String destination = headerAccessor.getDestination();
        log.warn("STOMP Live Game error on {}: {}", destination, ex.getMessage());
        String pinCode = extractPinFromDestination(destination);
        if (pinCode != null) {
            LiveGameEvent<Map<String, String>> errorEvent = LiveGameEvent.of(
                    LiveEventType.ROOM_ERROR,
                    pinCode,
                    null,
                    null,
                    Map.of("message", ex.getMessage() != null ? ex.getMessage() : "Lỗi xử lý phòng chơi")
            );
            messagingTemplate.convertAndSend(LiveRoomManager.TOPIC_PREFIX + pinCode, errorEvent);
        }
    }

    private UserPrincipal extractUserPrincipal(Principal principal) {
        if (principal instanceof Authentication auth && auth.getPrincipal() instanceof UserPrincipal up) {
            return up;
        }
        return null;
    }

    private String extractPinFromDestination(String destination) {
        if (destination == null) {
            return null;
        }
        // Expected pattern: /app/room/{pinCode}/...
        String[] parts = destination.split("/");
        for (int i = 0; i < parts.length - 1; i++) {
            if ("room".equals(parts[i]) && i + 1 < parts.length) {
                return parts[i + 1];
            }
        }
        return null;
    }
}
