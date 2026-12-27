package com.elearning.smartflash.ui.study;

import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.util.AttributeSet;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.LinearInterpolator;

import androidx.annotation.Nullable;

/**
 * Quizlet-style segmented Learn progress bar with:
 * - Smooth sliding badge & segment fills
 * - Flame badge + warm golden gradient + glow + sparks during streaks
 * - Diagonal shimmer sweep on correct answers
 * - Shake + rising smoke puffs when a streak breaks
 */
public class LearnSegmentedProgressView extends View {

    public static final int STATE_GREEN = 0;
    public static final int STATE_WRONG = 1;
    public static final int STATE_STREAK_10 = 2;
    public static final int STATE_STREAK_15 = 3;

    private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint fillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint badgePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint flameOuterPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint flameInnerPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint flameGlowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint sparkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint smokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint shimmerPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint totalPillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint badgeTextPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint totalTextPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

    private final RectF segRect = new RectF();
    private final RectF fillRect = new RectF();
    private final Path clipPath = new Path();
    private final Path flamePath = new Path();
    private final Matrix flameMatrix = new Matrix();

    private int currentCount = 0;
    private float animatedCount = 0f;
    private int totalCount = 10;
    private int badgeState = STATE_GREEN;
    private boolean isDarkTheme = false;

    private float shimmerProgress = -1f;
    private float smokeProgress = -1f;
    private float flamePhase = 0f;

    private ValueAnimator slideAnim;
    private ValueAnimator shimmerAnim;
    private ValueAnimator smokeAnim;
    private ValueAnimator flameLoopAnim;

    public LearnSegmentedProgressView(Context context) {
        super(context);
        init();
    }

    public LearnSegmentedProgressView(Context context, @Nullable AttributeSet attrs) {
        super(context, attrs);
        init();
    }

    public LearnSegmentedProgressView(Context context, @Nullable AttributeSet attrs, int defStyleAttr) {
        super(context, attrs, defStyleAttr);
        init();
    }

