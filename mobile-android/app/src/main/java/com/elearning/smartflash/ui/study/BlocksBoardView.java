package com.elearning.smartflash.ui.study;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.util.AttributeSet;
import android.view.MotionEvent;
import android.view.View;
import android.view.animation.DecelerateInterpolator;

import androidx.annotation.Nullable;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

/**
 * Interactive 8x8 Q-Blocks board + 3-piece bottom tray ported directly from Web {@code BlocksGamePage.jsx}:
 * - Exact 5 glossy 3D block palettes (radial corner glow + 135° gradient + top/bottom bevel borders)
 * - Larger flat-colored tray pieces & full-grid-size floating dragged piece (matching screenshot)
 * - Animated line-clear flash + "+10" wave popups on cleared rows/columns
 */
public class BlocksBoardView extends View {

    public interface OnBlocksListener {
        void onPiecePlaced(int cellsCount, int clearedLinesCount, int remainingPiecesCount);
        void onAllThreePiecesPlaced();
        void onNoMoreMoves();
    }

    public static final int GRID_SIZE = 8;

    // Exact 5 BLOCK_COLORS from Web BlocksGamePage.jsx
    private static final int[] FLAT_COLORS = {
            Color.parseColor("#5C67F6"), // indigo
            Color.parseColor("#1DB974"), // green
            Color.parseColor("#0095D9"), // cyan
            Color.parseColor("#F43F5E"), // red
            Color.parseColor("#EC38BC"), // pink
    };

    private static final int[][] GLOSSY_GRADIENTS = {
            {Color.parseColor("#989DF6"), Color.parseColor("#7476EB"), Color.parseColor("#4744D9")}, // indigo
            {Color.parseColor("#6CE39A"), Color.parseColor("#48C578"), Color.parseColor("#208545")}, // green
            {Color.parseColor("#9BE6FF"), Color.parseColor("#47D0FB"), Color.parseColor("#139CD1")}, // cyan
            {Color.parseColor("#FF8E7B"), Color.parseColor("#FE594A"), Color.parseColor("#DB1616")}, // red
            {Color.parseColor("#FDC0F3"), Color.parseColor("#F97EED"), Color.parseColor("#C00EC3")}, // pink
    };

    private static final int[] GLOW_INNER_COLORS = {
            Color.argb(235, 235, 238, 255),
            Color.argb(235, 210, 255, 224),
            Color.argb(240, 232, 252, 255),
            Color.argb(235, 255, 224, 210),
            Color.argb(240, 255, 242, 250),
    };

    private static final int[] BORDER_TOP_COLORS = {
            Color.parseColor("#7D80EE"),
            Color.parseColor("#41BA71"),
            Color.parseColor("#3AC7F4"),
            Color.parseColor("#F84539"),
            Color.parseColor("#DF29DD"),
    };

    private static final int[] BORDER_BOTTOM_COLORS = {
            Color.parseColor("#4A47D9"),
            Color.parseColor("#208545"),
            Color.parseColor("#139CD1"),
            Color.parseColor("#CF1414"),
            Color.parseColor("#BA0DBD"),
    };

    private static final int[][][] SHAPES = {
            {{0, 0}},
            {{0, 0}, {0, 1}},
            {{0, 0}, {1, 0}},
            {{0, 0}, {0, 1}, {0, 2}},
            {{0, 0}, {1, 0}, {2, 0}},
            {{0, 0}, {0, 1}, {0, 2}, {0, 3}},
            {{0, 0}, {1, 0}, {2, 0}, {3, 0}},
            {{0, 0}, {0, 1}, {1, 0}, {1, 1}},
            {{0, 0}, {1, 0}, {1, 1}},
            {{0, 1}, {1, 0}, {1, 1}},
            {{0, 0}, {0, 1}, {1, 0}},
            {{0, 0}, {0, 1}, {1, 1}},
            {{0, 0}, {1, 0}, {2, 0}, {2, 1}},
            {{0, 1}, {1, 1}, {2, 1}, {2, 0}},
            {{0, 0}, {0, 1}, {0, 2}, {1, 1}},
            {{0, 1}, {1, 0}, {1, 1}, {1, 2}},
            {{0, 0}, {0, 1}, {1, 1}, {1, 2}},
            {{0, 1}, {0, 2}, {1, 0}, {1, 1}},
            {{0, 0}, {0, 1}, {0, 2}, {1, 0}, {1, 1}, {1, 2}},
    };

    public static final class Piece {
        final int[][] cells;
        final int colorIdx;
        final int rows;
        final int cols;
        boolean used = false;

