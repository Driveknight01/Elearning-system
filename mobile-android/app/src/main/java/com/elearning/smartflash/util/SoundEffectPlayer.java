package com.elearning.smartflash.util;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Lightweight PCM audio synthesizer matching Web's {@code soundEffects.js}
 * (zero external MP3 dependencies, crisp chime/buzzer feedback).
 */
public class SoundEffectPlayer {

    private static final int SAMPLE_RATE = 22050;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private volatile boolean released = false;

    private static final class Note {
        final double freq;
        final double startSec;
        final double durationSec;
        final double amplitude;
        final boolean triangle;

        Note(double freq, double startSec, double durationSec, double amplitude, boolean triangle) {
            this.freq = freq;
            this.startSec = startSec;
            this.durationSec = durationSec;
            this.amplitude = amplitude;
            this.triangle = triangle;
        }
    }

    public void playCorrect() {
        playSequence(new Note[]{
                new Note(880.0, 0.0, 0.14, 0.30, false),    // A5
                new Note(1318.51, 0.055, 0.22, 0.34, false) // E6
        });
    }

    public void playIncorrect() {
        playSequence(new Note[]{
                new Note(246.94, 0.0, 0.13, 0.28, true),    // B3
                new Note(185.00, 0.09, 0.19, 0.26, true)    // F#3
        });
    }

    public void playStreakFire() {
        playSequence(new Note[]{
                new Note(440.0, 0.0, 0.11, 0.26, true),     // A4
                new Note(554.37, 0.07, 0.11, 0.28, true),   // C#5
                new Note(659.25, 0.14, 0.13, 0.30, true),   // E5
                new Note(880.0, 0.22, 0.30, 0.35, false)    // A5
        });
    }

    public void playRoundComplete() {
        playSequence(new Note[]{
                new Note(523.25, 0.0, 0.13, 0.28, false),   // C5
                new Note(659.25, 0.08, 0.13, 0.28, false),  // E5
                new Note(783.99, 0.16, 0.15, 0.30, false),  // G5
                new Note(1046.50, 0.25, 0.30, 0.35, false)  // C6
        });
    }

    public void playMatchCorrect() {
        playSequence(new Note[]{
                new Note(783.99, 0.0, 0.12, 0.28, false),   // G5
                new Note(1046.50, 0.055, 0.18, 0.34, false),// C6
                new Note(1567.98, 0.10, 0.20, 0.22, false)  // G6
        });
    }

    public void playMatchWrong() {
        playSequence(new Note[]{
                new Note(196.0, 0.0, 0.12, 0.28, true),     // G3
                new Note(146.83, 0.085, 0.18, 0.26, true)   // D3
        });
    }

    public void playMatchVictory() {
        playSequence(new Note[]{
                new Note(523.25, 0.0, 0.14, 0.30, false),   // C5
                new Note(659.25, 0.10, 0.14, 0.32, false),  // E5
                new Note(783.99, 0.20, 0.16, 0.34, false),  // G5
                new Note(1046.50, 0.30, 0.38, 0.38, false)  // C6
        });
    }

    public void playBlockPlace() {
        playSequence(new Note[]{
                new Note(920.0, 0.0, 0.07, 0.20, true),
                new Note(1046.50, 0.03, 0.13, 0.26, false)
        });
    }

    public void playBlockLineClear() {
        playRoundComplete();
    }

    private void playSequence(Note[] notes) {
        if (released || notes == null || notes.length == 0) return;
        executor.execute(() -> {
            if (released) return;
            try {
                double maxEnd = 0;
                for (Note n : notes) {
                    maxEnd = Math.max(maxEnd, n.startSec + n.durationSec);
                }
                int totalSamples = (int) Math.ceil((maxEnd + 0.03) * SAMPLE_RATE);
                short[] pcm = new short[totalSamples];

                for (Note n : notes) {
                    int startIdx = (int) (n.startSec * SAMPLE_RATE);
                    int lenSamples = (int) (n.durationSec * SAMPLE_RATE);
                    int attackSamples = Math.max(1, (int) (0.012 * SAMPLE_RATE));

                    for (int i = 0; i < lenSamples && (startIdx + i) < totalSamples; i++) {
                        double t = (double) i / SAMPLE_RATE;
                        double env;
                        if (i < attackSamples) {
                            env = (double) i / attackSamples;
                        } else {
                            double decayFrac = (double) (i - attackSamples) / Math.max(1, lenSamples - attackSamples);
                            env = Math.pow(1.0 - decayFrac, 2.2);
                        }

                        double phase = (t * n.freq) % 1.0;
                        double wave;
                        if (n.triangle) {
                            wave = 4.0 * Math.abs(phase - 0.5) - 1.0;
                        } else {
                            wave = Math.sin(2.0 * Math.PI * n.freq * t);
                        }

                        int idx = startIdx + i;
                        int mixed = pcm[idx] + (int) (wave * env * n.amplitude * 16000.0);
                        pcm[idx] = (short) Math.max(Short.MIN_VALUE, Math.min(Short.MAX_VALUE, mixed));
                    }
                }

                int minBuf = AudioTrack.getMinBufferSize(
                        SAMPLE_RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT
                );
                int byteCount = Math.max(minBuf, pcm.length * 2);

                AudioTrack track = new AudioTrack.Builder()
                        .setAudioAttributes(new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_GAME)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                .build())
                        .setAudioFormat(new AudioFormat.Builder()
                                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                                .setSampleRate(SAMPLE_RATE)
                                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                                .build())
                        .setBufferSizeInBytes(byteCount)
                        .setTransferMode(AudioTrack.MODE_STATIC)
                        .build();

                track.write(pcm, 0, pcm.length);
                track.play();
                Thread.sleep((long) ((maxEnd + 0.06) * 1000L));
                track.stop();
                track.release();
            } catch (Throwable ignored) {
                // Safe guard if audio device unavailable
            }
        });
    }

    public void release() {
        released = true;
        executor.shutdownNow();
    }
}
