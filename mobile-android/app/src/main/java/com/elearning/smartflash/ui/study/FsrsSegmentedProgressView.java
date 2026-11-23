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
 * Thick rounded pill progress bar for Spaced Repetition mode showing:
 * - Track: muted gray
 * - Seen/In-progress fraction: orange (#FF9838)
 * - Graduated/Mastered fraction: mint green (#18AE79)
 */
public class FsrsSegmentedProgressView extends View {

    private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint seenPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint masteredPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect = new RectF();

    private int totalCount = 1;
    private int seenCount = 0;
    private int masteredCount = 0;

    public FsrsSegmentedProgressView(Context context) {
        super(context);
        init(context);
    }

    public FsrsSegmentedProgressView(Context context, @Nullable AttributeSet attrs) {
        super(context, attrs);
        init(context);
    }

    public FsrsSegmentedProgressView(Context context, @Nullable AttributeSet attrs, int defStyleAttr) {
        super(context, attrs, defStyleAttr);
        init(context);
    }

    private void init(Context context) {
        trackPaint.setStyle(Paint.Style.FILL);
        trackPaint.setColor(ContextCompat.getColor(context, R.color.sf_stroke_card));

        seenPaint.setStyle(Paint.Style.FILL);
        seenPaint.setColor(0xFFFF9838);

        masteredPaint.setStyle(Paint.Style.FILL);
        masteredPaint.setColor(0xFF18AE79);
    }

    public void setProgressCounts(int seen, int mastered, int total) {
        this.totalCount = Math.max(1, total);
        this.seenCount = Math.max(0, Math.min(this.totalCount, seen));
        this.masteredCount = Math.max(0, Math.min(this.totalCount, mastered));
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        float w = getWidth();
        float h = getHeight();
        if (w <= 0f || h <= 0f) return;

        float radius = h / 2f;
        rect.set(0f, 0f, w, h);
        canvas.drawRoundRect(rect, radius, radius, trackPaint);

        if (seenCount > 0) {
            float seenW = Math.max(h, w * (seenCount / (float) totalCount));
            rect.set(0f, 0f, Math.min(w, seenW), h);
            canvas.drawRoundRect(rect, radius, radius, seenPaint);
        }

        if (masteredCount > 0) {
            float masteredW = Math.max(h, w * (masteredCount / (float) totalCount));
            rect.set(0f, 0f, Math.min(w, masteredW), h);
            canvas.drawRoundRect(rect, radius, radius, masteredPaint);
        }
    }
}
