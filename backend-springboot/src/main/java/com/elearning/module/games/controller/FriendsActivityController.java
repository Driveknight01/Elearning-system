package com.elearning.module.games.controller;

import com.elearning.common.dto.ApiResponse;
import com.elearning.module.games.entity.FriendsActivity;
import com.elearning.module.games.entity.FriendsActivityParticipant;
import com.elearning.module.games.entity.FriendsActivityParticipantId;
import com.elearning.module.games.repository.FriendsActivityParticipantRepository;
import com.elearning.module.games.repository.FriendsActivityRepository;
import com.elearning.security.UserPrincipal;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/**
 * PostgreSQL-backed real-time sync controller for "Study with Friends" sessions
 * across multiple browsers, devices, and server restarts.
 * Each activity expires automatically 24 hours after creation.
 */
@RestController
@RequestMapping("/api/v1/friends-activities")
@RequiredArgsConstructor
public class FriendsActivityController {

    private static final long ACTIVITY_TTL_MS = 24L * 60 * 60 * 1000L;

    private final FriendsActivityRepository activityRepository;
    private final FriendsActivityParticipantRepository participantRepository;

    @GetMapping("/my")
    @Transactional(readOnly = true)
    public ApiResponse<List<SessionState>> getMyActivities(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @RequestParam(required = false) String participantId
    ) {
        Set<String> sessionIds = new LinkedHashSet<>();

        if (currentUser != null) {
            String pid = "u_" + currentUser.getId();
            participantRepository.findByUserId(currentUser.getId())
                    .forEach(p -> sessionIds.add(p.getId().getSessionId()));
            participantRepository.findByIdParticipantId(pid)
                    .forEach(p -> sessionIds.add(p.getId().getSessionId()));
        } else if (participantId != null && !participantId.isBlank()) {
            participantRepository.findByIdParticipantId(participantId.trim())
                    .forEach(p -> sessionIds.add(p.getId().getSessionId()));
        }

        if (sessionIds.isEmpty()) {
            return ApiResponse.success(Collections.emptyList());
        }

        List<FriendsActivity> activities = activityRepository.findBySessionIdInOrderByCreatedAtDesc(sessionIds);
        List<FriendsActivityParticipant> allParticipants =
                participantRepository.findByIdSessionIdInOrderByJoinedAtAsc(sessionIds);

        Map<String, List<FriendsActivityParticipant>> grouped = allParticipants.stream()
                .collect(Collectors.groupingBy(p -> p.getId().getSessionId()));

        List<SessionState> result = new ArrayList<>();
        for (FriendsActivity act : activities) {
            result.add(toSessionState(act, grouped.getOrDefault(act.getSessionId(), Collections.emptyList())));
        }
        return ApiResponse.success(result);
    }

    @PostMapping
    @Transactional
    public ApiResponse<SessionState> createOrUpdateSession(
            @AuthenticationPrincipal UserPrincipal currentUser,
            @RequestBody CreateSessionRequest req
    ) {
        String sid = (req.getSessionId() != null && !req.getSessionId().isBlank())
                ? req.getSessionId().trim()
                : "sf_" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);

        Instant now = Instant.now();
        activityRepository.insertIfAbsent(
                sid,
                req.getSetId(),
                req.getShareToken(),
                req.getSetTitle() != null ? req.getSetTitle() : "",
                req.getCardCount() != null ? req.getCardCount() : 0,
                req.getModeKey() != null && !req.getModeKey().isBlank() ? req.getModeKey() : "learn",
                req.getModeTitle(),
                now,
                now.plusMillis(ACTIVITY_TTL_MS),
                now
        );
        FriendsActivity activity = activityRepository.findById(sid).orElseThrow();

        if ((activity.getSetTitle() == null || activity.getSetTitle().isBlank()) && req.getSetTitle() != null) {
            activity.setSetTitle(req.getSetTitle());
        }
        if ((activity.getCardCount() == null || activity.getCardCount() == 0) && req.getCardCount() != null) {
            activity.setCardCount(req.getCardCount());
        }
        if (activity.getSetId() == null && req.getSetId() != null) {
            activity.setSetId(req.getSetId());
        }
        if (activity.getShareToken() == null && req.getShareToken() != null) {
            activity.setShareToken(req.getShareToken());
        }
        if (activity.getExpiresAt() == null) {
            Instant base = activity.getCreatedAt() != null ? activity.getCreatedAt() : now;
            activity.setExpiresAt(base.plusMillis(ACTIVITY_TTL_MS));
        }
        activity.setUpdatedAt(now);
        activityRepository.save(activity);

