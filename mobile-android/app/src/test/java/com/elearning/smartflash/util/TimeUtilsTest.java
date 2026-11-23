package com.elearning.smartflash.util;

import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

public class TimeUtilsTest {

    @Test
    public void isoRoundTrip_preservesEpochMillis() {
        long epochMs = 1_760_000_123_456L;
        String iso = TimeUtils.toIsoUtc(epochMs);
        assertEquals(epochMs, TimeUtils.parseIsoToEpochMs(iso, 0L));
        assertEquals(Long.valueOf(epochMs), TimeUtils.parseNullableIsoToEpochMs(iso));
    }

    @Test
    public void parseInvalidOrEmpty_returnsFallbackOrNull() {
        assertEquals(999L, TimeUtils.parseIsoToEpochMs(null, 999L));
        assertEquals(999L, TimeUtils.parseIsoToEpochMs("not-a-date", 999L));
        assertNull(TimeUtils.parseNullableIsoToEpochMs(""));
        assertNull(TimeUtils.parseNullableIsoToEpochMs("invalid"));
    }
}
