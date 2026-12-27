package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

import java.util.List;

/**
 * Response payload for {@code GET /api/v1/games/leaderboard/{setId}}.
 */
public class LeaderboardResponseDto {

    @SerializedName("setId")
    private Long setId;

    @SerializedName("setTitle")
    private String setTitle;

    @SerializedName("gameType")
    private String gameType;

    @SerializedName("entries")
    private List<Entry> entries;

    @SerializedName("personalBest")
    private Entry personalBest;

    public Long getSetId() { return setId; }
    public String getSetTitle() { return setTitle; }
    public String getGameType() { return gameType; }
    public List<Entry> getEntries() { return entries; }
    public Entry getPersonalBest() { return personalBest; }

    public static class Entry {
        @SerializedName("rank")
        private int rank;

        @SerializedName("userId")
        private Long userId;

        @SerializedName("username")
        private String username;

        @SerializedName("displayName")
        private String displayName;

        @SerializedName("avatarUrl")
        private String avatarUrl;

        @SerializedName("score")
        private int score;

        @SerializedName("timeMs")
        private int timeMs;

        @SerializedName("currentUser")
        private boolean currentUser;

        public int getRank() { return rank; }
        public Long getUserId() { return userId; }
        public String getUsername() { return username; }
        public String getDisplayName() { return displayName; }
        public String getAvatarUrl() { return avatarUrl; }
        public int getScore() { return score; }
        public int getTimeMs() { return timeMs; }
        public boolean isCurrentUser() { return currentUser; }
    }
}
