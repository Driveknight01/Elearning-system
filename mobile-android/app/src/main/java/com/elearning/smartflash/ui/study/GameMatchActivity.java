package com.elearning.smartflash.ui.study;

import android.animation.ObjectAnimator;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.GridLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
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
import com.elearning.smartflash.databinding.ActivityGameMatchBinding;
import com.elearning.smartflash.util.SoundEffectPlayer;
import com.elearning.smartflash.util.ThemeManager;
import com.elearning.smartflash.util.TtsHelper;
import com.google.android.material.bottomsheet.BottomSheetDialog;
import com.google.gson.Gson;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import retrofit2.Call;
import retrofit2.Callback;
import retrofit2.Response;

/**
 * Quizlet-style 3x4 Match Minigame Activity aligned with Web {@code MatchGamePage}
 * and mobile reference screenshots (Images 1-5 + Result Screen).
 */
public class GameMatchActivity extends AppCompatActivity {

    public static final String EXTRA_SET_ID = "extra_set_id";
    public static final String EXTRA_SHARE_TOKEN = "extra_share_token";
    public static final String EXTRA_SET_DETAIL_JSON = "extra_set_detail_json";

    private static final int MAX_PAIRS = 6;
    private static final int PENALTY_MS = 1000;

    private ActivityGameMatchBinding binding;
    private TtsHelper ttsHelper;
    private SoundEffectPlayer soundPlayer;
    private final Handler timerHandler = new Handler(Looper.getMainLooper());

    private long setId = -1L;
    private String shareToken;
    private FlashcardSetDetailDto setDetail;

    private boolean optTerm = true;
    private boolean optDef = true;
    private boolean soundEnabled = true;

    private enum Phase { READY, PLAYING, FINISHED }
    private Phase phase = Phase.READY;

    private final List<MatchTile> tiles = new ArrayList<>();
    private final List<TextView> tileViews = new ArrayList<>();
    private final Set<Long> wrongCardIds = new HashSet<>();
    private final List<LeaderboardResponseDto.Entry> cachedLeaderboard = new ArrayList<>();

    private int firstSelectedIndex = -1;
    private boolean boardLocked = false;
    private int matchedPairs = 0;
    private int totalPairs = 0;
    private int mistakesCount = 0;
    private long bestTimeMs = Long.MAX_VALUE;
    private String lastFormattedResult = "0.0 giây";

    private long activeStartElapsedMs = 0L;
    private long accumulatedMs = 0L;
    private long penaltyMs = 0L;

    private final Runnable timerTickRunnable = new Runnable() {
        @Override
        public void run() {
            if (phase == Phase.PLAYING && binding.layoutMatchOptions.getVisibility() != View.VISIBLE) {
                long totalMs = getCurrentTotalMs();
                binding.tvMatchHeaderTitle.setText(String.format(Locale.US, "%.1f giây", totalMs / 1000.0));
                timerHandler.postDelayed(this, 100L);
            }
        }
    };

    private static final class MatchTile {
        final long cardId;
        final String side; // "TERM" or "DEF"
        final String text;
        boolean cleared = false;

        MatchTile(long cardId, String side, String text) {
            this.cardId = cardId;
            this.side = side;
            this.text = text;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        ThemeManager.applySavedTheme(this);
        super.onCreate(savedInstanceState);
        binding = ActivityGameMatchBinding.inflate(getLayoutInflater());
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
    }

