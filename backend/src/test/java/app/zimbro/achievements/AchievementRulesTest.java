package app.zimbro.achievements;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class AchievementRulesTest {
    static LocalDate d(int day) { return LocalDate.of(2026, 3, day); }

    @Test void tiersFollowThresholds() {
        assertEquals(0, Achievement.HABITS_DONE.tierFor(9));
        assertEquals(1, Achievement.HABITS_DONE.tierFor(10));
        assertEquals(2, Achievement.HABITS_DONE.tierFor(100));
        assertEquals(3, Achievement.HABITS_DONE.tierFor(5000));
        assertEquals(3, Achievement.BELT.tierFor(AchievementRules.beltIndex("BLACK")));
        assertEquals(1, Achievement.BELT.tierFor(AchievementRules.beltIndex("PURPLE")));
    }

    @Test void catalogueHas35AchievementsWithGrowingThresholds() {
        assertEquals(35, Achievement.values().length);
        for (Achievement a : Achievement.values()) assertTrue(a.threshold(1) < a.threshold(2) && a.threshold(2) < a.threshold(3), a.name());
    }

    @Test void longestRunCountsConsecutiveDays() {
        assertEquals(0, AchievementRules.longestRun(List.of()));
        assertEquals(3, AchievementRules.longestRun(List.of(d(1), d(2), d(3), d(5), d(6))));
    }

    @Test void unscheduledDaysDoNotBreakARun() {
        // weekdays only: 6 and 7 March 2026 are Friday and Saturday... use a predicate that skips day 4
        assertEquals(4, AchievementRules.longestRun(List.of(d(1), d(2), d(3), d(5)), x -> x.getDayOfMonth() != 4));
        assertEquals(3, AchievementRules.longestRun(List.of(d(1), d(2), d(3), d(5)), x -> true));
    }

    @Test void fullWeeksNeedEveryActiveDayFullAndAnEndedWeek() {
        // 2 to 8 March 2026 is Monday to Sunday
        var active = Set.of(d(2), d(3), d(4));
        assertEquals(1, AchievementRules.fullWeeks(Set.of(d(2), d(3), d(4)), active, d(20)));
        assertEquals(0, AchievementRules.fullWeeks(Set.of(d(2), d(3)), active, d(20)));
        assertEquals(0, AchievementRules.fullWeeks(Set.of(d(2), d(3), d(4)), active, d(5)), "week not over yet");
    }

    @Test void cleanMonthsSkipTheCurrentMonthAndExcusedOnes() {
        var active = Set.of(YearMonth.of(2026, 1), YearMonth.of(2026, 2), YearMonth.of(2026, 3));
        assertEquals(1, AchievementRules.cleanMonths(active, Set.of(YearMonth.of(2026, 2)), d(10)));
    }
}
