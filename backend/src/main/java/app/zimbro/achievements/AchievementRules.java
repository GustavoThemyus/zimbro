package app.zimbro.achievements;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.function.Predicate;

/** Pure counting rules behind the metrics. No I/O, so they are unit-tested directly. */
public final class AchievementRules {
    private AchievementRules() {}

    /** Longest run of consecutive calendar days in {@code days}. */
    public static int longestRun(Collection<LocalDate> days) {
        return longestRun(days, d -> true);
    }

    /**
     * Longest run over the days that count ({@code counts}); days that do not count (not scheduled) are skipped
     * without breaking the run. A counted day missing from {@code hits} breaks it.
     */
    public static int longestRun(Collection<LocalDate> hits, Predicate<LocalDate> counts) {
        if (hits.isEmpty()) return 0;
        TreeSet<LocalDate> set = new TreeSet<>(hits);
        int best = 0, run = 0;
        for (LocalDate d = set.first(); !d.isAfter(set.last()); d = d.plusDays(1)) {
            if (!counts.test(d)) continue;
            if (set.contains(d)) { run++; best = Math.max(best, run); } else run = 0;
        }
        return best;
    }

    /** Weeks (Monday to Sunday) that already ended before {@code today} where every day passes {@code fullDay}, among weeks with at least one active day. */
    public static int fullWeeks(Set<LocalDate> fullDays, Set<LocalDate> activeDays, LocalDate today) {
        Set<LocalDate> mondays = new TreeSet<>();
        for (LocalDate d : activeDays) mondays.add(d.with(DayOfWeek.MONDAY));
        int n = 0;
        for (LocalDate m : mondays) {
            if (!m.plusDays(6).isBefore(today)) continue;
            boolean ok = true;
            for (int i = 0; i < 7 && ok; i++) {
                LocalDate d = m.plusDays(i);
                if (activeDays.contains(d) && !fullDays.contains(d)) ok = false;
            }
            if (ok) n++;
        }
        return n;
    }

    /** Ended months, from the first active one, that had activity and no excuse/wildcard at all. */
    public static int cleanMonths(Set<YearMonth> activeMonths, Set<YearMonth> excusedMonths, LocalDate today) {
        YearMonth now = YearMonth.from(today);
        int n = 0;
        for (YearMonth m : activeMonths) if (m.isBefore(now) && !excusedMonths.contains(m)) n++;
        return n;
    }

    /** Belt to tier metric: white 0, blue 1, purple 2, brown 3, black 4. */
    public static int beltIndex(String belt) {
        return switch (belt == null ? "" : belt) { case "BLUE" -> 1; case "PURPLE" -> 2; case "BROWN" -> 3; case "BLACK" -> 4; default -> 0; };
    }
}