    private void setupControls() {
        binding.btnMatchClose.setOnClickListener(v -> finish());
        binding.btnMatchStart.setOnClickListener(v -> startMatchGame());
        binding.btnMatchPlayAgain.setOnClickListener(v -> startMatchGame());

        binding.btnMatchSound.setOnClickListener(v -> {
            soundEnabled = !soundEnabled;
            binding.btnMatchSound.setAlpha(soundEnabled ? 1f : 0.45f);
        });

        binding.btnMatchOptions.setOnClickListener(v -> openOptionsScreen());
        binding.btnMatchOptBack.setOnClickListener(v -> closeOptionsScreen());

        binding.switchMatchTerm.setOnCheckedChangeListener((btn, checked) -> {
            if (!checked && !binding.switchMatchDef.isChecked()) {
                btn.setChecked(true);
                return;
            }
            optTerm = checked;
            updateOptionsHint();
        });
        binding.switchMatchDef.setOnCheckedChangeListener((btn, checked) -> {
            if (!checked && !binding.switchMatchTerm.isChecked()) {
                btn.setChecked(true);
                return;
            }
            optDef = checked;
            updateOptionsHint();
        });

        binding.btnMatchRestart.setOnClickListener(v -> {
            if (phase == Phase.PLAYING) {
                binding.layoutMatchOptions.setVisibility(View.GONE);
                startMatchGame();
            }
        });

        binding.btnMatchShareScore.setOnClickListener(v -> {
            String title = setDetail != null && !TextUtils.isEmpty(setDetail.getTitle())
                    ? setDetail.getTitle() : "SmartFlash";
            Intent sendIntent = new Intent(Intent.ACTION_SEND);
            sendIntent.setType("text/plain");
            sendIntent.putExtra(Intent.EXTRA_TEXT,
                    "Mình vừa hoàn thành Ghép thẻ \"" + title + "\" trong " + lastFormattedResult + "!");
            startActivity(Intent.createChooser(sendIntent, "Chia sẻ điểm số"));
        });

        binding.btnMatchPracticeLearn.setOnClickListener(v -> {
            Intent intent = new Intent(this, AdaptiveLearnActivity.class);
            if (setId > 0) intent.putExtra(AdaptiveLearnActivity.EXTRA_SET_ID, setId);
            intent.putExtra(AdaptiveLearnActivity.EXTRA_SHARE_TOKEN, shareToken);
            intent.putExtra(AdaptiveLearnActivity.EXTRA_SET_DETAIL_JSON, new Gson().toJson(setDetail));
            startActivity(intent);
            finish();
        });

        binding.btnMatchViewLeaderboard.setOnClickListener(v -> showLeaderboardSheet());
    }

    private void updateOptionsHint() {
        if (optTerm && optDef) {
            binding.tvMatchOptHint.setText("Bạn sẽ được yêu cầu ghi nhớ thuật ngữ và định nghĩa");
        } else if (optTerm) {
            binding.tvMatchOptHint.setText("Hiển thị mặt Thuật ngữ làm thẻ ghép");
        } else {
            binding.tvMatchOptHint.setText("Hiển thị mặt Định nghĩa làm thẻ ghép");
        }
    }

    private void openOptionsScreen() {
        if (phase == Phase.PLAYING) {
            accumulatedMs += (SystemClock.elapsedRealtime() - activeStartElapsedMs);
            timerHandler.removeCallbacks(timerTickRunnable);
        }
        binding.switchMatchTerm.setChecked(optTerm);
        binding.switchMatchDef.setChecked(optDef);
        updateOptionsHint();

        boolean canRestart = (phase == Phase.PLAYING);
        binding.btnMatchRestart.setTextColor(canRestart ? getColor(R.color.quizlet_blue) : getColor(R.color.sf_hint_light));
        binding.btnMatchRestart.setEnabled(canRestart);

        binding.layoutMatchOptions.setVisibility(View.VISIBLE);
    }

    private void closeOptionsScreen() {
        binding.layoutMatchOptions.setVisibility(View.GONE);
        if (phase == Phase.PLAYING) {
            activeStartElapsedMs = SystemClock.elapsedRealtime();
            timerHandler.post(timerTickRunnable);
        }
    }

    private void showPhase(Phase next) {
        this.phase = next;
        binding.layoutMatchReady.setVisibility(next == Phase.READY ? View.VISIBLE : View.GONE);
        binding.layoutMatchBoard.setVisibility(next == Phase.PLAYING ? View.VISIBLE : View.GONE);
        binding.layoutMatchResult.setVisibility(next == Phase.FINISHED ? View.VISIBLE : View.GONE);

        if (next == Phase.READY) {
            binding.tvMatchHeaderTitle.setText("Ghép thẻ");
            binding.tvMatchHeaderTitle.setTextColor(getColor(R.color.sf_text_secondary));
        } else if (next == Phase.FINISHED) {
            binding.tvMatchHeaderTitle.setText("");
        }
    }

