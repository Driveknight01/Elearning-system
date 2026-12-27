package com.elearning.smartflash.ui.study;

import android.content.Intent;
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
import android.widget.ImageView;
import android.widget.RelativeLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.appcompat.widget.SwitchCompat;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import com.elearning.smartflash.R;
import com.elearning.smartflash.data.remote.api.RetrofitClient;
import com.elearning.smartflash.data.remote.dto.ApiResponse;
import com.elearning.smartflash.data.remote.dto.FlashcardItemDto;
import com.elearning.smartflash.data.remote.dto.FlashcardSetDetailDto;
import com.elearning.smartflash.data.remote.dto.LeaderboardResponseDto;
import com.elearning.smartflash.data.remote.dto.SubmitGameScoreRequestDto;
import com.elearning.smartflash.data.remote.dto.SubmitGameScoreResponseDto;
import com.elearning.smartflash.databinding.ActivityGameBlocksBinding;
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
import java.util.List;
import java.util.Locale;
import java.util.Random;
import java.util.Set;

import retrofit2.Call;
import retrofit2.Callback;
import retrofit2.Response;

/**
 * Quizlet-style Q-Blocks 8x8 Minigame Activity aligned with Web {@code BlocksGamePage}
 * and mobile reference screenshots (Images 6-13 + Result Screen).
 * Placing all 3 blocks triggers the Question Sheet sliding UP from the bottom edge.
 */
public class GameBlocksActivity extends AppCompatActivity {

    public static final String EXTRA_SET_ID = "extra_set_id";
    public static final String EXTRA_SHARE_TOKEN = "extra_share_token";
    public static final String EXTRA_SET_DETAIL_JSON = "extra_set_detail_json";

    private ActivityGameBlocksBinding binding;
    private TtsHelper ttsHelper;
    private SoundEffectPlayer soundPlayer;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Random random = new Random();

    private long setId = -1L;
    private String shareToken;
    private FlashcardSetDetailDto setDetail;

    // Options
    private boolean optWritten = false;
    private boolean optMc = true;
    private boolean optAnswerDef = true;
    private boolean optAnswerTerm = true;
    private String optGrading = "MODERATE"; // RELAXED, MODERATE, STRICT
    private boolean optTts = false;
    private boolean optSound = true;

    private enum Phase { READY, PLAYING, FINISHED }
    private Phase phase = Phase.READY;

    private int score = 0;
    private int bestScore = 0;
    private int linesCleared = 0;
    private int mistakesCount = 0;
    private long gameStartMs = 0L;
    private final Set<Long> wrongCardIds = new HashSet<>();
    private final List<LeaderboardResponseDto.Entry> cachedLeaderboard = new ArrayList<>();

    // Current question shown in bottom-up sheet
    private final List<FlashcardItemDto> playableCards = new ArrayList<>();
    private final List<FlashcardItemDto> questionBag = new ArrayList<>();
    private BlocksQuestion currentQuestion;
    private boolean questionLocked = false;
    private boolean questionVisible = false;

    private static final class BlocksQuestion {
        final long cardId;
        final boolean isWritten;
        final boolean promptIsTerm;
        final String prompt;
        final String expected;
        final List<String> choices;

        BlocksQuestion(long cardId, boolean isWritten, boolean promptIsTerm,
                       String prompt, String expected, List<String> choices) {
            this.cardId = cardId;
            this.isWritten = isWritten;
            this.promptIsTerm = promptIsTerm;
            this.prompt = prompt;
            this.expected = expected;
            this.choices = choices;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        ThemeManager.applySavedTheme(this);
        super.onCreate(savedInstanceState);
        binding = ActivityGameBlocksBinding.inflate(getLayoutInflater());
        setContentView(binding.getRoot());

        ttsHelper = new TtsHelper();
        ttsHelper.init(this, null);
        soundPlayer = new SoundEffectPlayer();

        parseExtras();
        setupControls();
        showPhase(Phase.READY);
    }

