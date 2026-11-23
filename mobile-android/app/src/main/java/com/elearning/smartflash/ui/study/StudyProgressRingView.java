package com.elearning.smartflash.ui.study;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.util.AttributeSet;
import android.view.View;

import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;

import com.elearning.smartflash.R;

/**
 * Donut progress ring for the flashcard summary screen (Known green + Still learning orange).
 */
public class StudyProgressRingView extends View {

    private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint knownPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint learningPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF arcBounds = new RectF();

    private int knownCount = 0;
    private int learningCount = 0;
    private int totalCount = 1;

    public StudyProgressRingView(Context context) {
        super(context);
        init(context);
    }

    public StudyProgressRingView(Context context, @Nullable AttributeSet attrs) {
        super(context, attrs);
        init(context);
    }

    public StudyProgressRingView(Context context, @Nullable AttributeSet attrs, int defStyleAttr) {
        super(context, attrs, defStyleAttr);
        init(context);
    }

    private void init(Context context) {
        float strokeWidth = 10f * getResources().getDisplayMetrics().density;

        trackPaint.setStyle(Paint.Style.STROKE);
        trackPaint.setStrokeWidth(strokeWidth);
        trackPaint.setColor(ContextCompat.getColor(context, R.color.sf_stroke_card));

        knownPaint.setStyle(Paint.Style.STROKE);
        knownPaint.setStrokeWidth(strokeWidth);
        knownPaint.setStrokeCap(Paint.Cap.ROUND);
        knownPaint.setColor(0xFF4ADEA8);

        learningPaint.setStyle(Paint.Style.STROKE);
        learningPaint.setStrokeWidth(strokeWidth);
        learningPaint.setStrokeCap(Paint.Cap.ROUND);
        learningPaint.setColor(0xFFFF9F43);
    }

    public void setProgressCounts(int known, int learning, int total) {
        this.knownCount = Math.max(0, known);
        this.learningCount = Math.max(0, learning);
        this.totalCount = Math.max(1, total);
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        float stroke = trackPaint.getStrokeWidth();
        float pad = stroke / 2f + 2f;
        arcBounds.set(pad, pad, getWidth() - pad, getHeight() - pad);

        canvas.drawOval(arcBounds, trackPaint);

        int sum = Math.max(1, knownCount + learningCount);
        int denom = Math.max(totalCount, sum);

        float knownSweep = 360f * (knownCount / (float) denom);
        float learningSweep = 360f * (learningCount / (float) denom);

        // Draw orange arc first, then green arc on top starting from -90 deg
        if (learningSweep > 0f) {
            float startLearning = -90f + knownSweep;
            canvas.drawArc(arcBounds, startLearning, learningSweep, false, learningPaint);
        }
        if (knownSweep > 0f) {
            canvas.drawArc(arcBounds, -90f, knownSweep, false, knownPaint);
        }
    }
}
