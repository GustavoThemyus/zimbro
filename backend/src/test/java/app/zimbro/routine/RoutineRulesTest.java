package app.zimbro.routine;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class RoutineRulesTest {
    // 2026-03-02 is a Monday
    static final LocalDate MON = LocalDate.of(2026, 3, 2);

    @Test void weekdayMaskStartsOnMonday() {
        assertTrue(RoutineRules.scheduled("WEEKDAYS", "1111100", MON));
        assertTrue(RoutineRules.scheduled("WEEKDAYS", "1111100", MON.plusDays(4)));
        assertFalse(RoutineRules.scheduled("WEEKDAYS", "1111100", MON.plusDays(5)));
        assertTrue(RoutineRules.scheduled("DAILY", "0000000", MON.plusDays(6)));
    }

    @Test void dailyStreakCountsDoneAndIgnoresOpenToday() {
        Map<LocalDate, String> logs = new HashMap<>();
        for (int i = 1; i <= 3; i++) logs.put(MON.plusDays(5).minusDays(i), "DONE");
        LocalDate today = MON.plusDays(5);
        assertEquals(3, RoutineRules.streak("DAILY", "1111111", 3, logs, Set.of(), today, MON.minusDays(30)), "today still open does not break");
        logs.put(today, "DONE");
        assertEquals(4, RoutineRules.streak("DAILY", "1111111", 3, logs, Set.of(), today, MON.minusDays(30)));
    }

    @Test void missedDayBreaksButWildcardAndExcusedDoNot() {
        LocalDate today = MON.plusDays(4);
        Map<LocalDate, String> logs = new HashMap<>();
        logs.put(today.minusDays(1), "DONE");
        logs.put(today.minusDays(3), "DONE");
        assertEquals(1, RoutineRules.streak("DAILY", "1111111", 3, logs, Set.of(), today, MON.minusDays(30)), "day -2 missed");
        logs.put(today.minusDays(2), "SKIP");
        assertEquals(2, RoutineRules.streak("DAILY", "1111111", 3, logs, Set.of(), today, MON.minusDays(30)), "wildcard keeps the streak alive without adding");
        logs.remove(today.minusDays(2));
        assertEquals(2, RoutineRules.streak("DAILY", "1111111", 3, logs, Set.of(today.minusDays(2)), today, MON.minusDays(30)), "excused day too");
    }

    @Test void unscheduledDaysAreIgnored() {
        LocalDate fri = MON.plusDays(4), monNext = MON.plusDays(7);
        Map<LocalDate, String> logs = Map.of(fri, "DONE", monNext, "DONE");
        assertEquals(2, RoutineRules.streak("WEEKDAYS", "1111100", 3, logs, Set.of(), monNext, MON.minusDays(10)), "weekend between is not required");
    }

    @Test void streakNeverLooksBeforeCreation() {
        assertEquals(0, RoutineRules.streak("DAILY", "1111111", 3, Map.of(), Set.of(), MON, MON));
    }

    @Test void timesPerWeekStreakCountsWeeks() {
        LocalDate today = MON.plusDays(9); // Wednesday of the next week
        Map<LocalDate, String> logs = new HashMap<>();
        logs.put(MON, "DONE"); logs.put(MON.plusDays(2), "DONE"); logs.put(MON.plusDays(4), "DONE"); // last week met (3)
        assertEquals(1, RoutineRules.streak("TIMES_PER_WEEK", "1111111", 3, logs, Set.of(), today, MON.minusDays(10)), "current week still in progress does not break");
        logs.remove(MON.plusDays(4));
        assertEquals(0, RoutineRules.streak("TIMES_PER_WEEK", "1111111", 3, logs, Set.of(), today, MON.minusDays(10)));
    }

    @Test void milestones() {
        assertTrue(RoutineRules.streakMilestone("DAILY", 7));
        assertFalse(RoutineRules.streakMilestone("DAILY", 8));
        assertTrue(RoutineRules.streakMilestone("TIMES_PER_WEEK", 4));
        assertFalse(RoutineRules.streakMilestone("TIMES_PER_WEEK", 7));
    }

    @Test void weekMetRequiresEveryScheduledDayCovered() {
        Map<LocalDate, String> logs = new HashMap<>();
        for (int k = 0; k < 5; k++) logs.put(MON.plusDays(k), "DONE");
        assertTrue(RoutineRules.weekMet("WEEKDAYS", "1111100", 3, logs, Set.of(), MON, MON.minusDays(5)));
        logs.remove(MON.plusDays(2));
        assertFalse(RoutineRules.weekMet("WEEKDAYS", "1111100", 3, logs, Set.of(), MON, MON.minusDays(5)));
        assertTrue(RoutineRules.weekMet("WEEKDAYS", "1111100", 3, logs, Set.of(MON.plusDays(2)), MON, MON.minusDays(5)));
    }

    @Test void weekMetIgnoresDaysBeforeCreation() {
        assertTrue(RoutineRules.weekMet("DAILY", "1111111", 3, Map.of(MON.plusDays(5), "DONE", MON.plusDays(6), "DONE"), Set.of(), MON, MON.plusDays(5)));
        assertFalse(RoutineRules.appliesToWeek(MON, MON.plusDays(7)));
    }

    @Test void taskRewardsGrowWithPriorityAndOnTime() {
        assertTrue(RoutineRules.taskTokens("HIGH", false) > RoutineRules.taskTokens("NORMAL", false));
        assertTrue(RoutineRules.taskTokens("NORMAL", false) > RoutineRules.taskTokens("LOW", false));
        assertTrue(RoutineRules.taskXp("LOW", true) > RoutineRules.taskXp("LOW", false));
    }

    @Test void shiftFollowsTheClockAndTheSmallHoursBelongToTheNight() {
        var four = java.time.LocalTime.of(4, 0);
        assertEquals("NIGHT", RoutineRules.shiftAt(java.time.LocalTime.of(2, 0), four), "before the day starts it is still last night");
        assertEquals("MORNING", RoutineRules.shiftAt(java.time.LocalTime.of(4, 0), four));
        assertEquals("MORNING", RoutineRules.shiftAt(java.time.LocalTime.of(11, 59), four));
        assertEquals("AFTERNOON", RoutineRules.shiftAt(java.time.LocalTime.NOON, four));
        assertEquals("NIGHT", RoutineRules.shiftAt(java.time.LocalTime.of(18, 0), four));
        assertEquals("MORNING", RoutineRules.shiftAt(java.time.LocalTime.of(2, 0), java.time.LocalTime.MIDNIGHT), "a midnight day start has no small hours");
    }

    @Test void monthCellsTellDoneMissedOpenAndOff() {
        LocalDate today = LocalDate.of(2026, 12, 23), created = LocalDate.of(2026, 12, 10); // 23 Dec 2026 is a Wednesday
        assertEquals("OFF", RoutineRules.cell("DAILY", "1111111", created, null, false, LocalDate.of(2026, 12, 9), today), "before it existed");
        assertEquals("OFF", RoutineRules.cell("DAILY", "1111111", created, null, false, LocalDate.of(2026, 12, 24), today), "future");
        assertEquals("DONE", RoutineRules.cell("DAILY", "1111111", created, "DONE", false, LocalDate.of(2026, 12, 20), today));
        assertEquals("SKIP", RoutineRules.cell("DAILY", "1111111", created, "SKIP", false, LocalDate.of(2026, 12, 20), today));
        assertEquals("MISSED", RoutineRules.cell("DAILY", "1111111", created, null, false, LocalDate.of(2026, 12, 20), today));
        assertEquals("EXCUSED", RoutineRules.cell("DAILY", "1111111", created, null, true, LocalDate.of(2026, 12, 20), today));
        assertEquals("OPEN", RoutineRules.cell("DAILY", "1111111", created, null, false, today, today), "today is still open");
        assertEquals("OFF", RoutineRules.cell("WEEKDAYS", "1111100", created, null, false, LocalDate.of(2026, 12, 20), today), "Sunday is not due");
        assertEquals("OPEN", RoutineRules.cell("TIMES_PER_WEEK", "1111111", created, null, false, LocalDate.of(2026, 12, 20), today), "weekly count has no missed days");
    }

    @Test void monthScoreCountsOnlyDaysThatAreOver() {
        LocalDate today = LocalDate.of(2026, 12, 23), first = LocalDate.of(2026, 12, 1), last = LocalDate.of(2026, 12, 31);
        var logs = new java.util.HashMap<LocalDate, String>();
        for (int d = 1; d <= 20; d++) logs.put(LocalDate.of(2026, 12, d), "DONE");
        logs.put(LocalDate.of(2026, 12, 21), "SKIP");
        var excused = java.util.Set.of(LocalDate.of(2026, 12, 22));
        int[] s = RoutineRules.monthScore("DAILY", "1111111", 0, LocalDate.of(2026, 1, 1), logs, excused, first, last, today);
        assertArrayEquals(new int[] { 20, 22, 22 }, s, "today (open) does not count yet");
        logs.put(today, "DONE");
        assertArrayEquals(new int[] { 21, 23, 23 }, RoutineRules.monthScore("DAILY", "1111111", 0, LocalDate.of(2026, 1, 1), logs, excused, first, last, today));
        assertArrayEquals(new int[] { 0, 0, 0 }, RoutineRules.monthScore("DAILY", "1111111", 0, LocalDate.of(2027, 1, 1), logs, excused, first, last, today), "not born yet");
        int[] w = RoutineRules.monthScore("TIMES_PER_WEEK", "1111111", 3, LocalDate.of(2026, 1, 1), java.util.Map.of(LocalDate.of(2026, 12, 2), "DONE"), java.util.Set.of(), first, last, today);
        assertEquals(10, w[2], "3 a week over 23 days");
        assertEquals(1, w[1]);
    }

    @org.junit.jupiter.api.Test
    void dayStreakSkipsQuietDaysAndExcusedOnesAndNeedsSomethingDone() {
        var today = java.time.LocalDate.parse("2027-01-10"); // a Sunday
        var created = today.minusDays(20);
        var a = new java.util.HashMap<java.time.LocalDate, String>();
        var weekdays = new java.util.HashMap<java.time.LocalDate, String>();
        for (int k = 1; k <= 5; k++) a.put(today.minusDays(k), "DONE");
        a.put(today.minusDays(3), "SKIP");
        var hs = java.util.List.of(new RoutineRules.Sched("DAILY", null, created, a));
        // day 3 was only skipped: it neither adds nor breaks
        assertEquals(4, RoutineRules.dayStreak(hs, java.util.Set.of(), today).days());
        assertEquals(today.minusDays(1), RoutineRules.dayStreak(hs, java.util.Set.of(), today).last());
        // an excused day in the middle doesn't break
        a.remove(today.minusDays(6)); a.put(today.minusDays(7), "DONE");
        assertEquals(4, RoutineRules.dayStreak(hs, java.util.Set.of(), today).days());
        assertEquals(5, RoutineRules.dayStreak(hs, java.util.Set.of(today.minusDays(6)), today).days());
        // a Monday-only habit doesn't need anything on other days; times-per-week habits don't count
        weekdays.put(today.minusDays(6), "DONE");
        var mixed = java.util.List.of(new RoutineRules.Sched("WEEKDAYS", "1000000", created, weekdays), new RoutineRules.Sched("TIMES_PER_WEEK", null, created, java.util.Map.of()));
        assertEquals(1, RoutineRules.dayStreak(mixed, java.util.Set.of(), today).days());
        assertEquals(0, RoutineRules.dayStreak(java.util.List.of(), java.util.Set.of(), today).days());
    }
}