    private void startMatchGame() {
        if (setDetail == null || setDetail.getCards() == null || setDetail.getCards().size() < 2) {
            Toast.makeText(this, "Bộ thẻ cần ít nhất 2 thẻ để chơi Ghép thẻ", Toast.LENGTH_SHORT).show();
            return;
        }

        timerHandler.removeCallbacksAndMessages(null);
        binding.matchConfettiOverlay.stop();

        List<FlashcardItemDto> pool = new ArrayList<>();
        for (FlashcardItemDto c : setDetail.getCards()) {
            if (!TextUtils.isEmpty(c.getTerm()) && !TextUtils.isEmpty(c.getDefinition())) {
                pool.add(c);
            }
        }
        if (pool.size() < 2) {
            Toast.makeText(this, "Không đủ cặp Thuật ngữ - Định nghĩa hợp lệ", Toast.LENGTH_SHORT).show();
            return;
        }

        Collections.shuffle(pool);
        int pairCount = Math.min(MAX_PAIRS, pool.size());
        List<FlashcardItemDto> chosen = pool.subList(0, pairCount);

        tiles.clear();
        for (int i = 0; i < chosen.size(); i++) {
            FlashcardItemDto c = chosen.get(i);
            long cid = c.getId() != null ? c.getId() : (long) (i + 1);
            tiles.add(new MatchTile(cid, "TERM", c.getTerm()));
            tiles.add(new MatchTile(cid, "DEF", c.getDefinition()));
        }
        Collections.shuffle(tiles);

        totalPairs = pairCount;
        matchedPairs = 0;
        mistakesCount = 0;
        firstSelectedIndex = -1;
        boardLocked = false;
        wrongCardIds.clear();
        accumulatedMs = 0L;
        penaltyMs = 0L;

        renderMatchGrid();
        showPhase(Phase.PLAYING);
        binding.tvMatchHeaderTitle.setTextColor(getColor(R.color.sf_text_secondary));
        binding.tvMatchHeaderTitle.setText("0.0 giây");

        activeStartElapsedMs = SystemClock.elapsedRealtime();
        timerHandler.post(timerTickRunnable);
    }

    private void renderMatchGrid() {
        binding.gridMatchTiles.removeAllViews();
        tileViews.clear();

        int cols = 3;
        int rows = (int) Math.ceil(tiles.size() / (double) cols);
        binding.gridMatchTiles.setColumnCount(cols);
        binding.gridMatchTiles.setRowCount(rows);

        int marginPx = (int) TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, 4, getResources().getDisplayMetrics()
        );
        int padPx = (int) TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, 10, getResources().getDisplayMetrics()
        );

