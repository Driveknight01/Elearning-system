package com.elearning.smartflash.ui.study;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ArgbEvaluator;
import android.animation.ValueAnimator;
import android.annotation.SuppressLint;
import android.app.Dialog;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.LayoutInflater;
import android.view.MotionEvent;
import android.view.VelocityTracker;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.Window;
import android.view.animation.PathInterpolator;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.interpolator.view.animation.FastOutSlowInInterpolator;

import com.bumptech.glide.Glide;
import com.elearning.smartflash.R;
import com.elearning.smartflash.data.remote.dto.FlashcardItemDto;
import com.elearning.smartflash.data.remote.dto.FlashcardSetDetailDto;
import com.elearning.smartflash.data.remote.dto.IntervalPreviewDto;
import com.elearning.smartflash.data.remote.dto.SetMasterySummaryDto;
import com.elearning.smartflash.data.remote.dto.SmartSessionResponseDto;
import com.elearning.smartflash.data.remote.dto.StudyCardItemDto;
import com.elearning.smartflash.data.remote.dto.StudyReviewResponseDto;
import com.elearning.smartflash.data.repository.FlashcardSetRepository;
import com.elearning.smartflash.data.repository.StudyRepository;
import com.elearning.smartflash.databinding.ActivityFlashcardStudyBinding;
import com.elearning.smartflash.domain.fsrs.LocalFsrsCalculator;
import com.elearning.smartflash.util.ProfileUtils;
import com.elearning.smartflash.util.TtsHelper;
import com.google.android.material.materialswitch.MaterialSwitch;
import com.google.gson.Gson;
import com.google.gson.reflect.TypeToken;

import java.lang.reflect.Type;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Full Quizlet-inspired Flashcard study screen supporting 3 modes:
 * <ul>
 *   <li><b>Browsing</b>: standard flipping & left/right navigation</li>
 *   <li><b>Basic sorting</b>: smooth left/right swipe with orange/green border & intent text</li>
 *   <li><b>Spaced repetition (FSRS-4.5 + DKT)</b>: offline-first scheduling via {@link StudyRepository}</li>
 * </ul>
 * Features vertical-axis ({@code rotationY}) 3D card flipping left-to-right and right-to-left,
 * initial mode chooser popup, 30% milestone break screen, Options sheet, and completion summaries.
 */
public class FlashcardStudyActivity extends AppCompatActivity {

    public static final String EXTRA_SET_ID = "extra_set_id";
    public static final String EXTRA_SHARE_TOKEN = "extra_share_token";
    public static final String EXTRA_SET_DETAIL_JSON = "extra_set_detail_json";
    public static final String EXTRA_STARRED_IDS = "extra_starred_ids";
    public static final String EXTRA_START_INDEX = "extra_start_index";
    public static final String EXTRA_START_SHOWING_DEF = "extra_start_showing_def";
    public static final String EXTRA_INITIAL_MODE = "extra_initial_mode";
    public static final String EXTRA_SKIP_MODE_PROMPT = "extra_skip_mode_prompt";

    public static final String MODE_BROWSING = "BROWSING";
    public static final String MODE_BASIC_SORTING = "BASIC_SORTING";
    public static final String MODE_SPACED_REPETITION = "SPACED_REPETITION";

    private enum FlipDirection {
        LEFT_TO_RIGHT,
        RIGHT_TO_LEFT
    }

    private static final class HistoryEntry {
        final int previousIndex;
        final StudyCardModel card;
        final int bucket; // 0=browsing, 1=learning/repeat, 2=known/mastered
        final int reinsertedIndex;

        HistoryEntry(int previousIndex, StudyCardModel card, int bucket, int reinsertedIndex) {
            this.previousIndex = previousIndex;
            this.card = card;
            this.bucket = bucket;
            this.reinsertedIndex = reinsertedIndex;
        }
    }

    private ActivityFlashcardStudyBinding binding;
    private StudyRepository studyRepository;
    private FlashcardSetRepository setRepository;
    private LocalFsrsCalculator localFsrsCalculator;
    private TtsHelper ttsHelper;
    private final Gson gson = new Gson();
    private final ArgbEvaluator argbEvaluator = new ArgbEvaluator();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private long setId = -1L;
    private String shareToken;
    private String setTitle;
    private String termLang = "en";
    private String defLang = "vi";
    private FlashcardSetDetailDto initialSetDetail;

    private final List<StudyCardModel> baseCards = new ArrayList<>();
    private final List<StudyCardModel> queue = new ArrayList<>();
    private final List<StudyCardModel> learningList = new ArrayList<>();
    private final List<StudyCardModel> knownList = new ArrayList<>();
    private final List<HistoryEntry> undoStack = new ArrayList<>();
    private final Set<Long> starredCardIds = new HashSet<>();
    private final Set<Long> fsrsSeenCardIds = new HashSet<>();

    private String currentMode = MODE_BASIC_SORTING;
    private boolean autoTts = false;
    private boolean shuffleEnabled = false;
    private boolean frontShowsDefinition = false;

    private int currentIndex = 0;
    private int flipCount = 0;
    private int fsrsInitialTotalCards = 0;
    private int lastDragFsrsRating = 0;
    private boolean hasRevealedFsrsButtons = false;
    private boolean shouldShowSpacedPlan = false;
    private boolean isAnimatingFlip = false;
    private boolean isAnimatingSwipe = false;
    private boolean milestoneShown = false;
    private boolean isMilestoneShowing = false;
    private boolean isSessionFinished = false;
    private boolean autoPlayRunning = false;
    private long cardShownAtMs = 0L;

    private ValueAnimator flipAnimator;
    private ValueAnimator fsrsBarAnimator;
    private int defaultStrokeColor;
    private int defaultSurfaceColor;
    private int fsrsCardSurfaceColor;
    private int orangeStrokeColor;
    private int orangeTintColor;
    private int orangeTextColor;
    private int greenStrokeColor;
    private int greenTintColor;
    private int greenTextColor;
    private int purpleStrokeColor;
    private int purpleTintColor;
    private int blueStrokeColor;
    private int blueTintColor;
    private int fsrsRepeatStrokeColor;
    private int fsrsRepeatTintColor;
    private int fsrsEasyStrokeColor;
    private int fsrsEasyTintColor;
    private int browsingStrokeColor;