    private void parseExtras() {
        setId = getIntent().getLongExtra(EXTRA_SET_ID, -1L);
        shareToken = getIntent().getStringExtra(EXTRA_SHARE_TOKEN);
        String json = getIntent().getStringExtra(EXTRA_SET_DETAIL_JSON);
        if (!TextUtils.isEmpty(json)) {
            setDetail = new Gson().fromJson(json, FlashcardSetDetailDto.class);
        }
        if (setId <= 0 && setDetail != null && setDetail.getId() != null) {
            setId = setDetail.getId();
        }
        playableCards.clear();
        if (setDetail != null && setDetail.getCards() != null) {
            for (FlashcardItemDto c : setDetail.getCards()) {
                if (!TextUtils.isEmpty(c.getTerm()) && !TextUtils.isEmpty(c.getDefinition())) {
                    playableCards.add(c);
                }
            }
        }
    }

    private void setupControls() {
        binding.btnBlocksClose.setOnClickListener(v -> finish());
        binding.btnBlocksPlay.setOnClickListener(v -> startBlocksGame());
        binding.btnBlocksPlayAgain.setOnClickListener(v -> startBlocksGame());

        binding.btnBlocksReadyOptions.setOnClickListener(v -> openOptionsSheet());
        binding.btnBlocksOptions.setOnClickListener(v -> openOptionsSheet());
        binding.btnBlocksReadyHelp.setOnClickListener(v -> showHowToPlayDialog());

        binding.btnBlocksSound.setOnClickListener(v -> {
            optSound = !optSound;
            binding.btnBlocksSound.setAlpha(optSound ? 1f : 0.45f);
        });

        binding.blocksBoardView.setOnBlocksListener(new BlocksBoardView.OnBlocksListener() {
            @Override
            public void onPiecePlaced(int cellsCount, int clearedLinesCount, int remainingPiecesCount) {
                int gained = cellsCount * 10 + clearedLinesCount * 80;
                linesCleared += clearedLinesCount;
                addScore(gained);

                if (optSound) {
                    if (clearedLinesCount > 0) soundPlayer.playBlockLineClear();
                    else soundPlayer.playBlockPlace();
                }
            }

            @Override
            public void onAllThreePiecesPlaced() {
                mainHandler.postDelayed(() -> {
                    if (!isFinishing() && !isDestroyed() && phase == Phase.PLAYING) {
                        showQuestionSheetFromBottom();
                    }
                }, 220L);
            }

            @Override
            public void onNoMoreMoves() {
                mainHandler.postDelayed(() -> {
                    if (!isFinishing() && !isDestroyed() && phase == Phase.PLAYING) {
                        finishBlocksGame();
                    }
                }, 320L);
            }
        });

        // Question sheet MC choices
        RelativeLayout[] optCards = {
                binding.btnBlocksOpt0, binding.btnBlocksOpt1, binding.btnBlocksOpt2, binding.btnBlocksOpt3
        };
        for (int i = 0; i < optCards.length; i++) {
            final int idx = i;
            optCards[i].setOnClickListener(v -> handleMcSelection(idx));
        }

        binding.btnBlocksQSpeak.setOnClickListener(v -> speakCurrentQuestion());
        binding.btnBlocksQDontKnow.setOnClickListener(v -> {
            if (currentQuestion == null) return;
            if (currentQuestion.isWritten) {
                if (!questionLocked) evaluateWritten(true);
                else nextQuestionAfterWrong();
            } else {
                handleMcSelection(-1);
            }
        });

        binding.btnBlocksQContinue.setOnClickListener(v -> nextQuestionAfterWrong());
        binding.etBlocksWritten.setOnEditorActionListener((v, actionId, event) -> {
            if (actionId == EditorInfo.IME_ACTION_DONE && currentQuestion != null && currentQuestion.isWritten) {
                if (!questionLocked) evaluateWritten(false);
                else nextQuestionAfterWrong();
                return true;
            }
            return false;
        });

        // Result Screen actions (matching reference screenshot)
        binding.btnBlocksShareScore.setOnClickListener(v -> {
            String title = setDetail != null && !TextUtils.isEmpty(setDetail.getTitle())
                    ? setDetail.getTitle() : "SmartFlash";
            Intent sendIntent = new Intent(Intent.ACTION_SEND);
            sendIntent.setType("text/plain");
            sendIntent.putExtra(Intent.EXTRA_TEXT,
                    "Mình vừa đạt " + score + " điểm trong trò chơi Khối hộp \"" + title + "\"!");
            startActivity(Intent.createChooser(sendIntent, "Chia sẻ điểm số"));
        });

        binding.btnBlocksPracticeLearn.setOnClickListener(v -> {
            Intent intent = new Intent(this, AdaptiveLearnActivity.class);
            if (setId > 0) intent.putExtra(AdaptiveLearnActivity.EXTRA_SET_ID, setId);
            intent.putExtra(AdaptiveLearnActivity.EXTRA_SHARE_TOKEN, shareToken);
            intent.putExtra(AdaptiveLearnActivity.EXTRA_SET_DETAIL_JSON, new Gson().toJson(setDetail));
            startActivity(intent);
            finish();
        });

        binding.btnBlocksViewLeaderboard.setOnClickListener(v -> showLeaderboardSheet());
    }

