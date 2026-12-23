package app.zimbro.stats;

import app.zimbro.routine.RoutineRules;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Pure maths behind the charts, kept apart so it is unit-testable. */
public final class StatsRules {
    private StatsRules() {}

    public record Habit(String frequency, String weekdays, int timesPerWeek, LocalDate createdOn, Map<LocalDate, String> logs) {}

    /** Habits due and habits met between two days (inclusive). A wildcard (SKIP) or an excused day counts as met. */
    public static int[] dueAndMet(List<Habit> habits, Set<LocalDate> excused, LocalDate from, LocalDate to) {
        int due = 0, met = 0;
        for (Habit h : habits) {
            LocalDate start = h.createdOn().isAfter(from) ? h.createdOn() : from;
            if (start.isAfter(to)) continue;
            if ("TIMES_PER_WEEK".equals(h.frequency())) {
                for (LocalDate mon = RoutineRules.weekStart(start); !mon.isAfter(to); mon = mon.plusWeeks(1)) {
                    LocalDate a = mon.isBefore(start) ? start : mon, b = mon.plusDays(6).isAfter(to) ? to : mon.plusDays(6);
                    int days = (int) (b.toEpochDay() - a.toEpochDay()) + 1;
                    int target = Math.min(h.timesPerWeek(), days);
                    int done = 0;
                    for (LocalDate d = a; !d.isAfter(b); d = d.plusDays(1)) if (h.logs().containsKey(d) || excused.contains(d)) done++;
                    due += target; met += Math.min(done, target);
                }
            } else {
                for (LocalDate d = start; !d.isAfter(to); d = d.plusDays(1)) {
                    if (!RoutineRules.scheduled(h.frequency(), h.weekdays(), d)) continue;
                    due++;
                    if (h.logs().containsKey(d) || excused.contains(d)) met++;
                }
            }
        }
        return new int[] { due, met };
    }

    public static int pct(int[] dueMet) { return dueMet[0] == 0 ? 0 : Math.round(dueMet[1] * 100f / dueMet[0]); }

    /** Completion per weekday (index 0 = Monday) for habits with fixed days; weekly-count habits have no fixed day. */
    public static int[] byWeekday(List<Habit> habits, Set<LocalDate> excused, LocalDate from, LocalDate to) {
        int[] due = new int[7], met = new int[7];
        for (Habit h : habits) {
            if ("TIMES_PER_WEEK".equals(h.frequency())) continue;
            for (LocalDate d = h.createdOn().isAfter(from) ? h.createdOn() : from; !d.isAfter(to); d = d.plusDays(1)) {
                if (!RoutineRules.scheduled(h.frequency(), h.weekdays(), d)) continue;
                int i = d.getDayOfWeek().getValue() - DayOfWeek.MONDAY.getValue();
                due[i]++;
                if (h.logs().containsKey(d) || excused.contains(d)) met[i]++;
            }
        }
        int[] out = new int[7];
        for (int i = 0; i < 7; i++) out[i] = due[i] == 0 ? 0 : Math.round(met[i] * 100f / due[i]);
        return out;
    }

    /** 0–100, where `target` or more reaches 100. */
    public static int score(double value, double target) { return target <= 0 ? 0 : (int) Math.round(Math.min(1, value / target) * 100); }

    /** Chart periods: how many days back and how many days each point groups. */
    public enum Period {
        MONTH(30, 1), QUARTER(90, 3), SEMESTER(182, 7), YEAR(360, 15);
        public final int days, step;
        Period(int days, int step) { this.days = days; this.step = step; }
        public int points() { return days / step; }
        public static Period parse(String s) {
            if (s == null) return MONTH;
            try { return valueOf(s.trim().toUpperCase()); } catch (IllegalArgumentException e) { return MONTH; }
        }
    }

    /** One chart point: the days it covers, both inclusive. */
    public record Bucket(LocalDate start, LocalDate end) {}

    /** Points of a period, oldest first; the last one always ends today. */
    public static List<Bucket> buckets(Period p, LocalDate today) {
        List<Bucket> out = new ArrayList<>();
        for (int i = p.points() - 1; i >= 0; i--) {
            LocalDate end = today.minusDays((long) i * p.step);
            out.add(new Bucket(end.minusDays(p.step - 1), end));
        }
        return out;
    }

    /** Index (oldest first) of the point a day falls in, or -1 when outside the period. */
    public static int bucketOf(Period p, LocalDate today, LocalDate day) {
        long back = today.toEpochDay() - day.toEpochDay();
        if (back < 0) return -1;
        long i = back / p.step;
        return i >= p.points() ? -1 : (int) (p.points() - 1 - i);
    }
}
