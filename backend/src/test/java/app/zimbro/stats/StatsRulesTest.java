package app.zimbro.stats;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class StatsRulesTest {
    // 2 to 8 March 2026 is Monday to Sunday
    static LocalDate d(int day) { return LocalDate.of(2026, 3, day); }

    @Test void dailyHabitCountsEveryDayAndWildcardsCountAsMet() {
        Map<LocalDate, String> logs = new HashMap<>(Map.of(d(2), "DONE", d(3), "SKIP"));
        var h = new StatsRules.Habit("DAILY", "1111111", 7, d(1), logs);
        int[] dm = StatsRules.dueAndMet(List.of(h), Set.of(d(4)), d(2), d(8));
        assertArrayEquals(new int[] { 7, 3 }, dm);
        assertEquals(43, StatsRules.pct(dm));
    }

    @Test void weeklyCountHabitCapsAtTarget() {
        Map<LocalDate, String> logs = Map.of(d(2), "DONE", d(3), "DONE", d(4), "DONE", d(5), "DONE");
        var h = new StatsRules.Habit("TIMES_PER_WEEK", "1111111", 3, d(1), logs);
        assertArrayEquals(new int[] { 3, 3 }, StatsRules.dueAndMet(List.of(h), Set.of(), d(2), d(8)));
    }

    @Test void habitCreatedMidWeekOnlyCountsFromCreation() {
        var h = new StatsRules.Habit("DAILY", "1111111", 7, d(6), Map.of());
        assertArrayEquals(new int[] { 3, 0 }, StatsRules.dueAndMet(List.of(h), Set.of(), d(2), d(8)));
    }

    @Test void weekdayBreakdownStartsOnMonday() {
        var h = new StatsRules.Habit("DAILY", "1111111", 7, d(1), Map.of(d(2), "DONE"));
        int[] w = StatsRules.byWeekday(List.of(h), Set.of(), d(2), d(8));
        assertEquals(100, w[0]);
        assertEquals(0, w[6]);
    }

    @Test void scoreIsCappedAt100() {
        assertEquals(50, StatsRules.score(10, 20));
        assertEquals(100, StatsRules.score(40, 20));
        assertEquals(0, StatsRules.score(5, 0));
    }
}
