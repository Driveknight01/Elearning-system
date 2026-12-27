package com.elearning.module.games.repository;

import com.elearning.module.games.entity.LiveGameParticipant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LiveGameParticipantRepository extends JpaRepository<LiveGameParticipant, Long> {

    List<LiveGameParticipant> findByRoomIdOrderByRankPositionAsc(Long roomId);
}
