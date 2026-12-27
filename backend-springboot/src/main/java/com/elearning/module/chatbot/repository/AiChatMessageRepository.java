package com.elearning.module.chatbot.repository;

import com.elearning.module.chatbot.entity.AiChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AiChatMessageRepository extends JpaRepository<AiChatMessage, Long> {

    List<AiChatMessage> findBySessionIdOrderByCreatedAtAscIdAsc(Long sessionId);
}