    private void showPhase(Phase next) {
        this.phase = next;
        binding.layoutBlocksReady.setVisibility(next == Phase.READY ? View.VISIBLE : View.GONE);
        binding.layoutBlocksPlayContainer.setVisibility(next == Phase.PLAYING ? View.VISIBLE : View.GONE);
        binding.layoutBlocksResult.setVisibility(next == Phase.FINISHED ? View.VISIBLE : View.GONE);

        int playTopVis = (next == Phase.PLAYING) ? View.VISIBLE : View.GONE;
        binding.btnBlocksSound.setVisibility(playTopVis);
        binding.btnBlocksOptions.setVisibility(playTopVis);
    }

    private void startBlocksGame() {
        if (playableCards.size() < 2) {
            Toast.makeText(this, "Bộ thẻ cần ít nhất 2 thẻ để chơi Khối hộp", Toast.LENGTH_SHORT).show();
            return;
        }
        mainHandler.removeCallbacksAndMessages(null);
        binding.blocksConfettiOverlay.stop();

        score = 0;
        linesCleared = 0;
        mistakesCount = 0;
        wrongCardIds.clear();
        questionBag.clear();
        questionVisible = false;
        gameStartMs = System.currentTimeMillis();

        updateScoreViews();
        binding.layoutBlocksQuestionSheet.setVisibility(View.GONE);
        binding.blocksBoardView.resetBoard();
        showPhase(Phase.PLAYING);
    }

    private void addScore(int delta) {
        score += delta;
        if (score > bestScore) bestScore = score;
        updateScoreViews();
    }

    private void updateScoreViews() {
        String s = String.valueOf(score);
        String b = String.valueOf(bestScore);
        binding.tvBlocksScore.setText(s);
        binding.tvBlocksBest.setText(b);
        binding.tvBlocksQScore.setText(s);
        binding.tvBlocksQBest.setText(b);
    }

    // ==================== BOTTOM-UP QUESTION SHEET ====================

    private void showQuestionSheetFromBottom() {
        questionVisible = true;
        renderNextQuestion();

        View sheet = binding.layoutBlocksQuestionSheet;
        sheet.setVisibility(View.VISIBLE);
        sheet.post(() -> {
            float h = binding.layoutBlocksPlayContainer.getHeight();
            if (h <= 0) h = getResources().getDisplayMetrics().heightPixels;
            sheet.setTranslationY(h);
            sheet.animate()
                    .translationY(0f)
                    .setDuration(320L)
                    .setInterpolator(new DecelerateInterpolator())
                    .start();
        });
    }

    private void hideQuestionSheetToBottom(Runnable onHidden) {
        hideKeyboard();
        View sheet = binding.layoutBlocksQuestionSheet;
        float h = binding.layoutBlocksPlayContainer.getHeight();
        if (h <= 0) h = getResources().getDisplayMetrics().heightPixels;

        sheet.animate()
                .translationY(h)
                .setDuration(260L)
                .setInterpolator(new AccelerateInterpolator())
                .withEndAction(() -> {
                    sheet.setVisibility(View.GONE);
                    sheet.setTranslationY(0f);
                    questionVisible = false;
                    if (onHidden != null) onHidden.run();
                })
                .start();
    }

