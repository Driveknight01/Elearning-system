package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

import java.util.List;

/**
 * Request body for {@code POST /api/v1/assessments/submit-test}.
 */
public class SubmitTestRequestDto {

    @SerializedName("setId")
    private Long setId;

    @SerializedName("mode")
    private String mode;

    @SerializedName("promptSide")
    private String promptSide;

    @SerializedName("durationSeconds")
    private Integer durationSeconds;

    @SerializedName("shareToken")
    private String shareToken;

    @SerializedName("answers")
    private List<AnswerItem> answers;

    public SubmitTestRequestDto(Long setId, String mode, String promptSide,
                                Integer durationSeconds, String shareToken, List<AnswerItem> answers) {
        this.setId = setId;
        this.mode = mode;
        this.promptSide = promptSide;
        this.durationSeconds = durationSeconds;
        this.shareToken = shareToken;
        this.answers = answers;
    }

    public static class AnswerItem {
        @SerializedName("cardId")
        private Long cardId;

        @SerializedName("questionType")
        private String questionType;

        @SerializedName("userAnswer")
        private String userAnswer;

        @SerializedName("presentedAnswer")
        private String presentedAnswer;

        @SerializedName("responseTimeMs")
        private Integer responseTimeMs;

        public AnswerItem(Long cardId, String questionType, String userAnswer,
                          String presentedAnswer, Integer responseTimeMs) {
            this.cardId = cardId;
            this.questionType = questionType;
            this.userAnswer = userAnswer;
            this.presentedAnswer = presentedAnswer;
            this.responseTimeMs = responseTimeMs;
        }
    }
}