        Piece(int[][] cells, int colorIdx) {
            this.cells = cells;
            this.colorIdx = colorIdx;
            int mr = 0, mc = 0;
            for (int[] c : cells) {
                if (c[0] > mr) mr = c[0];
                if (c[1] > mc) mc = c[1];
            }
            this.rows = mr + 1;
            this.cols = mc + 1;
        }
    }

    private final int[][] grid = new int[GRID_SIZE][GRID_SIZE]; // -1 = empty, >=0 = colorIdx
    private final Piece[] tray = new Piece[3];
    private final Random random = new Random();
    private final Set<Integer> clearingKeys = new HashSet<>(); // r * 8 + c

    private final Paint emptyCellPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint tilePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint glowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint bevelTopPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint bevelBottomPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint flatPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint ghostValidPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint ghostInvalidPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint popTextPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect = new RectF();

    private OnBlocksListener listener;
    private boolean isDarkTheme = false;

    // Geometry
    private float boardLeft, boardTop, boardSize, cellSize, cellGap;
    private float trayTop, trayHeight;

    // Drag state
    private int draggingSlot = -1;
    private float dragX, dragY;
    private int hoverRow = -1, hoverCol = -1;
    private boolean hoverValid = false;

    // Clear animation
    private float clearAnimProgress = -1f;
    private ValueAnimator clearAnimator;

    public BlocksBoardView(Context context) {
        super(context);
        init();
    }

    public BlocksBoardView(Context context, @Nullable AttributeSet attrs) {
        super(context, attrs);
        init();
    }

    public BlocksBoardView(Context context, @Nullable AttributeSet attrs, int defStyleAttr) {
        super(context, attrs, defStyleAttr);
        init();
    }

    private void init() {
        int nightMask = getResources().getConfiguration().uiMode
                & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
        isDarkTheme = (nightMask == android.content.res.Configuration.UI_MODE_NIGHT_YES);

        emptyCellPaint.setColor(isDarkTheme ? Color.parseColor("#1D2047") : Color.parseColor("#ECEFF5"));
        bevelTopPaint.setStyle(Paint.Style.STROKE);
        bevelBottomPaint.setStyle(Paint.Style.STROKE);
        ghostValidPaint.setColor(Color.argb(95, 92, 103, 246));
        ghostInvalidPaint.setColor(Color.argb(95, 244, 63, 94));

        popTextPaint.setColor(Color.parseColor("#38BDF8"));
        popTextPaint.setTextAlign(Paint.Align.CENTER);
        popTextPaint.setFakeBoldText(true);

        resetBoard();
    }

    public void setOnBlocksListener(OnBlocksListener listener) {
        this.listener = listener;
    }

    public void resetBoard() {
        if (clearAnimator != null) clearAnimator.cancel();
        clearingKeys.clear();
        clearAnimProgress = -1f;
        for (int r = 0; r < GRID_SIZE; r++) {
            Arrays.fill(grid[r], -1);
        }
        draggingSlot = -1;
        hoverRow = -1;
        hoverCol = -1;
        spawnThreePieces();
    }

    public void spawnThreePieces() {
        List<Integer> colorOrder = new ArrayList<>();
        for (int i = 0; i < FLAT_COLORS.length; i++) colorOrder.add(i);
        Collections.shuffle(colorOrder, random);

        for (int i = 0; i < 3; i++) {
            int[][] shape = SHAPES[random.nextInt(SHAPES.length)];
            if (i == 0 && !canPieceFitAnywhere(shape)) {
                List<int[][]> fitting = new ArrayList<>();
                for (int[][] s : SHAPES) {
                    if (canPieceFitAnywhere(s)) fitting.add(s);
                }
                if (!fitting.isEmpty()) {
                    shape = fitting.get(random.nextInt(fitting.size()));
                }
            }
            tray[i] = new Piece(shape, colorOrder.get(i % colorOrder.size()));
        }
        invalidate();

        if (!anyUnusedPieceFits() && listener != null) {
            post(() -> {
                if (listener != null) listener.onNoMoreMoves();
            });
        }
    }

    private int countUnusedPieces() {
        int c = 0;
        for (Piece p : tray) {
            if (p != null && !p.used) c++;
        }
        return c;
    }

    private boolean canPlace(int[][] cells, int startR, int startC) {
        for (int[] cell : cells) {
            int r = startR + cell[0];
            int c = startC + cell[1];
            if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return false;
            if (grid[r][c] != -1) return false;
        }
        return true;
    }

