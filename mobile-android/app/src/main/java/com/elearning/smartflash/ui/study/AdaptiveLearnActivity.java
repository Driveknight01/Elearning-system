package com.elearning.smartflash.ui.study;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ObjectAnimator;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.AccelerateInterpolator;
import android.view.animation.DecelerateInterpolator;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.appcompat.widget.SwitchCompat;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import com.elearning.smartflash.R;
import com.elearning.smartflash.data.remote.api.RetrofitClient;
import com.elearning.smartflash.data.remote.dto.ApiResponse;
import com.elearning.smartflash.data.remote.dto.AssessmentQuestionDto;
import com.elearning.smartflash.data.remote.dto.FlashcardItemDto;
import com.elearning.smartflash.data.remote.dto.FlashcardSetDetailDto;
import com.elearning.smartflash.data.remote.dto.GeneratedTestResponseDto;
import com.elearning.smartflash.data.remote.dto.SubmitTestRequestDto;
import com.elearning.smartflash.data.remote.dto.SubmitTestResponseDto;
import com.elearning.smartflash.databinding.ActivityAdaptiveLearnBinding;
import com.elearning.smartflash.util.SoundEffectPlayer;
import com.elearning.smartflash.util.ThemeManager;
import com.elearning.smartflash.util.TtsHelper;
import com.google.android.material.bottomsheet.BottomSheetDialog;
import com.google.android.material.button.MaterialButton;
import com.google.gson.Gson;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import retrofit2.Call;
import retrofit2.Callback;
import retrofit2.Response;

/**
 * Quizlet-style Adaptive Learn Activity synchronized with Web's {@code AdaptiveLearnPage}
 * and {@code adaptiveLearnScheduler.js}:
 * - Goal Bottom Sheet: "Cram for a test" -> MC only (all cards); "Memorize it all" -> MC + Written (all cards)
 * - Streak tiers: streak >= 10 turns badge into Flame + yellow track (+2s glow at 10);
 *   streak >= 15 activates orange-gold glowing gradient; streak == 15 bursts 3-layer BottomStreakFireView (3s)
 * - Wrong answer: if streak >= 10 -> bar shake + smoke puff; else -> orange flash; requeues +5 ahead
 * - Options Bottom Sheet: instant in-place queue rebuild preserving current progress
 */
public class AdaptiveLearnActivity extends AppCompatActivity {

    public static final String EXTRA_SET_ID = "extra_set_id";
    public static final String EXTRA_SHARE_TOKEN = "extra_share_token";
    public static final String EXTRA_SET_DETAIL_JSON = "extra_set_detail_json";
    public static final String EXTRA_STARRED_IDS = "extra_starred_ids";

    private static final String TYPE_MC = "MULTIPLE_CHOICE";
    private static final String TYPE_WRITTEN = "WRITTEN";
    private static final String TYPE_FLASHCARD = "FLASHCARD";

    private static final int BATCH_SIZE = 10;
    private static final int REQUEUE_OFFSET = 5;
    private static final int ROUND_SIZE = 7;
    private static final int STREAK_10 = 10;
    private static final int STREAK_15 = 15;
    private static final long MIN_LOADING_MS = 750L;

    private static final String[] ENCOURAGING_MESSAGES = {
            "Bạn đang làm rất tốt!",
            "Chính xác! Tiếp tục phát huy!",
            "Quá chuẩn!",
            "Bạn đang tiến bộ rất nhanh!"
    };

    private ActivityAdaptiveLearnBinding binding;
    private TtsHelper ttsHelper;
    private SoundEffectPlayer soundPlayer;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Handler effectHandler = new Handler(Looper.getMainLooper());

    private long setId = -1L;
    private String shareToken;
    private FlashcardSetDetailDto setDetail;
    private final Set<Long> starredCardIds = new HashSet<>();

    // Session options (defaults match Web Memorize goal)
    private boolean goalMemorizeAll = true;
    private boolean optShuffle = false;
    private boolean optAutoTts = false;
    private boolean optAnswerDef = true;
    private boolean optAnswerTerm = false;
    private boolean optTypeFlashcard = false;
    private boolean optTypeMc = true;
    private boolean optTypeWritten = true;
    private String optWrittenGrading = "MODERATE"; // RELAXED, MODERATE, STRICT
    private boolean optRetypeCorrect = false;

    // Session scheduler state
    private final List<AssessmentQuestionDto> basePool = new ArrayList<>();
    private final List<AssessmentQuestionDto> allQuestions = new ArrayList<>();
    private final List<AssessmentQuestionDto> roundStudied = new ArrayList<>();
    private final List<AssessmentQuestionDto> missedQuestions = new ArrayList<>();
    private final Set<String> completedModeKeys = new HashSet<>();
    private final Set<Long> missedCardIds = new HashSet<>();
    private final List<SubmitTestRequestDto.AnswerItem> pendingSubmitAnswers = new ArrayList<>();

    private int currentIndex = 0;
    private int correctCount = 0;
    private int totalTarget = 1;
    private int currentStreak = 0;
    private boolean streak10GlowActive = false;
    private long questionStartMs = 0L;
    private long sessionStartMs = 0L;
    private boolean sessionStarted = false;
    private boolean isTransitioning = false;

    // Flashcard flip state
    private boolean fcShowingBack = false;
    private boolean fcAnimating = false;

    // Written state
    private boolean writtenEvaluated = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        ThemeManager.applySavedTheme(this);
        super.onCreate(savedInstanceState);
        binding = ActivityAdaptiveLearnBinding.inflate(getLayoutInflater());
        setContentView(binding.getRoot());

        ttsHelper = new TtsHelper();
        ttsHelper.init(this, null);
        soundPlayer = new SoundEffectPlayer();

        parseExtras();
        setupTopBar();
        setupQuestionControls();

