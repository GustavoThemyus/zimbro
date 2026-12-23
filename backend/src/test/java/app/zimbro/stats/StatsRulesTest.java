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

    @Test void periodsGroupDaysAndTheLastPointEndsToday() {
        LocalDate today = LocalDate.of(2026, 12, 23);
        for (var p : StatsRules.Period.values()) {
            var b = StatsRules.buckets(p, today);
            assertEquals(p.points(), b.size(), p.name());
            assertEquals(today, b.get(b.size() - 1).end(), p.name());
            for (int i = 1; i < b.size(); i++) assertEquals(b.get(i - 1).end().plusDays(1), b.get(i).start(), "contiguous " + p.name());
            for (var x : b) assertEquals(p.step - 1, x.end().toEpochDay() - x.start().toEpochDay(), p.name());
        }
        assertEquals(30, StatsRules.Period.MONTH.points());
        assertEquals(30, StatsRules.Period.QUARTER.points());
        assertEquals(26, StatsRules.Period.SEMESTER.points());
        assertEquals(24, StatsRules.Period.YEAR.points());
    }

    @Test void aDayFallsInTheBucketThatCoversIt() {
        LocalDate today = LocalDate.of(2026, 12, 23);
        var p = StatsRules.Period.QUARTER;
        var b = StatsRules.buckets(p, today);
        for (int back = 0; back < p.days; back++) {
            LocalDate day = today.minusDays(back);
            var x = b.get(StatsRules.bucketOf(p, today, day));
            assertFalse(day.isBefore(x.start()) || day.isAfter(x.end()), day.toString());
        }
        assertEquals(-1, StatsRules.bucketOf(p, today, today.minusDays(p.days)));
        assertEquals(-1, StatsRules.bucketOf(p, today, today.plusDays(1)));
        assertEquals(StatsRules.Period.MONTH, StatsRules.Period.parse("nope"));
        assertEquals(StatsRules.Period.YEAR, StatsRules.Period.parse("year"));
    }
}