    private final Runnable autoPlayRunnable = new Runnable() {
        @Override
        public void run() {
            if (!autoPlayRunning || isSessionFinished || isMilestoneShowing || currentIndex >= queue.size()) {
                stopAutoPlay();
                return;
            }
            boolean isBackVisible = (flipCount % 2 == 1);
            if (!isBackVisible) {
                flipCard(FlipDirection.LEFT_TO_RIGHT);
                mainHandler.postDelayed(this, 2200L);
            } else {
                if (MODE_BROWSING.equals(currentMode)) {
                    animateBrowsingSlide(true, 0f);
                } else {
                    animateSwipeAndAdvance(true, 3, 0f);
                }
                mainHandler.postDelayed(this, 2200L);
            }
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        binding = ActivityFlashcardStudyBinding.inflate(getLayoutInflater());
        setContentView(binding.getRoot());

        studyRepository = new StudyRepository(this);
        setRepository = new FlashcardSetRepository(this);
        localFsrsCalculator = new LocalFsrsCalculator();
        ttsHelper = new TtsHelper();
        ttsHelper.init(this, null);
        syncSystemBarsWithBackground();

        initPaletteColors();
        initCameraDistance();
        parseIntentData();
        setupListeners();
        setupCardGesture();

        if (!baseCards.isEmpty()) {
            resetSessionWithMode(currentMode, false);
        } else {
            loadSessionFromRepository();
        }

        boolean skipPrompt = getIntent().getBooleanExtra(EXTRA_SKIP_MODE_PROMPT, false);
        if (!skipPrompt) {
            mainHandler.post(() -> showChooseModeBottomSheet(false));
        } else if (MODE_SPACED_REPETITION.equals(currentMode)) {
            shouldShowSpacedPlan = true;
            if (!baseCards.isEmpty() && !isFinishing()) {
                shouldShowSpacedPlan = false;
                mainHandler.post(this::showSpacedPlanBottomSheet);
            }
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        stopAutoPlay();
        if (ttsHelper != null) {
            ttsHelper.stop();
        }
    }

    @Override
    protected void onDestroy() {
        stopAutoPlay();
        if (flipAnimator != null) {
            flipAnimator.cancel();
        }
        if (fsrsBarAnimator != null) {
            fsrsBarAnimator.cancel();
        }
        if (ttsHelper != null) {
            ttsHelper.shutdown();
        }
        super.onDestroy();
    }

    private void syncSystemBarsWithBackground() {
        int bgColor = ContextCompat.getColor(this, R.color.sf_bg_screen);
        if (getWindow() != null) {
            getWindow().setStatusBarColor(bgColor);
            getWindow().setNavigationBarColor(bgColor);
        }
    }

    private void initPaletteColors() {
        boolean isNight = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;

        defaultStrokeColor = ContextCompat.getColor(this, R.color.sf_stroke_card);
        defaultSurfaceColor = ContextCompat.getColor(this, R.color.sf_bg_surface);
        fsrsCardSurfaceColor = ContextCompat.getColor(this, R.color.sf_bg_surface);

        orangeStrokeColor = 0xFFF5A66B;
        orangeTintColor = isNight ? 0xFF3B2618 : 0xFFFFF8F2;
        orangeTextColor = 0xFFF6A86B;
        greenStrokeColor = 0xFF6EE7B7;
        greenTintColor = isNight ? 0xFF133A33 : 0xFFF3FDF8;
        greenTextColor = 0xFF4ADEA8;

        fsrsRepeatStrokeColor = 0xFFC2410C;
        fsrsRepeatTintColor = isNight ? 0xFF3B2618 : 0xFFFDF0E6;
        purpleStrokeColor = 0xFF9333EA;
        purpleTintColor = isNight ? 0xFF2E1F47 : 0xFFFBF2FE;
        blueStrokeColor = 0xFF0284C7;
        blueTintColor = isNight ? 0xFF1E2E4A : 0xFFECF9FE;
        fsrsEasyStrokeColor = 0xFF18AE79;
        fsrsEasyTintColor = isNight ? 0xFF133A33 : 0xFFEAFDF4;

        browsingStrokeColor = ContextCompat.getColor(this, R.color.quizlet_blue);
    }

    private void initCameraDistance() {
        float camDist = 12000f * getResources().getDisplayMetrics().density;
        binding.flFlipCard.setCameraDistance(camDist);
        binding.cardFaceFront.setCameraDistance(camDist);
        binding.cardFaceBack.setCameraDistance(camDist);
    }

    private void parseIntentData() {
        setId = getIntent().getLongExtra(EXTRA_SET_ID, -1L);
        shareToken = getIntent().getStringExtra(EXTRA_SHARE_TOKEN);
        currentIndex = Math.max(0, getIntent().getIntExtra(EXTRA_START_INDEX, 0));
        frontShowsDefinition = getIntent().getBooleanExtra(EXTRA_START_SHOWING_DEF, false);

        String requestedMode = getIntent().getStringExtra(EXTRA_INITIAL_MODE);
        if (MODE_BROWSING.equals(requestedMode)
                || MODE_BASIC_SORTING.equals(requestedMode)
                || MODE_SPACED_REPETITION.equals(requestedMode)) {
            currentMode = requestedMode;
        }

        long[] starredArray = getIntent().getLongArrayExtra(EXTRA_STARRED_IDS);
        if (starredArray != null) {
            for (long id : starredArray) {
                starredCardIds.add(id);
            }
        }

        String detailJson = getIntent().getStringExtra(EXTRA_SET_DETAIL_JSON);
        if (!TextUtils.isEmpty(detailJson)) {
            try {
                Type type = new TypeToken<FlashcardSetDetailDto>() {}.getType();
                initialSetDetail = gson.fromJson(detailJson, type);
                if (initialSetDetail != null) {
                    if (initialSetDetail.getId() != null) {
                        setId = initialSetDetail.getId();
                    }
                    if (!TextUtils.isEmpty(initialSetDetail.getTitle())) {
                        setTitle = initialSetDetail.getTitle();
                    }
                    if (!TextUtils.isEmpty(initialSetDetail.getTermLang())) {
                        termLang = initialSetDetail.getTermLang();
                    }
                    if (!TextUtils.isEmpty(initialSetDetail.getDefLang())) {
                        defLang = initialSetDetail.getDefLang();
                    }
                    if (initialSetDetail.getCards() != null) {
                        for (FlashcardItemDto item : initialSetDetail.getCards()) {
                            boolean starred = item.getId() != null && starredCardIds.contains(item.getId());
                            StudyCardModel model = StudyCardModel.fromFlashcardItem(item, setId, starred);
                            model.ensureDefaultIntervalPreviews(localFsrsCalculator);
                            baseCards.add(model);
                        }
                    }
                    studyRepository.cacheSetForOffline(initialSetDetail, null);
                }
            } catch (Exception ignored) {
                // Fall back to repository loading below
            }
        }
    }

    private void setupListeners() {
        binding.btnStudyClose.setOnClickListener(v -> finish());
        binding.btnStudyOptions.setOnClickListener(v -> {
            stopAutoPlay();
            showOptionsBottomSheet();
        });

        binding.btnFrontSpeak.setOnClickListener(v -> speakFace(false));
        binding.btnBackSpeak.setOnClickListener(v -> speakFace(true));
        binding.btnFrontStar.setOnClickListener(v -> toggleCurrentCardStar());
        binding.btnBackStar.setOnClickListener(v -> toggleCurrentCardStar());

        binding.btnStudyUndo.setOnClickListener(v -> handleUndoAction());
        binding.btnStudyAutoplay.setOnClickListener(v -> toggleAutoPlay());

        binding.btnBreakNotNow.setOnClickListener(v -> {
            isMilestoneShowing = false;
            binding.llStudyMilestoneBreak.setVisibility(View.GONE);
            renderCurrentState();
        });
        binding.btnBreakTryLearn.setOnClickListener(v ->
                Toast.makeText(this, "Chế độ Học thích ứng sẽ mở ở Phase 6 (T6.8).", Toast.LENGTH_SHORT).show());

        binding.btnSummaryBackLast.setOnClickListener(v -> handleUndoAction());
        binding.btnSummaryPracticeLearn.setOnClickListener(v ->
                Toast.makeText(this, "Chế độ Học thích ứng sẽ mở ở Phase 6 (T6.8).", Toast.LENGTH_SHORT).show());
        binding.cardFsrsPracticeLearn.setOnClickListener(v ->
                Toast.makeText(this, "Chế độ Học thích ứng sẽ mở ở Phase 6 (T6.8).", Toast.LENGTH_SHORT).show());
        binding.btnSummaryKeepReviewing.setOnClickListener(v -> continueWithLearningCards());
        binding.btnSummaryRestart.setOnClickListener(v -> resetSessionWithMode(currentMode, true));

        setupFsrsButtonTouchAndClick(binding.btnFsrsAgain, 1);
        setupFsrsButtonTouchAndClick(binding.btnFsrsHard, 2);
        setupFsrsButtonTouchAndClick(binding.btnFsrsGood, 3);
        setupFsrsButtonTouchAndClick(binding.btnFsrsEasy, 4);
    }

    @SuppressLint("ClickableViewAccessibility")
    private void setupFsrsButtonTouchAndClick(TextView btn, int ratingCode) {
        btn.setOnTouchListener((v, event) -> {
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    highlightFsrsButton(ratingCode);
                    return true;
                case MotionEvent.ACTION_MOVE:
                    boolean inside = event.getX() >= 0 && event.getX() <= v.getWidth()
                            && event.getY() >= 0 && event.getY() <= v.getHeight();
                    highlightFsrsButton(inside ? ratingCode : 0);
                    return true;
                case MotionEvent.ACTION_UP:
                    boolean releasedInside = event.getX() >= 0 && event.getX() <= v.getWidth()
                            && event.getY() >= 0 && event.getY() <= v.getHeight();
                    highlightFsrsButton(0);
                    if (releasedInside) {
                        submitFsrsRating(ratingCode);
                    }
                    return true;
                case MotionEvent.ACTION_CANCEL:
                    highlightFsrsButton(0);
                    return true;
                default:
                    return false;
            }
        });
    }

    @SuppressLint("ClickableViewAccessibility")
    private void setupCardGesture() {
        final int touchSlop = ViewConfiguration.get(this).getScaledTouchSlop();
        binding.flActiveCard.setOnTouchListener(new View.OnTouchListener() {
            float downX;
            float downY;
            boolean dragging = false;
            VelocityTracker velocityTracker;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                if (isAnimatingSwipe || isAnimatingFlip || isSessionFinished || isMilestoneShowing
                        || queue.isEmpty() || currentIndex >= queue.size()) {
                    return false;
                }
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        stopAutoPlay();
                        binding.flActiveCard.animate().cancel();
                        downX = event.getRawX();
                        downY = event.getRawY();
                        dragging = false;
                        lastDragFsrsRating = 0;
                        if (velocityTracker != null) {
                            velocityTracker.recycle();
                        }
                        velocityTracker = VelocityTracker.obtain();
                        velocityTracker.addMovement(event);
                        return true;

                    case MotionEvent.ACTION_MOVE:
                        if (velocityTracker != null) {
                            velocityTracker.addMovement(event);
                        }
                        if (MODE_SPACED_REPETITION.equals(currentMode) && !hasRevealedFsrsButtons) {
                            // Full-screen FSRS card cannot be swiped to rate before flipping first
                            return true;
                        }
                        float dx = event.getRawX() - downX;
                        float dy = event.getRawY() - downY;
                        if (!dragging && Math.hypot(dx, dy) > touchSlop) {
                            dragging = true;
                        }
                        if (dragging) {
                            applyDragFeedback(dx, dy);
                        }
                        return true;

                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        float totalDx = event.getRawX() - downX;
                        float totalDy = event.getRawY() - downY;
                        float velocityX = 0f;
                        if (velocityTracker != null) {
                            velocityTracker.addMovement(event);
                            velocityTracker.computeCurrentVelocity(1000);
                            velocityX = velocityTracker.getXVelocity();
                            velocityTracker.recycle();
                            velocityTracker = null;
                        }
                        if (MODE_SPACED_REPETITION.equals(currentMode) && !hasRevealedFsrsButtons) {
                            if (Math.hypot(totalDx, totalDy) <= touchSlop * 3f) {
                                boolean showingBack = (Math.abs(flipCount) % 2) == 1;
                                flipCard(showingBack ? FlipDirection.RIGHT_TO_LEFT : FlipDirection.LEFT_TO_RIGHT);
                            }
                            return true;
                        }
                        float cardWidth = Math.max(1f, binding.flActiveCard.getWidth());
                        float threshold = MODE_SPACED_REPETITION.equals(currentMode)
                                ? Math.max(90f, cardWidth * 0.13f)
                                : Math.max(150f, cardWidth * 0.27f);
                        boolean fastFlick = Math.abs(velocityX) > 900f && Math.abs(totalDx) > 48f;

                        if (dragging && (Math.abs(totalDx) > threshold || fastFlick)) {
                            boolean swipeRight = totalDx > 0;
                            if (MODE_BROWSING.equals(currentMode)) {
                                if (swipeRight) {
                                    if (currentIndex > 0) {
                                        animateBrowsingSlide(false, totalDy);
                                    } else {
                                        resetActiveCardPosition();
                                    }
                                } else {
                                    animateBrowsingSlide(true, totalDy);
                                }
                            } else if (MODE_SPACED_REPETITION.equals(currentMode)) {
                                int rating = resolveFsrsSwipeRating(totalDx);
                                animateSwipeAndAdvance(swipeRight, rating, totalDy);
                            } else {
                                animateSwipeAndAdvance(swipeRight, 0, totalDy);
                            }
                        } else if (dragging) {
                            resetActiveCardPosition();
                        } else {
                            // Smooth 3D flip around vertical Y-axis: front->back (left-to-right), back->front (right-to-left)
                            boolean showingBack = (Math.abs(flipCount) % 2) == 1;
                            flipCard(showingBack ? FlipDirection.RIGHT_TO_LEFT : FlipDirection.LEFT_TO_RIGHT);
                        }
                        return true;
                    default:
                        return false;
                }
            }
        });
    }

    private int resolveFsrsSwipeRating(float dx) {
        float width = Math.max(1f, binding.flActiveCard.getWidth());
        float farThreshold = Math.max(170f, width * 0.27f);
        if (dx < 0f) {
            return Math.abs(dx) >= farThreshold ? 1 : 2; // 1=Repeat (far left), 2=Hard (moderate left)
        }
        return dx >= farThreshold ? 4 : 3; // 4=Easy (far right), 3=Okay (moderate right)
    }

    private void applyDragFeedback(float dx, float dy) {
        float width = Math.max(1f, binding.flActiveCard.getWidth());
        float height = Math.max(1f, binding.flActiveCard.getHeight());
        float threshold = Math.max(150f, width * 0.27f);
        float ratio = Math.min(1f, Math.abs(dx) / threshold);
        int baseCardBg = getActiveBaseSurfaceColor();

        binding.flActiveCard.setTranslationX(dx);
        binding.flActiveCard.setTranslationY(dy);
        if (MODE_SPACED_REPETITION.equals(currentMode)) {
            // Pivot near bottom edge so the top ("đầu thẻ") leans outward to either side consistently on every card
            binding.flActiveCard.setPivotX(width * 0.5f);
            binding.flActiveCard.setPivotY(height * 0.90f);
            binding.flActiveCard.setRotation(Math.max(-7.5f, Math.min(7.5f, dx * 0.022f)));
        } else {
            binding.flActiveCard.setPivotX(width * 0.5f);
            binding.flActiveCard.setPivotY(height * 0.85f);
            binding.flActiveCard.setRotation(Math.max(-4.2f, Math.min(4.2f, dx * 0.0085f)));
        }

        // Scale up the next card behind smoothly only while dragging
        if (!MODE_BROWSING.equals(currentMode) && currentIndex + 1 < queue.size()) {
            if (binding.cardNextPreview.getVisibility() != View.VISIBLE) {
                binding.cardNextPreview.setVisibility(View.VISIBLE);
            }
            float nextScale = 0.95f + 0.05f * ratio;
            binding.cardNextPreview.setScaleX(nextScale);
            binding.cardNextPreview.setScaleY(nextScale);
            binding.cardNextPreview.setAlpha(1f);
        }

        if (MODE_BROWSING.equals(currentMode)) {
            int stroke = (int) argbEvaluator.evaluate(ratio * 0.65f, defaultStrokeColor, browsingStrokeColor);
            applyCardStrokeAndTint(stroke, baseCardBg);
            setSwipeOverlay(0f, "", baseCardBg, null, 0);
            return;
        }

        if (MODE_SPACED_REPETITION.equals(currentMode)) {
            float colorRamp = Math.min(1f, Math.abs(dx) / Math.max(105f, width * 0.15f));
            float deadZone = Math.max(16f, width * 0.025f);
            if (Math.abs(dx) < deadZone) {
                lastDragFsrsRating = 0;
                applyCardStrokeAndTint(defaultStrokeColor, baseCardBg);
                binding.llFrontContent.setAlpha(1f);
                binding.llBackContent.setAlpha(1f);
                setSwipeOverlay(0f, "", baseCardBg, null, 0);
                highlightFsrsButton(0);
                return;
            }

            int fsrsRating = resolveFsrsSwipeRating(dx);
            if (lastDragFsrsRating != 0 && lastDragFsrsRating != fsrsRating) {
                binding.flActiveCard.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
                View activeOverlay = ((Math.abs(flipCount) % 2) == 1)
                        ? binding.llBackSwipeOverlay : binding.llFrontSwipeOverlay;
                activeOverlay.setScaleX(1.08f);
                activeOverlay.setScaleY(1.08f);
                activeOverlay.animate().scaleX(1f).scaleY(1f).setDuration(120L).start();
            }
            lastDragFsrsRating = fsrsRating;

            int targetStroke;
            int targetTint;
            int iconRes;
            String label;
            String intervalText;
            StudyCardModel card = (currentIndex >= 0 && currentIndex < queue.size()) ? queue.get(currentIndex) : null;
            Map<Integer, IntervalPreviewDto> previews = card != null ? card.getIntervalPreviews() : null;

            switch (fsrsRating) {
                case 1:
                    targetStroke = fsrsRepeatStrokeColor;
                    targetTint = fsrsRepeatTintColor;
                    iconRes = R.drawable.ic_fsrs_repeat_icon;
                    label = "Lặp lại";
                    intervalText = "Quay lại sau " + getIntervalLabel(previews, 1, "1 phút");
                    break;
                case 2:
                    targetStroke = purpleStrokeColor;
                    targetTint = purpleTintColor;
                    iconRes = R.drawable.ic_fsrs_repeat_icon;
                    label = "Khó";
                    intervalText = "Quay lại sau " + getIntervalLabel(previews, 2, "5 phút");
                    break;
                case 4:
                    targetStroke = fsrsEasyStrokeColor;
                    targetTint = fsrsEasyTintColor;
                    iconRes = R.drawable.ic_fsrs_check_circle;
                    label = "Dễ";
                    intervalText = "Ôn lại sau " + getIntervalLabel(previews, 4, "14 ngày");
                    break;
                case 3:
                default:
                    targetStroke = blueStrokeColor;
                    targetTint = blueTintColor;
                    iconRes = R.drawable.ic_fsrs_check_circle;
                    label = "Tạm ổn";
                    intervalText = "Ôn lại sau " + getIntervalLabel(previews, 3, "10 phút");
                    break;
            }

            int blendedStroke = (int) argbEvaluator.evaluate(colorRamp, defaultStrokeColor, targetStroke);
            int blendedBg = (int) argbEvaluator.evaluate(colorRamp * 0.92f, baseCardBg, targetTint);
            applyCardStrokeAndTint(blendedStroke, blendedBg);

            float contentAlpha = Math.max(0.06f, 1f - 0.94f * colorRamp);
            binding.llFrontContent.setAlpha(contentAlpha);
            binding.llBackContent.setAlpha(contentAlpha);
            setSwipeOverlay(colorRamp, label, targetStroke, intervalText, iconRes);
            highlightFsrsButton(Math.abs(dx) >= Math.max(90f, width * 0.13f) ? fsrsRating : 0);
            return;
        }

        boolean right = dx > 0;
        int targetStroke = right ? greenStrokeColor : orangeStrokeColor;
        int targetTint = right ? greenTintColor : orangeTintColor;
        int targetText = right ? greenTextColor : orangeTextColor;
        String label = right ? "Đã thuộc" : "Đang học";

        int blendedStroke = (int) argbEvaluator.evaluate(ratio, defaultStrokeColor, targetStroke);
        int blendedBg = (int) argbEvaluator.evaluate(ratio * 0.7f, baseCardBg, targetTint);
        applyCardStrokeAndTint(blendedStroke, blendedBg);

        float contentAlpha = Math.max(0.28f, 1f - 0.65f * ratio);
        binding.llFrontContent.setAlpha(contentAlpha);
        binding.llBackContent.setAlpha(contentAlpha);
        setSwipeOverlay(ratio, label, targetText, null, 0);

        // Soft pastel counters turn vibrant + show "+1" while swiping in Basic sorting
        if (!right && ratio > 0.15f) {
            binding.tvBadgeLearning.setBackgroundResource(R.drawable.bg_study_badge_learning_active);
            binding.tvBadgeLearning.setTextColor(Color.WHITE);
            binding.tvBadgeLearning.setText("+1");
            binding.tvBadgeKnown.setBackgroundResource(R.drawable.bg_study_badge_known_idle);
            binding.tvBadgeKnown.setTextColor(0xFF22A874);
            binding.tvBadgeKnown.setText(String.valueOf(knownList.size()));
        } else if (right && ratio > 0.15f) {
            binding.tvBadgeKnown.setBackgroundResource(R.drawable.bg_study_badge_known_active);
            binding.tvBadgeKnown.setTextColor(Color.WHITE);
            binding.tvBadgeKnown.setText("+1");
            binding.tvBadgeLearning.setBackgroundResource(R.drawable.bg_study_badge_learning_idle);
            binding.tvBadgeLearning.setTextColor(0xFFD97736);
            binding.tvBadgeLearning.setText(String.valueOf(learningList.size()));
        } else {
            resetBasicBadgesToIdle();
        }
    }

    private int getActiveBaseSurfaceColor() {
        return MODE_SPACED_REPETITION.equals(currentMode) ? fsrsCardSurfaceColor : defaultSurfaceColor;
    }

    private void resetBasicBadgesToIdle() {
        binding.tvBadgeLearning.setBackgroundResource(R.drawable.bg_study_badge_learning_idle);
        binding.tvBadgeLearning.setTextColor(0xFFD97736);
        binding.tvBadgeLearning.setText(String.valueOf(learningList.size()));
        binding.tvBadgeKnown.setBackgroundResource(R.drawable.bg_study_badge_known_idle);
        binding.tvBadgeKnown.setTextColor(0xFF22A874);
        binding.tvBadgeKnown.setText(String.valueOf(knownList.size()));
    }

    private void highlightFsrsButton(int ratingCode) {
        int mutedText = ContextCompat.getColor(this, R.color.sf_text_secondary);

        binding.btnFsrsAgain.setBackgroundResource(ratingCode == 1
                ? R.drawable.bg_fsrs_seg_left_active : R.drawable.bg_fsrs_seg_left);
        binding.btnFsrsAgain.setTextColor(ratingCode == 1 ? fsrsRepeatStrokeColor : mutedText);

        binding.btnFsrsHard.setBackgroundResource(ratingCode == 2
                ? R.drawable.bg_fsrs_seg_mid_hard_active : R.drawable.bg_fsrs_seg_mid);
        binding.btnFsrsHard.setTextColor(ratingCode == 2 ? purpleStrokeColor : mutedText);

        binding.btnFsrsGood.setBackgroundResource(ratingCode == 3
                ? R.drawable.bg_fsrs_seg_mid_okay_active : R.drawable.bg_fsrs_seg_mid);
        binding.btnFsrsGood.setTextColor(ratingCode == 3 ? blueStrokeColor : mutedText);

        binding.btnFsrsEasy.setBackgroundResource(ratingCode == 4
                ? R.drawable.bg_fsrs_seg_right_active : R.drawable.bg_fsrs_seg_right);
        binding.btnFsrsEasy.setTextColor(ratingCode == 4 ? fsrsEasyStrokeColor : mutedText);
    }

    private void applyCardStrokeAndTint(int strokeColor, int bgColor) {
        binding.cardFaceFront.setStrokeColor(strokeColor);
        binding.cardFaceBack.setStrokeColor(strokeColor);
        binding.cardFaceFront.setCardBackgroundColor(bgColor);
        binding.cardFaceBack.setCardBackgroundColor(bgColor);
    }

    private void setSwipeOverlay(float alpha, String label, int accentColor, String subText, int iconRes) {
        binding.llFrontSwipeOverlay.setAlpha(alpha);
        binding.llBackSwipeOverlay.setAlpha(alpha);
        if (!TextUtils.isEmpty(label)) {
            binding.tvFrontSwipeOverlay.setText(label);
            binding.tvBackSwipeOverlay.setText(label);
            binding.tvFrontSwipeOverlay.setTextColor(accentColor);
            binding.tvBackSwipeOverlay.setTextColor(accentColor);
        }
        if (iconRes != 0) {
            binding.ivFrontSwipeIcon.setVisibility(View.VISIBLE);
            binding.ivBackSwipeIcon.setVisibility(View.VISIBLE);
            binding.ivFrontSwipeIcon.setImageResource(iconRes);
            binding.ivBackSwipeIcon.setImageResource(iconRes);
            binding.ivFrontSwipeIcon.setColorFilter(accentColor);
            binding.ivBackSwipeIcon.setColorFilter(accentColor);
        } else {
            binding.ivFrontSwipeIcon.setVisibility(View.GONE);
            binding.ivBackSwipeIcon.setVisibility(View.GONE);
        }
        if (!TextUtils.isEmpty(subText)) {
            binding.tvFrontSwipeSub.setVisibility(View.VISIBLE);
            binding.tvBackSwipeSub.setVisibility(View.VISIBLE);
            binding.tvFrontSwipeSub.setText(subText);
            binding.tvBackSwipeSub.setText(subText);
            binding.tvFrontSwipeSub.setTextColor(accentColor);
            binding.tvBackSwipeSub.setTextColor(accentColor);
        } else {
            binding.tvFrontSwipeSub.setVisibility(View.GONE);
            binding.tvBackSwipeSub.setVisibility(View.GONE);
        }
    }

    private void resetActiveCardPosition() {
        lastDragFsrsRating = 0;
        int baseBg = getActiveBaseSurfaceColor();
        binding.llFrontSwipeOverlay.animate().alpha(0f).setDuration(150L).start();
        binding.llBackSwipeOverlay.animate().alpha(0f).setDuration(150L).start();
        binding.llFrontContent.animate().alpha(1f).setDuration(150L).start();
        binding.llBackContent.animate().alpha(1f).setDuration(150L).start();
        resetBasicBadgesToIdle();
        highlightFsrsButton(0);
        applyCardStrokeAndTint(defaultStrokeColor, baseBg);

        binding.cardNextPreview.animate()
                .scaleX(0.95f)
                .scaleY(0.95f)
                .setDuration(200L)
                .withEndAction(() -> binding.cardNextPreview.setVisibility(View.INVISIBLE))
                .start();

        binding.flActiveCard.animate()
                .translationX(0f)
                .translationY(0f)
                .rotation(0f)
                .setDuration(220L)
                .setInterpolator(new FastOutSlowInInterpolator())
                .start();
    }

    /**
     * Silky-smooth 3D card flip around the vertical Y axis:
     * Front -> Back rotates 0 -> +180 (left-to-right);
     * Back -> Front rotates 180 -> 0 (right-to-left).
     */
    private void flipCard(FlipDirection direction) {
        if (isAnimatingFlip || isAnimatingSwipe || queue.isEmpty() || currentIndex >= queue.size()) {
            return;
        }
        isAnimatingFlip = true;
        boolean currentlyBack = (Math.abs(flipCount) % 2) == 1;
        boolean targetBack = !currentlyBack;
        flipCount = targetBack ? 1 : 0;

        final float fromAngle = currentlyBack ? 180f : 0f;
        final float toAngle = targetBack ? 180f : 0f;
        final boolean[] swapped = {false};
        final boolean revealFsrsNow = MODE_SPACED_REPETITION.equals(currentMode) && !hasRevealedFsrsButtons;

        // Keep both faces VISIBLE during the spin so zero layout/invalidation passes occur mid-animation
        if (binding.flFlipCard.getWidth() > 0 && binding.flFlipCard.getHeight() > 0) {
            binding.flFlipCard.setPivotX(binding.flFlipCard.getWidth() * 0.5f);
            binding.flFlipCard.setPivotY(binding.flFlipCard.getHeight() * 0.5f);
        }
        binding.cardFaceFront.setVisibility(View.VISIBLE);
        binding.cardFaceBack.setVisibility(View.VISIBLE);
        if (!revealFsrsNow) {
            binding.flFlipCard.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        }

        if (revealFsrsNow) {
            revealFsrsButtonsSmoothly();
        }

        flipAnimator = ValueAnimator.ofFloat(0f, 1f);
        flipAnimator.setDuration(440L);
        flipAnimator.setInterpolator(new PathInterpolator(0.35f, 0f, 0.2f, 1f));
        flipAnimator.addUpdateListener(anim -> {
            float fraction = (float) anim.getAnimatedValue();
            float angle = fromAngle + (toAngle - fromAngle) * fraction;
            binding.flFlipCard.setRotationY(angle);

            float scale = 1f - 0.028f * (float) Math.sin(fraction * Math.PI);
            binding.flFlipCard.setScaleX(scale);
            binding.flFlipCard.setScaleY(scale);

            if (!swapped[0] && fraction >= 0.5f) {
                swapped[0] = true;
                binding.cardFaceFront.setAlpha(targetBack ? 0f : 1f);
                binding.cardFaceBack.setAlpha(targetBack ? 1f : 0f);
            }
        });
        flipAnimator.addListener(new AnimatorListenerAdapter() {
            @Override
            public void onAnimationEnd(Animator animation) {
                binding.flFlipCard.setRotationY(toAngle);
                binding.flFlipCard.setScaleX(1f);
                binding.flFlipCard.setScaleY(1f);
                binding.flFlipCard.setLayerType(View.LAYER_TYPE_NONE, null);
                applyFaceVisibility(targetBack);
                isAnimatingFlip = false;
                if (autoTts) {
                    speakVisibleFace();
                }
            }

            @Override
            public void onAnimationCancel(Animator animation) {
                binding.flFlipCard.setScaleX(1f);
                binding.flFlipCard.setScaleY(1f);
                binding.flFlipCard.setLayerType(View.LAYER_TYPE_NONE, null);
                isAnimatingFlip = false;
            }
        });
        flipAnimator.start();
    }

    /**
     * Smoothly expands the 4-button gray FSRS bar upward from 0 -> natural height while the card
     * flips, shrinking the bottom of the card and gliding the card text smoothly upward without snap.
     */
    private void revealFsrsButtonsSmoothly() {
        hasRevealedFsrsButtons = true;
        if (fsrsBarAnimator != null) {
            fsrsBarAnimator.cancel();
        }
        final float density = getResources().getDisplayMetrics().density;
        int parentWidth = binding.getRoot().getWidth();
        if (parentWidth <= 0) {
            parentWidth = getResources().getDisplayMetrics().widthPixels;
        }
        binding.llFsrsRatingBar.measure(
                View.MeasureSpec.makeMeasureSpec(parentWidth, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)
        );
        final int targetHeight = binding.llFsrsRatingBar.getMeasuredHeight() > 0
                ? binding.llFsrsRatingBar.getMeasuredHeight()
                : Math.round(104f * density);

        ViewGroup.LayoutParams lp = binding.llFsrsRatingBar.getLayoutParams();
        lp.height = 0;
        binding.llFsrsRatingBar.setLayoutParams(lp);
        binding.llFsrsRatingBar.setAlpha(0f);
        binding.llFsrsRatingBar.setTranslationY(18f * density);
        binding.llFsrsRatingBar.setVisibility(View.VISIBLE);

        fsrsBarAnimator = ValueAnimator.ofFloat(0f, 1f);
        fsrsBarAnimator.setDuration(440L);
        fsrsBarAnimator.setInterpolator(new PathInterpolator(0.35f, 0f, 0.2f, 1f));
        fsrsBarAnimator.addUpdateListener(anim -> {
            float f = (float) anim.getAnimatedValue();
            ViewGroup.LayoutParams cur = binding.llFsrsRatingBar.getLayoutParams();
            cur.height = Math.max(0, Math.round(targetHeight * f));
            binding.llFsrsRatingBar.setLayoutParams(cur);
            binding.llFsrsRatingBar.setAlpha(Math.min(1f, Math.max(0f, (f - 0.12f) / 0.88f)));
            binding.llFsrsRatingBar.setTranslationY((1f - f) * 18f * density);
        });
        fsrsBarAnimator.addListener(new AnimatorListenerAdapter() {
            @Override
            public void onAnimationEnd(Animator animation) {
                ViewGroup.LayoutParams endLp = binding.llFsrsRatingBar.getLayoutParams();
                endLp.height = ViewGroup.LayoutParams.WRAP_CONTENT;
                binding.llFsrsRatingBar.setLayoutParams(endLp);
                binding.llFsrsRatingBar.setAlpha(1f);
                binding.llFsrsRatingBar.setTranslationY(0f);
            }
        });
        fsrsBarAnimator.start();
    }

    private void applyFaceVisibility(boolean showBack) {
        // Keep both faces pre-laid out (VISIBLE) so subsequent 3D flips never drop frame 0
        binding.cardFaceFront.setVisibility(View.VISIBLE);
        binding.cardFaceBack.setVisibility(View.VISIBLE);
        binding.cardFaceFront.setAlpha(showBack ? 0f : 1f);
        binding.cardFaceBack.setAlpha(showBack ? 1f : 0f);
        binding.btnFrontSpeak.setClickable(!showBack);
        binding.btnBackSpeak.setClickable(showBack);
        binding.btnFrontStar.setClickable(!showBack);
        binding.btnBackStar.setClickable(showBack);
    }

    private void animateBrowsingSlide(boolean forward, float currentDy) {
        if (isAnimatingSwipe || currentIndex < 0 || currentIndex >= queue.size()) return;
        isAnimatingSwipe = true;

        float width = binding.flActiveCard.getWidth() > 0 ? binding.flActiveCard.getWidth() : 900f;
        float targetX = forward ? -width * 1.18f : width * 1.18f;

        binding.flActiveCard.animate()
                .translationX(targetX)
                .translationY(currentDy * 1.25f)
                .alpha(0f)
                .setDuration(200L)
                .setInterpolator(new FastOutSlowInInterpolator())
                .setListener(new AnimatorListenerAdapter() {
                    @Override
                    public void onAnimationEnd(Animator animation) {
                        binding.flActiveCard.animate().setListener(null);
                        if (forward) {
                            StudyCardModel card = queue.get(currentIndex);
                            undoStack.add(new HistoryEntry(currentIndex, card, 0, -1));
                            knownList.add(card);
                            currentIndex++;
                        } else if (currentIndex > 0) {
                            if (!undoStack.isEmpty()) {
                                undoStack.remove(undoStack.size() - 1);
                            }
                            if (!knownList.isEmpty()) {
                                knownList.remove(knownList.size() - 1);
                            }
                            currentIndex--;
                        }
                        flipCount = 0;
                        isAnimatingSwipe = false;
                        checkMilestoneOrRender();
                    }
                })
                .start();
    }

    private void submitFsrsRating(int ratingCode) {
        boolean swipeRight = ratingCode >= 3;
        animateSwipeAndAdvance(swipeRight, ratingCode, 0f);
    }

    private void animateSwipeAndAdvance(boolean swipeRight, int fsrsRatingCode, float currentDy) {
        if (isAnimatingSwipe || currentIndex < 0 || currentIndex >= queue.size()) return;
        isAnimatingSwipe = true;

        StudyCardModel currentCard = queue.get(currentIndex);
        if (MODE_SPACED_REPETITION.equals(currentMode) && fsrsRatingCode >= 1) {
            recordFsrsSwipe(currentCard, fsrsRatingCode);
        }

        float width = binding.flActiveCard.getWidth() > 0 ? binding.flActiveCard.getWidth() : 900f;
        float targetX = (swipeRight ? 1f : -1f) * width * 1.25f;

        if (MODE_SPACED_REPETITION.equals(currentMode)) {
            float previewDx;
            if (fsrsRatingCode == 1) previewDx = -width * 0.34f;
            else if (fsrsRatingCode == 2) previewDx = -width * 0.18f;
            else if (fsrsRatingCode == 4) previewDx = width * 0.34f;
            else previewDx = width * 0.18f;
            applyDragFeedback(previewDx, currentDy);
        } else {
            applyDragFeedback(swipeRight ? width * 0.35f : -width * 0.35f, currentDy);
        }
        if (!MODE_BROWSING.equals(currentMode) && currentIndex + 1 < queue.size()) {
            binding.cardNextPreview.setVisibility(View.VISIBLE);
            binding.cardNextPreview.animate().scaleX(1f).scaleY(1f).alpha(1f).setDuration(210L).start();
        }

        float flyRotation = MODE_SPACED_REPETITION.equals(currentMode)
                ? (swipeRight ? 7.5f : -7.5f)
                : (swipeRight ? 4.2f : -4.2f);
        binding.flActiveCard.animate().cancel();
        binding.flActiveCard.animate()
                .translationX(targetX)
                .translationY(currentDy * 1.3f)
                .rotation(flyRotation)
                .alpha(0f)
                .setDuration(220L)
                .setInterpolator(new FastOutSlowInInterpolator())
                .setListener(new AnimatorListenerAdapter() {
                    @Override
                    public void onAnimationEnd(Animator animation) {
                        binding.flActiveCard.animate().setListener(null);
                        int bucket;
                        int reinsertedIndex = -1;
                        if (MODE_SPACED_REPETITION.equals(currentMode)) {
                            boolean graduated = isFsrsGraduated(currentCard, fsrsRatingCode);
                            if (graduated) {
                                knownList.add(currentCard);
                                bucket = 2;
                            } else {
                                learningList.add(currentCard);
                                bucket = 1;
                                // Reinsert non-graduated card back into current session queue if needed
                                int insertPos = Math.min(queue.size(), currentIndex + 4);
                                queue.add(insertPos, currentCard);
                                reinsertedIndex = insertPos;
                            }
                        } else if (swipeRight) {
                            knownList.add(currentCard);
                            bucket = 2;
                        } else {
                            learningList.add(currentCard);
                            bucket = 1;
                        }

                        undoStack.add(new HistoryEntry(currentIndex, currentCard, bucket, reinsertedIndex));
                        currentIndex++;
                        flipCount = 0;
                        isAnimatingSwipe = false;
                        checkMilestoneOrRender();
                    }
                })
                .start();
    }

    private boolean isFsrsGraduated(StudyCardModel card, int ratingCode) {
        if (card.getIntervalPreviews() != null) {
            IntervalPreviewDto preview = card.getIntervalPreviews().get(ratingCode);
            if (preview != null) {
                return preview.getScheduledDays() > 0;
            }
        }
        return ratingCode >= 4;
    }

    private void recordFsrsSwipe(StudyCardModel card, int ratingCode) {
        if (card.getCardId() <= 0L) return;
        int responseMs = (int) Math.max(0L, Math.min(120_000L, System.currentTimeMillis() - cardShownAtMs));
        studyRepository.recordReview(
                card.getSetId() > 0L ? card.getSetId() : setId,
                card.getCardId(),
                ratingCode,
                responseMs,
                "FLASHCARD_FSRS",
                shareToken,
                new StudyRepository.ResultCallback<>() {
                    @Override
                    public void onSuccess(StudyReviewResponseDto data) {
                        if (data == null) return;
                        card.setFsrsStateName(data.getState());
                        card.setFsrsStateCode(data.getStateCode());
                        card.setDktMasteryProb(data.getDktMasteryProb());
                        if (data.getNextIntervalPreviews() != null) {
                            card.setIntervalPreviews(data.getNextIntervalPreviews());
                        }
                    }

                    @Override
                    public void onError(String message) {
                        // Offline-first repository handles queuing silently
                    }
                }
        );
    }

    private void checkMilestoneOrRender() {
        int total = queue.size();
        int milestoneTarget = Math.max(2, Math.round(total * 0.30f));
        if (!milestoneShown && total >= 5 && currentIndex == milestoneTarget && currentIndex < total) {
            milestoneShown = true;
            isMilestoneShowing = true;
            stopAutoPlay();
            showMilestoneBreakScreen();
            return;
        }
        renderCurrentState();
    }

    private void showMilestoneBreakScreen() {
        binding.btnStudyOptions.setVisibility(View.INVISIBLE);
        binding.flStudyDeckStage.setVisibility(View.GONE);
        binding.svStudySummary.setVisibility(View.GONE);
        binding.svFsrsSummary.setVisibility(View.GONE);
        binding.llFsrsRatingBar.setVisibility(View.GONE);
        binding.llStudyBadgesRow.setVisibility(View.GONE);
        binding.llStudyBottomBar.setVisibility(View.GONE);
        binding.pbFsrsSegmented.setVisibility(View.GONE);
        binding.pbStudyProgress.setVisibility(View.VISIBLE);
        binding.llStudyMilestoneBreak.setVisibility(View.VISIBLE);
    }

    private void renderCurrentState() {
        binding.btnStudyOptions.setVisibility(View.VISIBLE);
        binding.llStudyLoading.setVisibility(View.GONE);
        binding.llStudyMilestoneBreak.setVisibility(View.GONE);

        int total = queue.size();
        if (total == 0) {
            binding.flStudyDeckStage.setVisibility(View.GONE);
            binding.svStudySummary.setVisibility(View.GONE);
            binding.svFsrsSummary.setVisibility(View.GONE);
            binding.llFsrsRatingBar.setVisibility(View.GONE);
            binding.tvStudyCounter.setText("0 / 0");
            return;
        }

        if (currentIndex >= total) {
            isSessionFinished = true;
            stopAutoPlay();
            showSummaryScreen();
            return;
        }

        isSessionFinished = false;
        binding.confettiOverlay.stop();
        binding.svStudySummary.setVisibility(View.GONE);
        binding.svFsrsSummary.setVisibility(View.GONE);
        binding.flStudyDeckStage.setVisibility(View.VISIBLE);

        boolean isBrowsing = MODE_BROWSING.equals(currentMode);
        boolean isBasic = MODE_BASIC_SORTING.equals(currentMode);
        boolean isFsrs = MODE_SPACED_REPETITION.equals(currentMode);

        binding.llStudyBottomBar.setVisibility(isFsrs ? View.GONE : View.VISIBLE);
        binding.llStudyBadgesRow.setVisibility(isBasic ? View.VISIBLE : View.GONE);

        float density = getResources().getDisplayMetrics().density;
        int topPadPx = Math.round((isBasic ? 6f : (isFsrs ? 20f : 16f)) * density);
        int sidePadPx = Math.round(20f * density);
        int bottomPadPx = Math.round((isFsrs ? 26f : 28f) * density);
        binding.flStudyDeckStage.setPadding(sidePadPx, topPadPx, sidePadPx, bottomPadPx);

        binding.btnFrontSpeak.setBackgroundResource(isFsrs ? R.drawable.bg_fsrs_speak_circle : 0);
        binding.btnBackSpeak.setBackgroundResource(isFsrs ? R.drawable.bg_fsrs_speak_circle : 0);

        if (isBasic) {
            resetBasicBadgesToIdle();
        }

        hasRevealedFsrsButtons = false;
        if (fsrsBarAnimator != null) {
            fsrsBarAnimator.cancel();
        }
        binding.llFsrsRatingBar.animate().cancel();
        ViewGroup.LayoutParams barLp = binding.llFsrsRatingBar.getLayoutParams();
        barLp.height = ViewGroup.LayoutParams.WRAP_CONTENT;
        binding.llFsrsRatingBar.setLayoutParams(barLp);
        binding.llFsrsRatingBar.setAlpha(1f);
        binding.llFsrsRatingBar.setTranslationY(0f);
        binding.llFsrsRatingBar.setVisibility(View.GONE);
        highlightFsrsButton(0);

        StudyCardModel card = queue.get(currentIndex);
        cardShownAtMs = System.currentTimeMillis();

        if (isFsrs) {
            binding.pbStudyProgress.setVisibility(View.GONE);
            binding.pbFsrsSegmented.setVisibility(View.VISIBLE);
            if (fsrsInitialTotalCards <= 0) {
                fsrsInitialTotalCards = total;
            }
            long seenKey = card.getCardId() > 0L ? card.getCardId() : (long) (currentIndex + 1) * -1L;
            fsrsSeenCardIds.add(seenKey);
            int denom = Math.max(1, Math.max(fsrsInitialTotalCards, knownList.size()));
            binding.tvStudyCounter.setText(knownList.size() + " / " + denom);
            binding.pbFsrsSegmented.setProgressCounts(fsrsSeenCardIds.size(), knownList.size(), denom);
        } else {
            binding.pbFsrsSegmented.setVisibility(View.GONE);
            binding.pbStudyProgress.setVisibility(View.VISIBLE);
            binding.tvStudyCounter.setText((currentIndex + 1) + " / " + total);
            binding.pbStudyProgress.setProgress(Math.round(((currentIndex + 1) * 100f) / total));
        }

        // Reset active card transform & appearance cleanly (cancel any lingering ViewPropertyAnimators first)
        lastDragFsrsRating = 0;
        binding.flActiveCard.animate().cancel();
        binding.flFlipCard.animate().cancel();
        binding.cardNextPreview.animate().cancel();
        binding.llFrontSwipeOverlay.animate().cancel();
        binding.llBackSwipeOverlay.animate().cancel();
        binding.llFrontContent.animate().cancel();
        binding.llBackContent.animate().cancel();
        binding.llFrontSwipeOverlay.setScaleX(1f);
        binding.llFrontSwipeOverlay.setScaleY(1f);
        binding.llBackSwipeOverlay.setScaleX(1f);
        binding.llBackSwipeOverlay.setScaleY(1f);

        int baseBg = getActiveBaseSurfaceColor();
        if (binding.flActiveCard.getWidth() > 0 && binding.flActiveCard.getHeight() > 0) {
            binding.flActiveCard.setPivotX(binding.flActiveCard.getWidth() * 0.5f);
            binding.flActiveCard.setPivotY(binding.flActiveCard.getHeight() * 0.5f);
            binding.flFlipCard.setPivotX(binding.flFlipCard.getWidth() * 0.5f);
            binding.flFlipCard.setPivotY(binding.flFlipCard.getHeight() * 0.5f);
        }
        binding.flActiveCard.setTranslationX(0f);
        binding.flActiveCard.setTranslationY(0f);
        binding.flActiveCard.setRotation(0f);
        binding.flActiveCard.setAlpha(1f);
        binding.flFlipCard.setScaleX(1f);
        binding.flFlipCard.setScaleY(1f);
        binding.llFrontContent.setAlpha(1f);
        binding.llBackContent.setAlpha(1f);
        setSwipeOverlay(0f, "", baseBg, null, 0);
        applyCardStrokeAndTint(defaultStrokeColor, baseBg);

        String frontText = frontShowsDefinition ? card.getDefinition() : card.getTerm();
        String backText = frontShowsDefinition ? card.getTerm() : card.getDefinition();
        binding.tvFrontText.setText(frontText);
        binding.tvBackText.setText(backText);

        if (!TextUtils.isEmpty(card.getHint()) && !frontShowsDefinition) {
            binding.tvFrontHint.setVisibility(View.VISIBLE);
            binding.tvFrontHint.setText(card.getHint());
        } else {
            binding.tvFrontHint.setVisibility(View.GONE);
        }

        bindCardImage(binding.ivFrontImage, frontShowsDefinition ? card.getImageUrl() : null);
        bindCardImage(binding.ivBackImage, frontShowsDefinition ? null : card.getImageUrl());

        boolean starred = starredCardIds.contains(card.getCardId()) || card.isStarred();
        updateStarIcon(starred);

        if (isFsrs) {
            binding.tvFrontFsrsBadge.setVisibility(View.VISIBLE);
            int fsrsCode = card.getFsrsStateCode();
            if (fsrsCode == 2) {
                binding.tvFrontFsrsBadge.setText("Ôn tập");
            } else if (fsrsCode == 1 || fsrsCode == 3) {
                binding.tvFrontFsrsBadge.setText("Đang học");
            } else {
                binding.tvFrontFsrsBadge.setText("Mới");
            }
        } else {
            binding.tvFrontFsrsBadge.setVisibility(View.GONE);
        }

        binding.flFlipCard.setRotationY(flipCount * 180f);
        binding.cardFaceBack.setRotationY(180f);
        applyFaceVisibility((Math.abs(flipCount) % 2) == 1);

        // Prepare underlay next card text (kept invisible at rest so 3D flip never overlaps)
        if (!MODE_BROWSING.equals(currentMode) && currentIndex + 1 < total) {
            StudyCardModel nextCard = queue.get(currentIndex + 1);
            binding.cardNextPreview.setVisibility(View.INVISIBLE);
            binding.cardNextPreview.setScaleX(0.95f);
            binding.cardNextPreview.setScaleY(0.95f);
            binding.cardNextPreview.setAlpha(1f);
            binding.tvNextPreviewText.setText(frontShowsDefinition ? nextCard.getDefinition() : nextCard.getTerm());
        } else {
            binding.cardNextPreview.setVisibility(View.INVISIBLE);
        }

        if (MODE_SPACED_REPETITION.equals(currentMode)) {
            bindFsrsIntervalPreviews(card);
        }

        updateUndoAndHintState();

        if (autoTts && !autoPlayRunning) {
            speakVisibleFace();
        }
        if (shouldShowSpacedPlan && isFsrs && !isSessionFinished && !isMilestoneShowing) {
            shouldShowSpacedPlan = false;
            mainHandler.post(this::showSpacedPlanBottomSheet);
        }
    }

    private void bindCardImage(ImageView imageView, String rawUrl) {
        String resolved = ProfileUtils.resolveImageUrl(rawUrl);
        if (TextUtils.isEmpty(resolved)) {
            imageView.setVisibility(View.GONE);
            return;
        }
        imageView.setVisibility(View.VISIBLE);
        Glide.with(this)
                .load(resolved)
                .centerCrop()
                .into(imageView);
    }

    private void bindFsrsIntervalPreviews(StudyCardModel card) {
        card.ensureDefaultIntervalPreviews(localFsrsCalculator);
        Map<Integer, IntervalPreviewDto> map = card.getIntervalPreviews();
        binding.tvFsrsIntervalAgain.setText(getIntervalLabel(map, 1, "1 phút"));
        binding.tvFsrsIntervalHard.setText(getIntervalLabel(map, 2, "5 phút"));
        binding.tvFsrsIntervalGood.setText(getIntervalLabel(map, 3, "10 phút"));
        binding.tvFsrsIntervalEasy.setText(getIntervalLabel(map, 4, "14 ngày"));
    }

    private String getIntervalLabel(Map<Integer, IntervalPreviewDto> map, int ratingCode, String fallback) {
        if (map == null) return fallback;
        IntervalPreviewDto dto = map.get(ratingCode);
        if (dto == null || TextUtils.isEmpty(dto.getLabel())) return fallback;
        return dto.getLabel();
    }

    private void updateUndoAndHintState() {
        boolean canUndo = !undoStack.isEmpty();
        binding.btnStudyUndo.setEnabled(canUndo);
        binding.btnStudyUndo.setAlpha(canUndo ? 1f : 0.35f);

        if (MODE_SPACED_REPETITION.equals(currentMode)) {
            binding.tvStudyStatusHint.setVisibility(View.VISIBLE);
            binding.tvStudyStatusHint.setText("FSRS-4.5 • Vuốt hoặc chọn 4 mức");
        } else {
            binding.tvStudyStatusHint.setVisibility(View.INVISIBLE);
        }
    }

    private void showSummaryScreen() {
        binding.flStudyDeckStage.setVisibility(View.GONE);
        binding.llStudyBadgesRow.setVisibility(View.GONE);
        binding.llFsrsRatingBar.setVisibility(View.GONE);
        binding.llStudyBottomBar.setVisibility(View.GONE);
        binding.pbFsrsSegmented.setVisibility(View.GONE);
        binding.confettiOverlay.play();

        if (MODE_SPACED_REPETITION.equals(currentMode)) {
            binding.btnStudyOptions.setVisibility(View.VISIBLE);
            binding.pbStudyProgress.setVisibility(View.GONE);
            binding.svStudySummary.setVisibility(View.GONE);
            binding.svFsrsSummary.setVisibility(View.VISIBLE);

            int denom = Math.max(1, Math.max(fsrsInitialTotalCards, knownList.size()));
            int completed = knownList.size();
            int left = Math.max(0, denom - completed);
            binding.tvStudyCounter.setText(completed + " / " + denom);

            String titleText = !TextUtils.isEmpty(setTitle) ? setTitle : "học phần này";
            binding.tvFsrsSummaryHeadline.setText(
                    "Xong rồi! Bạn đã hoàn thành các thẻ hôm nay cho " + titleText
            );
            binding.tvFsrsSummaryLeftCount.setText(String.valueOf(left));
            binding.tvFsrsSummaryCompletedCount.setText(String.valueOf(completed));
            return;
        }

        binding.btnStudyOptions.setVisibility(View.INVISIBLE);
        binding.svFsrsSummary.setVisibility(View.GONE);
        binding.pbStudyProgress.setVisibility(View.VISIBLE);
        binding.svStudySummary.setVisibility(View.VISIBLE);

        int total = queue.size();
        binding.tvStudyCounter.setText(total + " / " + total);
        binding.pbStudyProgress.setProgress(100);

        if (MODE_BROWSING.equals(currentMode)) {
            binding.tvSummaryHeadline.setText("Bạn đã xem hết tất cả thẻ! Hãy thử chế độ Học để luyện tập thêm.");
            binding.ivSummaryArt.setImageResource(R.drawable.ic_summary_browsing_art);

            binding.ringSummaryProgress.setProgressCounts(total, 0, total);
            binding.tvSummaryPercent.setVisibility(View.GONE);
            binding.ivBrowsingDoneCheck.setVisibility(View.VISIBLE);

            binding.tvPillKnownLabel.setText("Đã hoàn thành");
            binding.tvPillKnownCount.setText(String.valueOf(total));
            binding.rowPillLearning.setVisibility(View.GONE);
            binding.tvPillLeftCount.setText("0");
            binding.btnSummaryKeepReviewing.setVisibility(View.GONE);
            binding.btnSummaryRestart.setTextColor(ContextCompat.getColor(this, R.color.sf_text_secondary));
            binding.cardFsrsDktSummary.setVisibility(View.GONE);
        } else {
            int known = knownList.size();
            int learning = learningList.size();
            int denom = Math.max(1, known + learning);
            int pct = Math.round((known * 100f) / denom);

            if (pct >= 80) {
                binding.tvSummaryHeadline.setText("Tuyệt vời! Bạn đã nắm vững phần lớn các thuật ngữ.");
            } else {
                binding.tvSummaryHeadline.setText("Làm tốt lắm! Tiếp tục tập trung vào các thẻ bạn chưa thuộc.");
            }
            binding.ivSummaryArt.setImageResource(R.drawable.ic_summary_basic_art);

            binding.ringSummaryProgress.setProgressCounts(known, learning, denom);
            binding.ivBrowsingDoneCheck.setVisibility(View.GONE);
            binding.tvSummaryPercent.setVisibility(View.VISIBLE);
            binding.tvSummaryPercent.setText(pct + "%");

            binding.tvPillKnownLabel.setText(MODE_SPACED_REPETITION.equals(currentMode) ? "Đã thuộc (Ôn tập)" : "Đã thuộc");
            binding.tvPillKnownCount.setText(String.valueOf(known));
            binding.rowPillLearning.setVisibility(View.VISIBLE);
            binding.tvPillLearningLabel.setText("Đang học");
            binding.tvPillLearningCount.setText(String.valueOf(learning));
            binding.tvPillLeftCount.setText("0");

            binding.btnSummaryKeepReviewing.setVisibility(learning > 0 ? View.VISIBLE : View.GONE);
            binding.btnSummaryRestart.setTextColor(ContextCompat.getColor(this, R.color.quizlet_blue));

            if (MODE_SPACED_REPETITION.equals(currentMode) && setId > 0L) {
                binding.cardFsrsDktSummary.setVisibility(View.VISIBLE);
                binding.tvFsrsDktStats.setText("Đang tổng hợp dữ liệu FSRS & DKT...");
                loadFsrsMasterySummary();
            } else {
                binding.cardFsrsDktSummary.setVisibility(View.GONE);
            }
        }
    }

    private void loadFsrsMasterySummary() {
        studyRepository.getSetMasterySummary(setId, shareToken, new StudyRepository.ResultCallback<>() {
            @Override
            public void onSuccess(SetMasterySummaryDto data) {
                if (data == null || isFinishing()) return;
                int masteryPct = (int) Math.round(data.getOverallMastery() * 100.0);
                String modeLabel = data.isDktFallbackActive() ? "FSRS Local/Fallback" : ("DKT " + data.getDktModelVersion());
                String stats = String.format(
                        Locale.getDefault(),
                        "Mức thành thạo DKT: %d%%\nĐã vững: %d • Đang học: %d • Thẻ yếu: %d (%s)",
                        masteryPct,
                        data.getMasteredCount(),
                        data.getLearningCount(),
                        data.getWeakCount(),
                        modeLabel
                );
                binding.tvFsrsDktStats.setText(stats);
            }

            @Override
            public void onError(String message) {
                if (!isFinishing()) {
                    binding.tvFsrsDktStats.setText("Tiến độ đã được lưu cục bộ (FSRS-4.5) và sẽ tự động đồng bộ khi có mạng.");
                }
            }
        });
    }

    private void handleUndoAction() {
        if (undoStack.isEmpty()) return;
        stopAutoPlay();
        HistoryEntry last = undoStack.remove(undoStack.size() - 1);
        if (last.reinsertedIndex >= 0
                && last.reinsertedIndex < queue.size()
                && queue.get(last.reinsertedIndex) == last.card) {
            queue.remove(last.reinsertedIndex);
        }
        if (last.bucket == 1 && !learningList.isEmpty()) {
            learningList.remove(learningList.size() - 1);
        } else if ((last.bucket == 2 || last.bucket == 0) && !knownList.isEmpty()) {
            knownList.remove(knownList.size() - 1);
        }
        currentIndex = Math.max(0, last.previousIndex);
        flipCount = 0;
        isSessionFinished = false;
        isMilestoneShowing = false;
        renderCurrentState();
    }

    private void continueWithLearningCards() {
        if (learningList.isEmpty()) return;
        List<StudyCardModel> retry = new ArrayList<>(learningList);
        queue.clear();
        queue.addAll(retry);
        learningList.clear();
        undoStack.clear();
        currentIndex = 0;
        flipCount = 0;
        isSessionFinished = false;
        isMilestoneShowing = false;
        milestoneShown = false;
        renderCurrentState();
    }

    private void resetSessionWithMode(String targetMode, boolean fetchFsrsFromRepo) {
        stopAutoPlay();
        currentMode = targetMode;
        learningList.clear();
        knownList.clear();
        undoStack.clear();
        fsrsSeenCardIds.clear();
        currentIndex = 0;
        flipCount = 0;
        isSessionFinished = false;
        isMilestoneShowing = false;
        milestoneShown = false;

        if (MODE_SPACED_REPETITION.equals(targetMode) && (fetchFsrsFromRepo || baseCards.isEmpty())) {
            loadSessionFromRepository();
            return;
        }

        queue.clear();
        queue.addAll(baseCards);
        fsrsInitialTotalCards = queue.size();
        if (shuffleEnabled && queue.size() > 1) {
            Collections.shuffle(queue);
        }
        renderCurrentState();
    }

    private void loadSessionFromRepository() {
        binding.llStudyLoading.setVisibility(View.VISIBLE);
        binding.flStudyDeckStage.setVisibility(View.GONE);
        binding.svStudySummary.setVisibility(View.GONE);
        binding.svFsrsSummary.setVisibility(View.GONE);

        studyRepository.loadSmartSession(
                setId > 0L ? setId : null,
                100,
                false,
                shareToken,
                new StudyRepository.ResultCallback<>() {
                    @Override
                    public void onSuccess(SmartSessionResponseDto data) {
                        if (isFinishing()) return;
                        binding.llStudyLoading.setVisibility(View.GONE);
                        if (data == null || data.getCards() == null || data.getCards().isEmpty()) {
                            if (!baseCards.isEmpty()) {
                                fsrsSeenCardIds.clear();
                                queue.clear();
                                queue.addAll(baseCards);
                                fsrsInitialTotalCards = queue.size();
                                renderCurrentState();
                            } else {
                                Toast.makeText(FlashcardStudyActivity.this, "Không có thẻ để ôn tập", Toast.LENGTH_SHORT).show();
                                finish();
                            }
                            return;
                        }
                        if (!TextUtils.isEmpty(data.getSetTitle())) setTitle = data.getSetTitle();
                        if (!TextUtils.isEmpty(data.getTermLang())) termLang = data.getTermLang();
                        if (!TextUtils.isEmpty(data.getDefLang())) defLang = data.getDefLang();

                        List<StudyCardModel> loaded = new ArrayList<>();
                        for (StudyCardItemDto item : data.getCards()) {
                            StudyCardModel m = StudyCardModel.fromStudyCardItem(item);
                            m.ensureDefaultIntervalPreviews(localFsrsCalculator);
                            if (m.isStarred()) {
                                starredCardIds.add(m.getCardId());
                            }
                            loaded.add(m);
                        }
                        if (baseCards.isEmpty()) {
                            baseCards.addAll(loaded);
                        }
                        fsrsSeenCardIds.clear();
                        queue.clear();
                        queue.addAll(loaded);
                        fsrsInitialTotalCards = queue.size();
                        if (shuffleEnabled && queue.size() > 1) {
                            Collections.shuffle(queue);
                        }
                        renderCurrentState();
                    }

                    @Override
                    public void onError(String message) {
                        if (isFinishing()) return;
                        binding.llStudyLoading.setVisibility(View.GONE);
                        if (!baseCards.isEmpty()) {
                            fsrsSeenCardIds.clear();
                            queue.clear();
                            queue.addAll(baseCards);
                            fsrsInitialTotalCards = queue.size();
                            renderCurrentState();
                        } else {
                            Toast.makeText(FlashcardStudyActivity.this, message, Toast.LENGTH_SHORT).show();
                            finish();
                        }
                    }
                }
        );
    }

    private Dialog createFloatingBottomDialog(View contentView) {
        Dialog dialog = new Dialog(this);
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
        dialog.setContentView(contentView);
        Window window = dialog.getWindow();
        if (window != null) {
            window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
            window.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            window.setGravity(Gravity.BOTTOM);
            window.setDimAmount(0.42f);
            window.getAttributes().windowAnimations = android.R.style.Animation_InputMethod;
        }
        return dialog;
    }

    private void showChooseModeBottomSheet(boolean openedFromOptions) {
        View view = LayoutInflater.from(this).inflate(R.layout.bottom_sheet_choose_study_mode, null);
        Dialog dialog = createFloatingBottomDialog(view);

        View btnBack = view.findViewById(R.id.btn_mode_sheet_back);
        TextView tvTitle = view.findViewById(R.id.tv_mode_sheet_title);
        LinearLayout cardBrowsing = view.findViewById(R.id.card_mode_browsing);
        LinearLayout cardBasic = view.findViewById(R.id.card_mode_basic);
        LinearLayout cardFsrs = view.findViewById(R.id.card_mode_fsrs);
        com.google.android.material.button.MaterialButton btnSaveOrStart = view.findViewById(R.id.btn_mode_sheet_start);

        btnBack.setVisibility(openedFromOptions ? View.VISIBLE : View.INVISIBLE);
        tvTitle.setText(openedFromOptions
                ? "Đổi phương pháp\nhọc của bạn"
                : "Chọn phương pháp\nhọc của bạn");
        btnSaveOrStart.setText(openedFromOptions ? "Lưu" : "Bắt đầu");

        btnBack.setOnClickListener(v -> {
            dialog.dismiss();
            if (openedFromOptions) {
                showOptionsBottomSheet();
            }
        });

        final String[] selectedMode = {currentMode};

        Runnable refreshSelection = () -> {
            cardBrowsing.setBackgroundResource(MODE_BROWSING.equals(selectedMode[0])
                    ? R.drawable.bg_study_mode_card_selected : R.drawable.bg_study_mode_card_normal);
            cardBasic.setBackgroundResource(MODE_BASIC_SORTING.equals(selectedMode[0])
                    ? R.drawable.bg_study_mode_card_selected : R.drawable.bg_study_mode_card_normal);
            cardFsrs.setBackgroundResource(MODE_SPACED_REPETITION.equals(selectedMode[0])
                    ? R.drawable.bg_study_mode_card_selected : R.drawable.bg_study_mode_card_normal);
        };
        refreshSelection.run();

        cardBrowsing.setOnClickListener(v -> {
            selectedMode[0] = MODE_BROWSING;
            refreshSelection.run();
        });
        cardBasic.setOnClickListener(v -> {
            selectedMode[0] = MODE_BASIC_SORTING;
            refreshSelection.run();
        });
        cardFsrs.setOnClickListener(v -> {
            selectedMode[0] = MODE_SPACED_REPETITION;
            refreshSelection.run();
        });

        btnSaveOrStart.setOnClickListener(v -> {
            dialog.dismiss();
            if (!selectedMode[0].equals(currentMode) || MODE_SPACED_REPETITION.equals(selectedMode[0])) {
                shouldShowSpacedPlan = MODE_SPACED_REPETITION.equals(selectedMode[0]);
                resetSessionWithMode(selectedMode[0], MODE_SPACED_REPETITION.equals(selectedMode[0]));
            }
        });

        dialog.show();
    }

    private void showSpacedPlanBottomSheet() {
        if (isFinishing() || isDestroyed() || !MODE_SPACED_REPETITION.equals(currentMode) || queue.isEmpty()) {
            return;
        }
        int reviewCount = 0;
        int newCount = 0;
        for (StudyCardModel m : queue) {
            if (m.getFsrsStateCode() > 0) {
                reviewCount++;
            } else {
                newCount++;
            }
        }

        View view = LayoutInflater.from(this).inflate(R.layout.bottom_sheet_spaced_plan, null);
        Dialog dialog = createFloatingBottomDialog(view);

        TextView tvReview = view.findViewById(R.id.tv_plan_review_count);
        TextView tvNew = view.findViewById(R.id.tv_plan_new_count);
        tvReview.setText(String.valueOf(reviewCount));
        tvNew.setText(String.valueOf(newCount));

        view.findViewById(R.id.btn_plan_start).setOnClickListener(v -> dialog.dismiss());
        dialog.show();
    }

    private void showOptionsBottomSheet() {
        View view = LayoutInflater.from(this).inflate(R.layout.bottom_sheet_study_options, null);
        Dialog dialog = createFloatingBottomDialog(view);

        view.findViewById(R.id.btn_opt_close).setOnClickListener(v -> dialog.dismiss());

        TextView tvMethodValue = view.findViewById(R.id.tv_opt_study_method_value);
        tvMethodValue.setText(getModeDisplayLabel(currentMode));

        view.findViewById(R.id.row_opt_study_method).setOnClickListener(v -> {
            dialog.dismiss();
            showChooseModeBottomSheet(true);
        });

        MaterialSwitch swTts = view.findViewById(R.id.sw_opt_tts);
        styleOptionSwitch(swTts);
        swTts.setChecked(autoTts);
        swTts.setOnCheckedChangeListener((btn, checked) -> {
            autoTts = checked;
            if (autoTts && !isSessionFinished) {
                speakVisibleFace();
            }
        });

        MaterialSwitch swShuffle = view.findViewById(R.id.sw_opt_shuffle);
        styleOptionSwitch(swShuffle);
        swShuffle.setChecked(shuffleEnabled);
        swShuffle.setOnCheckedChangeListener((btn, checked) -> {
            shuffleEnabled = checked;
            if (shuffleEnabled && currentIndex + 1 < queue.size()) {
                List<StudyCardModel> remaining = new ArrayList<>(queue.subList(currentIndex, queue.size()));
                Collections.shuffle(remaining);
                for (int i = 0; i < remaining.size(); i++) {
                    queue.set(currentIndex + i, remaining.get(i));
                }
                renderCurrentState();
            } else if (!shuffleEnabled) {
                resetSessionWithMode(currentMode, false);
            }
        });

        TextView btnTerm = view.findViewById(R.id.btn_opt_front_term);
        TextView btnDef = view.findViewById(R.id.btn_opt_front_def);
        btnTerm.setText("Thuật ngữ");
        btnDef.setText("Định nghĩa");

        Runnable refreshOrientation = () -> {
            btnTerm.setBackgroundResource(!frontShowsDefinition ? R.drawable.bg_segmented_active : 0);
            btnTerm.setTextColor(ContextCompat.getColor(this,
                    !frontShowsDefinition ? R.color.sf_text_primary : R.color.sf_text_secondary));
            btnDef.setBackgroundResource(frontShowsDefinition ? R.drawable.bg_segmented_active : 0);
            btnDef.setTextColor(ContextCompat.getColor(this,
                    frontShowsDefinition ? R.color.sf_text_primary : R.color.sf_text_secondary));
        };
        refreshOrientation.run();

        btnTerm.setOnClickListener(v -> {
            if (frontShowsDefinition) {
                frontShowsDefinition = false;
                flipCount = 0;
                refreshOrientation.run();
                renderCurrentState();
            }
        });
        btnDef.setOnClickListener(v -> {
            if (!frontShowsDefinition) {
                frontShowsDefinition = true;
                flipCount = 0;
                refreshOrientation.run();
                renderCurrentState();
            }
        });

        view.findViewById(R.id.card_opt_restart).setOnClickListener(v -> {
            dialog.dismiss();
            showResetConfirmDialog();
        });

        dialog.show();
    }

    private void showResetConfirmDialog() {
        View view = LayoutInflater.from(this).inflate(R.layout.bottom_sheet_reset_progress, null);
        Dialog dialog = createFloatingBottomDialog(view);

        TextView tvTitle = view.findViewById(R.id.tv_reset_title);
        TextView tvMessage = view.findViewById(R.id.tv_reset_message);
        if (!MODE_SPACED_REPETITION.equals(currentMode)) {
            tvTitle.setText("Đặt lại phiên học\nthẻ ghi nhớ?");
            tvMessage.setText("Toàn bộ tiến độ phân loại hiện tại của phiên này sẽ được đặt lại về đầu.");
        }

        view.findViewById(R.id.btn_reset_confirm).setOnClickListener(v -> {
            dialog.dismiss();
            for (StudyCardModel card : baseCards) {
                card.setFsrsStateCode(0);
                card.setFsrsStateName("NEW");
                card.setIntervalPreviews(null);
                card.ensureDefaultIntervalPreviews(localFsrsCalculator);
            }
            resetSessionWithMode(currentMode, false);
        });
        view.findViewById(R.id.btn_reset_cancel).setOnClickListener(v -> dialog.dismiss());

        dialog.show();
    }

    private void styleOptionSwitch(MaterialSwitch sw) {
        int[][] states = new int[][]{
                new int[]{android.R.attr.state_checked},
                new int[]{-android.R.attr.state_checked}
        };
        int blue = ContextCompat.getColor(this, R.color.quizlet_blue);
        int surface = ContextCompat.getColor(this, R.color.sf_bg_surface);
        int muted = ContextCompat.getColor(this, R.color.sf_text_secondary);

        sw.setTrackTintList(new android.content.res.ColorStateList(states, new int[]{blue, surface}));
        sw.setTrackDecorationTintList(new android.content.res.ColorStateList(states, new int[]{blue, muted}));
        sw.setThumbTintList(new android.content.res.ColorStateList(states, new int[]{Color.WHITE, muted}));
    }

    private String getModeDisplayLabel(String mode) {
        if (MODE_BROWSING.equals(mode)) return "Duyệt thẻ";
        if (MODE_SPACED_REPETITION.equals(mode)) return "Lặp lại ngắt quãng";
        return "Phân loại cơ bản";
    }

    private String getLanguageDisplayName(String code, String fallback) {
        if (TextUtils.isEmpty(code)) return fallback;
        String lower = code.trim().toLowerCase(Locale.ROOT);
        if (lower.startsWith("en")) return "English";
        if (lower.startsWith("vi")) return "Tiếng Việt";
        if (lower.startsWith("ja")) return "日本語";
        if (lower.startsWith("ko")) return "한국어";
        if (lower.startsWith("zh")) return "中文";
        if (lower.startsWith("fr")) return "Français";
        if (lower.startsWith("de")) return "Deutsch";
        if (lower.startsWith("ru")) return "Русский";
        return code.toUpperCase(Locale.ROOT);
    }

    private void toggleAutoPlay() {
        if (autoPlayRunning) {
            stopAutoPlay();
            return;
        }
        if (isSessionFinished || queue.isEmpty() || currentIndex >= queue.size()) return;
        autoPlayRunning = true;
        binding.btnStudyAutoplay.setImageResource(R.drawable.ic_pause);
        if (autoTts) {
            speakVisibleFace();
        }
        mainHandler.postDelayed(autoPlayRunnable, 1800L);
    }

    private void stopAutoPlay() {
        autoPlayRunning = false;
        mainHandler.removeCallbacks(autoPlayRunnable);
        if (binding != null) {
            binding.btnStudyAutoplay.setImageResource(R.drawable.ic_play_arrow);
        }
    }

    private void speakVisibleFace() {
        boolean isBackVisible = (Math.abs(flipCount) % 2) == 1;
        speakFace(isBackVisible);
    }

    private void speakFace(boolean backFace) {
        if (currentIndex < 0 || currentIndex >= queue.size() || ttsHelper == null) return;
        StudyCardModel card = queue.get(currentIndex);
        boolean speakDef = (frontShowsDefinition != backFace);
        String text = speakDef ? card.getDefinition() : card.getTerm();
        String lang = speakDef ? defLang : termLang;
        if (!TextUtils.isEmpty(text)) {
            ttsHelper.speak(text, lang != null ? lang : "en");
        }
    }

    private void toggleCurrentCardStar() {
        if (currentIndex < 0 || currentIndex >= queue.size() || setId <= 0L) return;
        StudyCardModel card = queue.get(currentIndex);
        if (card.getCardId() <= 0L) return;

        boolean nextStar = !starredCardIds.contains(card.getCardId());
        if (nextStar) {
            starredCardIds.add(card.getCardId());
        } else {
            starredCardIds.remove(card.getCardId());
        }
        card.setStarred(nextStar);
        updateStarIcon(nextStar);

        setRepository.toggleStarCard(setId, card.getCardId(), shareToken, nextStar,
                new FlashcardSetRepository.ResultCallback<>() {
                    @Override
                    public void onSuccess(Void data) {
                        // Synced
                    }

                    @Override
                    public void onError(String message) {
                        // Revert if rejected
                        if (nextStar) {
                            starredCardIds.remove(card.getCardId());
                        } else {
                            starredCardIds.add(card.getCardId());
                        }
                        card.setStarred(!nextStar);
                        updateStarIcon(!nextStar);
                    }
                });
    }

    private void updateStarIcon(boolean starred) {
        int iconRes = starred ? R.drawable.ic_star_filled : R.drawable.ic_star_outline;
        int tint = ContextCompat.getColor(this, starred ? R.color.quizlet_yellow : R.color.sf_text_secondary);
        binding.btnFrontStar.setImageResource(iconRes);
        binding.btnBackStar.setImageResource(iconRes);
        binding.btnFrontStar.setColorFilter(tint);
        binding.btnBackStar.setColorFilter(tint);
    }
}