    private BlocksQuestion buildNextQuestion() {
        if (questionBag.isEmpty()) {
            questionBag.addAll(playableCards);
            Collections.shuffle(questionBag);
        }
        FlashcardItemDto card = questionBag.remove(0);

        boolean isWritten;
        if (optWritten && optMc) {
            isWritten = random.nextBoolean();
        } else {
            isWritten = optWritten;
        }

        boolean promptIsTerm;
        if (optAnswerDef && optAnswerTerm) {
            promptIsTerm = random.nextBoolean();
        } else {
            promptIsTerm = optAnswerDef;
        }

        String prompt = promptIsTerm ? card.getTerm() : card.getDefinition();
        String expected = promptIsTerm ? card.getDefinition() : card.getTerm();

        List<String> choices = new ArrayList<>();
        if (!isWritten) {
            choices.add(expected);
            List<FlashcardItemDto> others = new ArrayList<>(playableCards);
            Collections.shuffle(others);
            for (FlashcardItemDto o : others) {
                if (choices.size() >= 4) break;
                String candidate = promptIsTerm ? o.getDefinition() : o.getTerm();
                if (!TextUtils.isEmpty(candidate) && !candidate.equalsIgnoreCase(expected) && !choices.contains(candidate)) {
                    choices.add(candidate);
                }
            }
            Collections.shuffle(choices);
        }

        long cid = card.getId() != null ? card.getId() : 0L;
        return new BlocksQuestion(cid, isWritten, promptIsTerm, prompt, expected, choices);
    }

    private void renderNextQuestion() {
        questionLocked = false;
        currentQuestion = buildNextQuestion();

        binding.tvBlocksQPrompt.setText(currentQuestion.prompt);
        binding.btnBlocksQContinue.setVisibility(View.GONE);
        binding.btnBlocksQDontKnow.setVisibility(View.VISIBLE);
        binding.btnBlocksQDontKnow.setAlpha(1f);
        binding.btnBlocksQDontKnow.setEnabled(true);

        if (currentQuestion.isWritten) {
            binding.layoutBlocksQMc.setVisibility(View.GONE);
            binding.layoutBlocksQWritten.setVisibility(View.VISIBLE);
            binding.etBlocksWritten.setText("");
            binding.etBlocksWritten.setEnabled(true);
            binding.tvBlocksWrittenFeedback.setVisibility(View.GONE);
            binding.btnBlocksQDontKnow.setText("Kiểm tra / Không biết");
        } else {
            binding.layoutBlocksQWritten.setVisibility(View.GONE);
            binding.layoutBlocksQMc.setVisibility(View.VISIBLE);
            binding.btnBlocksQDontKnow.setText("Không biết");

            RelativeLayout[] cards = {
                    binding.btnBlocksOpt0, binding.btnBlocksOpt1, binding.btnBlocksOpt2, binding.btnBlocksOpt3
            };
            TextView[] texts = {
                    binding.tvBlocksOpt0, binding.tvBlocksOpt1, binding.tvBlocksOpt2, binding.tvBlocksOpt3
            };
            ImageView[] icons = {
                    binding.ivBlocksOpt0, binding.ivBlocksOpt1, binding.ivBlocksOpt2, binding.ivBlocksOpt3
            };

            for (int i = 0; i < 4; i++) {
                if (i < currentQuestion.choices.size()) {
                    cards[i].setVisibility(View.VISIBLE);
                    cards[i].setAlpha(1f);
                    cards[i].setBackgroundResource(R.drawable.bg_learn_option_normal);
                    icons[i].setVisibility(View.GONE);
                    texts[i].setText(currentQuestion.choices.get(i));
                } else {
                    cards[i].setVisibility(View.GONE);
                }
            }
        }

        if (optTts) {
            speakCurrentQuestion();
        }
    }