    private boolean canPieceFitAnywhere(int[][] cells) {
        for (int r = 0; r < GRID_SIZE; r++) {
            for (int c = 0; c < GRID_SIZE; c++) {
                if (canPlace(cells, r, c)) return true;
            }
        }
        return false;
    }

    private boolean anyUnusedPieceFits() {
        for (Piece p : tray) {
            if (p != null && !p.used && canPieceFitAnywhere(p.cells)) return true;
        }
        return false;
    }

    private float dp(float v) {
        return v * getResources().getDisplayMetrics().density;
    }

    @Override
    protected void onSizeChanged(int w, int h, int oldw, int oldh) {
        super.onSizeChanged(w, h, oldw, oldh);
        float horizPad = dp(14);
        float availW = w - horizPad * 2f;
        float maxBoardByHeight = h * 0.70f;
        boardSize = Math.min(availW, maxBoardByHeight);
        boardLeft = (w - boardSize) / 2f;
        boardTop = dp(6);
        cellGap = dp(3.5f);
        cellSize = (boardSize - cellGap * (GRID_SIZE - 1)) / GRID_SIZE;

        trayTop = boardTop + boardSize + dp(18);
        trayHeight = Math.max(dp(100), h - trayTop - dp(12));
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        if (boardSize <= 0) return;

        float radius = dp(7);

        // 1. Draw 8x8 Grid
        for (int r = 0; r < GRID_SIZE; r++) {
            for (int c = 0; c < GRID_SIZE; c++) {
                float x = boardLeft + c * (cellSize + cellGap);
                float y = boardTop + r * (cellSize + cellGap);
                rect.set(x, y, x + cellSize, y + cellSize);

                int key = r * GRID_SIZE + c;
                boolean isClearing = clearingKeys.contains(key) && clearAnimProgress >= 0f;
                int colorIdx = grid[r][c];

                if (isClearing) {
                    canvas.drawRoundRect(rect, radius, radius, emptyCellPaint);
                    float scale = 1f + 0.12f * clearAnimProgress;
                    int alpha = (int) ((1f - clearAnimProgress) * 255);
                    if (colorIdx >= 0 && alpha > 5) {
                        canvas.save();
                        canvas.scale(scale, scale, rect.centerX(), rect.centerY());
                        drawGlossyCell(canvas, rect, radius, colorIdx, alpha);
                        canvas.restore();
                    }
                    // "+10" wave popup on cleared cells (matching Web!)
                    popTextPaint.setTextSize(dp(14));
                    popTextPaint.setAlpha(alpha);
                    canvas.drawText("+10", rect.centerX(), rect.centerY() - clearAnimProgress * dp(18), popTextPaint);
                } else if (colorIdx >= 0) {
                    drawGlossyCell(canvas, rect, radius, colorIdx, 255);
                } else {
                    canvas.drawRoundRect(rect, radius, radius, emptyCellPaint);
                }
            }
        }

        // 2. Draw Ghost Snap Preview while dragging
        if (draggingSlot >= 0 && tray[draggingSlot] != null && hoverRow >= 0 && hoverCol >= 0) {
            Piece p = tray[draggingSlot];
            Paint gp = hoverValid ? ghostValidPaint : ghostInvalidPaint;
            for (int[] cell : p.cells) {
                int r = hoverRow + cell[0];
                int c = hoverCol + cell[1];
                if (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE) {
                    float x = boardLeft + c * (cellSize + cellGap);
                    float y = boardTop + r * (cellSize + cellGap);
                    rect.set(x, y, x + cellSize, y + cellSize);
                    canvas.drawRoundRect(rect, radius, radius, gp);
                }
            }
        }

        // 3. Draw 3-Piece Tray (BIGGER flat-colored pieces matching screenshot!)
        float slotW = getWidth() / 3f;
        float previewTile = Math.min(dp(32), Math.min((slotW * 0.78f) / 3.4f, cellSize * 0.76f));
        float previewGap = dp(2.5f);

        for (int i = 0; i < 3; i++) {
            Piece p = tray[i];
            if (p == null || p.used || i == draggingSlot) continue;

            // Scale down slightly if piece is 4-wide or 3x3 so it always fits comfortably inside slot
            float fitTile = previewTile;
            if (p.cols >= 4 || p.rows >= 4) fitTile = previewTile * 0.78f;

            float pw = p.cols * fitTile + (p.cols - 1) * previewGap;
            float ph = p.rows * fitTile + (p.rows - 1) * previewGap;
            float sx = i * slotW + (slotW - pw) / 2f;
            float sy = trayTop + (trayHeight - ph) / 2f;

            for (int[] cell : p.cells) {
                float cx = sx + cell[1] * (fitTile + previewGap);
                float cy = sy + cell[0] * (fitTile + previewGap);
                rect.set(cx, cy, cx + fitTile, cy + fitTile);
                drawFlatCell(canvas, rect, dp(5), p.colorIdx);
            }
        }

        // 4. Draw Floating Dragged Piece (full grid cell size, flat color matching Web)
        if (draggingSlot >= 0 && tray[draggingSlot] != null) {
            Piece p = tray[draggingSlot];
            float pw = p.cols * cellSize + (p.cols - 1) * cellGap;
            float ph = p.rows * cellSize + (p.rows - 1) * cellGap;
            float liftY = dragY - dp(48);
            float sx = dragX - pw / 2f;
            float sy = liftY - ph / 2f;

            for (int[] cell : p.cells) {
                float cx = sx + cell[1] * (cellSize + cellGap);
                float cy = sy + cell[0] * (cellSize + cellGap);
                rect.set(cx, cy, cx + cellSize, cy + cellSize);
                drawFlatCell(canvas, rect, radius, p.colorIdx);
            }
        }
    }

