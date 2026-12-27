package com.elearning.module.chatbot.service;

import com.elearning.common.exception.AppException;
import com.elearning.common.exception.ErrorCode;
import com.elearning.module.chatbot.dto.SendChatMessageRequest;
import com.elearning.module.chatbot.dto.SendChatMessageResponse;
import com.elearning.module.chatbot.entity.AiChatMessage;
import com.elearning.module.chatbot.entity.AiChatSession;
import com.elearning.module.chatbot.repository.AiChatMessageRepository;
import com.elearning.module.chatbot.repository.AiChatSessionRepository;
import com.elearning.module.flashcard.repository.FlashcardRepository;
import com.elearning.module.flashcard.repository.FlashcardSetRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AiChatServiceTest {

    @Mock
    private AiChatSessionRepository sessionRepository;
    @Mock
    private AiChatMessageRepository messageRepository;
    @Mock
    private FlashcardSetRepository flashcardSetRepository;
    @Mock
    private FlashcardRepository flashcardRepository;
    @Mock
    private AiChatClient aiChatClient;

    private AiChatService aiChatService;

    @BeforeEach
    void setUp() {
        aiChatService = new AiChatService(
                sessionRepository,
                messageRepository,
                flashcardSetRepository,
                flashcardRepository,
                aiChatClient
        );
    }

    @Test
    void sendMessage_createsNewSessionScopedToUserAndSavesBothMessages() {
        when(sessionRepository.save(any(AiChatSession.class))).thenAnswer(inv -> {
            AiChatSession s = inv.getArgument(0);
            if (s.getId() == null) {
                s.setId(101L);
            }
            if (s.getCreatedAt() == null) {
                s.setCreatedAt(Instant.now());
            }
            s.setUpdatedAt(Instant.now());
            return s;
        });

        when(messageRepository.save(any(AiChatMessage.class))).thenAnswer(inv -> {
            AiChatMessage m = inv.getArgument(0);
            m.setId("USER".equals(m.getSender()) ? 1L : 2L);
            m.setCreatedAt(Instant.now());
            return m;
        });

        when(aiChatClient.requestReply(eq(101L), eq(7L), any(), eq("Giải thích FSRS"), any(), anyList(), anyList(), anyList()))
                .thenReturn(AiChatClient.AiChatReplyResult.builder()
                        .reply("Chào bạn! FSRS giúp tối ưu lịch ôn tập.")
                        .intent("GENERAL_CHAT")
                        .suggestedSet(null)
                        .sessionTitle("Tổng Quan Thuật Toán FSRS")
                        .build());

        SendChatMessageResponse response = aiChatService.sendMessage(
                7L,
                SendChatMessageRequest.builder().userPrompt("Giải thích FSRS").build()
        );

        assertThat(response.getSession().getId()).isEqualTo(101L);
        assertThat(response.getSession().getTitle()).isEqualTo("Tổng Quan Thuật Toán FSRS");
        assertThat(response.getUserMessage().getSender()).isEqualTo("USER");
        assertThat(response.getAiMessage().getSender()).isEqualTo("AI");
        assertThat(response.getAiMessage().getContent()).contains("FSRS");
    }

    @Test
    void getSessionMessages_rejectsAccessToAnotherUsersSession() {
        when(sessionRepository.findByIdAndUserId(55L, 99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> aiChatService.getSessionMessages(99L, 55L))
                .isInstanceOf(AppException.class)
                .extracting(ex -> ((AppException) ex).getErrorCode())
                .isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
    }

    @Test
    void renameSession_rejectsAnotherUserAndAllowsOwner() {
        AiChatSession owned = AiChatSession.builder()
                .id(12L)
                .userId(5L)
                .title("Cũ")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        when(sessionRepository.findByIdAndUserId(12L, 8L)).thenReturn(Optional.empty());
        when(sessionRepository.findByIdAndUserId(12L, 5L)).thenReturn(Optional.of(owned));
        when(sessionRepository.save(any(AiChatSession.class))).thenAnswer(inv -> inv.getArgument(0));

        assertThatThrownBy(() -> aiChatService.renameSession(8L, 12L, "Hack"))
                .isInstanceOf(AppException.class);

        var renamed = aiChatService.renameSession(5L, 12L, "Mới");
        assertThat(renamed.getTitle()).isEqualTo("Mới");
    }

    @Test
    void listMySessions_returnsOnlyCurrentUsersSessions() {
        AiChatSession s1 = AiChatSession.builder().id(1L).userId(3L).title("Chat của User 3").build();
        when(sessionRepository.findByUserIdOrderByUpdatedAtDesc(3L)).thenReturn(List.of(s1));

        var result = aiChatService.listMySessions(3L);
        assertThat(result).hasSize(1);
        assertThat(result.get(0).getTitle()).isEqualTo("Chat của User 3");
    }
}