    private void handleMcSelection(int chosenIdx) {
        if (questionLocked || currentQuestion == null) return;
        questionLocked = true;

        String expected = currentQuestion.expected;
        String chosen = (chosenIdx >= 0 && chosenIdx < currentQuestion.choices.size())
                ? currentQuestion.choices.get(chosenIdx)
                : "";
        boolean isCorrect = chosenIdx >= 0 && chosen.equalsIgnoreCase(expected.trim());

        RelativeLayout[] cards = {
                binding.btnBlocksOpt0, binding.btnBlocksOpt1, binding.btnBlocksOpt2, binding.btnBlocksOpt3
        };
        ImageView[] icons = {
                binding.ivBlocksOpt0, binding.ivBlocksOpt1, binding.ivBlocksOpt2, binding.ivBlocksOpt3
        };

        int correctIdx = -1;
        for (int i = 0; i < currentQuestion.choices.size(); i++) {
            if (currentQuestion.choices.get(i).equalsIgnoreCase(expected.trim())) {
                correctIdx = i;
                break;
            }
        }

        if (isCorrect) {
            if (optSound) soundPlayer.playCorrect();
            addScore(100);
            if (chosenIdx < cards.length) {
                cards[chosenIdx].setBackgroundResource(R.drawable.bg_learn_correct_solid);
                icons[chosenIdx].setImageResource(R.drawable.ic_check_green);
                icons[chosenIdx].setVisibility(View.VISIBLE);
            }
            for (int i = 0; i < currentQuestion.choices.size(); i++) {
                if (i != chosenIdx) cards[i].setAlpha(0.45f);
            }
            binding.btnBlocksQDontKnow.setAlpha(0.35f);
            binding.btnBlocksQDontKnow.setEnabled(false);

            mainHandler.postDelayed(() -> {
                if (!isFinishing() && !isDestroyed()) {
                    hideQuestionSheetToBottom(() -> binding.blocksBoardView.spawnThreePieces());
                }
            }, 520L);
        } else {
            if (optSound) soundPlayer.playIncorrect();
            mistakesCount++;
            if (currentQuestion.cardId > 0) wrongCardIds.add(currentQuestion.cardId);

            for (int i = 0; i < currentQuestion.choices.size(); i++) {
                if (i == chosenIdx) {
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
            binding.btnBlocksQDontKnow.setVisibility(View.GONE);
            binding.btnBlocksQContinue.setVisibility(View.VISIBLE);
        }
    }

    private void evaluateWritten(boolean skipIfEmpty) {
        if (questionLocked || currentQuestion == null) return;
        String input = binding.etBlocksWritten.getText().toString().trim();
        if (skipIfEmpty && TextUtils.isEmpty(input)) {
            if (optSound) soundPlayer.playIncorrect();
            questionLocked = true;
            mistakesCount++;
            if (currentQuestion.cardId > 0) wrongCardIds.add(currentQuestion.cardId);
            binding.etBlocksWritten.setEnabled(false);
            binding.tvBlocksWrittenFeedback.setText("Đáp án đúng: " + currentQuestion.expected);
            binding.tvBlocksWrittenFeedback.setTextColor(getColor(R.color.quizlet_amber_dark));
            binding.tvBlocksWrittenFeedback.setVisibility(View.VISIBLE);
            binding.btnBlocksQDontKnow.setVisibility(View.GONE);
            binding.btnBlocksQContinue.setVisibility(View.VISIBLE);
            return;
        }

        questionLocked = true;
        hideKeyboard();
        binding.etBlocksWritten.setEnabled(false);
        boolean isCorrect = isWrittenMatch(input, currentQuestion.expected);

        if (isCorrect) {
            if (optSound) soundPlayer.playCorrect();
            addScore(100);
            binding.tvBlocksWrittenFeedback.setText("Chính xác! +100 điểm");
            binding.tvBlocksWrittenFeedback.setTextColor(getColor(R.color.quizlet_green));
            binding.tvBlocksWrittenFeedback.setVisibility(View.VISIBLE);
            mainHandler.postDelayed(() -> {
                if (!isFinishing() && !isDestroyed()) {
                    hideQuestionSheetToBottom(() -> binding.blocksBoardView.spawnThreePieces());
                }
            }, 520L);
        } else {
            if (optSound) soundPlayer.playIncorrect();
            mistakesCount++;
            if (currentQuestion.cardId > 0) wrongCardIds.add(currentQuestion.cardId);
            binding.tvBlocksWrittenFeedback.setText("Chưa đúng. Đáp án: " + currentQuestion.expected);
            binding.tvBlocksWrittenFeedback.setTextColor(getColor(R.color.quizlet_amber_dark));
            binding.tvBlocksWrittenFeedback.setVisibility(View.VISIBLE);
            binding.btnBlocksQDontKnow.setVisibility(View.GONE);
            binding.btnBlocksQContinue.setVisibility(View.VISIBLE);
        }
    }

    private void nextQuestionAfterWrong() {
        renderNextQuestion();
    }

    private boolean isWrittenMatch(String actual, String expected) {
        if (TextUtils.isEmpty(actual)) return false;
        if ("STRICT".equals(optGrading)) {
            return actual.trim().equalsIgnoreCase(expected.trim());
        }
        String a = stripDiacritics(actual).toLowerCase(Locale.ROOT).replaceAll("\\s+", " ").trim();
        String e = stripDiacritics(expected).toLowerCase(Locale.ROOT).replaceAll("\\s+", " ").trim();
        if (a.equals(e)) return true;
        if ("RELAXED".equals(optGrading)) {
            return e.contains(a) && a.length() >= Math.max(2, e.length() / 2);
        }
        return false;
    }

    // ==================== OPTIONS & HOW TO PLAY ====================

    private void openOptionsSheet() {
        BottomSheetDialog dialog = new BottomSheetDialog(this);
        View sheet = LayoutInflater.from(this).inflate(R.layout.bottom_sheet_blocks_options, null);
        dialog.setContentView(sheet);

        View btnClose = sheet.findViewById(R.id.btn_blocks_opt_close);
        View headerQTypes = sheet.findViewById(R.id.header_blocks_qtypes);
        View groupQTypes = sheet.findViewById(R.id.group_blocks_qtypes);
        ImageView ivQArrow = sheet.findViewById(R.id.iv_blocks_qtypes_arrow);

        View headerAnsWith = sheet.findViewById(R.id.header_blocks_answer_with);
        View groupAnsWith = sheet.findViewById(R.id.group_blocks_answer_with);
        ImageView ivAnsArrow = sheet.findViewById(R.id.iv_blocks_answer_arrow);

        SwitchCompat swWritten = sheet.findViewById(R.id.sw_blocks_written);
        SwitchCompat swMc = sheet.findViewById(R.id.sw_blocks_mc);
        SwitchCompat swAnsDef = sheet.findViewById(R.id.sw_blocks_ans_def);
        SwitchCompat swAnsTerm = sheet.findViewById(R.id.sw_blocks_ans_term);
        TextView btnGrading = sheet.findViewById(R.id.btn_blocks_grading_cycle);
        SwitchCompat swTts = sheet.findViewById(R.id.sw_blocks_tts);
        SwitchCompat swSound = sheet.findViewById(R.id.sw_blocks_sound);
        MaterialButton btnSave = sheet.findViewById(R.id.btn_blocks_opt_save);
        View btnCancel = sheet.findViewById(R.id.btn_blocks_opt_cancel);

        swWritten.setChecked(optWritten);
        swMc.setChecked(optMc);
        swAnsDef.setChecked(optAnswerDef);
        swAnsTerm.setChecked(optAnswerTerm);
        swTts.setChecked(optTts);
        swSound.setChecked(optSound);

        final String[] draftGrading = {optGrading};
        Runnable refreshGradingLabel = () -> {
            if ("STRICT".equals(draftGrading[0])) btnGrading.setText("Chặt chẽ");
            else if ("RELAXED".equals(draftGrading[0])) btnGrading.setText("Linh hoạt");
            else btnGrading.setText("Vừa phải");
        };
        refreshGradingLabel.run();

        btnGrading.setOnClickListener(v -> {
            if ("MODERATE".equals(draftGrading[0])) draftGrading[0] = "STRICT";
            else if ("STRICT".equals(draftGrading[0])) draftGrading[0] = "RELAXED";
            else draftGrading[0] = "MODERATE";
            refreshGradingLabel.run();
        });

        headerQTypes.setOnClickListener(v -> {
            boolean show = groupQTypes.getVisibility() != View.VISIBLE;
            groupQTypes.setVisibility(show ? View.VISIBLE : View.GONE);
            ivQArrow.setRotation(show ? 90f : 0f);
        });
        headerAnsWith.setOnClickListener(v -> {
            boolean show = groupAnsWith.getVisibility() != View.VISIBLE;
            groupAnsWith.setVisibility(show ? View.VISIBLE : View.GONE);
            ivAnsArrow.setRotation(show ? 90f : 0f);
        });

        swWritten.setOnCheckedChangeListener((b, c) -> {
            if (!c && !swMc.isChecked()) b.setChecked(true);
        });
        swMc.setOnCheckedChangeListener((b, c) -> {
            if (!c && !swWritten.isChecked()) b.setChecked(true);
        });
        swAnsDef.setOnCheckedChangeListener((b, c) -> {
            if (!c && !swAnsTerm.isChecked()) b.setChecked(true);
        });
        swAnsTerm.setOnCheckedChangeListener((b, c) -> {
            if (!c && !swAnsDef.isChecked()) b.setChecked(true);
        });

        btnClose.setOnClickListener(v -> dialog.dismiss());
        btnCancel.setOnClickListener(v -> dialog.dismiss());

        btnSave.setOnClickListener(v -> {
            optWritten = swWritten.isChecked();
            optMc = swMc.isChecked();
            optAnswerDef = swAnsDef.isChecked();
            optAnswerTerm = swAnsTerm.isChecked();
            optGrading = draftGrading[0];
            optTts = swTts.isChecked();
            optSound = swSound.isChecked();
            binding.btnBlocksSound.setAlpha(optSound ? 1f : 0.45f);
            dialog.dismiss();

            if (phase == Phase.PLAYING && questionVisible && !questionLocked) {
                renderNextQuestion();
            }
        });

        dialog.show();
    }

    private void showHowToPlayDialog() {
        new AlertDialog.Builder(this)
                .setTitle("Cách chơi Khối hộp")
                .setMessage("1. Kéo thả 3 khối gạch từ khay dưới lên lưới 8×8.\n\n"
                        + "2. Xếp kín 1 hàng ngang hoặc 1 cột dọc để xóa khối và cộng thêm 80 điểm.\n\n"
                        + "3. Khi xếp hết 3 khối, trả lời đúng 1 câu hỏi để nhận 3 khối mới và +100 điểm!")
                .setPositiveButton("Đã hiểu", null)
                .show();
    }

    // ==================== GAME OVER & LEADERBOARD ====================

    private void finishBlocksGame() {
        if (optSound) soundPlayer.playRoundComplete();
        hideQuestionSheetToBottom(null);
        showPhase(Phase.FINISHED);

        boolean isNewBest = score > 0 && score >= bestScore;
        binding.tvBlocksResultHeadline.setText(isNewBest ? "Kỷ lục mới!" : "Hoàn thành!");
        binding.tvBlocksResultScore.setText(score + " điểm");
        binding.tvBlocksResultSub.setText(isNewBest
                ? "Kỷ lục cá nhân mới! (Đã xóa " + linesCleared + " hàng/cột)"
                : "Kỷ lục tốt nhất: " + bestScore + " điểm");

        if (score > 0) {
            binding.blocksConfettiOverlay.setVisibility(View.VISIBLE);
            binding.blocksConfettiOverlay.play();
        }

        int durationMs = (int) Math.max(1000L, System.currentTimeMillis() - gameStartMs);
        submitAndLoadLeaderboard(durationMs);
    }

    private void showLeaderboardSheet() {
        BottomSheetDialog dialog = new BottomSheetDialog(this);
        View sheet = LayoutInflater.from(this).inflate(R.layout.bottom_sheet_leaderboard, null);
        dialog.setContentView(sheet);

        RecyclerView rv = sheet.findViewById(R.id.rv_sheet_leaderboard);
        TextView tvEmpty = sheet.findViewById(R.id.tv_sheet_lb_empty);
        rv.setLayoutManager(new LinearLayoutManager(this));

        if (!cachedLeaderboard.isEmpty()) {
            tvEmpty.setVisibility(View.GONE);
            rv.setVisibility(View.VISIBLE);
            rv.setAdapter(new LeaderboardAdapter(cachedLeaderboard));
        } else {
            rv.setVisibility(View.GONE);
            tvEmpty.setVisibility(View.VISIBLE);
        }
        dialog.show();
    }

    private void submitAndLoadLeaderboard(int timeMs) {
        if (setId <= 0) return;
        SubmitGameScoreRequestDto req = new SubmitGameScoreRequestDto(
                setId, "BLOCKS", score, timeMs, mistakesCount, new ArrayList<>(wrongCardIds), shareToken
        );
        RetrofitClient.getInstance(this).getGameApi().submitScore(req)
                .enqueue(new Callback<ApiResponse<SubmitGameScoreResponseDto>>() {
                    @Override
                    public void onResponse(@NonNull Call<ApiResponse<SubmitGameScoreResponseDto>> call,
                                           @NonNull Response<ApiResponse<SubmitGameScoreResponseDto>> response) {
                        if (response.isSuccessful() && response.body() != null
                                && response.body().getData() != null
                                && response.body().getData().isPersonalBest()) {
                            binding.tvBlocksResultHeadline.setText("Kỷ lục mới!");
                            binding.tvBlocksResultSub.setText("Kỷ lục cá nhân mới!");
                        }
                        loadLeaderboard();
                    }

                    @Override
                    public void onFailure(@NonNull Call<ApiResponse<SubmitGameScoreResponseDto>> call,
                                          @NonNull Throwable t) {
                        loadLeaderboard();
                    }
                });
    }

    private void loadLeaderboard() {
        RetrofitClient.getInstance(this).getGameApi()
                .getLeaderboard(setId, "BLOCKS", 10, shareToken)
                .enqueue(new Callback<ApiResponse<LeaderboardResponseDto>>() {
                    @Override
                    public void onResponse(@NonNull Call<ApiResponse<LeaderboardResponseDto>> call,
                                           @NonNull Response<ApiResponse<LeaderboardResponseDto>> response) {
                        if (isFinishing() || isDestroyed()) return;
                        cachedLeaderboard.clear();
                        if (response.isSuccessful() && response.body() != null
                                && response.body().getData() != null
                                && response.body().getData().getEntries() != null) {
                            cachedLeaderboard.addAll(response.body().getData().getEntries());
                        }
                    }

                    @Override
                    public void onFailure(@NonNull Call<ApiResponse<LeaderboardResponseDto>> call,
                                          @NonNull Throwable t) {
                        // Ignore silently
                    }
                });
    }

    private void speakCurrentQuestion() {
        if (currentQuestion == null || TextUtils.isEmpty(currentQuestion.prompt)) return;
        String lang = currentQuestion.promptIsTerm
                ? (setDetail != null ? setDetail.getTermLang() : "en")
                : (setDetail != null ? setDetail.getDefLang() : "vi");
        ttsHelper.speak(currentQuestion.prompt, lang);
    }

    private void hideKeyboard() {
        View focus = getCurrentFocus();
        if (focus != null) {
            InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
            if (imm != null) imm.hideSoftInputFromWindow(focus.getWindowToken(), 0);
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
        if (ttsHelper != null) ttsHelper.shutdown();
        if (soundPlayer != null) soundPlayer.release();
        super.onDestroy();
    }

    private static class LeaderboardAdapter extends RecyclerView.Adapter<LeaderboardAdapter.VH> {
        private final List<LeaderboardResponseDto.Entry> entries;

        LeaderboardAdapter(List<LeaderboardResponseDto.Entry> entries) {
            this.entries = entries;
        }

        @NonNull
        @Override
        public VH onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
            View v = LayoutInflater.from(parent.getContext())
                    .inflate(R.layout.item_leaderboard_entry, parent, false);
            return new VH(v);
        }

        @Override
        public void onBindViewHolder(@NonNull VH h, int position) {
            LeaderboardResponseDto.Entry e = entries.get(position);
            String name = !TextUtils.isEmpty(e.getDisplayName()) ? e.getDisplayName() : e.getUsername();
            h.tvRank.setText(String.valueOf(e.getRank()));
            h.tvInitial.setText(!TextUtils.isEmpty(name) ? name.substring(0, 1).toUpperCase(Locale.ROOT) : "U");
            h.tvName.setText(name);
            h.tvValue.setText(e.getScore() + " điểm");
        }

        @Override
        public int getItemCount() {
            return entries.size();
        }

        static class VH extends RecyclerView.ViewHolder {
            final TextView tvRank, tvInitial, tvName, tvValue;

            VH(@NonNull View itemView) {
                super(itemView);
                tvRank = itemView.findViewById(R.id.tv_lb_rank);
                tvInitial = itemView.findViewById(R.id.tv_lb_avatar_initial);
                tvName = itemView.findViewById(R.id.tv_lb_name);
                tvValue = itemView.findViewById(R.id.tv_lb_value);
            }
        }
    }
}
