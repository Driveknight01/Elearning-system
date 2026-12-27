package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

import java.util.List;

/**
 * Single question returned by {@code GET /api/v1/assessments/generate-test}.
 */
public class AssessmentQuestionDto {

    @SerializedName("cardId")
    private Long cardId;

    @SerializedName("questionIndex")
    private int questionIndex;

    @SerializedName("questionType")
    private String questionType;

    @SerializedName("promptSide")
    private String promptSide;

    @SerializedName("prompt")
    private String prompt;

    @SerializedName("hint")
    private String hint;

    @SerializedName("imageUrl")
    private String imageUrl;

    @SerializedName("audioUrl")
    private String audioUrl;

    @SerializedName("options")
    private List<String> options;

    @SerializedName("presentedAnswer")
    private String presentedAnswer;

    @SerializedName("expectedAnswer")
    private String expectedAnswer;

    @SerializedName("dktMasteryProb")
    private Double dktMasteryProb;

    @SerializedName("newCard")
    private boolean newCard;

    @SerializedName("starred")
    private boolean starred;

    public AssessmentQuestionDto() {
    }

    public AssessmentQuestionDto(Long cardId, int questionIndex, String questionType, String promptSide,
                                 String prompt, List<String> options, String expectedAnswer) {
        this.cardId = cardId;
        this.questionIndex = questionIndex;
        this.questionType = questionType;
        this.promptSide = promptSide;
        this.prompt = prompt;
        this.options = options;
        this.expectedAnswer = expectedAnswer;
    }

    public Long getCardId() { return cardId; }
    public void setCardId(Long cardId) { this.cardId = cardId; }

    public int getQuestionIndex() { return questionIndex; }
    public void setQuestionIndex(int questionIndex) { this.questionIndex = questionIndex; }

    public String getQuestionType() { return questionType; }
    public void setQuestionType(String questionType) { this.questionType = questionType; }

    public String getPromptSide() { return promptSide; }
    public void setPromptSide(String promptSide) { this.promptSide = promptSide; }

    public String getPrompt() { return prompt; }
    public void setPrompt(String prompt) { this.prompt = prompt; }

    public String getHint() { return hint; }
    public void setHint(String hint) { this.hint = hint; }

    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }

    public String getAudioUrl() { return audioUrl; }
    public void setAudioUrl(String audioUrl) { this.audioUrl = audioUrl; }

    public List<String> getOptions() { return options; }
    public void setOptions(List<String> options) { this.options = options; }

    public String getPresentedAnswer() { return presentedAnswer; }
    public void setPresentedAnswer(String presentedAnswer) { this.presentedAnswer = presentedAnswer; }

    public String getExpectedAnswer() { return expectedAnswer; }
    public void setExpectedAnswer(String expectedAnswer) { this.expectedAnswer = expectedAnswer; }

    public Double getDktMasteryProb() { return dktMasteryProb; }
    public void setDktMasteryProb(Double dktMasteryProb) { this.dktMasteryProb = dktMasteryProb; }

    public boolean isNewCard() { return newCard; }
    public void setNewCard(boolean newCard) { this.newCard = newCard; }

    public boolean isStarred() { return starred; }
    public void setStarred(boolean starred) { this.starred = starred; }
}