    private void drawFlatCell(Canvas canvas, RectF r, float radius, int colorIdx) {
        flatPaint.setColor(FLAT_COLORS[colorIdx % FLAT_COLORS.length]);
        canvas.drawRoundRect(r, radius, radius, flatPaint);
    }

    private void drawGlossyCell(Canvas canvas, RectF r, float radius, int colorIdx, int alpha) {
        int idx = colorIdx % GLOSSY_GRADIENTS.length;
        int[] grad = GLOSSY_GRADIENTS[idx];

        // 135-degree rich gradient matching Web GlossyBlockTile
        tilePaint.setShader(new LinearGradient(
                r.left, r.top, r.right, r.bottom,
                grad, null, Shader.TileMode.CLAMP
        ));
        tilePaint.setAlpha(alpha);
        canvas.drawRoundRect(r, radius, radius, tilePaint);

        // Soft radial highlight glow in top-left corner
        float glowR = r.width() * 0.65f;
        glowPaint.setShader(new RadialGradient(
                r.left + r.width() * 0.18f,
                r.top + r.height() * 0.18f,
                Math.max(1f, glowR),
                GLOW_INNER_COLORS[idx],
                Color.TRANSPARENT,
                Shader.TileMode.CLAMP
        ));
        glowPaint.setAlpha(alpha);
        canvas.drawRoundRect(r, radius, radius, glowPaint);

        // Crisp 1.5dp beveled borders (light top-left, deep bottom-right)
        float stroke = dp(1.4f);
        bevelTopPaint.setStrokeWidth(stroke);
        bevelTopPaint.setColor(BORDER_TOP_COLORS[idx]);
        bevelTopPaint.setAlpha(alpha);

        bevelBottomPaint.setStrokeWidth(stroke);
        bevelBottomPaint.setColor(BORDER_BOTTOM_COLORS[idx]);
        bevelBottomPaint.setAlpha(alpha);

        float halfS = stroke / 2f;
        canvas.drawLine(r.left + radius, r.top + halfS, r.right - radius, r.top + halfS, bevelTopPaint);
        canvas.drawLine(r.left + halfS, r.top + radius, r.left + halfS, r.bottom - radius, bevelTopPaint);
        canvas.drawLine(r.left + radius, r.bottom - halfS, r.right - radius, r.bottom - halfS, bevelBottomPaint);
        canvas.drawLine(r.right - halfS, r.top + radius, r.right - halfS, r.bottom - radius, bevelBottomPaint);
    }

    @Override
    public boolean onTouchEvent(MotionEvent event) {
        if (clearAnimProgress >= 0f) return false;
        float x = event.getX();
        float y = event.getY();

        switch (event.getActionMasked()) {
            case MotionEvent.ACTION_DOWN: {
                if (y >= trayTop - dp(18)) {
                    int slot = Math.min(2, Math.max(0, (int) (x / (getWidth() / 3f))));
                    if (tray[slot] != null && !tray[slot].used) {
                        draggingSlot = slot;
                        dragX = x;
                        dragY = y;
                        updateHoverTarget();
                        invalidate();
                        return true;
                    }
                }
                return false;
            }
            case MotionEvent.ACTION_MOVE: {
                if (draggingSlot >= 0) {
                    dragX = x;
                    dragY = y;
                    updateHoverTarget();
                    invalidate();
                    return true;
                }
                break;
            }
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL: {
                if (draggingSlot >= 0) {
                    Piece p = tray[draggingSlot];
                    if (p != null && hoverRow >= 0 && hoverCol >= 0 && hoverValid) {
                        commitPlacement(draggingSlot, hoverRow, hoverCol);
                    }
                    draggingSlot = -1;
                    hoverRow = -1;
                    hoverCol = -1;
                    invalidate();
                    return true;
                }
                break;
            }
        }
        return super.onTouchEvent(event);
    }

