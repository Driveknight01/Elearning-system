package com.elearning.smartflash.ui.study;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;
import android.util.AttributeSet;
import android.view.View;
import android.view.animation.LinearInterpolator;

import androidx.annotation.Nullable;

/**
 * Exact Android port of Web's {@code BottomStreakFire} component:
 * 3-layer flickering jagged flame peaks (#D9531E, #EA580C, #FFCD1F),
 * soft warm upward glow, and rising embers at the bottom of the screen.
 */
public class BottomStreakFireView extends View {

    private final Paint glowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint backFlamePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint midFlamePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint frontFlamePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint emberPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

    private final Path backPath = new Path();
    private final Path midPath = new Path();
    private final Path frontPath = new Path();
    private final Path drawPath = new Path();
    private final Matrix scaleMatrix = new Matrix();

    private ValueAnimator loopAnimator;
    private float phase = 0f;

    public BottomStreakFireView(Context context) {
        super(context);
        init();
    }

    public BottomStreakFireView(Context context, @Nullable AttributeSet attrs) {
        super(context, attrs);
        init();
    }

    public BottomStreakFireView(Context context, @Nullable AttributeSet attrs, int defStyleAttr) {
        super(context, attrs, defStyleAttr);
        init();
    }

    private void init() {
        backFlamePaint.setStyle(Paint.Style.FILL);
        backFlamePaint.setColor(Color.parseColor("#D9531E"));

        midFlamePaint.setStyle(Paint.Style.FILL);
        midFlamePaint.setColor(Color.parseColor("#EA580C"));

        frontFlamePaint.setStyle(Paint.Style.FILL);
        frontFlamePaint.setColor(Color.parseColor("#FFCD1F"));

        emberPaint.setStyle(Paint.Style.FILL);

        // Exact 800x120 flame peak paths from AdaptiveLearnPage.jsx BottomStreakFire
        buildPath(backPath, new float[][]{
                {40, 120}, {110, 45}, {175, 95}, {235, 35}, {295, 88},
                {375, 20}, {455, 85}, {535, 38}, {610, 82}, {680, 22}, {760, 120}
        });
        buildPath(midPath, new float[][]{
                {85, 120}, {145, 62}, {215, 105}, {280, 55}, {345, 100},
                {425, 45}, {505, 98}, {585, 55}, {660, 102}, {725, 52}, {775, 120}
        });
        buildPath(frontPath, new float[][]{
                {120, 120}, {175, 78}, {245, 112}, {320, 68}, {395, 110},
                {470, 62}, {545, 108}, {625, 70}, {695, 112}, {745, 82}, {780, 120}
        });
    }

    private void buildPath(Path p, float[][] pts) {
        p.reset();
        p.moveTo(pts[0][0], pts[0][1]);
        for (int i = 1; i < pts.length; i++) {
            p.lineTo(pts[i][0], pts[i][1]);
        }
        p.close();
    }

    public void showFire() {
        setVisibility(VISIBLE);
        setAlpha(0f);
        setTranslationY(dp(26));
        animate().alpha(1f).translationY(0f).setDuration(320L).start();

        if (loopAnimator != null && loopAnimator.isRunning()) return;
        loopAnimator = ValueAnimator.ofFloat(0f, 1f);
        loopAnimator.setDuration(1400L);
        loopAnimator.setRepeatCount(ValueAnimator.INFINITE);
        loopAnimator.setInterpolator(new LinearInterpolator());
        loopAnimator.addUpdateListener(a -> {
            phase = (float) a.getAnimatedValue();
            invalidate();
        });
        loopAnimator.start();
    }

    public void hideFire() {
        if (loopAnimator != null) {
            loopAnimator.cancel();
            loopAnimator = null;
        }
        setVisibility(GONE);
    }

    @Override
    protected void onDetachedFromWindow() {
        hideFire();
        super.onDetachedFromWindow();
    }

    private float dp(float v) {
        return v * getResources().getDisplayMetrics().density;
    }

    @Override
    protected void onSizeChanged(int w, int h, int oldw, int oldh) {
        super.onSizeChanged(w, h, oldw, oldh);
        if (h > 0) {
            glowPaint.setShader(new LinearGradient(
                    0f, h, 0f, 0f,
                    new int[]{Color.argb(95, 255, 149, 0), Color.argb(52, 255, 205, 31), Color.TRANSPARENT},
                    null,
                    Shader.TileMode.CLAMP
            ));
        }
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        float w = getWidth();
        float h = getHeight();
        if (w <= 0 || h <= 0) return;

        // Soft warm glow
        canvas.drawRect(0f, 0f, w, h, glowPaint);

        // Rising embers
        float e1 = phase;
        float e2 = (phase + 0.35f) % 1f;
        float e3 = (phase + 0.7f) % 1f;
        drawEmber(canvas, w * 0.22f, h - dp(42) - e1 * dp(44), 1f - e1, Color.parseColor("#EA580C"));
        drawEmber(canvas, w * 0.76f, h - dp(48) - e2 * dp(40), 1f - e2, Color.parseColor("#D97706"));
        drawEmber(canvas, w * 0.52f, h - dp(54) - e3 * dp(46), 1f - e3, Color.parseColor("#F59E0B"));

        // Flicker vertical scale
        float flickerBack = 1f + 0.05f * (float) Math.sin(phase * Math.PI * 2.0);
        float flickerMid = 1f + 0.06f * (float) Math.cos(phase * Math.PI * 2.0);
        float flickerFront = 1f + 0.05f * (float) Math.sin((phase + 0.35f) * Math.PI * 2.0);

        drawScaledFlame(canvas, backPath, backFlamePaint, w, h, flickerBack);
        drawScaledFlame(canvas, midPath, midFlamePaint, w, h, flickerMid);
        drawScaledFlame(canvas, frontPath, frontFlamePaint, w, h, flickerFront);
    }

    private void drawScaledFlame(Canvas canvas, Path src, Paint paint, float w, float h, float yFactor) {
        scaleMatrix.reset();
        scaleMatrix.setScale(w / 800f, (h / 120f) * yFactor, 0f, 120f);
        scaleMatrix.postTranslate(0f, h - 120f * (h / 120f));
        drawPath.reset();
        src.transform(scaleMatrix, drawPath);
        canvas.drawPath(drawPath, paint);
    }

    private void drawEmber(Canvas canvas, float cx, float cy, float alpha, int color) {
        emberPaint.setColor(color);
        emberPaint.setAlpha((int) (Math.max(0f, alpha) * 235));
        canvas.drawRoundRect(cx - dp(2.5f), cy - dp(5f), cx + dp(2.5f), cy + dp(5f), dp(2.5f), dp(2.5f), emberPaint);
    }
}
