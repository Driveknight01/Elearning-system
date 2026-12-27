package com.elearning.module.games.service;

import com.elearning.common.exception.AppException;
import com.elearning.common.exception.ErrorCode;
import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.flashcard.repository.FlashcardSetRepository;
import com.elearning.module.games.dto.GameProgressResponse;
import com.elearning.module.games.dto.SaveGameProgressRequest;
import com.elearning.module.games.entity.GameProgress;
import com.elearning.module.games.entity.GameType;
import com.elearning.module.games.repository.GameProgressRepository;
import com.elearning.module.user.entity.User;
import com.elearning.module.user.repository.UserRepository;
import com.elearning.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/**
 * Persists and restores in-progress single-player minigame state (BLOCKS, GEMS)
 * in PostgreSQL using JSONB so users can continue across devices and sessions.
 */
@Service
@RequiredArgsConstructor
public class GameProgressService {

    private final GameProgressRepository gameProgressRepository;
    private final FlashcardSetRepository flashcardSetRepository;
    private final UserRepository userRepository;

    @Transactional
    public GameProgressResponse saveProgress(UserPrincipal currentUser, SaveGameProgressRequest request) {
        if (currentUser == null) {
            throw new AppException(ErrorCode.UNAUTHORIZED, "Vui lòng đăng nhập để lưu tiến trình chơi");
        }

        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy người dùng"));
        FlashcardSet set = flashcardSetRepository.findById(request.getSetId())
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy bộ thẻ"));

        GameProgress progress = gameProgressRepository
                .findByUserIdAndFlashcardSetIdAndGameType(user.getId(), set.getId(), request.getGameType())
                .orElseGet(() -> GameProgress.builder()
                        .user(user)
                        .flashcardSet(set)
                        .gameType(request.getGameType())
                        .build());

        progress.setStateJson(request.getState());
        progress.setUpdatedAt(Instant.now());
        GameProgress saved = gameProgressRepository.save(progress);

        return GameProgressResponse.builder()
                .setId(set.getId())
                .gameType(saved.getGameType())
                .state(saved.getStateJson())
                .updatedAt(saved.getUpdatedAt())
                .build();
    }

    @Transactional(readOnly = true)
    public GameProgressResponse getProgress(UserPrincipal currentUser, Long setId, GameType gameType) {
        if (currentUser == null) {
            return null;
        }
        return gameProgressRepository
                .findByUserIdAndFlashcardSetIdAndGameType(currentUser.getId(), setId, gameType)
                .map(p -> GameProgressResponse.builder()
                        .setId(setId)
                        .gameType(p.getGameType())
                        .state(p.getStateJson())
                        .updatedAt(p.getUpdatedAt())
                        .build())
                .orElse(null);
    }

    @Transactional
    public void deleteProgress(UserPrincipal currentUser, Long setId, GameType gameType) {
        if (currentUser == null) {
            return;
        }
        gameProgressRepository.deleteByUserIdAndFlashcardSetIdAndGameType(
                currentUser.getId(),
                setId,
                gameType
        );
    }
}
