package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

import java.util.List;

/**
 * Response matching Spring Boot {@code DueCardsResponse}.
 */
public class DueCardsResponseDto {

    @SerializedName("totalDueCount")
    private long totalDueCount;

    @SerializedName("returnedCount")
    private int returnedCount;

    @SerializedName("cards")
    private List<StudyCardItemDto> cards;

    public long getTotalDueCount() {
        return totalDueCount;
    }

    public void setTotalDueCount(long totalDueCount) {
        this.totalDueCount = totalDueCount;
    }

    public int getReturnedCount() {
        return returnedCount;
    }

    public void setReturnedCount(int returnedCount) {
        this.returnedCount = returnedCount;
    }

    public List<StudyCardItemDto> getCards() {
        return cards;
    }

    public void setCards(List<StudyCardItemDto> cards) {
        this.cards = cards;
    }
}
