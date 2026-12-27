package com.elearning.module.games.repository;

import com.elearning.module.games.entity.LiveGameRoom;
import com.elearning.module.games.entity.LiveRoomStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LiveGameRoomRepository extends JpaRepository<LiveGameRoom, Long> {

    Optional<LiveGameRoom> findFirstByPinCodeOrderByCreatedAtDesc(String pinCode);

    boolean existsByPinCodeAndStatusIn(String pinCode, List<LiveRoomStatus> statuses);

    List<LiveGameRoom> findByHostIdOrderByCreatedAtDesc(Long hostId, Pageable pageable);
}
