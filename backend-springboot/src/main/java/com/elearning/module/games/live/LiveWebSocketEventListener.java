package com.elearning.module.games.live;

import com.elearning.module.games.service.LiveGameService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

/**
 * Listens for STOMP WebSocket disconnect events to update player presence in active Live Game rooms.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class LiveWebSocketEventListener {

    private final LiveGameService liveGameService;

    @EventListener
    public void onSessionDisconnect(SessionDisconnectEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String sessionId = accessor.getSessionId();
        if (sessionId != null) {
            log.debug("WebSocket STOMP session disconnected: {}", sessionId);
            liveGameService.handleSessionDisconnect(sessionId);
        }
    }
}
