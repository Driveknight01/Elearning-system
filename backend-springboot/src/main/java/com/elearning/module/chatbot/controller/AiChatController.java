package com.elearning.module.chatbot.controller;

import com.elearning.common.dto.ApiResponse;
import com.elearning.module.chatbot.dto.ChatMessageItemResponse;
import com.elearning.module.chatbot.dto.ChatSessionSummaryResponse;
import com.elearning.module.chatbot.dto.RenameChatSessionRequest;
import com.elearning.module.chatbot.dto.SendChatMessageRequest;
import com.elearning.module.chatbot.dto.SendChatMessageResponse;
import com.elearning.module.chatbot.service.AiChatService;
import com.elearning.security.UserPrincipal;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Authenticated REST API for persistent per-user AI Chatbot sessions and messages.
 */
@RestController
@RequestMapping("/api/v1/ai-chat")
@RequiredArgsConstructor
public class AiChatController {

    private final AiChatService aiChatService;

    @GetMapping("/sessions")
    public ResponseEntity<ApiResponse<List<ChatSessionSummaryResponse>>> getMySessions(
            @AuthenticationPrincipal UserPrincipal currentUser
    ) {
        List<ChatSessionSummaryResponse> sessions = aiChatService.listMySessions(currentUser.getId());
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách cuộc trò chuyện thành công", sessions));
    }

    @GetMapping("/sessions/{sessionId}/messages")
    public ResponseEntity<ApiResponse<List<ChatMessageItemResponse>>> getSessionMessages(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @PathVariable Long sessionId
    ) {
        List<ChatMessageItemResponse> messages = aiChatService.getSessionMessages(currentUser.getId(), sessionId);
        return ResponseEntity.ok(ApiResponse.success("Lấy lịch sử tin nhắn thành công", messages));
    }

    @PatchMapping("/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<ChatSessionSummaryResponse>> renameSession(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @PathVariable Long sessionId,
            @Valid @RequestBody RenameChatSessionRequest request
    ) {
        ChatSessionSummaryResponse updated = aiChatService.renameSession(
                currentUser.getId(),
                sessionId,
                request.getTitle()
        );
        return ResponseEntity.ok(ApiResponse.success("Đổi tên cuộc trò chuyện thành công", updated));
    }

    @DeleteMapping("/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<Void>> deleteSession(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @PathVariable Long sessionId
    ) {
        aiChatService.deleteSession(currentUser.getId(), sessionId);
        return ResponseEntity.ok(ApiResponse.successMessage("Đã xóa cuộc trò chuyện"));
    }

    @PostMapping("/messages")
    public ResponseEntity<ApiResponse<SendChatMessageResponse>> sendMessage(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @Valid @RequestBody SendChatMessageRequest request
    ) {
        SendChatMessageResponse response = aiChatService.sendMessage(currentUser.getId(), request);
        return ResponseEntity.ok(ApiResponse.success("Gửi tin nhắn thành công", response));
    }
}
