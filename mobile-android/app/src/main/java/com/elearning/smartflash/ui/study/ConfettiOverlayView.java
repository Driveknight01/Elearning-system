package com.elearning.smartflash.ui.study;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.util.AttributeSet;
import android.view.View;
import android.view.animation.LinearInterpolator;

import androidx.annotation.Nullable;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Lightweight confetti overlay rendered during session completion screens.
 */
public class ConfettiOverlayView extends View {

    private static final int[] COLORS = {
            0xFF4255FF,
            0xFF3CCFAF,
            0xFFFFD166,
            0xFFFF7828,
            0xFFA855F7,
            0xFF38BDF8,
            0xFFF472B6
    };

    private static final class Piece {
        float xRatio;
        float startYRatio;
        float speedY;
        float driftX;
        float sizePx;
        float rotationOffset;
        boolean circle;
        int color;
    }

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final List<Piece> pieces = new ArrayList<>();
    private ValueAnimator animator;
    private float progress = 0f;

    public ConfettiOverlayView(Context context) {
        super(context);
        init();
    }

    public ConfettiOverlayView(Context context, @Nullable AttributeSet attrs) {
        super(context, attrs);
        init();
    }

    public ConfettiOverlayView(Context context, @Nullable AttributeSet attrs, int defStyleAttr) {
        super(context, attrs, defStyleAttr);
        init();
    }

    private void init() {
        float density = getResources().getDisplayMetrics().density;
        Random random = new Random(42L);
        for (int i = 0; i < 28; i++) {
            Piece p = new Piece();
            p.xRatio = 0.05f + random.nextFloat() * 0.9f;
            p.startYRatio = -0.05f - random.nextFloat() * 0.45f;
            p.speedY = 0.9f + random.nextFloat() * 0.7f;
            p.driftX = (random.nextFloat() - 0.5f) * 60f * density;
            p.sizePx = (6f + random.nextFloat() * 5f) * density;
            p.rotationOffset = random.nextFloat() * 360f;
            p.circle = (i % 4 == 0);
            p.color = COLORS[i % COLORS.length];
            pieces.add(p);
        }
    }

    public void play() {
        stop();
        setVisibility(VISIBLE);
        setAlpha(1f);
        animator = ValueAnimator.ofFloat(0f, 1f);
        animator.setDuration(3200L);
        animator.setInterpolator(new LinearInterpolator());
        animator.addUpdateListener(anim -> {
            progress = (float) anim.getAnimatedValue();
            if (progress > 0.75f) {
                setAlpha(Math.max(0f, 1f - ((progress - 0.75f) / 0.25f)));
            }
            invalidate();
        });
        animator.start();
    }

    public void stop() {
        if (animator != null) {
            animator.cancel();
            animator = null;
        }
        setVisibility(GONE);
    }

    @Override
    protected void onDetachedFromWindow() {
        stop();
        super.onDetachedFromWindow();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        int w = getWidth();
        int h = getHeight();
        if (w <= 0 || h <= 0) return;

        for (Piece p : pieces) {
            paint.setColor(p.color);
            float cx = p.xRatio * w + p.driftX * progress;
            float cy = (p.startYRatio + progress * p.speedY * 1.3f) * h;
            if (cy < -p.sizePx || cy > h + p.sizePx) continue;

            canvas.save();
            canvas.translate(cx, cy);
            canvas.rotate(p.rotationOffset + progress * 420f);
            if (p.circle) {
                canvas.drawCircle(0f, 0f, p.sizePx * 0.45f, paint);
            } else {
                canvas.drawRoundRect(
                        -p.sizePx * 0.55f,
                        -p.sizePx * 0.32f,
                        p.sizePx * 0.55f,
                        p.sizePx * 0.32f,
                        3f,
                        3f,
                        paint
                );
            }
            canvas.restore();
        }
    }
}
