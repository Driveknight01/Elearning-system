import { Client } from '@stomp/stompjs';

function resolveWsBrokerUrl() {
  const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';
  try {
    const parsed = new URL(apiUrl, window.location.origin);
    const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProtocol}//${parsed.host}/ws`;
  } catch {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProtocol}//localhost:8080/ws`;
  }
}

/**
 * Creates and activates a STOMP WebSocket client connected to {@code /ws} for a Live Game room.
 */
export function createLiveStompClient({
  pinCode,
  participantId,
  accessToken,
  onRoomEvent,
  onPlayerEvent,
  onConnect,
  onDisconnect,
  onError,
}) {
  const brokerURL = resolveWsBrokerUrl();
  const connectHeaders = {};
  if (accessToken) {
    connectHeaders.Authorization = `Bearer ${accessToken}`;
  }

  let roomSub = null;
  let playerSub = null;

  const client = new Client({
    brokerURL,
    connectHeaders,
    reconnectDelay: 3000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    onConnect: () => {
      if (pinCode) {
        roomSub = client.subscribe(`/topic/room/${pinCode}`, (frame) => {
          try {
            const event = JSON.parse(frame.body);
            onRoomEvent?.(event);
          } catch {
            // Ignore malformed frame
          }
        });

        if (participantId) {
          playerSub = client.subscribe(`/topic/room/${pinCode}/player/${participantId}`, (frame) => {
            try {
              const event = JSON.parse(frame.body);
              onPlayerEvent?.(event);
            } catch {
              // Ignore malformed frame
            }
          });

          // Bind this STOMP sessionId to the REST-joined participant so abrupt tab close triggers disconnect cleanup
          client.publish({
            destination: `/app/room/${pinCode}/join`,
            body: JSON.stringify({ participantId }),
          });
        }
      }
      onConnect?.();
    },
    onWebSocketClose: () => {
      onDisconnect?.();
    },
    onStompError: (frame) => {
      onError?.(frame?.headers?.message || 'Lỗi kết nối STOMP');
    },
  });

  client.activate();

  return {
    client,
    sendLeave: (targetParticipantId) => {
      if (!client.connected || !pinCode) return;
      client.publish({
        destination: `/app/room/${pinCode}/leave`,
        body: JSON.stringify({ participantId: targetParticipantId || participantId || '' }),
      });
    },
    sendStart: () => {
      if (!client.connected || !pinCode) return;
      client.publish({
        destination: `/app/room/${pinCode}/start`,
        body: '{}',
      });
    },
    sendSubmit: (payload) => {
      if (!client.connected || !pinCode) return;
      client.publish({
        destination: `/app/room/${pinCode}/submit`,
        body: JSON.stringify(payload),
      });
    },
    sendFinish: () => {
      if (!client.connected || !pinCode) return;
      client.publish({
        destination: `/app/room/${pinCode}/finish`,
        body: '{}',
      });
    },
    disconnect: () => {
      try {
        roomSub?.unsubscribe();
        playerSub?.unsubscribe();
      } catch {
        // Ignore unsubscribe error
      }
      client.deactivate();
    },
  };
}

export default createLiveStompClient;