        if (req.getParticipant() != null) {
            upsertParticipant(sid, req.getParticipant(), true, currentUser);
        }

        List<FriendsActivityParticipant> participants =
                participantRepository.findByIdSessionIdOrderByJoinedAtAsc(sid);
        return ApiResponse.success("Tạo phiên Học cùng bạn bè thành công", toSessionState(activity, participants));
    }

    @GetMapping("/{sessionId}")
    @Transactional(readOnly = true)
    public ApiResponse<SessionState> getSession(@PathVariable String sessionId) {
        Optional<FriendsActivity> opt = activityRepository.findById(sessionId);
        if (opt.isEmpty()) {
            return ApiResponse.success("Phiên chưa tồn tại trên server", null);
        }
        List<FriendsActivityParticipant> participants =
                participantRepository.findByIdSessionIdOrderByJoinedAtAsc(sessionId);
        return ApiResponse.success("Thành công", toSessionState(opt.get(), participants));
    }

    @PostMapping("/{sessionId}/join")
    @Transactional
    public ApiResponse<SessionState> joinSession(
            @PathVariable String sessionId,
            @AuthenticationPrincipal UserPrincipal currentUser,
            @RequestBody JoinSessionRequest req
    ) {
        Instant now = Instant.now();
        activityRepository.insertIfAbsent(
                sessionId,
                req.getSetId(),
                req.getShareToken(),
                req.getSetTitle() != null ? req.getSetTitle() : "",
                req.getCardCount() != null ? req.getCardCount() : 0,
                req.getModeKey() != null && !req.getModeKey().isBlank() ? req.getModeKey() : "learn",
                req.getModeTitle(),
                now,
                now.plusMillis(ACTIVITY_TTL_MS),
                now
        );
        FriendsActivity activity = activityRepository.findById(sessionId).orElseThrow();

        if ((activity.getSetTitle() == null || activity.getSetTitle().isBlank()) && req.getSetTitle() != null) {
            activity.setSetTitle(req.getSetTitle());
        }
        if ((activity.getCardCount() == null || activity.getCardCount() == 0) && req.getCardCount() != null) {
            activity.setCardCount(req.getCardCount());
        }
        if (activity.getSetId() == null && req.getSetId() != null) {
            activity.setSetId(req.getSetId());
        }
        if (activity.getShareToken() == null && req.getShareToken() != null) {
            activity.setShareToken(req.getShareToken());
        }
        if (activity.getExpiresAt() == null) {
            Instant base = activity.getCreatedAt() != null ? activity.getCreatedAt() : now;
            activity.setExpiresAt(base.plusMillis(ACTIVITY_TTL_MS));
        }
        activity.setUpdatedAt(now);
        activityRepository.save(activity);

        List<FriendsActivityParticipant> existingList =
                participantRepository.findByIdSessionIdOrderByJoinedAtAsc(sessionId);

        if (req.getHostHint() != null && existingList.isEmpty()) {
            upsertParticipant(sessionId, req.getHostHint(), true, null);
        }
        if (req.getParticipant() != null) {
            boolean defaultHost = existingList.isEmpty() && req.getHostHint() == null;
            upsertParticipant(sessionId, req.getParticipant(), defaultHost, currentUser);
        }

        List<FriendsActivityParticipant> participants =
                participantRepository.findByIdSessionIdOrderByJoinedAtAsc(sessionId);
        return ApiResponse.success("Tham gia phiên thành công", toSessionState(activity, participants));
    }

    @PutMapping("/{sessionId}/progress")
    @Transactional
    public ApiResponse<SessionState> updateProgress(
            @PathVariable String sessionId,
            @AuthenticationPrincipal UserPrincipal currentUser,
            @RequestBody UpdateProgressRequest req
    ) {
        Optional<FriendsActivity> opt = activityRepository.findById(sessionId);
        if (opt.isEmpty()) {
            return ApiResponse.success("Phiên không tồn tại", null);
        }
        if (req.getParticipantId() == null || req.getParticipantId().isBlank()) {
            return ApiResponse.success("Thiếu participantId", null);
        }

        String pid = req.getParticipantId().trim();
        Instant now = Instant.now();
        participantRepository.insertIfAbsent(
                sessionId,
                pid,
                resolveUserId(pid, currentUser),
                currentUser != null && currentUser.getUsername() != null ? currentUser.getUsername() : "Bạn học",
                null,
                false,
                "studying",
                0,
                now,
                now
        );
        FriendsActivityParticipantId pk = new FriendsActivityParticipantId(sessionId, pid);
        FriendsActivityParticipant participant = participantRepository.findById(pk).orElseThrow();

        if (participant.getUserId() == null) {
            participant.setUserId(resolveUserId(req.getParticipantId(), currentUser));
        }
        if (req.getStatus() != null) participant.setStatus(req.getStatus());
        if (req.getProgressPct() != null) participant.setProgressPct(req.getProgressPct());
        if (req.getAccuracyPct() != null) participant.setAccuracyPct(req.getAccuracyPct());
        if (req.getScore() != null) participant.setScore(req.getScore());
        if (req.getTimeMs() != null) participant.setTimeMs(req.getTimeMs().longValue());
        if (req.getMissedCardIds() != null) participant.setMissedCardIds(new LinkedHashSet<>(req.getMissedCardIds()));
        if (req.getKnownCardIds() != null) participant.setKnownCardIds(new LinkedHashSet<>(req.getKnownCardIds()));
        if (Boolean.TRUE.equals(req.getClearCheckpoint())) {
            participant.setCheckpointState(null);
        } else if (req.getCheckpointState() != null) {
            participant.setCheckpointState(new HashMap<>(req.getCheckpointState()));
        }
        participant.setActive(true);
        participant.setUpdatedAt(Instant.now());
        participantRepository.save(participant);

        FriendsActivity activity = opt.get();
        activity.setUpdatedAt(Instant.now());
        activityRepository.save(activity);

        List<FriendsActivityParticipant> participants =
                participantRepository.findByIdSessionIdOrderByJoinedAtAsc(sessionId);
        return ApiResponse.success("Cập nhật tiến độ thành công", toSessionState(activity, participants));
    }

    @PostMapping("/{sessionId}/leave")
    @Transactional
    public ApiResponse<SessionState> leaveSession(
            @PathVariable String sessionId,
            @RequestBody LeaveSessionRequest req
    ) {
        Optional<FriendsActivity> opt = activityRepository.findById(sessionId);
        if (opt.isEmpty()) {
            return ApiResponse.success("Đã rời phiên", null);
        }
        if (req.getParticipantId() != null && !req.getParticipantId().isBlank()) {
            FriendsActivityParticipantId pk =
                    new FriendsActivityParticipantId(sessionId, req.getParticipantId().trim());
            participantRepository.findById(pk).ifPresent(p -> {
                p.setActive(false);
                p.setUpdatedAt(Instant.now());
                participantRepository.save(p);
            });
        }
        List<FriendsActivityParticipant> participants =
                participantRepository.findByIdSessionIdOrderByJoinedAtAsc(sessionId);
        return ApiResponse.success("Đã rời phiên", toSessionState(opt.get(), participants));
    }

    private void upsertParticipant(
            String sessionId,
            ParticipantState incoming,
            boolean defaultHost,
            UserPrincipal currentUser
    ) {
        if (incoming == null || incoming.getId() == null || incoming.getId().isBlank()) return;
        String pid = incoming.getId().trim();
        FriendsActivityParticipantId pk = new FriendsActivityParticipantId(sessionId, pid);
        Instant now = Instant.now();

        participantRepository.insertIfAbsent(
                sessionId,
                pid,
                resolveUserId(pid, currentUser),
                incoming.getName() != null && !incoming.getName().isBlank() ? incoming.getName() : "Khách",
                incoming.getAvatarUrl(),
                incoming.getIsHost() != null ? incoming.getIsHost() : defaultHost,
                incoming.getStatus() != null ? incoming.getStatus() : "studying",
                incoming.getProgressPct() != null ? incoming.getProgressPct() : 0,
                now,
                now
        );

        FriendsActivityParticipant entity = participantRepository.findById(pk).orElseThrow();
        if (incoming.getName() != null && !incoming.getName().isBlank()) {
            entity.setName(incoming.getName());
        }
        if (incoming.getAvatarUrl() != null && !incoming.getAvatarUrl().isBlank()) {
            entity.setAvatarUrl(incoming.getAvatarUrl());
        }
        if (entity.getUserId() == null) {
            entity.setUserId(resolveUserId(pid, currentUser));
        }
        if (incoming.getAccuracyPct() != null && entity.getAccuracyPct() == null) {
            entity.setAccuracyPct(incoming.getAccuracyPct());
        }
        if (incoming.getScore() != null && entity.getScore() == null) {
            entity.setScore(incoming.getScore());
        }
        if (incoming.getTimeMs() != null && entity.getTimeMs() == null) {
            entity.setTimeMs(incoming.getTimeMs().longValue());
        }
        entity.setActive(true);
        entity.setUpdatedAt(now);
        participantRepository.save(entity);
    }

    private Long resolveUserId(String participantId, UserPrincipal currentUser) {
        if (currentUser != null && currentUser.getId() != null) {
            if (participantId == null || participantId.equals("u_" + currentUser.getId())) {
                return currentUser.getId();
            }
        }
        if (participantId != null && participantId.startsWith("u_")) {
            try {
                return Long.parseLong(participantId.substring(2));
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private SessionState toSessionState(FriendsActivity act, List<FriendsActivityParticipant> participants) {
        List<ParticipantState> list = new ArrayList<>();
        for (FriendsActivityParticipant p : participants) {
            if (!p.isActive() && !"completed".equalsIgnoreCase(p.getStatus())) {
                continue;
            }
            list.add(ParticipantState.builder()
                    .id(p.getId().getParticipantId())
                    .name(p.getName())
                    .avatarUrl(p.getAvatarUrl())
                    .isHost(p.isHost())
                    .status(p.getStatus())
                    .progressPct(p.getProgressPct())
                    .accuracyPct(p.getAccuracyPct())
                    .score(p.getScore())
                    .timeMs(p.getTimeMs() != null ? p.getTimeMs().intValue() : null)
                    .missedCardIds(p.getMissedCardIds() != null
                            ? new ArrayList<>(p.getMissedCardIds())
                            : new ArrayList<>())
                    .knownCardIds(p.getKnownCardIds() != null
                            ? new ArrayList<>(p.getKnownCardIds())
                            : new ArrayList<>())
                    .checkpointState(p.getCheckpointState() != null
                            ? new HashMap<>(p.getCheckpointState())
                            : null)
                    .joinedAt(p.getJoinedAt() != null ? p.getJoinedAt().toEpochMilli() : null)
                    .build());
        }
        long createdAtMs = act.getCreatedAt() != null ? act.getCreatedAt().toEpochMilli() : System.currentTimeMillis();
        long expiresAtMs = act.getExpiresAt() != null ? act.getExpiresAt().toEpochMilli() : createdAtMs + ACTIVITY_TTL_MS;
        boolean expired = System.currentTimeMillis() > expiresAtMs;
        return SessionState.builder()
                .sessionId(act.getSessionId())
                .setId(act.getSetId())
                .shareToken(act.getShareToken())
                .setTitle(act.getSetTitle())
                .cardCount(act.getCardCount())
                .modeKey(act.getModeKey())
                .modeTitle(act.getModeTitle())
                .createdAt(createdAtMs)
                .expiresAt(expiresAtMs)
                .expired(expired)
                .participants(list)
                .build();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SessionState {
        private String sessionId;
        private Long setId;
        private String shareToken;
        private String setTitle;
        private Integer cardCount;
        private String modeKey;
        private String modeTitle;
        private Long createdAt;
        private Long expiresAt;
        private Boolean expired;
        private List<ParticipantState> participants;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ParticipantState {
        private String id;
        private String name;
        private String avatarUrl;
        private Boolean isHost;
        private String status;
        private Integer progressPct;
        private Integer accuracyPct;
        private Integer score;
        private Integer timeMs;
        private List<Long> missedCardIds;
        private List<Long> knownCardIds;
        private Map<String, Object> checkpointState;
        private Long joinedAt;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CreateSessionRequest {
        private String sessionId;
        private Long setId;
        private String shareToken;
        private String setTitle;
        private Integer cardCount;
        private String modeKey;
        private String modeTitle;
        private ParticipantState participant;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class JoinSessionRequest {
        private Long setId;
        private String shareToken;
        private String setTitle;
        private Integer cardCount;
        private String modeKey;
        private String modeTitle;
        private ParticipantState hostHint;
        private ParticipantState participant;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UpdateProgressRequest {
        private String participantId;
        private String status;
        private Integer progressPct;
        private Integer accuracyPct;
        private Integer score;
        private Integer timeMs;
        private List<Long> missedCardIds;
        private List<Long> knownCardIds;
        private Map<String, Object> checkpointState;
        private Boolean clearCheckpoint;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LeaveSessionRequest {
        private String participantId;
    }
}
