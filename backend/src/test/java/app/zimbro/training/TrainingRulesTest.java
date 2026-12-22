package app.zimbro.training;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import java.util.Map;
import org.junit.jupiter.api.Test;

class TrainingRulesTest {
    static final LocalDate MON = LocalDate.of(2026, 3, 2);

    @Test void e1rmComparesDifferentRepRanges() {
        assertEquals(100.0, TrainingRules.e1rm(100, 0 + 0), 0.001);
        assertEquals(116.67, TrainingRules.e1rm(100, 5), 0.001);
        assertTrue(TrainingRules.e1rm(100, 10) > TrainingRules.e1rm(105, 1));
    }

    @Test void firstLogIsBaselineNotRecord() {
        assertFalse(TrainingRules.isRecord(null, 120));
        assertFalse(TrainingRules.isRecord(0.0, 120));
        assertTrue(TrainingRules.isRecord(110.0, 120));
        assertFalse(TrainingRules.isRecord(120.0, 120), "a tie is not a record");
    }

    @Test void weekStreakCountsFinishedWeeksAndIgnoresOpenCurrentWeek() {
        Map<LocalDate, Integer> m = Map.of(MON.minusWeeks(1), 3, MON.minusWeeks(2), 4, MON.minusWeeks(3), 1);
        assertEquals(2, TrainingRules.weekStreak(m, 3, MON, MON.minusWeeks(5)), "current week in progress does not break");
        assertEquals(3, TrainingRules.weekStreak(Map.of(MON, 3, MON.minusWeeks(1), 3, MON.minusWeeks(2), 3), 3, MON, MON.minusWeeks(5)), "met current week adds one");
    }

    @Test void weekStreakStopsAtFirstWeekOfUse() {
        Map<LocalDate, Integer> m = Map.of(MON.minusWeeks(1), 3);
        assertEquals(1, TrainingRules.weekStreak(m, 3, MON, MON.minusWeeks(1)));
    }

    @Test void milestones() {
        assertTrue(TrainingRules.streakMilestone(4));
        assertFalse(TrainingRules.streakMilestone(5));
    }
}
