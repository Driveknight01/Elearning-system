package com.elearning.smartflash.ui.study;

import com.elearning.smartflash.data.remote.dto.FlashcardItemDto;
import com.elearning.smartflash.data.remote.dto.IntervalPreviewDto;
import com.elearning.smartflash.data.remote.dto.StudyCardItemDto;
import com.elearning.smartflash.domain.fsrs.FsrsCardState;
import com.elearning.smartflash.domain.fsrs.FsrsRating;
import com.elearning.smartflash.domain.fsrs.FsrsReviewResult;
import com.elearning.smartflash.domain.fsrs.LocalFsrsCalculator;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Unified UI model used by {@link FlashcardStudyActivity} across Browsing, Basic sorting,
 * and Spaced Repetition (FSRS-4.5 + DKT) modes.
 */
public class StudyCardModel {

    private long cardId;
    private long setId;
    private String term;
    private String definition;
    private String hint;
    private String imageUrl;
    private int orderIndex;
    private boolean starred;

    private String fsrsStateName = "NEW";
    private int fsrsStateCode = 0;
    private double dktMasteryProb = 0.5;
    private Map<Integer, IntervalPreviewDto> intervalPreviews = new LinkedHashMap<>();

    public static StudyCardModel fromFlashcardItem(FlashcardItemDto item, long setId, boolean starred) {
        StudyCardModel m = new StudyCardModel();
        m.cardId = item.getId() != null ? item.getId() : 0L;
        m.setId = setId;
        m.term = item.getTerm() != null ? item.getTerm() : "";
        m.definition = item.getDefinition() != null ? item.getDefinition() : "";
        m.hint = item.getHint();
        m.imageUrl = item.getImageUrl();
        m.orderIndex = item.getOrderIndex() != null ? item.getOrderIndex() : 0;
        m.starred = starred;
        return m;
    }

    public static StudyCardModel fromStudyCardItem(StudyCardItemDto item) {
        StudyCardModel m = new StudyCardModel();
        m.cardId = item.getCardId() != null ? item.getCardId() : 0L;
        m.setId = item.getSetId() != null ? item.getSetId() : 0L;
        m.term = item.getTerm() != null ? item.getTerm() : "";
        m.definition = item.getDefinition() != null ? item.getDefinition() : "";
        m.hint = item.getHint();
        m.imageUrl = item.getImageUrl();
        m.orderIndex = item.getOrderIndex() != null ? item.getOrderIndex() : 0;
        m.starred = item.isStarred();
        m.fsrsStateName = item.getState() != null ? item.getState() : "NEW";
        m.fsrsStateCode = item.getStateCode();
        m.dktMasteryProb = item.getDktMasteryProb();
        if (item.getIntervalPreviews() != null) {
            m.intervalPreviews.putAll(item.getIntervalPreviews());
        }
        return m;
    }

    public void ensureDefaultIntervalPreviews(LocalFsrsCalculator calculator) {
        if (intervalPreviews != null && intervalPreviews.size() == 4) {
            return;
        }
        long now = System.currentTimeMillis();
        Map<FsrsRating, FsrsReviewResult> map = calculator.previewAllRatings(FsrsCardState.newCard(now), now);
        intervalPreviews = new LinkedHashMap<>();
        for (FsrsRating rating : FsrsRating.values()) {
            FsrsReviewResult res = map.get(rating);
            intervalPreviews.put(rating.getCode(), new IntervalPreviewDto(
                    rating.name(),
                    rating.getCode(),
                    res.getNextState().getState().name(),
                    res.getNextState().getScheduledDays(),
                    res.getScheduledSeconds(),
                    res.getFormattedLabel()
            ));
        }
    }

    public long getCardId() {
        return cardId;
    }

    public long getSetId() {
        return setId;
    }

    public String getTerm() {
        return term;
    }

    public String getDefinition() {
        return definition;
    }

    public String getHint() {
        return hint;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public int getOrderIndex() {
        return orderIndex;
    }

    public boolean isStarred() {
        return starred;
    }

    public void setStarred(boolean starred) {
        this.starred = starred;
    }

    public String getFsrsStateName() {
        return fsrsStateName;
    }

    public void setFsrsStateName(String fsrsStateName) {
        this.fsrsStateName = fsrsStateName;
    }

    public int getFsrsStateCode() {
        return fsrsStateCode;
    }

    public void setFsrsStateCode(int fsrsStateCode) {
        this.fsrsStateCode = fsrsStateCode;
    }

    public double getDktMasteryProb() {
        return dktMasteryProb;
    }

    public void setDktMasteryProb(double dktMasteryProb) {
        this.dktMasteryProb = dktMasteryProb;
    }

    public Map<Integer, IntervalPreviewDto> getIntervalPreviews() {
        return intervalPreviews;
    }

    public void setIntervalPreviews(Map<Integer, IntervalPreviewDto> intervalPreviews) {
        this.intervalPreviews = intervalPreviews != null ? intervalPreviews : new LinkedHashMap<>();
    }
}