    private void init() {
        int nightMask = getResources().getConfiguration().uiMode
                & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
        isDarkTheme = (nightMask == android.content.res.Configuration.UI_MODE_NIGHT_YES);

        trackPaint.setStyle(Paint.Style.FILL);
        fillPaint.setStyle(Paint.Style.FILL);
        badgePaint.setStyle(Paint.Style.FILL);
        flameOuterPaint.setStyle(Paint.Style.FILL);
        flameOuterPaint.setColor(Color.parseColor("#FF8C00"));
        flameInnerPaint.setStyle(Paint.Style.FILL);
        flameInnerPaint.setColor(Color.parseColor("#FFD02C"));
        flameGlowPaint.setStyle(Paint.Style.FILL);
        sparkPaint.setStyle(Paint.Style.FILL);
        sparkPaint.setColor(Color.parseColor("#FF7A1A"));
        smokePaint.setStyle(Paint.Style.FILL);
        shimmerPaint.setStyle(Paint.Style.FILL);
        totalPillPaint.setStyle(Paint.Style.FILL);

        badgeTextPaint.setColor(Color.WHITE);
        badgeTextPaint.setTextAlign(Paint.Align.CENTER);
        badgeTextPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));

        totalTextPaint.setTextAlign(Paint.Align.CENTER);
        totalTextPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));

        // Exact Quizlet flame silhouette in 48x56 viewport
        flamePath.moveTo(24.8f, 1.5f);
        flamePath.cubicTo(27.5f, 7.5f, 34.5f, 11.5f, 39.2f, 18.5f);
        flamePath.cubicTo(42.4f, 23.4f, 44.0f, 29.0f, 43.6f, 34.8f);
        flamePath.cubicTo(42.8f, 45.6f, 34.4f, 53.5f, 24.0f, 53.5f);
        flamePath.cubicTo(13.6f, 53.5f, 5.2f, 45.6f, 4.4f, 34.8f);
        flamePath.cubicTo(4.0f, 28.5f, 6.2f, 22.4f, 10.6f, 17.2f);
        flamePath.cubicTo(12.8f, 14.6f, 15.0f, 11.8f, 16.0f, 9.2f);
        flamePath.cubicTo(17.8f, 11.4f, 19.8f, 12.0f, 21.4f, 10.2f);
        flamePath.cubicTo(23.0f, 8.2f, 23.9f, 4.8f, 24.8f, 1.5f);
        flamePath.close();
    }

    public void setProgress(int current, int total, int state) {
        int clamped = Math.max(0, current);
        this.totalCount = Math.max(1, total);
        this.badgeState = state;

        if (slideAnim != null) slideAnim.cancel();
        float startVal = animatedCount;
        this.currentCount = clamped;
        slideAnim = ValueAnimator.ofFloat(startVal, clamped);
        slideAnim.setDuration(260L);
        slideAnim.setInterpolator(new DecelerateInterpolator());
        slideAnim.addUpdateListener(a -> {
            animatedCount = (float) a.getAnimatedValue();
            invalidate();
        });
        slideAnim.start();

        if (state == STATE_STREAK_10 || state == STATE_STREAK_15) {
            startFlameLoop();
        } else {
            stopFlameLoop();
        }
        invalidate();
    }

    public void triggerFireBurstShake() {
        float amp = dp(5);
        ObjectAnimator shake = ObjectAnimator.ofFloat(
                this, "translationX", 0f, -amp, amp, -amp * 0.6f, amp * 0.6f, 0f
        );
        shake.setDuration(420L);
        shake.start();
    }

    public void triggerShimmer() {
        if (shimmerAnim != null) shimmerAnim.cancel();
        shimmerAnim = ValueAnimator.ofFloat(0f, 1f);
        shimmerAnim.setDuration(550L);
        shimmerAnim.setInterpolator(new DecelerateInterpolator());
        shimmerAnim.addUpdateListener(a -> {
            shimmerProgress = (float) a.getAnimatedValue();
            invalidate();
        });
        shimmerAnim.addListener(new android.animation.AnimatorListenerAdapter() {
            @Override
            public void onAnimationEnd(android.animation.Animator animation) {
                shimmerProgress = -1f;
                invalidate();
            }
        });
        shimmerAnim.start();
    }

    public void triggerWrongEffect(boolean hadStreak) {
        float amp = dp(6);
        ObjectAnimator shake = ObjectAnimator.ofFloat(
                this, "translationX", 0f, -amp, amp, -amp * 0.7f, amp * 0.7f, -amp * 0.3f, 0f
        );
        shake.setDuration(380L);
        shake.start();

        if (hadStreak) {
            if (smokeAnim != null) smokeAnim.cancel();
            smokeAnim = ValueAnimator.ofFloat(0f, 1f);
            smokeAnim.setDuration(800L);
            smokeAnim.setInterpolator(new DecelerateInterpolator());
            smokeAnim.addUpdateListener(a -> {
                smokeProgress = (float) a.getAnimatedValue();
                invalidate();
            });
            smokeAnim.addListener(new android.animation.AnimatorListenerAdapter() {
                @Override
                public void onAnimationEnd(android.animation.Animator animation) {
                    smokeProgress = -1f;
                    invalidate();
                }
            });
            smokeAnim.start();
        }
    }

    private void startFlameLoop() {
        if (flameLoopAnim != null && flameLoopAnim.isRunning()) return;
        flameLoopAnim = ValueAnimator.ofFloat(0f, 1f);
        flameLoopAnim.setDuration(1100L);
        flameLoopAnim.setRepeatCount(ValueAnimator.INFINITE);
        flameLoopAnim.setInterpolator(new LinearInterpolator());
        flameLoopAnim.addUpdateListener(a -> {
            flamePhase = (float) a.getAnimatedValue();
            invalidate();
        });
        flameLoopAnim.start();
    }

    private void stopFlameLoop() {
        if (flameLoopAnim != null) {
            flameLoopAnim.cancel();
            flameLoopAnim = null;
        }
    }

    @Override
    protected void onDetachedFromWindow() {
        stopFlameLoop();
        if (slideAnim != null) slideAnim.cancel();
        if (shimmerAnim != null) shimmerAnim.cancel();
        if (smokeAnim != null) smokeAnim.cancel();
        super.onDetachedFromWindow();
    }

    private float dp(float v) {
        return v * getResources().getDisplayMetrics().density;
    }

    @Override
    protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
        int desiredHeight = (int) Math.ceil(dp(56));
        int width = MeasureSpec.getSize(widthMeasureSpec);
        setMeasuredDimension(width, resolveSize(desiredHeight, heightMeasureSpec));
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        float w = getWidth();
        float h = getHeight();
        if (w <= 0 || h <= 0) return;

        float cy = h * 0.58f;
        float barHeight = dp(13);
        float segGap = dp(6);
        float badgeRadius = dp(16.5f);
        float totalPillRadius = dp(16.5f);

        String totalStr = String.valueOf(totalCount);
        totalTextPaint.setTextSize(dp(13));
        float totalTextW = totalTextPaint.measureText(totalStr);
        float totalPillW = Math.max(totalPillRadius * 2f, totalTextW + dp(18));

        trackPaint.setColor(isDarkTheme ? Color.parseColor("#2E3856") : Color.parseColor("#DDE1EC"));
        totalPillPaint.setColor(isDarkTheme ? Color.parseColor("#2E3856") : Color.parseColor("#DDE1EC"));
        totalTextPaint.setColor(isDarkTheme ? Color.WHITE : Color.parseColor("#282E3E"));

        float startX = dp(4);
        float endX = w - totalPillW - dp(8);
        float trackWidth = Math.max(dp(60), endX - startX);

        int segments = 4;
        float segWidth = (trackWidth - segGap * (segments - 1)) / segments;
        float fraction = Math.min(1f, Math.max(0f, animatedCount / totalCount));
        float activeEndX = startX + fraction * trackWidth;

        if (badgeState == STATE_WRONG) {
            fillPaint.setShader(null);
            fillPaint.setColor(Color.parseColor("#F97316"));
            badgePaint.setColor(Color.parseColor("#F97316"));
        } else if (badgeState == STATE_STREAK_15) {
            fillPaint.setShader(new LinearGradient(
                    startX, 0f, Math.max(startX + dp(40), activeEndX), 0f,
                    new int[]{Color.parseColor("#FF8A00"), Color.parseColor("#FFB800"), Color.parseColor("#FFE066")},
                    null, Shader.TileMode.CLAMP
            ));
        } else if (badgeState == STATE_STREAK_10) {
            fillPaint.setShader(null);
            fillPaint.setColor(Color.parseColor("#FFDC5E"));
        } else {
            fillPaint.setShader(null);
            fillPaint.setColor(Color.parseColor("#18C57B"));
            badgePaint.setColor(Color.parseColor("#0B6E4F"));
        }

        // Glow behind track at streak >= 15 (matching Web isGlowing)
        if (badgeState == STATE_STREAK_15 && activeEndX > startX + dp(2)) {
            flameGlowPaint.setColor(Color.argb(75, 255, 184, 0));
            segRect.set(startX - dp(2), cy - barHeight / 2f - dp(4), activeEndX + dp(2), cy + barHeight / 2f + dp(4));
            canvas.drawRoundRect(segRect, barHeight, barHeight, flameGlowPaint);
        }

        for (int i = 0; i < segments; i++) {
            float sx = startX + i * (segWidth + segGap);
            float ex = sx + segWidth;
            segRect.set(sx, cy - barHeight / 2f, ex, cy + barHeight / 2f);
            canvas.drawRoundRect(segRect, barHeight / 2f, barHeight / 2f, trackPaint);

            if (activeEndX > sx) {
                float fx = Math.min(ex, activeEndX);
                fillRect.set(sx, cy - barHeight / 2f, fx, cy + barHeight / 2f);
                canvas.save();
                clipPath.reset();
                clipPath.addRoundRect(segRect, barHeight / 2f, barHeight / 2f, Path.Direction.CW);
                canvas.clipPath(clipPath);
                canvas.drawRoundRect(fillRect, barHeight / 2f, barHeight / 2f, fillPaint);

                if (shimmerProgress >= 0f && fx > sx) {
                    float sweepX = startX + (activeEndX - startX) * shimmerProgress;
                    float band = dp(26);
                    shimmerPaint.setShader(new LinearGradient(
                            sweepX - band, 0f, sweepX + band, 0f,
                            new int[]{Color.TRANSPARENT, Color.argb(190, 255, 255, 255), Color.TRANSPARENT},
                            null, Shader.TileMode.CLAMP
                    ));
                    canvas.drawRect(sx, cy - barHeight / 2f, fx, cy + barHeight / 2f, shimmerPaint);
                }
                canvas.restore();
            }
        }

        // Total pill on the right
        float pillLeft = w - totalPillW - dp(2);
        segRect.set(pillLeft, cy - totalPillRadius, pillLeft + totalPillW, cy + totalPillRadius);
        canvas.drawRoundRect(segRect, totalPillRadius, totalPillRadius, totalPillPaint);

        Paint.FontMetrics fmTotal = totalTextPaint.getFontMetrics();
        float totalBaseline = cy - (fmTotal.ascent + fmTotal.descent) / 2f;
        canvas.drawText(totalStr, pillLeft + totalPillW / 2f, totalBaseline, totalTextPaint);

        // Sliding badge position
        float badgeCx = Math.max(startX + badgeRadius, Math.min(activeEndX, pillLeft - badgeRadius - dp(4)));

        if (badgeState == STATE_STREAK_10 || badgeState == STATE_STREAK_15) {
            drawFlameBadge(canvas, badgeCx, cy);
        } else {
            badgeTextPaint.setColor(Color.WHITE);
            canvas.drawCircle(badgeCx, cy, badgeRadius, badgePaint);
            badgeTextPaint.setTextSize(dp(13));
            Paint.FontMetrics fmBadge = badgeTextPaint.getFontMetrics();
            float badgeBaseline = cy - (fmBadge.ascent + fmBadge.descent) / 2f;
            canvas.drawText(String.valueOf(currentCount), badgeCx, badgeBaseline, badgeTextPaint);
        }

        // Smoke puff particles when breaking a streak
        if (smokeProgress >= 0f) {
            float alpha = 1f - smokeProgress;
            smokePaint.setColor(Color.argb((int) (alpha * 185), 148, 163, 184));
            float rise = smokeProgress * dp(26);
            canvas.drawCircle(badgeCx - dp(10) * smokeProgress, cy - dp(10) - rise, dp(6) * (1f + 0.4f * smokeProgress), smokePaint);
            canvas.drawCircle(badgeCx + dp(12) * smokeProgress, cy - dp(14) - rise * 1.15f, dp(5) * (1f + 0.3f * smokeProgress), smokePaint);
            canvas.drawCircle(badgeCx + dp(2), cy - dp(18) - rise * 0.85f, dp(7) * (1f + 0.5f * smokeProgress), smokePaint);
        }
    }

    private void drawFlameBadge(Canvas canvas, float cx, float cy) {
        float targetW = dp(40);
        float scale = targetW / 48f;
        float pulse = 1f + 0.04f * (float) Math.sin(flamePhase * Math.PI * 2.0);

        // Soft ambient glow behind flame
        flameGlowPaint.setColor(Color.argb(95, 255, 160, 0));
        canvas.drawCircle(cx, cy - dp(2), dp(21) * pulse, flameGlowPaint);

        // Tiny sparks floating above flame
        float sparkOffset1 = ((flamePhase + 0.2f) % 1f);
        float sparkOffset2 = ((flamePhase + 0.65f) % 1f);
        sparkPaint.setAlpha((int) ((1f - sparkOffset1) * 220));
        canvas.drawCircle(cx - dp(9), cy - dp(20) - sparkOffset1 * dp(12), dp(2.1f), sparkPaint);
        sparkPaint.setAlpha((int) ((1f - sparkOffset2) * 220));
        canvas.drawCircle(cx + dp(8), cy - dp(22) - sparkOffset2 * dp(11), dp(1.8f), sparkPaint);

        // Draw Quizlet flame silhouette centered so inner circle sits at (cx, cy)
        flameMatrix.reset();
        flameMatrix.postTranslate(-24f, -34.5f);
        flameMatrix.postScale(scale * pulse, scale * pulse);
        flameMatrix.postTranslate(cx, cy);

        Path transformed = new Path();
        flamePath.transform(flameMatrix, transformed);
        canvas.drawPath(transformed, flameOuterPaint);
        canvas.drawCircle(cx, cy, 16.2f * scale * pulse, flameInnerPaint);

        badgeTextPaint.setColor(Color.parseColor("#282E3E"));
        badgeTextPaint.setTextSize(dp(13));
        Paint.FontMetrics fm = badgeTextPaint.getFontMetrics();
        float baseline = cy - (fm.ascent + fm.descent) / 2f;
        canvas.drawText(String.valueOf(currentCount), cx, baseline, badgeTextPaint);
    }
}
