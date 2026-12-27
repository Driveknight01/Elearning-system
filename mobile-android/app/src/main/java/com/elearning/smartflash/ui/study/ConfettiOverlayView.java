package com.elearning.smartflash.ui.study;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.util.AttributeSet;
import android.view.View;
import android.view.animation.LinearInterpolator;

import androidx.annotation.Nullable;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Fireworks-style confetti overlay: pieces burst upward from the bottom/center
 * and then drift/fall downward with gravity, spin, and wavy ribbons.
 */
public class ConfettiOverlayView extends View {

    private static final int[] COLORS = {
            0xFF4255FF,
            0xFF3CCFAF,
            0xFFFFD166,
            0xFFFF7828,
            0xFFA855F7,
            0xFF38BDF8,
            0xFFF43F8E
    };

    private static final class Piece {
        float originXRatio;
        float originYRatio;
        float vxRatio;
        float vyRatio;
        float gravityRatio;
        float sizePx;
        float rotationOffset;
        float spinSpeed;
        int shapeType; // 0 = rect, 1 = diamond, 2 = ribbon
        int color;
    }

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint ribbonPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path ribbonPath = new Path();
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
        Random random = new Random(108L);

        ribbonPaint.setStyle(Paint.Style.STROKE);
        ribbonPaint.setStrokeCap(Paint.Cap.ROUND);
        ribbonPaint.setStrokeWidth(3.2f * density);

        for (int i = 0; i < 54; i++) {
            Piece p = new Piece();
            // Launch from 2 firework canons near bottom-center / lower-sides
            p.originXRatio = 0.25f + random.nextFloat() * 0.5f;
            p.originYRatio = 0.72f + random.nextFloat() * 0.14f;

            // Fan spread horizontally & strong upward burst velocity
            double angle = -Math.PI / 2.0 + (random.nextFloat() - 0.5f) * 1.45;
            float speed = 1.45f + random.nextFloat() * 1.25f;
            p.vxRatio = (float) (Math.cos(angle) * speed * 0.72);
            p.vyRatio = (float) (Math.sin(angle) * speed);
            p.gravityRatio = 2.05f + random.nextFloat() * 0.7f;

            p.sizePx = (7f + random.nextFloat() * 6f) * density;
            p.rotationOffset = random.nextFloat() * 360f;
            p.spinSpeed = (random.nextBoolean() ? 1f : -1f) * (360f + random.nextFloat() * 420f);
            p.shapeType = i % 3;
            p.color = COLORS[i % COLORS.length];
            pieces.add(p);
        }
    }

    public void play() {
        stop();
        setVisibility(VISIBLE);
        setAlpha(1f);
        animator = ValueAnimator.ofFloat(0f, 1f);
        animator.setDuration(3800L);
        animator.setInterpolator(new LinearInterpolator());
        animator.addUpdateListener(anim -> {
            progress = (float) anim.getAnimatedValue();
            if (progress > 0.76f) {
                setAlpha(Math.max(0f, 1f - ((progress - 0.76f) / 0.24f)));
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

        // Time t in seconds-equivalent [0..1.45]
        float t = progress * 1.45f;

        for (Piece p : pieces) {
            // Slight air drag on horizontal velocity, ballistic rise & gradual fall
            float cx = (p.originXRatio + p.vxRatio * t * (1f - 0.22f * progress)) * w;
            float cy = (p.originYRatio + p.vyRatio * t + 0.5f * p.gravityRatio * t * t) * h;

            if (cy < -p.sizePx * 2 || cy > h + p.sizePx * 2) continue;

            canvas.save();
            canvas.translate(cx, cy);
            canvas.rotate(p.rotationOffset + progress * p.spinSpeed);

            if (p.shapeType == 2) {
                ribbonPaint.setColor(p.color);
                ribbonPath.reset();
                float s = p.sizePx;
                ribbonPath.moveTo(-s * 0.6f, -s * 0.2f);
                ribbonPath.cubicTo(-s * 0.15f, -s * 0.65f, s * 0.15f, s * 0.45f, s * 0.65f, -s * 0.1f);
                canvas.drawPath(ribbonPath, ribbonPaint);
            } else if (p.shapeType == 1) {
                paint.setColor(p.color);
                canvas.rotate(45f);
                float half = p.sizePx * 0.45f;
                canvas.drawRect(-half, -half, half, half, paint);
            } else {
                paint.setColor(p.color);
                canvas.drawRoundRect(
                        -p.sizePx * 0.6f,
                        -p.sizePx * 0.3f,
                        p.sizePx * 0.6f,
                        p.sizePx * 0.3f,
                        2.5f,
                        2.5f,
                        paint
                );
            }
            canvas.restore();
        }
    }
}