        beginInitialLoadWithGoalPrompt();
    }

    private void parseExtras() {
        setId = getIntent().getLongExtra(EXTRA_SET_ID, -1L);
        shareToken = getIntent().getStringExtra(EXTRA_SHARE_TOKEN);
        String json = getIntent().getStringExtra(EXTRA_SET_DETAIL_JSON);
        if (!TextUtils.isEmpty(json)) {
            setDetail = new Gson().fromJson(json, FlashcardSetDetailDto.class);
        }
        long[] starredArr = getIntent().getLongArrayExtra(EXTRA_STARRED_IDS);
        if (starredArr != null) {
            for (long id : starredArr) {
                starredCardIds.add(id);
            }
        }
    }

    private void setupTopBar() {
        binding.btnLearnClose.setOnClickListener(v -> finish());
        binding.btnLearnOptions.setOnClickListener(v -> showOptionsBottomSheet());
    }

    private void setupQuestionControls() {
        View[] optCards = {
                binding.btnMcOpt0, binding.btnMcOpt1, binding.btnMcOpt2, binding.btnMcOpt3
        };
        for (int i = 0; i < optCards.length; i++) {
            final int idx = i;
            optCards[i].setOnClickListener(v -> handleMcChoice(idx));
        }
        binding.btnMcDontKnow.setOnClickListener(v -> handleMcChoice(-1));
        binding.btnMcContinue.setOnClickListener(v -> slideToNextQuestion());
        binding.btnMcSpeak.setOnClickListener(v -> speakCurrentPrompt());

        binding.cardLearnFc.setOnClickListener(v -> flipLearnFlashcard());
        binding.btnFcSpeak.setOnClickListener(v -> {
            AssessmentQuestionDto q = getCurrentQuestion();
            if (q != null) {
                String text = fcShowingBack ? q.getExpectedAnswer() : q.getPrompt();
                speakText(text, fcShowingBack);
            }
        });
        binding.btnFcStillLearning.setOnClickListener(v -> handleFlashcardResult(false));
        binding.btnFcKnow.setOnClickListener(v -> handleFlashcardResult(true));

        binding.btnWrittenSpeak.setOnClickListener(v -> speakCurrentPrompt());
        binding.btnWrittenDontKnow.setOnClickListener(v -> evaluateWritten(true));
        binding.etWrittenAnswer.setOnEditorActionListener((v, actionId, event) -> {
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                if (!writtenEvaluated) {
                    evaluateWritten(false);
                } else {
                    slideToNextQuestion();
                }
                return true;
            }
            return false;
        });
        binding.btnWrittenAction.setOnClickListener(v -> {
            if (!writtenEvaluated) {
                evaluateWritten(false);
            } else {
                slideToNextQuestion();
            }
        });
        binding.btnWrittenOverride.setOnClickListener(v -> {
            AssessmentQuestionDto q = getCurrentQuestion();
            if (q != null) {
                completedModeKeys.add(modeKey(q));
                missedCardIds.remove(q.getCardId());
                missedQuestions.remove(q);
            }
            onCorrectAnswerEffects();
            slideToNextQuestion();
        });

        binding.rvLearnSummaryTerms.setLayoutManager(new LinearLayoutManager(this));
        binding.btnSummaryContinue.setOnClickListener(v -> {
            roundStudied.clear();
            if (currentIndex >= allQuestions.size()) {
                showFinalCelebration();
            } else {
                showCurrentQuestion(false);
            }
        });

        binding.btnFinalTakeTest.setOnClickListener(v ->
                Toast.makeText(this, "Chế độ Kiểm tra sẽ mở ở bước tiếp theo!", Toast.LENGTH_SHORT).show()
        );
        binding.btnFinalContinuePracticing.setOnClickListener(v -> continuePracticingToughOnes());
        binding.btnFinalRestartLearn.setOnClickListener(v -> beginRestartWithGoalPrompt());
    }

    // ==================== ENTRY LOADING & API / FALLBACK ====================

    private void beginInitialLoadWithGoalPrompt() {
        showLoadingScreen();
        long loadStart = System.currentTimeMillis();

        fetchQuestionsFromApiOrFallback(() -> {
            long elapsed = System.currentTimeMillis() - loadStart;
            long delay = Math.max(0L, MIN_LOADING_MS - elapsed);
            mainHandler.postDelayed(() -> {
                if (isFinishing() || isDestroyed()) return;
                buildFreshQueueFromBasePool();
                showCurrentQuestion(false);
                showGoalBottomSheet(true);
            }, delay);
        });
    }

    private void beginRestartWithGoalPrompt() {
        goalMemorizeAll = true;
        optTypeFlashcard = false;
        optTypeMc = true;
        optTypeWritten = true;
        sessionStarted = false;
        beginInitialLoadWithGoalPrompt();
    }

    private void showLoadingScreen() {
        effectHandler.removeCallbacksAndMessages(null);
        binding.btnLearnOptions.setVisibility(View.INVISIBLE);
        binding.learnSegmentedProgress.setVisibility(View.GONE);
        binding.viewStreakBottomFire.hideFire();
        binding.learnConfettiOverlay.stop();
        showTopLevelState(binding.layoutLearnLoading);
    }

    private void fetchQuestionsFromApiOrFallback(Runnable onReady) {
        if (setId <= 0) {
            buildLocalBasePool();
            onReady.run();
            return;
        }

        List<String> requestedTypes = getActiveBackendQuestionTypes();
        String promptSide = getPromptSideParam();

        RetrofitClient.getInstance(this).getAssessmentApi()
                .generateTest(setId, "ADAPTIVE_LEARN", null, requestedTypes, promptSide, false, shareToken)
                .enqueue(new Callback<ApiResponse<GeneratedTestResponseDto>>() {
                    @Override
                    public void onResponse(@NonNull Call<ApiResponse<GeneratedTestResponseDto>> call,
                                           @NonNull Response<ApiResponse<GeneratedTestResponseDto>> response) {
                        if (isFinishing() || isDestroyed()) return;
                        if (response.isSuccessful() && response.body() != null
                                && response.body().isSuccess() && response.body().getData() != null
                                && response.body().getData().getQuestions() != null
                                && !response.body().getData().getQuestions().isEmpty()) {
                            basePool.clear();
                            basePool.addAll(response.body().getData().getQuestions());
                        } else {
                            buildLocalBasePool();
                        }
                        onReady.run();
                    }

                    @Override
                    public void onFailure(@NonNull Call<ApiResponse<GeneratedTestResponseDto>> call,
                                          @NonNull Throwable t) {
                        if (isFinishing() || isDestroyed()) return;
                        buildLocalBasePool();
                        onReady.run();
                    }
                });
    }

    private void buildLocalBasePool() {
        basePool.clear();
        if (setDetail == null || setDetail.getCards() == null || setDetail.getCards().isEmpty()) {
            return;
        }
        List<FlashcardItemDto> cards = new ArrayList<>(setDetail.getCards());
        boolean bothSides = optAnswerTerm && optAnswerDef;
        boolean answerWithTermOnly = optAnswerTerm && !optAnswerDef;

        List<String> allDefs = new ArrayList<>();
        List<String> allTerms = new ArrayList<>();
        for (FlashcardItemDto c : cards) {
            if (!TextUtils.isEmpty(c.getDefinition())) allDefs.add(c.getDefinition());
            if (!TextUtils.isEmpty(c.getTerm())) allTerms.add(c.getTerm());
        }

        for (int i = 0; i < cards.size(); i++) {
            FlashcardItemDto c = cards.get(i);
            boolean useDefAsPrompt = answerWithTermOnly || (bothSides && i % 2 == 1);
            String prompt = useDefAsPrompt ? c.getDefinition() : c.getTerm();
            String expected = useDefAsPrompt ? c.getTerm() : c.getDefinition();

            List<String> opts = buildMcOptionsForTarget(expected, useDefAsPrompt ? allTerms : allDefs);
            AssessmentQuestionDto dto = new AssessmentQuestionDto(
                    c.getId(), i, TYPE_MC, useDefAsPrompt ? "DEFINITION" : "TERM", prompt, opts, expected
            );
            dto.setStarred(starredCardIds.contains(c.getId()));
            basePool.add(dto);
        }
    }

    private List<String> buildMcOptionsForTarget(String expected, List<String> allAnswers) {
        List<String> opts = new ArrayList<>();
        if (!TextUtils.isEmpty(expected)) {
            opts.add(expected);
        }
        List<String> pool = new ArrayList<>(allAnswers);
        Collections.shuffle(pool);
        for (String candidate : pool) {
            if (opts.size() >= 4) break;
            if (!TextUtils.isEmpty(candidate) && !candidate.equalsIgnoreCase(expected) && !containsIgnoreCase(opts, candidate)) {
                opts.add(candidate);
            }
        }
        Collections.shuffle(opts);
        return opts;
    }

    private boolean containsIgnoreCase(List<String> list, String value) {
        for (String item : list) {
            if (item != null && item.equalsIgnoreCase(value)) return true;
        }
        return false;
    }

    /**
     * Port of {@code normalizeActiveModes} in {@code adaptiveLearnScheduler.js}:
     * progression order FLASHCARD -> MULTIPLE_CHOICE -> WRITTEN;
     * if all 3 are enabled, defaults to MULTIPLE_CHOICE + WRITTEN.
     */
    private List<String> getActiveModesInOrder() {
        List<String> modes = new ArrayList<>();
        if (optTypeFlashcard) modes.add(TYPE_FLASHCARD);
        if (optTypeMc) modes.add(TYPE_MC);
        if (optTypeWritten) modes.add(TYPE_WRITTEN);
        if (modes.isEmpty()) {
            modes.add(TYPE_MC);
        } else if (modes.size() >= 3) {
            modes.clear();
            modes.add(TYPE_MC);
            modes.add(TYPE_WRITTEN);
        }
        return modes;
    }

    private List<String> getActiveBackendQuestionTypes() {
        List<String> types = new ArrayList<>();
        if (optTypeMc) types.add(TYPE_MC);
        if (optTypeWritten) types.add(TYPE_WRITTEN);
        if (types.isEmpty()) types.add(TYPE_MC);
        return types;
    }

    private String getPromptSideParam() {
        return (optAnswerTerm && !optAnswerDef) ? "DEFINITION" : "TERM";
    }

    private void buildFreshQueueFromBasePool() {
        currentIndex = 0;
        correctCount = 0;
        currentStreak = 0;
        streak10GlowActive = false;
        allQuestions.clear();
        roundStudied.clear();
        missedQuestions.clear();
        completedModeKeys.clear();
        missedCardIds.clear();
        pendingSubmitAnswers.clear();
        sessionStartMs = System.currentTimeMillis();

        if (basePool.isEmpty()) {
            Toast.makeText(this, "Bộ thẻ chưa có dữ liệu để học", Toast.LENGTH_SHORT).show();
            finish();
            return;
        }

        List<AssessmentQuestionDto> uniqueCards = deduplicateBasePool(basePool);
        if (optShuffle) {
            Collections.shuffle(uniqueCards);
        }

        List<String> activeModes = getActiveModesInOrder();
        List<String> answerPool = collectAnswerPool(uniqueCards);

        for (int start = 0; start < uniqueCards.size(); start += BATCH_SIZE) {
            int end = Math.min(uniqueCards.size(), start + BATCH_SIZE);
            List<AssessmentQuestionDto> chunk = uniqueCards.subList(start, end);
            for (String mode : activeModes) {
                List<AssessmentQuestionDto> modeChunk = new ArrayList<>(chunk);
                if (optShuffle) {
                    Collections.shuffle(modeChunk);
                }
                for (AssessmentQuestionDto card : modeChunk) {
                    allQuestions.add(cloneAsMode(card, mode, answerPool));
                }
            }
        }

        totalTarget = Math.max(1, allQuestions.size());
        binding.btnLearnOptions.setVisibility(View.VISIBLE);
        binding.learnSegmentedProgress.setVisibility(View.VISIBLE);
        binding.learnSegmentedProgress.setProgress(0, totalTarget, LearnSegmentedProgressView.STATE_GREEN);
        binding.viewStreakBottomFire.hideFire();
    }

    private void applyOptionsInPlace(boolean typesChanged, boolean shuffleChanged, boolean promptChanged) {
        if (promptChanged && setDetail != null && setDetail.getCards() != null && !setDetail.getCards().isEmpty()) {
            buildLocalBasePool();
        } else if (promptChanged && setId > 0) {
            fetchQuestionsFromApiOrFallback(() -> rebuildRemainingTailInPlace(true));
            return;
        }
        rebuildRemainingTailInPlace(typesChanged || shuffleChanged || promptChanged);
    }

    private void rebuildRemainingTailInPlace(boolean rebuildFullTail) {
        List<AssessmentQuestionDto> head = new ArrayList<>();
        if (currentIndex > 0 && currentIndex <= allQuestions.size()) {
            head.addAll(allQuestions.subList(0, currentIndex));
        }

        List<AssessmentQuestionDto> uniqueCards = deduplicateBasePool(basePool);
        if (optShuffle) {
            Collections.shuffle(uniqueCards);
        }
        List<String> activeModes = getActiveModesInOrder();
        List<String> answerPool = collectAnswerPool(uniqueCards);

        List<AssessmentQuestionDto> remaining = new ArrayList<>();
        if (rebuildFullTail) {
            for (int start = 0; start < uniqueCards.size(); start += BATCH_SIZE) {
                int end = Math.min(uniqueCards.size(), start + BATCH_SIZE);
                List<AssessmentQuestionDto> chunk = uniqueCards.subList(start, end);
                for (String mode : activeModes) {
                    List<AssessmentQuestionDto> modeChunk = new ArrayList<>(chunk);
                    if (optShuffle) {
                        Collections.shuffle(modeChunk);
                    }
                    for (AssessmentQuestionDto card : modeChunk) {
                        String key = card.getCardId() + "-" + mode;
                        if (completedModeKeys.contains(key)) continue;
                        remaining.add(cloneAsMode(card, mode, answerPool));
                    }
                }
            }
        } else if (currentIndex < allQuestions.size()) {
            remaining.addAll(allQuestions.subList(currentIndex, allQuestions.size()));
        }

        if (remaining.isEmpty()) {
            showFinalCelebration();
            return;
        }

        allQuestions.clear();
        allQuestions.addAll(head);
        allQuestions.addAll(remaining);
        totalTarget = Math.max(1, correctCount + remaining.size());

        binding.learnSegmentedProgress.setProgress(correctCount, totalTarget, progressStateForStreak(currentStreak));
        showCurrentQuestion(true);
    }

    private List<AssessmentQuestionDto> deduplicateBasePool(List<AssessmentQuestionDto> source) {
        Map<Long, AssessmentQuestionDto> map = new LinkedHashMap<>();
        for (int i = 0; i < source.size(); i++) {
            AssessmentQuestionDto item = source.get(i);
            Long key = item.getCardId() != null ? item.getCardId() : (long) -(i + 1);
            if (!map.containsKey(key)) {
                map.put(key, item);
            }
        }
        return new ArrayList<>(map.values());
    }

    private List<String> collectAnswerPool(List<AssessmentQuestionDto> cards) {
        List<String> pool = new ArrayList<>();
        for (AssessmentQuestionDto c : cards) {
            if (!TextUtils.isEmpty(c.getExpectedAnswer())) {
                pool.add(c.getExpectedAnswer());
            }
        }
        return pool;
    }

    private AssessmentQuestionDto cloneAsMode(AssessmentQuestionDto src, String mode, List<String> answerPool) {
        List<String> opts = null;
        if (TYPE_MC.equals(mode)) {
            if (src.getOptions() != null && src.getOptions().size() >= 2 && containsIgnoreCase(src.getOptions(), src.getExpectedAnswer())) {
                opts = new ArrayList<>(src.getOptions());
            } else {
                opts = buildMcOptionsForTarget(src.getExpectedAnswer(), answerPool);
            }
        }
        AssessmentQuestionDto copy = new AssessmentQuestionDto(
                src.getCardId(),
                src.getQuestionIndex(),
                mode,
                src.getPromptSide(),
                src.getPrompt(),
                opts,
                src.getExpectedAnswer()
        );
        copy.setHint(src.getHint());
        copy.setImageUrl(src.getImageUrl());
        copy.setAudioUrl(src.getAudioUrl());
        copy.setDktMasteryProb(src.getDktMasteryProb());
        copy.setNewCard(src.isNewCard());
        copy.setStarred(src.isStarred());
        return copy;
    }

    private String modeKey(AssessmentQuestionDto q) {
        return q.getCardId() + "-" + q.getQuestionType();
    }

    private void requeueMissedQuestionAhead(AssessmentQuestionDto missedQuestion) {
        int insertAt = Math.min(allQuestions.size(), currentIndex + 1 + REQUEUE_OFFSET);
        allQuestions.add(insertAt, cloneAsMode(missedQuestion, missedQuestion.getQuestionType(), collectAnswerPool(basePool)));
        totalTarget = Math.max(1, correctCount + (allQuestions.size() - currentIndex - 1));
    }

    private void continuePracticingToughOnes() {
        List<AssessmentQuestionDto> nextPool = !missedQuestions.isEmpty()
                ? new ArrayList<>(missedQuestions)
                : new ArrayList<>(basePool);

        currentIndex = 0;
        correctCount = 0;
        currentStreak = 0;
        streak10GlowActive = false;
        allQuestions.clear();
        roundStudied.clear();
        missedQuestions.clear();
        completedModeKeys.clear();
        missedCardIds.clear();
        pendingSubmitAnswers.clear();

        List<String> activeModes = getActiveModesInOrder();
        List<String> answerPool = collectAnswerPool(nextPool);
        for (String mode : activeModes) {
            for (AssessmentQuestionDto q : nextPool) {
                allQuestions.add(cloneAsMode(q, mode, answerPool));
            }
        }
        if (optShuffle) Collections.shuffle(allQuestions);
        totalTarget = Math.max(1, allQuestions.size());

        binding.learnConfettiOverlay.stop();
        binding.viewStreakBottomFire.hideFire();
        binding.btnLearnOptions.setVisibility(View.VISIBLE);
        binding.learnSegmentedProgress.setVisibility(View.VISIBLE);
        binding.learnSegmentedProgress.setProgress(0, totalTarget, LearnSegmentedProgressView.STATE_GREEN);
        showCurrentQuestion(false);
    }

    // ==================== STREAK & PROGRESS EFFECTS (EXACT WEB LOGIC) ====================

    private int progressStateForStreak(int streak) {
        if (streak >= STREAK_15 || streak10GlowActive) {
            return LearnSegmentedProgressView.STATE_STREAK_15;
        }
        if (streak >= STREAK_10) {
            return LearnSegmentedProgressView.STATE_STREAK_10;
        }
        return LearnSegmentedProgressView.STATE_GREEN;
    }

    private void onCorrectAnswerEffects() {
        correctCount++;
        currentStreak++;

        if (currentStreak == STREAK_10) {
            soundPlayer.playStreakFire();
            streak10GlowActive = true;
            effectHandler.postDelayed(() -> {
                streak10GlowActive = false;
                if (!isFinishing() && !isDestroyed()) {
                    binding.learnSegmentedProgress.setProgress(
                            correctCount, totalTarget, progressStateForStreak(currentStreak)
                    );
                }
            }, 2000L);
        } else if (currentStreak == STREAK_15) {
            soundPlayer.playStreakFire();
            binding.learnSegmentedProgress.triggerFireBurstShake();
            binding.viewStreakBottomFire.showFire();
            effectHandler.postDelayed(() -> {
                if (!isFinishing() && !isDestroyed()) {
                    binding.viewStreakBottomFire.hideFire();
                }
            }, 3000L);
        } else {
            soundPlayer.playCorrect();
        }

        binding.learnSegmentedProgress.setProgress(
                correctCount, totalTarget, progressStateForStreak(currentStreak)
        );
        binding.learnSegmentedProgress.triggerShimmer();
    }

    private void onWrongAnswerEffects() {
        soundPlayer.playIncorrect();
        boolean wasOnFire = currentStreak >= STREAK_10;
        currentStreak = 0;
        streak10GlowActive = false;
        binding.viewStreakBottomFire.hideFire();

        binding.learnSegmentedProgress.setProgress(
                correctCount, totalTarget, LearnSegmentedProgressView.STATE_WRONG
        );
        binding.learnSegmentedProgress.triggerWrongEffect(wasOnFire);

        if (!wasOnFire) {
            effectHandler.postDelayed(() -> {
                if (!isFinishing() && !isDestroyed()) {
                    binding.learnSegmentedProgress.setProgress(
                            correctCount, totalTarget, progressStateForStreak(currentStreak)
                    );
                }
            }, 650L);
        }
    }

    // ==================== GOAL & OPTIONS BOTTOM SHEETS ====================

    private void showGoalBottomSheet(boolean closeActivityIfDismissed) {
        BottomSheetDialog dialog = new BottomSheetDialog(this);
        View sheet = LayoutInflater.from(this).inflate(R.layout.bottom_sheet_learn_goal, null);
        dialog.setContentView(sheet);

        TextView tvTitle = sheet.findViewById(R.id.tv_goal_set_title);
        LinearLayout cardCram = sheet.findViewById(R.id.card_goal_cram);
        LinearLayout cardMemorize = sheet.findViewById(R.id.card_goal_memorize);
        TextView tvCramLabel = sheet.findViewById(R.id.tv_goal_cram_label);
        TextView tvMemorizeLabel = sheet.findViewById(R.id.tv_goal_memorize_label);
        MaterialButton btnStart = sheet.findViewById(R.id.btn_start_learn);

        if (setDetail != null && !TextUtils.isEmpty(setDetail.getTitle())) {
            tvTitle.setText(setDetail.getTitle());
        }

        Runnable refreshGoalCards = () -> {
            if (goalMemorizeAll) {
                cardMemorize.setBackgroundResource(R.drawable.bg_learn_goal_selected);
                cardCram.setBackgroundResource(R.drawable.bg_learn_goal_normal);
                tvMemorizeLabel.setTextColor(getColor(R.color.quizlet_blue));
                tvCramLabel.setTextColor(getColor(R.color.sf_text_primary));
            } else {
                cardCram.setBackgroundResource(R.drawable.bg_learn_goal_selected);
                cardMemorize.setBackgroundResource(R.drawable.bg_learn_goal_normal);
                tvCramLabel.setTextColor(getColor(R.color.quizlet_blue));
                tvMemorizeLabel.setTextColor(getColor(R.color.sf_text_primary));
            }
        };
        refreshGoalCards.run();

        cardCram.setOnClickListener(v -> {
            goalMemorizeAll = false;
            refreshGoalCards.run();
        });
        cardMemorize.setOnClickListener(v -> {
            goalMemorizeAll = true;
            refreshGoalCards.run();
        });

        btnStart.setOnClickListener(v -> {
            sessionStarted = true;
            // Exact Web handleConfirmGoal logic:
            // cram -> MULTIPLE_CHOICE only (all cards)
            // memorize -> MULTIPLE_CHOICE + WRITTEN (all cards)
            optTypeFlashcard = false;
            optTypeMc = true;
            optTypeWritten = goalMemorizeAll;
            dialog.dismiss();
            buildFreshQueueFromBasePool();
            showCurrentQuestion(false);
        });

        dialog.setOnCancelListener(d -> {
            if (closeActivityIfDismissed && !sessionStarted) {
                finish();
            }
        });
        dialog.show();
    }

    private void showOptionsBottomSheet() {
        BottomSheetDialog dialog = new BottomSheetDialog(this);
        View sheet = LayoutInflater.from(this).inflate(R.layout.bottom_sheet_learn_options, null);
        dialog.setContentView(sheet);

        SwitchCompat swShuffle = sheet.findViewById(R.id.switch_learn_shuffle);
        SwitchCompat swTts = sheet.findViewById(R.id.switch_learn_tts);
        SwitchCompat swAnsTerm = sheet.findViewById(R.id.switch_answer_term);
        SwitchCompat swAnsDef = sheet.findViewById(R.id.switch_answer_def);
        SwitchCompat swTypeFc = sheet.findViewById(R.id.switch_type_flashcard);
        SwitchCompat swTypeMc = sheet.findViewById(R.id.switch_type_mc);
        SwitchCompat swTypeWritten = sheet.findViewById(R.id.switch_type_written);
        SwitchCompat swRetype = sheet.findViewById(R.id.switch_retype_correct);

        View rowRelaxed = sheet.findViewById(R.id.row_grading_relaxed);
        View rowModerate = sheet.findViewById(R.id.row_grading_moderate);
        View rowStrict = sheet.findViewById(R.id.row_grading_strict);
        RadioButton rbRelaxed = sheet.findViewById(R.id.rb_grading_relaxed);
        RadioButton rbModerate = sheet.findViewById(R.id.rb_grading_moderate);
        RadioButton rbStrict = sheet.findViewById(R.id.rb_grading_strict);

        View btnWriteMode = sheet.findViewById(R.id.btn_switch_write_mode);
        View btnRestart = sheet.findViewById(R.id.btn_restart_learn);
        MaterialButton btnApply = sheet.findViewById(R.id.btn_apply_learn_options);

        swShuffle.setChecked(optShuffle);
        swTts.setChecked(optAutoTts);
        swAnsTerm.setChecked(optAnswerTerm);
        swAnsDef.setChecked(optAnswerDef);
        swTypeFc.setChecked(optTypeFlashcard);
        swTypeMc.setChecked(optTypeMc);
        swTypeWritten.setChecked(optTypeWritten);
        swRetype.setChecked(optRetypeCorrect);

        // Guard: keep at least 1 Answer-with switch ON (matching LearnOptionsModal.jsx)
        swAnsTerm.setOnCheckedChangeListener((btn, isChecked) -> {
            if (!isChecked && !swAnsDef.isChecked()) {
                btn.setChecked(true);
            }
        });
        swAnsDef.setOnCheckedChangeListener((btn, isChecked) -> {
            if (!isChecked && !swAnsTerm.isChecked()) {
                btn.setChecked(true);
            }
        });

        // Guard: keep at least 1 Question Type ON (matching LearnOptionsModal.jsx)
        View.OnClickListener keepOneTypeGuard = v -> {
            if (!swTypeFc.isChecked() && !swTypeMc.isChecked() && !swTypeWritten.isChecked()) {
                ((SwitchCompat) v).setChecked(true);
            }
        };
        swTypeFc.setOnClickListener(keepOneTypeGuard);
        swTypeMc.setOnClickListener(keepOneTypeGuard);
        swTypeWritten.setOnClickListener(keepOneTypeGuard);

        final String[] selectedGrading = {optWrittenGrading};
        Runnable syncGradingRadios = () -> {
            rbRelaxed.setChecked("RELAXED".equals(selectedGrading[0]));
            rbModerate.setChecked("MODERATE".equals(selectedGrading[0]));
            rbStrict.setChecked("STRICT".equals(selectedGrading[0]));
        };
        syncGradingRadios.run();

        rowRelaxed.setOnClickListener(v -> {
            selectedGrading[0] = "RELAXED";
            syncGradingRadios.run();
        });
        rowModerate.setOnClickListener(v -> {
            selectedGrading[0] = "MODERATE";
            syncGradingRadios.run();
        });
        rowStrict.setOnClickListener(v -> {
            selectedGrading[0] = "STRICT";
            syncGradingRadios.run();
        });

        final boolean[] handledExplicitAction = {false};

        Runnable commitOptionsInPlace = () -> {
            boolean prevShuffle = optShuffle;
            boolean prevAnsTerm = optAnswerTerm;
            boolean prevAnsDef = optAnswerDef;
            boolean prevFc = optTypeFlashcard;
            boolean prevMc = optTypeMc;
            boolean prevWritten = optTypeWritten;

            optShuffle = swShuffle.isChecked();
            optAutoTts = swTts.isChecked();
            optAnswerTerm = swAnsTerm.isChecked();
            optAnswerDef = swAnsDef.isChecked();
            if (!optAnswerDef && !optAnswerTerm) {
                optAnswerDef = true;
            }
            optTypeFlashcard = swTypeFc.isChecked();
            optTypeMc = swTypeMc.isChecked();
            optTypeWritten = swTypeWritten.isChecked();
            if (!optTypeFlashcard && !optTypeMc && !optTypeWritten) {
                optTypeMc = true;
            }
            optWrittenGrading = selectedGrading[0];
            optRetypeCorrect = swRetype.isChecked();

            boolean typesChanged = (prevFc != optTypeFlashcard)
                    || (prevMc != optTypeMc)
                    || (prevWritten != optTypeWritten);
            boolean shuffleChanged = (prevShuffle != optShuffle);
            boolean promptChanged = (prevAnsTerm != optAnswerTerm) || (prevAnsDef != optAnswerDef);

            if (typesChanged || shuffleChanged || promptChanged) {
                applyOptionsInPlace(typesChanged, shuffleChanged, promptChanged);
            }
        };

        btnWriteMode.setOnClickListener(v -> {
            handledExplicitAction[0] = true;
            boolean changed = optTypeFlashcard || optTypeMc || !optTypeWritten;
            optTypeFlashcard = false;
            optTypeMc = false;
            optTypeWritten = true;
            dialog.dismiss();
            if (changed) {
                applyOptionsInPlace(true, false, false);
            }
        });

        btnRestart.setOnClickListener(v -> {
            handledExplicitAction[0] = true;
            dialog.dismiss();
            beginRestartWithGoalPrompt();
        });

        btnApply.setOnClickListener(v -> {
            handledExplicitAction[0] = true;
            dialog.dismiss();
            commitOptionsInPlace.run();
        });

        dialog.setOnDismissListener(d -> {
            if (!handledExplicitAction[0]) {
                commitOptionsInPlace.run();
            }
        });

        dialog.show();
    }

    // ==================== QUESTION RENDERING & SLIDE TRANSITIONS ====================

    private AssessmentQuestionDto getCurrentQuestion() {
        if (currentIndex < 0 || currentIndex >= allQuestions.size()) return null;
        return allQuestions.get(currentIndex);
    }

    private void showCurrentQuestion(boolean animateFromRight) {
        AssessmentQuestionDto q = getCurrentQuestion();
        if (q == null) {
            showFinalCelebration();
            return;
        }
        questionStartMs = System.currentTimeMillis();
        binding.btnLearnOptions.setVisibility(View.VISIBLE);
        binding.learnSegmentedProgress.setVisibility(View.VISIBLE);
        showTopLevelState(binding.learnQuestionStage);

        binding.learnSegmentedProgress.setProgress(correctCount, totalTarget, progressStateForStreak(currentStreak));

        String type = q.getQuestionType();
        if (TYPE_FLASHCARD.equals(type)) {
            renderFlashcard(q);
        } else if (TYPE_WRITTEN.equals(type)) {
            renderWritten(q);
        } else {
            renderMultipleChoice(q);
        }

        if (animateFromRight) {
            float width = binding.learnQuestionStage.getWidth();
            if (width <= 0) width = getResources().getDisplayMetrics().widthPixels;
            binding.learnQuestionStage.setTranslationX(width);
            binding.learnQuestionStage.setAlpha(0f);
            binding.learnQuestionStage.animate()
                    .translationX(0f)
                    .alpha(1f)
                    .setDuration(240L)
                    .setInterpolator(new DecelerateInterpolator())
                    .withEndAction(() -> isTransitioning = false)
                    .start();
        } else {
            binding.learnQuestionStage.setTranslationX(0f);
            binding.learnQuestionStage.setAlpha(1f);
            isTransitioning = false;
        }

        if (optAutoTts) {
            speakCurrentPrompt();
        }
    }

    private void slideToNextQuestion() {
        if (isTransitioning) return;
        mainHandler.removeCallbacksAndMessages(null);
        currentIndex++;

        boolean reachedEnd = currentIndex >= allQuestions.size();
        boolean reachedRoundBreak = !reachedEnd && roundStudied.size() >= ROUND_SIZE;

        if (reachedEnd || reachedRoundBreak) {
            isTransitioning = false;
            if (reachedEnd) {
                submitPendingAnswers();
                showFinalCelebration();
            } else {
                showRoundSummary();
            }
            return;
        }

        isTransitioning = true;
        float width = binding.learnQuestionStage.getWidth();
        if (width <= 0) width = getResources().getDisplayMetrics().widthPixels;

        binding.learnQuestionStage.animate()
                .translationX(-width)
                .alpha(0f)
                .setDuration(200L)
                .setInterpolator(new AccelerateInterpolator())
                .withEndAction(() -> {
                    if (!isFinishing() && !isDestroyed()) {
                        showCurrentQuestion(true);
                    }
                })
                .start();
    }

    // ==================== MULTIPLE CHOICE ====================
    private boolean mcLocked = false;

    private void renderMultipleChoice(AssessmentQuestionDto q) {
        mcLocked = false;
        showStageQuestionView(binding.layoutLearnMc);

        binding.tvMcPrompt.setText(q.getPrompt());
        binding.tvMcSubtitle.setText("Chọn một đáp án");
        binding.tvMcSubtitle.setTextColor(getColor(R.color.sf_text_secondary));

        binding.btnMcDontKnow.setVisibility(View.VISIBLE);
        binding.btnMcDontKnow.setAlpha(1f);
        binding.btnMcDontKnow.setEnabled(true);
        binding.btnMcContinue.setVisibility(View.GONE);

        LinearLayout[] cards = {binding.btnMcOpt0, binding.btnMcOpt1, binding.btnMcOpt2, binding.btnMcOpt3};
        ImageView[] icons = {binding.ivMcOpt0, binding.ivMcOpt1, binding.ivMcOpt2, binding.ivMcOpt3};
        TextView[] texts = {binding.tvMcOpt0, binding.tvMcOpt1, binding.tvMcOpt2, binding.tvMcOpt3};

        List<String> opts = q.getOptions() != null ? q.getOptions() : Collections.emptyList();
        for (int i = 0; i < 4; i++) {
            if (i < opts.size()) {
                cards[i].setVisibility(View.VISIBLE);
                cards[i].setAlpha(1f);
                cards[i].setBackgroundResource(R.drawable.bg_learn_option_normal);
                icons[i].setVisibility(View.GONE);
                texts[i].setText(opts.get(i));
            } else {
                cards[i].setVisibility(View.GONE);
            }
        }
    }

    private void handleMcChoice(int chosenIndex) {
        if (mcLocked || isTransitioning) return;
        AssessmentQuestionDto q = getCurrentQuestion();
        if (q == null || q.getOptions() == null) return;
        mcLocked = true;

        String expected = q.getExpectedAnswer() != null ? q.getExpectedAnswer() : "";
        String chosenText = (chosenIndex >= 0 && chosenIndex < q.getOptions().size())
                ? q.getOptions().get(chosenIndex)
                : "";
        boolean isCorrect = chosenIndex >= 0 && chosenText.equalsIgnoreCase(expected.trim());

        recordAnswerForSubmit(q, chosenText);
        roundStudied.add(q);

        LinearLayout[] cards = {binding.btnMcOpt0, binding.btnMcOpt1, binding.btnMcOpt2, binding.btnMcOpt3};
        ImageView[] icons = {binding.ivMcOpt0, binding.ivMcOpt1, binding.ivMcOpt2, binding.ivMcOpt3};

        int correctIdx = -1;
        for (int i = 0; i < q.getOptions().size(); i++) {
            if (q.getOptions().get(i).equalsIgnoreCase(expected.trim())) {
                correctIdx = i;
                break;
            }
        }

        if (isCorrect) {
            completedModeKeys.add(modeKey(q));
            onCorrectAnswerEffects();

            if (chosenIndex < cards.length) {
                cards[chosenIndex].setBackgroundResource(R.drawable.bg_learn_correct_solid);
                icons[chosenIndex].setImageResource(R.drawable.ic_check_green);
                icons[chosenIndex].setVisibility(View.VISIBLE);
            }
            for (int i = 0; i < q.getOptions().size(); i++) {
                if (i != chosenIndex) {
                    cards[i].setAlpha(0.45f);
                }
            }
            binding.btnMcDontKnow.setAlpha(0.35f);
            binding.btnMcDontKnow.setEnabled(false);

            String feedbackMsg = currentStreak >= STREAK_10
                    ? "Chuỗi " + currentStreak + " câu đúng!"
                    : ENCOURAGING_MESSAGES[correctCount % ENCOURAGING_MESSAGES.length];
            binding.tvMcSubtitle.setText(feedbackMsg);
            binding.tvMcSubtitle.setTextColor(Color.parseColor("#187F4E"));

            if (optAutoTts && !TextUtils.isEmpty(expected)) {
                mainHandler.postDelayed(() -> speakText(expected, true), 120L);
            }

            mainHandler.postDelayed(() -> {
                if (!isFinishing() && !isDestroyed()) {
                    slideToNextQuestion();
                }
            }, 600L);
        } else {
            if (q.getCardId() != null) missedCardIds.add(q.getCardId());
            missedQuestions.add(q);
            requeueMissedQuestionAhead(q);
            onWrongAnswerEffects();

            for (int i = 0; i < q.getOptions().size(); i++) {
                if (i == chosenIndex) {
                    cards[i].setBackgroundResource(R.drawable.bg_learn_wrong_border);
                    icons[i].setImageResource(R.drawable.ic_close_orange);
                    icons[i].setVisibility(View.VISIBLE);
                } else if (i == correctIdx) {
                    cards[i].setBackgroundResource(R.drawable.bg_learn_correct_dashed);
                    icons[i].setImageResource(R.drawable.ic_check_green);
                    icons[i].setVisibility(View.VISIBLE);
                } else {
                    cards[i].setAlpha(0.45f);
                }
            }
            binding.tvMcSubtitle.setText("Đừng lo, bạn vẫn đang học!");
            binding.tvMcSubtitle.setTextColor(Color.parseColor("#CC4E14"));
            binding.btnMcDontKnow.setVisibility(View.GONE);
            binding.btnMcContinue.setVisibility(View.VISIBLE);

            if (optAutoTts && !TextUtils.isEmpty(expected)) {
                mainHandler.postDelayed(() -> speakText(expected, true), 140L);
            }
        }
    }

    // ==================== FLASHCARD INSIDE LEARN ====================
    private void renderFlashcard(AssessmentQuestionDto q) {
        fcShowingBack = false;
        fcAnimating = false;
        showStageQuestionView(binding.layoutLearnFlashcard);
        binding.cardLearnFc.setRotationY(0f);
        binding.tvFcContent.setText(q.getPrompt());
        binding.tvFcTapHint.setText("Chạm vào thẻ để lật");
    }

    private void flipLearnFlashcard() {
        if (fcAnimating || isTransitioning) return;
        AssessmentQuestionDto q = getCurrentQuestion();
        if (q == null) return;
        fcAnimating = true;

        float scale = getResources().getDisplayMetrics().density;
        binding.cardLearnFc.setCameraDistance(8000 * scale);

        ObjectAnimator out = ObjectAnimator.ofFloat(binding.cardLearnFc, "rotationY", 0f, 90f);
        out.setDuration(140);
        out.addListener(new AnimatorListenerAdapter() {
            @Override
            public void onAnimationEnd(Animator animation) {
                fcShowingBack = !fcShowingBack;
                binding.tvFcContent.setText(fcShowingBack ? q.getExpectedAnswer() : q.getPrompt());
                binding.tvFcTapHint.setText(fcShowingBack ? "Đáp án" : "Chạm vào thẻ để lật");
                binding.cardLearnFc.setRotationY(-90f);
                ObjectAnimator in = ObjectAnimator.ofFloat(binding.cardLearnFc, "rotationY", -90f, 0f);
                in.setDuration(140);
                in.addListener(new AnimatorListenerAdapter() {
                    @Override
                    public void onAnimationEnd(Animator animation) {
                        fcAnimating = false;
                    }
                });
                in.start();
            }
        });
        out.start();
    }

    private void handleFlashcardResult(boolean known) {
        if (isTransitioning) return;
        AssessmentQuestionDto q = getCurrentQuestion();
        if (q == null) return;
        roundStudied.add(q);
        recordAnswerForSubmit(q, known ? q.getExpectedAnswer() : "");
        if (known) {
            completedModeKeys.add(modeKey(q));
            onCorrectAnswerEffects();
        } else {
            if (q.getCardId() != null) missedCardIds.add(q.getCardId());
            missedQuestions.add(q);
            requeueMissedQuestionAhead(q);
            onWrongAnswerEffects();
        }
        slideToNextQuestion();
    }

    // ==================== WRITTEN ====================
    private void renderWritten(AssessmentQuestionDto q) {
        writtenEvaluated = false;
        showStageQuestionView(binding.layoutLearnWritten);

        binding.tvWrittenPrompt.setText(q.getPrompt());
        binding.tvWrittenStatus.setText("Đáp án của bạn");
        binding.tvWrittenStatus.setTextColor(getColor(R.color.sf_text_secondary));
        binding.boxWrittenInput.setVisibility(View.VISIBLE);
        binding.etWrittenAnswer.setText("");
        binding.etWrittenAnswer.setEnabled(true);
        binding.btnWrittenDontKnow.setVisibility(View.VISIBLE);

        binding.boxWrittenWrong.setVisibility(View.GONE);
        binding.boxWrittenCorrect.setVisibility(View.GONE);
        binding.btnWrittenOverride.setVisibility(View.GONE);
        binding.btnWrittenAction.setText("Kiểm tra");
    }

    private void evaluateWritten(boolean dontKnow) {
        if (writtenEvaluated || isTransitioning) return;
        AssessmentQuestionDto q = getCurrentQuestion();
        if (q == null) return;
        writtenEvaluated = true;
        hideKeyboard();

        String userAns = dontKnow ? "" : binding.etWrittenAnswer.getText().toString().trim();
        String expected = q.getExpectedAnswer() != null ? q.getExpectedAnswer().trim() : "";
        boolean isCorrect = !dontKnow && isWrittenMatch(userAns, expected);

        recordAnswerForSubmit(q, userAns);
        roundStudied.add(q);

        binding.boxWrittenInput.setVisibility(View.GONE);

        if (isCorrect) {
            completedModeKeys.add(modeKey(q));
            onCorrectAnswerEffects();

            binding.tvWrittenStatus.setText(currentStreak >= STREAK_10
                    ? "Chuỗi " + currentStreak + " câu đúng!"
                    : "Chính xác!");
            binding.tvWrittenStatus.setTextColor(Color.parseColor("#187F4E"));
            binding.boxWrittenCorrect.setBackgroundResource(R.drawable.bg_learn_correct_solid);
            binding.boxWrittenCorrect.setVisibility(View.VISIBLE);
            binding.tvWrittenCorrectVal.setText(expected);
            binding.btnWrittenAction.setText("Tiếp tục");
            mainHandler.postDelayed(() -> {
                if (!isFinishing() && !isDestroyed()) {
                    slideToNextQuestion();
                }
            }, 560L);
        } else {
            if (q.getCardId() != null) missedCardIds.add(q.getCardId());
            missedQuestions.add(q);
            requeueMissedQuestionAhead(q);
            onWrongAnswerEffects();

            if (dontKnow) {
                binding.tvWrittenStatus.setText("Hãy thử lại câu này sau nhé!");
                binding.tvWrittenStatus.setTextColor(getColor(R.color.sf_text_secondary));
            } else {
                binding.tvWrittenStatus.setText("Chưa chính xác lắm, bạn vẫn đang học!");
                binding.tvWrittenStatus.setTextColor(Color.parseColor("#CC4E14"));
                binding.boxWrittenWrong.setVisibility(View.VISIBLE);
                binding.tvWrittenWrongVal.setText(userAns);
                binding.btnWrittenOverride.setVisibility(View.VISIBLE);
            }
            binding.boxWrittenCorrect.setBackgroundResource(R.drawable.bg_learn_correct_dashed);
            binding.boxWrittenCorrect.setVisibility(View.VISIBLE);
            binding.tvWrittenCorrectVal.setText(expected);
            binding.btnWrittenAction.setText("Tiếp tục");
        }
    }

    private boolean isWrittenMatch(String actual, String expected) {
        if (TextUtils.isEmpty(actual)) return false;
        if ("STRICT".equals(optWrittenGrading)) {
            return actual.trim().equalsIgnoreCase(expected.trim());
        }
        String normA = stripDiacritics(actual).toLowerCase(Locale.ROOT).replaceAll("\\s+", " ").trim();
        String normE = stripDiacritics(expected).toLowerCase(Locale.ROOT).replaceAll("\\s+", " ").trim();
        if (normA.equals(normE)) return true;
        if ("RELAXED".equals(optWrittenGrading)) {
            return normE.contains(normA) && normA.length() >= Math.max(2, normE.length() / 2);
        }
        return false;
    }

    // ==================== ROUND SUMMARY & FINAL CELEBRATION ====================
    private void showRoundSummary() {
        soundPlayer.playRoundComplete();
        submitPendingAnswers();
        binding.viewStreakBottomFire.hideFire();
        binding.learnSegmentedProgress.setVisibility(View.GONE);
        showTopLevelState(binding.layoutLearnSummary);

        int safeTotal = Math.max(1, totalTarget);
        int percent = Math.min(100, Math.round((correctCount * 100f) / safeTotal));

        binding.tvSummaryHeadline.setText("Làm tốt lắm, bạn đang\ntiến bộ vượt bậc.");
        binding.tvSummarySetPercent.setText("Tiến độ học phần: " + percent + "%");
        binding.summarySegmentedProgress.setProgress(correctCount, safeTotal, LearnSegmentedProgressView.STATE_GREEN);
        binding.btnSummaryContinue.setText("Tiếp tục");
        binding.rvLearnSummaryTerms.setAdapter(new RoundSummaryAdapter(new ArrayList<>(roundStudied)));
    }

    private void showFinalCelebration() {
        soundPlayer.playRoundComplete();
        binding.viewStreakBottomFire.hideFire();
        binding.learnSegmentedProgress.setVisibility(View.GONE);
        binding.btnLearnOptions.setVisibility(View.VISIBLE);
        showTopLevelState(binding.layoutLearnFinal);

        binding.learnConfettiOverlay.setVisibility(View.VISIBLE);
        binding.learnConfettiOverlay.play();
    }

    private void recordAnswerForSubmit(AssessmentQuestionDto q, String userAnswer) {
        if (q.getCardId() == null) return;
        int elapsed = (int) Math.max(200L, System.currentTimeMillis() - questionStartMs);
        String qType = TYPE_FLASHCARD.equals(q.getQuestionType()) ? TYPE_MC : q.getQuestionType();
        pendingSubmitAnswers.add(new SubmitTestRequestDto.AnswerItem(
                q.getCardId(), qType, userAnswer, q.getExpectedAnswer(), elapsed
        ));
    }

    private void submitPendingAnswers() {
        if (setId <= 0 || pendingSubmitAnswers.isEmpty()) return;
        int durationSec = (int) Math.max(1, (System.currentTimeMillis() - sessionStartMs) / 1000L);
        String promptSide = getPromptSideParam();
        SubmitTestRequestDto req = new SubmitTestRequestDto(
                setId, "ADAPTIVE_LEARN", promptSide, durationSec, shareToken,
                new ArrayList<>(pendingSubmitAnswers)
        );
        pendingSubmitAnswers.clear();

        RetrofitClient.getInstance(this).getAssessmentApi().submitTest(req)
                .enqueue(new Callback<ApiResponse<SubmitTestResponseDto>>() {
                    @Override
                    public void onResponse(@NonNull Call<ApiResponse<SubmitTestResponseDto>> call,
                                           @NonNull Response<ApiResponse<SubmitTestResponseDto>> response) {
                        // Synced silently in background
                    }

                    @Override
                    public void onFailure(@NonNull Call<ApiResponse<SubmitTestResponseDto>> call,
                                          @NonNull Throwable t) {
                        // Silent fallback
                    }
                });
    }

    private void showTopLevelState(View target) {
        binding.layoutLearnLoading.setVisibility(target == binding.layoutLearnLoading ? View.VISIBLE : View.GONE);
        binding.learnQuestionStage.setVisibility(target == binding.learnQuestionStage ? View.VISIBLE : View.GONE);
        binding.layoutLearnSummary.setVisibility(target == binding.layoutLearnSummary ? View.VISIBLE : View.GONE);
        binding.layoutLearnFinal.setVisibility(target == binding.layoutLearnFinal ? View.VISIBLE : View.GONE);
    }

    private void showStageQuestionView(View target) {
        binding.layoutLearnMc.setVisibility(target == binding.layoutLearnMc ? View.VISIBLE : View.GONE);
        binding.layoutLearnFlashcard.setVisibility(target == binding.layoutLearnFlashcard ? View.VISIBLE : View.GONE);
        binding.layoutLearnWritten.setVisibility(target == binding.layoutLearnWritten ? View.VISIBLE : View.GONE);
    }

    private void speakCurrentPrompt() {
        AssessmentQuestionDto q = getCurrentQuestion();
        if (q != null) {
            speakText(q.getPrompt(), false);
        }
    }

    private void speakText(String text, boolean isExpectedSide) {
        if (TextUtils.isEmpty(text)) return;
        String termLang = setDetail != null ? setDetail.getTermLang() : "en";
        String defLang = setDetail != null ? setDetail.getDefLang() : "vi";
        boolean answerWithTerm = (optAnswerTerm && !optAnswerDef);
        String lang = isExpectedSide
                ? (answerWithTerm ? termLang : defLang)
                : (answerWithTerm ? defLang : termLang);
        ttsHelper.speak(text, lang);
    }

    private void hideKeyboard() {
        View focus = getCurrentFocus();
        if (focus != null) {
            InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
            if (imm != null) {
                imm.hideSoftInputFromWindow(focus.getWindowToken(), 0);
            }
        }
    }

    private static String stripDiacritics(String input) {
        if (input == null) return "";
        String norm = Normalizer.normalize(input, Normalizer.Form.NFD);
        return norm.replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'D');
    }

    @Override
    protected void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        effectHandler.removeCallbacksAndMessages(null);
        if (ttsHelper != null) {
            ttsHelper.shutdown();
        }
        if (soundPlayer != null) {
            soundPlayer.release();
        }
        super.onDestroy();
    }

    private class RoundSummaryAdapter extends RecyclerView.Adapter<RoundSummaryAdapter.VH> {
        private final List<AssessmentQuestionDto> items;

        RoundSummaryAdapter(List<AssessmentQuestionDto> items) {
            this.items = items;
        }

        @NonNull
        @Override
        public VH onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
            View v = LayoutInflater.from(parent.getContext())
                    .inflate(R.layout.item_learn_summary_term, parent, false);
            return new VH(v);
        }

        @Override
        public void onBindViewHolder(@NonNull VH holder, int position) {
            AssessmentQuestionDto item = items.get(position);
            holder.tvPrompt.setText(item.getPrompt());
            holder.tvAnswer.setText(item.getExpectedAnswer());
            holder.btnSpeak.setOnClickListener(v -> speakText(item.getPrompt(), false));

            boolean starred = item.getCardId() != null && starredCardIds.contains(item.getCardId());
            holder.btnStar.setImageResource(starred ? R.drawable.ic_star_filled : R.drawable.ic_star_outline);
            holder.btnStar.setOnClickListener(v -> {
                if (item.getCardId() == null) return;
                if (starredCardIds.contains(item.getCardId())) {
                    starredCardIds.remove(item.getCardId());
                    holder.btnStar.setImageResource(R.drawable.ic_star_outline);
                } else {
                    starredCardIds.add(item.getCardId());
                    holder.btnStar.setImageResource(R.drawable.ic_star_filled);
                }
            });
        }

        @Override
        public int getItemCount() {
            return items.size();
        }

        class VH extends RecyclerView.ViewHolder {
            final TextView tvPrompt;
            final TextView tvAnswer;
            final ImageButton btnSpeak;
            final ImageButton btnStar;

            VH(@NonNull View itemView) {
                super(itemView);
                tvPrompt = itemView.findViewById(R.id.tv_summary_term_prompt);
                tvAnswer = itemView.findViewById(R.id.tv_summary_term_answer);
                btnSpeak = itemView.findViewById(R.id.btn_summary_term_speak);
                btnStar = itemView.findViewById(R.id.btn_summary_term_star);
            }
        }
    }
}
