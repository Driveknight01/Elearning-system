package com.elearning.smartflash.util;

import java.time.Instant;

/**
 * ISO-8601 UTC timestamp conversion helpers for RoomDB epoch storage and Spring Boot API sync.
 */
public final class TimeUtils {

    private TimeUtils() {
    }

    public static String toIsoUtc(long epochMs) {
        return Instant.ofEpochMilli(epochMs).toString();
    }

    public static long parseIsoToEpochMs(String isoString, long fallbackEpochMs) {
        if (isoString == null || isoString.trim().isEmpty()) {
            return fallbackEpochMs;
        }
        try {
            return Instant.parse(isoString.trim()).toEpochMilli();
        } catch (Exception ignored) {
            return fallbackEpochMs;
        }
    }

    public static Long parseNullableIsoToEpochMs(String isoString) {
        if (isoString == null || isoString.trim().isEmpty()) {
            return null;
        }
        try {
            return Instant.parse(isoString.trim()).toEpochMilli();
        } catch (Exception ignored) {
            return null;
        }
    }
}