    private void updateHoverTarget() {
        if (draggingSlot < 0 || tray[draggingSlot] == null) {
            hoverRow = -1;
            hoverCol = -1;
            return;
        }
        Piece p = tray[draggingSlot];
        float liftY = dragY - dp(48);

        if (dragX < boardLeft - dp(24) || dragX > boardLeft + boardSize + dp(24)
                || liftY < boardTop - dp(24) || liftY > boardTop + boardSize + dp(24)) {
            hoverRow = -1;
            hoverCol = -1;
            return;
        }

        float step = cellSize + cellGap;
        int rawC = Math.round((dragX - boardLeft) / step - p.cols / 2f);
        int rawR = Math.round((liftY - boardTop) / step - p.rows / 2f);
        hoverRow = Math.max(0, Math.min(GRID_SIZE - p.rows, rawR));
        hoverCol = Math.max(0, Math.min(GRID_SIZE - p.cols, rawC));
        hoverValid = canPlace(p.cells, hoverRow, hoverCol);
    }

    private void commitPlacement(int slot, int startR, int startC) {
        Piece p = tray[slot];
        if (p == null) return;

        for (int[] cell : p.cells) {
            grid[startR + cell[0]][startC + cell[1]] = p.colorIdx;
        }
        p.used = true;

        List<Integer> fullRows = new ArrayList<>();
        List<Integer> fullCols = new ArrayList<>();
        for (int r = 0; r < GRID_SIZE; r++) {
            boolean full = true;
            for (int c = 0; c < GRID_SIZE; c++) {
                if (grid[r][c] == -1) { full = false; break; }
            }
            if (full) fullRows.add(r);
        }
        for (int c = 0; c < GRID_SIZE; c++) {
            boolean full = true;
            for (int r = 0; r < GRID_SIZE; r++) {
                if (grid[r][c] == -1) { full = false; break; }
            }
            if (full) fullCols.add(c);
        }

        int lines = fullRows.size() + fullCols.size();
        int remaining = countUnusedPieces();

        if (lines > 0) {
            clearingKeys.clear();
            for (int r : fullRows) {
                for (int c = 0; c < GRID_SIZE; c++) clearingKeys.add(r * GRID_SIZE + c);
            }
            for (int c : fullCols) {
                for (int r = 0; r < GRID_SIZE; r++) clearingKeys.add(r * GRID_SIZE + c);
            }

            if (listener != null) {
                listener.onPiecePlaced(p.cells.length, lines, remaining);
            }

            clearAnimProgress = 0f;
            if (clearAnimator != null) clearAnimator.cancel();
            clearAnimator = ValueAnimator.ofFloat(0f, 1f);
            clearAnimator.setDuration(380L);
            clearAnimator.setInterpolator(new DecelerateInterpolator());
            clearAnimator.addUpdateListener(a -> {
                clearAnimProgress = (float) a.getAnimatedValue();
                invalidate();
            });
            clearAnimator.addListener(new android.animation.AnimatorListenerAdapter() {
                @Override
                public void onAnimationEnd(android.animation.Animator animation) {
                    for (int key : clearingKeys) {
                        grid[key / GRID_SIZE][key % GRID_SIZE] = -1;
                    }
                    clearingKeys.clear();
                    clearAnimProgress = -1f;
                    invalidate();

                    if (listener != null) {
                        if (remaining == 0) {
                            listener.onAllThreePiecesPlaced();
                        } else if (!anyUnusedPieceFits()) {
                            listener.onNoMoreMoves();
                        }
                    }
                }
            });
            clearAnimator.start();
        } else {
            invalidate();
            if (listener != null) {
                listener.onPiecePlaced(p.cells.length, 0, remaining);
                if (remaining == 0) {
                    listener.onAllThreePiecesPlaced();
                } else if (!anyUnusedPieceFits()) {
                    listener.onNoMoreMoves();
                }
            }
        }
    }
}
