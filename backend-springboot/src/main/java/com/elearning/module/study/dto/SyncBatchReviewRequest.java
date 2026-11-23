package com.elearning.module.study.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SyncBatchReviewRequest {

    @NotEmpty(message = "Danh sách reviews không được rỗng")
    @Size(max = 200, message = "Mỗi lần đồng bộ tối đa 200 lượt ôn tập")
    @Valid
    private List<StudyReviewRequest> reviews;
}