        for (int i = 0; i < tiles.size(); i++) {
            final int index = i;
            MatchTile tile = tiles.get(i);

            TextView tv = new TextView(this);
            GridLayout.LayoutParams params = new GridLayout.LayoutParams();
            params.width = 0;
            params.height = 0;
            params.columnSpec = GridLayout.spec(i % cols, 1f);
            params.rowSpec = GridLayout.spec(i / cols, 1f);
            params.setMargins(marginPx, marginPx, marginPx, marginPx);
            tv.setLayoutParams(params);

            tv.setBackgroundResource(R.drawable.bg_match_tile_normal);
            tv.setGravity(Gravity.CENTER);
            tv.setPadding(padPx, padPx, padPx, padPx);
            tv.setText(tile.text);
            tv.setTextColor(getColor(R.color.sf_text_primary));
            tv.setLineSpacing(0f, 1.15f);

            int len = tile.text != null ? tile.text.length() : 0;
            float sp = len > 75 ? 12.5f : len > 45 ? 14f : len > 20 ? 16f : 18.5f;
            tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
            tv.setOnClickListener(v -> onTileClicked(index));

            tileViews.add(tv);
            binding.gridMatchTiles.addView(tv);
        }
    }

    private void onTileClicked(int index) {
        if (phase != Phase.PLAYING || boardLocked) return;
        MatchTile tile = tiles.get(index);
        if (tile.cleared) return;

        TextView view = tileViews.get(index);

        if (soundEnabled && "TERM".equals(tile.side)) {
            String lang = setDetail != null ? setDetail.getTermLang() : "en";
            ttsHelper.speak(tile.text, lang);
        }

        if (firstSelectedIndex == index) {
            firstSelectedIndex = -1;
            view.setBackgroundResource(R.drawable.bg_match_tile_normal);
            return;
        }

        if (firstSelectedIndex == -1) {
            firstSelectedIndex = index;
            view.setBackgroundResource(R.drawable.bg_match_tile_selected);
            return;
        }

        int firstIdx = firstSelectedIndex;
        MatchTile firstTile = tiles.get(firstIdx);
        TextView firstView = tileViews.get(firstIdx);

        firstSelectedIndex = -1;
        boardLocked = true;

        boolean isMatch = firstTile.cardId == tile.cardId && !firstTile.side.equals(tile.side);

        if (isMatch) {
            if (soundEnabled) soundPlayer.playMatchCorrect();
            firstTile.cleared = true;
            tile.cleared = true;
            matchedPairs++;

            firstView.setBackgroundResource(R.drawable.bg_match_tile_correct);
            view.setBackgroundResource(R.drawable.bg_match_tile_correct);

            timerHandler.postDelayed(() -> {
                firstView.animate().scaleX(0.6f).scaleY(0.6f).alpha(0f).setDuration(180L)
                        .withEndAction(() -> firstView.setVisibility(View.INVISIBLE)).start();
                view.animate().scaleX(0.6f).scaleY(0.6f).alpha(0f).setDuration(180L)
                        .withEndAction(() -> view.setVisibility(View.INVISIBLE)).start();
                boardLocked = false;

                if (matchedPairs >= totalPairs) {
                    finishMatchGame();
                }
            }, 280L);
        } else {
            if (soundEnabled) soundPlayer.playMatchWrong();
            mistakesCount++;
            wrongCardIds.add(firstTile.cardId);
            wrongCardIds.add(tile.cardId);
            penaltyMs += PENALTY_MS;

            firstView.setBackgroundResource(R.drawable.bg_match_tile_wrong);
            view.setBackgroundResource(R.drawable.bg_match_tile_wrong);
            shakeView(firstView);
            shakeView(view);
            showPenaltyPopup();

            timerHandler.postDelayed(() -> {
                firstView.setBackgroundResource(R.drawable.bg_match_tile_normal);
                view.setBackgroundResource(R.drawable.bg_match_tile_normal);
                boardLocked = false;
            }, 480L);
        }
    }

    private void showPenaltyPopup() {
        binding.tvMatchHeaderTitle.setTextColor(Color.parseColor("#D13B4F"));
        binding.tvMatchPenaltyPop.setVisibility(View.VISIBLE);
        binding.tvMatchPenaltyPop.setAlpha(1f);
        binding.tvMatchPenaltyPop.setTranslationY(0f);
        binding.tvMatchPenaltyPop.animate()
                .translationY(-48f)
                .alpha(0f)
                .setDuration(680L)
                .withEndAction(() -> {
                    binding.tvMatchPenaltyPop.setVisibility(View.GONE);
                    if (phase == Phase.PLAYING) {
                        binding.tvMatchHeaderTitle.setTextColor(getColor(R.color.sf_text_secondary));
                    }
                })
                .start();
    }

    private void shakeView(View v) {
        float d = getResources().getDisplayMetrics().density * 6f;
        ObjectAnimator.ofFloat(v, "translationX", 0f, -d, d, -d * 0.6f, d * 0.6f, 0f)
                .setDuration(320L).start();
    }

    private long getCurrentTotalMs() {
        long active = SystemClock.elapsedRealtime() - activeStartElapsedMs;
        return Math.max(100L, accumulatedMs + active + penaltyMs);
    }

    private void finishMatchGame() {
        long finalTotalMs = getCurrentTotalMs();
        timerHandler.removeCallbacks(timerTickRunnable);
        if (soundEnabled) soundPlayer.playMatchVictory();

        boolean isNewBest = finalTotalMs < bestTimeMs;
        if (isNewBest) bestTimeMs = finalTotalMs;

        lastFormattedResult = String.format(Locale.US, "%.1f giây", finalTotalMs / 1000.0);
        showPhase(Phase.FINISHED);

        binding.tvMatchResultHeadline.setText(isNewBest ? "Kỷ lục mới!" : "Hoàn thành!");
        binding.tvMatchResultTime.setText(lastFormattedResult);
        binding.tvMatchResultSubtitle.setText(isNewBest
                ? "Kỷ lục cá nhân mới!"
                : "Kỷ lục tốt nhất: " + String.format(Locale.US, "%.1f giây", bestTimeMs / 1000.0));

        binding.matchConfettiOverlay.setVisibility(View.VISIBLE);
        binding.matchConfettiOverlay.play();

        submitAndLoadLeaderboard((int) finalTotalMs);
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
                setId, "MATCH", 0, timeMs, mistakesCount, new ArrayList<>(wrongCardIds), shareToken
        );

        RetrofitClient.getInstance(this).getGameApi().submitScore(req)
                .enqueue(new Callback<ApiResponse<SubmitGameScoreResponseDto>>() {
                    @Override
                    public void onResponse(@NonNull Call<ApiResponse<SubmitGameScoreResponseDto>> call,
                                           @NonNull Response<ApiResponse<SubmitGameScoreResponseDto>> response) {
                        if (response.isSuccessful() && response.body() != null
                                && response.body().getData() != null
                                && response.body().getData().isPersonalBest()) {
                            binding.tvMatchResultHeadline.setText("Kỷ lục mới!");
                            binding.tvMatchResultSubtitle.setText("Kỷ lục cá nhân mới!");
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
                .getLeaderboard(setId, "MATCH", 10, shareToken)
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

    @Override
    protected void onDestroy() {
        timerHandler.removeCallbacksAndMessages(null);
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
            h.tvValue.setText(String.format(Locale.US, "%.1f giây", e.getTimeMs() / 1000.0));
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
